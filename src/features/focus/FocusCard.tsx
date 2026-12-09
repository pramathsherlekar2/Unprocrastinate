import React, { useMemo, useState } from 'react';
import { Maximize2, Pause, Play, ShieldAlert, Square } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { DistractionItem, FocusMode, FocusSession, TaskItem } from '../../types';
import { usePetContext } from '../pets/PetContext';
import { PetSvg } from '../pets/PetSvg';
import type { FocusPhase } from './useFocus';

export interface FocusCardProps {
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
  extraTimePercent?: 0 | 25 | 50;
  effectiveFocusMinutes?: number;
  sessions: FocusSession[];
  distractions: DistractionItem[];
  onStartFocus: (openFullscreen?: boolean) => void;
  onPauseFocus: () => void;
  onResumeFocus: () => void;
  onStopAndSave: () => Promise<void>;
  onStartBreak: () => void;
  onSkipBreak: () => void;
  onOpenFullscreen: () => void;
  focusSupportEnabled?: boolean;
  bedtimeHhmm?: string | null;
  bodyDoublingEnabled?: boolean;
  ambientSound?: 'off' | 'rain' | 'brown' | 'hum';
  onToggleBodyDoubling?: () => void;
  onChangeAmbientSound?: (sound: 'off' | 'rain' | 'brown' | 'hum') => void;
  onOpenQuietRooms?: () => void;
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

function computeTimeLeftUntil(bedtimeHhmm?: string | null): {
  label: string;
  pctRemaining: number;
} {
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  let targetMins = 24 * 60;
  let targetLabel = 'midnight';
  if (bedtimeHhmm && /^([01]?\d|2[0-3]):([0-5]\d)$/.test(bedtimeHhmm)) {
    const [h, m] = bedtimeHhmm.split(':').map(Number);
    const candidate = h * 60 + m;
    if (candidate > nowMins) {
      targetMins = candidate;
    } else if (candidate <= 4 * 60) {
      targetMins = candidate + 24 * 60;
    }
    const h12 = h % 12 === 0 ? 12 : h % 12;
    targetLabel = `${h12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'} bedtime`;
  }
  const minsLeft = Math.max(0, targetMins - nowMins);
  const hrs = Math.floor(minsLeft / 60);
  const remMins = minsLeft % 60;
  const pctRemaining = Math.max(0, Math.min(100, Math.round((minsLeft / (16 * 60)) * 100)));
  return {
    label: `${hrs}h ${remMins}m left until ${targetLabel}`,
    pctRemaining,
  };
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
  extraTimePercent = 0,
  effectiveFocusMinutes,
  sessions,
  distractions,
  onStartFocus,
  onPauseFocus,
  onResumeFocus,
  onStopAndSave,
  onStartBreak,
  onSkipBreak,
  onOpenFullscreen,
  focusSupportEnabled = false,
  bedtimeHhmm = null,
  bodyDoublingEnabled = false,
  ambientSound = 'off',
  onToggleBodyDoubling,
  onChangeAmbientSound,
  onOpenQuietRooms,
}) => {
  const shownFocusMins = effectiveFocusMinutes ?? focusMinutes;
  const [showCustom, setShowCustom] = useState(false);
  const petCtx = usePetContext();

  const todayMinutes = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const startMs = startOfDay.getTime();
    const totalSecs = sessions
      .filter((s) => s.endedAt && s.endedAt.toMillis() >= startMs)
      .reduce((acc, s) => acc + s.durationSeconds, 0);
    return Math.round(totalSecs / 60);
  }, [sessions]);

  const timeLeftToday = useMemo(() => computeTimeLeftUntil(bedtimeHhmm), [bedtimeHhmm]);

  const isRunningOrPaused =
    phase === 'running' ||
    phase === 'paused' ||
    phase === 'break_running' ||
    phase === 'break_paused';

  const totalTimerSeconds =
    phase === 'break_running' || phase === 'break_paused'
      ? Math.max(60, breakMinutes * 60)
      : Math.max(60, shownFocusMins * 60);
  const visualRatio =
    mode === 'timer' ? Math.max(0, Math.min(1, displaySeconds / totalTimerSeconds)) : 1;
  const ringRadius = 62;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - visualRatio);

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

      {/* Giant Clock Display + Shrinking Circle Visual Timer */}
      <div className="text-center py-1 flex flex-col items-center">
        {mode === 'timer' && focusSupportEnabled ? (
          <div className="relative inline-flex items-center justify-center my-1">
            <svg width="148" height="148" viewBox="0 0 148 148" aria-hidden="true">
              <circle
                cx="74"
                cy="74"
                r={ringRadius}
                fill="#FFFDD0"
                stroke="#3F292B"
                strokeOpacity="0.18"
                strokeWidth="9"
              />
              <circle
                cx="74"
                cy="74"
                r={ringRadius}
                fill="none"
                stroke={
                  phase === 'break_running' || phase === 'break_paused' ? '#004F49' : '#670626'
                }
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 74 74)"
                className="transition-[stroke-dashoffset] duration-500"
              />
            </svg>
            <span className="absolute font-display text-[2rem] font-extrabold text-[#3F292B] tracking-tight tabular-nums leading-none">
              {formatClock(displaySeconds)}
            </span>
          </div>
        ) : (
          <div className="font-display text-[3rem] sm:text-[3.25rem] font-extrabold text-[#3F292B] tracking-tight tabular-nums leading-none">
            {formatClock(displaySeconds)}
          </div>
        )}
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
                {shownFocusMins}m focus
                {extraTimePercent > 0 ? ` (+${extraTimePercent}%)` : ''} · {breakMinutes}m break
              </span>
            </>
          ) : (
            <>
              <Emoji name="stopwatch" size={16} />
              <span>counts up until you stop</span>
            </>
          )}
        </p>

        {/* Study Buddy beside focus timer */}
        {petCtx?.activePet &&
          petCtx.settings.enabled &&
          !petCtx.settings.hideDuringFocus &&
          (isRunningOrPaused || phase === 'break_prompt') && (
            <div className="mt-3 w-full rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0] px-3 py-2 flex items-center gap-3 text-left shadow-[3px_3px_0_#3F292B]">
              <PetSvg
                species={petCtx.activePet.species}
                accessory={petCtx.activePet.activeAccessory}
                evolution={petCtx.activeEvolution}
                mood={
                  phase === 'break_running' || phase === 'break_paused' || phase === 'break_prompt'
                    ? 'happy'
                    : 'cozy'
                }
                pose={
                  phase === 'break_running' || phase === 'break_paused' || phase === 'break_prompt'
                    ? 'stretch'
                    : 'sit'
                }
                prop={
                  phase === 'break_running' || phase === 'break_paused' || phase === 'break_prompt'
                    ? 'water'
                    : 'desk_book'
                }
                animate={petCtx.animationsEnabled}
                size={60}
                className="shrink-0"
              />
              <div className="min-w-0">
                <p className="font-bold text-[0.8125rem] text-[#3F292B]">
                  {phase === 'break_running' || phase === 'break_paused' || phase === 'break_prompt'
                    ? `${petCtx.activePet.name}: water break? 💧`
                    : `${petCtx.activePet.name} is at their tiny desk`}
                </p>
                <p className="font-mono-label text-[0.72rem] text-[#3F292B]/75">
                  {phase === 'break_running' || phase === 'break_paused' || phase === 'break_prompt'
                    ? 'stretch your shoulders & take a sip'
                    : 'quietly studying alongside you'}
                </p>
              </div>
            </div>
          )}
      </div>

      {/* Focus Support: Time Left Today bar + Study With Me */}
      {focusSupportEnabled && (
        <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0]/85 p-3 space-y-2.5">
          <div>
            <div className="flex items-center justify-between gap-2 font-mono-label text-[0.75rem] font-semibold text-[#3F292B]">
              <span>time left today</span>
              <span>{timeLeftToday.label}</span>
            </div>
            <div className="h-2 rounded-full bg-white border border-[#3F292B] overflow-hidden mt-1">
              <div
                className="h-full bg-[#004F49] transition-all duration-500"
                style={{ width: `${timeLeftToday.pctRemaining}%` }}
              />
            </div>
          </div>

          {onToggleBodyDoubling && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#3F292B]/20">
              <button
                type="button"
                aria-pressed={bodyDoublingEnabled}
                onClick={onToggleBodyDoubling}
                className={`px-3 py-1.5 rounded-[10px] border-2 border-[#3F292B] text-[0.75rem] font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  bodyDoublingEnabled ? 'bg-[#FEFFAF] text-[#3F292B]' : 'bg-white text-[#3F292B]'
                }`}
              >
                <Emoji name={bodyDoublingEnabled ? 'books' : 'headphones'} size={14} />
                <span>study with me {bodyDoublingEnabled ? '· ON' : ''}</span>
              </button>

              {onOpenQuietRooms && (
                <button
                  type="button"
                  onClick={onOpenQuietRooms}
                  className="text-[0.75rem] font-bold underline text-[#3F292B] cursor-pointer"
                >
                  quiet study rooms →
                </button>
              )}
            </div>
          )}

          {bodyDoublingEnabled && (
            <div className="rounded-[12px] border border-[#3F292B] bg-white px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[0.8125rem] font-bold text-[#3F292B]">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#004F49] animate-pulse" />
                <span>studying beside you — quiet &amp; steady</span>
              </span>
              {onChangeAmbientSound && (
                <div className="flex items-center gap-1">
                  {(['off', 'rain', 'brown', 'hum'] as const).map((snd) => (
                    <button
                      key={snd}
                      type="button"
                      onClick={() => onChangeAmbientSound(snd)}
                      className={`px-2 py-0.5 rounded-[8px] border border-[#3F292B] text-[0.75rem] font-bold cursor-pointer ${
                        ambientSound === snd ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FFFDD0]'
                      }`}
                    >
                      {snd}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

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
