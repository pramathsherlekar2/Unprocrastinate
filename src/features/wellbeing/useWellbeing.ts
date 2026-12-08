import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import type {
  WellbeingPreferences,
  WellbeingSupportKey,
  WellbeingSupportProfile,
} from '../../types';

const DEFAULT_SUPPORT: WellbeingSupportProfile = {
  sleep: false,
  learning: false,
  focus: false,
  social: false,
  toughTime: false,
  lowMood: false,
  updatedAt: null,
};

const DEFAULT_PREFERENCES: WellbeingPreferences = {
  campusCounsellingName: null,
  campusCounsellingContact: null,
  campusCounsellingHours: null,
  onboardingCompletedAt: null,
  updatedAt: null,
};

function onboardingDismissKey(uid: string): string {
  return `unprocrastinate_support_onboarding_seen_${uid}`;
}

export function useWellbeing() {
  const { user, isEmailVerified, profile } = useAuth();
  const [supportProfile, setSupportProfile] = useState<WellbeingSupportProfile>(DEFAULT_SUPPORT);
  const [preferences, setPreferences] = useState<WellbeingPreferences>(DEFAULT_PREFERENCES);
  const [hasProfileDoc, setHasProfileDoc] = useState<boolean | null>(null);
  const [hasPrefsDoc, setHasPrefsDoc] = useState<boolean | null>(null);
  const [locallyDismissed, setLocallyDismissed] = useState(false);

  const canAccess = Boolean(user && isEmailVerified && profile?.ageBand === '18+');

  useEffect(() => {
    if (!user || !canAccess) {
      setSupportProfile(DEFAULT_SUPPORT);
      setPreferences(DEFAULT_PREFERENCES);
      setHasProfileDoc(null);
      setHasPrefsDoc(null);
      setLocallyDismissed(false);
      return;
    }

    try {
      setLocallyDismissed(window.localStorage.getItem(onboardingDismissKey(user.uid)) === '1');
    } catch {
      setLocallyDismissed(false);
    }

    const profileRef = doc(db, 'users', user.uid, 'wellbeing', 'profile');
    const prefsRef = doc(db, 'users', user.uid, 'wellbeing', 'preferences');

    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        setHasProfileDoc(snap.exists());
        if (snap.exists()) {
          const d = snap.data();
          setSupportProfile({
            sleep: Boolean(d.sleep),
            learning: Boolean(d.learning),
            focus: Boolean(d.focus),
            social: Boolean(d.social),
            toughTime: Boolean(d.toughTime),
            lowMood: Boolean(d.lowMood),
            updatedAt: d.updatedAt ?? null,
          });
        } else {
          setSupportProfile(DEFAULT_SUPPORT);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}/wellbeing/profile`);
      }
    );

    const unsubPrefs = onSnapshot(
      prefsRef,
      (snap) => {
        setHasPrefsDoc(snap.exists());
        if (snap.exists()) {
          const d = snap.data();
          setPreferences({
            campusCounsellingName:
              typeof d.campusCounsellingName === 'string' ? d.campusCounsellingName : null,
            campusCounsellingContact:
              typeof d.campusCounsellingContact === 'string' ? d.campusCounsellingContact : null,
            campusCounsellingHours:
              typeof d.campusCounsellingHours === 'string' ? d.campusCounsellingHours : null,
            onboardingCompletedAt: d.onboardingCompletedAt ?? null,
            updatedAt: d.updatedAt ?? null,
          });
        } else {
          setPreferences(DEFAULT_PREFERENCES);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}/wellbeing/preferences`);
      }
    );

    return () => {
      unsubProfile();
      unsubPrefs();
    };
  }, [user, canAccess]);

  const markOnboardingSeen = useCallback(async () => {
    if (!user) return;
    setLocallyDismissed(true);
    try {
      window.localStorage.setItem(onboardingDismissKey(user.uid), '1');
    } catch {
      // ignore storage errors
    }
    const prefsRef = doc(db, 'users', user.uid, 'wellbeing', 'preferences');
    try {
      await setDoc(prefsRef, {
        campusCounsellingName: preferences.campusCounsellingName ?? null,
        campusCounsellingContact: preferences.campusCounsellingContact ?? null,
        campusCounsellingHours: preferences.campusCounsellingHours ?? null,
        onboardingCompletedAt: preferences.onboardingCompletedAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/wellbeing/preferences`);
    }
  }, [user, preferences]);

  const saveSupportProfile = useCallback(
    async (next: Pick<WellbeingSupportProfile, WellbeingSupportKey>) => {
      if (!user) return;
      if (!canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const profileRef = doc(db, 'users', user.uid, 'wellbeing', 'profile');
      try {
        await setDoc(profileRef, {
          sleep: Boolean(next.sleep),
          learning: Boolean(next.learning),
          focus: Boolean(next.focus),
          social: Boolean(next.social),
          toughTime: Boolean(next.toughTime),
          lowMood: Boolean(next.lowMood),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/wellbeing/profile`);
      }
    },
    [user, canAccess, isEmailVerified, profile?.ageBand]
  );

  const toggleSupportKey = useCallback(
    async (key: WellbeingSupportKey) => {
      await saveSupportProfile({
        sleep: supportProfile.sleep,
        learning: supportProfile.learning,
        focus: supportProfile.focus,
        social: supportProfile.social,
        toughTime: supportProfile.toughTime,
        lowMood: supportProfile.lowMood,
        [key]: !supportProfile[key],
      });
    },
    [supportProfile, saveSupportProfile]
  );

  const saveCampusCounselling = useCallback(
    async (input: { name: string; contact: string; hours: string }) => {
      if (!user) return;
      const clean = (v: string, max: number) => {
        const trimmed = v.trim().slice(0, max);
        return trimmed ? trimmed : null;
      };
      const prefsRef = doc(db, 'users', user.uid, 'wellbeing', 'preferences');
      try {
        await setDoc(prefsRef, {
          campusCounsellingName: clean(input.name, 120),
          campusCounsellingContact: clean(input.contact, 160),
          campusCounsellingHours: clean(input.hours, 120),
          onboardingCompletedAt: preferences.onboardingCompletedAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/wellbeing/preferences`);
      }
    },
    [user, preferences.onboardingCompletedAt]
  );

  const shouldShowOnboarding =
    canAccess &&
    hasProfileDoc === false &&
    hasPrefsDoc !== null &&
    !preferences.onboardingCompletedAt &&
    !locallyDismissed;

  return {
    supportProfile,
    preferences,
    shouldShowOnboarding,
    toggleSupportKey,
    saveSupportProfile,
    saveCampusCounselling,
    markOnboardingSeen,
  };
}
