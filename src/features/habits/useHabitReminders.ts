import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Habit, HabitLog, SleepQuietWindow } from '../../types';
import { formatReminderTime, getNowInTimezone, type ZonedNow } from './habitUtils';
import { isInQuietHours } from '../notifications/useSmartNotifications';
import { registerNotificationWorker, showAppNotification } from '../../lib/notify';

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

  // Fire a system notification at the reminder time. If the app was asleep in the
  // background at that minute, catch up as soon as it wakes (up to 3 hours late),
  // and remember what was sent so a reload never repeats it.
  useEffect(() => {
    if (isSleepQuietNow) return;
    if (notificationPermission !== 'granted') return;

    const [nowH, nowM] = zonedNow.hhmm.split(':').map(Number);
    const nowMinutes = nowH * 60 + nowM;
    for (const h of activeReminders) {
      if (!h.reminderTime) continue;
      const [rh, rm] = h.reminderTime.split(':').map(Number);
      const lateBy = nowMinutes - (rh * 60 + rm);
      if (lateBy < 0 || lateBy > 180) continue;
      const key = `unp_habit_notified_${h.id}_${zonedNow.dateKey}_${h.reminderTime}`;
      if (notifiedKeysRef.current.has(key)) continue;
      notifiedKeysRef.current.add(key);
      try {
        if (window.localStorage.getItem(key) === '1') continue;
        window.localStorage.setItem(key, '1');
      } catch {
        // storage blocked: in-memory guard still prevents repeats this session
      }
      showAppNotification(`${h.emoji} habit reminder: ${h.name}`, {
        body: `scheduled for ${formatReminderTime(h.reminderTime)} — keep your streak alive!`,
        tag: `habit-${h.id}-${zonedNow.dateKey}`,
        scheduled: true,
      });
    }
  }, [activeReminders, zonedNow, notificationPermission, isSleepQuietNow]);

  // Re-check right away when the app comes back to the foreground.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setZonedNow(getNowInTimezone(timezone));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [timezone]);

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
      if (result === 'granted') void registerNotificationWorker();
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
