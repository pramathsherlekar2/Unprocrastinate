import { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { notifyBlocked } from './blockedNotice';
import { dateFromKey, dateKeyOf, newDocId, tsToMs } from '../../lib/dateKeys';
import type {
  CalendarEvent,
  CopingSkill,
  ResultsDayRecord,
  ResultsOutcome,
  StrengthNote,
  ToolkitLogEntry,
} from '../../types';
import { useAuth } from '../auth/AuthContext';

export const SKILL_META: Record<CopingSkill, { label: string; emoji: string }> = {
  breathing: { label: 'box breathing', emoji: '🌬️' },
  grounding: { label: '5-4-3-2-1 grounding', emoji: '👀' },
  body_scan: { label: 'body scan', emoji: '🧘' },
  task_breakdown: { label: 'breaking a task down', emoji: '🧩' },
  asking_help: { label: 'reaching out to someone', emoji: '🫂' },
  wind_down: { label: 'evening wind-down', emoji: '🌙' },
  good_thing: { label: 'a small good thing', emoji: '🌼' },
  journal: { label: 'journaling', emoji: '✍️' },
};

const SKILLS = Object.keys(SKILL_META) as CopingSkill[];

/** Coping-skills toolkit + strengths journal. */
export function useGrowth(enabled = true) {
  const { user, isEmailVerified, profile } = useAuth();
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');
  const [logs, setLogs] = useState<ToolkitLogEntry[]>([]);
  const [logsLimit, setLogsLimit] = useState(100);
  const [strengths, setStrengths] = useState<StrengthNote[]>([]);
  const [strengthsLimit, setStrengthsLimit] = useState(30);

  useEffect(() => {
    if (!uid || !canAccess) {
      setLogs([]);
      return;
    }
    if (!enabled) return;
    return onSnapshot(
      query(
        collection(db, 'users', uid, 'wellbeing', 'growth', 'toolkitLog'),
        orderBy('createdAt', 'desc'),
        limit(logsLimit)
      ),
      (snap) =>
        setLogs(
          snap.docs
            .map((d) => {
              const data = d.data();
              return {
                id: d.id,
                skill: data.skill as CopingSkill,
                helped: typeof data.helped === 'boolean' ? data.helped : null,
                createdAt: data.createdAt ?? null,
              };
            })
            .filter((l) => SKILLS.includes(l.skill))
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/wellbeing/growth/toolkitLog`)
    );
  }, [uid, canAccess, enabled, logsLimit]);

  useEffect(() => {
    if (!uid || !canAccess) {
      setStrengths([]);
      return;
    }
    if (!enabled) return;
    return onSnapshot(
      query(
        collection(db, 'users', uid, 'wellbeing', 'growth', 'strengths'),
        orderBy('createdAt', 'desc'),
        limit(strengthsLimit)
      ),
      (snap) =>
        setStrengths(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              kind: data.kind === 'learned' ? 'learned' : 'went_well',
              text: String(data.text ?? ''),
              createdAt: data.createdAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/wellbeing/growth/strengths`)
    );
  }, [uid, canAccess, enabled, strengthsLimit]);

  const loadMoreLogs = useCallback(() => {
    setLogsLimit((n) => n + 100);
  }, []);

  const loadMoreStrengths = useCallback(() => {
    setStrengthsLimit((n) => n + 30);
  }, []);

  /** Records that a skill was used; returns the log id so the user can rate it. */
  const logSkill = useCallback(
    async (skill: CopingSkill): Promise<string | null> => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return null;
      }
      const id = newDocId();
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'growth', 'toolkitLog', id), {
          skill,
          helped: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/wellbeing/growth/toolkitLog/${id}`);
        return null;
      }
    },
    [uid, canAccess]
  );

  const rateSkill = useCallback(
    async (logId: string, helped: boolean) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'wellbeing', 'growth', 'toolkitLog', logId), {
          helped,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/wellbeing/growth/toolkitLog/${logId}`);
      }
    },
    [uid]
  );

  const addStrength = useCallback(
    async (kind: StrengthNote['kind'], text: string) => {
      if (!uid || !canAccess || !text.trim()) return;
      const id = newDocId();
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'growth', 'strengths', id), {
          kind,
          text: text.trim().slice(0, 300),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/wellbeing/growth/strengths/${id}`);
      }
    },
    [uid, canAccess]
  );

  const deleteStrength = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'wellbeing', 'growth', 'strengths', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/wellbeing/growth/strengths/${id}`);
      }
    },
    [uid]
  );

  const toolkit = useMemo(
    () =>
      SKILLS.map((skill) => {
        const mine = logs.filter((l) => l.skill === skill);
        const rated = mine.filter((l) => l.helped !== null);
        const helped = rated.filter((l) => l.helped).length;
        return {
          skill,
          ...SKILL_META[skill],
          uses: mine.length,
          rated: rated.length,
          helpedPct: rated.length ? Math.round((helped / rated.length) * 100) : null,
        };
      })
        .filter((t) => t.uses > 0)
        .sort((a, b) => (b.helpedPct ?? -1) - (a.helpedPct ?? -1) || b.uses - a.uses),
    [logs]
  );

  const monthHighlights = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return strengths.filter((s) => (tsToMs(s.createdAt) ?? Date.now()) >= start);
  }, [strengths]);

  const unratedLog = logs.find(
    (l) => l.helped === null && Date.now() - (tsToMs(l.createdAt) ?? Date.now()) < 6 * 3_600_000
  );

  return {
    logs,
    hasMoreLogs: logs.length >= logsLimit,
    loadMoreLogs,
    toolkit,
    logSkill,
    rateSkill,
    unratedLog,
    strengths,
    hasMoreStrengths: strengths.length >= strengthsLimit,
    loadMoreStrengths,
    monthHighlights,
    addStrength,
    deleteStrength,
  };
}

