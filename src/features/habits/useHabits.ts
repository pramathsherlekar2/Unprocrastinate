import { useCallback, useEffect, useState } from 'react';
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
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';
import { HABIT_XP, type Habit, type HabitLog } from '../../types';

export interface HabitInput {
  name: string;
  emoji: string;
  reminderTime: string | null;
  days: number[];
}

export function useHabits() {
  const { user, authReady, awardXp } = useAuth();
  const uid = user?.uid ?? null;

  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [habitsLoading, setHabitsLoading] = useState(true);
  const [logsLoading, setLogsLoading] = useState(true);
  const [logsLimit, setLogsLimit] = useState(180);

  useEffect(() => {
    if (!authReady || !uid) {
      setHabits([]);
      setHabitsLoading(false);
      return;
    }

    setHabitsLoading(true);
    const habitsPath = `users/${uid}/habits`;
    const habitsQ = query(
      collection(db, habitsPath),
      orderBy('createdAt', 'asc'),
      limit(100)
    );

    return onSnapshot(
      habitsQ,
      (snapshot) => {
        const list: Habit[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: typeof d.name === 'string' ? d.name : '',
            emoji: typeof d.emoji === 'string' ? d.emoji : '✨',
            reminderTime: typeof d.reminderTime === 'string' ? d.reminderTime : null,
            days: Array.isArray(d.days)
              ? d.days.filter((x): x is number => typeof x === 'number')
              : [0, 1, 2, 3, 4, 5, 6],
            createdAt: d.createdAt ?? null,
            archived: Boolean(d.archived),
          };
        });
        setHabits(list);
        setHabitsLoading(false);
      },
      (error) => {
        setHabitsLoading(false);
        reportListenerError(error, OperationType.LIST, habitsPath);
      }
    );
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) {
      setLogs([]);
      setLogsLoading(false);
      return;
    }

    setLogsLoading(true);
    const logsPath = `users/${uid}/habitLogs`;
    const logsQ = query(collection(db, logsPath), orderBy('date', 'desc'), limit(logsLimit));

    return onSnapshot(
      logsQ,
      (snapshot) => {
        const list: HabitLog[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            habitId: typeof d.habitId === 'string' ? d.habitId : '',
            date: typeof d.date === 'string' ? d.date : '',
            done: Boolean(d.done),
          };
        });
        setLogs(list);
        setLogsLoading(false);
      },
      (error) => {
        setLogsLoading(false);
        reportListenerError(error, OperationType.LIST, logsPath);
      }
    );
  }, [authReady, uid, logsLimit]);

  const loading = habitsLoading || logsLoading;
  const loadMoreLogs = useCallback(() => {
    setLogsLimit((n) => n + 180);
  }, []);

  const addHabit = useCallback(
    async (input: HabitInput): Promise<string | null> => {
      if (!uid) return null;
      const trimmed = input.name.trim().slice(0, 100);
      if (!trimmed || input.days.length === 0) return null;

      const path = `users/${uid}/habits`;
      try {
        const docRef = await addDoc(collection(db, path), {
          name: trimmed,
          emoji: (input.emoji || '✨').slice(0, 16),
          reminderTime: input.reminderTime || null,
          days: [...new Set(input.days)].sort((a, b) => a - b),
          createdAt: serverTimestamp(),
          archived: false,
        });
        return docRef.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
        return null;
      }
    },
    [uid]
  );

  const updateHabit = useCallback(
    async (habitId: string, input: HabitInput) => {
      if (!uid) return;
      const trimmed = input.name.trim().slice(0, 100);
      if (!trimmed || input.days.length === 0) return;

      const path = `users/${uid}/habits/${habitId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'habits', habitId), {
          name: trimmed,
          emoji: (input.emoji || '✨').slice(0, 16),
          reminderTime: input.reminderTime || null,
          days: [...new Set(input.days)].sort((a, b) => a - b),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const toggleArchiveHabit = useCallback(
    async (habit: Habit) => {
      if (!uid) return;
      const path = `users/${uid}/habits/${habit.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'habits', habit.id), {
          archived: !habit.archived,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      if (!uid) return;
      const path = `users/${uid}/habits/${habitId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const toggleHabitLog = useCallback(
    async (habitId: string, dateKey: string) => {
      if (!uid) return;
      const logId = `${habitId}_${dateKey}`;
      const path = `users/${uid}/habitLogs/${logId}`;
      const existingLog = logs.find((l) => l.id === logId);
      const nextDone = existingLog ? !existingLog.done : true;

      try {
        if (existingLog) {
          await updateDoc(doc(db, 'users', uid, 'habitLogs', logId), {
            done: nextDone,
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'habitLogs', logId), {
            habitId,
            date: dateKey,
            done: true,
          });
        }
        await awardXp(nextDone ? HABIT_XP : -HABIT_XP);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [uid, logs, awardXp]
  );

  return {
    habits,
    logs,
    loading,
    hasMoreLogs: logs.length >= logsLimit,
    loadMoreLogs,
    addHabit,
    updateHabit,
    toggleArchiveHabit,
    deleteHabit,
    toggleHabitLog,
  };
}
