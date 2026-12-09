import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  sendEmailVerification,
  updatePassword,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  classifyUserAgeGate,
  clearPendingSignupMeta,
  readPendingSignupMeta,
  savePendingSignupMeta,
} from '../../lib/ageGate';
import { trackEvent } from '../../lib/analytics';
import { getDeviceTimezone } from '../../lib/date';
import { createDebouncedWriter } from '../../lib/debounce';
import { compressImageToDataUrl, saveUserFile } from '../../lib/fileStore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
  QUOTA_EXCEEDED_MESSAGE,
  reportListenerError,
} from '../../lib/firebase';
import { validatePasswordPolicy } from '../../lib/passwordPolicy';
import {
  buildUnlockedRewardsSummary,
  computeLevelFromXp,
} from '../rewards/levelSystem';
import {
  type AgeBand,
  type PetSettings,
  type ProfileDetailsInput,
  type ThemeId,
  type UnlockedRewardsSummary,
  type UserProfile,
} from '../../types';

const INACTIVITY_TIMEOUT_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const LAST_ACTIVE_STORAGE_KEY = 'unprocrastinate_last_active_ms';

function readLastActiveMs(): number | null {
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVE_STORAGE_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

function writeLastActiveMs(ms = Date.now()): void {
  try {
    window.localStorage.setItem(LAST_ACTIVE_STORAGE_KEY, String(ms));
  } catch {
    // ignore storage errors
  }
}

const SIGNOUT_REASON_KEY = 'unp_signout_reason';
const RECOVERY_KEY = 'unp_auth_recovery_at';

/** True if Firebase still has a saved sign-in in this browser (localStorage or IndexedDB). */
async function hasPersistedFirebaseUser(): Promise<boolean> {
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('firebase:authUser:') && window.localStorage.getItem(k)) return true;
    }
  } catch {
    // ignore
  }
  if (!('indexedDB' in window)) return false;
  return new Promise<boolean>((resolve) => {
    try {
      const req = window.indexedDB.open('firebaseLocalStorageDb');
      req.onerror = () => resolve(false);
      req.onupgradeneeded = () => {
        req.transaction?.abort();
        resolve(false);
      };
      req.onsuccess = () => {
        const dbx = req.result;
        try {
          if (!dbx.objectStoreNames.contains('firebaseLocalStorage')) {
            dbx.close();
            resolve(false);
            return;
          }
          const tx = dbx.transaction('firebaseLocalStorage', 'readonly');
          const all = tx.objectStore('firebaseLocalStorage').getAll();
          all.onsuccess = () => {
            const rows = (all.result ?? []) as Array<{ fbase_key?: string; value?: unknown }>;
            dbx.close();
            resolve(rows.some((r) => String(r.fbase_key ?? '').startsWith('firebase:authUser:') && r.value));
          };
          all.onerror = () => {
            dbx.close();
            resolve(false);
          };
        } catch {
          dbx.close();
          resolve(false);
        }
      };
    } catch {
      resolve(false);
    }
  });
}

/**
 * Firebase sometimes reports "signed out" in a background window even though the saved
 * sign-in is still there (a storage read glitch). Reloading restores the session. Limited
 * to once every 2 minutes so it can never loop.
 */
async function tryRecoverSpuriousSignOut(): Promise<boolean> {
  try {
    const last = Number(window.sessionStorage.getItem(RECOVERY_KEY) || 0);
    if (Date.now() - last < 2 * 60_000) return false;
    if (!(await hasPersistedFirebaseUser())) return false;
    window.sessionStorage.setItem(RECOVERY_KEY, String(Date.now()));
    console.warn('[auth] spurious sign-out detected; saved sign-in still present — reloading to restore it');
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}
const ageOkKey = (uid: string) => `unp_age_ok_${uid}`;
function markAgeConfirmedOnDevice(uid: string): void {
  try {
    window.localStorage.setItem(ageOkKey(uid), '1');
  } catch {
    // ignore
  }
}
function isAgeConfirmedOnDevice(uid: string): boolean {
  try {
    return window.localStorage.getItem(ageOkKey(uid)) === '1';
  } catch {
    return false;
  }
}

/**
 * Watches Firebase Auth's own network calls (token refresh / account lookup) so that if
 * Firebase ends the session we can say exactly why (e.g. TOKEN_EXPIRED, USER_DISABLED,
 * API key blocked, or a network failure). Read-only: never changes the requests.
 */
let lastAuthNetworkIssue: { at: number; detail: string } | null = null;
let authFetchWatcherInstalled = false;
function installAuthFetchWatcher(): void {
  if (authFetchWatcherInstalled || typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  authFetchWatcherInstalled = true;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const isAuthCall = /securetoken\.googleapis\.com|identitytoolkit\.googleapis\.com/.test(url);
    try {
      const res = await originalFetch(input, init);
      if (isAuthCall && !res.ok) {
        let message = '';
        try {
          const body = (await res.clone().json()) as { error?: { message?: string } | string; error_description?: string };
          message =
            (typeof body.error === 'object' ? body.error?.message : body.error) || body.error_description || '';
        } catch {
          // ignore
        }
        const endpoint = url.includes('securetoken') ? 'token refresh' : 'account check';
        lastAuthNetworkIssue = { at: Date.now(), detail: `${endpoint} failed: HTTP ${res.status} ${message}`.trim() };
        console.warn('[auth] Firebase', lastAuthNetworkIssue.detail);
      }
      return res;
    } catch (err) {
      if (isAuthCall) {
        lastAuthNetworkIssue = {
          at: Date.now(),
          detail: `Firebase sign-in service unreachable (${err instanceof Error ? err.message : 'network error'}) — a browser extension, antivirus web shield or network may be blocking it`,
        };
        console.warn('[auth]', lastAuthNetworkIssue.detail);
      }
      throw err;
    }
  };
}
installAuthFetchWatcher();

/** Remembers why the user was signed out so the sign-in screen can explain it. */
function recordSignOutReason(reason: string): void {
  console.warn('[auth] signing out:', reason);
  try {
    window.localStorage.setItem(SIGNOUT_REASON_KEY, JSON.stringify({ reason, at: Date.now() }));
  } catch {
    // ignore
  }
}

function readSignOutReason(): { reason: string; at: number } | null {
  try {
    const raw = window.localStorage.getItem(SIGNOUT_REASON_KEY);
    return raw ? (JSON.parse(raw) as { reason: string; at: number }) : null;
  } catch {
    return null;
  }
}

function clearSignOutReasonStorage(): void {
  try {
    window.localStorage.removeItem(SIGNOUT_REASON_KEY);
  } catch {
    // ignore
  }
}

function clearLastActiveMs(): void {
  try {
    window.localStorage.removeItem(LAST_ACTIVE_STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function notifyServerAuthAudit(
  path: '/api/auth/event' | '/api/auth/revoke-session',
  token: string,
  body?: Record<string, unknown>
): Promise<void> {
  try {
    await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : JSON.stringify({}),
    });
  } catch {
    // Best-effort audit / revocation call
  }
}

export interface LevelUpEvent {
  id: string;
  fromLevel: number;
  toLevel: number;
}

export type EquipRewardsPatch = Partial<
  Pick<
    UserProfile,
    'activeTheme' | 'activeSticker' | 'activeTitle' | 'activeBadge' | 'activeLoreFrame'
  >
>;

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  profileLoaded: boolean;
  profileError: string | null;
  retryProfileLoad: () => void;
  authReady: boolean;
  isEmailVerified: boolean;
  needsAgeGate: boolean;
  isBlockedUnder18Account: boolean;
  under18Notice: boolean;
  /** Why the user was signed out, when it wasn't their own choice. */
  signOutNotice: string | null;
  dismissSignOutNotice: () => void;
  dismissUnder18Notice: () => void;
  firstName: string;
  levelUpEvent: LevelUpEvent | null;
  dismissLevelUp: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string,
    ageBand: AgeBand
  ) => Promise<void>;
  completeGoogleAgeGate: () => Promise<void>;
  rejectUnder18AuthUser: () => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  reloadVerificationStatus: () => Promise<boolean>;
  reauthenticate: (currentPassword?: string) => Promise<void>;
  calendarAccessToken: string | null;
  connectGoogleCalendar: () => Promise<string>;
  clearCalendarToken: () => void;
  connectWorkspaceIntegrations: () => Promise<{ email: string | null; scopes: string[] }>;
  awardXp: (delta: number) => Promise<void>;
  syncStreak: (streak: number) => Promise<void>;
  selectReward: (theme: ThemeId, sticker: string) => Promise<void>;
  equipRewards: (patch: EquipRewardsPatch) => Promise<void>;
  updatePetSettings: (petSettings: PetSettings) => Promise<void>;
  setMemoryEnabled: (enabled: boolean) => Promise<void>;
  updateProfileDetails: (input: ProfileDetailsInput) => Promise<void>;
  uploadAvatar: (image: Blob) => Promise<void>;
  removeAvatar: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  deleteWellbeingData: () => Promise<void>;
  deleteAccount: (currentPassword?: string) => Promise<void>;
}

