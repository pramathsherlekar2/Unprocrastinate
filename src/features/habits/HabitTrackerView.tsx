import React, { useMemo, useState } from 'react';
import { Bell, Check, Pencil, Plus } from 'lucide-react';
import type { Habit, HabitLog } from '../../types';
import { HabitModal } from './HabitModal';
import { HabitReport } from './HabitReport';
import {
  buildDoneMap,
  calculateHabitStreaks,
  computeHabitReport,
  formatReminderTime,
  formatRepeatDays,
  type ReportPeriod,
  type ZonedNow,
} from './habitUtils';
import type { HabitInput } from './useHabits';

interface HabitTrackerViewProps {
  habits: Habit[];
  logs: HabitLog[];
  loading: boolean;
  timezone: string;
  zonedNow: ZonedNow;
  activeReminders: Habit[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => Promise<void>;
  onDismissReminder: (habitId: string) => void;
  onAddHabit: (input: HabitInput) => Promise<unknown>;
  onUpdateHabit: (habitId: string, input: HabitInput) => Promise<void>;
  onToggleArchiveHabit: (habit: Habit) => Promise<void>;
  onDeleteHabit: (habitId: string) => Promise<void>;
  onToggleHabitLog: (habitId: string, dateKey: string) => Promise<void>;
}

export const HabitTrackerView: React.FC<HabitTrackerViewProps> = ({
  habits,
  logs,
  loading,
  timezone,
  zonedNow,
  activeReminders,
  notificationPermission,
  onRequestNotifications,
  onDismissReminder,
  onAddHabit,
  onUpdateHabit,
  onToggleArchiveHabit,
  onDeleteHabit,
  onToggleHabitLog,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('weekly');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [showAllHabits, setShowAllHabits] = useState(false);

  const doneMap = useMemo(() => buildDoneMap(logs), [logs]);

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived),
    [habits]
  );

  const todaysHabits = useMemo(
    () => activeHabits.filter((h) => h.days.includes(zonedNow.weekday)),
    [activeHabits, zonedNow.weekday]
  );

  const doneTodaySet = useMemo(() => {
    const set = new Set<string>();
    for (const log of logs) {
      if (log.date === zonedNow.dateKey && log.done) {
        set.add(log.habitId);
      }
    }
    return set;
  }, [logs, zonedNow.dateKey]);

  const todayDoneCount = useMemo(
    () => todaysHabits.filter((h) => doneTodaySet.has(h.id)).length,
    [todaysHabits, doneTodaySet]
  );

  const streaksByHabit = useMemo(() => {
    const map = new Map<string, { currentStreak: number; bestStreak: number }>();
    for (const h of habits) {
      const set = doneMap.get(h.id) ?? new Set<string>();
      map.set(h.id, calculateHabitStreaks(h, set, zonedNow.dateKey, timezone));
    }
    return map;
  }, [habits, doneMap, zonedNow.dateKey, timezone]);

  const report = useMemo(
    () => computeHabitReport(habits, logs, period, zonedNow, timezone),
    [habits, logs, period, zonedNow, timezone]
  );

  const hasAnyReminderTime = activeHabits.some((h) => Boolean(h.reminderTime));

  const openCreateModal = () => {
    setEditingHabit(null);
    setModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabit(habit);
    setModalOpen(true);
  };

