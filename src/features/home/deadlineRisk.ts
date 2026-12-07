import type { CalendarEvent, TaskItem, TimetableSlot } from '../../types';
import { getNowInTimezone } from '../habits/habitUtils';
import { computeDayAvailability } from '../timetable/timetableUtils';

export interface DeadlineRiskSummary {
  atRisk: boolean;
  urgentCount: number;
  tomorrowFreeHours: number;
  tomorrowFreeLabel: string;
  headline: string;
  replanPrompt: string;
}

export function computeDeadlineRisk(params: {
  tasks: TaskItem[];
  events: CalendarEvent[];
  timetableSlots: TimetableSlot[];
  timezone: string;
}): DeadlineRiskSummary {
  const { tasks, events, timetableSlots, timezone } = params;

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowZoned = getNowInTimezone(timezone, tomorrow);

  // End of tomorrow in local device time for deadline comparison
  const endOfTomorrowMs = new Date(
    tomorrow.getFullYear(),
    tomorrow.getMonth(),
    tomorrow.getDate(),
    23,
    59,
    59,
    999
  ).getTime();

  const openTasks = tasks.filter((t) => !t.completed);
  const urgentTasks = openTasks.filter((t) => {
    if (t.quadrant === 'q1') return true;
    if (t.dueAt && t.dueAt.toMillis() <= endOfTomorrowMs) return true;
    return false;
  });

  const avail = computeDayAvailability(timetableSlots, tomorrowZoned.weekday);

  // Subtract events happening tomorrow inside [08:00, 22:00]
  let eventBusyMinutes = 0;
  for (const ev of events) {
    const startZ = getNowInTimezone(timezone, ev.startAt.toDate());
    if (startZ.dateKey === tomorrowZoned.dateKey) {
      const mins = Math.max(
        30,
        Math.round((ev.endAt.toMillis() - ev.startAt.toMillis()) / 60000)
      );
      eventBusyMinutes += Math.min(8 * 60, mins);
    }
  }

  const netFreeMinutes = Math.max(0, avail.freeMinutes - eventBusyMinutes);
  const freeHoursRounded = Math.round((netFreeMinutes / 60) * 10) / 10;
  const freeHoursLabel = Number.isInteger(freeHoursRounded)
    ? `${freeHoursRounded}`
    : freeHoursRounded.toFixed(1);

  const urgentCount = urgentTasks.length;
  const estimatedNeededMinutes = urgentCount * 60;

  const atRisk =
    urgentCount >= 2 &&
    (estimatedNeededMinutes > netFreeMinutes ||
      (netFreeMinutes <= 240 && urgentCount >= 2));

  const taskNoun = urgentCount === 1 ? 'urgent task' : 'urgent tasks';
  const hourNoun = freeHoursRounded === 1 ? 'free hour' : 'free hours';
  const headline = `deadline risk: ${urgentCount} ${taskNoun}, only ${freeHoursLabel} ${hourNoun} tomorrow.`;

  const taskTitles = urgentTasks
    .slice(0, 6)
    .map((t) => `"${t.title}"`)
    .join(', ');

  const replanPrompt = `help me triage my ${urgentCount} urgent tasks (${taskTitles}) around my ${freeHoursLabel} free hours tomorrow (${tomorrowZoned.dateKey}). suggest what to tackle tonight vs tomorrow and add realistic subtasks if needed.`;

  return {
    atRisk,
    urgentCount,
    tomorrowFreeHours: freeHoursRounded,
    tomorrowFreeLabel: freeHoursLabel,
    headline,
    replanPrompt,
  };
}
