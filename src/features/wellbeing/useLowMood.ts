import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
} from 'firebase/firestore';
import { createDebouncedWriter, shallowEqualRecord } from '../../lib/debounce';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import { addDays, dateKeyOf, newDocId, todayKey, tsToMs } from '../../lib/dateKeys';
import {
  MOOD_TAGS,
  type GoodThing,
  type LowMoodConfig,
  type MoodCheckIn,
  type MoodTag,
  type MoodValue,
  type Who5Result,
} from '../../types';
import { useAuth } from '../auth/AuthContext';

const DEFAULT_CONFIG: LowMoodConfig = {
  manualEnabled: false,
  gentleMode: false,
  includeWellbeingInLore: false,
  resultsGentleOffKey: null,
};

export const WHO5_QUESTIONS = [
  'I have felt cheerful and in good spirits',
  'I have felt calm and relaxed',
  'I have felt active and vigorous',
  'I woke up feeling fresh and rested',
  'my daily life has been filled with things that interest me',
];
export const WHO5_OPTIONS = [
  { value: 5, label: 'all of the time' },
  { value: 4, label: 'most of the time' },
  { value: 3, label: 'more than half the time' },
  { value: 2, label: 'less than half the time' },
  { value: 1, label: 'some of the time' },
  { value: 0, label: 'at no time' },
];
export const WHO5_LOW_SCORE = 13;
const WHO5_GAP_DAYS = 14;
const SUGGEST_DISMISS_KEY = 'unp_gentle_suggest_dismissed';

