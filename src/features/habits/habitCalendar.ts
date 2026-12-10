import type { Habit } from '../../types';

/**
 * Habit reminders through the phone's own calendar. The calendar app alerts
 * even when Unprocrastinate is completely closed: no server or push needed.
 */

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function todayInTz(timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return parts.replace(/-/g, '');
  } catch {
    const d = new Date();
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  }
}

function localStamp(dateYmd: string, hhmm: string, plusMinutes = 0): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = h * 60 + m + plusMinutes;
  const hh = Math.min(23, Math.floor(total / 60));
  const mm = hh === 23 && total >= 24 * 60 ? 59 : total % 60;
  return `${dateYmd}T${pad(hh)}${pad(mm)}00`;
}

function rrule(habit: Habit): string {
  const days = [...new Set(habit.days)].filter((d) => d >= 0 && d <= 6).sort();
  return days.length === 0 || days.length === 7
    ? 'RRULE:FREQ=DAILY'
    : `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`;
}

function icsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Opens Google Calendar with a repeating event for this habit, ready to save. */
export function googleCalendarLink(habit: Habit, timezone: string): string {
  const date = todayInTz(timezone);
  const time = habit.reminderTime || '09:00';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${habit.emoji} ${habit.name}`,
    details: 'habit reminder from Unprocrastinate — open the app to tick it off and keep your streak.',
    dates: `${localStamp(date, time)}/${localStamp(date, time, 15)}`,
    ctz: timezone,
    recur: rrule(habit),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** One .ics file with every habit that has a reminder (iPhone, Samsung, Outlook, Google Calendar web). */
export function habitsToIcs(habits: Habit[], timezone: string): string {
  const date = todayInTz(timezone);
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(
    now.getUTCMinutes()
  )}${pad(now.getUTCSeconds())}Z`;
  const events = habits
    .filter((h) => h.reminderTime && !h.archived)
    .map((h) =>
      [
        'BEGIN:VEVENT',
        `UID:unprocrastinate-habit-${h.id}@unprocrastinate`,
        `DTSTAMP:${stamp}`,
        `DTSTART;TZID=${timezone}:${localStamp(date, h.reminderTime!)}`,
        `DTEND;TZID=${timezone}:${localStamp(date, h.reminderTime!, 15)}`,
        rrule(h),
        `SUMMARY:${icsText(`${h.emoji} ${h.name}`)}`,
        'DESCRIPTION:habit reminder from Unprocrastinate',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${icsText(`${h.emoji} ${h.name}`)}`,
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n')
    );
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Unprocrastinate//Habits//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join(
    '\r\n'
  );
}

export function downloadHabitsIcs(habits: Habit[], timezone: string): void {
  const blob = new Blob([habitsToIcs(habits, timezone)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Unprocrastinate habit reminders.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
