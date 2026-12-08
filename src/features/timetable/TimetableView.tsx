import React, { useMemo, useState } from 'react';
import { Clock, Plus, Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import {
  TIMETABLE_COLORS,
  type TimetableColor,
  type TimetableSlot,
} from '../../types';
import {
  computeDayAvailability,
  formatTime12h,
  WEEKDAYS_MON_FIRST,
} from './timetableUtils';
import type { TimetableSlotInput } from './useTimetable';

interface TimetableViewProps {
  slots: TimetableSlot[];
  loading: boolean;
  onAddSlot: (input: TimetableSlotInput) => Promise<void>;
  onUpdateSlot: (slotId: string, input: TimetableSlotInput) => Promise<void>;
  onDeleteSlot: (slotId: string) => Promise<void>;
  onOpenExamPlanner?: () => void;
}

const COLOR_KEYS: TimetableColor[] = [
  'claret',
  'pine_teal',
  'vista_blue',
  'tyrian',
  'citron',
];

export const TimetableView: React.FC<TimetableViewProps> = ({
  slots,
  loading,
  onAddSlot,
  onUpdateSlot,
  onDeleteSlot,
  onOpenExamPlanner,
}) => {
  const [selectedMobileDay, setSelectedMobileDay] = useState<number>(() => {
    const today = new Date().getDay();
    return today;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);

  const [day, setDay] = useState<number>(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [color, setColor] = useState<TimetableColor>('pine_teal');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availByDay = useMemo(() => {
    return WEEKDAYS_MON_FIRST.map((w) => ({
      ...w,
      avail: computeDayAvailability(slots, w.dayIndex),
    }));
  }, [slots]);

  const weeklyFreeHours = useMemo(() => {
    const totalMins = availByDay.reduce((sum, d) => sum + d.avail.freeMinutes, 0);
    return (totalMins / 60).toFixed(1);
  }, [availByDay]);

  const openNewModal = (defaultDay = 1) => {
    setEditingSlot(null);
    setDay(defaultDay);
    setStartTime('09:00');
    setEndTime('10:00');
    setSubject('');
    setRoom('');
    setColor('pine_teal');
    setError(null);
    setModalOpen(true);
  };

  const openEditModal = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setDay(slot.day);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setSubject(slot.subject);
    setRoom(slot.room ?? '');
    setColor(slot.color);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setError('enter a subject name first');
      return;
    }
    if (endTime <= startTime) {
      setError('end time must be after start time');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: TimetableSlotInput = {
        day,
        startTime,
        endTime,
        subject: subject.trim(),
        room: room.trim() || null,
        color,
      };
      if (editingSlot) {
        await onUpdateSlot(editingSlot.id, payload);
      } else {
        await onAddSlot(payload);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save class slot');
    } finally {
      setSaving(false);
    }
  };

  const mobileDayData =
    availByDay.find((d) => d.dayIndex === selectedMobileDay) ?? availByDay[0];

  return (
    <div className="space-y-6">
      {/* Header & Free Hours Summary */}
      <div className="neo-card bg-[#FEFFAF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="school" size={24} />
              <span>weekly class timetable</span>
            </h2>
            <span className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1 tabular-nums">
              {weeklyFreeHours}h free / week (8am–10pm)
            </span>
          </div>
          <p className="text-[0.875rem] font-medium text-[#3F292B]/80 mt-1.5">
            enter your recurring lectures &amp; labs to see exact free study hours each day and power
            your Exam planner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenExamPlanner && (
            <button
              type="button"
              onClick={onOpenExamPlanner}
              className="neo-btn bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Emoji name="books" size={18} />
              <span>plan exams →</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewModal(selectedMobileDay)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] sm:text-[1rem] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>add class</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {!loading && slots.length === 0 ? (
        <EmptyState
          emoji="school"
          emojiSize={64}
          title="no classes in your timetable yet"
          description="add your weekly classes to unlock automatic daily free-hour calculations (between 8:00 am and 10:00 pm) and fit revision plans into real gaps."
          ctaLabel="+ add your first class"
          onCta={() => openNewModal(1)}
          className="bg-white neo-card"
        />
      ) : null}

      {/* Daily Free Hours Bar Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {availByDay.map(({ dayIndex, short, avail }) => {
          const pctFree = Math.round((avail.freeMinutes / (14 * 60)) * 100);
          return (
            <button
              key={dayIndex}
              type="button"
              onClick={() => {
                setSelectedMobileDay(dayIndex);
                openNewModal(dayIndex);
              }}
              className="neo-card-sm p-3.5 text-left hover:bg-[#FEFFAF]/60 neo-card-interactive cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-label text-[0.875rem] font-medium uppercase">
                  {short}
                </span>
                <span className="font-mono-label text-[0.8125rem] font-medium text-[#004F49] tabular-nums">
                  {avail.freeHoursLabel}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full border border-[#3F292B] bg-[#FFFDD0] overflow-hidden">
                <div
                  className="h-full bg-[#CAD183]"
                  style={{ width: `${pctFree}%` }}
                />
              </div>
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 tabular-nums">
                {avail.slots.length} class{avail.slots.length === 1 ? '' : 'es'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Desktop Weekly Columns */}
      {slots.length > 0 && (
        <div className="hidden md:grid md:grid-cols-7 gap-3 items-start">
          {availByDay.map(({ dayIndex, short, avail }) => (
            <div
              key={dayIndex}
              className="neo-card-sm p-3.5 bg-white space-y-2.5 min-h-[220px] flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between border-b-2 border-[#3F292B]/15 pb-2">
                  <span className="font-bold text-[0.9375rem]">{short}</span>
                  <button
                    type="button"
                    onClick={() => openNewModal(dayIndex)}
                    aria-label={`add class on ${short}`}
                    className="w-7 h-7 rounded-[10px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[0.875rem] font-bold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {avail.slots.length === 0 ? (
                  <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 py-4 text-center">
                    free all day
                  </p>
                ) : (
                  <div className="space-y-2">
                    {avail.slots.map((slot) => {
                      const cMeta = TIMETABLE_COLORS[slot.color] ?? TIMETABLE_COLORS.pine_teal;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => openEditModal(slot)}
                          className="w-full text-left rounded-[14px] border-2 border-[#3F292B] p-2.5 cursor-pointer transition-transform hover:-translate-y-0.5"
                          style={{ backgroundColor: cMeta.bgHex, color: cMeta.textHex }}
                        >
                          <p className="text-[0.875rem] font-bold leading-tight break-words">
                            {slot.subject}
                          </p>
                          <p className="font-mono-label text-[0.8125rem] opacity-90 mt-1 tabular-nums">
                            {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          </p>
                          {slot.room && (
                            <p className="font-mono-label text-[0.8125rem] opacity-85 truncate inline-flex items-center gap-1 mt-0.5 max-w-full">
                              <Emoji name="pin" size={14} />
                              <span className="truncate">{slot.room}</span>
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-[#3F292B]/25">
                <p className="font-mono-label text-[0.8125rem] font-medium text-[#004F49] inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{avail.freeHoursLabel} free</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mobile Day Selector + Stacked Slots */}
      {slots.length > 0 && (
        <div className="md:hidden space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {availByDay.map(({ dayIndex, short }) => {
              const active = selectedMobileDay === dayIndex;
              return (
                <button
                  key={dayIndex}
                  type="button"
                  onClick={() => setSelectedMobileDay(dayIndex)}
                  className={`min-h-[40px] px-3.5 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium shrink-0 cursor-pointer ${
                    active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                  }`}
                >
                  {short}
                </button>
              );
            })}
          </div>

          <div className="neo-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[1.125rem] font-bold capitalize">
                {mobileDayData.full} · {mobileDayData.avail.freeHoursLabel} free
              </h3>
              <button
                type="button"
                onClick={() => openNewModal(mobileDayData.dayIndex)}
                className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 cursor-pointer"
              >
                + add
              </button>
            </div>

            {mobileDayData.avail.slots.length === 0 ? (
              <p className="text-[0.875rem] font-bold text-[#3F292B]/80 py-3 text-center">
                no classes on {mobileDayData.full}
              </p>
            ) : (
              <div className="space-y-2.5">
                {mobileDayData.avail.slots.map((slot) => {
                  const cMeta = TIMETABLE_COLORS[slot.color] ?? TIMETABLE_COLORS.pine_teal;
                  return (
                    <div
                      key={slot.id}
                      onClick={() => openEditModal(slot)}
                      className="rounded-[16px] border-2 border-[#3F292B] p-3.5 flex items-center justify-between gap-2 cursor-pointer"
                      style={{ backgroundColor: cMeta.bgHex, color: cMeta.textHex }}
                    >
                      <div>
                        <p className="text-[1rem] font-bold">{slot.subject}</p>
                        <p className="font-mono-label text-[0.8125rem] opacity-90 inline-flex items-center gap-1 flex-wrap mt-0.5">
                          <span>
                            {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          </span>
                          {slot.room && (
                            <span className="inline-flex items-center gap-1">
                              <span>·</span>
                              <Emoji name="pin" size={14} />
                              <span>{slot.room}</span>
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteSlot(slot.id);
                        }}
                        aria-label={`delete ${slot.subject}`}
                        className="w-8 h-8 rounded-lg bg-white/90 text-[#670626] flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-dashed border-[#3F292B]/25">
              <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/75">
                free windows: {mobileDayData.avail.freeWindows.join(', ') || 'none'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Class Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={editingSlot ? 'edit class slot' : 'add class slot'}
        >
          <div
            className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[4px_4px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                <Emoji name={editingSlot ? 'pencil' : 'school'} size={22} />
                <span>{editingSlot ? 'edit class' : 'add class'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="close timetable modal"
                className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="tt-subject" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                  subject / lecture
                </label>
                <input
                  id="tt-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Operating Systems (CS301)"
                  maxLength={120}
                  autoFocus
                  className="neo-input w-full min-h-[44px] px-3.5 bg-white text-[1rem] font-bold"
                />
              </div>

              <div>
                <span className="block font-mono-label text-[0.875rem] font-medium mb-1.5">day of week</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS_MON_FIRST.map((w) => {
                    const active = day === w.dayIndex;
                    return (
                      <button
                        key={w.dayIndex}
                        type="button"
                        onClick={() => setDay(w.dayIndex)}
                        className={`min-h-[38px] px-3 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer ${
                          active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                        }`}
                      >
                        {w.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="tt-start" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                    start time
                  </label>
                  <input
                    id="tt-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="neo-input w-full min-h-[44px] px-3 bg-white font-mono-label text-[0.875rem] font-medium"
                  />
                </div>
                <div>
                  <label htmlFor="tt-end" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                    end time
                  </label>
                  <input
                    id="tt-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="neo-input w-full min-h-[44px] px-3 bg-white font-mono-label text-[0.875rem] font-medium"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tt-room" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                  room / lab (optional)
                </label>
                <input
                  id="tt-room"
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. LH-204"
                  maxLength={80}
                  className="neo-input w-full min-h-[44px] px-3.5 bg-white text-[1rem] font-bold"
                />
              </div>

              <div>
                <span className="block font-mono-label text-[0.875rem] font-medium mb-1.5">tag color</span>
                <div className="flex flex-wrap gap-2">
                  {COLOR_KEYS.map((ck) => {
                    const meta = TIMETABLE_COLORS[ck];
                    const active = color === ck;
                    return (
                      <button
                        key={ck}
                        type="button"
                        onClick={() => setColor(ck)}
                        className={`min-h-[38px] px-3 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer ${
                          active ? 'ring-2 ring-[#3F292B] shadow-[3px_3px_0_#3F292B]' : 'opacity-80'
                        }`}
                        style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                      >
                        {meta.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[0.875rem] font-bold">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                {editingSlot && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={async () => {
                      setSaving(true);
                      try {
                        await onDeleteSlot(editingSlot.id);
                        setModalOpen(false);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="neo-btn bg-[#FFBDC5] text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Emoji name="trash" size={18} />
                    <span>delete</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] py-2.5 text-[1rem] font-bold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <Emoji name={editingSlot ? 'sparkles' : 'rocket'} size={18} />
                  <span>{saving ? 'saving...' : editingSlot ? 'save class' : 'add class'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
