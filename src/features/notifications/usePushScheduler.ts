import { useEffect, useMemo, useRef, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { isPushOnThisDevice } from '../../lib/push';
import type { Habit, HabitLog, SleepQuietWindow, SubscriptionItem, TaskItem } from '../../types';
import { getNowInTimezone } from '../habits/habitUtils';
import { formatReminderTime } from '../habits/habitUtils';
import { formatMoney } from '../subscriptions/subscriptionUtils';
import { isInQuietHours, type NotificationSettings } from './useSmartNotifications';

/**
 * Keeps pushQueue filled with this user's reminders for the next 7 days, so the
 * server can deliver them even when the app is closed. Only changed items are
 * written (a local fingerprint map avoids re-reading the queue).
 */

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ITEMS = 80;
const DEBOUNCE_MS = 4000;

interface PushItem {
  key: string;
  title: string;
  body: string;
  sendAtMs: number;
  url?: string;
  /** Delivered even inside quiet hours (e.g. wind-down, urgent deadlines). */
  ignoreQuiet?: boolean;
}

function fnv(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/** Epoch ms for a wall-clock time (dateKey YYYY-MM-DD, hhmm HH:MM) in an IANA time zone. */
export function zonedTimeToMs(dateKey: string, hhmm: string, timeZone: string): number {
  const [y, mo, d] = dateKey.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const offsetAt = (ms: number) => {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).formatToParts(new Date(ms));
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
      return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) - ms;
    } catch {
      return -new Date(ms).getTimezoneOffset() * 60_000;
    }
  };
  const first = guess - offsetAt(guess);
  return guess - offsetAt(first);
}

