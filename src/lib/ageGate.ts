import type { AgeBand } from '../types';

export type ComputedAgeResult = 'under_18' | '18+';

const PENDING_SIGNUP_AGE_KEY = 'unprocrastinate_pending_signup_age_v2';

export const UNDER_18_FRIENDLY_MESSAGE =
  "Unprocrastinate is for students aged 18+ for now. We'd love to have you when you're 18 💛";

export const AGE_TERMS_CHECKBOX_LABEL =
  'I confirm I am 18 or older and agree to the Terms and Privacy Policy';

export const MONTH_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export function getBirthYearOptions(now: Date = new Date()): number[] {
  const currentYear = now.getFullYear();
  const years: number[] = [];
  for (let y = currentYear; y >= currentYear - 100; y -= 1) {
    years.push(y);
  }
  return years;
}

/**
 * Derives age eligibility purely in memory from birth month + year.
 * Only users conservatively confirmed 18+ pass; exact birth date is never stored.
 */
export function computeAgeBandFromMonthYear(
  birthMonth: number,
  birthYear: number,
  now: Date = new Date()
): ComputedAgeResult {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (!Number.isInteger(birthMonth) || birthMonth < 1 || birthMonth > 12) {
    return 'under_18';
  }
  if (!Number.isInteger(birthYear) || birthYear > currentYear || birthYear < currentYear - 120) {
    return 'under_18';
  }

  let ageYears = currentYear - birthYear;
  if (birthMonth >= currentMonth) {
    // Same or later month in the year: conservatively assume birthday hasn't passed yet
    ageYears -= 1;
  }

  return ageYears >= 18 ? '18+' : 'under_18';
}

export interface PendingSignupMeta {
  uid: string;
  ageBand: AgeBand;
}

export function savePendingSignupMeta(meta: PendingSignupMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PENDING_SIGNUP_AGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage errors
  }
}

export function readPendingSignupMeta(uid: string): PendingSignupMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_SIGNUP_AGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingSignupMeta;
    if (!parsed || parsed.uid !== uid) return null;
    if (parsed.ageBand !== '18+') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingSignupMeta(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_SIGNUP_AGE_KEY);
  } catch {
    // ignore
  }
}

export type UserDocGateState = 'needs_age_gate' | 'adult_verified' | 'blocked_under_18';

export function classifyUserAgeGate(
  data: Record<string, unknown> | null | undefined
): UserDocGateState {
  if (!data) return 'needs_age_gate';
  const rawAgeBand = data.ageBand;
  const legacyConsent = data.consentStatus;
  if (
    rawAgeBand === '13-17' ||
    legacyConsent === 'pending' ||
    legacyConsent === 'withdrawn'
  ) {
    return 'blocked_under_18';
  }
  if (rawAgeBand === '18+') {
    return 'adult_verified';
  }
  return 'needs_age_gate';
}
