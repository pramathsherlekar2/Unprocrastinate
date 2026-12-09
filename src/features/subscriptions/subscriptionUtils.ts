import { Timestamp } from 'firebase/firestore';
import type {
  SubscriptionBillingCycle,
  SubscriptionCategory,
  SubscriptionCurrency,
  SubscriptionItem,
} from '../../types';

export const SUBSCRIPTION_CURRENCIES: { id: SubscriptionCurrency; symbol: string; label: string }[] = [
  { id: 'INR', symbol: '₹', label: 'INR (₹)' },
  { id: 'USD', symbol: '$', label: 'USD ($)' },
  { id: 'EUR', symbol: '€', label: 'EUR (€)' },
  { id: 'GBP', symbol: '£', label: 'GBP (£)' },
];

export const SUBSCRIPTION_CYCLES: { id: SubscriptionBillingCycle; label: string }[] = [
  { id: 'weekly', label: 'weekly' },
  { id: 'monthly', label: 'monthly' },
  { id: 'quarterly', label: 'quarterly (3 mo)' },
  { id: 'yearly', label: 'yearly' },
  { id: 'custom', label: 'custom (every N days)' },
];

export const SUBSCRIPTION_REMINDERS: { value: 0 | 1 | 2 | 3 | 7; label: string }[] = [
  { value: 0, label: 'on the day' },
  { value: 1, label: '1 day before' },
  { value: 2, label: '2 days before' },
  { value: 3, label: '3 days before' },
  { value: 7, label: '7 days before' },
];

export const SUBSCRIPTION_CATEGORIES: {
  id: SubscriptionCategory;
  label: string;
  emoji: string;
  defaultColor: string;
}[] = [
  { id: 'entertainment', label: 'entertainment', emoji: '🎬', defaultColor: '#FFBDC5' },
  { id: 'study', label: 'study & tools', emoji: '📚', defaultColor: '#CDBDFF' },
  { id: 'music', label: 'music', emoji: '🎧', defaultColor: '#F4A2D0' },
  { id: 'cloud', label: 'cloud & ai', emoji: '☁️', defaultColor: '#9ABCD7' },
  { id: 'fitness', label: 'fitness', emoji: '💪', defaultColor: '#CAD183' },
  { id: 'food', label: 'food & delivery', emoji: '🍱', defaultColor: '#FEFFAF' },
  { id: 'other', label: 'other', emoji: '💳', defaultColor: '#E7F6E7' },
];

export const SUBSCRIPTION_COLORS: { hex: string; name: string }[] = [
  { hex: '#FFBDC5', name: 'bubblegum pink' },
  { hex: '#CDBDFF', name: 'lavender' },
  { hex: '#FEFFAF', name: 'mindaro' },
  { hex: '#CAD183', name: 'citron' },
  { hex: '#9ABCD7', name: 'powder blue' },
  { hex: '#F4A2D0', name: 'blush' },
  { hex: '#E7F6E7', name: 'mint' },
  { hex: '#FFE8EE', name: 'peach fizz' },
];

export const SUBSCRIPTION_EMOJIS = [
  '🎬', '🎧', '📚', '☁️', '🤖', '💪', '🍱', '🎮', '📱', '📰', '🎨', '💳',
];

/**
 * Validates payment method label (short friendly tag like "UPI" or "HDFC card").
 * Never allows card numbers (12+ digits), UPI handles (name@bank), or long strings.
 */
export function validatePaymentLabel(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 30) {
    return 'keep the payment label short (30 chars max — label only, never full details).';
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (/\d{12,}/.test(trimmed) || digitsOnly.length >= 12) {
    return 'never enter a card or bank account number — use a short label like "HDFC card" or "UPI".';
  }
  if (/[^\s@]+@[^\s@]+/.test(trimmed)) {
    return 'never enter a UPI ID or email handle — use a short label like "UPI" or "GPay".';
  }
  return null;
}

export function formatMoney(amount: number, currency: SubscriptionCurrency = 'INR'): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const meta = SUBSCRIPTION_CURRENCIES.find((c) => c.id === currency) ?? SUBSCRIPTION_CURRENCIES[0];
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  const hasDecimals = Math.abs(safe - Math.round(safe)) > 0.005;
  const formatted = safe.toLocaleString(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  return `${meta.symbol}${formatted}`;
}

export function monthlyEquivalent(sub: Pick<SubscriptionItem, 'amount' | 'billingCycle' | 'customIntervalDays'>): number {
  const amt = Math.max(0, sub.amount || 0);
  switch (sub.billingCycle) {
    case 'weekly':
      return (amt * 52) / 12;
    case 'monthly':
      return amt;
    case 'quarterly':
      return amt / 3;
    case 'yearly':
      return amt / 12;
    case 'custom': {
      const days = Math.max(1, sub.customIntervalDays || 30);
      return (amt * 30.4375) / days;
    }
  }
}

export function yearlyEquivalent(sub: Pick<SubscriptionItem, 'amount' | 'billingCycle' | 'customIntervalDays'>): number {
  return monthlyEquivalent(sub) * 12;
}

