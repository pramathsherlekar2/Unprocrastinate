import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { fromDateTimeInputs, toDateTimeInputValue } from '../../lib/date';
import { ensureAllOptionalTaskFonts } from '../../lib/fontLoader';
import {
  QUADRANTS,
  TASK_COLORS,
  TASK_FONTS,
  type Quadrant,
  type TaskColor,
  type TaskFont,
  type Place,
  type TaskGroupRole,
  type TaskItem,
  type TaskSubtask,
} from '../../types';
import type { TaskInput } from './useTasks';

interface TaskModalProps {
  isOpen: boolean;
  initialTask?: TaskItem | null;
  defaultQuadrant?: Quadrant;
  onClose: () => void;
  onSave: (input: TaskInput) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
  onSnooze?: (task: TaskItem) => void;
  places?: Place[];
  defaultPlaceId?: string | null;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  initialTask,
  defaultQuadrant = 'q1',
  onClose,
  onSave,
  onDelete,
  onSnooze,
  places = [],
  defaultPlaceId = null,
}) => {
  const [title, setTitle] = useState('');
  const [quadrant, setQuadrant] = useState<Quadrant>(defaultQuadrant);
  const [font, setFont] = useState<TaskFont>('Bricolage Grotesque');
  const [color, setColor] = useState<TaskColor>('#3F292B');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [futureNote, setFutureNote] = useState('');
  const [subtasks, setSubtasks] = useState<TaskSubtask[]>([]);
  const [groupRoles, setGroupRoles] = useState<TaskGroupRole[]>([]);
  const [showRoles, setShowRoles] = useState(false);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    ensureAllOptionalTaskFonts();
    if (initialTask) {
      setTitle(initialTask.title);
      setQuadrant(initialTask.quadrant);
      setFont(initialTask.font);
      setColor(initialTask.color);
      const { date, time } = toDateTimeInputValue(initialTask.dueAt);
      setDueDate(date);
      setDueTime(time);
      setFutureNote(initialTask.futureNote ?? '');
      setSubtasks(initialTask.subtasks ?? []);
      setGroupRoles(initialTask.groupRoles ?? []);
      setShowRoles((initialTask.groupRoles?.length ?? 0) > 0);
      setPlaceId(initialTask.placeId ?? null);
    } else {
      setTitle('');
      setQuadrant(defaultQuadrant);
      setFont('Bricolage Grotesque');
      setColor('#3F292B');
      setDueDate('');
      setDueTime('');
      setFutureNote('');
      setSubtasks([]);
      setGroupRoles([]);
      setShowRoles(false);
      setPlaceId(defaultPlaceId);
    }
    setError(null);
  }, [isOpen, initialTask, defaultQuadrant, defaultPlaceId]);

  if (!isOpen) return null;

  const selectedFontCss =
    TASK_FONTS.find((f) => f.id === font)?.cssFamily || "'Plus Jakarta Sans', sans-serif";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('give your task a title first');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: title.trim(),
        quadrant,
        font,
        color,
        dueAt: fromDateTimeInputs(dueDate, dueTime),
        futureNote: futureNote.trim() || null,
        subtasks,
        groupRoles: groupRoles.filter((r) => r.role.trim()),
        placeId: places.some((p) => p.id === placeId) ? placeId : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save task');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialTask || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(initialTask.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not delete task');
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
      aria-label={initialTask ? 'edit task' : 'add a new task'}
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[4px_4px_0_#3F292B] w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name={initialTask ? 'pencil' : 'sparkles'} size={22} />
            <span>{initialTask ? 'edit task' : 'add a task'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer"
            aria-label="close task modal"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Task Title + Live Preview */}
          <div>
            <label
              htmlFor="modal-task-title"
              className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
            >
              what needs doing?
            </label>
            <div className="flex items-center gap-2">
              <input
                id="modal-task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. submit DBMS assignment"
                maxLength={200}
                autoFocus
                style={{ fontFamily: selectedFontCss, color }}
                className="neo-input flex-1 min-h-[48px] px-4 bg-white text-[1rem] font-bold placeholder:text-[#3F292B]/65"
              />
              <VoiceMicButton
                ariaLabel="speak task title"
                onTranscript={(spoken) =>
                  setTitle((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
          </div>

          {/* Due Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="modal-task-date"
                className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
              >
                due date (optional)
              </label>
              <input
                id="modal-task-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[0.875rem] font-mono-label text-[#3F292B]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="modal-task-time"
                  className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]"
                >
                  time (optional)
                </label>
                {(dueDate || dueTime) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDueDate('');
                      setDueTime('');
                    }}
                    className="font-mono-label text-[0.8125rem] font-medium text-[#670626] underline cursor-pointer"
                  >
                    clear
                  </button>
                )}
              </div>
              <input
                id="modal-task-time"
                type="time"
                value={dueTime}
                disabled={!dueDate}
                onChange={(e) => setDueTime(e.target.value)}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[0.875rem] font-mono-label text-[#3F292B] disabled:opacity-50"
              />
            </div>
          </div>

          {/* Quadrant */}
          <div>
            <span className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5">
              quadrant
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(Object.keys(QUADRANTS) as Quadrant[]).map((qKey) => {
                const q = QUADRANTS[qKey];
                const active = quadrant === qKey;
                return (
                  <button
                    key={qKey}
                    type="button"
                    onClick={() => setQuadrant(qKey)}
                    className={`min-h-[44px] px-3 py-2 rounded-[14px] border-2 border-[#3F292B] text-left flex items-center justify-between gap-2 cursor-pointer transition-transform ${
                      active
                        ? 'shadow-[4px_4px_0_#3F292B] -translate-y-0.5'
                        : 'bg-white opacity-85 hover:opacity-100'
                    }`}
                    style={
                      active
                        ? { backgroundColor: q.bgHex, color: q.textHex }
                        : { backgroundColor: '#ffffff', color: '#3F292B' }
                    }
                  >
                    <span className="text-[0.875rem] font-bold truncate inline-flex items-center gap-1.5">
                      <Emoji emoji={q.emoji} size={18} />
                      <span className="truncate">{q.label}</span>
                    </span>
                    {active && <span className="text-[0.875rem] font-bold">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Font */}
          <div>
            <span className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5">
              task font (Aa)
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TASK_FONTS.map((f) => {
                const active = font === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFont(f.id)}
                    style={{ fontFamily: f.cssFamily }}
                    className={`min-h-[44px] px-3 py-2 rounded-[14px] border-2 border-[#3F292B] text-[0.875rem] font-bold cursor-pointer truncate ${
                      active
                        ? 'bg-[#CDBDFF] text-[#3F292B] shadow-[4px_4px_0_#3F292B]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Text Color */}
          <div>
            <span className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5">
              text color
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              {TASK_COLORS.map((c) => {
                const active = color === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    aria-label={c.name}
                    title={c.name}
                    className={`min-h-[44px] px-3 rounded-full border-2 border-[#3F292B] inline-flex items-center gap-2 cursor-pointer text-[0.8125rem] font-mono-label font-medium ${
                      active
                        ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]'
                        : 'bg-white hover:bg-[#FEFFAF]/60'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border-2 border-[#3F292B] shrink-0"
                      style={{ backgroundColor: c.id }}
                    />
                    <span className="text-[#3F292B]">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Future-You Note */}
          <div>
            <label
              htmlFor="modal-future-note"
              className="flex items-center gap-1.5 font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
            >
              <Emoji name="love-letter" size={18} />
              <span>note to future-you (shows if you try to snooze)</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="modal-future-note"
                type="text"
                value={futureNote}
                onChange={(e) => setFutureNote(e.target.value)}
                placeholder="e.g. you promised not to push this to midnight"
                maxLength={280}
                className="neo-input flex-1 min-h-[44px] px-3.5 bg-[#FEFFAF]/60 font-hand text-[1.25rem] font-bold text-[#3F292B] placeholder:text-[#3F292B]/65"
              />
              <VoiceMicButton
                compact
                ariaLabel="speak note to future-you"
                onTranscript={(spoken) =>
                  setFutureNote((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
          </div>

          {places.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5">
                <Emoji emoji="📍" size={18} />
                <span>where will you do this?</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={placeId === null}
                  onClick={() => setPlaceId(null)}
                  className={`neo-pill px-2.5 py-1 text-[0.8125rem] font-bold cursor-pointer ${placeId === null ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}
                >
                  anywhere
                </button>
                {places.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={placeId === p.id}
                    onClick={() => setPlaceId(p.id)}
                    className={`neo-pill px-2.5 py-1 text-[0.8125rem] font-bold cursor-pointer ${placeId === p.id ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}
                  >
                    {p.emoji} {p.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Group project roles */}
          <div>
            {!showRoles ? (
              <button
                type="button"
                onClick={() => {
                  setShowRoles(true);
                  if (groupRoles.length === 0) {
                    setGroupRoles([{ id: crypto.randomUUID().slice(0, 12), role: '', owner: '', done: false }]);
                  }
                }}
                className="inline-flex items-center gap-1.5 font-mono-label text-[0.875rem] font-medium text-[#3F292B] underline cursor-pointer"
              >
                <Emoji name="hug" size={18} />
                <span>group project? add who does what</span>
              </button>
            ) : (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
                  <Emoji name="hug" size={18} />
                  <span>group roles</span>
                </p>
                {groupRoles.map((r, idx) => (
                  <div key={r.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={r.done}
                      aria-label="role done"
                      onChange={(e) =>
                        setGroupRoles((prev) => prev.map((x, i) => (i === idx ? { ...x, done: e.target.checked } : x)))
                      }
                      className="w-5 h-5 accent-[#3F292B] shrink-0"
                    />
                    <input
                      type="text"
                      value={r.role}
                      maxLength={80}
                      placeholder="part (e.g. slides)"
                      onChange={(e) =>
                        setGroupRoles((prev) => prev.map((x, i) => (i === idx ? { ...x, role: e.target.value } : x)))
                      }
                      className="neo-input flex-1 min-w-0 min-h-[40px] px-3 bg-white text-[0.875rem]"
                    />
                    <input
                      type="text"
                      value={r.owner}
                      maxLength={60}
                      placeholder="who"
                      onChange={(e) =>
                        setGroupRoles((prev) => prev.map((x, i) => (i === idx ? { ...x, owner: e.target.value } : x)))
                      }
                      className="neo-input w-[34%] min-h-[40px] px-3 bg-white text-[0.875rem]"
                    />
                    <button
                      type="button"
                      aria-label="remove role"
                      onClick={() => setGroupRoles((prev) => prev.filter((_, i) => i !== idx))}
                      className="w-9 h-9 rounded-[10px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer shrink-0"
                    >
                      ×
                    </button>
                  </div>
                ))}
                {groupRoles.length < 15 && (
                  <button
                    type="button"
                    onClick={() =>
                      setGroupRoles((prev) => [
                        ...prev,
                        { id: crypto.randomUUID().slice(0, 12), role: '', owner: '', done: false },
                      ])
                    }
                    className="neo-pill bg-white px-3 py-1 text-[0.8125rem] font-bold cursor-pointer"
                  >
                    + add role
                  </button>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2 w-full">
              <Emoji name="memo" size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {initialTask && onDelete && (
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                className="neo-btn bg-[#FFBDC5] text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                <Emoji name="trash" size={18} />
                <span>delete</span>
              </button>
            )}
            {initialTask && !initialTask.completed && onSnooze && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  onClose();
                  onSnooze(initialTask);
                }}
                className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                <Emoji name="sleep" size={18} />
                <span>snooze</span>
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] px-5 py-2.5 font-extrabold text-[1rem] cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Emoji name={initialTask ? 'sparkles' : 'rocket'} size={18} />
              <span>{saving ? 'saving...' : initialTask ? 'save changes' : 'add task'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
