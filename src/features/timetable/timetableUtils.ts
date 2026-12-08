import type { SleepQuietWindow, TimetableSlot } from '../../types';

export const DAY_WINDOW_START_MIN = 8 * 60; // 08:00
export const DAY_WINDOW_END_MIN = 22 * 60; // 22:00 (14h study/waking day)

export const WEEKDAYS_MON_FIRST: { dayIndex: number; short: string; full: string }[] = [
  { dayIndex: 1, short: 'mon', full: 'monday' },
  { dayIndex: 2, short: 'tue', full: 'tuesday' },
  { dayIndex: 3, short: 'wed', full: 'wednesday' },
  { dayIndex: 4, short: 'thu', full: 'thursday' },
  { dayIndex: 5, short: 'fri', full: 'friday' },
  { dayIndex: 6, short: 'sat', full: 'saturday' },
  { dayIndex: 0, short: 'sun', full: 'sunday' },
];

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(hhmm: string): string {
  const mins = timeToMinutes(hhmm);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface DayAvailability {
  dayIndex: number;
  slots: TimetableSlot[];
  classMinutes: number;
  freeMinutes: number;
  freeHoursLabel: string;
  freeWindows: string[]; // ["08:00-10:00", ...]
}

function getEffectiveWakingBounds(sleepWindow?: SleepQuietWindow | null): [number, number] {
  if (!sleepWindow) return [DAY_WINDOW_START_MIN, DAY_WINDOW_END_MIN];
  const wake = timeToMinutes(sleepWindow.wakeTime);
  const bed = timeToMinutes(sleepWindow.bedtime);
  if (bed > wake) {
    // Normal schedule e.g. wake 07:30, bed 23:30
    return [Math.max(0, Math.max(DAY_WINDOW_START_MIN, wake)), Math.min(23 * 60 + 59, bed)];
  }
  // If bedtime wraps past midnight (e.g. bed 00:30, wake 08:30), afternoon ends at 23:59
  return [Math.max(DAY_WINDOW_START_MIN, wake), DAY_WINDOW_END_MIN];
}

export function computeDayAvailability(
  allSlots: TimetableSlot[],
  dayIndex: number,
  sleepWindow?: SleepQuietWindow | null
): DayAvailability {
  const [windowStart, windowEnd] = getEffectiveWakingBounds(sleepWindow);

  const daySlots = allSlots
    .filter((s) => s.day === dayIndex)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const busyIntervals: Array<[number, number]> = [];
  let totalClassMins = 0;

  for (const s of daySlots) {
    const rawStart = timeToMinutes(s.startTime);
    const rawEnd = timeToMinutes(s.endTime);
    if (rawEnd > rawStart) {
      totalClassMins += rawEnd - rawStart;
    }
    const start = Math.max(windowStart, rawStart);
    const end = Math.min(windowEnd, rawEnd);
    if (end <= start) continue;

    if (
      busyIntervals.length === 0 ||
      start > busyIntervals[busyIntervals.length - 1][1]
    ) {
      busyIntervals.push([start, end]);
    } else {
      busyIntervals[busyIntervals.length - 1][1] = Math.max(
        busyIntervals[busyIntervals.length - 1][1],
        end
      );
    }
  }

  const freeWindows: string[] = [];
  let freeMinutes = 0;
  let cursor = windowStart;

  for (const [bStart, bEnd] of busyIntervals) {
    if (bStart > cursor) {
      const gap = bStart - cursor;
      if (gap >= 20) {
        freeWindows.push(`${minutesToTime(cursor)}-${minutesToTime(bStart)}`);
      }
      freeMinutes += gap;
    }
    cursor = Math.max(cursor, bEnd);
  }

  if (cursor < windowEnd) {
    const gap = windowEnd - cursor;
    if (gap >= 20) {
      freeWindows.push(`${minutesToTime(cursor)}-${minutesToTime(windowEnd)}`);
    }
    freeMinutes += gap;
  }

  const hours = freeMinutes / 60;
  const freeHoursLabel = Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`;

  return {
    dayIndex,
    slots: daySlots,
    classMinutes: totalClassMins,
    freeMinutes,
    freeHoursLabel,
    freeWindows,
  };
}

export function getUpcomingFreeWindowsByDate(
  allSlots: TimetableSlot[],
  daysCount: number,
  startDate = new Date(),
  sleepWindow?: SleepQuietWindow | null
): Array<{
  date: string;
  weekday: string;
  freeMinutes: number;
  windows: string[];
}> {
  const result: Array<{
    date: string;
    weekday: string;
    freeMinutes: number;
    windows: string[];
  }> = [];

  for (let i = 0; i < daysCount; i++) {
    const d = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate() + i
    );
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const avail = computeDayAvailability(allSlots, d.getDay(), sleepWindow);
    const weekday = d
      .toLocaleDateString('en-US', { weekday: 'short' })
      .toLowerCase();
    result.push({
      date: `${yyyy}-${mm}-${dd}`,
      weekday,
      freeMinutes: avail.freeMinutes,
      windows: avail.freeWindows,
    });
  }

  return result;
}
