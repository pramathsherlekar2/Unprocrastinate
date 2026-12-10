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
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import type {
  CalendarEvent,
  HypeContextTag,
  HypePackId,
  HypeQuote,
  HypeWallSettings,
  ManifestGoal,
  SleepQuietWindow,
  TaskFont,
} from '../../types';
import { useAuth } from '../auth/AuthContext';
import { getNowInTimezone } from '../habits/habitUtils';
import { isInQuietHours } from '../notifications/useSmartNotifications';
import { selectContextAwareQuote, type BuiltInHypePack } from './hypePacks';
import { showAppNotification } from '../../lib/notify';

export function useHypeWall(params: {
  timezone: string;
  events: CalendarEvent[];
  streak: number;
  firstName: string;
  goals: ManifestGoal[];
  sleepQuietWindow?: SleepQuietWindow | null;
  quotesEnabled?: boolean;
}) {
  const {
    timezone,
    events,
    streak,
    firstName,
    goals,
    sleepQuietWindow,
    quotesEnabled = true,
  } = params;
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;

  const [quotes, setQuotes] = useState<HypeQuote[]>([]);
  const [quotesLimit, setQuotesLimit] = useState(60);
  const [settings, setSettings] = useState<HypeWallSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeHypeBanner, setActiveHypeBanner] = useState<HypeQuote | null>(null);
  const [seedOffset, setSeedOffset] = useState(0);

  const [nowInTz, setNowInTz] = useState(() => getNowInTimezone(timezone));
  const notifiedSlotsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setNowInTz(getNowInTimezone(timezone));
    const timer = window.setInterval(() => {
      setNowInTz(getNowInTimezone(timezone));
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [timezone]);

  useEffect(() => {
    if (!authReady || !uid) {
      setSettings(null);
      setSettingsLoading(false);
      return;
    }

    setSettingsLoading(true);
    const path = `users/${uid}/hypeWall/main/settings/config`;
    return onSnapshot(
      doc(db, path),
      (snap) => {
        if (snap.exists()) {
          setSettings({
            id: snap.id,
            ...(snap.data() as Omit<HypeWallSettings, 'id'>),
          });
        } else {
          setSettings(null);
        }
        setSettingsLoading(false);
      },
      (err) => {
        setSettingsLoading(false);
        reportListenerError(err, OperationType.GET, path);
      }
    );
  }, [authReady, uid]);

  const shouldLoadQuotes = Boolean(quotesEnabled || settings?.notificationsEnabled);

  useEffect(() => {
    if (!authReady || !uid) {
      setQuotes([]);
      setQuotesLoading(false);
      return;
    }
    if (!shouldLoadQuotes) {
      setQuotesLoading(false);
      return;
    }

    setQuotesLoading(true);
    const path = `users/${uid}/hypeWall/main/quotes`;
    return onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(quotesLimit)),
      (snap) => {
        setQuotes(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<HypeQuote, 'id'>),
          }))
        );
        setQuotesLoading(false);
      },
      (err) => {
        setQuotesLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
  }, [authReady, uid, shouldLoadQuotes, quotesLimit]);

  const loading = settingsLoading || quotesLoading;
  const loadMoreQuotes = useCallback(() => {
    setQuotesLimit((n) => n + 60);
  }, []);

  const homeQuotePick = useMemo(
    () =>
      selectContextAwareQuote({
        quotes,
        events,
        streak,
        dateKey: nowInTz.dateKey,
        purpose: 'home',
        seedOffset,
      }),
    [quotes, events, streak, nowInTz.dateKey, seedOffset]
  );

  const breakQuotePick = useMemo(
    () =>
      selectContextAwareQuote({
        quotes,
        events,
        streak,
        dateKey: nowInTz.dateKey,
        purpose: 'break',
        seedOffset: seedOffset + 1,
      }),
    [quotes, events, streak, nowInTz.dateKey, seedOffset]
  );

  const snoozeQuotePick = useMemo(
    () =>
      selectContextAwareQuote({
        quotes,
        events,
        streak,
        dateKey: nowInTz.dateKey,
        purpose: 'snooze',
        seedOffset,
      }),
    [quotes, events, streak, nowInTz.dateKey, seedOffset]
  );

  const notificationsEnabled = Boolean(settings?.notificationsEnabled);
  const reminderTimes = settings?.reminderTimes;

  // Scheduled Hype Wall notifications at user's chosen times
  useEffect(() => {
    if (!notificationsEnabled) return;
    if (!reminderTimes?.length) return;
    if (quotes.length === 0) return;
    if (
      sleepQuietWindow &&
      isInQuietHours(nowInTz.hhmm, sleepQuietWindow.bedtime, sleepQuietWindow.wakeTime)
    ) {
      return;
    }

    if (!reminderTimes.includes(nowInTz.hhmm)) return;
    const slotKey = `${nowInTz.dateKey}_${nowInTz.hhmm}`;
    if (notifiedSlotsRef.current.has(slotKey)) return;
    notifiedSlotsRef.current.add(slotKey);

    const pick = selectContextAwareQuote({
      quotes,
      events,
      streak,
      dateKey: nowInTz.dateKey,
      purpose: 'notification',
      seedOffset: nowInTz.hhmm.charCodeAt(0) + nowInTz.hhmm.charCodeAt(4),
    });
    if (!pick.quote) return;

    setActiveHypeBanner(pick.quote);

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        showAppNotification(`💬 hype wall · ${pick.reasonLabel || 'daily boost'}`, {
          body: `"${pick.quote.text}"`,
          scheduled: true,
        });
      } catch {
        // Ignore browser notification errors
      }
    }
  }, [notificationsEnabled, reminderTimes, quotes, events, streak, nowInTz.dateKey, nowInTz.hhmm, sleepQuietWindow]);

  const addQuote = useCallback(
    async (input: {
      text: string;
      author: string | null;
      pack: HypePackId;
      collections: string[];
      isFavorite?: boolean;
      font: TaskFont;
      textColor: string;
      bgHex: string;
      contextTags: HypeContextTag[];
    }) => {
      if (!uid) return null;
      const clean = input.text.trim().slice(0, 360);
      if (!clean) return null;

      const duplicate = quotes.find(
        (q) => q.text.toLowerCase() === clean.toLowerCase()
      );
      if (duplicate) return duplicate.id;

      const path = `users/${uid}/hypeWall/main/quotes`;
      try {
        const ref = await addDoc(
          collection(db, 'users', uid, 'hypeWall', 'main', 'quotes'),
          {
            text: clean,
            author: input.author?.trim().slice(0, 80) || null,
            pack: input.pack,
            collections: input.collections
              .map((c) => c.trim().slice(0, 40))
              .filter(Boolean)
              .slice(0, 10),
            isFavorite: input.isFavorite ?? false,
            font: input.font,
            textColor: input.textColor,
            bgHex: input.bgHex,
            contextTags: input.contextTags.slice(0, 6),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }
        );
        return ref.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save quote.');
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, quotes]
  );

  const importPackQuotes = useCallback(
    async (pack: BuiltInHypePack) => {
      for (const q of pack.quotes) {
        await addQuote({
          text: q.text,
          author: q.author ?? null,
          pack: pack.id,
          collections: [pack.defaultCollection],
          isFavorite: false,
          font: 'Bricolage Grotesque',
          textColor: pack.defaultTextColor,
          bgHex: pack.defaultBgHex,
          contextTags: [pack.defaultContextTag],
        });
      }
    },
    [addQuote]
  );

  const updateQuote = useCallback(
    async (
      quoteId: string,
      patch: Partial<
        Pick<
          HypeQuote,
          | 'text'
          | 'author'
          | 'collections'
          | 'isFavorite'
          | 'font'
          | 'textColor'
          | 'bgHex'
          | 'contextTags'
        >
      >
    ) => {
      if (!uid) return;
      await updateDoc(doc(db, 'users', uid, 'hypeWall', 'main', 'quotes', quoteId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    },
    [uid]
  );

  const toggleFavorite = useCallback(
    async (quote: HypeQuote) => {
      await updateQuote(quote.id, { isFavorite: !quote.isFavorite });
    },
    [updateQuote]
  );

  const deleteQuote = useCallback(
    async (quoteId: string) => {
      if (!uid) return;
      await deleteDoc(doc(db, 'users', uid, 'hypeWall', 'main', 'quotes', quoteId));
    },
    [uid]
  );

  const saveReminderSettings = useCallback(
    async (notificationsEnabled: boolean, reminderTimes: string[]) => {
      if (!uid) return;
      const validTimes = Array.from(
        new Set(
          reminderTimes
            .map((t) => t.trim())
            .filter((t) => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(t))
        )
      ).slice(0, 6);

      await setDoc(
        doc(db, 'users', uid, 'hypeWall', 'main', 'settings', 'config'),
        {
          notificationsEnabled,
          reminderTimes: validTimes,
          updatedAt: serverTimestamp(),
        }
      );
    },
    [uid]
  );

  const generatePersonalizedQuote = useCallback(
    async (vibe: string): Promise<string | null> => {
      if (!user) return null;
      setGeneratingAi(true);
      setError(null);
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/hype-wall/generate-quote', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            firstName,
            vibe,
            streak,
            upcomingExamTitle: homeQuotePick.upcomingExamTitle,
            goals: goals.map((g) => ({
              title: g.title,
              category: g.category,
              targetDate: g.targetDate,
            })),
          }),
        });

        const data = (await res.json()) as {
          text?: string;
          author?: string;
          suggestedCollection?: string;
          contextTag?: HypeContextTag;
          error?: string;
        };

        if (!res.ok || !data.text) {
          throw new Error(data.error || 'Could not generate quote from Sidekick.');
        }

        const id = await addQuote({
          text: data.text,
          author: data.author || 'sidekick',
          pack: 'sidekick',
          collections: data.suggestedCollection ? [data.suggestedCollection] : ['lock in'],
          isFavorite: true,
          font: 'Bricolage Grotesque',
          textColor: '#3F292B',
          bgHex: '#CDBDFF',
          contextTags: [data.contextTag || 'daily'],
        });
        return id;
      } catch (err) {
        setError(sanitizeAiErrorMessage(err));
        return null;
      } finally {
        setGeneratingAi(false);
      }
    },
    [user, firstName, streak, homeQuotePick.upcomingExamTitle, goals, addQuote]
  );

  return {
    quotes,
    hasMoreQuotes: quotes.length >= quotesLimit,
    loadMoreQuotes,
    settings,
    loading,
    generatingAi,
    error,
    setError,
    homeQuotePick,
    breakQuotePick,
    snoozeQuotePick,
    activeHypeBanner,
    dismissHypeBanner: () => setActiveHypeBanner(null),
    shuffleHomeQuote: () => setSeedOffset((s) => s + 1),
    addQuote,
    importPackQuotes,
    updateQuote,
    toggleFavorite,
    deleteQuote,
    saveReminderSettings,
    generatePersonalizedQuote,
  };
}
