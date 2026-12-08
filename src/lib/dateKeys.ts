/** Local-time date helpers shared by wellbeing, weather and map features. */

export function dateKeyOf(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${mm}-${dd}`;
}

export function todayKey(): string {
  return dateKeyOf(new Date());
}

export function dateFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

export function daysBetweenKeys(fromKey: string, toKey: string): number {
  return Math.round((dateFromKey(toKey).getTime() - dateFromKey(fromKey).getTime()) / 86_400_000);
}

export function tsToMs(ts: unknown): number | null {
  if (!ts) return null;
  const anyTs = ts as { toMillis?: () => number; toDate?: () => Date };
  if (typeof anyTs.toMillis === 'function') return anyTs.toMillis();
  if (typeof anyTs.toDate === 'function') return anyTs.toDate().getTime();
  return null;
}

export const newDocId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
