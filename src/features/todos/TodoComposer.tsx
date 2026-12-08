import React, { useEffect, useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { fromDateTimeInputs } from '../../lib/date';
import { ensureAllOptionalTaskFonts, ensureFontsLoaded } from '../../lib/fontLoader';
import {
  QUADRANTS,
  TASK_COLORS,
  TASK_FONTS,
  type Quadrant,
  type TaskColor,
  type TaskFont,
} from '../../types';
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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ensureFontsLoaded([font]);
  }, [font]);

  useEffect(() => {
    if (showFontMenu) ensureAllOptionalTaskFonts();
  }, [showFontMenu]);

  const selectedFontCss =
    TASK_FONTS.find((f) => f.id === font)?.cssFamily || "'Plus Jakarta Sans', sans-serif";
  const currentQuadrant = QUADRANTS[quadrant];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!title.trim()) {
      setError('type a task title first');
      return;
    }
    setError(null);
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
    } catch {
      setError('could not add task right now');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`relative ${compact ? '' : 'neo-card-sm bg-white p-4'}`}
    >
      {compact && (
        <span className="block font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/85 mb-1.5">
          add a task
        </span>
      )}

      {/* Optional Date/Time popover */}
      {showDatePicker && (
        <div className="mb-2.5 p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]">
              due date & time
            </span>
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
          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              aria-label="due date"
              className="px-2.5 py-2 rounded-[14px] border-2 border-[#3F292B] bg-white text-[0.875rem] font-mono-label text-[#3F292B]"
            />
            <input
              type="time"
              value={dueTime}
              disabled={!dueDate}
              onChange={(e) => setDueTime(e.target.value)}
              aria-label="due time"
              className="px-2.5 py-2 rounded-[14px] border-2 border-[#3F292B] bg-white text-[0.875rem] font-mono-label text-[#3F292B] disabled:opacity-50"
            />
          </div>
        </div>
      )}

      {/* Font picker popover */}
      {showFontMenu && (
        <div className="mb-2.5 p-2.5 rounded-[14px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] grid grid-cols-2 gap-2">
          {TASK_FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFont(f.id);
                setShowFontMenu(false);
              }}
              style={{ fontFamily: f.cssFamily }}
              className={`px-3 py-2 rounded-[12px] border-2 border-[#3F292B] text-[0.875rem] font-bold text-left cursor-pointer truncate ${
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
        <div className="mb-2.5 p-2.5 rounded-[14px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] grid grid-cols-1 gap-1.5">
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
                className="px-3 py-2 rounded-[12px] border-2 border-[#3F292B] text-[0.875rem] font-bold text-left flex items-center justify-between gap-2 cursor-pointer"
                style={{ backgroundColor: q.bgHex, color: q.textHex }}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Emoji emoji={q.emoji} size={18} />
                  <span className="truncate">{q.label}</span>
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
            <Plus className="w-4 h-4 text-[#3F292B]/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          )}
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            placeholder={compact ? 'e.g. OS lab thu 10am' : 'add a task... e.g. OS lab thu 10am'}
            maxLength={200}
            aria-label="task title"
            style={{ fontFamily: selectedFontCss, color }}
            className={`neo-input w-full min-h-[44px] ${
              compact ? 'px-3 text-[0.875rem]' : 'pl-9 pr-3.5 text-[1rem]'
            } bg-white font-semibold placeholder:text-[#3F292B]/65`}
          />
        </div>

        <VoiceMicButton
          compact
          ariaLabel="dictate task title"
          onTranscript={(spoken) => {
            setTitle((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
            if (error) setError(null);
          }}
        />

        {!compact && (
          <button
            type="submit"
            disabled={submitting}
            aria-label="add task"
            className="neo-btn min-w-[44px] min-h-[44px] bg-[#670626] text-[#FFFDD0] font-extrabold text-[1rem] flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
          >
            ↑
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-1.5 font-mono-label text-[0.8125rem] font-bold text-[#670626]">
          {error}
        </p>
      )}

      {/* Style & Quadrant controls row */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowFontMenu((v) => !v);
              setShowQuadrantMenu(false);
            }}
            title={`font: ${font}`}
            aria-label="choose task font"
            className={`h-8 px-2.5 rounded-[10px] border-2 border-[#3F292B] text-[0.875rem] font-bold cursor-pointer ${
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
            className={`h-8 w-8 rounded-[10px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer ${
              dueDate || showDatePicker ? 'bg-[#CDBDFF]' : 'bg-white'
            } text-[#3F292B]`}
          >
            <Calendar className="w-4 h-4" />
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
            aria-label="choose quadrant"
            className="h-8 px-2.5 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer inline-flex items-center gap-1 max-w-[132px]"
            style={{
              backgroundColor: currentQuadrant.bgHex,
              color: currentQuadrant.textHex,
            }}
          >
            <Emoji emoji={currentQuadrant.emoji} size={16} />
            <span className="truncate">
              {compact ? currentQuadrant.shortLabel.split(' ')[0] : 'quadrant'}
            </span>
          </button>

          {compact && (
            <button
              type="submit"
              disabled={submitting}
              className="h-8 px-3 rounded-[10px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] font-bold text-[0.875rem] cursor-pointer disabled:opacity-50"
            >
              add
            </button>
          )}
        </div>
      </div>
    </form>
  );
};
