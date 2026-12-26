import React, { useEffect, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Emoji } from '../../components/Emoji';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import {
  DEFAULT_EVENT_REMINDERS_MIN,
  EVENT_TYPES,
  type CalendarEvent,
  type CalendarEventType,
  type EventSource,
} from '../../types';
import type { TaskInput } from '../todos/useTasks';
import { buildPrepTaskSuggestions, toLocalDateKey } from './eventUtils';
import type { CalendarEventInput } from './useEvents';

export interface EventPrefill {
  title: string;
  type: CalendarEventType;
  customTypeLabel?: string;
  date: string;
  startTime: string;
  endTime: string;
  regDeadlineDate: string;
  regDeadlineTime: string;
  venueOrLink: string;
  notes: string;
  source?: EventSource;
}

interface EventModalProps {
  isOpen: boolean;
  initialEvent?: CalendarEvent | null;
  prefill?: EventPrefill | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (input: CalendarEventInput) => Promise<string | null>;
  onCreatePrepTasks?: (tasks: TaskInput[]) => Promise<void>;
  onDelete?: (event: CalendarEvent) => Promise<void>;
  onOpenPosterScan?: () => void;
}

function combineDateTime(dateStr: string, timeStr: string, fallbackHour = 10): Timestamp {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || `${String(fallbackHour).padStart(2, '0')}:00`)
    .split(':')
    .map(Number);
  const dt = new Date(
    y || new Date().getFullYear(),
    (m || 1) - 1,
    d || 1,
    Number.isNaN(hh) ? fallbackHour : hh,
    Number.isNaN(mm) ? 0 : mm,
    0,
    0
  );
  return Timestamp.fromDate(dt);
}

