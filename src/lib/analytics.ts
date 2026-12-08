import { doc, increment, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export const ANALYTICS_CONSENT_KEY = 'unprocrastinate_analytics_consent';

export type AnalyticsConsent = 'ok' | 'declined';

export type AnalyticsEventName =
  | 'page_view'
  | 'sign_up'
  | 'task_created'
  | 'task_completed'
  | 'focus_started'
  | 'lore_drop_played'
  | 'sidekick_message';

const EVENT_TO_FIELD: Record<AnalyticsEventName, string> = {
  page_view: 'pageViews',
  sign_up: 'signUps',
  task_created: 'tasksCreated',
  task_completed: 'tasksCompleted',
  focus_started: 'focusStarted',
  lore_drop_played: 'loreDropPlayed',
  sidekick_message: 'sidekickMessages',
};

export function getAnalyticsConsent(): AnalyticsConsent | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (val === 'ok' || val === 'declined') return val;
    return null;
  } catch {
    return null;
  }
}

export function setAnalyticsConsent(consent: AnalyticsConsent): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, consent);
  } catch {
    // ignore storage quota errors
  }
}

function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function trackEvent(eventName: AnalyticsEventName): Promise<void> {
  if (getAnalyticsConsent() !== 'ok') return;
  const field = EVENT_TO_FIELD[eventName];
  if (!field) return;

  const dateKey = getTodayUtcKey();
  try {
    await setDoc(
      doc(db, 'analyticsDaily', dateKey),
      {
        date: dateKey,
        [field]: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Analytics must never interrupt user actions
  }
}