export function useLowMood(
  supportLowMoodEnabled: boolean,
  options?: { needCheckIns?: boolean; includeLoreWhenOpen?: boolean; needTools?: boolean }
) {
  const needCheckIns = options?.needCheckIns ?? true;
  const includeLoreWhenOpen = options?.includeLoreWhenOpen ?? false;
  const needTools = options?.needTools ?? true;

  const { user, isEmailVerified, profile } = useAuth();
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');

  const [config, setConfig] = useState<LowMoodConfig>(DEFAULT_CONFIG);
  const [checkIns, setCheckIns] = useState<MoodCheckIn[]>([]);
  const [checkInsLimit, setCheckInsLimit] = useState(60);
  const [goodThings, setGoodThings] = useState<GoodThing[]>([]);
  const [who5, setWho5] = useState<Who5Result[]>([]);
  const latestConfigRef = useRef<LowMoodConfig>(DEFAULT_CONFIG);
  const [suggestDismissedKey, setSuggestDismissedKey] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(SUGGEST_DISMISS_KEY);
    } catch {
      return null;
    }
  });

  const lowMoodEnabled = canAccess && (supportLowMoodEnabled || config.manualEnabled);
  const shouldLoadCheckIns =
    Boolean(uid && canAccess && lowMoodEnabled && (needCheckIns || (includeLoreWhenOpen && config.includeWellbeingInLore)));

  const configWriterRef = useRef(
    createDebouncedWriter<{ targetUid: string; next: LowMoodConfig }>(
      async ({ targetUid, next }) => {
        try {
          await setDoc(doc(db, 'users', targetUid, 'wellbeing', 'lowMoodConfig'), {
            manualEnabled: Boolean(next.manualEnabled),
            gentleMode: Boolean(next.gentleMode),
            includeWellbeingInLore: Boolean(next.includeWellbeingInLore),
            resultsGentleOffKey: next.resultsGentleOffKey ?? null,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${targetUid}/wellbeing/lowMoodConfig`);
        }
      },
      400
    )
  );

  useEffect(() => {
    return () => {
      void configWriterRef.current.flush();
    };
  }, []);

  useEffect(() => {
    if (!uid || !canAccess) {
      configWriterRef.current.cancel();
      latestConfigRef.current = DEFAULT_CONFIG;
      setConfig(DEFAULT_CONFIG);
      setCheckIns([]);
      setGoodThings([]);
      setWho5([]);
      return;
    }
    return onSnapshot(
      doc(db, 'users', uid, 'wellbeing', 'lowMoodConfig'),
      (snap) => {
        const d = snap.data();
        const next: LowMoodConfig = {
          manualEnabled: Boolean(d?.manualEnabled),
          gentleMode: Boolean(d?.gentleMode),
          includeWellbeingInLore: Boolean(d?.includeWellbeingInLore),
          resultsGentleOffKey: typeof d?.resultsGentleOffKey === 'string' ? d.resultsGentleOffKey : null,
        };
        latestConfigRef.current = next;
        setConfig(next);
      },
      (err) => reportListenerError(err, OperationType.GET, `users/${uid}/wellbeing/lowMoodConfig`)
    );
  }, [uid, canAccess]);

  useEffect(() => {
    if (!uid || !canAccess) {
      setCheckIns([]);
      return;
    }
    if (!shouldLoadCheckIns) return;

    const path = `users/${uid}/wellbeing/mood/checkins`;
    return onSnapshot(
      query(collection(db, 'users', uid, 'wellbeing', 'mood', 'checkins'), orderBy('dateKey', 'desc'), limit(checkInsLimit)),
      (snap) =>
        setCheckIns(
          snap.docs.map((d) => {
            const data = d.data();
            const mood = Math.min(5, Math.max(1, Number(data.mood) || 3)) as MoodValue;
            return {
              id: d.id,
              dateKey: String(data.dateKey ?? d.id),
              mood,
              note: typeof data.note === 'string' ? data.note : null,
              tags: Array.isArray(data.tags)
                ? (data.tags.filter((t: unknown) => (MOOD_TAGS as readonly string[]).includes(String(t))) as MoodTag[])
                : [],
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, path)
    );
  }, [uid, canAccess, shouldLoadCheckIns, checkInsLimit]);

  const loadMoreCheckIns = useCallback(() => {
    setCheckInsLimit((n) => n + 60);
  }, []);

  useEffect(() => {
    if (!uid || !canAccess) {
      setGoodThings([]);
      setWho5([]);
      return;
    }
    if (!lowMoodEnabled || !needTools) return;

    const base = ['users', uid, 'wellbeing'] as const;
    const unsubGoodThings = onSnapshot(
      query(collection(db, ...base, 'mood', 'goodThings'), orderBy('createdAt', 'asc'), limit(40)),
      (snap) =>
        setGoodThings(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title ?? ''),
              emoji: String(data.emoji ?? '🌼'),
              timesDone: typeof data.timesDone === 'number' ? data.timesDone : 0,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/wellbeing/mood/goodThings`)
    );
    const unsubWho5 = onSnapshot(
      query(collection(db, ...base, 'mood', 'who5'), orderBy('createdAt', 'desc'), limit(12)),
      (snap) =>
        setWho5(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              answers: Array.isArray(data.answers) ? data.answers.map(Number) : [],
              score: typeof data.score === 'number' ? data.score : 0,
              createdAt: data.createdAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/wellbeing/mood/who5`)
    );
    return () => {
      unsubGoodThings();
      unsubWho5();
    };
  }, [uid, canAccess, lowMoodEnabled, needTools]);

  const saveConfig = useCallback(
    async (patch: Partial<Omit<LowMoodConfig, 'updatedAt'>>) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, ageBand);
        return;
      }
      const prev = latestConfigRef.current;
      const next: LowMoodConfig = { ...prev, ...patch };
      if (shallowEqualRecord(prev, next)) return;
      latestConfigRef.current = next;
      setConfig(next);
      configWriterRef.current.schedule({ targetUid: uid, next });
    },
    [uid, canAccess, isEmailVerified, ageBand]
  );

  const today = todayKey();
  const todayCheckIn = checkIns.find((c) => c.dateKey === today) ?? null;

  const saveCheckIn = useCallback(
    async (mood: MoodValue, note: string, tags: MoodTag[]) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const key = todayKey();
      const existing = checkIns.find((c) => c.dateKey === key);
      const path = `users/${uid}/wellbeing/mood/checkins/${key}`;
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'mood', 'checkins', key), {
          dateKey: key,
          mood,
          note: note.trim() ? note.trim().slice(0, 280) : null,
          tags: Array.from(new Set(tags)).slice(0, 7),
          createdAt: existing?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, canAccess, checkIns]
  );

  const addGoodThing = useCallback(
    async (title: string, emoji: string) => {
      if (!uid || !canAccess || !title.trim()) return;
      const id = newDocId();
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'mood', 'goodThings', id), {
          title: title.trim().slice(0, 80),
          emoji: (emoji || '🌼').slice(0, 16),
          timesDone: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/wellbeing/mood/goodThings/${id}`);
      }
    },
    [uid, canAccess]
  );

  const markGoodThingDone = useCallback(
    async (thing: GoodThing) => {
      if (!uid) return;
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'mood', 'goodThings', thing.id), {
          title: thing.title,
          emoji: thing.emoji,
          timesDone: thing.timesDone + 1,
          createdAt: thing.createdAt,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/wellbeing/mood/goodThings/${thing.id}`);
      }
    },
    [uid]
  );

  const deleteGoodThing = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'wellbeing', 'mood', 'goodThings', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/wellbeing/mood/goodThings/${id}`);
      }
    },
    [uid]
  );

  const saveWho5 = useCallback(
    async (answers: number[]) => {
      if (!uid || !canAccess || answers.length !== 5) return null;
      const clean = answers.map((a) => Math.min(5, Math.max(0, Math.round(a))));
      const score = clean.reduce((sum, a) => sum + a, 0);
      const id = newDocId();
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'mood', 'who5', id), {
          answers: clean,
          score,
          createdAt: serverTimestamp(),
        });
        return score;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/wellbeing/mood/who5/${id}`);
        return null;
      }
    },
    [uid, canAccess]
  );

  const derived = useMemo(() => {
    const now = new Date();
    // 3 low check-ins (😣/😔) in the last 5 days
    const last5 = new Set(Array.from({ length: 5 }, (_, i) => dateKeyOf(addDays(now, -i))));
    const lowRecent = checkIns.filter((c) => last5.has(c.dateKey) && c.mood <= 2).length;
    const suggestGentle =
      lowMoodEnabled && !config.gentleMode && lowRecent >= 3 && suggestDismissedKey !== todayKey();

    // Trend: last 28 days
    const trend = Array.from({ length: 28 }, (_, i) => {
      const key = dateKeyOf(addDays(now, i - 27));
      return { key, mood: checkIns.find((c) => c.dateKey === key)?.mood ?? null };
    });

    // Tags on low days — only with enough data (5+ low days)
    const lowDays = checkIns.filter((c) => c.mood <= 2);
    let tagInsight: Array<{ tag: MoodTag; count: number }> = [];
    if (lowDays.length >= 5) {
      const counts = new Map<MoodTag, number>();
      lowDays.forEach((c) => c.tags.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1)));
      tagInsight = Array.from(counts.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);
    }

    const lastWho5Ms = tsToMs(who5[0]?.createdAt);
    const who5Due = lastWho5Ms == null || Date.now() - lastWho5Ms >= WHO5_GAP_DAYS * 86_400_000;
    const who5LowTwice =
      who5.length >= 2 && who5[0].score <= WHO5_LOW_SCORE && who5[1].score <= WHO5_LOW_SCORE;

    return { suggestGentle, trend, tagInsight, lowDayCount: lowDays.length, who5Due, who5LowTwice };
  }, [checkIns, who5, lowMoodEnabled, config.gentleMode, suggestDismissedKey]);

  const dismissGentleSuggestion = useCallback(() => {
    const key = todayKey();
    setSuggestDismissedKey(key);
    try {
      window.localStorage.setItem(SUGGEST_DISMISS_KEY, key);
    } catch {
      // ignore
    }
  }, []);

  return {
    lowMoodEnabled,
    config,
    saveConfig,
    checkIns,
    hasMoreCheckIns: checkIns.length >= checkInsLimit,
    loadMoreCheckIns,
    todayCheckIn,
    saveCheckIn,
    goodThings,
    addGoodThing,
    markGoodThingDone,
    deleteGoodThing,
    who5,
    saveWho5,
    dismissGentleSuggestion,
    ...derived,
  };
}
