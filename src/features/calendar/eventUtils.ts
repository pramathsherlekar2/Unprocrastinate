import type { CalendarEvent, CalendarEventType, Quadrant } from '../../types';

export interface EventClash {
  id: string;
  first: CalendarEvent;
  second: CalendarEvent;
  dateLabel: string;
}

export function findEventClashes(events: CalendarEvent[]): EventClash[] {
  const sorted = [...events].sort(
    (a, b) => a.startAt.toMillis() - b.startAt.toMillis()
  );
  const clashes: EventClash[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    const aStart = a.startAt.toMillis();
    const aEnd = Math.max(a.endAt.toMillis(), aStart + 30 * 60 * 1000);
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      const bStart = b.startAt.toMillis();
      if (bStart < aEnd) {
        clashes.push({
          id: `${a.id}_${b.id}`,
          first: a,
          second: b,
          dateLabel: a.startAt
            .toDate()
            .toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
            .toLowerCase(),
        });
      } else {
        break;
      }
    }
  }

  return clashes;
}

export function getNextBigEvent(
  events: CalendarEvent[],
  nowMs = Date.now()
): CalendarEvent | null {
  const upcoming = events
    .filter((e) => e.startAt.toMillis() > nowMs)
    .sort((a, b) => a.startAt.toMillis() - b.startAt.toMillis());
  return upcoming[0] ?? null;
}

export function formatCountdown(targetMs: number, nowMs = Date.now()): string {
  const diff = Math.max(0, targetMs - nowMs);
  const totalMinutes = Math.floor(diff / (1000 * 60));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Builds calendar cells for a Monday-first month grid (matching mockup 04).
 */
export function buildMonthGrid(year: number, monthIndex: number): (Date | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  // Convert JS Sun=0..Sat=6 to Mon=0..Sun=6
  const leadingBlanks = (firstDay.getDay() + 6) % 7;

  const cells: (Date | null)[] = [];
  for (let i = 0; i < leadingBlanks; i++) cells.push(null);
  for (let day = 1; day <= totalDays; day++) {
    cells.push(new Date(year, monthIndex, day));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

/**
 * Returns the 7 Dates (Mon..Sun) for the week containing `anchorDate`.
 */
export function buildWeekDates(anchorDate: Date): Date[] {
  const offsetToMonday = (anchorDate.getDay() + 6) % 7;
  const monday = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() - offsetToMonday
  );
  return Array.from({ length: 7 }, (_, i) => {
    return new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
  });
}

export function formatEventTimeRange(start: Date, end: Date): string {
  const fmt = (d: Date) =>
    d
      .toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
      .toLowerCase();
  return `${fmt(start)} – ${fmt(end)}`;
}

export interface PrepTaskSuggestion {
  title: string;
  quadrant: Quadrant;
  daysBeforeEvent: number;
}

export function buildPrepTaskSuggestions(
  title: string,
  type: CalendarEventType
): PrepTaskSuggestion[] {
  const clean = title.trim();
  if (type === 'exam') {
    return [
      { title: `📝 map syllabus & weak topics: ${clean}`, quadrant: 'q2', daysBeforeEvent: 5 },
      { title: `📚 solve past paper / practice set: ${clean}`, quadrant: 'q1', daysBeforeEvent: 2 },
      { title: `⚡ final formula & notes recap: ${clean}`, quadrant: 'q1', daysBeforeEvent: 1 },
    ];
  }
  if (type === 'hackathon') {
    return [
      { title: `💻 form team & lock problem statement: ${clean}`, quadrant: 'q1', daysBeforeEvent: 4 },
      { title: `🛠️ prep starter repo & pitch deck: ${clean}`, quadrant: 'q2', daysBeforeEvent: 1 },
    ];
  }
  return [];
}