  const handleSaveModal = async (input: HabitInput) => {
    if (editingHabit) {
      await onUpdateHabit(editingHabit.id, input);
    } else {
      await onAddHabit(input);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Header matching mockup 03 */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-xs font-bold text-[#3F292B]/75">
            resets daily at 12:00 am · separate from your to-do list
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#3F292B] leading-tight mt-0.5">
            habit tracker 🔥
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasAnyReminderTime && notificationPermission === 'default' && (
            <button
              type="button"
              onClick={() => void onRequestNotifications()}
              className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>allow notifications</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 py-2.5 text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={3} />
            <span>new habit</span>
          </button>
        </div>
      </header>

      {/* Active In-App Reminder Banner */}
      {activeReminders.length > 0 && (
        <div
          role="status"
          className="neo-card bg-[#FEFFAF] p-4 space-y-2.5"
        >
          <p className="font-mono-label text-xs font-bold text-[#3F292B]">
            🔔 habit reminder
          </p>
          <div className="space-y-2">
            {activeReminders.map((habit) => (
              <div
                key={habit.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white border-2 border-[#3F292B] rounded-2xl px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#3F292B]">
                    {habit.emoji} {habit.name}
                  </p>
                  <p className="font-mono-label text-[11px] text-[#3F292B]/70">
                    scheduled for {formatReminderTime(habit.reminderTime)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onToggleHabitLog(habit.id, zonedNow.dateKey)}
                    className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 cursor-pointer"
                  >
                    ✓ mark done
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissReminder(habit.id)}
                    className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 cursor-pointer hover:bg-[#FFBDC5]"
                  >
                    dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Responsive Grid: Today's Loop + Report (Report stacks under on mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Today's Loop */}
        <section
          aria-label="today's loop"
          className="lg:col-span-5 neo-card p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-[#3F292B]">🔁 today&apos;s loop</h2>
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 tabular-nums">
              {todayDoneCount}/{todaysHabits.length}
            </span>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              <div className="h-16 rounded-2xl border-2 border-[#3F292B]/30 bg-[#FFFDD0]/60 animate-pulse" />
              <div className="h-16 rounded-2xl border-2 border-[#3F292B]/30 bg-[#FFFDD0]/60 animate-pulse" />
            </div>
          ) : todaysHabits.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/40 bg-[#FFFDD0]/60 p-6 text-center space-y-3">
              <div className="text-3xl">🌱</div>
              <p className="text-sm font-extrabold text-[#3F292B]">
                {activeHabits.length === 0
                  ? 'no habits yet ✨ add your first daily loop'
                  : 'no habits scheduled for today'}
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold cursor-pointer"
              >
                + create habit
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {todaysHabits.map((habit) => {
                const done = doneTodaySet.has(habit.id);
                const streaks = streaksByHabit.get(habit.id) ?? {
                  currentStreak: 0,
                  bestStreak: 0,
                };

                return (
                  <li
                    key={habit.id}
                    className={`rounded-2xl border-[2.5px] border-[#3F292B] p-3 flex items-center justify-between gap-2.5 transition-colors ${
                      done ? 'bg-[#FEFFAF]/65' : 'bg-[#FFFDD0]/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => void onToggleHabitLog(habit.id, zonedNow.dateKey)}
                        aria-label={
                          done
                            ? `uncheck ${habit.name} for today`
                            : `complete ${habit.name} for today`
                        }
                        className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <span
                          className={`w-8 h-8 rounded-full border-[2.5px] border-[#3F292B] flex items-center justify-center transition-colors ${
                            done
                              ? 'bg-[#004F49] text-[#FFFDD0]'
                              : 'bg-white hover:bg-[#CDBDFF]'
                          }`}
                        >
                          {done && <Check className="w-4 h-4" strokeWidth={3} />}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(habit)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <span
                          className={`block text-sm sm:text-[15px] font-extrabold text-[#3F292B] break-words ${
                            done ? 'line-through opacity-70' : ''
                          }`}
                        >
                          {habit.emoji} {habit.name}
                        </span>
                        <span className="block font-mono-label text-[10px] text-[#3F292B]/70 mt-0.5">
                          {habit.reminderTime
                            ? `🔔 reminder ${formatReminderTime(habit.reminderTime)}`
                            : formatRepeatDays(habit.days)}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        title={`current streak: ${streaks.currentStreak} · best: ${streaks.bestStreak}`}
                        className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-2.5 py-1 inline-flex items-center gap-1 tabular-nums"
                      >
                        <span>🔥</span>
                        <span>{streaks.currentStreak}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditModal(habit)}
                        aria-label={`edit ${habit.name}`}
                        className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center text-[#3F292B] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Manage All Habits Toggle (for habits not scheduled today or archived) */}
          {habits.length > 0 && (
            <div className="pt-2 border-t-2 border-dashed border-[#3F292B]/25">
              <button
                type="button"
                onClick={() => setShowAllHabits((v) => !v)}
                className="font-mono-label text-xs font-bold text-[#670626] underline cursor-pointer min-h-[36px]"
              >
                {showAllHabits
                  ? 'hide all habits'
                  : `manage all habits (${habits.length})`}
              </button>

              {showAllHabits && (
                <ul className="mt-2.5 space-y-1.5">
                  {habits.map((h) => {
                    const streaks = streaksByHabit.get(h.id) ?? {
                      currentStreak: 0,
                      bestStreak: 0,
                    };
                    return (
                      <li
                        key={h.id}
                        className={`rounded-xl border-2 border-[#3F292B] bg-white px-3 py-2 flex items-center justify-between gap-2 ${
                          h.archived ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#3F292B] truncate">
                            {h.emoji} {h.name} {h.archived ? '(archived)' : ''}
                          </p>
                          <p className="font-mono-label text-[10px] text-[#3F292B]/70">
                            {formatRepeatDays(h.days)} · best 🔥 {streaks.bestStreak}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditModal(h)}
                          className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-1 cursor-pointer shrink-0"
                        >
                          edit
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Right: Report (stacks underneath Today's Loop on mobile) */}
        <div className="lg:col-span-7">
          <HabitReport
            period={period}
            onPeriodChange={setPeriod}
            report={report}
            hasActiveHabits={activeHabits.length > 0}
          />
        </div>
      </div>

      {/* Add / Edit Habit Modal */}
      <HabitModal
        isOpen={modalOpen}
        initialHabit={editingHabit}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveModal}
        onToggleArchive={onToggleArchiveHabit}
        onDelete={onDeleteHabit}
      />
    </div>
  );
};
