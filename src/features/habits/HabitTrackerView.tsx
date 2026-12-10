import React, { useMemo, useState } from 'react';
import { Bell, Check, Pencil, Plus } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { triggerTaskConfetti } from '../../lib/confetti';
import type { Habit, HabitLog } from '../../types';
import { usePetContext } from '../pets/PetContext';
import { downloadHabitsIcs, googleCalendarLink } from './habitCalendar';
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
  hasMoreLogs?: boolean;
  onLoadMoreLogs?: () => void;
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
  hasMoreLogs = false,
  onLoadMoreLogs,
}) => {
  const petCtx = usePetContext();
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
  const [phoneRemindersOpen, setPhoneRemindersOpen] = useState(false);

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
    <div className="space-y-6 pb-32 md:pb-10">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
            resets daily at 12:00 am · separate from your to-do list
          </p>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold text-[#3F292B] leading-[1.15] mt-1 inline-flex items-center gap-2.5">
            <span>habit tracker</span>
            <Emoji name="fire" size={32} />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasAnyReminderTime && (
            <button
              type="button"
              onClick={() => setPhoneRemindersOpen((v) => !v)}
              aria-expanded={phoneRemindersOpen}
              className="neo-btn bg-[#CDBDFF] text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Emoji emoji="📅" size={16} />
              <span>reminders when app is closed</span>
            </button>
          )}
          {hasAnyReminderTime && notificationPermission === 'default' && (
            <button
              type="button"
              onClick={() => void onRequestNotifications()}
              className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>allow notifications</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[1rem] font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={3} />
            <span>new habit</span>
          </button>
        </div>
      </header>

      {phoneRemindersOpen && hasAnyReminderTime && (
        <div className="neo-card bg-[#CDBDFF] p-5 space-y-3">
          <p className="text-[0.9375rem] font-semibold text-[#3F292B]">
            app notifications only arrive while Unprocrastinate is open or in the background. to get habit reminders even when
            it&apos;s fully closed, add them to your phone&apos;s calendar — it rings at the reminder time on the days you picked.
          </p>
          {notificationPermission === 'denied' && (
            <p className="text-[0.8125rem] font-bold text-[#670626]">
              notifications are blocked for this site — allow them in your browser&apos;s site settings (🔒 next to the address).
            </p>
          )}
          <ul className="space-y-2">
            {activeHabits
              .filter((h) => h.reminderTime)
              .map((h) => (
                <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 bg-white border-2 border-[#3F292B] rounded-[16px] px-3.5 py-2.5">
                  <span className="min-w-0 font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-2">
                    <Emoji emoji={h.emoji} size={18} />
                    <span className="truncate">{h.name}</span>
                    <span className="font-mono-label text-[0.75rem] opacity-70 shrink-0">{formatReminderTime(h.reminderTime)}</span>
                  </span>
                  <a
                    href={googleCalendarLink(h, timezone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold shrink-0"
                  >
                    add to Google Calendar
                  </a>
                </li>
              ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadHabitsIcs(activeHabits, timezone)}
              className="neo-btn bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
            >
              download all (.ics for iPhone / Samsung / Outlook)
            </button>
            <span className="text-[0.75rem] font-medium text-[#3F292B]/75">
              in Google Calendar, set the event notification to &ldquo;at time of event&rdquo; before saving.
            </span>
          </div>
        </div>
      )}

      {/* Active In-App Reminder Banner */}
      {activeReminders.length > 0 && (
        <div
          role="status"
          className="neo-card bg-[#FEFFAF] p-5 space-y-3"
        >
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="bell" size={18} />
            <span>habit reminder</span>
          </p>
          <div className="space-y-2.5">
            {activeReminders.map((habit) => (
              <div
                key={habit.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white border-2 border-[#3F292B] rounded-[18px] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[1rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                    <Emoji emoji={habit.emoji} size={20} />
                    <span>{habit.name}</span>
                  </p>
                  <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-0.5">
                    scheduled for {formatReminderTime(habit.reminderTime)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onToggleHabitLog(habit.id, zonedNow.dateKey)}
                    className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
                  >
                    ✓ mark done
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissReminder(habit.id)}
                    className="neo-pill bg-white text-[#3F292B] px-3.5 py-1.5 cursor-pointer hover:bg-[#FFBDC5]"
                  >
                    dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Today's Loop */}
        <section
          aria-label="today's loop"
          className="lg:col-span-5 neo-card p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="repeat" size={22} />
              <span>today&apos;s loop</span>
            </h2>
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 tabular-nums">
              {todayDoneCount}/{todaysHabits.length}
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              <SkeletonCard heightClass="h-18" className="bg-[#FFFDD0]/60" />
              <SkeletonCard heightClass="h-18" className="bg-[#FFFDD0]/60" />
            </div>
          ) : todaysHabits.length === 0 ? (
            <EmptyState
              emoji="seedling"
              emojiSize={56}
              title={
                activeHabits.length === 0
                  ? 'no habits yet'
                  : 'no habits scheduled for today'
              }
              description="build small daily loops and track streaks without cluttering your to-do list."
              ctaLabel="+ create habit"
              onCta={openCreateModal}
            />
          ) : (
            <ul className="space-y-3">
              {todaysHabits.map((habit) => {
                const done = doneTodaySet.has(habit.id);
                const streaks = streaksByHabit.get(habit.id) ?? {
                  currentStreak: 0,
                  bestStreak: 0,
                };

                return (
                  <li
                    key={habit.id}
                    className={`rounded-[20px] border-2 border-[#3F292B] p-3.5 flex items-center justify-between gap-2.5 transition-all duration-150 hover:-translate-y-0.5 ${
                      done ? 'bg-[#FEFFAF]/75' : 'bg-[#FFFDD0]/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          if (!done) {
                            triggerTaskConfetti(e.currentTarget);
                            petCtx?.triggerHabitWatered(habit.name);
                          }
                          void onToggleHabitLog(habit.id, zonedNow.dateKey);
                        }}
                        aria-label={
                          done
                            ? `uncheck ${habit.name} for today`
                            : `complete ${habit.name} for today`
                        }
                        className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <span
                          className={`w-8 h-8 rounded-full border-2 border-[#3F292B] flex items-center justify-center transition-colors duration-150 ${
                            done
                              ? 'bg-[#004F49] text-[#FFFDD0] animate-tick-pop'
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
                          className={`inline-flex items-center gap-2 text-[1rem] font-bold text-[#3F292B] break-words ${
                            done ? 'line-through opacity-70' : ''
                          }`}
                        >
                          <Emoji emoji={habit.emoji} size={20} />
                          <span>{habit.name}</span>
                        </span>
                        <span className="flex items-center gap-1.5 font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-0.5">
                          {habit.reminderTime ? (
                            <>
                              <Emoji name="bell" size={14} />
                              <span>reminder {formatReminderTime(habit.reminderTime)}</span>
                            </>
                          ) : (
                            <span>{formatRepeatDays(habit.days)}</span>
                          )}
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Gentle habit sprout: blooms when watered today, rests calmly when waiting (never withers) */}
                      <span
                        title={
                          done
                            ? `${petCtx?.activePet?.name ?? 'pet'} watered this sprout today`
                            : 'resting sprout — ready whenever you are'
                        }
                        aria-label={done ? 'watered habit sprout' : 'resting habit sprout'}
                        className="w-7 h-7 rounded-full border border-[#3F292B]/30 bg-white/80 flex items-center justify-center shrink-0"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M 6 17 L 18 17 L 16.5 21.5 L 7.5 21.5 Z" fill="#D8633A" stroke="#3F292B" strokeWidth="1.6" strokeLinejoin="round" />
                          <line x1="12" y1="17" x2="12" y2={done ? '7' : '11'} stroke="#355E3B" strokeWidth="2" strokeLinecap="round" />
                          <ellipse cx="9" cy={done ? '11' : '13'} rx="3.2" ry="2" transform="rotate(-25 9 12)" fill="#CAD183" stroke="#3F292B" strokeWidth="1.3" />
                          <ellipse cx="15" cy={done ? '11' : '13'} rx="3.2" ry="2" transform="rotate(25 15 12)" fill="#93B85A" stroke="#3F292B" strokeWidth="1.3" />
                          {done && <circle cx="12" cy="5.5" r="2.6" fill="#FFBDC5" stroke="#3F292B" strokeWidth="1.3" />}
                        </svg>
                      </span>
                      <span
                        title={`current streak: ${streaks.currentStreak} · best: ${streaks.bestStreak}`}
                        className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-2.5 py-1 inline-flex items-center gap-1 tabular-nums"
                      >
                        <Emoji name="fire" size={15} />
                        <span>{streaks.currentStreak}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditModal(habit)}
                        aria-label={`edit ${habit.name}`}
                        className="w-8 h-8 rounded-lg hover:bg-white flex items-center justify-center text-[#3F292B] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Manage All Habits Toggle */}
          {habits.length > 0 && (
            <div className="pt-3 border-t-2 border-dashed border-[#3F292B]/25">
              <button
                type="button"
                onClick={() => setShowAllHabits((v) => !v)}
                className="font-mono-label text-[0.875rem] font-medium text-[#670626] underline cursor-pointer min-h-[40px]"
              >
                {showAllHabits
                  ? 'hide all habits'
                  : `manage all habits (${habits.length})`}
              </button>

              {showAllHabits && (
                <ul className="mt-3 space-y-2">
                  {habits.map((h) => {
                    const streaks = streaksByHabit.get(h.id) ?? {
                      currentStreak: 0,
                      bestStreak: 0,
                    };
                    return (
                      <li
                        key={h.id}
                        className={`rounded-[14px] border-2 border-[#3F292B] bg-white px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                          h.archived ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[0.875rem] font-bold text-[#3F292B] truncate inline-flex items-center gap-1.5 max-w-full">
                            <Emoji emoji={h.emoji} size={18} />
                            <span className="truncate">
                              {h.name} {h.archived ? '(archived)' : ''}
                            </span>
                          </p>
                          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 inline-flex items-center gap-1 mt-0.5">
                            <span>{formatRepeatDays(h.days)} · best</span>
                            <Emoji name="fire" size={14} />
                            <span>{streaks.bestStreak}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditModal(h)}
                          className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 cursor-pointer shrink-0"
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

        {/* Right: Report */}
        <div className="lg:col-span-7 space-y-3">
          <HabitReport
            period={period}
            onPeriodChange={setPeriod}
            report={report}
            hasActiveHabits={activeHabits.length > 0}
          />
          {hasMoreLogs && onLoadMoreLogs && (
            <button
              type="button"
              onClick={onLoadMoreLogs}
              className="w-full py-2.5 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] font-mono-label text-[0.8125rem] font-bold text-[#3F292B] cursor-pointer"
            >
              load older habit history
            </button>
          )}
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
