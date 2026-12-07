import { Timestamp } from 'firebase/firestore';
import type { CalendarEvent, CalendarEventType } from '../../types';

export interface GoogleCalendarApiEvent {
  id: string;
  summary?: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  status?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

function inferEventType(summary: string): CalendarEventType {
  const lower = summary.toLowerCase();
  if (lower.includes('exam') || lower.includes('mid-sem') || lower.includes('midterm') || lower.includes('final')) {
    return 'exam';
  }
  if (lower.includes('hack') || lower.includes('sih') || lower.includes('buildathon')) {
    return 'hackathon';
  }
  if (lower.includes('quiz') || lower.includes('test') || lower.includes('viva')) {
    return 'quiz';
  }
  if (
    lower.includes('meetup') ||
    lower.includes('talk') ||
    lower.includes('workshop') ||
    lower.includes('tech') ||
    lower.includes('devfest') ||
    lower.includes('seminar')
  ) {
    return 'tech_event';
  }
  if (
    lower.includes('fest') ||
    lower.includes('party') ||
    lower.includes('wedding') ||
    lower.includes('ceremony') ||
    lower.includes('function')
  ) {
    return 'function';
  }
  return 'custom';
}

function parseGoogleDate(
  part?: { dateTime?: string; date?: string },
  isEnd = false
): Date | null {
  if (!part) return null;
  if (part.dateTime) {
    const d = new Date(part.dateTime);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (part.date) {
    const [y, m, day] = part.date.split('-').map(Number);
    if (!y || !m || !day) return null;
    return isEnd
      ? new Date(y, m - 1, day, 10, 0, 0)
      : new Date(y, m - 1, day, 9, 0, 0);
  }
  return null;
}

export async function pullGoogleCalendarEvents(accessToken: string): Promise<
  Array<{
    googleEventId: string;
    title: string;
    type: CalendarEventType;
    startAt: Timestamp;
    endAt: Timestamp;
    venueOrLink: string | null;
    notes: string | null;
  }>
> {
  const now = new Date();
  const timeMin = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
  const timeMax = new Date(now.getFullYear(), now.getMonth() + 6, 30).toISOString();

  const url = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '100');
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 401 || res.status === 403) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Calendar pull failed (${res.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await res.json()) as { items?: GoogleCalendarApiEvent[] };
  const items = data.items ?? [];

  return items
    .filter((item) => item.status !== 'cancelled' && item.id && item.summary)
    .map((item) => {
      const start = parseGoogleDate(item.start, false) ?? new Date();
      let end = parseGoogleDate(item.end, true) ?? new Date(start.getTime() + 60 * 60 * 1000);
      if (end.getTime() < start.getTime()) {
        end = new Date(start.getTime() + 60 * 60 * 1000);
      }
      const title = (item.summary || 'Google Calendar event').trim().slice(0, 200);
      return {
        googleEventId: item.id,
        title,
        type: inferEventType(title),
        startAt: Timestamp.fromDate(start),
        endAt: Timestamp.fromDate(end),
        venueOrLink: item.location ? item.location.trim().slice(0, 300) : null,
        notes: item.description ? item.description.trim().slice(0, 1000) : null,
      };
    });
}

function buildGooglePayload(ev: CalendarEvent, timezone: string) {
  const endMs = Math.max(ev.endAt.toMillis(), ev.startAt.toMillis() + 30 * 60 * 1000);
  return {
    summary: ev.title,
    location: ev.venueOrLink || undefined,
    description: [
      `[${ev.type}${ev.customTypeLabel ? `: ${ev.customTypeLabel}` : ''}]`,
      ev.notes || '',
      ev.regDeadline
        ? `Registration deadline: ${ev.regDeadline.toDate().toLocaleString()}`
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: {
      dateTime: ev.startAt.toDate().toISOString(),
      timeZone: timezone,
    },
    end: {
      dateTime: new Date(endMs).toISOString(),
      timeZone: timezone,
    },
  };
}

export async function pushEventToGoogleCalendar(
  accessToken: string,
  ev: CalendarEvent,
  timezone: string
): Promise<string> {
  const payload = buildGooglePayload(ev, timezone);
  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Could not create event in Google Calendar: ${errText.slice(0, 140)}`);
  }
  const created = (await res.json()) as { id: string };
  return created.id;
}

export async function patchGoogleCalendarEvent(
  accessToken: string,
  ev: CalendarEvent,
  timezone: string
): Promise<void> {
  if (!ev.googleEventId) return;
  const payload = buildGooglePayload(ev, timezone);
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      ev.googleEventId
    )}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Could not update Google Calendar event: ${errText.slice(0, 140)}`);
  }
}

export async function deleteGoogleCalendarEvent(
  accessToken: string,
  googleEventId: string
): Promise<void> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      googleEventId
    )}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const errText = await res.text();
    throw new Error(`Could not delete Google Calendar event: ${errText.slice(0, 140)}`);
  }
}
