import type { CalendarEvent, TimetableSlot } from '../types';
import { tsToMs } from './dateKeys';

export interface DayWindow {
  wake: string; // HH:MM
  bedtime: string; // HH:MM
}

export const DEFAULT_DAY_WINDOW: DayWindow = { wake: '08:00', bedtime: '23:00' };

function hhmmToMin(v: string | null | undefined, fallback: number): number {
  if (!v || !/^\d{1,2}:\d{2}$/.test(v)) return fallback;
  const [h, m] = v.split(':').map(Number);
  return h * 60 + m;
}

/** Busy minutes that day from classes and events, plus waking minutes. Never invents load. */
export function dayCapacity(
  date: Date,
  slots: TimetableSlot[],
  events: CalendarEvent[],
  window: DayWindow = DEFAULT_DAY_WINDOW
): { wakingMinutes: number; classMinutes: number; eventMinutes: number; freeMinutes: number; windowEndMin: number } {
  const wake = hhmmToMin(window.wake, 480);
  let bed = hhmmToMin(window.bedtime, 1380);
  if (bed <= wake) bed = Math.min(bed + 1440, 1440 + 240); // after-midnight bedtimes
  const wakingMinutes = Math.max(0, bed - wake);

  const classMinutes = slots
    .filter((s) => s.day === date.getDay())
    .reduce((sum, s) => sum + Math.max(0, hhmmToMin(s.endTime, 0) - hhmmToMin(s.startTime, 0)), 0);

  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const dayEnd = dayStart + 86_400_000;
  const eventMinutes = events.reduce((sum, e) => {
    const s = tsToMs(e.startAt);
    const en = tsToMs(e.endAt) ?? s;
    if (s == null || en == null) return sum;
    const overlap = Math.min(en, dayEnd, dayStart + bed * 60_000) - Math.max(s, dayStart + wake * 60_000);
    // cap any single event at 8h of the waking day so all-day items don't erase the day
    return sum + Math.min(480, Math.max(0, overlap / 60_000));
  }, 0);

  // Leave ~3h for meals, travel and rest.
  const freeMinutes = Math.max(0, wakingMinutes - classMinutes - eventMinutes - 180);
  return { wakingMinutes, classMinutes, eventMinutes, freeMinutes, windowEndMin: bed };
}

/** A sensible due time on a day: one hour before the end of the waking window, between 17:00 and 22:00. */
export function dueTimeOn(date: Date, window: DayWindow = DEFAULT_DAY_WINDOW): Date {
  let bed = hhmmToMin(window.bedtime, 1380);
  if (bed < 300) bed = 1380;
  const due = Math.min(Math.max(bed - 60, 17 * 60), 22 * 60);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(due / 60), due % 60);
}
