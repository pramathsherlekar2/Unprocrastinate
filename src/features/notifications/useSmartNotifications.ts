import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CalendarEvent, HabitLog, SleepQuietWindow, SubscriptionItem, TaskItem, TimetableSlot } from '../../types';
import { DEFAULT_EVENT_REMINDERS_MIN } from '../../types';
import { zonedTimeToMs } from '../../lib/zonedTime';
import { getNowInTimezone } from '../habits/habitUtils';
import { daysUntilDate, formatMoney, formatRelativeDays } from '../subscriptions/subscriptionUtils';
import { showAppNotification } from '../../lib/notify';

export type NotificationTone = 'chill' | 'normal' | 'savage';

export interface NotificationSettings {
  tasks: boolean;
  events: boolean;
  subscriptions: boolean;
  streak: boolean;
  study: boolean;
  loreDrop: boolean;
  classes: boolean;
  quietEnabled: boolean;
  quietStart: string; // HH:MM
  quietEnd: string; // HH:MM
  tone: NotificationTone;
}

export type SmartAlertKind =
  | 'task'
  | 'event'
  | 'deadline'
  | 'subscription'
  | 'streak'
  | 'study'
  | 'lore'
  | 'class'
  | 'test';

export interface SmartAlert {
  id: string; // unique fire key
  kind: SmartAlertKind;
  emoji: string;
  title: string;
  body: string;
  taskId?: string;
  eventId?: string;
  urgent?: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  tasks: true,
  events: true,
  subscriptions: true,
  streak: true,
  study: true,
  loreDrop: true,
  classes: true,
  quietEnabled: true,
  quietStart: '23:00',
  quietEnd: '07:00',
  tone: 'normal',
};

const SETTINGS_KEY = 'unprocrastinate.notifications.settings.v1';
const FIRED_KEY = 'unprocrastinate.notifications.fired.v1';
const CHECK_EVERY_MS = 30_000;
const GRACE_MS = 30 * 60 * 1000; // alerts stay "fresh" for 30 min after their fire time
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage may be unavailable (private mode) — reminders still work for this session
  }
}

function readFired(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(FIRED_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const cutoff = Date.now() - 21 * DAY;
    return Object.fromEntries(Object.entries(parsed).filter(([, t]) => t > cutoff));
  } catch {
    return {};
  }
}

export function isInQuietHours(hhmm: string, start: string, end: string): boolean {
  if (start === end) return false;
  return start < end ? hhmm >= start && hhmm < end : hhmm >= start || hhmm < end;
}

function toMs(ts: { toMillis?: () => number } | null | undefined): number | null {
  if (!ts || typeof ts.toMillis !== 'function') return null;
  try {
    return ts.toMillis();
  } catch {
    return null;
  }
}

/** Same message, three moods. */
function phrase(tone: NotificationTone, chill: string, normal: string, savage: string) {
  return tone === 'chill' ? chill : tone === 'savage' ? savage : normal;
}

function whenLabel(msUntil: number): string {
  if (msUntil <= 2 * MIN) return 'now';
  if (msUntil < HOUR) return `in ${Math.round(msUntil / MIN)} min`;
  if (msUntil < DAY) return `in ${Math.round(msUntil / HOUR)} h`;
  const days = Math.round(msUntil / DAY);
  if (days === 7) return 'in 1 week';
  return days === 1 ? 'tomorrow' : `in ${days} days`;
}

interface Candidate extends SmartAlert {
  fireAt: number;
}