/** Results-day shield records + which results day is near. */
export function useResultsDays(events: CalendarEvent[], enabled = true) {
  const { user, isEmailVerified, profile } = useAuth();
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');
  const [records, setRecords] = useState<ResultsDayRecord[]>([]);

  useEffect(() => {
    if (!uid || !canAccess) {
      setRecords([]);
      return;
    }
    if (!enabled) return;
    return onSnapshot(
      query(collection(db, 'users', uid, 'wellbeing', 'results', 'days'), orderBy('dateKey', 'desc'), limit(20)),
      (snap) =>
        setRecords(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              eventId: String(data.eventId ?? d.id),
              eventTitle: String(data.eventTitle ?? ''),
              dateKey: String(data.dateKey ?? ''),
              planB: typeof data.planB === 'string' ? data.planB : null,
              talkTo: typeof data.talkTo === 'string' ? data.talkTo : null,
              futureNote: typeof data.futureNote === 'string' ? data.futureNote : null,
              outcome: data.outcome === 'good' || data.outcome === 'mixed' || data.outcome === 'hard' ? data.outcome : null,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/wellbeing/results/days`)
    );
  }, [uid, canAccess, enabled]);

  const saveRecord = useCallback(
    async (
      event: { id: string; title: string; dateKey: string },
      patch: Partial<Pick<ResultsDayRecord, 'planB' | 'talkTo' | 'futureNote' | 'outcome'>>
    ) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const existing = records.find((r) => r.id === event.id);
      const clip = (v: string | null | undefined, n: number) => (v && v.trim() ? v.trim().slice(0, n) : null);
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'results', 'days', event.id), {
          eventId: event.id,
          eventTitle: event.title.slice(0, 200) || 'results day',
          dateKey: event.dateKey,
          planB: clip(patch.planB !== undefined ? patch.planB : existing?.planB, 600),
          talkTo: clip(patch.talkTo !== undefined ? patch.talkTo : existing?.talkTo, 80),
          futureNote: clip(patch.futureNote !== undefined ? patch.futureNote : existing?.futureNote, 600),
          outcome: (patch.outcome !== undefined ? patch.outcome : existing?.outcome) ?? null,
          createdAt: existing?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/wellbeing/results/days/${event.id}`);
      }
    },
    [uid, canAccess, records]
  );

  const removeRecord = useCallback(
    async (eventId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'wellbeing', 'results', 'days', eventId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/wellbeing/results/days/${eventId}`);
      }
    },
    [uid]
  );

  const derived = useMemo(() => {
    const today = dateKeyOf(new Date());
    const todayMs = dateFromKey(today).getTime();
    const dayDiff = (key: string) => Math.round((dateFromKey(key).getTime() - todayMs) / 86_400_000);
    const marked = new Set(records.map((r) => r.id));
    const suggestions = events
      .filter((e) => /result/i.test(e.title) && !marked.has(e.id))
      .filter((e) => (tsToMs(e.startAt) ?? 0) >= todayMs)
      .slice(0, 3);
    const todayRecord = records.find((r) => r.dateKey === today) ?? null;
    const upcoming = records
      .filter((r) => dayDiff(r.dateKey) > 0 && dayDiff(r.dateKey) <= 3)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0] ?? null;
    const awaitingOutcome =
      records.find((r) => dayDiff(r.dateKey) < 0 && dayDiff(r.dateKey) >= -7 && r.outcome === null) ?? null;
    return { today, suggestions, todayRecord, upcoming, awaitingOutcome, daysUntil: dayDiff };
  }, [records, events]);

  return { records, saveRecord, removeRecord, ...derived };
}

export type ResultsDaysApi = ReturnType<typeof useResultsDays>;
export type GrowthApi = ReturnType<typeof useGrowth>;
export type { ResultsOutcome };
