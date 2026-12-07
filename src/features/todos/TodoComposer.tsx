import React, { useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import {
  QUADRANTS,
  TASK_COLORS,
  TASK_FONTS,
  type Quadrant,
  type TaskColor,
  type TaskFont,
} from '../../types';
import { fromDateTimeInputs } from '../../lib/date';
import type { TaskInput } from './useTasks';

interface TodoComposerProps {
  compact?: boolean;
  onAdd: (input: TaskInput) => Promise<unknown>;
}

const QUADRANT_ORDER: Quadrant[] = ['q1', 'q2', 'q3', 'q4'];

export const TodoComposer: React.FC<TodoComposerProps> = ({ compact = false, onAdd }) => {
  const [title, setTitle] = useState('');
  const [font, setFont] = useState<TaskFont>('Bricolage Grotesque');
  const [color, setColor] = useState<TaskColor>('#670626');
  const [quadrant, setQuadrant] = useState<Quadrant>('q1');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showQuadrantMenu, setShowQuadrantMenu] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const selectedFontCss =
    TASK_FONTS.find((f) => f.id === font)?.cssFamily || "'Bricolage Grotesque', sans-serif";
  const currentQuadrant = QUADRANTS[quadrant];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAdd({
        title: title.trim(),
        quadrant,
        font,
        color,
        dueAt: fromDateTimeInputs(dueDate, dueTime),
      });
      setTitle('');
      setDueDate('');
      setDueTime('');
      setShowDatePicker(false);
      setShowFontMenu(false);
      setShowQuadrantMenu(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`relative ${
        compact
          ? 'pt-2.5 border-t-2 border-dashed border-[#3F292B]/35'
          : 'neo-card-sm bg-white p-3'
      }`}
    >
      {compact && (
        <span className="block font-mono-label text-[10px] font-bold text-[#3F292B]/80 mb-1">
          add a task
        </span>
      )}

      {/* Optional Date/Time popover */}
      {showDatePicker && (
        <div className="mb-2 p-2.5 rounded-xl border-2 border-[#3F292B] bg-[#FEFFAF] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-label text-[10px] font-bold text-[#3F292B]">
              due date & time
            </span>
            {(dueDate || dueTime) && (
              <button
                type="button"
                onClick={() => {
                  setDueDate('');
                  setDueTime('');
                }}
                className="font-mono-label text-[10px] font-bold text-[#670626] underline cursor-pointer"
              >
                clear
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="due date"
              className="px-2 py-1.5 rounded-lg border-2 border-[#3F292B] bg-white text-[11px] font-mono-label text-[#3F292B]"
            />
            <input
              type="time"
              value={dueTime}
              disabled={!dueDate}
              onChange={(e) => setDueTime(e.target.value)}
              aria-label="due time"
              className="px-2 py-1.5 rounded-lg border-2 border-[#3F292B] bg-white text-[11px] font-mono-label text-[#3F292B] disabled:opacity-50"
            />
          </div>
        </div>
      )}

      {/* Font picker popover */}
      {showFontMenu && (
        <div className="mb-2 p-2 rounded-xl border-2 border-[#3F292B] bg-white shadow-[3px_3px_0_#3F292B] grid grid-cols-2 gap-1.5">
          {TASK_FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFont(f.id);
                setShowFontMenu(false);
              }}
              style={{ fontFamily: f.cssFamily }}
              className={`px-2.5 py-1.5 rounded-lg border border-[#3F292B] text-xs font-bold text-left cursor-pointer truncate ${
                font === f.id ? 'bg-[#CDBDFF] text-[#3F292B]' : 'bg-[#FFFDD0] hover:bg-[#FEFFAF]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Quadrant picker popover */}
      {showQuadrantMenu && (
        <div className="mb-2 p-2 rounded-xl border-2 border-[#3F292B] bg-white shadow-[3px_3px_0_#3F292B] grid grid-cols-1 gap-1">
          {QUADRANT_ORDER.map((qId) => {
            const q = QUADRANTS[qId];
            return (
              <button
                key={qId}
                type="button"
                onClick={() => {
                  setQuadrant(qId);
                  setShowQuadrantMenu(false);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[#3F292B] text-xs font-bold text-left flex items-center justify-between cursor-pointer"
                style={{ backgroundColor: q.bgHex, color: q.textHex }}
              >
                <span>
                  {q.emoji} {q.label}
                </span>
                {quadrant === qId && <span>✓</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          {!compact && (
            <Plus className="w-4 h-4 text-[#3F292B]/55 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          )}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={compact ? 'e.g. OS lab record thu 10am' : 'add a task... e.g. OS lab thu 10am'}
            maxLength={200}
            style={{ fontFamily: selectedFontCss, color }}
            className={`w-full min-h-[42px] ${
              compact ? 'px-3 text-xs' : 'pl-8 pr-3 text-sm'
            } rounded-xl border-2 border-[#3F292B] bg-white font-bold placeholder:text-[#3F292B]/40`}
          />
        </div>

        {!compact && (
          <button
            type="submit"
            disabled={!title.trim() || submitting}
            aria-label="add task"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] font-extrabold text-base flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
          >
            ↑
          </button>
        )}
      </div>

      {/* Style & Quadrant controls row */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowFontMenu((v) => !v);
              setShowQuadrantMenu(false);
            }}
            title={`font: ${font}`}
            aria-label="choose task font"
            className={`h-8 px-2 rounded-lg border-2 border-[#3F292B] text-xs font-bold cursor-pointer ${
              showFontMenu ? 'bg-[#CDBDFF]' : 'bg-[#FEFFAF]'
            } text-[#3F292B]`}
          >
            Aa
          </button>

          <button
            type="button"
            onClick={() => setShowDatePicker((v) => !v)}
            title="set due date or time"
            aria-label="set due date or time"
            className={`h-8 w-8 rounded-lg border-2 border-[#3F292B] flex items-center justify-center cursor-pointer ${
              dueDate || showDatePicker ? 'bg-[#CDBDFF]' : 'bg-white'
            } text-[#3F292B]`}
          >
            <Calendar className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1 pl-0.5" role="group" aria-label="task text color">
            {TASK_COLORS.slice(0, compact ? 4 : 5).map((c) => {
              const selected = color === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColor(c.id)}
                  title={c.name}
                  aria-label={`color ${c.name}`}
                  className={`w-5 h-5 rounded-full border-2 border-[#3F292B] cursor-pointer transition-transform ${
                    selected ? 'scale-115 ring-2 ring-[#3F292B] ring-offset-1' : 'opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.id }}
                />
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowQuadrantMenu((v) => !v);
              setShowFontMenu(false);
            }}
            title="choose quadrant"
            className="h-8 px-2.5 rounded-full border-2 border-[#3F292B] font-mono-label text-[10px] font-bold cursor-pointer truncate max-w-[110px]"
            style={{
              backgroundColor: currentQuadrant.bgHex,
              color: currentQuadrant.textHex,
            }}
          >
            {currentQuadrant.emoji} {compact ? currentQuadrant.shortLabel.split(' ')[0] : 'quadrant'}
          </button>

          {compact && (
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className="h-8 px-3 rounded-xl border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              add
            </button>
          )}
        </div>
      </div>
    </form>
  );
};