function addDays(dateKey: string, n: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

function weekdayOf(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function daysBetween(fromKey: string, toKey: string): number {
  const a = fromKey.split('-').map(Number);
  const b = toKey.split('-').map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86_400_000);
}

function tsMs(ts: { toMillis?: () => number } | null | undefined): number | null {
  try {
    return ts?.toMillis ? ts.toMillis() : null;
  } catch {
    return null;
  }
}

export function usePushScheduler(params: {
  uid: string | null | undefined;
  ready: boolean;
  timezone: string;
  gentle: boolean;
  settings: NotificationSettings;
  upcoming: Array<{ key: string; title: string; body: string; sendAtMs: number; urgent: boolean }>;
  habits: Habit[];
  habitLogs: HabitLog[];
  tasks: TaskItem[];
  streak: number;
  dueFlashcards: number;
  subscriptions: SubscriptionItem[];
  sleepQuietWindow: SleepQuietWindow | null | undefined;
  windDown: { enabled: boolean; startHhmm: string | null };
  hype: { enabled: boolean; times: string[] };
}) {
  const { uid, ready, timezone, gentle, settings, upcoming, habits, habitLogs, tasks, streak, dueFlashcards, subscriptions, sleepQuietWindow, windDown, hype } =
    params;
  const [hasPushDevice, setHasPushDevice] = useState(false);
  const [hourTick, setHourTick] = useState(() => Math.floor(Date.now() / 3_600_000));

  // Is closed-app push on for this user on any device? (one read per session)
  useEffect(() => {
    if (!uid) {
      setHasPushDevice(false);
      return;
    }
    if (isPushOnThisDevice(uid)) {
      setHasPushDevice(true);
      return;
    }
    let cancelled = false;
    getDocs(query(collection(db, 'pushDevices'), where('uid', '==', uid), limit(1)))
      .then((snap) => !cancelled && setHasPushDevice(!snap.empty))
      .catch(() => undefined);
    const onChange = () => isPushOnThisDevice(uid) && setHasPushDevice(true);
    window.addEventListener('unp-push-changed', onChange);
    return () => {
      cancelled = true;
      window.removeEventListener('unp-push-changed', onChange);
    };
  }, [uid]);

  // Roll the 7-day window forward while the app stays open.
  useEffect(() => {
    const t = window.setInterval(() => setHourTick(Math.floor(Date.now() / 3_600_000)), 5 * 60_000);
    return () => window.clearInterval(t);
  }, []);

  const items = useMemo<PushItem[]>(() => {
    if (!uid || !ready || !hasPushDevice) return [];
    const now = Date.now();
    const today = getNowInTimezone(timezone).dateKey;
    const days = Array.from({ length: 8 }, (_, i) => addDays(today, i));
    const list: PushItem[] = [];

    // Tasks, events, registration deadlines (same messages as in-app reminders)
    for (const u of upcoming) {
      list.push({ key: u.key, title: u.title, body: u.body, sendAtMs: u.sendAtMs, ignoreQuiet: u.urgent });
    }

    // Habits
    const doneToday = new Set(habitLogs.filter((l) => l.done && l.date === today).map((l) => l.habitId));
    for (const h of habits) {
      if (h.archived || !h.reminderTime) continue;
      for (const day of days) {
        if (!h.days.includes(weekdayOf(day))) continue;
        if (day === today && doneToday.has(h.id)) continue;
        list.push({
          key: `habit:${h.id}:${day}:${h.reminderTime}`,
          title: `${h.emoji} habit reminder: ${h.name}`,
          body: `scheduled for ${formatReminderTime(h.reminderTime)} — keep your streak alive!`,
          sendAtMs: zonedTimeToMs(day, h.reminderTime, timezone),
          url: '/',
        });
      }
    }

    // Streak saver at 9 pm today if nothing is done yet
    if (!gentle && settings.streak && streak > 0) {
      const didSomething =
        doneToday.size > 0 ||
        tasks.some((t) => {
          const c = tsMs(t.completedAt);
          return t.completed && c != null && getNowInTimezone(timezone, new Date(c)).dateKey === today;
        });
      if (!didSomething) {
        list.push({
          key: `streak:${today}`,
          title: `🔥 your ${streak}-day streak ends tonight!`,
          body: 'finish one task or check off one habit before midnight.',
          sendAtMs: zonedTimeToMs(today, '21:00', timezone),
        });
      }
    }

    // Study Lab cards due (6 pm today)
    if (!gentle && settings.study && dueFlashcards > 0) {
      list.push({
        key: `study:${today}`,
        title: `🧠 ${dueFlashcards} flashcards due for revision`,
        body: 'a quick 10-minute review keeps them in your head.',
        sendAtMs: zonedTimeToMs(today, '18:00', timezone),
      });
    }

    // Subscriptions: charge / autopay and free-trial endings, 10 am on each reminder day
    if (settings.subscriptions) {
      for (const sub of subscriptions) {
        if (sub.status !== 'active') continue;
        const chargeMs = tsMs(sub.nextChargeAt);
        if (chargeMs != null) {
          const chargeDay = getNowInTimezone(timezone, new Date(chargeMs)).dateKey;
          for (const day of days) {
            const until = daysBetween(day, chargeDay);
            if (until < 0 || until > sub.reminderDays) continue;
            const rel = until === 0 ? 'today' : until === 1 ? 'tomorrow' : `in ${until} days`;
            list.push({
              key: `sub:${sub.id}:charge:${chargeMs}:${day}`,
              title: `💳 ${sub.name} ${formatMoney(sub.amount, sub.currency)} ${sub.autopay ? 'autopay' : 'due'} ${rel}`,
              body: 'keep it or cancel it — tap to manage.',
              sendAtMs: zonedTimeToMs(day, '10:00', timezone),
            });
          }
        }
        const trialMs = tsMs(sub.freeTrialEndsAt);
        if (trialMs != null) {
          const trialDay = getNowInTimezone(timezone, new Date(trialMs)).dateKey;
          for (const day of days) {
            const until = daysBetween(day, trialDay);
            if (until < 0 || until > 2) continue;
            const rel = until === 0 ? 'today' : until === 1 ? 'tomorrow' : `in ${until} days`;
            list.push({
              key: `sub:${sub.id}:trial:${trialMs}:${day}`,
              title: `⏳ ${sub.name} free trial ends ${rel}`,
              body: `renews at ${formatMoney(sub.amount, sub.currency)} if kept active.`,
              sendAtMs: zonedTimeToMs(day, '10:00', timezone),
              ignoreQuiet: until === 0,
            });
          }
        }
      }
    }

    // Lore Drop on the 1st of the month
    if (!gentle && settings.loreDrop) {
      for (const day of days) {
        if (day.endsWith('-01')) {
          list.push({
            key: `lore:${day}`,
            title: '📜 your monthly Lore Drop is here',
            body: 'see what last month really looked like 👀',
            sendAtMs: zonedTimeToMs(day, '10:00', timezone),
          });
        }
      }
    }

    // Sleep wind-down
    if (windDown.enabled && windDown.startHhmm) {
      for (const day of days) {
        list.push({
          key: `winddown:${day}`,
          title: 'time to wind down 🌙',
          body: `wind-down starts at ${windDown.startHhmm}. tap to park tomorrow's worries.`,
          sendAtMs: zonedTimeToMs(day, windDown.startHhmm, timezone),
          ignoreQuiet: true,
        });
      }
    }

    // Hype Wall daily boosts
    if (hype.enabled) {
      for (const time of hype.times.slice(0, 4)) {
        for (const day of days) {
          list.push({
            key: `hype:${day}:${time}`,
            title: '💬 hype wall · daily boost',
            body: 'your quote for right now is ready ✨',
            sendAtMs: zonedTimeToMs(day, time, timezone),
          });
        }
      }
    }

    const quiet = (ms: number) => {
      const hhmm = getNowInTimezone(timezone, new Date(ms)).hhmm;
      return (
        (settings.quietEnabled && isInQuietHours(hhmm, settings.quietStart, settings.quietEnd)) ||
        Boolean(sleepQuietWindow && isInQuietHours(hhmm, sleepQuietWindow.bedtime, sleepQuietWindow.wakeTime))
      );
    };

    return list
      .filter((i) => i.sendAtMs > now + 30_000 && i.sendAtMs <= now + WINDOW_MS)
      .filter((i) => i.ignoreQuiet || !quiet(i.sendAtMs))
      .sort((a, b) => a.sendAtMs - b.sendAtMs)
      .slice(0, MAX_ITEMS);
    // hourTick keeps the window moving forward
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, ready, hasPushDevice, timezone, gentle, settings, upcoming, habits, habitLogs, tasks, streak, dueFlashcards, subscriptions, sleepQuietWindow, windDown.enabled, windDown.startHhmm, hype.enabled, hype.times.join(','), hourTick]);

  const syncingRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (!uid || !ready || !hasPushDevice) return;
    const mapKey = `unp_push_sync_${uid}`;
    const sync = async () => {
      if (syncingRef.current) {
        pendingRef.current = true;
        return;
      }
      syncingRef.current = true;
      try {
        let prev: Record<string, { s: string; at: number }> = {};
        try {
          prev = JSON.parse(window.localStorage.getItem(mapKey) || '{}');
        } catch {
          prev = {};
        }
        const now = Date.now();
        const next: Record<string, { s: string; at: number }> = {};
        for (const item of items) {
          const id = `${uid}_${fnv(item.key)}`;
          const sig = fnv(`${item.title}|${item.body}|${item.sendAtMs}`);
          next[id] = { s: sig, at: item.sendAtMs };
          if (prev[id]?.s === sig) continue;
          try {
            await setDoc(doc(db, 'pushQueue', id), {
              uid,
              title: item.title.slice(0, 120),
              body: item.body.slice(0, 240),
              tag: item.key.slice(0, 120),
              url: item.url ?? '/',
              sendAtMs: Math.round(item.sendAtMs),
              updatedAt: serverTimestamp(),
            });
          } catch {
            delete next[id]; // retry on the next sync
          }
        }
        for (const [id, info] of Object.entries(prev)) {
          if (next[id] || info.at <= now) continue; // still wanted, or already sent by the server
          await deleteDoc(doc(db, 'pushQueue', id)).catch(() => undefined);
        }
        try {
          window.localStorage.setItem(mapKey, JSON.stringify(next));
        } catch {
          // ignore
        }
      } finally {
        syncingRef.current = false;
        if (pendingRef.current) {
          pendingRef.current = false;
          void sync();
        }
      }
    };
    const t = window.setTimeout(() => void sync(), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [uid, ready, hasPushDevice, items]);

  return { hasPushDevice };
}
