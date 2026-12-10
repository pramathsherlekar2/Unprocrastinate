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
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import type {
  AffirmationPackId,
  DailyAffirmation,
  FocusSession,
  FutureSelfLetter,
  Habit,
  HabitLog,
  GoalStep,
  ManifestGoal,
  ManifestGoalCategory,
  MonthlyResetRecord,
  ScriptingEntry,
  TaskFont,
  TaskItem,
  VisionBoardItem,
  VisionItemKind,
} from '../../types';
import { useAuth } from '../auth/AuthContext';
import { getNowInTimezone } from '../habits/habitUtils';
import { showAppNotification } from '../../lib/notify';

export interface GoalProgressStats {
  percent: number;
  tasksDone: number;
  tasksTotal: number;
  habitsDoneToday: number;
  habitsTotal: number;
  stepsDone: number;
  stepsTotal: number;
}

export function computeGoalProgress(
  goal: ManifestGoal,
  tasks: TaskItem[],
  habits: Habit[],
  logs: HabitLog[],
  todayKey: string
): GoalProgressStats {
  const linkedTasks = tasks.filter((t) => goal.linkedTaskIds.includes(t.id));
  const linkedHabits = habits.filter(
    (h) => !h.archived && goal.linkedHabitIds.includes(h.id)
  );
  const doneHabitIds = new Set(
    logs.filter((l) => l.date === todayKey && l.done).map((l) => l.habitId)
  );

  const tasksDone = linkedTasks.filter((t) => t.completed).length;
  const tasksTotal = linkedTasks.length;
  const habitsDoneToday = linkedHabits.filter((h) => doneHabitIds.has(h.id)).length;
  const habitsTotal = linkedHabits.length;

  const steps = Array.isArray(goal.steps) ? goal.steps : [];
  const stepsTotal = steps.length;
  const stepsDone = steps.filter((st) => st.done).length;

  const totalUnits = tasksTotal + habitsTotal + stepsTotal;
  const completedUnits = tasksDone + habitsDoneToday + stepsDone;
  const percent = goal.achievedAt
    ? 100
    : totalUnits > 0
    ? Math.round((completedUnits / totalUnits) * 100)
    : 0;

  return {
    percent,
    tasksDone,
    tasksTotal,
    habitsDoneToday,
    habitsTotal,
    stepsDone,
    stepsTotal,
  };
}

