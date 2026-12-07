import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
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
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../../lib/firebase';
import { getDeviceTimezone } from '../../lib/date';
import { XP_PER_LEVEL, type ThemeId, type UserProfile } from '../../types';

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
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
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
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authReady, user]);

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

  const firstName = deriveFirstName(user, profile);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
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
