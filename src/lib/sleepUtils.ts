import type { FocusSession, SleepLogEntry, SleepQuietWindow, SleepSettings } from '../types';
import { toDateKey } from './date';

export const DEFAULT_SLEEP_SETTINGS: SleepSettings = {
  manualEnabled: false,
  wakeTime: '07:30',
  targetHours: 8,
  windDownEnabled: true,
  windDownNotify: true,
  caffeineCurfewEnabled: false,
  caffeineHoursBefore: 8,
  screenCurfewEnabled: false,
  screenMinsBefore: 30,
  updatedAt: null,
};

export function parseHhmmToMinutes(hhmm: string): number {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!m) return 7 * 60 + 30;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function minutesToHhmm(totalMins: number): string {
  const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatHhmm12h(hhmm: string): string {
  const mins = parseHhmmToMinutes(hhmm);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const meridiem = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${meridiem}`;
}

export interface DerivedSleepSchedule {
  wakeTime: string;
  bedtime: string;
  windDownStart: string;
  caffeineCurfewTime: string;
  screenCurfewTime: string;
}

export function deriveSleepSchedule(settings: Pick<
  SleepSettings,
  'wakeTime' | 'targetHours' | 'caffeineHoursBefore' | 'screenMinsBefore'
>): DerivedSleepSchedule {
  const wakeMins = parseHhmmToMinutes(settings.wakeTime);
  const targetMins = Math.round(Math.max(4, Math.min(12, settings.targetHours)) * 60);
  const bedMins = wakeMins - targetMins;
  const windDownMins = bedMins - 30;
  const caffeineMins = bedMins - Math.round(settings.caffeineHoursBefore * 60);
  const screenMins = bedMins - Math.round(settings.screenMinsBefore);

  return {
    wakeTime: minutesToHhmm(wakeMins),
    bedtime: minutesToHhmm(bedMins),
    windDownStart: minutesToHhmm(windDownMins),
    caffeineCurfewTime: minutesToHhmm(caffeineMins),
    screenCurfewTime: minutesToHhmm(screenMins),
  };
}

/**
 * Checks if `currentMins` falls inside `[startMins, endMins)` handling midnight wrap cleanly.
 */
export function isMinutesInWindow(currentMins: number, startMins: number, endMins: number): boolean {
  const cur = ((currentMins % 1440) + 1440) % 1440;
  const s = ((startMins % 1440) + 1440) % 1440;
  const e = ((endMins % 1440) + 1440) % 1440;
  if (s === e) return false;
  if (s < e) {
    return cur >= s && cur < e;
  }
  return cur >= s || cur < e;
}

export function isTimeInWindow(now: Date, startHhmm: string, endHhmm: string): boolean {
  const nowMins = now.getHours() * 60 + now.getMinutes();
  return isMinutesInWindow(nowMins, parseHhmmToMinutes(startHhmm), parseHhmmToMinutes(endHhmm));
}

export function isDateInSleepQuietHours(date: Date, quiet: SleepQuietWindow | null | undefined): boolean {
  if (!quiet) return false;
  return isTimeInWindow(date, quiet.bedtime, quiet.wakeTime);
}

export interface RealSleepInsight {
  id: string;
  message: string;
}

/**
 * Computes gentle observations strictly from the user's real sleep logs & focus sessions.
 * Never fabricates insights or assigns labels/diagnoses. Returns empty list if data is insufficient.
 */
export function computeRealSleepInsights(
  logs: SleepLogEntry[],
  focusSessions: FocusSession[],
  bedtimeHhmm: string
): RealSleepInsight[] {
  if (logs.length < 3) return [];

  const insights: RealSleepInsight[] = [];
  const sortedLogs = [...logs].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const recentLogs = sortedLogs.slice(-14);

  // Build map of previous-evening focus end minutes (for date D, check focus sessions ending on D-1 evening or past 11pm / bedtime)
  const lateThresholdMins = Math.min(parseHhmmToMinutes(bedtimeHhmm), 23 * 60); // e.g. 23:00 or earlier bedtime
  const lateFocusByMorningKey = new Map<string, boolean>();

  for (const session of focusSessions) {
    if (!session.endedAt) continue;
    const ended = session.endedAt.toDate();
    const endMins = ended.getHours() * 60 + ended.getMinutes();

    // Sessions ending late evening (e.g. >= 22:30 / lateThresholdMins) affect the upcoming morning (D+1)
    if (endMins >= lateThresholdMins) {
      const nextMorning = new Date(ended);
      nextMorning.setDate(nextMorning.getDate() + 1);
      lateFocusByMorningKey.set(toDateKey(nextMorning), true);
    } else if (endMins < 4 * 60) {
      // Sessions ending past midnight (00:00-03:59) affect this same morning (D)
      lateFocusByMorningKey.set(toDateKey(ended), true);
    }
  }

  const afterLateQualities: number[] = [];
  const earlierQualities: number[] = [];
  for (const log of recentLogs) {
    if (lateFocusByMorningKey.get(log.dateKey)) {
      afterLateQualities.push(log.quality);
    } else {
      earlierQualities.push(log.quality);
    }
  }

  if (afterLateQualities.length >= 2 && earlierQualities.length >= 2) {
    const avgLate = afterLateQualities.reduce((s, v) => s + v, 0) / afterLateQualities.length;
    const avgEarly = earlierQualities.reduce((s, v) => s + v, 0) / earlierQualities.length;
    if (avgEarly - avgLate >= 0.4) {
      insights.push({
        id: 'late_study_dip',
        message:
          'you tend to rate your sleep lower after focus sessions past late evening — wrapping up a little earlier might feel gentler.',
      });
    }
  }

  // Compare nights with >= 7h vs < 7h if hours were logged on at least 4 days
  const withHours = recentLogs.filter((l) => typeof l.hoursSlept === 'number' && l.hoursSlept > 0);
  if (withHours.length >= 4) {
    const rested = withHours.filter((l) => (l.hoursSlept ?? 0) >= 7);
    const short = withHours.filter((l) => (l.hoursSlept ?? 0) < 7);
    if (rested.length >= 2 && short.length >= 2) {
      const avgRestedQ = rested.reduce((s, l) => s + l.quality, 0) / rested.length;
      const avgShortQ = short.reduce((s, l) => s + l.quality, 0) / short.length;
      if (avgRestedQ - avgShortQ >= 0.4) {
        insights.push({
          id: 'hours_quality',
          message: `your check-ins look brighter on 7h+ nights (avg ${avgRestedQ.toFixed(1)}/4 vs ${avgShortQ.toFixed(1)}/4 on shorter nights).`,
        });
      }
    }

    const avgHours = withHours.reduce((s, l) => s + (l.hoursSlept ?? 0), 0) / withHours.length;
    insights.push({
      id: 'avg_hours',
      message: `across your last ${withHours.length} logged nights, you averaged ${avgHours.toFixed(1)} hours of sleep.`,
    });
  }

  return insights.slice(0, 2);
}

export const SLEEP_QUALITY_OPTIONS: Array<{
  score: 1 | 2 | 3 | 4;
  emoji: 'persevering' | 'neutral' | 'smile' | 'grin';
  fallback: string;
  label: string;
}> = [
  { score: 1, emoji: 'persevering', fallback: '😣', label: 'rough' },
  { score: 2, emoji: 'neutral', fallback: '😐', label: 'okay' },
  { score: 3, emoji: 'smile', fallback: '🙂', label: 'good' },
  { score: 4, emoji: 'grin', fallback: '😄', label: 'rested' },
];