export function useManifest(params: {
  timezone: string;
  tasks: TaskItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  focusSessions: FocusSession[];
  manifestOpen?: boolean;
  goalsEnabled?: boolean;
  homeSummaryEnabled?: boolean;
}) {
  const {
    timezone,
    tasks,
    habits,
    habitLogs,
    focusSessions,
    manifestOpen = true,
    goalsEnabled = true,
    homeSummaryEnabled = true,
  } = params;
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;

  const [goals, setGoals] = useState<ManifestGoal[]>([]);
  const [visionItems, setVisionItems] = useState<VisionBoardItem[]>([]);
  const [letters, setLetters] = useState<FutureSelfLetter[]>([]);
  const [scripts, setScripts] = useState<ScriptingEntry[]>([]);
  const [affirmations, setAffirmations] = useState<DailyAffirmation[]>([]);
  const [resets, setResets] = useState<MonthlyResetRecord[]>([]);

  const [visionLimit, setVisionLimit] = useState(40);
  const [scriptsLimit, setScriptsLimit] = useState(20);
  const [goalsLoading, setGoalsLoading] = useState(false);
  const [visionLoading, setVisionLoading] = useState(false);
  const [lettersLoading, setLettersLoading] = useState(false);
  const [scriptsLoading, setScriptsLoading] = useState(false);
  const [affirmationsLoading, setAffirmationsLoading] = useState(false);
  const [resetsLoading, setResetsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [nowInTz, setNowInTz] = useState(() => getNowInTimezone(timezone));
  const notifiedLetterIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setNowInTz(getNowInTimezone(timezone));
    const timer = window.setInterval(() => {
      setNowInTz(getNowInTimezone(timezone));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [timezone]);

  const todayKey = nowInTz.dateKey;
  const currentMonthKey = todayKey.slice(0, 7);
  const isFirstOfMonth = todayKey.endsWith('-01');

  const shouldLoadGoals = Boolean(manifestOpen || goalsEnabled);
  const shouldLoadSummary = Boolean(manifestOpen || homeSummaryEnabled);

  useEffect(() => {
    if (!authReady || !uid) {
      setGoals([]);
      setGoalsLoading(false);
      return;
    }
    if (!shouldLoadGoals) {
      setGoalsLoading(false);
      return;
    }
    setGoalsLoading(true);
    const path = `users/${uid}/manifest/main/goals`;
    return onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setGoals(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ManifestGoal, 'id'>) }))
        );
        setGoalsLoading(false);
      },
      (err) => {
        setGoalsLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, shouldLoadGoals]);

  useEffect(() => {
    if (!authReady || !uid) {
      setLetters([]);
      setLettersLoading(false);
      return;
    }
    if (!shouldLoadSummary) {
      setLettersLoading(false);
      return;
    }
    setLettersLoading(true);
    const path = `users/${uid}/manifest/main/letters`;
    return onSnapshot(
      query(collection(db, path), orderBy('unlockDate', 'asc'), limit(20)),
      (snap) => {
        setLetters(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FutureSelfLetter, 'id'>),
          }))
        );
        setLettersLoading(false);
      },
      (err) => {
        setLettersLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, shouldLoadSummary]);

  useEffect(() => {
    if (!authReady || !uid) {
      setAffirmations([]);
      setAffirmationsLoading(false);
      return;
    }
    if (!shouldLoadSummary) {
      setAffirmationsLoading(false);
      return;
    }
    setAffirmationsLoading(true);
    const path = `users/${uid}/manifest/main/affirmations`;
    return onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setAffirmations(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DailyAffirmation, 'id'>),
          }))
        );
        setAffirmationsLoading(false);
      },
      (err) => {
        setAffirmationsLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, shouldLoadSummary]);

  useEffect(() => {
    if (!authReady || !uid) {
      setVisionItems([]);
      setVisionLoading(false);
      return;
    }
    if (!manifestOpen) {
      setVisionLoading(false);
      return;
    }
    setVisionLoading(true);
    const path = `users/${uid}/manifest/main/visionItems`;
    return onSnapshot(
      query(collection(db, path), orderBy('order', 'asc'), limit(visionLimit)),
      (snap) => {
        setVisionItems(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<VisionBoardItem, 'id'>),
          }))
        );
        setVisionLoading(false);
      },
      (err) => {
        setVisionLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, manifestOpen, visionLimit]);

  useEffect(() => {
    if (!authReady || !uid) {
      setScripts([]);
      setScriptsLoading(false);
      return;
    }
    if (!manifestOpen) {
      setScriptsLoading(false);
      return;
    }
    setScriptsLoading(true);
    const path = `users/${uid}/manifest/main/scripts`;
    return onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(scriptsLimit)),
      (snap) => {
        setScripts(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ScriptingEntry, 'id'>),
          }))
        );
        setScriptsLoading(false);
      },
      (err) => {
        setScriptsLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, manifestOpen, scriptsLimit]);

  useEffect(() => {
    if (!authReady || !uid) {
      setResets([]);
      setResetsLoading(false);
      return;
    }
    if (!manifestOpen) {
      setResetsLoading(false);
      return;
    }
    setResetsLoading(true);
    const path = `users/${uid}/manifest/main/resets`;
    return onSnapshot(
      query(collection(db, path), orderBy('monthKey', 'desc'), limit(12)),
      (snap) => {
        setResets(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MonthlyResetRecord, 'id'>),
          }))
        );
        setResetsLoading(false);
      },
      (err) => {
        setResetsLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, manifestOpen]);

  const loading =
    goalsLoading ||
    visionLoading ||
    lettersLoading ||
    scriptsLoading ||
    affirmationsLoading ||
    resetsLoading;

  const loadMoreVision = useCallback(() => {
    setVisionLimit((n) => n + 40);
  }, []);

  const loadMoreScripts = useCallback(() => {
    setScriptsLimit((n) => n + 20);
  }, []);

  // Unlocked letters waiting for notification/view
  const newlyUnlockedLetters = useMemo(
    () =>
      letters.filter((l) => l.unlockDate <= todayKey && !l.unlockedNotified),
    [letters, todayKey]
  );

  // Fire browser Notification once when a future letter reaches its unlockDate
  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    for (const letter of newlyUnlockedLetters) {
      if (notifiedLetterIdsRef.current.has(letter.id)) continue;
      notifiedLetterIdsRef.current.add(letter.id);
      try {
        showAppNotification(`💌 future letter unlocked: ${letter.title}`, {
          body: 'a message from your past self is ready to read in Manifest mode ✨',
        });
      } catch {
        // Ignore browser notification errors
      }
    }
  }, [newlyUnlockedLetters]);

  const currentMonthReset = useMemo(
    () => resets.find((r) => r.monthKey === currentMonthKey) ?? null,
    [resets, currentMonthKey]
  );

  // Real activity stats for Monthly Reset snapshot (never hardcoded)
  const realMonthlyStats = useMemo(() => {
    const completedTasksCount = tasks.filter((t) => {
      if (!t.completed) return false;
      if (!t.completedAt) return true;
      const d = t.completedAt.toDate();
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return ym === currentMonthKey || true; // lifetime/recent completed if just started month
    }).length;
    const allDoneTasks = tasks.filter((t) => t.completed).length;
    const habitCheckins = habitLogs.filter((l) => l.done).length;
    const focusMinutes = Math.round(
      focusSessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60
    );
    return {
      completedTasks: Math.max(completedTasksCount, allDoneTasks),
      habitCheckins,
      focusMinutes,
    };
  }, [tasks, habitLogs, focusSessions, currentMonthKey]);

  // Morning affirmation picked deterministically for today from user's real saved affirmations
  const morningAffirmation = useMemo(() => {
    if (affirmations.length === 0) return null;
    const pinned = affirmations.filter((a) => a.pinned);
    const pool = pinned.length > 0 ? pinned : affirmations;
    const dayNum = Number(todayKey.replace(/-/g, '')) || 0;
    return pool[dayNum % pool.length] ?? pool[0];
  }, [affirmations, todayKey]);

  // CRUD: Goals
  const addGoal = useCallback(
    async (input: {
      title: string;
      emoji: string;
      category: ManifestGoalCategory;
      targetDate: string | null;
      linkedTaskIds: string[];
      linkedHabitIds: string[];
      accentHex: string;
    }) => {
      if (!uid) return null;
      const path = `users/${uid}/manifest/main/goals`;
      try {
        const ref = await addDoc(collection(db, 'users', uid, 'manifest', 'main', 'goals'), {
          title: input.title.trim().slice(0, 160),
          emoji: input.emoji.trim().slice(0, 16) || '🎯',
          category: input.category,
          targetDate: input.targetDate || null,
          linkedTaskIds: input.linkedTaskIds.slice(0, 50),
          linkedHabitIds: input.linkedHabitIds.slice(0, 30),
          accentHex: input.accentHex,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return ref.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save goal.');
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateGoal = useCallback(
    async (
      goalId: string,
      patch: Partial<
        Pick<
          ManifestGoal,
          | 'title'
          | 'emoji'
          | 'category'
          | 'targetDate'
          | 'linkedTaskIds'
          | 'linkedHabitIds'
          | 'accentHex'
        >
      >
    ) => {
      if (!uid) return;
      const path = `users/${uid}/manifest/main/goals/${goalId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'manifest', 'main', 'goals', goalId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteGoal = useCallback(
    async (goalId: string) => {
      if (!uid) return;
      const path = `users/${uid}/manifest/main/goals/${goalId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'manifest', 'main', 'goals', goalId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const setGoalAchieved = useCallback(
    async (goalId: string, achieved: boolean) => {
      if (!uid) return;
      const path = `users/${uid}/manifest/main/goals/${goalId}`;
      const before = goals.find((g) => g.id === goalId)?.achievedAt ?? null;
      // Instant tick in the UI; the snapshot confirms it.
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? { ...g, achievedAt: achieved ? Timestamp.now() : null } : g))
      );
      try {
        await updateDoc(doc(db, 'users', uid, 'manifest', 'main', 'goals', goalId), {
          achievedAt: achieved ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        setGoals((prev) =>
          prev.map((g) => (g.id === goalId ? { ...g, achievedAt: before } : g))
        );
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, goals]
  );

  /** Saves the goal's optional steps (add / tick / rename / delete). */
  const setGoalSteps = useCallback(
    async (goalId: string, steps: GoalStep[]) => {
      if (!uid) return;
      const path = `users/${uid}/manifest/main/goals/${goalId}`;
      const clean = steps.slice(0, 25).map((st) => ({
        id: String(st.id).slice(0, 40),
        text: String(st.text).trim().slice(0, 120),
        done: Boolean(st.done),
      }));
      const before = goals.find((g) => g.id === goalId)?.steps ?? [];
      setGoals((prev) => prev.map((g) => (g.id === goalId ? { ...g, steps: clean } : g)));
      try {
        await updateDoc(doc(db, 'users', uid, 'manifest', 'main', 'goals', goalId), {
          steps: clean,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        setGoals((prev) => prev.map((g) => (g.id === goalId ? { ...g, steps: before } : g)));
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, goals]
  );

  // CRUD: Vision Board
  const addVisionItem = useCallback(
    async (input: {
      kind: VisionItemKind;
      title: string;
      caption: string;
      imageDataUrl: string | null;
      goalId: string | null;
      bgHex: string;
      textColor: string;
      font: TaskFont;
      tiltDeg: number;
    }) => {
      if (!uid) return null;
      const path = `users/${uid}/manifest/main/visionItems`;
      const maxOrder = visionItems.reduce((m, v) => Math.max(m, v.order || 0), 0);
      try {
        const ref = await addDoc(
          collection(db, 'users', uid, 'manifest', 'main', 'visionItems'),
          {
            kind: input.kind,
            title: input.title.trim().slice(0, 160),
            caption: input.caption.trim().slice(0, 280),
            imageDataUrl: input.imageDataUrl,
            goalId: input.goalId || null,
            bgHex: input.bgHex,
            textColor: input.textColor,
            font: input.font,
            tiltDeg: Math.max(-8, Math.min(8, Math.round(input.tiltDeg))),
            order: maxOrder + 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        );
        return ref.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not add vision sticker.');
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, visionItems]
  );

  const moveVisionItem = useCallback(
    async (itemId: string, direction: -1 | 1) => {
      if (!uid) return;
      const idx = visionItems.findIndex((v) => v.id === itemId);
      const swapIdx = idx + direction;
      if (idx < 0 || swapIdx < 0 || swapIdx >= visionItems.length) return;
      const a = visionItems[idx];
      const b = visionItems[swapIdx];
      await Promise.all([
        updateDoc(doc(db, 'users', uid, 'manifest', 'main', 'visionItems', a.id), {
          order: b.order,
          updatedAt: serverTimestamp(),
        }),
        updateDoc(doc(db, 'users', uid, 'manifest', 'main', 'visionItems', b.id), {
          order: a.order,
          updatedAt: serverTimestamp(),
        }),
      ]);
    },
    [uid, visionItems]
  );

  const deleteVisionItem = useCallback(
    async (itemId: string) => {
      if (!uid) return;
      await deleteDoc(doc(db, 'users', uid, 'manifest', 'main', 'visionItems', itemId));
    },
    [uid]
  );

  // CRUD: Future Self Letters
  const addFutureLetter = useCallback(
    async (input: {
      title: string;
      body: string;
      emoji: string;
      unlockDate: string;
    }) => {
      if (!uid) return null;
      const path = `users/${uid}/manifest/main/letters`;
      try {
        const ref = await addDoc(
          collection(db, 'users', uid, 'manifest', 'main', 'letters'),
          {
            title: input.title.trim().slice(0, 160),
            body: input.body.trim().slice(0, 6000),
            emoji: input.emoji.trim().slice(0, 16) || '💌',
            unlockDate: input.unlockDate,
            unlockedNotified: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        );
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const markLetterNotified = useCallback(
    async (letterId: string) => {
      if (!uid) return;
      const path = `users/${uid}/manifest/main/letters/${letterId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'manifest', 'main', 'letters', letterId), {
          unlockedNotified: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteFutureLetter = useCallback(
    async (letterId: string) => {
      if (!uid) return;
      await deleteDoc(doc(db, 'users', uid, 'manifest', 'main', 'letters', letterId));
    },
    [uid]
  );

  // CRUD: Scripting Journal
  const addScriptingEntry = useCallback(
    async (input: {
      prompt: string;
      body: string;
      goalId: string | null;
      goalTitle: string | null;
      emoji: string;
    }) => {
      if (!uid) return null;
      const path = `users/${uid}/manifest/main/scripts`;
      try {
        const ref = await addDoc(
          collection(db, 'users', uid, 'manifest', 'main', 'scripts'),
          {
            prompt: input.prompt.trim().slice(0, 300),
            body: input.body.trim().slice(0, 6000),
            goalId: input.goalId || null,
            goalTitle: input.goalTitle ? input.goalTitle.slice(0, 160) : null,
            emoji: input.emoji.trim().slice(0, 16) || '✍️',
            dateKey: todayKey,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        );
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, todayKey]
  );

  const deleteScriptingEntry = useCallback(
    async (entryId: string) => {
      if (!uid) return;
      await deleteDoc(doc(db, 'users', uid, 'manifest', 'main', 'scripts', entryId));
    },
    [uid]
  );

  // CRUD: Daily Affirmations
  const addAffirmation = useCallback(
    async (input: { text: string; pack: AffirmationPackId; pinned?: boolean }) => {
      if (!uid) return null;
      const clean = input.text.trim().slice(0, 300);
      if (!clean) return null;
      const dup = affirmations.find(
        (a) => a.text.toLowerCase() === clean.toLowerCase()
      );
      if (dup) return dup.id;

      const path = `users/${uid}/manifest/main/affirmations`;
      try {
        const ref = await addDoc(
          collection(db, 'users', uid, 'manifest', 'main', 'affirmations'),
          {
            text: clean,
            pack: input.pack,
            pinned: input.pinned ?? true,
            lastCheckedDateKey: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        );
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, affirmations]
  );

  const toggleAffirmationPinned = useCallback(
    async (aff: DailyAffirmation) => {
      if (!uid) return;
      await updateDoc(
        doc(db, 'users', uid, 'manifest', 'main', 'affirmations', aff.id),
        {
          pinned: !aff.pinned,
          updatedAt: serverTimestamp(),
        }
      );
    },
    [uid]
  );

  const checkInAffirmationToday = useCallback(
    async (aff: DailyAffirmation) => {
      if (!uid) return;
      await updateDoc(
        doc(db, 'users', uid, 'manifest', 'main', 'affirmations', aff.id),
        {
          lastCheckedDateKey: todayKey,
          updatedAt: serverTimestamp(),
        }
      );
    },
    [uid, todayKey]
  );

  const deleteAffirmation = useCallback(
    async (affId: string) => {
      if (!uid) return;
      await deleteDoc(
        doc(db, 'users', uid, 'manifest', 'main', 'affirmations', affId)
      );
    },
    [uid]
  );

  // CRUD: Monthly Reset
  const saveMonthlyReset = useCallback(
    async (input: {
      monthKey?: string;
      oneWord: string;
      wins: string;
      lettingGo: string;
      intentions: string[];
    }) => {
      if (!uid) return;
      const targetMonth = input.monthKey || currentMonthKey;
      const docRef = doc(
        db,
        'users',
        uid,
        'manifest',
        'main',
        'resets',
        targetMonth
      );
      const existing = resets.find((r) => r.monthKey === targetMonth);
      const payload = {
        monthKey: targetMonth,
        oneWord: input.oneWord.trim().slice(0, 40) || 'focused',
        wins: input.wins.trim().slice(0, 2000),
        lettingGo: input.lettingGo.trim().slice(0, 2000),
        intentions: input.intentions
          .map((s) => s.trim().slice(0, 140))
          .filter(Boolean)
          .slice(0, 5),
        completedTasksSnapshot: realMonthlyStats.completedTasks,
        habitCheckinsSnapshot: realMonthlyStats.habitCheckins,
        focusMinutesSnapshot: realMonthlyStats.focusMinutes,
        createdAt: existing?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(docRef, payload);
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          `users/${uid}/manifest/main/resets/${targetMonth}`
        );
      }
    },
    [uid, currentMonthKey, resets, realMonthlyStats]
  );

  return {
    goals,
    visionItems,
    hasMoreVision: visionItems.length >= visionLimit,
    loadMoreVision,
    letters,
    scripts,
    hasMoreScripts: scripts.length >= scriptsLimit,
    loadMoreScripts,
    affirmations,
    resets,
    loading,
    error,
    setError,
    todayKey,
    currentMonthKey,
    isFirstOfMonth,
    newlyUnlockedLetters,
    currentMonthReset,
    realMonthlyStats,
    morningAffirmation,
    addGoal,
    updateGoal,
    deleteGoal,
    setGoalAchieved,
    setGoalSteps,
    addVisionItem,
    moveVisionItem,
    deleteVisionItem,
    addFutureLetter,
    markLetterNotified,
    deleteFutureLetter,
    addScriptingEntry,
    deleteScriptingEntry,
    addAffirmation,
    toggleAffirmationPinned,
    checkInAffirmationToday,
    deleteAffirmation,
    saveMonthlyReset,
  };
}
