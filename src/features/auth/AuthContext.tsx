import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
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
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { compressImageToDataUrl, saveUserFile } from '../../lib/fileStore';
import { trackEvent } from '../../lib/analytics';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../../lib/firebase';
import { getDeviceTimezone } from '../../lib/date';
import {
  XP_PER_LEVEL,
  type ProfileDetailsInput,
  type ThemeId,
  type UserProfile,
} from '../../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  firstName: string;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  calendarAccessToken: string | null;
  connectGoogleCalendar: () => Promise<string>;
  clearCalendarToken: () => void;
  connectWorkspaceIntegrations: () => Promise<{ email: string | null; scopes: string[] }>;
  awardXp: (delta: number) => Promise<void>;
  syncStreak: (streak: number) => Promise<void>;
  selectReward: (theme: ThemeId, sticker: string) => Promise<void>;
  setMemoryEnabled: (enabled: boolean) => Promise<void>;
  updateProfileDetails: (input: ProfileDetailsInput) => Promise<void>;
  uploadAvatar: (image: Blob) => Promise<void>;
  removeAvatar: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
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
];

async function deleteCollectionBestEffort(path: string): Promise<void> {
  // Delete in pages so large collections don't time out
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

const AuthContext = createContext<AuthContextValue | null>(null);

function deriveFirstName(user: User | null, profile: UserProfile | null): string {
  const raw = profile?.name || user?.displayName || user?.email?.split('@')[0] || 'bestie';
  const cleaned = raw.trim().split(/\s+/)[0] || 'bestie';
  return cleaned.toLowerCase();
}

async function bootstrapUserDoc(firebaseUser: User, explicitName?: string) {
  const userRef = doc(db, 'users', firebaseUser.uid);
  const path = `users/${firebaseUser.uid}`;
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      const displayName =
        explicitName?.trim() ||
        firebaseUser.displayName?.trim() ||
        firebaseUser.email?.split('@')[0] ||
        'Student';
      await setDoc(userRef, {
        name: displayName.slice(0, 120),
        email: (firebaseUser.email || '').slice(0, 254),
        photoURL: firebaseUser.photoURL || null,
        timezone: getDeviceTimezone().slice(0, 100),
        xp: 0,
        level: 0,
        currentStreak: 0,
        createdAt: serverTimestamp(),
      });
      void trackEvent('sign_up');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  // In-memory only (never persisted to localStorage/sessionStorage)
  const [calendarAccessToken, setCalendarAccessToken] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setCalendarAccessToken(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    const path = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    let cancelled = false;
    void bootstrapUserDoc(user).catch((err) => {
      if (!cancelled) console.error(err);
    });

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setProfile({
            name: typeof data.name === 'string' ? data.name : user.displayName || 'Student',
            email: typeof data.email === 'string' ? data.email : user.email || '',
            photoURL: typeof data.photoURL === 'string' ? data.photoURL : user.photoURL || null,
            timezone: typeof data.timezone === 'string' ? data.timezone : getDeviceTimezone(),
            xp: typeof data.xp === 'number' ? data.xp : 0,
            level: typeof data.level === 'number' ? data.level : 0,
            currentStreak: typeof data.currentStreak === 'number' ? data.currentStreak : 0,
            createdAt: data.createdAt ?? null,
            activeTheme: (data.activeTheme as ThemeId) || 'cream',
            activeSticker: typeof data.activeSticker === 'string' ? data.activeSticker : '✨',
            memoryEnabled: data.memoryEnabled !== false,
            username: typeof data.username === 'string' ? data.username : null,
            college: typeof data.college === 'string' ? data.college : null,
            branch: typeof data.branch === 'string' ? data.branch : null,
            year: typeof data.year === 'string' ? data.year : null,
            bio: typeof data.bio === 'string' ? data.bio : null,
            goals: typeof data.goals === 'string' ? data.goals : null,
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );

    const unsubscribeAvatar = onSnapshot(
      doc(db, 'users', uid, 'files', AVATAR_FILE_ID),
      (snap) => {
        const dataUrl = snap.exists() ? snap.data().dataUrl : null;
        setCustomAvatar(typeof dataUrl === 'string' && dataUrl.startsWith('data:image/') ? dataUrl : null);
      },
      (error) => {
        // Not fatal: fall back to the Google / stored photo URL
        console.warn('[profile] could not load custom photo:', error);
        setCustomAvatar(null);
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
      unsubscribeAvatar();
      setCustomAvatar(null);
    };
  }, [authReady, user]);

  // A custom uploaded photo wins over the Google / auth photo everywhere in the app
  const effectiveProfile = useMemo<UserProfile | null>(
    () => (profile ? { ...profile, photoURL: customAvatar ?? profile.photoURL } : null),
    [profile, customAvatar]
  );

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await bootstrapUserDoc(cred.user);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await bootstrapUserDoc(cred.user);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const trimmedName = name.trim();
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (trimmedName) {
      await updateProfile(cred.user, { displayName: trimmedName });
    }
    await bootstrapUserDoc(cred.user, trimmedName);
  };

  const sendResetEmail = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const signOutUser = async () => {
    setCalendarAccessToken(null);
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
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists()) return;
        const currentXp = typeof snap.data().xp === 'number' ? snap.data().xp : 0;
        const nextXp = Math.max(0, currentXp + delta);
        const nextLevel = Math.floor(nextXp / XP_PER_LEVEL);
        tx.update(userRef, {
          xp: nextXp,
          level: nextLevel,
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const syncStreak = async (streak: number) => {
    if (!user || !profile) return;
    if (profile.currentStreak === streak) return;
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        currentStreak: Math.max(0, streak),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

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
    // 384px JPEG ≈ 20–60 KB — small enough to keep in Firestore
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
    if (usesPassword) {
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
    if (newPassword.length < 8) throw new Error('New password must be at least 8 characters.');
    await reauthenticate(currentPassword);
    await updatePassword(current, newPassword);
  };

  const sendVerificationEmail = async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    await sendEmailVerification(current);
  };

  const deleteAccount = async (currentPassword?: string) => {
    const current = auth.currentUser;
    if (!current) throw new Error('Please sign in again.');
    const uid = current.uid;

    // Firebase requires a recent sign-in before deleting an account
    await reauthenticate(currentPassword);

    for (const sub of USER_SUBCOLLECTIONS) {
      await deleteCollectionBestEffort(`users/${uid}/${sub}`);
    }
    // Chat messages live one level deeper under each chat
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

    setCalendarAccessToken(null);
    await deleteUser(current);
  };

  const firstName = deriveFirstName(user, profile);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile: effectiveProfile,
        authReady,
        firstName,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetEmail,
        signOutUser,
        calendarAccessToken,
        connectGoogleCalendar,
        clearCalendarToken,
        connectWorkspaceIntegrations,
        awardXp,
        syncStreak,
        selectReward,
        setMemoryEnabled,
        updateProfileDetails,
        uploadAvatar,
        removeAvatar,
        changePassword,
        sendVerificationEmail,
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
