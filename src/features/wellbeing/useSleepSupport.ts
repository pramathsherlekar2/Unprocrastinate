import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  limit,
} from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { createDebouncedWriter, shallowEqualRecord } from '../../lib/debounce';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import { toDateKey } from '../../lib/date';
import {
  DEFAULT_SLEEP_SETTINGS,
  computeRealSleepInsights,
  deriveSleepSchedule,
  isTimeInWindow,
} from '../../lib/sleepUtils';
import type {
  FocusSession,
  SleepLogEntry,
  SleepQualityScore,
  SleepQuietWindow,
  SleepSettings,
  WorryNote,
} from '../../types';

export function useSleepSupport(
  supportSleepEnabled: boolean,
  focusSessions: FocusSession[],
  needLogsAndWorries = false
) {
  const { user, isEmailVerified, profile } = useAuth();
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const [settings, setSettings] = useState<SleepSettings>(DEFAULT_SLEEP_SETTINGS);
  const [logs, setLogs] = useState<SleepLogEntry[]>([]);
  const [worries, setWorries] = useState<WorryNote[]>([]);
  const [windDownActive, setWindDownActive] = useState(false);
  const [bannerDismissedDateKey, setBannerDismissedDateKey] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const latestSettingsRef = useRef<SleepSettings>(DEFAULT_SLEEP_SETTINGS);

  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');

  const settingsWriterRef = useRef(
    createDebouncedWriter<{ targetUid: string; merged: SleepSettings }>(
      async ({ targetUid, merged }) => {
        const ref = doc(db, 'users', targetUid, 'wellbeing', 'sleepSettings');
        try {
          await setDoc(ref, {
            manualEnabled: Boolean(merged.manualEnabled),
            wakeTime: merged.wakeTime,
            targetHours: Number(merged.targetHours),
            windDownEnabled: Boolean(merged.windDownEnabled),
            windDownNotify: Boolean(merged.windDownNotify),
            caffeineCurfewEnabled: Boolean(merged.caffeineCurfewEnabled),
            caffeineHoursBefore: Math.round(Number(merged.caffeineHoursBefore)),
            screenCurfewEnabled: Boolean(merged.screenCurfewEnabled),
            screenMinsBefore: Math.round(Number(merged.screenMinsBefore)),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${targetUid}/wellbeing/sleepSettings`);
        }
      },
      700
    )
  );

  useEffect(() => {
    return () => {
      void settingsWriterRef.current.flush();
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!uid || !canAccess) {
      settingsWriterRef.current.cancel();
      latestSettingsRef.current = DEFAULT_SLEEP_SETTINGS;
      setSettings(DEFAULT_SLEEP_SETTINGS);
      setLogs([]);
      setWorries([]);
      setWindDownActive(false);
      return;
    }

    const settingsRef = doc(db, 'users', uid, 'wellbeing', 'sleepSettings');
    return onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const next: SleepSettings = {
            manualEnabled: Boolean(d.manualEnabled),
            wakeTime: typeof d.wakeTime === 'string' ? d.wakeTime : DEFAULT_SLEEP_SETTINGS.wakeTime,
            targetHours:
              typeof d.targetHours === 'number' ? d.targetHours : DEFAULT_SLEEP_SETTINGS.targetHours,
            windDownEnabled:
              typeof d.windDownEnabled === 'boolean' ? d.windDownEnabled : true,
            windDownNotify: typeof d.windDownNotify === 'boolean' ? d.windDownNotify : true,
            caffeineCurfewEnabled: Boolean(d.caffeineCurfewEnabled),
            caffeineHoursBefore:
              typeof d.caffeineHoursBefore === 'number' ? d.caffeineHoursBefore : 8,
            screenCurfewEnabled: Boolean(d.screenCurfewEnabled),
            screenMinsBefore:
              typeof d.screenMinsBefore === 'number' ? d.screenMinsBefore : 30,
            updatedAt: d.updatedAt ?? null,
          };
          latestSettingsRef.current = next;
          setSettings(next);
        } else {
          latestSettingsRef.current = DEFAULT_SLEEP_SETTINGS;
          setSettings(DEFAULT_SLEEP_SETTINGS);
        }
      },
      (error) => {
        reportListenerError(error, OperationType.GET, `users/${uid}/wellbeing/sleepSettings`);
      }
    );
  }, [uid, canAccess]);

  const sleepEnabled = supportSleepEnabled || settings.manualEnabled;

  useEffect(() => {
    if (!uid || !canAccess) {
      setLogs([]);
      setWorries([]);
      return;
    }
    if (!sleepEnabled || !needLogsAndWorries) return;

    const logsQuery = query(
      collection(db, 'users', uid, 'wellbeing', 'sleep', 'logs'),
      orderBy('dateKey', 'desc'),
      limit(30)
    );
    const unsubLogs = onSnapshot(
      logsQuery,
      (snap) => {
        setLogs(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            const qRaw = Number(d.quality);
            const quality: SleepQualityScore =
              qRaw === 1 || qRaw === 2 || qRaw === 3 || qRaw === 4 ? qRaw : 3;
            return {
              dateKey: typeof d.dateKey === 'string' ? d.dateKey : docSnap.id,
              quality,
              hoursSlept: typeof d.hoursSlept === 'number' ? d.hoursSlept : null,
              note: typeof d.note === 'string' ? d.note : null,
              createdAt: d.createdAt ?? null,
              updatedAt: d.updatedAt ?? null,
            };
          })
        );
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, `users/${uid}/wellbeing/sleep/logs`);
      }
    );

    const worriesQuery = query(
      collection(db, 'users', uid, 'wellbeing', 'sleep', 'worries'),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubWorries = onSnapshot(
      worriesQuery,
      (snap) => {
        setWorries(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              text: typeof d.text === 'string' ? d.text : '',
              targetDateKey: typeof d.targetDateKey === 'string' ? d.targetDateKey : '',
              resolved: Boolean(d.resolved),
              createdAt: d.createdAt ?? null,
              updatedAt: d.updatedAt ?? null,
            };
          })
        );
      },
      (error) => {
        reportListenerError(error, OperationType.LIST, `users/${uid}/wellbeing/sleep/worries`);
      }
    );

    return () => {
      unsubLogs();
      unsubWorries();
    };
  }, [uid, canAccess, sleepEnabled, needLogsAndWorries]);

  const derived = useMemo(() => deriveSleepSchedule(settings), [settings]);

  const sleepQuietWindow: SleepQuietWindow | null = useMemo(
    () =>
      sleepEnabled
        ? {
            bedtime: derived.bedtime,
            wakeTime: derived.wakeTime,
          }
        : null,
    [sleepEnabled, derived.bedtime, derived.wakeTime]
  );

  const todayKey = toDateKey(nowTick);
  const inWindDownWindow =
    sleepEnabled &&
    settings.windDownEnabled &&
    isTimeInWindow(nowTick, derived.windDownStart, derived.wakeTime);

  const inCaffeineCurfew =
    sleepEnabled &&
    settings.caffeineCurfewEnabled &&
    isTimeInWindow(nowTick, derived.caffeineCurfewTime, derived.bedtime);

  const inScreenCurfew =
    sleepEnabled &&
    settings.screenCurfewEnabled &&
    isTimeInWindow(nowTick, derived.screenCurfewTime, derived.bedtime);

  const shouldShowWindDownBanner =
    inWindDownWindow && !windDownActive && bannerDismissedDateKey !== todayKey;

  const todayLog = useMemo(
    () => logs.find((l) => l.dateKey === todayKey) ?? null,
    [logs, todayKey]
  );

  const morningWorries = useMemo(
    () => worries.filter((w) => !w.resolved && w.targetDateKey <= todayKey),
    [worries, todayKey]
  );

  const insights = useMemo(
    () => computeRealSleepInsights(logs, focusSessions, derived.bedtime),
    [logs, focusSessions, derived.bedtime]
  );

  const saveSleepSettings = useCallback(
    async (partial: Partial<Omit<SleepSettings, 'updatedAt'>>) => {
      if (!uid) return;
      if (!canAccess) {
        notifyBlocked(isEmailVerified, ageBand);
        return;
      }
      const prev = latestSettingsRef.current;
      const merged: SleepSettings = { ...prev, ...partial };
      if (shallowEqualRecord(prev, merged)) return;
      latestSettingsRef.current = merged;
      setSettings(merged);
      settingsWriterRef.current.schedule({ targetUid: uid, merged });
    },
    [uid, canAccess, isEmailVerified, ageBand]
  );

  const logSleepCheckIn = useCallback(
    async (input: {
      dateKey?: string;
      quality: SleepQualityScore;
      hoursSlept?: number | null;
      note?: string | null;
    }) => {
      if (!uid) return;
      const dateKey = input.dateKey ?? toDateKey(new Date());
      const existing = logs.find((l) => l.dateKey === dateKey);
      const ref = doc(db, 'users', uid, 'wellbeing', 'sleep', 'logs', dateKey);
      const cleanNote = input.note ? input.note.trim().slice(0, 400) || null : null;
      const cleanHours =
        typeof input.hoursSlept === 'number' && !Number.isNaN(input.hoursSlept)
          ? Math.max(0, Math.min(24, Math.round(input.hoursSlept * 2) / 2))
          : null;
      try {
        await setDoc(ref, {
          dateKey,
          quality: input.quality,
          hoursSlept: cleanHours,
          note: cleanNote,
          createdAt: existing?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.WRITE,
          `users/${uid}/wellbeing/sleep/logs/${dateKey}`
        );
      }
    },
    [uid, logs]
  );

  const parkWorry = useCallback(
    async (rawText: string) => {
      if (!uid) return;
      const clean = rawText.trim().slice(0, 500);
      if (!clean) return;
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const targetDateKey = toDateKey(tomorrow);
      try {
        await addDoc(collection(db, 'users', uid, 'wellbeing', 'sleep', 'worries'), {
          text: clean,
          targetDateKey,
          resolved: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}/wellbeing/sleep/worries`);
      }
    },
    [uid]
  );

  const resolveWorry = useCallback(
    async (worryId: string, resolved = true) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'wellbeing', 'sleep', 'worries', worryId), {
          resolved,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.UPDATE,
          `users/${uid}/wellbeing/sleep/worries/${worryId}`
        );
      }
    },
    [uid]
  );

  const deleteWorry = useCallback(
    async (worryId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'wellbeing', 'sleep', 'worries', worryId));
      } catch (error) {
        handleFirestoreError(
          error,
          OperationType.DELETE,
          `users/${uid}/wellbeing/sleep/worries/${worryId}`
        );
      }
    },
    [uid]
  );

  // Gentle wind-down local browser notification once per day when enabled
  useEffect(() => {
    if (!inWindDownWindow || !settings.windDownNotify || typeof window === 'undefined') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const notifKey = `unp_winddown_notif_${uid ?? 'anon'}_${todayKey}`;
    try {
      if (window.localStorage.getItem(notifKey) === '1') return;
      window.localStorage.setItem(notifKey, '1');
      const n = new Notification('time to wind down 🌙', {
        body: `wind-down started at ${derived.windDownStart}. tap to park tomorrow's worries.`,
        tag: `winddown-${todayKey}`,
      });
      n.onclick = () => {
        window.focus();
        n.close();
      };
    } catch {
      // ignore storage/notification errors
    }
  }, [inWindDownWindow, settings.windDownNotify, derived.windDownStart, todayKey, uid]);

  return {
    sleepEnabled,
    settings,
    derived,
    sleepQuietWindow,
    logs,
    todayLog,
    worries,
    morningWorries,
    insights,
    windDownActive,
    setWindDownActive,
    inWindDownWindow,
    inCaffeineCurfew,
    inScreenCurfew,
    shouldShowWindDownBanner,
    dismissWindDownBanner: () => setBannerDismissedDateKey(todayKey),
    saveSleepSettings,
    logSleepCheckIn,
    parkWorry,
    resolveWorry,
    deleteWorry,
  };
}
