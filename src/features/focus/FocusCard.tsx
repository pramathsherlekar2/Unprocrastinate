import React, { useMemo, useState } from 'react';
import { Maximize2, Pause, Play, ShieldAlert, Square } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { DistractionItem, FocusMode, FocusSession, TaskItem } from '../../types';
import type { FocusPhase } from './useFocus';

interface FocusCardProps {
  mode: FocusMode;
  onModeChange: (mode: FocusMode) => void;
  focusMinutes: number;
  onFocusMinutesChange: (mins: number) => void;
  breakMinutes: number;
  onBreakMinutesChange: (mins: number) => void;
  linkedTaskId: string | null;
  onLinkedTaskChange: (taskId: string | null) => void;
  openTasks: TaskItem[];
  phase: FocusPhase;
  displaySeconds: number;
  sessions: FocusSession[];
  distractions: DistractionItem[];
  onStartFocus: (openFullscreen?: boolean) => void;
  onPauseFocus: () => void;
  onResumeFocus: () => void;
  onStopAndSave: () => Promise<void>;
  onStartBreak: () => void;
  onSkipBreak: () => void;
  onOpenFullscreen: () => void;
}

export function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const PRESETS = [25, 45, 60];

export const FocusCard: React.FC<FocusCardProps> = ({
  mode,
  onModeChange,
  focusMinutes,
  onFocusMinutesChange,
  breakMinutes,
  onBreakMinutesChange,
  linkedTaskId,
  onLinkedTaskChange,
  openTasks,
  phase,
  displaySeconds,
  sessions,
  distractions,
  onStartFocus,
  onPauseFocus,
  onResumeFocus,
  onStopAndSave,
  onStartBreak,
  onSkipBreak,
  onOpenFullscreen,
}) => {
  const [showCustom, setShowCustom] = useState(false);

  const todayMinutes = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startMs = startOfDay.getTime();
    const totalSecs = sessions
      .filter((s) => s.endedAt && s.endedAt.toMillis() >= startMs)
      .reduce((acc, s) => acc + s.durationSeconds, 0);
    return Math.round(totalSecs / 60);
  }, [sessions]);

  const isRunningOrPaused =
    phase === 'running' ||
    phase === 'paused' ||
    phase === 'break_running' ||
    phase === 'break_paused';

  return (
    <section
      aria-label="focus timer"
      className="neo-card bg-[#CDBDFF] p-5 sm:p-6 space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="stopwatch" size={22} />
          <span>focus timer</span>
        </h2>
        <button
          type="button"
          onClick={onOpenFullscreen}
          title="open focus mode & distraction blocker"
          aria-label="open full-screen focus mode"
          className="h-9 px-3 rounded-[14px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-mono-label text-[0.8125rem] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEFFAF] transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>focus mode</span>
        </button>
      </div>

      {/* Mode Segmented Toggle */}
      <div
        role="tablist"
        aria-label="focus mode type"
        className="bg-[#FFFDD0] border-2 border-[#3F292B] rounded-[16px] p-1 grid grid-cols-2 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'timer'}
          disabled={isRunningOrPaused || phase === 'break_prompt'}
          onClick={() => onModeChange('timer')}
          className={`min-h-[40px] rounded-[12px] text-[0.875rem] font-bold cursor-pointer transition-colors disabled:cursor-not-allowed ${
            mode === 'timer'
              ? 'bg-[#3F292B] text-[#FFFDD0]'
              : 'text-[#3F292B] hover:bg-[#3F292B]/10'
          }`}
        >
          timer
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'stopwatch'}
          disabled={isRunningOrPaused || phase === 'break_prompt'}
          onClick={() => onModeChange('stopwatch')}
          className={`min-h-[40px] rounded-[12px] text-[0.875rem] font-bold cursor-pointer transition-colors disabled:cursor-not-allowed ${
            mode === 'stopwatch'
              ? 'bg-[#3F292B] text-[#FFFDD0]'
              : 'text-[#3F292B] hover:bg-[#3F292B]/10'
          }`}
        >
          stopwatch
        </button>
      </div>

      {/* Giant Clock Display */}
      <div className="text-center py-1">
        <div className="font-display text-[3rem] sm:text-[3.25rem] font-extrabold text-[#3F292B] tracking-tight tabular-nums leading-none">
          {formatClock(displaySeconds)}
        </div>
        <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 mt-2.5 inline-flex items-center justify-center gap-1.5">
          {phase === 'break_running' || phase === 'break_paused' ? (
            <>
              <Emoji name="coffee" size={16} />
              <span>break time · {breakMinutes} min</span>
            </>
          ) : phase === 'break_prompt' ? (
            <>
              <Emoji name="party" size={16} />
              <span>focus block complete!</span>
            </>
          ) : mode === 'timer' ? (
            <>
              <Emoji name="tomato" size={16} />
              <span>
                {focusMinutes}m focus · {breakMinutes}m break
              </span>
            </>
          ) : (
            <>
              <Emoji name="stopwatch" size={16} />
              <span>counts up until you stop</span>
            </>
          )}
        </p>
      </div>

      {/* Presets & Custom Inputs */}
      {mode === 'timer' && phase === 'idle' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {PRESETS.map((mins) => {
              const active = !showCustom && focusMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setShowCustom(false);
                    onFocusMinutesChange(mins);
                  }}
                  className={`min-w-[46px] h-9 px-3 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer transition-colors ${
                    active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                  }`}
                >
                  {mins}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowCustom((v) => !v)}
              className={`h-9 px-3 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer transition-colors ${
                showCustom || !PRESETS.includes(focusMinutes)
                  ? 'bg-[#3F292B] text-[#FFFDD0]'
                  : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
              }`}
            >
              custom
            </button>
          </div>

          {(showCustom || !PRESETS.includes(focusMinutes)) && (
            <div className="grid grid-cols-2 gap-2.5 bg-white border-2 border-[#3F292B] rounded-[18px] p-3">
              <div>
                <label
                  htmlFor="focus-custom-mins"
                  className="block font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 mb-1"
                >
                  focus (min)
                </label>
                <input
                  id="focus-custom-mins"
                  type="number"
                  min={1}
                  max={180}
                  value={focusMinutes}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                    onFocusMinutesChange(val);
                  }}
                  className="neo-input w-full h-10 px-3 font-mono-label text-[0.875rem] font-medium text-[#3F292B]"
                />
              </div>
              <div>
                <label
                  htmlFor="break-custom-mins"
                  className="block font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 mb-1"
                >
                  break (min)
                </label>
                <input
                  id="break-custom-mins"
                  type="number"
                  min={1}
                  max={60}
                  value={breakMinutes}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(60, Number(e.target.value) || 1));
                    onBreakMinutesChange(val);
                  }}
                  className="neo-input w-full h-10 px-3 font-mono-label text-[0.875rem] font-medium text-[#3F292B]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Task Link */}
      {phase === 'idle' && (
        <div>
          <label htmlFor="focus-task-link" className="sr-only">
            link a task to this focus session
          </label>
          <select
            id="focus-task-link"
            value={linkedTaskId ?? ''}
            onChange={(e) => onLinkedTaskChange(e.target.value || null)}
            className="neo-input w-full min-h-[44px] px-3.5 bg-white text-[0.875rem] font-bold text-[#3F292B] cursor-pointer"
          >
            <option value="">link a task (optional)</option>
            {openTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Action Buttons by Phase */}
      {phase === 'idle' && (
        <button
          type="button"
          onClick={() => onStartFocus(true)}
          className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-bold text-[1rem] py-3 px-4 cursor-pointer inline-flex items-center justify-center gap-2"
        >
          <Emoji name="rocket" size={20} />
          <span>start focus</span>
        </button>
      )}

      {phase === 'break_prompt' && (
        <div className="bg-[#FEFFAF] border-2 border-[#3F292B] rounded-[18px] p-3.5 space-y-2.5 text-center">
          <p className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center justify-center gap-1.5">
            <span>session saved! take a {breakMinutes}-min break?</span>
            <Emoji name="coffee" size={18} />
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onStartBreak}
              className="neo-btn bg-[#670626] text-[#FFFDD0] text-[0.875rem] font-bold px-3 py-2 cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Emoji name="coffee" size={18} />
              <span>start break</span>
            </button>
            <button
              type="button"
              onClick={onSkipBreak}
              className="neo-btn bg-white text-[#3F292B] text-[0.875rem] font-bold px-3 py-2 cursor-pointer"
            >
              skip
            </button>
          </div>
        </div>
      )}

      {isRunningOrPaused && (
        <div className="grid grid-cols-2 gap-2">
          {phase === 'running' || phase === 'break_running' ? (
            <button
              type="button"
              onClick={onPauseFocus}
              className="neo-btn bg-[#FEFFAF] text-[#3F292B] text-[0.875rem] font-bold px-3 py-2.5 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span>pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onResumeFocus}
              className="neo-btn bg-[#004F49] text-[#FFFDD0] text-[0.875rem] font-bold px-3 py-2.5 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>resume</span>
            </button>
          )}

          {phase === 'break_running' || phase === 'break_paused' ? (
            <button
              type="button"
              onClick={onSkipBreak}
              className="neo-btn bg-white text-[#3F292B] text-[0.875rem] font-bold px-3 py-2.5 cursor-pointer"
            >
              end break
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onStopAndSave()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] text-[0.875rem] font-bold px-3 py-2.5 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              <span>{mode === 'stopwatch' ? 'stop & save' : 'finish'}</span>
            </button>
          )}
        </div>
      )}

      {/* Footer stats + distraction shortcut */}
      <div className="flex items-center justify-between gap-2 pt-1 font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/85">
        <span className="tabular-nums">{todayMinutes}m focused today</span>
        <button
          type="button"
          onClick={onOpenFullscreen}
          className="inline-flex items-center gap-1 underline text-[#3F292B] cursor-pointer"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{distractions.length} blocked</span>
        </button>
      </div>
    </section>
  );
};