function toTimeInput(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const REMINDER_PRESETS: { min: number; label: string }[] = [
  { min: 0, label: 'at start' },
  { min: 5, label: '5 min before' },
  { min: 15, label: '15 min before' },
  { min: 30, label: '30 min before' },
  { min: 60, label: '1 hour before' },
  { min: 120, label: '2 hours before' },
  { min: 1440, label: '1 day before' },
  { min: 2880, label: '2 days before' },
  { min: 10080, label: '1 week before' },
];

function offsetLabel(min: number): string {
  if (min === 0) return 'at start';
  if (min % 1440 === 0) return `${min / 1440} day${min === 1440 ? '' : 's'} before`;
  if (min % 60 === 0) return `${min / 60} hour${min === 60 ? '' : 's'} before`;
  return `${min} min before`;
}

export const EventModal: React.FC<EventModalProps> = ({
  isOpen,
  initialEvent,
  prefill,
  defaultDate,
  onClose,
  onSave,
  onCreatePrepTasks,
  onDelete,
  onOpenPosterScan,
}) => {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CalendarEventType>('exam');
  const [customTypeLabel, setCustomTypeLabel] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [regDeadlineDate, setRegDeadlineDate] = useState('');
  const [regDeadlineTime, setRegDeadlineTime] = useState('');
  const [venueOrLink, setVenueOrLink] = useState('');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState<EventSource>('manual');
  const [createPrepTasks, setCreatePrepTasks] = useState(true);
  const [reminders, setReminders] = useState<number[]>(DEFAULT_EVENT_REMINDERS_MIN);
  const [customAmount, setCustomAmount] = useState('');
  const [customUnit, setCustomUnit] = useState<'min' | 'hour' | 'day'>('hour');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialEvent) {
      const s = initialEvent.startAt.toDate();
      const e = initialEvent.endAt.toDate();
      setTitle(initialEvent.title);
      setType(initialEvent.type);
      setCustomTypeLabel(initialEvent.customTypeLabel ?? '');
      setDate(toLocalDateKey(s));
      setStartTime(toTimeInput(s));
      setEndTime(toTimeInput(e));
      if (initialEvent.regDeadline) {
        const rd = initialEvent.regDeadline.toDate();
        setRegDeadlineDate(toLocalDateKey(rd));
        setRegDeadlineTime(toTimeInput(rd));
      } else {
        setRegDeadlineDate('');
        setRegDeadlineTime('');
      }
      setVenueOrLink(initialEvent.venueOrLink ?? '');
      setNotes(initialEvent.notes ?? '');
      setSource(initialEvent.source);
      setCreatePrepTasks(false);
      setReminders(Array.isArray(initialEvent.reminderOffsetsMin) ? initialEvent.reminderOffsetsMin : DEFAULT_EVENT_REMINDERS_MIN);
    } else if (prefill) {
      setTitle(prefill.title);
      setType(prefill.type);
      setCustomTypeLabel(prefill.customTypeLabel ?? '');
      setDate(prefill.date || defaultDate || toLocalDateKey(new Date()));
      setStartTime(prefill.startTime || '10:00');
      setEndTime(prefill.endTime || '12:00');
      setRegDeadlineDate(prefill.regDeadlineDate || '');
      setRegDeadlineTime(prefill.regDeadlineTime || '');
      setVenueOrLink(prefill.venueOrLink || '');
      setNotes(prefill.notes || '');
      setSource(prefill.source ?? 'poster_scan');
      setReminders(DEFAULT_EVENT_REMINDERS_MIN);
      setCreatePrepTasks(prefill.type === 'exam' || prefill.type === 'hackathon');
    } else {
      setTitle('');
      setType('exam');
      setCustomTypeLabel('');
      setDate(defaultDate || toLocalDateKey(new Date()));
      setStartTime('10:00');
      setEndTime('12:00');
      setRegDeadlineDate('');
      setRegDeadlineTime('');
      setVenueOrLink('');
      setNotes('');
      setSource('manual');
      setCreatePrepTasks(true);
      setReminders(DEFAULT_EVENT_REMINDERS_MIN);
    }
    setCustomAmount('');
    setError(null);
  }, [isOpen, initialEvent, prefill, defaultDate]);

  if (!isOpen) return null;

  const isPrepEligible = !initialEvent && (type === 'exam' || type === 'hackathon');
  const prepPreview = isPrepEligible ? buildPrepTaskSuggestions(title || 'event', type) : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('give your event a title first');
      return;
    }
    if (!date) {
      setError('pick an event date');
      return;
    }

    const startAt = combineDateTime(date, startTime || '10:00', 10);
    let endAt = combineDateTime(date, endTime || startTime || '12:00', 12);
    if (endAt.toMillis() <= startAt.toMillis()) {
      endAt = Timestamp.fromMillis(startAt.toMillis() + 60 * 60 * 1000);
    }

    const regDeadline = regDeadlineDate
      ? combineDateTime(regDeadlineDate, regDeadlineTime || '23:59', 23)
      : null;

    setSaving(true);
    setError(null);
    try {
      const eventId = await onSave({
        title: title.trim(),
        type,
        customTypeLabel: type === 'custom' ? customTypeLabel.trim() || null : null,
        startAt,
        endAt,
        regDeadline,
        venueOrLink: venueOrLink.trim() || null,
        notes: notes.trim() || null,
        source,
        reminderOffsetsMin: reminders,
      });

      if (isPrepEligible && createPrepTasks && onCreatePrepTasks) {
        const eventMs = startAt.toMillis();
        const suggestions = buildPrepTaskSuggestions(title.trim(), type);
        const taskInputs: TaskInput[] = suggestions.map((s) => {
          const targetDate = new Date(
            Math.max(Date.now() + 60 * 60 * 1000, eventMs - s.daysBeforeEvent * 86400000)
          );
          targetDate.setHours(19, 0, 0, 0);
          return {
            title: s.title,
            quadrant: s.quadrant,
            font: 'Bricolage Grotesque',
            color: type === 'exam' ? '#670626' : '#66023C',
            dueAt: Timestamp.fromDate(targetDate),
            source: 'calendar',
            externalId: eventId,
          };
        });
        await onCreatePrepTasks(taskInputs);
      }

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save event');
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
      aria-label={initialEvent ? 'edit event' : 'add event'}
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[6px_6px_0_#3F292B] w-full max-w-lg max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji
                name={initialEvent ? 'pencil' : prefill ? 'camera' : 'calendar'}
                size={22}
              />
              <span>
                {initialEvent ? 'edit event' : prefill ? 'confirm scanned event' : 'add event'}
              </span>
            </h2>
            {prefill && (
              <p className="font-mono-label text-[0.8125rem] font-medium text-[#004F49] inline-flex items-center gap-1.5 mt-0.5">
                <span>extracted by Gemini — review & tweak before saving</span>
                <Emoji name="sparkles" size={14} />
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!initialEvent && onOpenPosterScan && (
              <button
                type="button"
                onClick={onOpenPosterScan}
                className="neo-pill bg-white text-[#3F292B] px-3 py-2 cursor-pointer hover:bg-[#FEFFAF] inline-flex items-center gap-1.5"
              >
                <Emoji name="camera" size={16} />
                <span>scan poster</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="close event modal"
              className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Title */}
          <div>
            <label htmlFor="event-title" className="block font-mono-label text-[0.875rem] font-medium mb-1.5">
              event title
            </label>
            <div className="flex items-center gap-2">
              <input
                id="event-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. DBMS mid-sem exam or Smart India Hackathon"
                maxLength={200}
                autoFocus
                className="neo-input flex-1 min-h-[46px] px-4 text-[0.9375rem] font-bold text-[#3F292B]"
              />
              <VoiceMicButton
                compact
                ariaLabel="speak event title"
                onTranscript={(spoken) =>
                  setTitle((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
          </div>

          {/* Type Chips */}
          <div>
            <span className="block font-mono-label text-[0.875rem] font-medium mb-1.5">event type</span>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(EVENT_TYPES) as CalendarEventType[]).map((tKey) => {
                const meta = EVENT_TYPES[tKey];
                const active = type === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => {
                      setType(tKey);
                      if (!initialEvent && (tKey === 'exam' || tKey === 'hackathon')) {
                        setCreatePrepTasks(true);
                      }
                    }}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-transform ${
                      active ? 'shadow-[3px_3px_0_#3F292B] -translate-y-0.5' : 'bg-white opacity-85 hover:opacity-100'
                    }`}
                    style={
                      active
                        ? { backgroundColor: meta.bgHex, color: meta.textHex }
                        : { backgroundColor: '#ffffff', color: '#3F292B' }
                    }
                  >
                    <Emoji emoji={meta.emoji} size={16} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
            {type === 'custom' && (
              <input
                type="text"
                value={customTypeLabel}
                onChange={(e) => setCustomTypeLabel(e.target.value)}
                placeholder="custom tag name (e.g. club audition)"
                maxLength={40}
                className="neo-input mt-2 w-full min-h-[44px] px-3.5 text-[0.875rem] font-bold text-[#3F292B]"
              />
            )}
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="event-date" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                date
              </label>
              <input
                id="event-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="neo-input w-full min-h-[44px] px-3 font-mono-label text-[0.875rem] font-medium"
              />
            </div>
            <div>
              <label htmlFor="event-start" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                start time
              </label>
              <input
                id="event-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="neo-input w-full min-h-[44px] px-3 font-mono-label text-[0.875rem] font-medium"
              />
            </div>
            <div>
              <label htmlFor="event-end" className="block font-mono-label text-[0.875rem] font-medium mb-1">
                end time
              </label>
              <input
                id="event-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="neo-input w-full min-h-[44px] px-3 font-mono-label text-[0.875rem] font-medium"
              />
            </div>
          </div>

          {/* Separate Registration Deadline (optional) */}
          <div className="bg-white border-2 border-[#3F292B] rounded-[18px] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-label text-[0.875rem] font-medium text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="hourglass" size={16} />
                <span>registration deadline (optional)</span>
              </span>
              {regDeadlineDate && (
                <button
                  type="button"
                  onClick={() => {
                    setRegDeadlineDate('');
                    setRegDeadlineTime('');
                  }}
                  className="font-mono-label text-[0.8125rem] font-medium text-[#670626] underline cursor-pointer"
                >
                  clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="date"
                aria-label="registration deadline date"
                value={regDeadlineDate}
                onChange={(e) => setRegDeadlineDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0]/60 font-mono-label text-[0.875rem] font-medium"
              />
              <input
                type="time"
                aria-label="registration deadline time"
                value={regDeadlineTime}
                disabled={!regDeadlineDate}
                onChange={(e) => setRegDeadlineTime(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0]/60 font-mono-label text-[0.875rem] font-medium disabled:opacity-50"
              />
            </div>
          </div>

          {/* Reminders */}
          <div>
            <p className="block font-mono-label text-[0.875rem] font-medium mb-1.5">remind me</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="event reminders">
              {REMINDER_PRESETS.map((p) => {
                const on = reminders.includes(p.min);
                return (
                  <button
                    key={p.min}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setReminders((cur) => (cur.includes(p.min) ? cur.filter((m) => m !== p.min) : [...cur, p.min].slice(-8)))
                    }
                    className={`neo-pill px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer ${
                      on ? 'bg-[#670626] text-[#FFFDD0]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    {on ? '✓ ' : ''}
                    {p.label}
                  </button>
                );
              })}
              {reminders
                .filter((m) => !REMINDER_PRESETS.some((p) => p.min === m))
                .map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-label={`remove reminder ${offsetLabel(m)}`}
                    onClick={() => setReminders((cur) => cur.filter((x) => x !== m))}
                    className="neo-pill px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer bg-[#670626] text-[#FFFDD0]"
                  >
                    ✓ {offsetLabel(m)} ✕
                  </button>
                ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-[0.8125rem] font-semibold text-[#3F292B]/80">custom:</span>
              <input
                type="number"
                min={1}
                max={customUnit === 'day' ? 30 : customUnit === 'hour' ? 720 : 1440}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder="3"
                aria-label="custom reminder amount"
                className="neo-input w-20 min-h-[40px] px-2.5 text-[0.875rem] font-bold"
              />
              <select
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value as 'min' | 'hour' | 'day')}
                aria-label="custom reminder unit"
                className="neo-input min-h-[40px] px-2 text-[0.875rem] font-bold bg-white"
              >
                <option value="min">minutes before</option>
                <option value="hour">hours before</option>
                <option value="day">days before</option>
              </select>
              <button
                type="button"
                disabled={!(Number(customAmount) > 0) || reminders.length >= 8}
                onClick={() => {
                  const n = Math.round(Number(customAmount));
                  const mins = customUnit === 'day' ? n * 1440 : customUnit === 'hour' ? n * 60 : n;
                  if (mins > 0 && mins <= 43200) setReminders((cur) => (cur.includes(mins) ? cur : [...cur, mins]));
                  setCustomAmount('');
                }}
                className="neo-btn bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-40"
              >
                + add
              </button>
              {reminders.length === 0 && (
                <span className="text-[0.8125rem] font-bold text-[#670626]">no reminders for this event</span>
              )}
            </div>
          </div>

          {/* Venue or Link */}
          <div>
            <label htmlFor="event-venue" className="block font-mono-label text-[0.875rem] font-medium mb-1">
              venue or registration link (optional)
            </label>
            <input
              id="event-venue"
              type="text"
              value={venueOrLink}
              onChange={(e) => setVenueOrLink(e.target.value)}
              placeholder="e.g. Main Auditorium or https://devfolio.co/..."
              maxLength={300}
              className="neo-input w-full min-h-[44px] px-3.5 text-[0.875rem] font-bold"
            />
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="event-notes" className="block font-mono-label text-[0.875rem] font-medium mb-1">
              notes (optional)
            </label>
            <div className="flex items-start gap-2">
              <textarea
                id="event-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="syllabus chapters, team details, dress code..."
                maxLength={1000}
                className="neo-input flex-1 p-3.5 text-[0.875rem] font-semibold"
              />
              <VoiceMicButton
                compact
                ariaLabel="speak event notes"
                onTranscript={(spoken) =>
                  setNotes((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
          </div>

          {/* Auto-create prep tasks offer for exams & hackathons */}
          {isPrepEligible && onCreatePrepTasks && (
            <div className="bg-[#CDBDFF] border-2 border-[#3F292B] rounded-[18px] p-4 space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createPrepTasks}
                  onChange={(e) => setCreatePrepTasks(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-[#670626] rounded cursor-pointer"
                />
                <span className="text-[0.875rem] font-extrabold text-[#3F292B] inline-flex items-center gap-1.5 flex-wrap">
                  <Emoji name="check" size={16} />
                  <span>auto-create {prepPreview.length} prep tasks in my to-do list</span>
                </span>
              </label>
              {createPrepTasks && (
                <ul className="pl-7 space-y-1">
                  {prepPreview.map((p, idx) => (
                    <li key={idx} className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/85">
                      • {p.title}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[0.875rem] font-bold">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {initialEvent && onDelete && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  try {
                    await onDelete(initialEvent);
                    onClose();
                  } finally {
                    setSaving(false);
                  }
                }}
                className="neo-btn bg-white text-[#670626] px-4 py-2.5 text-[0.875rem] font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                <Emoji name="trash" size={16} />
                <span>delete</span>
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.9375rem] font-extrabold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <span>{saving ? 'saving...' : initialEvent ? 'save event' : 'add to calendar'}</span>
              {!saving && <Emoji name={initialEvent ? 'sparkles' : 'rocket'} size={18} />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
