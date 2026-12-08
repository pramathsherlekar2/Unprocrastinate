import React, { useEffect, useState } from 'react';
import { Minimize2, Pause, Play, Plus, ShieldAlert, Square, Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import { TASK_FONTS, type DistractionItem, type FocusMode, type TaskItem } from '../../types';
import type { ContextQuotePick } from '../hypeWall/hypePacks';
import { formatClock } from './FocusCard';
import type { FocusPhase } from './useFocus';

interface FocusFullscreenModalProps {
  isOpen: boolean;
  mode: FocusMode;
  focusMinutes: number;
  breakMinutes: number;
  phase: FocusPhase;
  displaySeconds: number;
  linkedTask: TaskItem | null;
  distractions: DistractionItem[];
  breakQuote?: ContextQuotePick;
  onCloseMinimize: () => void;
  onStartFocus: () => void;
  onPauseFocus: () => void;
  onResumeFocus: () => void;
  onStopAndSave: () => Promise<void>;
  onStartBreak: () => void;
  onSkipBreak: () => void;
  onAddDistraction: (label: string) => Promise<void>;
  onDeleteDistraction: (id: string) => Promise<void>;
  focusSupportEnabled?: boolean;
  bodyDoublingEnabled?: boolean;
  ambientSound?: 'off' | 'rain' | 'brown' | 'hum';
  onToggleBodyDoubling?: () => void;
  onChangeAmbientSound?: (sound: 'off' | 'rain' | 'brown' | 'hum') => void;
  onOpenQuietRooms?: () => void;
}

export const FocusFullscreenModal: React.FC<FocusFullscreenModalProps> = ({
  isOpen,
  mode,
  focusMinutes,
  breakMinutes,
  phase,
  displaySeconds,
  linkedTask,
  distractions,
  breakQuote,
  onCloseMinimize,
  onStartFocus,
  onPauseFocus,
  onResumeFocus,
  onStopAndSave,
  onStartBreak,
  onSkipBreak,
  onAddDistraction,
  onDeleteDistraction,
  focusSupportEnabled = false,
  bodyDoublingEnabled = false,
  ambientSound = 'off',
  onToggleBodyDoubling,
  onChangeAmbientSound,
  onOpenQuietRooms,
}) => {
  const [newSite, setNewSite] = useState('');
  const [confirmExit, setConfirmExit] = useState(false);

  useEffect(() => {
    if (isOpen && breakQuote?.quote?.font) {
      ensureFontsLoaded([breakQuote.quote.font]);
    }
  }, [isOpen, breakQuote?.quote?.font]);

  if (!isOpen) return null;

  const isRunning = phase === 'running' || phase === 'paused';
  const totalSeconds =
    phase === 'break_running' || phase === 'break_paused'
      ? Math.max(60, breakMinutes * 60)
      : Math.max(60, focusMinutes * 60);
  const visualRatio = mode === 'timer' ? Math.max(0, Math.min(1, displaySeconds / totalSeconds)) : 1;
  const fsRadius = 112;
  const fsCirc = 2 * Math.PI * fsRadius;
  const fsOffset = fsCirc * (1 - visualRatio);

  const handleRequestExit = () => {
    if (isRunning) {
      setConfirmExit(true);
    } else {
      onCloseMinimize();
    }
  };

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSite.trim()) return;
    await onAddDistraction(newSite);
    setNewSite('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B] text-[#FFFDD0] overflow-y-auto flex flex-col justify-between p-5 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="full screen focus mode"
    >
      {/* Top Bar */}
      <div className="max-w-4xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-1.5 inline-flex items-center gap-1.5">
            <Emoji name="lock" size={16} />
            <span>focus lock · {mode}</span>
          </span>
          {phase === 'break_running' || phase === 'break_paused' ? (
            <span className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1.5">
              <Emoji name="coffee" size={16} />
              <span>break ({breakMinutes}m)</span>
            </span>
          ) : null}
          {focusSupportEnabled && onToggleBodyDoubling && (
            <button
              type="button"
              onClick={onToggleBodyDoubling}
              className={`neo-pill px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer ${
                bodyDoublingEnabled ? 'bg-[#FEFFAF] text-[#3F292B]' : 'bg-white/15 text-[#FFFDD0]'
              }`}
            >
              <Emoji name="books" size={16} />
              <span>study with me {bodyDoublingEnabled ? '· ON' : ''}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCloseMinimize}
            aria-label="minimize focus timer"
            title="minimize while keeping timer running"
            className="min-h-[44px] px-3.5 rounded-[14px] border-2 border-[#FFFDD0]/40 text-[#FFFDD0] font-mono-label text-[0.875rem] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-white/10"
          >
            <Minimize2 className="w-4 h-4" />
            <span className="hidden sm:inline">minimize</span>
          </button>
          <button
            type="button"
            onClick={handleRequestExit}
            className="min-h-[44px] px-4 rounded-[14px] border-2 border-[#FFBDC5] bg-[#670626] text-[#FFFDD0] font-mono-label text-[0.875rem] font-medium cursor-pointer"
          >
            exit focus
          </button>
        </div>
      </div>

      {/* Center Clock + Task + Controls */}
      <div className="max-w-3xl w-full mx-auto my-8 text-center space-y-6">
        {linkedTask && (
          <div className="inline-block bg-[#FEFFAF] text-[#3F292B] border-2 border-[#3F292B] rounded-[24px] px-5 py-3.5 shadow-[4px_4px_0_#000000]">
            <p className="font-mono-label text-[0.8125rem] font-medium uppercase tracking-wider opacity-75">
              locked in on
            </p>
            <p className="text-[1.125rem] font-extrabold mt-0.5">{linkedTask.title}</p>
            {linkedTask.futureNote && (
              <p className="font-hand text-[1.25rem] text-[#670626] mt-1 inline-flex items-center gap-1.5">
                <Emoji name="love-letter" size={18} />
                <span>&quot;{linkedTask.futureNote}&quot;</span>
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col items-center">
          {mode === 'timer' && focusSupportEnabled ? (
            <div className="relative inline-flex items-center justify-center">
              <svg width="260" height="260" viewBox="0 0 260 260" aria-hidden="true">
                <circle
                  cx="130"
                  cy="130"
                  r={fsRadius}
                  fill="none"
                  stroke="#FFFDD0"
                  strokeOpacity="0.15"
                  strokeWidth="12"
                />
                <circle
                  cx="130"
                  cy="130"
                  r={fsRadius}
                  fill="none"
                  stroke={
                    phase === 'break_running' || phase === 'break_paused' ? '#CAD183' : '#CDBDFF'
                  }
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={fsCirc}
                  strokeDashoffset={fsOffset}
                  transform="rotate(-90 130 130)"
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <span className="absolute font-display text-[3.5rem] sm:text-[4rem] font-extrabold tracking-tight tabular-nums leading-none text-[#FFFDD0]">
                {formatClock(displaySeconds)}
              </span>
            </div>
          ) : (
            <div className="font-display text-[4.5rem] sm:text-[6.5rem] font-extrabold tracking-tight tabular-nums leading-none text-[#FFFDD0]">
              {formatClock(displaySeconds)}
            </div>
          )}

          {focusSupportEnabled && bodyDoublingEnabled && (
            <div className="mt-4 inline-flex flex-wrap items-center justify-center gap-3 rounded-[18px] border-2 border-[#FFFDD0]/35 bg-white/10 px-4 py-2.5">
              <span className="inline-flex items-center gap-2 text-[0.875rem] font-bold">
                <span className="w-3 h-3 rounded-full bg-[#CAD183] animate-pulse" />
                <span>companion studying quietly beside you</span>
              </span>
              {onChangeAmbientSound && (
                <div className="flex items-center gap-1.5">
                  {(['off', 'rain', 'brown', 'hum'] as const).map((snd) => (
                    <button
                      key={snd}
                      type="button"
                      onClick={() => onChangeAmbientSound(snd)}
                      className={`px-2.5 py-1 rounded-[10px] border text-[0.75rem] font-bold cursor-pointer ${
                        ambientSound === snd
                          ? 'bg-[#FEFFAF] text-[#3F292B] border-[#3F292B]'
                          : 'border-[#FFFDD0]/35 text-[#FFFDD0] hover:bg-white/15'
                      }`}
                    >
                      {snd}
                    </button>
                  ))}
                </div>
              )}
              {onOpenQuietRooms && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMinimize();
                    onOpenQuietRooms();
                  }}
                  className="underline text-[0.8125rem] font-bold text-[#FEFFAF] cursor-pointer"
                >
                  quiet rooms →
                </button>
              )}
            </div>
          )}

          <p className="font-mono-label text-[0.875rem] sm:text-[1rem] text-[#FFBDC5] mt-3 inline-flex items-center justify-center gap-1.5">
            {phase === 'idle' ? (
              mode === 'timer'
                ? `ready for a ${focusMinutes}-minute deep focus sprint`
                : 'stopwatch mode — counts up until you stop'
            ) : phase === 'break_prompt' ? (
              `great work! take a ${breakMinutes}-minute break?`
            ) : phase === 'break_running' || phase === 'break_paused' ? (
              <>
                <span>rest your eyes, grab water, stretch</span>
                <Emoji name="droplet" size={18} />
              </>
            ) : (
              'keep this tab open — timer stays accurate even in background'
            )}
          </p>
        </div>

        {(phase === 'break_prompt' ||
          phase === 'break_running' ||
          phase === 'break_paused') &&
          breakQuote?.quote && (
            <div
              className="max-w-lg mx-auto rounded-[24px] border-2 border-[#000000] shadow-[4px_4px_0_#000000] p-5 text-left space-y-2"
              style={{
                backgroundColor: breakQuote.quote.bgHex,
                color: breakQuote.quote.textColor,
                fontFamily:
                  TASK_FONTS.find((f) => f.id === breakQuote.quote?.font)?.cssFamily ||
                  "'Plus Jakarta Sans', sans-serif",
              }}
            >
              <div className="flex items-center justify-between font-mono-label text-[0.8125rem] font-medium opacity-85">
                <span className="inline-flex items-center gap-1.5">
                  <Emoji name="speech" size={16} />
                  <span>hype wall · break boost</span>
                </span>
                {breakQuote.reasonLabel && <span>{breakQuote.reasonLabel}</span>}
              </div>
              <p className="text-[1.125rem] font-bold leading-snug">
                “{breakQuote.quote.text}”
              </p>
              {breakQuote.quote.author && (
                <p className="font-mono-label text-[0.8125rem] opacity-80">
                  — {breakQuote.quote.author}
                </p>
              )}
            </div>
          )}

        {/* Main Controls */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {phase === 'idle' && (
            <button
              type="button"
              onClick={onStartFocus}
              className="neo-btn bg-[#CDBDFF] text-[#3F292B] px-8 py-3.5 text-[1rem] font-extrabold cursor-pointer inline-flex items-center gap-2"
            >
              <Emoji name="rocket" size={20} />
              <span>start focus</span>
            </button>
          )}

          {phase === 'break_prompt' && (
            <>
              <button
                type="button"
                onClick={onStartBreak}
                className="neo-btn bg-[#CAD183] text-[#3F292B] px-6 py-3 text-[1rem] font-bold cursor-pointer inline-flex items-center gap-2"
              >
                <Emoji name="coffee" size={18} />
                <span>start {breakMinutes}m break</span>
              </button>
              <button
                type="button"
                onClick={onSkipBreak}
                className="neo-btn bg-white text-[#3F292B] px-6 py-3 text-[1rem] font-bold cursor-pointer"
              >
                done for now
              </button>
            </>
          )}

          {(phase === 'running' || phase === 'break_running') && (
            <button
              type="button"
              onClick={onPauseFocus}
              className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-6 py-3 text-[1rem] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
              <span>pause</span>
            </button>
          )}

          {(phase === 'paused' || phase === 'break_paused') && (
            <button
              type="button"
              onClick={onResumeFocus}
              className="neo-btn bg-[#CAD183] text-[#3F292B] px-6 py-3 text-[1rem] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>resume</span>
            </button>
          )}

          {isRunning && (
            <button
              type="button"
              onClick={() => void onStopAndSave()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-3 text-[1rem] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              <span>{mode === 'stopwatch' ? 'stop & save session' : 'end & save'}</span>
            </button>
          )}

          {(phase === 'break_running' || phase === 'break_paused') && (
            <button
              type="button"
              onClick={onSkipBreak}
              className="neo-btn bg-white text-[#3F292B] px-6 py-3 text-[1rem] font-bold cursor-pointer"
            >
              end break
            </button>
          )}
        </div>
      </div>

      {/* Bottom: Distraction Blocker Commitment Card */}
      <div className="max-w-2xl w-full mx-auto bg-[#FFFDD0] text-[#3F292B] border-2 border-[#000000] rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#670626]" />
            <h3 className="font-display text-[1.125rem] font-bold inline-flex items-center gap-2">
              <Emoji name="prohibited" size={20} />
              <span>stay away from</span>
            </h3>
          </div>
          <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/75">
            commitment list · saved to your profile
          </span>
        </div>

        <p className="text-[0.875rem] font-medium text-[#3F292B]/80">
          honest note: a web app cannot block other apps or sites on your device—use this lock
          screen as your commitment check to stay off your distraction list.
        </p>

        {distractions.length === 0 ? (
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80 py-1">
            no distracting sites/apps listed yet — add the ones that steal your focus below.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {distractions.map((item) => (
              <span
                key={item.id}
                className="neo-pill bg-[#FFBDC5] text-[#3F292B] pl-3 pr-1.5 py-1 inline-flex items-center gap-1.5"
              >
                <Emoji name="prohibited" size={16} />
                <span>{item.label}</span>
                <button
                  type="button"
                  onClick={() => void onDeleteDistraction(item.id)}
                  aria-label={`remove ${item.label}`}
                  className="w-6 h-6 rounded-full hover:bg-[#3F292B]/15 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        <form onSubmit={handleAddSite} className="flex items-center gap-2">
          <input
            type="text"
            value={newSite}
            onChange={(e) => setNewSite(e.target.value)}
            placeholder="e.g. instagram.com, youtube shorts, discord..."
            maxLength={80}
            className="neo-input flex-1 min-h-[44px] px-3.5 bg-white text-[0.875rem] sm:text-[1rem] font-semibold text-[#3F292B]"
          />
          <button
            type="submit"
            disabled={!newSite.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>add</span>
          </button>
        </form>
      </div>

      {/* Exit Confirmation Overlay */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="neo-card max-w-sm w-full p-6 text-center space-y-4">
            <div className="flex justify-center">
              <Emoji name="eyes" size={56} />
            </div>
            <h3 className="font-display text-[1.25rem] font-bold text-[#3F292B]">
              wait — break your focus lock?
            </h3>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/80">
              you committed to staying off {distractions.length > 0 ? distractions.map((d) => d.label).slice(0, 3).join(', ') : 'distractions'}. stay locked in or end &amp; save your progress so far.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-2.5 text-[1rem] font-bold cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Emoji name="muscle" size={20} />
                <span>stay locked in</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExit(false);
                  void onStopAndSave();
                }}
                className="neo-btn w-full bg-white text-[#3F292B] py-2.5 text-[0.875rem] font-bold cursor-pointer"
              >
                exit &amp; save session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
