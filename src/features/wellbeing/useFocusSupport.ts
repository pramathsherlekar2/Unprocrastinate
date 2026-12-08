import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import { isDateInSleepQuietHours } from '../../lib/sleepUtils';
import type {
  CalendarEvent,
  FocusReward,
  FocusSupportConfig,
  QuickCaptureItem,
  SleepQuietWindow,
  TaskItem,
  TimetableSlot,
  TransitionWarning,
} from '../../types';
import { useAuth } from '../auth/AuthContext';

export const DEFAULT_FOCUS_CONFIG: FocusSupportConfig = {
  manualEnabled: false,
  nowNextOnly: false,
  bodyDoublingEnabled: false,
  ambientSound: 'off',
  hyperfocusAlertEnabled: true,
  transitionWarningEnabled: true,
  updatedAt: null,
};

const HYPERFOCUS_THRESHOLD_SECONDS = 90 * 60; // 90 minutes

export function isHardTask(task: TaskItem): boolean {
  return (
    task.quadrant === 'q1' ||
    task.quadrant === 'q2' ||
    (task.subtasks?.length ?? 0) >= 2 ||
    task.snoozeCount >= 1
  );
}

export function useFocusSupport(params: {
  supportFocusEnabled: boolean;
  timetableSlots: TimetableSlot[];
  events: CalendarEvent[];
  sleepQuietWindow: SleepQuietWindow | null;
  focusElapsedSeconds: number;
  isFocusRunning: boolean;
}) {
  const {
    supportFocusEnabled,
    timetableSlots,
    events,
    sleepQuietWindow,
    focusElapsedSeconds,
    isFocusRunning,
  } = params;

  const { user, isEmailVerified, profile } = useAuth();
  const canAccess = Boolean(user && isEmailVerified && profile?.ageBand === '18+');
  const uid = user?.uid ?? null;

  const [config, setConfig] = useState<FocusSupportConfig>(DEFAULT_FOCUS_CONFIG);
  const [rewards, setRewards] = useState<FocusReward[]>([]);
  const [captures, setCaptures] = useState<QuickCaptureItem[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [dismissedWarningIds, setDismissedWarningIds] = useState<Record<string, boolean>>({});
  const [hyperfocusAlertVisible, setHyperfocusAlertVisible] = useState(false);

  const hyperfocusNotifiedRunRef = useRef(false);
  const notifiedTransitionsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!uid || !canAccess) {
      setConfig(DEFAULT_FOCUS_CONFIG);
      setRewards([]);
      setCaptures([]);
      return;
    }

    const configPath = `users/${uid}/wellbeing/focusConfig`;
    const unsubConfig = onSnapshot(
      doc(db, configPath),
      (snap) => {
        if (!snap.exists()) {
          setConfig(DEFAULT_FOCUS_CONFIG);
          return;
        }
        const d = snap.data();
        const ambient =
          d.ambientSound === 'rain' || d.ambientSound === 'brown' || d.ambientSound === 'hum'
            ? d.ambientSound
            : 'off';
        setConfig({
          manualEnabled: Boolean(d.manualEnabled),
          nowNextOnly: Boolean(d.nowNextOnly),
          bodyDoublingEnabled: Boolean(d.bodyDoublingEnabled),
          ambientSound: ambient,
          hyperfocusAlertEnabled:
            typeof d.hyperfocusAlertEnabled === 'boolean' ? d.hyperfocusAlertEnabled : true,
          transitionWarningEnabled:
            typeof d.transitionWarningEnabled === 'boolean' ? d.transitionWarningEnabled : true,
          updatedAt: d.updatedAt ?? null,
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, configPath)
    );

    const rewardsPath = `users/${uid}/wellbeing/focus/rewards`;
    const unsubRewards = onSnapshot(
      query(collection(db, rewardsPath), orderBy('createdAt', 'asc'), limit(40)),
      (snap) => {
        setRewards(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: typeof data.title === 'string' ? data.title : '',
              emoji: typeof data.emoji === 'string' ? data.emoji : '🎁',
              timesUsed: typeof data.timesUsed === 'number' ? data.timesUsed : 0,
              lastUsedAt: data.lastUsedAt ?? null,
              createdAt: data.createdAt ?? null,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, rewardsPath)
    );

    const capturesPath = `users/${uid}/wellbeing/focus/captures`;
    const unsubCaptures = onSnapshot(
      query(collection(db, capturesPath), orderBy('createdAt', 'desc'), limit(80)),
      (snap) => {
        setCaptures(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              text: typeof data.text === 'string' ? data.text : '',
              createdAt: data.createdAt ?? null,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, capturesPath)
    );

    return () => {
      unsubConfig();
      unsubRewards();
      unsubCaptures();
    };
  }, [uid, canAccess]);

  const focusEnabled = supportFocusEnabled || config.manualEnabled;

  const saveFocusConfig = useCallback(
    async (patch: Partial<Omit<FocusSupportConfig, 'updatedAt'>>) => {
      if (!uid) return;
      if (!canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const merged: FocusSupportConfig = {
        ...config,
        ...patch,
        updatedAt: null,
      };
      const path = `users/${uid}/wellbeing/focusConfig`;
      try {
        await setDoc(doc(db, path), {
          manualEnabled: Boolean(merged.manualEnabled),
          nowNextOnly: Boolean(merged.nowNextOnly),
          bodyDoublingEnabled: Boolean(merged.bodyDoublingEnabled),
          ambientSound: merged.ambientSound,
          hyperfocusAlertEnabled: Boolean(merged.hyperfocusAlertEnabled),
          transitionWarningEnabled: Boolean(merged.transitionWarningEnabled),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, config, canAccess, isEmailVerified, profile?.ageBand]
  );

  // Hyperfocus 90-minute gentle nudge
  useEffect(() => {
    if (!isFocusRunning) {
      if (focusElapsedSeconds < 10) {
        hyperfocusNotifiedRunRef.current = false;
        setHyperfocusAlertVisible(false);
      }
      return;
    }
    if (!focusEnabled || !config.hyperfocusAlertEnabled) return;
    if (focusElapsedSeconds >= HYPERFOCUS_THRESHOLD_SECONDS && !hyperfocusNotifiedRunRef.current) {
      hyperfocusNotifiedRunRef.current = true;
      setHyperfocusAlertVisible(true);
      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted' &&
        !isDateInSleepQuietHours(new Date(), sleepQuietWindow)
      ) {
        try {
          new Notification('90 minutes of focus — gentle check-in', {
            body: 'Drink water, relax your shoulders, and stretch for a minute.',
            tag: 'unp-hyperfocus-90m',
          });
        } catch {
          // ignore notification error
        }
      }
    }
  }, [
    isFocusRunning,
    focusElapsedSeconds,
    focusEnabled,
    config.hyperfocusAlertEnabled,
    sleepQuietWindow,
  ]);

  // Transition warnings: 10 minutes before class or calendar event
  const transitionWarnings = useMemo<TransitionWarning[]>(() => {
    if (!focusEnabled || !config.transitionWarningEnabled) return [];
    const now = new Date(nowTick);
    const todayDay = now.getDay(); // 0=Sun..6=Sat
    const nowTotalMins = now.getHours() * 60 + now.getMinutes();
    const list: TransitionWarning[] = [];

    for (const slot of timetableSlots) {
      if (slot.day !== todayDay) continue;
      const match = /^(\d{2}):(\d{2})$/.exec(slot.startTime);
      if (!match) continue;
      const startMins = Number(match[1]) * 60 + Number(match[2]);
      const diffMins = startMins - nowTotalMins;
      if (diffMins >= 1 && diffMins <= 10) {
        const id = `class-${slot.id}-${now.toDateString()}-${slot.startTime}`;
        if (!dismissedWarningIds[id]) {
          list.push({
            id,
            kind: 'class',
            title: slot.room ? `${slot.subject} (${slot.room})` : slot.subject,
            startsAtLabel: slot.startTime,
            minutesUntil: diffMins,
            venueOrLink: slot.room ?? null,
          });
        }
      }
    }

    for (const ev of events) {
      const startMs = ev.startAt?.toMillis?.() ?? 0;
      if (!startMs) continue;
      const diffMins = Math.ceil((startMs - nowTick) / 60_000);
      if (diffMins >= 1 && diffMins <= 10) {
        const id = `event-${ev.id}-${startMs}`;
        if (!dismissedWarningIds[id]) {
          const timeStr = ev.startAt
            .toDate()
            .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
            .toLowerCase();
          list.push({
            id,
            kind: 'event',
            title: ev.title,
            startsAtLabel: timeStr,
            minutesUntil: diffMins,
            venueOrLink: ev.venueOrLink ?? null,
          });
        }
      }
    }

    return list.sort((a, b) => a.minutesUntil - b.minutesUntil).slice(0, 3);
  }, [focusEnabled, config.transitionWarningEnabled, nowTick, timetableSlots, events, dismissedWarningIds]);

  // Optional browser Notification for transition warnings
  useEffect(() => {
    if (transitionWarnings.length === 0) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (isDateInSleepQuietHours(new Date(), sleepQuietWindow)) return;

    for (const warn of transitionWarnings) {
      if (notifiedTransitionsRef.current.has(warn.id)) continue;
      notifiedTransitionsRef.current.add(warn.id);
      try {
        new Notification(`Start wrapping up · ${warn.minutesUntil}m left`, {
          body: `${warn.title} starts at ${warn.startsAtLabel}.`,
          tag: `unp-transition-${warn.id}`,
        });
      } catch {
        // ignore notification errors
      }
    }
  }, [transitionWarnings, sleepQuietWindow]);

  const dismissTransitionWarning = useCallback((id: string) => {
    setDismissedWarningIds((prev) => ({ ...prev, [id]: true }));
  }, []);

  const addReward = useCallback(
    async (title: string, emoji = '🎁') => {
      if (!uid) return;
      const cleanTitle = title.trim().slice(0, 120);
      if (!cleanTitle) return;
      const path = `users/${uid}/wellbeing/focus/rewards`;
      try {
        await addDoc(collection(db, path), {
          title: cleanTitle,
          emoji: emoji.trim().slice(0, 16) || '🎁',
          timesUsed: 0,
          lastUsedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteReward = useCallback(
    async (rewardId: string) => {
      if (!uid) return;
      const path = `users/${uid}/wellbeing/focus/rewards/${rewardId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const claimReward = useCallback(
    async (reward: FocusReward) => {
      if (!uid) return;
      const path = `users/${uid}/wellbeing/focus/rewards/${reward.id}`;
      try {
        await updateDoc(doc(db, path), {
          timesUsed: (reward.timesUsed || 0) + 1,
          lastUsedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const addCapture = useCallback(
    async (text: string) => {
      if (!uid) return;
      const clean = text.trim().slice(0, 300);
      if (!clean) return;
      const path = `users/${uid}/wellbeing/focus/captures`;
      try {
        await addDoc(collection(db, path), {
          text: clean,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteCapture = useCallback(
    async (captureId: string) => {
      if (!uid) return;
      const path = `users/${uid}/wellbeing/focus/captures/${captureId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const suggestTinyFirstStep = useCallback(
    async (taskTitle: string, quadrant?: string, futureNote?: string): Promise<string> => {
      if (!user) throw new Error('Please sign in first.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/focus/task-helper', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          taskTitle: taskTitle.trim().slice(0, 200),
          quadrant,
          futureNote: futureNote?.slice(0, 300),
          kind: 'tiny_step',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { tinyStep?: string; error?: string };
      if (!resp.ok || !data.tinyStep) {
        throw new Error(sanitizeAiErrorMessage(data.error, 'Could not suggest a tiny step right now.'));
      }
      return data.tinyStep;
    },
    [user]
  );

  const breakdownTask = useCallback(
    async (taskTitle: string, quadrant?: string, futureNote?: string): Promise<string[]> => {
      if (!user) throw new Error('Please sign in first.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/focus/task-helper', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          taskTitle: taskTitle.trim().slice(0, 200),
          quadrant,
          futureNote: futureNote?.slice(0, 300),
          kind: 'breakdown',
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { subtasks?: string[]; error?: string };
      if (!resp.ok || !Array.isArray(data.subtasks)) {
        throw new Error(sanitizeAiErrorMessage(data.error, 'Could not break down this task right now.'));
      }
      return data.subtasks;
    },
    [user]
  );

  return {
    focusEnabled,
    config,
    rewards,
    captures,
    transitionWarnings,
    hyperfocusAlertVisible,
    dismissHyperfocusAlert: () => setHyperfocusAlertVisible(false),
    dismissTransitionWarning,
    saveFocusConfig,
    addReward,
    deleteReward,
    claimReward,
    addCapture,
    deleteCapture,
    suggestTinyFirstStep,
    breakdownTask,
  };
}
