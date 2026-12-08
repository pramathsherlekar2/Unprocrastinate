import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Habit, HabitLog, SleepQuietWindow } from '../../types';
import { formatReminderTime, getNowInTimezone, type ZonedNow } from './habitUtils';
import { isInQuietHours } from '../notifications/useSmartNotifications';

export function useHabitReminders(
  habits: Habit[],
  logs: HabitLog[],
  timezone: string,
  sleepQuietWindow?: SleepQuietWindow | null
) {
  const [zonedNow, setZonedNow] = useState<ZonedNow>(() =>
    getNowInTimezone(timezone)
  );
  const [dismissedKeys, setDismissedKeys] = useState<Record<string, boolean>>({});
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  // Refresh zonedNow every 15s so midnight rollover & reminderTime trigger accurately
  useEffect(() => {
    setZonedNow(getNowInTimezone(timezone));
    const timer = window.setInterval(() => {
      setZonedNow(getNowInTimezone(timezone));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [timezone]);

  const isSleepQuietNow = Boolean(
    sleepQuietWindow &&
      isInQuietHours(zonedNow.hhmm, sleepQuietWindow.bedtime, sleepQuietWindow.wakeTime)
  );

  const activeReminders = useMemo(() => {
    if (isSleepQuietNow) return [];
    const doneTodayIds = new Set(
      logs
        .filter((l) => l.date === zonedNow.dateKey && l.done)
        .map((l) => l.habitId)
    );

    return habits.filter((h) => {
      if (h.archived || !h.reminderTime) return false;
      if (!h.days.includes(zonedNow.weekday)) return false;
      if (doneTodayIds.has(h.id)) return false;
      if (
        sleepQuietWindow &&
        isInQuietHours(h.reminderTime, sleepQuietWindow.bedtime, sleepQuietWindow.wakeTime)
      ) {
        return false;
      }
      const dismissKey = `${h.id}_${zonedNow.dateKey}`;
      if (dismissedKeys[dismissKey]) return false;
      // Trigger when current time reaches or passes reminderTime today
      return zonedNow.hhmm >= h.reminderTime;
    });
  }, [habits, logs, zonedNow, dismissedKeys, isSleepQuietNow, sleepQuietWindow]);

  // Fire browser Notification right at the reminder minute when allowed
  useEffect(() => {
    if (isSleepQuietNow) return;
    if (notificationPermission !== 'granted') return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    for (const h of activeReminders) {
      if (h.reminderTime !== zonedNow.hhmm) continue;
      const key = `${h.id}_${zonedNow.dateKey}_${h.reminderTime}`;
      if (notifiedKeysRef.current.has(key)) continue;
      notifiedKeysRef.current.add(key);

      try {
        new Notification(`${h.emoji} habit reminder: ${h.name}`, {
          body: `scheduled for ${formatReminderTime(h.reminderTime)} — keep your streak alive!`,
        });
      } catch {
        // Ignore browser restriction errors if any
      }
    }
  }, [activeReminders, zonedNow, notificationPermission, isSleepQuietNow]);

  const dismissReminder = useCallback(
    (habitId: string) => {
      const key = `${habitId}_${zonedNow.dateKey}`;
      setDismissedKeys((prev) => ({ ...prev, [key]: true }));
    },
    [zonedNow.dateKey]
  );

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotificationPermission(result);
    } catch {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  return {
    zonedNow,
    activeReminders,
    dismissReminder,
    notificationPermission,
    requestNotificationPermission,
  };
}