const USERNAME_PATTERN = /^[a-z0-9_.]{3,24}$/;
/** Profile photo lives in users/{uid}/files/avatar (Starter tier projects have no Cloud Storage). */
const AVATAR_FILE_ID = 'avatar';

/** Every per-user collection we know about, used when deleting an account. */
const USER_SUBCOLLECTIONS = [
  'tasks',
  'habits',
  'habitLogs',
  'focusSessions',
  'snoozes',
  'futureNotes',
  'distractions',
  'events',
  'timetable',
  'examPlans',
  'integrations',
  'gmailInbox',
  'memory',
  'dailyPlans',
  'files',
  'wellbeing',
  'wellbeing/sleep/logs',
  'wellbeing/sleep/worries',
  'wellbeing/focus/rewards',
  'wellbeing/focus/captures',
  'wellbeing/social/steps',
  'wellbeing/toughTime/journal',
  'wellbeing/toughTime/contacts',
  'wellbeing/mood/checkins',
  'wellbeing/mood/goodThings',
  'wellbeing/mood/who5',
  'wellbeing/growth/toolkitLog',
  'wellbeing/growth/strengths',
  'wellbeing/results/days',
  'places',
  'mapBosses',
  'mapSettings',
  'studyLab/main/subjects',
  'studyLab/main/flashcards',
  'studyLab/main/quizzes',
  'studyLab/main/practice',
  'studyLab/main/notes',
  'studyLab/main/mockTests',
  'studyLab/main/pyqs',
  'manifest/main/goals',
  'manifest/main/visionItems',
  'manifest/main/letters',
  'manifest/main/scripts',
  'manifest/main/affirmations',
  'manifest/main/resets',
  'hypeWall/main/quotes',
  'hypeWall/main/settings',
  'subscriptions',
  'pets',
];

async function deleteCollectionBestEffort(path: string): Promise<void> {
  for (let page = 0; page < 50; page += 1) {
    let snap;
    try {
      snap = await getDocs(query(collection(db, path), limit(200)));
    } catch (err) {
      console.warn(`[delete account] could not read ${path}:`, err);
      return;
    }
    if (snap.empty) return;
    await Promise.all(
      snap.docs.map((d) =>
        deleteDoc(d.ref).catch((err) => {
          console.warn(`[delete account] could not delete ${path}/${d.id}:`, err);
        })
      )
    );
    if (snap.size < 200) return;
  }
}

function cleanText(value: string, max: number): string | null {
  const trimmed = value.trim().slice(0, max);
  return trimmed ? trimmed : null;
}

function checkUserEmailVerified(firebaseUser: User | null): boolean {
  if (!firebaseUser) return false;
  if (firebaseUser.emailVerified) return true;
  const usesPassword = firebaseUser.providerData.some((p) => p.providerId === 'password');
  return !usesPassword;
}

function isGoogleAuthUser(firebaseUser: User | null): boolean {
  return Boolean(firebaseUser?.providerData.some((p) => p.providerId === 'google.com'));
}

