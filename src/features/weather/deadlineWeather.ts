import { addDays, dateKeyOf, tsToMs } from '../../lib/dateKeys';
import { dayCapacity, dueTimeOn, type DayWindow } from '../../lib/freeTime';
import type { CalendarEvent, Quadrant, TaskItem, TimetableSlot } from '../../types';

export type WeatherKind = 'sunny' | 'fair' | 'cloudy' | 'rainy' | 'storm';

export const WEATHER_META: Record<WeatherKind, { emoji: string; label: string; gentleLabel: string; bg: string }> = {
  sunny: { emoji: '☀️', label: 'light', gentleLabel: 'light', bg: '#FEFFAF' },
  fair: { emoji: '🌤️', label: 'manageable', gentleLabel: 'manageable', bg: '#CAD183' },
  cloudy: { emoji: '☁️', label: 'busy', gentleLabel: 'a bit full', bg: '#FFFDD0' },
  rainy: { emoji: '🌧️', label: 'heavy', gentleLabel: 'full', bg: '#9ABCD7' },
  storm: { emoji: '⛈️', label: 'storm', gentleLabel: 'very full', bg: '#CDBDFF' },
};

const TASK_MINUTES: Record<Quadrant, number> = { q1: 90, q2: 60, q3: 30, q4: 20 };
const EVENT_PREP: Record<string, number> = { exam: 240, hackathon: 300, quiz: 90, tech_event: 60, function: 60, custom: 60 };

export interface WeatherCause {
  kind: 'task' | 'event' | 'deadline' | 'classes';
  label: string;
  minutes: number;
  taskId?: string;
}

export interface WeatherDay {
  index: number;
  key: string;
  date: Date;
  demandMinutes: number;
  freeMinutes: number;
  classMinutes: number;
  weather: WeatherKind;
  causes: WeatherCause[];
}

function classify(demand: number, free: number): WeatherKind {
  if (demand <= 0) return 'sunny';
  const ratio = demand / Math.max(60, free);
  if (ratio < 0.25) return 'sunny';
  if (ratio < 0.5) return 'fair';
  if (ratio < 0.8) return 'cloudy';
  if (ratio < 1.1) return 'rainy';
  return 'storm';
}

export function computeForecast(params: {
  tasks: TaskItem[];
  events: CalendarEvent[];
  slots: TimetableSlot[];
  dayWindow: DayWindow;
  days?: number;
}): WeatherDay[] {
  const { tasks, events, slots, dayWindow, days = 14 } = params;
  const out: WeatherDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(new Date(), i);
    const key = dateKeyOf(date);
    const causes: WeatherCause[] = [];

    tasks.forEach((t) => {
      if (t.completed) return;
      const ms = tsToMs(t.dueAt);
      if (ms == null || dateKeyOf(new Date(ms)) !== key) return;
      const openSubs = (t.subtasks ?? []).filter((s) => !s.done).length;
      const minutes = TASK_MINUTES[t.quadrant] + Math.min(90, openSubs * 15);
      causes.push({ kind: 'task', label: t.title, minutes, taskId: t.id });
    });

    events.forEach((e) => {
      const start = tsToMs(e.startAt);
      if (start != null && dateKeyOf(new Date(start)) === key) {
        causes.push({ kind: 'event', label: e.title, minutes: EVENT_PREP[e.type] ?? 60 });
      }
      const reg = tsToMs(e.regDeadline);
      if (reg != null && dateKeyOf(new Date(reg)) === key) {
        causes.push({ kind: 'deadline', label: `register: ${e.title}`, minutes: 20 });
      }
    });

    // Events on this day already reduce free time, so don't count them twice in capacity.
    const dayEvents = events.filter((e) => {
      const s = tsToMs(e.startAt);
      return s != null && dateKeyOf(new Date(s)) === key;
    });
    const cap = dayCapacity(date, slots, dayEvents, dayWindow);
    if (cap.classMinutes > 0) {
      causes.push({ kind: 'classes', label: `${Math.round((cap.classMinutes / 60) * 10) / 10} h of classes`, minutes: 0 });
    }
    // Today only has the rest of the day left.
    let free = cap.freeMinutes;
    if (i === 0) {
      const now = new Date();
      const left = cap.windowEndMin - (now.getHours() * 60 + now.getMinutes());
      free = Math.max(0, Math.min(free, left - 60));
    }
    const demand = causes.reduce((s, c) => s + c.minutes, 0);
    out.push({
      index: i,
      key,
      date,
      demandMinutes: demand,
      freeMinutes: free,
      classMinutes: cap.classMinutes,
      weather: classify(demand, free),
      causes,
    });
  }
  return out;
}

export interface StormPlan {
  stormDay: WeatherDay;
  moves: Array<{ taskId: string; title: string; to: Date }>;
}

/**
 * For the first storm 3+ days away, suggest moving its tasks onto earlier light days,
 * max 2 per day, keeping the lightest day of each week free for recovery.
 */
export function planStormSpread(forecast: WeatherDay[], tasks: TaskItem[], dayWindow: DayWindow): StormPlan | null {
  const stormDay = forecast.find((d) => d.index >= 3 && (d.weather === 'storm' || d.weather === 'rainy'));
  if (!stormDay) return null;
  const movable = stormDay.causes.filter((c) => c.kind === 'task' && c.taskId);
  if (movable.length === 0) return null;

  const earlier = forecast.filter((d) => d.index >= 1 && d.index < stormDay.index && (d.weather === 'sunny' || d.weather === 'fair'));
  // Protect the lightest day in each 7-day window.
  const protectedKeys = new Set<string>();
  [0, 7].forEach((offset) => {
    const week = earlier.filter((d) => d.index >= offset && d.index < offset + 7);
    if (week.length > 1) {
      const lightest = [...week].sort((a, b) => a.demandMinutes - b.demandMinutes)[0];
      protectedKeys.add(lightest.key);
    }
  });
  const targets = earlier.filter((d) => !protectedKeys.has(d.key));
  if (targets.length === 0) return null;

  const perDay = new Map<string, number>();
  const moves: StormPlan['moves'] = [];
  const quadrantOf = new Map(tasks.map((t) => [t.id, t.quadrant]));
  const sorted = [...movable].sort(
    (a, b) => ('q1q2q3q4'.indexOf(quadrantOf.get(a.taskId!) ?? 'q4') - 'q1q2q3q4'.indexOf(quadrantOf.get(b.taskId!) ?? 'q4'))
  );
  // Leave at least one task on the storm day itself only if it's an exam day; otherwise move up to half.
  const limit = Math.max(1, Math.ceil(sorted.length / 2));
  for (const c of sorted.slice(0, limit)) {
    const day = targets.find((d) => (perDay.get(d.key) ?? 0) < 2);
    if (!day) break;
    perDay.set(day.key, (perDay.get(day.key) ?? 0) + 1);
    moves.push({ taskId: c.taskId!, title: c.label, to: dueTimeOn(day.date, dayWindow) });
  }
  return moves.length ? { stormDay, moves } : null;
}
