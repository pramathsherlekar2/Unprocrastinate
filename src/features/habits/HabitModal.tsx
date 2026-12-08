import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { Habit } from '../../types';
import { HABIT_EMOJI_SUGGESTIONS, WEEKDAY_OPTIONS } from './habitUtils';
import type { HabitInput } from './useHabits';

interface HabitModalProps {
  isOpen: boolean;
  initialHabit?: Habit | null;
  onClose: () => void;
  onSave: (input: HabitInput) => Promise<void>;
  onToggleArchive?: (habit: Habit) => Promise<void>;
  onDelete?: (habitId: string) => Promise<void>;
}

export const HabitModal: React.FC<HabitModalProps> = ({
  isOpen,
  initialHabit,
  onClose,
  onSave,
  onToggleArchive,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('💧');
  const [reminderTime, setReminderTime] = useState('');
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialHabit) {
      setName(initialHabit.name);
      setEmoji(initialHabit.emoji);
      setReminderTime(initialHabit.reminderTime ?? '');
      setDays(initialHabit.days);
    } else {
      setName('');
      setEmoji('💧');
      setReminderTime('');
      setDays([0, 1, 2, 3, 4, 5, 6]);
    }
    setError(null);
  }, [isOpen, initialHabit]);

  if (!isOpen) return null;

  const toggleDay = (day: number) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('give your habit a name first');
      return;
    }
    if (days.length === 0) {
      setError('pick at least one day of the week');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        emoji: emoji.trim() || '✨',
        reminderTime: reminderTime || null,
        days,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save habit');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!initialHabit || !onToggleArchive) return;
    setSaving(true);
    try {
      await onToggleArchive(initialHabit);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialHabit || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(initialHabit.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={initialHabit ? 'edit habit' : 'new habit'}
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[4px_4px_0_#3F292B] w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name={initialHabit ? 'pencil' : 'fire'} size={24} />
            <span>{initialHabit ? 'edit habit' : 'new habit'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close habit modal"
            className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Emoji + Name */}
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-3">
              <label
                htmlFor="habit-emoji"
                className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
              >
                emoji
              </label>
              <div className="relative">
                <input
                  id="habit-emoji"
                  type="text"
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  maxLength={8}
                  className="neo-input w-full min-h-[48px] text-center text-2xl bg-white"
                />
              </div>
            </div>
            <div className="col-span-9">
              <label
                htmlFor="habit-name"
                className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
              >
                habit name
              </label>
              <input
                id="habit-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. drink 3L water"
                maxLength={100}
                autoFocus
                className="neo-input w-full min-h-[48px] px-4 bg-white text-[1rem] font-bold text-[#3F292B] placeholder:text-[#3F292B]/65"
              />
            </div>
          </div>

          {/* Emoji Suggestions */}
          <div className="flex flex-wrap gap-2">
            {HABIT_EMOJI_SUGGESTIONS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                aria-label={`choose emoji ${em}`}
                className={`w-10 h-10 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer transition-transform ${
                  emoji === em
                    ? 'bg-[#CDBDFF] shadow-[3px_3px_0_#3F292B] -translate-y-0.5'
                    : 'bg-white hover:bg-[#FEFFAF]'
                }`}
              >
                <Emoji emoji={em} size={22} />
              </button>
            ))}
          </div>

          {/* Repeat Days */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
                repeat days
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}
                  className="font-mono-label text-[0.8125rem] font-medium px-2.5 py-0.5 rounded-full border border-[#3F292B] bg-white hover:bg-[#FEFFAF] cursor-pointer"
                >
                  every day
                </button>
                <button
                  type="button"
                  onClick={() => setDays([1, 2, 3, 4, 5])}
                  className="font-mono-label text-[0.8125rem] font-medium px-2.5 py-0.5 rounded-full border border-[#3F292B] bg-white hover:bg-[#FEFFAF] cursor-pointer"
                >
                  weekdays
                </button>
                <button
                  type="button"
                  onClick={() => setDays([0, 6])}
                  className="font-mono-label text-[0.8125rem] font-medium px-2.5 py-0.5 rounded-full border border-[#3F292B] bg-white hover:bg-[#FEFFAF] cursor-pointer"
                >
                  weekends
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_OPTIONS.map((w) => {
                const selected = days.includes(w.day);
                return (
                  <button
                    key={w.day}
                    type="button"
                    onClick={() => toggleDay(w.day)}
                    aria-pressed={selected}
                    title={w.short}
                    className={`min-h-[44px] rounded-[14px] border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#004F49] text-[#FFFDD0] shadow-[3px_3px_0_#3F292B]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    {w.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Reminder Time */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="habit-reminder"
                className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]"
              >
                reminder time (optional)
              </label>
              {reminderTime && (
                <button
                  type="button"
                  onClick={() => setReminderTime('')}
                  className="font-mono-label text-[0.8125rem] font-medium text-[#670626] underline cursor-pointer"
                >
                  clear
                </button>
              )}
            </div>
            <input
              id="habit-reminder"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="neo-input w-full min-h-[44px] px-3.5 bg-white font-mono-label text-[0.875rem] text-[#3F292B]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[0.875rem] font-bold text-[#3F292B]">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {initialHabit && onToggleArchive && (
              <button
                type="button"
                disabled={saving}
                onClick={handleArchive}
                className="neo-btn bg-white text-[#3F292B] px-3.5 py-2.5 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60"
              >
                {initialHabit.archived ? 'unarchive' : 'archive'}
              </button>
            )}
            {initialHabit && onDelete && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="neo-btn bg-[#FFBDC5] text-[#3F292B] px-3.5 py-2.5 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                <Emoji name="trash" size={18} />
                <span>delete</span>
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] px-5 py-2.5 font-bold text-[1rem] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Emoji name={initialHabit ? 'sparkles' : 'fire'} size={18} />
              <span>{saving ? 'saving...' : initialHabit ? 'save habit' : 'create habit'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