function buildUserProfile(firebaseUser: User, data: Record<string, unknown>): UserProfile {
  const ageBand: AgeBand | undefined = data.ageBand === '18+' ? '18+' : undefined;
  const rawUnlocked =
    data.unlockedRewards && typeof data.unlockedRewards === 'object'
      ? (data.unlockedRewards as Partial<UnlockedRewardsSummary>)
      : null;
  return {
    name: typeof data.name === 'string' ? data.name : firebaseUser.displayName || 'Student',
    email: typeof data.email === 'string' ? data.email : firebaseUser.email || '',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : firebaseUser.photoURL || null,
    timezone: typeof data.timezone === 'string' ? data.timezone : getDeviceTimezone(),
    xp: typeof data.xp === 'number' ? data.xp : 0,
    level: typeof data.level === 'number' ? data.level : 0,
    currentStreak: typeof data.currentStreak === 'number' ? data.currentStreak : 0,
    createdAt: (data.createdAt as UserProfile['createdAt']) ?? null,
    activeTheme: (data.activeTheme as ThemeId) || 'cream',
    activeSticker: typeof data.activeSticker === 'string' ? data.activeSticker : '✨',
    activeTitle: typeof data.activeTitle === 'string' ? data.activeTitle : null,
    activeBadge: typeof data.activeBadge === 'string' ? data.activeBadge : null,
    activeLoreFrame: typeof data.activeLoreFrame === 'string' ? data.activeLoreFrame : null,
    unlockedRewards: rawUnlocked
      ? {
          highestLevel: typeof rawUnlocked.highestLevel === 'number' ? rawUnlocked.highestLevel : 0,
          stickers: Array.isArray(rawUnlocked.stickers) ? rawUnlocked.stickers.map(String) : [],
          themes: Array.isArray(rawUnlocked.themes) ? rawUnlocked.themes.map(String) : [],
          titles: Array.isArray(rawUnlocked.titles) ? rawUnlocked.titles.map(String) : [],
          badges: Array.isArray(rawUnlocked.badges) ? rawUnlocked.badges.map(String) : [],
          loreFrames: Array.isArray(rawUnlocked.loreFrames) ? rawUnlocked.loreFrames.map(String) : [],
        }
      : null,
    activePetId: typeof data.activePetId === 'string' ? data.activePetId : null,
    memoryEnabled: data.memoryEnabled !== false,
    username: typeof data.username === 'string' ? data.username : null,
    college: typeof data.college === 'string' ? data.college : null,
    branch: typeof data.branch === 'string' ? data.branch : null,
    year: typeof data.year === 'string' ? data.year : null,
    bio: typeof data.bio === 'string' ? data.bio : null,
    goals: typeof data.goals === 'string' ? data.goals : null,
    ageBand,
    ageConfirmedAt: (data.ageConfirmedAt as UserProfile['ageConfirmedAt']) ?? null,
    petSettings:
      data.petSettings && typeof data.petSettings === 'object'
        ? {
            enabled: (data.petSettings as Partial<PetSettings>).enabled !== false,
            size:
              (data.petSettings as Partial<PetSettings>).size === 'sm' ||
              (data.petSettings as Partial<PetSettings>).size === 'lg'
                ? (data.petSettings as Partial<PetSettings>).size!
                : 'md',
            stayStill: Boolean((data.petSettings as Partial<PetSettings>).stayStill),
            hideDuringFocus: Boolean((data.petSettings as Partial<PetSettings>).hideDuringFocus),
          }
        : null,
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

function deriveFirstName(user: User | null, profile: UserProfile | null): string {
  const raw = profile?.name || user?.displayName || user?.email?.split('@')[0] || 'bestie';
  const cleaned = raw.trim().split(/\s+/)[0] || 'bestie';
  return cleaned.toLowerCase();
}

async function createUserDocFromMeta(
  firebaseUser: User,
  opts: {
    explicitName?: string;
    knownMissing?: boolean;
  }
): Promise<{ created: boolean; localData?: Record<string, unknown> }> {
  if (!checkUserEmailVerified(firebaseUser)) return { created: false };
  const userRef = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;
  try {
    if (!opts.knownMissing) {
      const snap = await getDoc(userRef);
      if (snap.exists()) return { created: true, localData: snap.data() };
    }

    const displayName =
      opts.explicitName?.trim() ||
      firebaseUser.displayName?.trim() ||
      firebaseUser.email?.split('@')[0] ||
      'Student';

    const localData: Record<string, unknown> = {
      name: displayName.slice(0, 120),
      email: (firebaseUser.email || '').slice(0, 254),
      photoURL: firebaseUser.photoURL || null,
      timezone: getDeviceTimezone().slice(0, 100),
      xp: 0,
      level: 0,
      currentStreak: 0,
      createdAt: null,
      ageBand: '18+',
      ageConfirmedAt: null,
    };

    await setDoc(userRef, {
      ...localData,
      createdAt: serverTimestamp(),
      ageConfirmedAt: serverTimestamp(),
    });
    void trackEvent('sign_up');
    return { created: true, localData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    return { created: false };
  }
}

function toProfileReadErrorMessage(err: unknown): string {
  return isQuotaExceededError(err)
    ? QUOTA_EXCEEDED_MESSAGE
    : 'could not load your profile right now — please check your connection and try again.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileReloadKey, setProfileReloadKey] = useState(0);
  const [needsAgeGate, setNeedsAgeGate] = useState(false);
  const [isBlockedUnder18Account, setIsBlockedUnder18Account] = useState(false);
  const [under18Notice, setUnder18Notice] = useState(false);
  const [signOutNotice, setSignOutNotice] = useState<string | null>(null);
  const prevAuthUidRef = React.useRef<string | null>(null);
  /** uid whose 18+ confirmation was saved this session. */
  const adultConfirmedRef = React.useRef<string | null>(null);
  const recordAgeGateIssue = (detail: string) => {
    console.warn('[auth] age gate issue:', detail);
    try {
      window.localStorage.setItem('unp_age_gate_issue', JSON.stringify({ detail, at: Date.now() }));
    } catch {
      // ignore
    }
  };
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [verificationVersion, setVerificationVersion] = useState(0);
  // In-memory only (never persisted to localStorage/sessionStorage)
  const [calendarAccessToken, setCalendarAccessToken] = useState<string | null>(null);
  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);
  const lastSyncedLevelKeyRef = useRef<string | null>(null);
  const userUid = user?.uid ?? null;

  const dismissUnder18Notice = useCallback(() => {
    setUnder18Notice(false);
  }, []);

  const dismissLevelUp = useCallback(() => {
    setLevelUpEvent(null);
  }, []);

  const retryProfileLoad = useCallback(() => {
    setProfileError(null);
    setProfileReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    void getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          clearPendingSignupMeta();
          writeLastActiveMs();
        }
      })
      .catch((err) => {
        console.warn('[auth] Google redirect sign-in check:', err);
      });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const lastActive = readLastActiveMs();
        if (lastActive !== null && Date.now() - lastActive >= INACTIVITY_TIMEOUT_MS) {
          recordSignOutReason('inactive for 30 days');
          clearLastActiveMs();
          setCalendarAccessToken(null);
          setProfile(null);
          setProfileLoaded(false);
          setProfileError(null);
          setNeedsAgeGate(false);
          setIsBlockedUnder18Account(false);
          setUser(null);
          setAuthReady(true);
          void signOut(auth);
          return;
        }
        writeLastActiveMs();
        prevAuthUidRef.current = firebaseUser.uid;
        clearSignOutReasonStorage();
        setSignOutNotice(null);
        if (isGoogleAuthUser(firebaseUser)) {
          clearPendingSignupMeta();
        }
      } else {
        setCalendarAccessToken(null);
        adultConfirmedRef.current = null;
        if (prevAuthUidRef.current) {
          // Signed out. If our own code didn't record why, Firebase ended the session.
          const recorded = readSignOutReason();
          const explained = recorded && Date.now() - recorded.at < 60_000;
          if (!explained) {
            const issue =
              lastAuthNetworkIssue && Date.now() - lastAuthNetworkIssue.at < 5 * 60_000 ? lastAuthNetworkIssue.detail : null;
            if (!issue) {
              // Not a real Firebase sign-out: if the saved sign-in still exists, quietly restore it.
              void tryRecoverSpuriousSignOut();
            }
            recordSignOutReason(
              issue
                ? `session ended by Firebase — ${issue}`
                : `session ended unexpectedly with no Firebase error (likely signed out in another tab of this app, or browser storage was cleared)${
                    document.visibilityState === 'hidden' ? ' [tab was in background]' : ''
                  }`
            );
          }
          const r = readSignOutReason();
          if (r && !r.reason.startsWith('you signed out')) setSignOutNotice(r.reason);
          prevAuthUidRef.current = null;
        } else {
          const r = readSignOutReason();
          if (r && !r.reason.startsWith('you signed out') && Date.now() - r.at < 24 * 3_600_000) {
            setSignOutNotice(r.reason);
          }
        }
      }
      setProfile(null);
      setProfileLoaded(false);
      setProfileError(null);
      setNeedsAgeGate(false);
      setIsBlockedUnder18Account(false);
      setUser(firebaseUser);
      setVerificationVersion((v) => v + 1);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // 30-day inactivity timeout watcher
  useEffect(() => {
    if (!userUid) return;
    let lastWritten = Date.now();
    writeLastActiveMs(lastWritten);

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastWritten >= 60_000) {
        lastWritten = now;
        writeLastActiveMs(now);
      }
    };

    const checkInactivity = () => {
      const last = readLastActiveMs();
      if (last !== null && Date.now() - last >= INACTIVITY_TIMEOUT_MS) {
        recordSignOutReason(`inactive for 30 days (last active ${new Date(last).toISOString()})`);
        clearLastActiveMs();
        setCalendarAccessToken(null);
        void signOut(auth);
      }
    };

    window.addEventListener('pointerdown', recordActivity, { passive: true });
    window.addEventListener('keydown', recordActivity, { passive: true });
    window.addEventListener('focus', checkInactivity);
    const intervalId = window.setInterval(checkInactivity, 5 * 60_000);

    return () => {
      window.removeEventListener('pointerdown', recordActivity);
      window.removeEventListener('keydown', recordActivity);
      window.removeEventListener('focus', checkInactivity);
      window.clearInterval(intervalId);
    };
  }, [userUid]);

  const isEmailVerified = useMemo(() => {
    void verificationVersion;
    return checkUserEmailVerified(auth.currentUser ?? user);
  }, [user, verificationVersion]);

  const ensureProfileFromSignupOrCheckGate = useCallback(async (firebaseUser: User) => {
    if (!checkUserEmailVerified(firebaseUser)) return;
    const userRef = doc(db, 'users', firebaseUser.uid);
    const isGoogle = isGoogleAuthUser(firebaseUser);
    if (isGoogle) {
      clearPendingSignupMeta();
    }

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        clearPendingSignupMeta();
        const data = snap.data();
        const gateState = classifyUserAgeGate(data);
        setProfileError(null);
        setProfile(buildUserProfile(firebaseUser, data));
        setIsBlockedUnder18Account(gateState === 'blocked_under_18');
        setNeedsAgeGate(gateState === 'needs_age_gate');
        setProfileLoaded(true);
        return;
      }

      // Never rely on localStorage/sessionStorage pending signup data for Google users.
      const pendingMeta = !isGoogle ? readPendingSignupMeta(firebaseUser.uid) : null;
      if (!pendingMeta) {
        setProfileError(null);
        setProfile(null);
        setIsBlockedUnder18Account(false);
        setNeedsAgeGate(true);
        setProfileLoaded(true);
        return;
      }

      const result = await createUserDocFromMeta(firebaseUser, {
        explicitName: firebaseUser.displayName ?? undefined,
        knownMissing: true,
      });
      if (result.created && result.localData) {
        clearPendingSignupMeta();
        const gateState = classifyUserAgeGate(result.localData);
        setProfileError(null);
        setProfile(buildUserProfile(firebaseUser, result.localData));
        setIsBlockedUnder18Account(gateState === 'blocked_under_18');
        setNeedsAgeGate(gateState === 'needs_age_gate');
        setProfileLoaded(true);
        return;
      }

      setProfileError(null);
      setProfile(null);
      setIsBlockedUnder18Account(false);
      setNeedsAgeGate(true);
      setProfileLoaded(true);
    } catch (err) {
      console.error('[auth] profile bootstrap check failed:', err);
      // Never open the 18+ gate when reading the profile failed (e.g. quota exceeded or offline).
      setProfile(null);
      setIsBlockedUnder18Account(false);
      setNeedsAgeGate(false);
      setProfileError(toProfileReadErrorMessage(err));
      setProfileLoaded(true);
    }
  }, []);

  useEffect(() => {
    const activeUser = auth.currentUser ?? user;
    if (!authReady || !userUid || !activeUser || !isEmailVerified) {
      setProfile(null);
      setProfileLoaded(false);
      setProfileError(null);
      setCustomAvatar(null);
      setNeedsAgeGate(false);
      setIsBlockedUnder18Account(false);
      return;
    }

    const path = `users/${userUid}`;
    const userRef = doc(db, 'users', userUid);
    const isGoogle = isGoogleAuthUser(activeUser);
    if (isGoogle) {
      clearPendingSignupMeta();
    }
    const pendingMeta = !isGoogle ? readPendingSignupMeta(userUid) : null;

    setProfile(null);
    setProfileLoaded(false);
    setProfileError(null);
    setNeedsAgeGate(false);
    setIsBlockedUnder18Account(false);

    let cancelled = false;
    let awaitingBootstrap = Boolean(pendingMeta);
    let resolvedFromSnapshot = false;
    let bootstrapFailed = false;

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (cancelled) return;
        const currentUser = auth.currentUser ?? activeUser;
        if (snapshot.exists()) {
          const data = snapshot.data();
          const gateState = classifyUserAgeGate(data);
          // A cached (offline) copy can be older than the 18+ confirmation. Never send an
          // already-confirmed user back to the age screen because of a stale copy.
          if (gateState === 'adult_verified') {
            markAgeConfirmedOnDevice(activeUser.uid);
          }
          if (gateState === 'needs_age_gate') {
            const confirmedBefore =
              adultConfirmedRef.current === activeUser.uid || isAgeConfirmedOnDevice(activeUser.uid);
            if (snapshot.metadata.fromCache) return; // wait for the server copy
            if (confirmedBefore) {
              // The user already confirmed 18+ on this device but the server copy lost the
              // mark: restore it once (allowed by the one-time ageBand rule) instead of
              // asking again.
              recordAgeGateIssue(
                `server profile was missing the 18+ mark; restoring it (fields: ${Object.keys(data).join(', ')})`
              );
              void updateDoc(userRef, { ageBand: '18+', ageConfirmedAt: serverTimestamp() }).catch((err) => {
                console.error('[auth] could not restore 18+ mark:', err);
                if (!cancelled) {
                  setNeedsAgeGate(true);
                  setProfile(buildUserProfile(currentUser, data));
                  setProfileLoaded(true);
                }
              });
              return;
            }
          }
          awaitingBootstrap = false;
          resolvedFromSnapshot = true;
          clearPendingSignupMeta();
          setProfileError(null);
          setIsBlockedUnder18Account(gateState === 'blocked_under_18');
          setNeedsAgeGate(gateState === 'needs_age_gate');
          setProfile(buildUserProfile(currentUser, data));
          setProfileLoaded(true);
        } else if (!awaitingBootstrap && !snapshot.metadata.fromCache) {
          resolvedFromSnapshot = true;
          setProfileError(null);
          setProfile(null);
          setIsBlockedUnder18Account(false);
          setNeedsAgeGate(true);
          setProfileLoaded(true);
        }
      },
      (error) => {
        if (cancelled) return;
        awaitingBootstrap = false;
        resolvedFromSnapshot = true;
        // Never show the 18+ screen when reading the profile fails.
        setProfile(null);
        setIsBlockedUnder18Account(false);
        setNeedsAgeGate(false);
        setProfileError(toProfileReadErrorMessage(error));
        setProfileLoaded(true);
        reportListenerError(error, OperationType.GET, path);
      }
    );

    if (pendingMeta) {
      void (async () => {
        try {
          const snap = await getDoc(userRef);
          if (cancelled) return;
          const currentUser = auth.currentUser ?? activeUser;
          if (!snap.exists()) {
            const result = await createUserDocFromMeta(currentUser, {
              explicitName: currentUser.displayName ?? undefined,
              knownMissing: true,
            });
            if (cancelled) return;
            if (result.created && result.localData) {
              clearPendingSignupMeta();
              resolvedFromSnapshot = true;
              const gateState = classifyUserAgeGate(result.localData);
              setProfileError(null);
              setIsBlockedUnder18Account(gateState === 'blocked_under_18');
              setNeedsAgeGate(gateState === 'needs_age_gate');
              setProfile(buildUserProfile(currentUser, result.localData));
              setProfileLoaded(true);
            }
          }
        } catch (err) {
          bootstrapFailed = true;
          console.error('[auth] email signup profile bootstrap failed:', err);
          if (!cancelled) {
            setProfile(null);
            setIsBlockedUnder18Account(false);
            setNeedsAgeGate(false);
            setProfileError(toProfileReadErrorMessage(err));
            setProfileLoaded(true);
          }
        } finally {
          awaitingBootstrap = false;
          if (!cancelled && !resolvedFromSnapshot && !bootstrapFailed) {
            setProfileError(null);
            setProfile(null);
            setIsBlockedUnder18Account(false);
            setNeedsAgeGate(true);
            setProfileLoaded(true);
          }
        }
      })();
    }

    // Safety net: never leave the user on "loading your workspace..." forever.
    const loadTimeout = window.setTimeout(() => {
      if (cancelled || resolvedFromSnapshot) return;
      console.warn('[auth] profile load timed out after 12s', { path, awaitingBootstrap });
      setProfile(null);
      setIsBlockedUnder18Account(false);
      setNeedsAgeGate(false);
      setProfileError(
        'loading your account is taking longer than usual. this can happen if the database is busy, offline, or today’s free limit is used up (it resets at 1:30 PM IST). please try again.'
      );
      setProfileLoaded(true);
    }, 12_000);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimeout);
      unsubscribe();
    };
  }, [authReady, userUid, isEmailVerified, profileReloadKey]);

  const hasAdultProfile = Boolean(
    authReady && userUid && isEmailVerified && profile?.ageBand === '18+'
  );

  // Sync existing users onto the infinite curve without ever lowering stored level
  const profileXp = profile?.xp ?? 0;
  const profileLevel = profile?.level ?? 0;
  const unlockedHighest = profile?.unlockedRewards?.highestLevel ?? -1;

  useEffect(() => {
    if (!hasAdultProfile || !userUid) return;
    const computedLevel = computeLevelFromXp(profileXp, profileLevel);
    const shouldRaiseLevel = computedLevel > profileLevel;
    const missingUnlockedSummary = computedLevel > 0 && unlockedHighest < computedLevel;
    if (!shouldRaiseLevel && !missingUnlockedSummary) return;

    const syncKey = `${userUid}:${computedLevel}:${profileLevel}:${unlockedHighest}`;
    if (lastSyncedLevelKeyRef.current === syncKey) return;
    lastSyncedLevelKeyRef.current = syncKey;

    const patch: Record<string, unknown> = {
      unlockedRewards: buildUnlockedRewardsSummary(computedLevel),
    };
    if (shouldRaiseLevel) {
      patch.level = computedLevel;
    }
    void updateDoc(doc(db, 'users', userUid), patch).catch((err) => {
      lastSyncedLevelKeyRef.current = null;
      console.warn('[auth] could not sync infinite level metadata:', err);
    });
  }, [hasAdultProfile, userUid, profileXp, profileLevel, unlockedHighest]);

  useEffect(() => {
    if (!hasAdultProfile || !userUid) {
      setCustomAvatar(null);
      return;
    }

    const unsubscribeAvatar = onSnapshot(
      doc(db, 'users', userUid, 'files', AVATAR_FILE_ID),
      (snap) => {
        const dataUrl = snap.exists() ? snap.data().dataUrl : null;
        setCustomAvatar(
          typeof dataUrl === 'string' && dataUrl.startsWith('data:image/') ? dataUrl : null
        );
      },
      () => {
        setCustomAvatar(null);
      }
    );

    return () => {
      unsubscribeAvatar();
      setCustomAvatar(null);
    };
  }, [hasAdultProfile, userUid]);

  const effectiveProfile = useMemo<UserProfile | null>(
    () => (profile ? { ...profile, photoURL: customAvatar ?? profile.photoURL } : null),
    [profile, customAvatar]
  );

  const signInWithGoogle = async () => {
    setUnder18Notice(false);
    clearPendingSignupMeta();
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      clearPendingSignupMeta();
      writeLastActiveMs();
      await ensureProfileFromSignupOrCheckGate(cred.user);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setUnder18Notice(false);
    clearPendingSignupMeta();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    writeLastActiveMs();
    if (checkUserEmailVerified(cred.user)) {
      await ensureProfileFromSignupOrCheckGate(cred.user);
    }
  };

  const signUpWithEmail = async (
    name: string,
    email: string,
    password: string,
    ageBand: AgeBand
  ) => {
    if (ageBand !== '18+') {
      throw new Error('Unprocrastinate is only available for students aged 18+.');
    }
    const pwErr = validatePasswordPolicy(password);
    if (pwErr) throw new Error(pwErr);

    const trimmedName = name.trim();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    writeLastActiveMs();
    savePendingSignupMeta({
      uid: cred.user.uid,
      ageBand: '18+',
    });
    if (trimmedName) {
      await updateProfile(cred.user, { displayName: trimmedName });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch (err) {
      console.warn('[auth] could not send initial verification email:', err);
    }
    const token = await cred.user.getIdToken();
    void notifyServerAuthAudit('/api/auth/event', token, { event: 'signup' });
  };

  const completeGoogleAgeGate = async () => {
    const current = auth.currentUser ?? user;
    if (!current) throw new Error('Please sign in again.');
    if (!checkUserEmailVerified(current)) {
      throw new Error('Please verify your email first.');
    }

    const userRef = doc(db, 'users', current.uid);
    let nextProfile: UserProfile | null = null;
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data();
      const gateState = classifyUserAgeGate(data);
      if (gateState === 'blocked_under_18') {
        setIsBlockedUnder18Account(true);
        setNeedsAgeGate(false);
        return;
      }
      if (gateState !== 'adult_verified') {
        try {
          await updateDoc(userRef, {
            ageBand: '18+',
            ageConfirmedAt: serverTimestamp(),
          });
        } catch (err) {
          console.error('[auth] failed to save age confirmation:', err);
          throw new Error(
            isQuotaExceededError(err)
              ? QUOTA_EXCEEDED_MESSAGE
              : 'Could not save your 18+ confirmation right now. Please try again.'
          );
        }
      }
      // Make sure the 18+ mark really reached the server before letting the user in.
      try {
        const fresh = await getDocFromServer(userRef);
        if (!fresh.exists() || fresh.data().ageBand !== '18+') {
          recordAgeGateIssue('18+ confirmation did not save on the server');
          throw new Error('Your 18+ confirmation did not save. Please try again in a moment.');
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith('Your 18+')) throw err;
        console.warn('[auth] could not verify 18+ save on server:', err);
      }
      adultConfirmedRef.current = current.uid;
      markAgeConfirmedOnDevice(current.uid);
      nextProfile = buildUserProfile(current, { ...data, ageBand: '18+' });
    } else {
      try {
        const result = await createUserDocFromMeta(current, {
          explicitName: current.displayName ?? undefined,
          knownMissing: true,
        });
        if (!result.created || !result.localData) {
          throw new Error('Could not finish creating your profile.');
        }
        adultConfirmedRef.current = current.uid;
        markAgeConfirmedOnDevice(current.uid);
        nextProfile = buildUserProfile(current, result.localData);
      } catch (err) {
        console.error('[auth] failed to create profile after age confirmation:', err);
        throw new Error(
          isQuotaExceededError(err)
            ? QUOTA_EXCEEDED_MESSAGE
            : 'Could not finish creating your profile. Please try again.'
        );
      }
    }

    clearPendingSignupMeta();
    setProfileError(null);
    setProfile(nextProfile);
    setProfileLoaded(true);
    setIsBlockedUnder18Account(false);
    setNeedsAgeGate(false);
  };

  const rejectUnder18AuthUser = async () => {
    const current = auth.currentUser ?? user;
    clearPendingSignupMeta();
    setNeedsAgeGate(false);

    if (current) {
      let docExists = Boolean(profile);
      if (!profileLoaded) {
        try {
          const snap = await getDoc(doc(db, 'users', current.uid));
          docExists = snap.exists();
        } catch {
          // Safely sign out without deleting Auth user if profile lookup fails
          setUnder18Notice(true);
          recordSignOutReason('age check could not be completed');
          await signOut(auth).catch(() => undefined);
          return;
        }
      }

      if (docExists) {
        // Existing account without 18+ confirmation: block access cleanly and let them delete account or sign out
        setIsBlockedUnder18Account(true);
        return;
      }

      setUnder18Notice(true);
      try {
        await deleteUser(current);
      } catch {
        recordSignOutReason('under-18 account');
        await signOut(auth).catch(() => undefined);
      }
    } else {
      setUnder18Notice(true);
    }
  };

  const reloadVerificationStatus = async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    await current.getIdToken(true);
    setVerificationVersion((v) => v + 1);
    const verified = checkUserEmailVerified(current);
    if (verified) {
      await ensureProfileFromSignupOrCheckGate(current);
    }
    return verified;
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const signOutUser = async () => {
    recordSignOutReason('you signed out');
    clearLastActiveMs();
    clearPendingSignupMeta();
    setCalendarAccessToken(null);
    setProfileError(null);
    setNeedsAgeGate(false);
    setIsBlockedUnder18Account(false);
    await signOut(auth);
  };

  const connectGoogleCalendar = async (): Promise<string> => {
    const calendarProvider = new GoogleAuthProvider();
    calendarProvider.addScope('https://www.googleapis.com/auth/calendar.events');
    calendarProvider.setCustomParameters({ prompt: 'consent select_account' });

    const currentUser = auth.currentUser;
    let result;
    if (currentUser) {
      const hasGoogle = currentUser.providerData.some((p) => p.providerId === 'google.com');
      if (hasGoogle) {
        result = await reauthenticateWithPopup(currentUser, calendarProvider);
      } else {
        try {
          result = await linkWithPopup(currentUser, calendarProvider);
        } catch (err: unknown) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: string }).code)
              : '';
          if (code === 'auth/credential-already-in-use' || code === 'auth/provider-already-linked') {
            result = await signInWithPopup(auth, calendarProvider);
          } else {
            throw err;
          }
        }
      }
    } else {
      result = await signInWithPopup(auth, calendarProvider);
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Calendar access permission.');
    }
    setCalendarAccessToken(credential.accessToken);
    return credential.accessToken;
  };

  const clearCalendarToken = () => {
    setCalendarAccessToken(null);
  };

  const connectWorkspaceIntegrations = async (): Promise<{
    email: string | null;
    scopes: string[];
  }> => {
    const workspaceProvider = new GoogleAuthProvider();
    workspaceProvider.addScope('https://www.googleapis.com/auth/classroom.courses.readonly');
    workspaceProvider.addScope('https://www.googleapis.com/auth/classroom.coursework.me.readonly');
    workspaceProvider.addScope('https://www.googleapis.com/auth/classroom.student-submissions.me.readonly');
    workspaceProvider.addScope('https://www.googleapis.com/auth/gmail.readonly');
    workspaceProvider.setCustomParameters({ prompt: 'consent select_account' });

    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Please sign in first before connecting Google Classroom & Gmail.');
    }

    let result;
    const hasGoogle = currentUser.providerData.some((p) => p.providerId === 'google.com');
    if (hasGoogle) {
      result = await reauthenticateWithPopup(currentUser, workspaceProvider);
    } else {
      try {
        result = await linkWithPopup(currentUser, workspaceProvider);
      } catch (err: unknown) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: string }).code)
            : '';
        if (code === 'auth/credential-already-in-use' || code === 'auth/provider-already-linked') {
          result = await reauthenticateWithPopup(currentUser, workspaceProvider);
        } else {
          throw err;
        }
      }
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain read-only permission for Classroom & Gmail.');
    }

    const idToken = await result.user.getIdToken();
    const res = await fetch('/api/integrations/google/connect', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ accessToken: credential.accessToken }),
    });
    const data = (await res.json()) as {
      error?: string;
      email?: string | null;
      scopes?: string[];
    };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to store Google Classroom & Gmail connection.');
    }

    return {
      email: data.email ?? result.user.email ?? null,
      scopes: Array.isArray(data.scopes) ? data.scopes : [],
    };
  };

  const awardXp = async (delta: number) => {
    if (!user || delta === 0) return;
    const path = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    try {
      let upgraded: { fromLevel: number; toLevel: number } | null = null;
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists()) return;
        const data = snap.data();
        const currentXp = typeof data.xp === 'number' ? data.xp : 0;
        const currentLevel = typeof data.level === 'number' ? data.level : 0;
        const nextXp = Math.max(0, currentXp + delta);
        const nextLevel = computeLevelFromXp(nextXp, currentLevel);
        const updatePayload: Record<string, unknown> = {
          xp: nextXp,
          level: nextLevel,
        };
        if (nextLevel > currentLevel || !data.unlockedRewards) {
          updatePayload.unlockedRewards = buildUnlockedRewardsSummary(nextLevel);
        }
        tx.update(userRef, updatePayload);
        if (nextLevel > currentLevel) {
          upgraded = { fromLevel: currentLevel, toLevel: nextLevel };
        }
      });
      if (upgraded) {
        const u = upgraded as { fromLevel: number; toLevel: number };
        setLevelUpEvent({
          id: `${Date.now()}-${u.toLevel}`,
          fromLevel: u.fromLevel,
          toLevel: u.toLevel,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const lastSyncedStreakRef = useRef<number | null>(null);
  const streakWriterRef = useRef(
    createDebouncedWriter<{ uid: string; streak: number }>(async ({ uid, streak }) => {
      const path = `users/${uid}`;
      try {
        await updateDoc(doc(db, 'users', uid), {
          currentStreak: Math.max(0, streak),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }, 600)
  );

  useEffect(() => {
    lastSyncedStreakRef.current = profile?.currentStreak ?? null;
  }, [userUid, profile?.currentStreak]);

  useEffect(() => {
    const writer = streakWriterRef.current;
    return () => {
      writer.cancel();
    };
  }, [userUid]);

  const syncStreak = useCallback(
    async (streak: number) => {
      if (!userUid || !profile) return;
      const clamped = Math.max(0, streak);
      if (profile.currentStreak === clamped || lastSyncedStreakRef.current === clamped) {
        return;
      }
      lastSyncedStreakRef.current = clamped;
      streakWriterRef.current.schedule({ uid: userUid, streak: clamped });
    },
    [userUid, profile]
  );

  const selectReward = async (theme: ThemeId, sticker: string) => {
    if (!user) return;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        activeTheme: theme,
        activeSticker: sticker,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const equipRewards = async (patch: EquipRewardsPatch) => {
    if (!user) return;
    const payload: Record<string, unknown> = {};
    if (patch.activeTheme !== undefined) payload.activeTheme = patch.activeTheme;
    if (patch.activeSticker !== undefined) payload.activeSticker = patch.activeSticker;
    if (patch.activeTitle !== undefined) payload.activeTitle = patch.activeTitle;
    if (patch.activeBadge !== undefined) payload.activeBadge = patch.activeBadge;
    if (patch.activeLoreFrame !== undefined) payload.activeLoreFrame = patch.activeLoreFrame;
    if (Object.keys(payload).length === 0) return;

    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const updatePetSettings = async (petSettings: PetSettings) => {
    if (!user) return;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), { petSettings });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const setMemoryEnabled = async (enabled: boolean) => {
    if (!user) return;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        memoryEnabled: enabled,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const updateProfileDetails = async (input: ProfileDetailsInput) => {
    if (!user) throw new Error('Please sign in again.');
    const name = input.name.trim().slice(0, 120);
    if (!name) throw new Error('Name can’t be empty.');
    const timezone = input.timezone.trim().slice(0, 100);
    if (!timezone) throw new Error('Pick a timezone.');

    const nextUsername = input.username.trim().toLowerCase();
    if (nextUsername && !USERNAME_PATTERN.test(nextUsername)) {
      throw new Error('Username: 3–24 characters, only a–z, 0–9, dot and underscore.');
    }
    const currentUsername = profile?.username ?? null;
    const userRef = doc(db, 'users', user.uid);
    const path = `users/${user.uid}`;

    try {
      await runTransaction(db, async (tx) => {
        if (nextUsername && nextUsername !== currentUsername) {
          const nameRef = doc(db, 'usernames', nextUsername);
          const taken = await tx.get(nameRef);
          if (taken.exists() && taken.data().uid !== user.uid) {
            throw new Error(`@${nextUsername} is already taken — try another one.`);
          }
          if (!taken.exists()) {
            tx.set(nameRef, { uid: user.uid, createdAt: serverTimestamp() });
          }
        }
        if (currentUsername && currentUsername !== nextUsername) {
          tx.delete(doc(db, 'usernames', currentUsername));
        }
        tx.update(userRef, {
          name,
          timezone,
          username: nextUsername || null,
          college: cleanText(input.college, 120),
          branch: cleanText(input.branch, 120),
          year: cleanText(input.year, 20),
          bio: cleanText(input.bio, 300),
          goals: cleanText(input.goals, 500),
        });
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('already taken')) throw error;
      handleFirestoreError(error, OperationType.UPDATE, path);
    }

    if (auth.currentUser && auth.currentUser.displayName !== name) {
      await updateProfile(auth.currentUser, { displayName: name }).catch((err) =>
        console.warn('Could not update auth display name:', err)
      );
    }
  };

  const uploadAvatar = async (image: Blob) => {
    if (!user) throw new Error('Please sign in again.');
    if (image.size > 5 * 1024 * 1024) throw new Error('Photo must be under 5 MB.');
    const dataUrl = await compressImageToDataUrl(image, 384);
    try {
      await saveUserFile(user.uid, AVATAR_FILE_ID, dataUrl, 'avatar.jpg');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/files/${AVATAR_FILE_ID}`);
    }
  };

  const removeAvatar = async () => {
    if (!user) throw new Error('Please sign in again.');
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'files', AVATAR_FILE_ID));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/files/${AVATAR_FILE_ID}`);
    }
    try {
      await updateDoc(doc(db, 'users', user.uid), { photoURL: null });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
    if (auth.currentUser) {
      await updateProfile(auth.currentUser, { photoURL: '' }).catch((err) =>
        console.warn('Could not clear auth photo:', err)
      );
    }
  };

  const reauthenticate = async (currentPassword?: string) => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    const usesPassword = current.providerData.some((p) => p.providerId === 'password');
    const usesGoogle = current.providerData.some((p) => p.providerId === 'google.com');
    if (usesPassword && (currentPassword || !usesGoogle)) {
      if (!currentPassword || !current.email) {
        throw new Error('Enter your current password to confirm.');
      }
      await reauthenticateWithCredential(
        current,
        EmailAuthProvider.credential(current.email, currentPassword)
      );
    } else {
      await reauthenticateWithPopup(current, googleProvider);
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    const pwErr = validatePasswordPolicy(newPassword);
    if (pwErr) throw new Error(pwErr);

    await reauthenticate(currentPassword);
    await updatePassword(current, newPassword);
    const freshToken = await current.getIdToken(true);
    await notifyServerAuthAudit('/api/auth/revoke-session', freshToken, {
      reason: 'password_changed',
    });
  };

  const sendVerificationEmail = async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    await sendEmailVerification(current);
  };

  const leaveQuietRoomsBestEffort = async (uid: string) => {
    for (const roomId of ['library', 'rainy_desk', 'night_owl'] as const) {
      const roomRef = doc(db, 'quietRooms', roomId);
      const sessionRef = doc(db, 'quietRooms', roomId, 'sessions', uid);
      try {
        await runTransaction(db, async (tx) => {
          const [roomSnap, sessSnap] = await Promise.all([tx.get(roomRef), tx.get(sessionRef)]);
          if (!sessSnap.exists()) return;
          tx.delete(sessionRef);
          if (roomSnap.exists()) {
            const cur = Number(roomSnap.data()?.activeCount ?? 1);
            tx.update(roomRef, {
              activeCount: Math.max(0, cur - 1),
              updatedAt: serverTimestamp(),
            });
          }
        });
      } catch {
        await deleteDoc(sessionRef).catch(() => undefined);
      }
    }
  };

  const deleteWellbeingData = async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    const uid = current.uid;
    try {
      await Promise.all([
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'profile')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'preferences')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'sleepSettings')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'accessibility')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'focusConfig')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'socialConfig')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'toughTimeConfig')),
        deleteDoc(doc(db, 'users', uid, 'wellbeing', 'lowMoodConfig')),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/mood/checkins`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/mood/goodThings`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/mood/who5`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/growth/toolkitLog`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/growth/strengths`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/results/days`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/sleep/logs`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/sleep/worries`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/focus/rewards`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/focus/captures`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/social/steps`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/toughTime/journal`),
        deleteCollectionBestEffort(`users/${uid}/wellbeing/toughTime/contacts`),
      ]);
      try {
        window.localStorage.removeItem(`unp_journal_lock_${uid}`);
      } catch {
        // ignore storage errors
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/wellbeing`);
    }
  };

  const deleteAccount = async (currentPassword?: string) => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    const uid = current.uid;

    await reauthenticate(currentPassword);
    const idToken = await current.getIdToken();

    try {
      await fetch('/api/integrations/google/disconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
    } catch {
      // ignore disconnect errors during account deletion
    }
    await notifyServerAuthAudit('/api/auth/revoke-session', idToken, {
      reason: 'account_deleted',
    });

    await leaveQuietRoomsBestEffort(uid);

    for (const sub of USER_SUBCOLLECTIONS) {
      await deleteCollectionBestEffort(`users/${uid}/${sub}`);
    }
    try {
      const chats = await getDocs(query(collection(db, 'users', uid, 'chats'), limit(500)));
      for (const chat of chats.docs) {
        await deleteCollectionBestEffort(`users/${uid}/chats/${chat.id}/messages`);
        await deleteDoc(chat.ref).catch(() => undefined);
      }
    } catch (err) {
      console.warn('[delete account] could not clean chats:', err);
    }
    for (const single of ['studyLab/main', 'manifest/main', 'hypeWall/main']) {
      await deleteDoc(doc(db, `users/${uid}/${single}`)).catch(() => undefined);
    }

    if (profile?.username) {
      await deleteDoc(doc(db, 'usernames', profile.username)).catch(() => undefined);
    }
    await deleteDoc(doc(db, 'users', uid)).catch((err) =>
      console.warn('[delete account] could not delete profile doc:', err)
    );

    try {
      window.localStorage.removeItem(`unp_journal_lock_${uid}`);
    } catch {
      // ignore
    }
    clearLastActiveMs();
    clearPendingSignupMeta();
    setCalendarAccessToken(null);
    await deleteUser(current);
  };

  const firstName = deriveFirstName(user, profile);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile: effectiveProfile,
        profileLoaded,
        profileError,
        retryProfileLoad,
        authReady,
        isEmailVerified,
        needsAgeGate,
        isBlockedUnder18Account,
        under18Notice,
        dismissUnder18Notice,
        signOutNotice,
        dismissSignOutNotice: () => {
          clearSignOutReasonStorage();
          setSignOutNotice(null);
        },
        firstName,
        levelUpEvent,
        dismissLevelUp,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        completeGoogleAgeGate,
        rejectUnder18AuthUser,
        sendResetEmail,
        signOutUser,
        reloadVerificationStatus,
        reauthenticate,
        calendarAccessToken,
        connectGoogleCalendar,
        clearCalendarToken,
        connectWorkspaceIntegrations,
        awardXp,
        syncStreak,
        selectReward,
        equipRewards,
        updatePetSettings,
        setMemoryEnabled,
        updateProfileDetails,
        uploadAvatar,
        removeAvatar,
        changePassword,
        sendVerificationEmail,
        deleteWellbeingData,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