export function useSmartNotifications(params: {
  tasks: TaskItem[];
  events: CalendarEvent[];
  subscriptions?: SubscriptionItem[];
  timetableSlots?: TimetableSlot[];
  habitLogs: HabitLog[];
  dueFlashcards: number;
  streak: number;
  timezone: string;
  permission: NotificationPermission | 'unsupported';
  ready: boolean;
  sleepQuietWindow?: SleepQuietWindow | null;
  /** Gentle mode: chill tone, only urgent tasks + events, no streak/study/lore nudges. */
  gentle?: boolean;
}) {
  const {
    tasks,
    events,
    subscriptions = [],
    timetableSlots = [],
    habitLogs,
    dueFlashcards,
    streak,
    timezone,
    permission,
    ready,
    sleepQuietWindow,
    gentle = false,
  } = params;
  const [settings, setSettings] = useState<NotificationSettings>(() =>
    readJson(SETTINGS_KEY, DEFAULT_NOTIFICATION_SETTINGS)
  );
  const [alerts, setAlerts] = useState<SmartAlert[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const firedRef = useRef<Record<string, number>>(readFired());

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), CHECK_EVERY_MS);
    return () => window.clearInterval(t);
  }, []);

  const updateSettings = useCallback((patch: Partial<NotificationSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      writeJson(SETTINGS_KEY, next);
      return next;
    });
  }, []);

  const candidates = useMemo<Candidate[]>(() => {
    if (!ready) return [];
    const tone = gentle ? 'chill' : settings.tone;
    const list: Candidate[] = [];
    const zoned = getNowInTimezone(timezone, new Date(nowMs));

    if (settings.tasks) {
      for (const t of tasks) {
        if (t.completed) continue;
        if (gentle && t.quadrant !== 'q1') continue;
        const due = toMs(t.dueAt);
        if (due == null) continue;
        const offsets = t.quadrant === 'q1' ? [HOUR, 15 * MIN, 0] : [15 * MIN, 0];
        for (const off of offsets) {
          const urgent = t.quadrant === 'q1';
          const when = whenLabel(off);
          list.push({
            id: `task:${t.id}:${due}:${off}`,
            kind: 'task',
            emoji: urgent ? '🚨' : '⏰',
            title:
              off === 0
                ? phrase(tone, `${t.title} is due now`, `⏰ due now: ${t.title}`, `bro. "${t.title}" is due RIGHT NOW 😭`)
                : phrase(
                    tone,
                    `${t.title} is due ${when}`,
                    `${urgent ? '🚨' : '⏰'} ${t.title} — due ${when}`,
                    `${t.title} due ${when}. the assignment isn’t going to submit itself 💀`
                  ),
            body: phrase(
              tone,
              'no pressure — you’ve got this ✨',
              urgent ? 'urgent + important. start now, even for 5 minutes.' : 'tap to finish it or snooze it.',
              'stop scrolling. start doing. now.'
            ),
            taskId: t.id,
            urgent,
            fireAt: due - off,
          });
        }
      }
    }

    if (settings.events) {
      for (const e of events) {
        const start = toMs(e.startAt);
        if (start != null) {
          const offsets = (Array.isArray(e.reminderOffsetsMin) ? e.reminderOffsetsMin : DEFAULT_EVENT_REMINDERS_MIN).map(
            (m) => m * MIN
          );
          for (const off of offsets) {
            list.push({
              id: `event:${e.id}:${start}:${off}`,
              kind: 'event',
              emoji: '📅',
              title:
                off === 0
                  ? phrase(tone, `${e.title} is starting now`, `📅 starting now: ${e.title}`, `${e.title} is starting NOW. go go go 🏃`)
                  : phrase(
                      tone,
                      `${e.title} is ${whenLabel(off)}`,
                      `📅 ${e.title} — ${whenLabel(off)}`,
                      `${e.title} is ${whenLabel(off)}. are you even ready?? 👀`
                    ),
              urgent: off === 0,
              body: e.venueOrLink ? `📍 ${e.venueOrLink}` : 'check your calendar for details.',
              eventId: e.id,
              fireAt: start - off,
            });
          }
        }
        const reg = toMs(e.regDeadline);
        if (reg != null) {
          for (const off of [DAY, HOUR, 0]) {
            list.push({
              id: `deadline:${e.id}:${reg}:${off}`,
              kind: 'deadline',
              emoji: '📝',
              title: phrase(
                tone,
                `registration for ${e.title} closes ${whenLabel(off)}`,
                off === 0 ? `📝 registration for ${e.title} closes now` : `📝 register for ${e.title} — closes ${whenLabel(off)}`,
                `${e.title} registration closes ${whenLabel(off)}. don’t fumble it 😤`
              ),
              body: 'registration deadline — tap to open the event.',
              eventId: e.id,
              urgent: off <= HOUR,
              fireAt: reg - off,
            });
          }
        }
      }
    }

    // Classes from the timetable: 10 minutes before each class (next 7 days)
    if (settings.classes && timetableSlots.length > 0) {
      for (let i = 0; i < 8; i++) {
        const dayZoned = getNowInTimezone(timezone, new Date(nowMs + i * DAY));
        for (const slot of timetableSlots) {
          if (slot.day !== dayZoned.weekday || !/^\d{2}:\d{2}$/.test(slot.startTime)) continue;
          const startMs = zonedTimeToMs(dayZoned.dateKey, slot.startTime, timezone);
          list.push({
            id: `class:${slot.id}:${dayZoned.dateKey}:${slot.startTime}`,
            kind: 'class',
            emoji: '🏫',
            title: phrase(
              tone,
              `${slot.subject} starts in 10 min`,
              `🏫 ${slot.subject} — starts in 10 min`,
              `${slot.subject} in 10 min. pack up, move out 🏃`
            ),
            body: slot.room ? `📍 ${slot.room} · ${slot.startTime}–${slot.endTime}` : `${slot.startTime}–${slot.endTime}`,
            fireAt: startMs - 10 * MIN,
          });
        }
      }
    }

    // Streak saver: 9 pm local, streak alive, nothing done today
    if (!gentle && settings.streak && streak > 0 && zoned.hhmm >= '21:00') {
      const doneToday =
        tasks.some((t) => {
          const c = toMs(t.completedAt);
          return t.completed && c != null && getNowInTimezone(timezone, new Date(c)).dateKey === zoned.dateKey;
        }) || habitLogs.some((l) => l.done && l.date === zoned.dateKey);
      if (!doneToday) {
        list.push({
          id: `streak:${zoned.dateKey}`,
          kind: 'streak',
          emoji: '🔥',
          title: phrase(
            tone,
            `your ${streak}-day streak would love one tiny win today`,
            `🔥 your ${streak}-day streak ends tonight!`,
            `your ${streak}-day streak is about to die and it’s your fault 💀`
          ),
          body: 'finish one task or check off one habit before midnight.',
          urgent: true,
          fireAt: nowMs,
        });
      }
    }

    // Study Lab: once a day after 6 pm if cards are due
    if (!gentle && settings.study && dueFlashcards > 0 && zoned.hhmm >= '18:00') {
      list.push({
        id: `study:${zoned.dateKey}`,
        kind: 'study',
        emoji: '🧠',
        title: phrase(
          tone,
          `${dueFlashcards} flashcards are ready when you are`,
          `🧠 ${dueFlashcards} flashcards due for revision`,
          `${dueFlashcards} flashcards are rotting in your queue 🃏`
        ),
        body: 'a quick 10-minute review keeps them in your head.',
        fireAt: nowMs,
      });
    }

    // Subscription autopay / charge & 2-day free trial alerts
    if (settings.subscriptions && subscriptions.length > 0) {
      const nowDate = new Date(nowMs);
      for (const sub of subscriptions) {
        if (sub.status !== 'active') continue;
        const chargeMs = toMs(sub.nextChargeAt);
        if (chargeMs != null) {
          const chargeDate = new Date(chargeMs);
          const daysUntil = daysUntilDate(chargeDate, nowDate);
          if (daysUntil >= 0 && daysUntil <= sub.reminderDays) {
            const amtLabel = formatMoney(sub.amount, sub.currency);
            const rel = formatRelativeDays(daysUntil);
            const actionWord = sub.autopay ? 'autopay' : 'due';
            list.push({
              id: `sub:${sub.id}:charge:${chargeMs}:${daysUntil}`,
              kind: 'subscription',
              emoji: sub.emoji || '💳',
              title: phrase(
                tone,
                `${sub.name} ${amtLabel} ${actionWord} ${rel}`,
                `💳 ${sub.name} ${amtLabel} ${actionWord} ${rel}`,
                `${sub.name} is taking ${amtLabel} ${rel} — keep or cancel? 💸`
              ),
              body: sub.paymentLabel
                ? `${sub.autopay ? 'autopay via' : 'pay via'} ${sub.paymentLabel} · tap to manage`
                : `${sub.autopay ? 'autopay enabled' : 'manual payment'} · tap to manage`,
              urgent: daysUntil === 0,
              fireAt: nowMs,
            });
          }
        }
        const trialMs = toMs(sub.freeTrialEndsAt);
        if (trialMs != null) {
          const trialDate = new Date(trialMs);
          const trialDays = daysUntilDate(trialDate, nowDate);
          if (trialDays >= 0 && trialDays <= 2) {
            const rel = formatRelativeDays(trialDays);
            list.push({
              id: `sub:${sub.id}:trial:${trialMs}:${trialDays}`,
              kind: 'subscription',
              emoji: '⏳',
              title: phrase(
                tone,
                `${sub.name} free trial ends ${rel}`,
                `⏳ ${sub.name} free trial ends ${rel}`,
                `${sub.name} free trial ends ${rel} — cancel before it bills! 👀`
              ),
              body: `renews at ${formatMoney(sub.amount, sub.currency)} if kept active.`,
              urgent: trialDays <= 1,
              fireAt: nowMs,
            });
          }
        }
      }
    }

    // Lore Drop ready on the 1st of each month (after 10 am)
    if (!gentle && settings.loreDrop && zoned.day === 1 && zoned.hhmm >= '10:00') {
      list.push({
        id: `lore:${zoned.dateKey}`,
        kind: 'lore',
        emoji: '📜',
        title: '📜 your monthly Lore Drop is here',
        body: 'see what last month really looked like 👀',
        fireAt: nowMs,
      });
    }

    return list;
  }, [ready, settings, tasks, events, subscriptions, timetableSlots, habitLogs, dueFlashcards, streak, timezone, nowMs, gentle]);

  // Fire what's due
  useEffect(() => {
    if (!ready) return;
    const due = candidates.filter(
      (c) => c.fireAt <= nowMs && nowMs - c.fireAt <= GRACE_MS && !firedRef.current[c.id]
    );
    if (!due.length) return;

    const zoned = getNowInTimezone(timezone, new Date(nowMs));
    const inUserQuiet =
      settings.quietEnabled && isInQuietHours(zoned.hhmm, settings.quietStart, settings.quietEnd);
    const inSleepQuiet =
      Boolean(sleepQuietWindow) &&
      isInQuietHours(zoned.hhmm, sleepQuietWindow!.bedtime, sleepQuietWindow!.wakeTime);
    const quiet = inUserQuiet || inSleepQuiet;

    for (const c of due) {
      firedRef.current[c.id] = nowMs;
      if (!quiet && permission === 'granted' && 'Notification' in window) {
        try {
          showAppNotification(c.title, { body: c.body, tag: c.id, requireInteraction: Boolean(c.urgent), scheduled: true });
        } catch {
          // Some browsers (e.g. iOS outside an installed app) block page notifications
        }
      }
    }
    writeJson(FIRED_KEY, firedRef.current);

    setAlerts((prev) => {
      const known = new Set(prev.map((a) => a.id));
      const added = due
        .filter((c) => !known.has(c.id))
        .map(({ fireAt: _fireAt, ...alert }) => alert);
      // Urgent first, newest first, keep the queue short
      return [...added, ...prev].sort((a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent))).slice(0, 8);
    });
  }, [candidates, nowMs, ready, permission, settings, timezone, sleepQuietWindow]);

  // Drop in-app alerts whose task got completed or deleted
  useEffect(() => {
    setAlerts((prev) =>
      prev.filter((a) => !a.taskId || tasks.some((t) => t.id === a.taskId && !t.completed))
    );
  }, [tasks]);

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const sendTestNotification = useCallback(() => {
    const title = phrase(
      settings.tone,
      'hey 👋 notifications are working',
      '🔔 notifications are on!',
      'notifications work. now go do your tasks 💀'
    );
    if (permission === 'granted' && 'Notification' in window) {
      try {
        showAppNotification(title, { body: 'this is how Unprocrastinate will remind you.' });
      } catch {
        // ignore
      }
    }
    setAlerts((prev) => [
      { id: `test:${Date.now()}`, kind: 'test' as const, emoji: '🔔', title, body: 'this is an in-app reminder banner.' },
      ...prev,
    ]);
  }, [permission, settings.tone]);

  /** Future task / event / deadline reminders, for closed-app push scheduling. */
  const upcoming = useMemo(
    () =>
      candidates
        .filter(
          (c) =>
            (c.kind === 'task' || c.kind === 'event' || c.kind === 'deadline' || c.kind === 'class') && c.fireAt > nowMs
        )
        .map((c) => ({ key: c.id, title: c.title, body: c.body, sendAtMs: c.fireAt, urgent: Boolean(c.urgent) })),
    [candidates, nowMs]
  );

  return { alerts, dismissAlert, settings, updateSettings, sendTestNotification, upcoming };
}
