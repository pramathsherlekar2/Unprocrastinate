import { Timestamp } from 'firebase/firestore';

export function toDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDeviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getTimeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'good morning';
  if (hour < 17) return 'good afternoon';
  return 'good evening';
}

export function formatHeaderDate(date = new Date()): string {
  const weekday = date
    .toLocaleDateString('en-US', { weekday: 'long' })
    .toLowerCase();
  const day = date.getDate();
  const month = date
    .toLocaleDateString('en-US', { month: 'short' })
    .toLowerCase();
  return `${weekday} · ${day} ${month}`;
}

export function formatDueTimestamp(dueAt: Timestamp | null): string {
  if (!dueAt) return 'whenever';
  const d = dueAt.toDate();
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round(
    (startOfTarget.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  );

  const hasSpecificTime = d.getHours() !== 23 || d.getMinutes() !== 59;
  const timeStr = hasSpecificTime
    ? d
        .toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        })
        .toLowerCase()
    : '';

  if (diffDays === 0) {
    return timeStr ? `today ${timeStr}` : 'today';
  }
  if (diffDays === 1) {
    return timeStr ? `tomorrow ${timeStr}` : 'tomorrow';
  }
  if (diffDays === -1) {
    return timeStr ? `yesterday ${timeStr}` : 'yesterday';
  }
  const datePart = d
    .toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
    .toLowerCase();
  return timeStr ? `${datePart} · ${timeStr}` : datePart;
}

export function isOverdue(dueAt: Timestamp | null, completed: boolean): boolean {
  if (!dueAt || completed) return false;
  return dueAt.toDate().getTime() < Date.now();
}

export function toDateTimeInputValue(dueAt: Timestamp | null): { date: string; time: string } {
  if (!dueAt) return { date: '', time: '' };
  const d = dueAt.toDate();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const isEndOfDaySentinel = d.getHours() === 23 && d.getMinutes() === 59;
  return {
    date: `${year}-${month}-${day}`,
    time: isEndOfDaySentinel ? '' : `${hours}:${mins}`,
  };
}

export function fromDateTimeInputs(dateStr: string, timeStr: string): Timestamp | null {
  if (!dateStr) return null;
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return null;
  let hours = 23;
  let minutes = 59;
  if (timeStr) {
    const [h, m] = timeStr.split(':').map(Number);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      hours = h;
      minutes = m;
    }
  }
  const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
  return Timestamp.fromDate(localDate);
}
