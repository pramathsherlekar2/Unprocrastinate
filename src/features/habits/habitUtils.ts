import type { Habit, HabitLog } from '../../types';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export interface ZonedNow {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  weekday: number; // 0=Sun .. 6=Sat
  hhmm: string;
  monthLabel: string;
}

const WEEKDAY_SHORT_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export const WEEKDAY_OPTIONS: { day: number; short: string; letter: string }[] = [
  { day: 1, short: 'mon', letter: 'M' },
  { day: 2, short: 'tue', letter: 'T' },
  { day: 3, short: 'wed', letter: 'W' },
  { day: 4, short: 'thu', letter: 'T' },
  { day: 5, short: 'fri', letter: 'F' },
  { day: 6, short: 'sat', letter: 'S' },
  { day: 0, short: 'sun', letter: 'S' },
];

export const HABIT_EMOJI_SUGGESTIONS = [
  '💧',
  '🏋️',
  '📖',
  '🃏',
  '📵',
  '✍️',
  '🧘',
  '💻',
  '🥗',
  '😴',
  '🎧',
  '🚶',
];

export function getNowInTimezone(timezone: string, now = new Date()): ZonedNow {
  let tz = timezone || 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(now);
  } catch {
    tz = 'UTC';
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(now);

  const getPart = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const year = Number(getPart('year')) || now.getFullYear();
  const month = Number(getPart('month')) || now.getMonth() + 1;
  const day = Number(getPart('day')) || now.getDate();
  const hour = getPart('hour').padStart(2, '0');
  const minute = getPart('minute').padStart(2, '0');
  const weekdayStr = getPart('weekday');
  const weekday = WEEKDAY_SHORT_MAP[weekdayStr] ?? now.getDay();

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    month: 'long',
    year: 'numeric',
  })
    .format(now)
    .toLowerCase();

  return {
    dateKey: formatDateKey(year, month, day),
    year,
    month,
    day,
    weekday,
    hhmm: `${hour}:${minute}`,
    monthLabel,
  };
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateKey(dateKey: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function addDaysToKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function getWeekdayFromKey(dateKey: string): number {
  const { year, month, day } = parseDateKey(dateKey);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function formatReminderTime(hhmm: string | null): string {
  if (!hhmm) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatRepeatDays(days: number[]): string {
  if (days.length === 7) return 'every day';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 5 && sorted.join(',') === '1,2,3,4,5') return 'weekdays';
  if (sorted.length === 2 && sorted.join(',') === '0,6') return 'weekends';
  return WEEKDAY_OPTIONS.filter((w) => days.includes(w.day))
    .map((w) => w.short)
    .join(' · ');
}

export function calculateHabitStreaks(
  habit: Habit,
  doneDates: Set<string>,
  todayKey: string,
  timezone: string
): { currentStreak: number; bestStreak: number } {
  if (habit.days.length === 0) return { currentStreak: 0, bestStreak: 0 };

  let minKey = habit.createdAt
    ? getNowInTimezone(timezone, habit.createdAt.toDate()).dateKey
    : todayKey;

  for (const d of doneDates) {
    if (d < minKey) minKey = d;
  }

  // Current streak: consecutive scheduled days completed up to today
  let currentStreak = 0;
  const todayWeekday = getWeekdayFromKey(todayKey);
  const todayScheduled = habit.days.includes(todayWeekday);
  const todayDone = doneDates.has(todayKey);

  let cursor = todayScheduled && todayDone ? todayKey : addDaysToKey(todayKey, -1);

  for (let steps = 0; steps < 730 && cursor >= minKey; steps++) {
    const wd = getWeekdayFromKey(cursor);
    if (habit.days.includes(wd)) {
      if (doneDates.has(cursor)) {
        currentStreak++;
      } else {
        break;
      }
    }
    cursor = addDaysToKey(cursor, -1);
  }

  // Best streak across recorded history
  let bestStreak = currentStreak;
  let running = 0;
  let walk = minKey;
  for (let steps = 0; steps < 730 && walk <= todayKey; steps++) {
    const wd = getWeekdayFromKey(walk);
    if (habit.days.includes(wd)) {
      if (doneDates.has(walk)) {
        running++;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }
    walk = addDaysToKey(walk, 1);
  }

  return { currentStreak, bestStreak };
}

export interface HabitPerformance {
  habit: Habit;
  rate: number;
  doneCount: number;
  scheduledCount: number;
}

export interface WeeklyBarPoint {
  dateKey: string;
  label: string;
  done: number;
  scheduled: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface MonthlyHeatmapCell {
  dateKey: string;
  dayNumber: number;
  done: number;
  scheduled: number;
  pct: number;
  isToday: boolean;
  isFuture: boolean;
}

export interface HabitReportData {
  completionPct: number;
  bestStreak: number;
  mostConsistent: HabitPerformance | null;
  needsLove: HabitPerformance | null;
  todayDone: number;
  todayScheduled: number;
  weeklyBars: WeeklyBarPoint[];
  monthlyCells: MonthlyHeatmapCell[];
  monthFirstWeekdayOffset: number; // Mon=0 .. Sun=6
  monthLabel: string;
}

export function buildDoneMap(logs: HabitLog[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const log of logs) {
    if (!log.done) continue;
    let set = map.get(log.habitId);
    if (!set) {
      set = new Set<string>();
      map.set(log.habitId, set);
    }
    set.add(log.date);
  }
  return map;
}

export function computeHabitReport(
  habits: Habit[],
  logs: HabitLog[],
  period: ReportPeriod,
  zonedNow: ZonedNow,
  timezone: string
): HabitReportData {
  const activeHabits = habits.filter((h) => !h.archived);
  const doneMap = buildDoneMap(logs);
  const todayKey = zonedNow.dateKey;

  const habitCreatedKeys = new Map<string, string>();
  let overallBestStreak = 0;
  for (const h of activeHabits) {
    const cKey = h.createdAt
      ? getNowInTimezone(timezone, h.createdAt.toDate()).dateKey
      : todayKey;
    habitCreatedKeys.set(h.id, cKey);
    const doneSet = doneMap.get(h.id) ?? new Set<string>();
    const { bestStreak } = calculateHabitStreaks(h, doneSet, todayKey, timezone);
    if (bestStreak > overallBestStreak) overallBestStreak = bestStreak;
  }

  const isHabitScheduledOnDate = (h: Habit, dateKey: string): boolean => {
    const wd = getWeekdayFromKey(dateKey);
    if (!h.days.includes(wd)) return false;
    const cKey = habitCreatedKeys.get(h.id) ?? todayKey;
    const doneSet = doneMap.get(h.id);
    if (dateKey < cKey && !doneSet?.has(dateKey)) return false;
    return true;
  };

  // Current week Mon..Sun
  const mondayOffset = zonedNow.weekday === 0 ? -6 : 1 - zonedNow.weekday;
  const weekStartKey = addDaysToKey(todayKey, mondayOffset);
  const weekLabels = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

  const weeklyBars: WeeklyBarPoint[] = weekLabels.map((label, idx) => {
    const dateKey = addDaysToKey(weekStartKey, idx);
    let scheduled = 0;
    let done = 0;
    for (const h of activeHabits) {
      if (isHabitScheduledOnDate(h, dateKey)) {
        scheduled++;
        if (doneMap.get(h.id)?.has(dateKey)) {
          done++;
        }
      }
    }
    return {
      dateKey,
      label,
      done,
      scheduled,
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
    };
  });

  // Current month cells
  const daysInMonth = new Date(Date.UTC(zonedNow.year, zonedNow.month, 0)).getUTCDate();
  const firstOfMonthKey = formatDateKey(zonedNow.year, zonedNow.month, 1);
  const firstWd = getWeekdayFromKey(firstOfMonthKey);
  const monthFirstWeekdayOffset = firstWd === 0 ? 6 : firstWd - 1; // Mon=0 .. Sun=6

  const monthlyCells: MonthlyHeatmapCell[] = [];
  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const dateKey = formatDateKey(zonedNow.year, zonedNow.month, dayNum);
    let scheduled = 0;
    let done = 0;
    for (const h of activeHabits) {
      if (isHabitScheduledOnDate(h, dateKey)) {
        scheduled++;
        if (doneMap.get(h.id)?.has(dateKey)) {
          done++;
        }
      }
    }
    monthlyCells.push({
      dateKey,
      dayNumber: dayNum,
      done,
      scheduled,
      pct: scheduled > 0 ? Math.round((done / scheduled) * 100) : 0,
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
    });
  }

  // Today counts
  const todayScheduledHabits = activeHabits.filter((h) =>
    h.days.includes(zonedNow.weekday)
  );
  const todayScheduled = todayScheduledHabits.length;
  const todayDone = todayScheduledHabits.filter((h) =>
    doneMap.get(h.id)?.has(todayKey)
  ).length;

  // Date range for selected period's stat tiles (capped at todayKey)
  let rangeStart = todayKey;
  if (period === 'weekly') {
    rangeStart = weekStartKey;
  } else if (period === 'monthly') {
    rangeStart = firstOfMonthKey;
  }

  let totalScheduled = 0;
  let totalDone = 0;
  const performances: HabitPerformance[] = [];

  for (const h of activeHabits) {
    let hScheduled = 0;
    let hDone = 0;
    let walk = rangeStart;
    for (let guard = 0; guard < 35 && walk <= todayKey; guard++) {
      if (isHabitScheduledOnDate(h, walk)) {
        hScheduled++;
        if (doneMap.get(h.id)?.has(walk)) {
          hDone++;
        }
      }
      walk = addDaysToKey(walk, 1);
    }
    totalScheduled += hScheduled;
    totalDone += hDone;
    if (hScheduled > 0) {
      performances.push({
        habit: h,
        rate: hDone / hScheduled,
        doneCount: hDone,
        scheduledCount: hScheduled,
      });
    }
  }

  const completionPct =
    totalScheduled > 0 ? Math.round((totalDone / totalScheduled) * 100) : 0;

  let mostConsistent: HabitPerformance | null = null;
  let needsLove: HabitPerformance | null = null;

  if (performances.length > 0) {
    const sortedBest = [...performances].sort((a, b) => {
      if (b.rate !== a.rate) return b.rate - a.rate;
      return b.doneCount - a.doneCount;
    });
    if (sortedBest[0].doneCount > 0) {
      mostConsistent = sortedBest[0];
    }

    const sortedWorst = [...performances].sort((a, b) => {
      if (a.rate !== b.rate) return a.rate - b.rate;
      return a.doneCount - b.doneCount;
    });

    const candidate =
      sortedWorst.find(
        (p) => !mostConsistent || p.habit.id !== mostConsistent.habit.id
      ) ?? sortedWorst[0];

    if (candidate && candidate.rate < 1) {
      needsLove = candidate;
    }
  }

  return {
    completionPct,
    bestStreak: overallBestStreak,
    mostConsistent,
    needsLove,
    todayDone,
    todayScheduled,
    weeklyBars,
    monthlyCells,
    monthFirstWeekdayOffset,
    monthLabel: zonedNow.monthLabel,
  };
}
