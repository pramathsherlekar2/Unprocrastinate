import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, OperationType, reportListenerError } from '../../lib/firebase';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { formatDueTimestamp } from '../../lib/date';
import { useAuth } from '../auth/AuthContext';
import type {
  CalendarEvent,
  DailyPlan,
  DailyPlanBlock,
  Habit,
  HabitLog,
  SleepQuietWindow,
  TaskItem,
  TimetableSlot,
} from '../../types';
import { getNowInTimezone } from '../habits/habitUtils';
import { computeDayAvailability } from '../timetable/timetableUtils';

interface UseDailyPlanParams {
  timezone: string;
  tasks: TaskItem[];
  tasksLoading: boolean;
  habits: Habit[];
  habitLogs: HabitLog[];
  habitsLoading: boolean;
  events: CalendarEvent[];
  eventsLoading: boolean;
  timetableSlots: TimetableSlot[];
  timetableLoading: boolean;
  sleepQuietWindow?: SleepQuietWindow | null;
  enabled?: boolean;
}

export function useDailyPlan(params: UseDailyPlanParams) {
  const {
    timezone,
    tasks,
    tasksLoading,
    habits,
    habitLogs,
    habitsLoading,
    events,
    eventsLoading,
    timetableSlots,
    timetableLoading,
    sleepQuietWindow,
    enabled = true,
  } = params;

  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const zoned = getNowInTimezone(timezone);
  const todayDateKey = zoned.dateKey;

  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [planChecked, setPlanChecked] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const autoAttemptedDateRef = useRef<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid) {
      setPlan(null);
      setPlanChecked(true);
      return;
    }
    if (!enabled) {
      setPlanChecked(true);
      return;
    }
    setPlanChecked(false);
    const path = `users/${uid}/dailyPlans/${todayDateKey}`;
    const unsub = onSnapshot(
      doc(db, path),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPlan({
            id: snap.id,
            dateKey: typeof data.dateKey === 'string' ? data.dateKey : todayDateKey,
            summary: typeof data.summary === 'string' ? data.summary : '',
            blocks: Array.isArray(data.blocks)
              ? (data.blocks as DailyPlanBlock[])
              : [],
            generatedAt: data.generatedAt ?? null,
          });
        } else {
          setPlan(null);
        }
        setPlanChecked(true);
      },
      (err) => {
        setPlanChecked(true);
        reportListenerError(err, OperationType.GET, path);
      }
    );
    return unsub;
  }, [authReady, uid, todayDateKey, enabled]);

  const openTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);

  const todayHabits = useMemo(() => {
    const doneSet = new Set(
      habitLogs
        .filter((l) => l.date === todayDateKey && l.done)
        .map((l) => l.habitId)
    );
    return habits
      .filter((h) => !h.archived && h.days.includes(zoned.weekday))
      .map((h) => ({
        name: h.name,
        emoji: h.emoji,
        reminderTime: h.reminderTime,
        done: doneSet.has(h.id),
      }));
  }, [habits, habitLogs, todayDateKey, zoned.weekday]);

  const todayEvents = useMemo(() => {
    return events
      .filter((ev) => {
        const startZoned = getNowInTimezone(timezone, ev.startAt.toDate());
        return startZoned.dateKey === todayDateKey;
      })
      .map((ev) => ({
        title: ev.title,
        type: ev.type,
        startTime: ev.startAt.toDate().toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        }),
        endTime: ev.endAt.toDate().toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        }),
      }));
  }, [events, timezone, todayDateKey]);

  const hasSourceData =
    openTasks.length > 0 || todayHabits.length > 0 || todayEvents.length > 0;

  const generateDailyPlan = useCallback(async () => {
    if (!uid || generating) return;
    if (!hasSourceData) return;

    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setGenerating(true);
    setError(null);

    try {
      const idToken = await currentUser.getIdToken();
      const todayAvail = computeDayAvailability(
        timetableSlots,
        zoned.weekday,
        sleepQuietWindow
      );
      const weekdayName = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
      });

      const res = await fetch('/api/sidekick/daily-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          todayDate: todayDateKey,
          weekday: weekdayName,
          currentTime: zoned.hhmm,
          timezone,
          freeWindows: todayAvail.freeWindows,
          openTasks: openTasks.slice(0, 18).map((t) => ({
            title: t.title,
            quadrant: t.quadrant,
            dueLabel: formatDueTimestamp(t.dueAt),
          })),
          todayHabits: todayHabits.filter((h) => !h.done),
          todayEvents,
          ...(sleepQuietWindow ? { sleepQuietWindow } : {}),
        }),
      });

      const data = (await res.json()) as {
        summary?: string;
        blocks?: DailyPlanBlock[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate today’s plan.');
      }

      const path = `users/${uid}/dailyPlans/${todayDateKey}`;
      await setDoc(doc(db, path), {
        dateKey: todayDateKey,
        summary: String(data.summary || 'locked in plan for today ✨').slice(0, 280),
        blocks: Array.isArray(data.blocks) ? data.blocks.slice(0, 12) : [],
        generatedAt: serverTimestamp(),
      });
    } catch (err) {
      setError(sanitizeAiErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  }, [
    uid,
    generating,
    hasSourceData,
    timetableSlots,
    zoned.weekday,
    zoned.hhmm,
    todayDateKey,
    timezone,
    openTasks,
    todayHabits,
    todayEvents,
    sleepQuietWindow,
  ]);

  // Auto-generate each morning / first open of the day if real items exist and no plan doc exists yet
  useEffect(() => {
    if (!enabled) return;
    const allLoaded =
      planChecked &&
      !tasksLoading &&
      !habitsLoading &&
      !eventsLoading &&
      !timetableLoading;
    if (!allLoaded || !uid || plan || generating || !hasSourceData) return;
    if (autoAttemptedDateRef.current === todayDateKey) return;

    autoAttemptedDateRef.current = todayDateKey;
    void generateDailyPlan();
  }, [
    enabled,
    planChecked,
    tasksLoading,
    habitsLoading,
    eventsLoading,
    timetableLoading,
    uid,
    plan,
    generating,
    hasSourceData,
    todayDateKey,
    generateDailyPlan,
  ]);

  return {
    plan,
    loading: !planChecked,
    generating,
    error,
    hasSourceData,
    replan: generateDailyPlan,
  };
}
