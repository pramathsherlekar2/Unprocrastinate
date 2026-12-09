import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { createDebouncedWriter, shallowEqualRecord } from '../../lib/debounce';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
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
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const [supportProfile, setSupportProfile] = useState<WellbeingSupportProfile>(DEFAULT_SUPPORT);
  const [preferences, setPreferences] = useState<WellbeingPreferences>(DEFAULT_PREFERENCES);
  const [hasProfileDoc, setHasProfileDoc] = useState<boolean | null>(null);
  const [hasPrefsDoc, setHasPrefsDoc] = useState<boolean | null>(null);
  const [locallyDismissed, setLocallyDismissed] = useState(false);

  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');
  const latestSupportRef = useRef<WellbeingSupportProfile>(DEFAULT_SUPPORT);
  const latestPrefsRef = useRef<WellbeingPreferences>(DEFAULT_PREFERENCES);

  const supportWriterRef = useRef(
    createDebouncedWriter<{
      targetUid: string;
      payload: Pick<WellbeingSupportProfile, WellbeingSupportKey>;
    }>(async ({ targetUid, payload }) => {
      const profileRef = doc(db, 'users', targetUid, 'wellbeing', 'profile');
      try {
        await setDoc(profileRef, {
          sleep: Boolean(payload.sleep),
          learning: Boolean(payload.learning),
          focus: Boolean(payload.focus),
          social: Boolean(payload.social),
          toughTime: Boolean(payload.toughTime),
          lowMood: Boolean(payload.lowMood),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${targetUid}/wellbeing/profile`);
      }
    }, 300)
  );

  useEffect(() => {
    return () => {
      void supportWriterRef.current.flush();
    };
  }, []);

  useEffect(() => {
    if (!uid || !canAccess) {
      supportWriterRef.current.cancel();
      latestSupportRef.current = DEFAULT_SUPPORT;
      latestPrefsRef.current = DEFAULT_PREFERENCES;
      setSupportProfile(DEFAULT_SUPPORT);
      setPreferences(DEFAULT_PREFERENCES);
      setHasProfileDoc(null);
      setHasPrefsDoc(null);
      setLocallyDismissed(false);
      return;
    }

    try {
      setLocallyDismissed(window.localStorage.getItem(onboardingDismissKey(uid)) === '1');
    } catch {
      setLocallyDismissed(false);
    }

    const profileRef = doc(db, 'users', uid, 'wellbeing', 'profile');
    const prefsRef = doc(db, 'users', uid, 'wellbeing', 'preferences');

    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        setHasProfileDoc(snap.exists());
        if (snap.exists()) {
          const d = snap.data();
          const next: WellbeingSupportProfile = {
            sleep: Boolean(d.sleep),
            learning: Boolean(d.learning),
            focus: Boolean(d.focus),
            social: Boolean(d.social),
            toughTime: Boolean(d.toughTime),
            lowMood: Boolean(d.lowMood),
            updatedAt: d.updatedAt ?? null,
          };
          latestSupportRef.current = next;
          setSupportProfile(next);
        } else {
          latestSupportRef.current = DEFAULT_SUPPORT;
          setSupportProfile(DEFAULT_SUPPORT);
        }
      },
      (error) => {
        reportListenerError(error, OperationType.GET, `users/${uid}/wellbeing/profile`);
      }
    );

    const unsubPrefs = onSnapshot(
      prefsRef,
      (snap) => {
        setHasPrefsDoc(snap.exists());
        if (snap.exists()) {
          const d = snap.data();
          const nextPrefs: WellbeingPreferences = {
            campusCounsellingName:
              typeof d.campusCounsellingName === 'string' ? d.campusCounsellingName : null,
            campusCounsellingContact:
              typeof d.campusCounsellingContact === 'string' ? d.campusCounsellingContact : null,
            campusCounsellingHours:
              typeof d.campusCounsellingHours === 'string' ? d.campusCounsellingHours : null,
            onboardingCompletedAt: d.onboardingCompletedAt ?? null,
            updatedAt: d.updatedAt ?? null,
          };
          latestPrefsRef.current = nextPrefs;
          setPreferences(nextPrefs);
        } else {
          latestPrefsRef.current = DEFAULT_PREFERENCES;
          setPreferences(DEFAULT_PREFERENCES);
        }
      },
      (error) => {
        reportListenerError(error, OperationType.GET, `users/${uid}/wellbeing/preferences`);
      }
    );

    return () => {
      unsubProfile();
      unsubPrefs();
    };
  }, [uid, canAccess]);

  const markOnboardingSeen = useCallback(async () => {
    if (!uid) return;
    setLocallyDismissed(true);
    try {
      window.localStorage.setItem(onboardingDismissKey(uid), '1');
    } catch {
      // ignore storage errors
    }
    const prefs = latestPrefsRef.current;
    const prefsRef = doc(db, 'users', uid, 'wellbeing', 'preferences');
    try {
      await setDoc(prefsRef, {
        campusCounsellingName: prefs.campusCounsellingName ?? null,
        campusCounsellingContact: prefs.campusCounsellingContact ?? null,
        campusCounsellingHours: prefs.campusCounsellingHours ?? null,
        onboardingCompletedAt: prefs.onboardingCompletedAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wellbeing/preferences`);
    }
  }, [uid]);

  const saveSupportProfile = useCallback(
    async (next: Pick<WellbeingSupportProfile, WellbeingSupportKey>) => {
      if (!uid) return;
      if (!canAccess) {
        notifyBlocked(isEmailVerified, ageBand);
        return;
      }
      const prev = latestSupportRef.current;
      const cleanNext: Pick<WellbeingSupportProfile, WellbeingSupportKey> = {
        sleep: Boolean(next.sleep),
        learning: Boolean(next.learning),
        focus: Boolean(next.focus),
        social: Boolean(next.social),
        toughTime: Boolean(next.toughTime),
        lowMood: Boolean(next.lowMood),
      };
      const prevPick: Pick<WellbeingSupportProfile, WellbeingSupportKey> = {
        sleep: prev.sleep,
        learning: prev.learning,
        focus: prev.focus,
        social: prev.social,
        toughTime: prev.toughTime,
        lowMood: prev.lowMood,
      };
      if (shallowEqualRecord(prevPick, cleanNext)) return;
      const optimistic: WellbeingSupportProfile = { ...prev, ...cleanNext };
      latestSupportRef.current = optimistic;
      setSupportProfile(optimistic);
      supportWriterRef.current.schedule({ targetUid: uid, payload: cleanNext });
    },
    [uid, canAccess, isEmailVerified, ageBand]
  );

  const toggleSupportKey = useCallback(
    async (key: WellbeingSupportKey) => {
      const current = latestSupportRef.current;
      await saveSupportProfile({
        sleep: current.sleep,
        learning: current.learning,
        focus: current.focus,
        social: current.social,
        toughTime: current.toughTime,
        lowMood: current.lowMood,
        [key]: !current[key],
      });
    },
    [saveSupportProfile]
  );

  const saveCampusCounselling = useCallback(
    async (input: { name: string; contact: string; hours: string }) => {
      if (!uid) return;
      const clean = (v: string, max: number) => {
        const trimmed = v.trim().slice(0, max);
        return trimmed ? trimmed : null;
      };
      const prefs = latestPrefsRef.current;
      const prefsRef = doc(db, 'users', uid, 'wellbeing', 'preferences');
      try {
        await setDoc(prefsRef, {
          campusCounsellingName: clean(input.name, 120),
          campusCounsellingContact: clean(input.contact, 160),
          campusCounsellingHours: clean(input.hours, 120),
          onboardingCompletedAt: prefs.onboardingCompletedAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/wellbeing/preferences`);
      }
    },
    [uid]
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