export function billingCycleLabel(sub: Pick<SubscriptionItem, 'billingCycle' | 'customIntervalDays'>): string {
  if (sub.billingCycle === 'custom') {
    const d = Math.max(1, sub.customIntervalDays || 30);
    return `every ${d}d`;
  }
  return sub.billingCycle;
}

function addMonthsClamped(date: Date, months: number): Date {
  const day = date.getDate();
  const next = new Date(date.getFullYear(), date.getMonth() + months, 1, date.getHours(), date.getMinutes(), 0, 0);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(day, lastDay));
  return next;
}

export function advanceChargeDate(
  from: Date,
  billingCycle: SubscriptionBillingCycle,
  customIntervalDays: number | null | undefined
): Date {
  const base = new Date(from.getTime());
  switch (billingCycle) {
    case 'weekly':
      base.setDate(base.getDate() + 7);
      return base;
    case 'monthly':
      return addMonthsClamped(base, 1);
    case 'quarterly':
      return addMonthsClamped(base, 3);
    case 'yearly':
      return addMonthsClamped(base, 12);
    case 'custom': {
      const days = Math.max(1, Math.min(365, Math.round(customIntervalDays || 30)));
      base.setDate(base.getDate() + days);
      return base;
    }
  }
}

export function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseDateInputToTimestamp(dateStr: string): Timestamp {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 9, 0, 0, 0);
  return Timestamp.fromDate(dt);
}

export function timestampToDateInput(ts: Timestamp | null | undefined): string {
  if (!ts) return toLocalDateKey(new Date());
  return toLocalDateKey(ts.toDate());
}

export function daysUntilDate(target: Date, now = new Date()): number {
  const startNow = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  return Math.round((startTarget - startNow) / (24 * 60 * 60 * 1000));
}

export function formatRelativeDays(days: number): string {
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days`;
}

export interface ProjectedCharge {
  dateKey: string;
  date: Date;
  sub: SubscriptionItem;
  isTrialEnd: boolean;
}

/**
 * Projects all recurring charge dates + free trial end markers inside a given year/month
 * for active subscriptions.
 */
export function projectChargesInMonth(
  subs: SubscriptionItem[],
  year: number,
  monthZeroIndexed: number
): Record<string, ProjectedCharge[]> {
  const map: Record<string, ProjectedCharge[]> = {};
  const monthStart = new Date(year, monthZeroIndexed, 1, 0, 0, 0, 0);
  const monthEnd = new Date(year, monthZeroIndexed + 1, 0, 23, 59, 59, 999);

  const push = (key: string, item: ProjectedCharge) => {
    if (!map[key]) map[key] = [];
    map[key].push(item);
  };

  for (const sub of subs) {
    if (sub.status !== 'active') continue;

    if (sub.freeTrialEndsAt) {
      const trialDate = sub.freeTrialEndsAt.toDate();
      if (trialDate >= monthStart && trialDate <= monthEnd) {
        push(toLocalDateKey(trialDate), {
          dateKey: toLocalDateKey(trialDate),
          date: trialDate,
          sub,
          isTrialEnd: true,
        });
      }
    }

    let cursor = sub.nextChargeAt.toDate();
    let safety = 0;
    // If nextChargeAt is already after monthEnd, it doesn't occur in this month
    while (cursor <= monthEnd && safety < 60) {
      safety++;
      if (cursor >= monthStart) {
        const key = toLocalDateKey(cursor);
        push(key, {
          dateKey: key,
          date: new Date(cursor.getTime()),
          sub,
          isTrialEnd: false,
        });
      }
      const next = advanceChargeDate(cursor, sub.billingCycle, sub.customIntervalDays);
      if (next.getTime() <= cursor.getTime()) break;
      cursor = next;
    }
  }

  return map;
}

/** Returns active subscriptions charging or ending free trial within the next `daysAhead` days. */
export function getUpcomingSubscriptions(
  subs: SubscriptionItem[],
  daysAhead: number,
  now = new Date()
): Array<{
  sub: SubscriptionItem;
  date: Date;
  daysUntil: number;
  isTrialEnd: boolean;
}> {
  const items: Array<{
    sub: SubscriptionItem;
    date: Date;
    daysUntil: number;
    isTrialEnd: boolean;
  }> = [];

  for (const sub of subs) {
    if (sub.status !== 'active') continue;
    const chargeDate = sub.nextChargeAt.toDate();
    const chargeDays = daysUntilDate(chargeDate, now);
    if (chargeDays >= 0 && chargeDays <= daysAhead) {
      items.push({ sub, date: chargeDate, daysUntil: chargeDays, isTrialEnd: false });
    }
    if (sub.freeTrialEndsAt) {
      const trialDate = sub.freeTrialEndsAt.toDate();
      const trialDays = daysUntilDate(trialDate, now);
      if (trialDays >= 0 && trialDays <= daysAhead) {
        items.push({ sub, date: trialDate, daysUntil: trialDays, isTrialEnd: true });
      }
    }
  }

  return items.sort((a, b) => a.daysUntil - b.daysUntil);
}
