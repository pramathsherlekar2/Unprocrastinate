import type { Timestamp } from 'firebase/firestore';
import type {
  CalendarEvent,
  FocusSession,
  Habit,
  HabitLog,
  Quadrant,
  SnoozeLog,
  TaskItem,
} from '../../types';
import { getNowInTimezone } from '../habits/habitUtils';

export interface LorePersonality {
  id: Quadrant;
  title: string;
  emoji: string;
  line: string;
  share: number; // 0-100
}

export interface LorePeak {
  title: string;
  emoji: string;
  range: string;
}

export interface LoreStats {
  monthKey: string; // YYYY-MM
  monthLabel: string; // "november 2026"
  monthName: string; // "november"
  isCurrentMonth: boolean;
  tasksDone: number;
  prevTasksDone: number;
  quadrantCounts: Record<Quadrant, number>;
  personality: LorePersonality | null;
  focusSeconds: number;
  focusSessions: number;
  longestSessionSeconds: number;
  peak: LorePeak | null;
  totalSnoozes: number;
  mostSnoozed: { title: string; count: number } | null;
  topHabit: { name: string; emoji: string; doneDays: number } | null;
  habitCheckIns: number;
  assignments: { onTime: number; total: number } | null;
  events: { total: number; attended: number; won: number };
  hasAnyData: boolean;
}

const PERSONALITIES: Record<Quadrant, Omit<LorePersonality, 'share'>> = {
  q1: {
    id: 'q1',
    title: 'the firefighter',
    emoji: '🚒',
    line: 'you do your best work when everything’s on fire',
  },
  q2: {
    id: 'q2',
    title: 'the planner',
    emoji: '🗺️',
    line: 'you handle important stuff before it gets urgent. rare.',
  },
  q3: {
    id: 'q3',
    title: 'the people-pleaser',
    emoji: '🫶',
    line: 'you said yes to everyone else’s urgent stuff',
  },
  q4: {
    id: 'q4',
    title: 'chill mode',
    emoji: '🧊',
    line: 'low stakes, low stress, still checking boxes',
  },
};

function tsToDate(ts: Timestamp | null | undefined): Date | null {
  if (!ts || typeof (ts as Timestamp).toDate !== 'function') return null;
  try {
    return (ts as Timestamp).toDate();
  } catch {
    return null;
  }
}

export function monthKeyOf(date: Date, timezone: string): string {
  return getNowInTimezone(timezone, date).dateKey.slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function monthLabelOf(monthKey: string): { label: string; name: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 15));
  const name = d.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }).toLowerCase();
  return { label: `${name} ${y}`, name };
}

/** A generous UTC range that surely covers the month in any timezone. */
export function monthQueryRange(monthKey: string): { start: Date; end: Date } {
  const [y, m] = monthKey.split('-').map(Number);
  const day = 24 * 60 * 60 * 1000;
  return {
    start: new Date(Date.UTC(y, m - 1, 1) - 2 * day),
    end: new Date(Date.UTC(y, m, 1) + 2 * day),
  };
}

function inMonth(ts: Timestamp | null | undefined, monthKey: string, timezone: string): boolean {
  const d = tsToDate(ts);
  return d ? monthKeyOf(d, timezone) === monthKey : false;
}

function hourInTz(date: Date, timezone: string): number {
  return Number(getNowInTimezone(timezone, date).hhmm.slice(0, 2)) || 0;
}

function peakFromSessions(sessions: FocusSession[], timezone: string): LorePeak | null {
  const buckets = { early: 0, afternoon: 0, evening: 0, night: 0 };
  for (const s of sessions) {
    const end = tsToDate(s.endedAt);
    if (!end || s.durationSeconds <= 0) continue;
    const h = hourInTz(end, timezone);
    if (h >= 5 && h < 12) buckets.early += s.durationSeconds;
    else if (h >= 12 && h < 17) buckets.afternoon += s.durationSeconds;
    else if (h >= 17 && h < 22) buckets.evening += s.durationSeconds;
    else buckets.night += s.durationSeconds;
  }
  const best = (Object.keys(buckets) as (keyof typeof buckets)[]).reduce((a, b) =>
    buckets[b] > buckets[a] ? b : a
  );
  if (buckets[best] <= 0) return null;
  return {
    early: { title: 'early bird', emoji: '🌅', range: '5 am – 12 pm' },
    afternoon: { title: 'afternoon grinder', emoji: '☀️', range: '12 – 5 pm' },
    evening: { title: 'golden-hour grinder', emoji: '🌙', range: '5 – 10 pm' },
    night: { title: 'night owl', emoji: '🦉', range: '10 pm – 5 am' },
  }[best];
}

