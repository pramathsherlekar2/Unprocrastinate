import React, { useMemo, useState } from 'react';
import { Clock, Plus, Trash2 } from 'lucide-react';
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

  // Modal form state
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
      setError('enter a subject name first 🏫');
      return;
    }
    if (endTime <= startTime) {
      setError('end time must be after start time ⏰');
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
    <div className="space-y-5">
      {/* Header & Free Hours Summary */}
      <div className="neo-card bg-[#FEFFAF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#3F292B]">
              🏫 weekly class timetable
            </h2>
            <span className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1 tabular-nums">
              {weeklyFreeHours}h free / week (8am–10pm)
            </span>
          </div>
          <p className="text-xs font-semibold text-[#3F292B]/80 mt-1">
            enter your recurring lectures & labs to see exact free study hours each day and power
            your Exam planner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenExamPlanner && (
            <button
              type="button"
              onClick={onOpenExamPlanner}
              className="neo-btn bg-[#CDBDFF] text-[#3F292B] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer"
            >
              📚 plan exams →
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewModal(selectedMobileDay)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>add class</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {!loading && slots.length === 0 ? (
        <div className="neo-card p-8 text-center space-y-3">
          <div className="text-4xl">🏫</div>
          <h3 className="text-lg font-extrabold text-[#3F292B]">
            no classes in your timetable yet ✨
          </h3>
          <p className="text-xs font-semibold text-[#3F292B]/75 max-w-md mx-auto">
            add your weekly classes to unlock automatic daily free-hour calculations (between 8:00 am
            and 10:00 pm) and fit revision plans into real gaps.
          </p>
          <button
            type="button"
            onClick={() => openNewModal(1)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-extrabold cursor-pointer"
          >
            + add your first class
          </button>
        </div>
      ) : null}

      {/* Daily Free Hours Bar Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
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
              className="neo-card-sm p-3 text-left hover:bg-[#FEFFAF]/60 transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-label text-xs font-bold uppercase">{short}</span>
                <span className="font-mono-label text-[11px] font-bold text-[#004F49] tabular-nums">
                  {avail.freeHoursLabel} free
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full border border-[#3F292B] bg-[#FFFDD0] overflow-hidden">
                <div
                  className="h-full bg-[#CAD183]"
                  style={{ width: `${pctFree}%` }}
                />
              </div>
              <p className="font-mono-label text-[10px] text-[#3F292B]/70 tabular-nums">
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
              className="neo-card-sm p-3 bg-white space-y-2.5 min-h-[220px] flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b-2 border-[#3F292B]/15 pb-1.5">
                  <span className="font-extrabold text-sm">{short}</span>
                  <button
                    type="button"
                    onClick={() => openNewModal(dayIndex)}
                    aria-label={`add class on ${short}`}
                    className="w-6 h-6 rounded-lg border-2 border-[#3F292B] bg-[#FEFFAF] text-xs font-extrabold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>

                {avail.slots.length === 0 ? (
                  <p className="font-mono-label text-[10px] text-[#3F292B]/55 py-4 text-center">
                    free all day ✨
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
                          className="w-full text-left rounded-xl border-2 border-[#3F292B] p-2 cursor-pointer transition-transform hover:-translate-y-0.5"
                          style={{ backgroundColor: cMeta.bgHex, color: cMeta.textHex }}
                        >
                          <p className="text-xs font-extrabold leading-tight break-words">
                            {slot.subject}
                          </p>
                          <p className="font-mono-label text-[9.5px] opacity-90 mt-1 tabular-nums">
                            {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          </p>
                          {slot.room && (
                            <p className="font-mono-label text-[9.5px] opacity-85 truncate">
                              📍 {slot.room}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-dashed border-[#3F292B]/25">
                <p className="font-mono-label text-[9.5px] font-bold text-[#004F49]">
                  <Clock className="w-3 h-3 inline mr-1" />
                  {avail.freeHoursLabel} free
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
                  className={`min-h-[40px] px-3.5 rounded-full border-2 border-[#3F292B] font-mono-label text-xs font-bold shrink-0 cursor-pointer ${
                    active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                  }`}
                >
                  {short}
                </button>
              );
            })}
          </div>

          <div className="neo-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold capitalize">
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
              <p className="text-xs font-bold text-[#3F292B]/65 py-3 text-center">
                no classes on {mobileDayData.full} ✨
              </p>
            ) : (
              <div className="space-y-2">
                {mobileDayData.avail.slots.map((slot) => {
                  const cMeta = TIMETABLE_COLORS[slot.color] ?? TIMETABLE_COLORS.pine_teal;
                  return (
                    <div
                      key={slot.id}
                      onClick={() => openEditModal(slot)}
                      className="rounded-2xl border-2 border-[#3F292B] p-3 flex items-center justify-between gap-2 cursor-pointer"
                      style={{ backgroundColor: cMeta.bgHex, color: cMeta.textHex }}
                    >
                      <div>
                        <p className="text-sm font-extrabold">{slot.subject}</p>
                        <p className="font-mono-label text-[11px] opacity-90">
                          {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                          {slot.room ? ` · 📍 ${slot.room}` : ''}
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
              <p className="font-mono-label text-[10px] font-bold text-[#3F292B]/75">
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
            className="bg-[#FFFDD0] border-t-[3px] sm:border-[3px] border-[#3F292B] rounded-t-[28px] sm:rounded-[28px] shadow-[6px_6px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-[#3F292B]">
                {editingSlot ? '✏️ edit class' : '🏫 add class'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="tt-subject" className="block font-mono-label text-xs font-bold mb-1">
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
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#3F292B] bg-white text-sm font-bold"
                />
              </div>

              <div>
                <span className="block font-mono-label text-xs font-bold mb-1.5">day of week</span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS_MON_FIRST.map((w) => {
                    const active = day === w.dayIndex;
                    return (
                      <button
                        key={w.dayIndex}
                        type="button"
                        onClick={() => setDay(w.dayIndex)}
                        className={`min-h-[38px] px-3 rounded-full border-2 border-[#3F292B] font-mono-label text-xs font-bold cursor-pointer ${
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
                  <label htmlFor="tt-start" className="block font-mono-label text-xs font-bold mb-1">
                    start time
                  </label>
                  <input
                    id="tt-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#3F292B] bg-white font-mono-label text-xs font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="tt-end" className="block font-mono-label text-xs font-bold mb-1">
                    end time
                  </label>
                  <input
                    id="tt-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-2xl border-2 border-[#3F292B] bg-white font-mono-label text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tt-room" className="block font-mono-label text-xs font-bold mb-1">
                  room / lab (optional)
                </label>
                <input
                  id="tt-room"
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="e.g. LH-204"
                  maxLength={80}
                  className="w-full min-h-[44px] px-3.5 rounded-2xl border-2 border-[#3F292B] bg-white text-sm font-bold"
                />
              </div>

              <div>
                <span className="block font-mono-label text-xs font-bold mb-1.5">tag color</span>
                <div className="flex flex-wrap gap-2">
                  {COLOR_KEYS.map((ck) => {
                    const meta = TIMETABLE_COLORS[ck];
                    const active = color === ck;
                    return (
                      <button
                        key={ck}
                        type="button"
                        onClick={() => setColor(ck)}
                        className={`min-h-[38px] px-3 rounded-full border-2 border-[#3F292B] font-mono-label text-xs font-bold cursor-pointer ${
                          active ? 'ring-2 ring-[#3F292B] shadow-[2px_2px_0_#3F292B]' : 'opacity-80'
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
                <div className="p-2.5 rounded-xl border-2 border-[#3F292B] bg-[#FFBDC5] text-xs font-bold">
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
                    className="neo-btn bg-[#FFBDC5] text-[#3F292B] px-4 py-2.5 text-sm font-bold cursor-pointer"
                  >
                    🗑️ delete
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] py-2.5 text-sm font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'saving...' : editingSlot ? 'save class ✨' : 'add class 🚀'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
