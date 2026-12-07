import type { HabitLog, TaskItem } from '../../types';
import { addDaysToKey, getNowInTimezone } from '../habits/habitUtils';

export function computeDailyStreak(
  tasks: TaskItem[],
  habitLogs: HabitLog[],
  timezone: string
): number {
  const activeDates = new Set<string>();

  for (const task of tasks) {
    if (task.completed && task.completedAt) {
      const key = getNowInTimezone(timezone, task.completedAt.toDate()).dateKey;
      activeDates.add(key);
    }
  }

  for (const log of habitLogs) {
    if (log.done && log.date) {
      activeDates.add(log.date);
    }
  }

  if (activeDates.size === 0) return 0;

  const todayKey = getNowInTimezone(timezone).dateKey;
  const yesterdayKey = addDaysToKey(todayKey, -1);

  let cursor: string | null = null;
  if (activeDates.has(todayKey)) {
    cursor = todayKey;
  } else if (activeDates.has(yesterdayKey)) {
    cursor = yesterdayKey;
  } else {
    return 0;
  }

  let streak = 0;
  for (let i = 0; i < 3650 && cursor; i++) {
    if (activeDates.has(cursor)) {
      streak++;
      cursor = addDaysToKey(cursor, -1);
    } else {
      break;
    }
  }

  return streak;
}