export function computeLoreStats(params: {
  monthKey: string;
  timezone: string;
  tasks: TaskItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  events: CalendarEvent[];
  focusSessions: FocusSession[];
  snoozes: SnoozeLog[];
}): LoreStats {
  const { monthKey, timezone, tasks, habits, habitLogs, events, focusSessions, snoozes } = params;
  const prevKey = shiftMonthKey(monthKey, -1);
  const { label, name } = monthLabelOf(monthKey);

  // Tasks
  const doneThisMonth = tasks.filter((t) => t.completed && inMonth(t.completedAt, monthKey, timezone));
  const prevTasksDone = tasks.filter((t) => t.completed && inMonth(t.completedAt, prevKey, timezone)).length;
  const quadrantCounts: Record<Quadrant, number> = { q1: 0, q2: 0, q3: 0, q4: 0 };
  doneThisMonth.forEach((t) => {
    quadrantCounts[t.quadrant] += 1;
  });
  let personality: LorePersonality | null = null;
  if (doneThisMonth.length > 0) {
    const top = (Object.keys(quadrantCounts) as Quadrant[]).reduce((a, b) =>
      quadrantCounts[b] > quadrantCounts[a] ? b : a
    );
    personality = {
      ...PERSONALITIES[top],
      share: Math.round((quadrantCounts[top] / doneThisMonth.length) * 100),
    };
  }

  // Focus
  const monthSessions = focusSessions.filter(
    (s) => s.durationSeconds > 0 && inMonth(s.endedAt, monthKey, timezone)
  );
  const focusSeconds = monthSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const longestSessionSeconds = monthSessions.reduce((m, s) => Math.max(m, s.durationSeconds), 0);

  // Snoozes
  const monthSnoozes = snoozes.filter((s) => inMonth(s.createdAt, monthKey, timezone));
  const snoozeCounts = new Map<string, number>();
  monthSnoozes.forEach((s) => snoozeCounts.set(s.taskId, (snoozeCounts.get(s.taskId) ?? 0) + 1));
  let mostSnoozed: LoreStats['mostSnoozed'] = null;
  snoozeCounts.forEach((count, taskId) => {
    if (!mostSnoozed || count > mostSnoozed.count) {
      const task = tasks.find((t) => t.id === taskId);
      mostSnoozed = { title: task?.title ?? 'a task you later deleted', count };
    }
  });

  // Habits
  const habitDone = new Map<string, number>();
  let habitCheckIns = 0;
  habitLogs.forEach((log) => {
    if (log.done && log.date.startsWith(monthKey)) {
      habitCheckIns += 1;
      habitDone.set(log.habitId, (habitDone.get(log.habitId) ?? 0) + 1);
    }
  });
  let topHabit: LoreStats['topHabit'] = null;
  habitDone.forEach((doneDays, habitId) => {
    const habit = habits.find((h) => h.id === habitId);
    if (habit && (!topHabit || doneDays > topHabit.doneDays)) {
      topHabit = { name: habit.name, emoji: habit.emoji, doneDays };
    }
  });

  // Classroom assignments due this month
  const assignmentsDue = tasks.filter(
    (t) => t.source === 'classroom' && inMonth(t.dueAt, monthKey, timezone)
  );
  const onTime = assignmentsDue.filter((t) => {
    const due = tsToDate(t.dueAt);
    const done = tsToDate(t.completedAt);
    return t.completed && due && done && done.getTime() <= due.getTime();
  }).length;

  // Events
  const monthEvents = events.filter((e) => inMonth(e.startAt, monthKey, timezone));

  const nowKey = monthKeyOf(new Date(), timezone);
  const hasAnyData =
    doneThisMonth.length > 0 ||
    focusSeconds > 0 ||
    monthSnoozes.length > 0 ||
    habitCheckIns > 0 ||
    monthEvents.length > 0;

  return {
    monthKey,
    monthLabel: label,
    monthName: name,
    isCurrentMonth: monthKey === nowKey,
    tasksDone: doneThisMonth.length,
    prevTasksDone,
    quadrantCounts,
    personality,
    focusSeconds,
    focusSessions: monthSessions.length,
    longestSessionSeconds,
    peak: peakFromSessions(monthSessions, timezone),
    totalSnoozes: monthSnoozes.length,
    mostSnoozed,
    topHabit,
    habitCheckIns,
    assignments: assignmentsDue.length > 0 ? { onTime, total: assignmentsDue.length } : null,
    events: {
      total: monthEvents.length,
      attended: monthEvents.filter((e) => e.outcome === 'attended' || e.outcome === 'certificate').length,
      won: monthEvents.filter((e) => e.outcome === 'won').length,
    },
    hasAnyData,
  };
}

export function formatHours(seconds: number): string {
  if (seconds <= 0) return '0 m';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h === 0) return `${m} m`;
  return m ? `${h} h ${m} m` : `${h} h`;
}

export function formatHoursShort(seconds: number): string {
  const h = seconds / 3600;
  if (h >= 10) return `${Math.round(h)} h`;
  if (h >= 1) return `${h.toFixed(1).replace(/\.0$/, '')} h`;
  return `${Math.max(1, Math.round(seconds / 60))} m`;
}

export function percentChange(current: number, previous: number): string | null {
  if (previous <= 0) return current > 0 ? 'your first month of lore 🎉' : null;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return 'same as last month. consistent queen/king 👑';
  return pct > 0 ? `+${pct}% vs last month 📈` : `${pct}% vs last month. it happens 🫶`;
}
