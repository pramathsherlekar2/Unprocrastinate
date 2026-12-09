import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, isQuotaExceededError, QUOTA_EXCEEDED_MESSAGE } from '../../lib/firebase';
import type { FocusSession, SnoozeLog } from '../../types';
import { useAuth } from '../auth/AuthContext';
import { monthQueryRange } from './loreUtils';

interface LoreMonthData {
  focusSessions: FocusSession[];
  snoozes: SnoozeLog[];
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Loads the real focus sessions and snooze logs for one month straight from
 * Firestore (the app's live hooks only keep the most recent items).
 */
export function useLoreMonthData(monthKey: string, enabled: boolean): LoreMonthData {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [snoozes, setSnoozes] = useState<SnoozeLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!authReady || !enabled || !uid) return;
    let cancelled = false;
    const { start, end } = monthQueryRange(monthKey);
    const startTs = Timestamp.fromDate(start);
    const endTs = Timestamp.fromDate(end);

    setLoading(true);
    setError(null);

    const sessionsQ = query(
      collection(db, 'users', uid, 'focusSessions'),
      where('endedAt', '>=', startTs),
      where('endedAt', '<', endTs),
      limit(1000)
    );
    const snoozesQ = query(
      collection(db, 'users', uid, 'snoozes'),
      where('createdAt', '>=', startTs),
      where('createdAt', '<', endTs),
      limit(1000)
    );

    Promise.all([getDocs(sessionsQ), getDocs(snoozesQ)])
      .then(([sessionsSnap, snoozesSnap]) => {
        if (cancelled) return;
        setFocusSessions(
          sessionsSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              mode: data.mode === 'stopwatch' ? 'stopwatch' : 'timer',
              taskId: typeof data.taskId === 'string' ? data.taskId : null,
              startedAt: data.startedAt ?? null,
              endedAt: data.endedAt ?? null,
              durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : 0,
            } as FocusSession;
          })
        );
        setSnoozes(
          snoozesSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              taskId: typeof data.taskId === 'string' ? data.taskId : '',
              option: data.option,
              newDueAt: data.newDueAt ?? null,
              snoozeNumber: typeof data.snoozeNumber === 'number' ? data.snoozeNumber : 0,
              stuckReason: data.stuckReason ?? null,
              stuckNote: data.stuckNote ?? null,
              createdAt: data.createdAt ?? null,
            } as SnoozeLog;
          })
        );
      })
      .catch((err) => {
        console.error('[Lore Drop] could not load month data:', err);
        if (!cancelled) {
          setError(
            isQuotaExceededError(err)
              ? QUOTA_EXCEEDED_MESSAGE
              : 'couldn’t load this month’s lore. check your connection and retry.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, monthKey, enabled, nonce]);

  return { focusSessions, snoozes, loading, error, reload };
}
