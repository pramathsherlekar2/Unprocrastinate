import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { TaskItem } from '../../types';

interface TinyStepStarterModalProps {
  task: TaskItem | null;
  onClose: () => void;
  onSuggestTinyStep: (title: string, quadrant?: string, futureNote?: string) => Promise<string>;
  onSwitchToFullFocus: (task: TaskItem) => void;
}

const STARTER_SECONDS = 120;

export const TinyStepStarterModal: React.FC<TinyStepStarterModalProps> = ({
  task,
  onClose,
  onSuggestTinyStep,
  onSwitchToFullFocus,
}) => {
  const [tinyStep, setTinyStep] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [phase, setPhase] = useState<'setup' | 'running' | 'done'>('setup');
  const [secondsLeft, setSecondsLeft] = useState(STARTER_SECONDS);

  useEffect(() => {
    if (!task) return;
    setTinyStep('');
    setSuggestError(null);
    setPhase('setup');
    setSecondsLeft(STARTER_SECONDS);
  }, [task]);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setPhase('done');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  if (!task) return null;

  const handleSuggest = async () => {
    setSuggesting(true);
    setSuggestError(null);
    try {
      const suggestion = await onSuggestTinyStep(task.title, task.quadrant, task.futureNote ?? undefined);
      setTinyStep(suggestion);
    } catch (err) {
      setSuggestError(err instanceof Error ? err.message : 'could not suggest right now');
    } finally {
      setSuggesting(false);
    }
  };

  const progress = Math.max(0, Math.min(1, secondsLeft / STARTER_SECONDS));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="tiny first step starter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="neo-card bg-[#FFFDD0] text-[#3F292B] w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
              <Emoji name="target" size={16} />
              <span>2-minute starter</span>
            </span>
            <h2 className="font-display text-[1.25rem] font-extrabold mt-2 leading-snug">
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close tiny starter"
            className="min-w-[44px] min-h-[44px] rounded-[12px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {phase === 'setup' && (
          <div className="space-y-3">
            <label
              htmlFor="tiny-step-input"
              className="block font-bold text-[0.9375rem] text-[#3F292B]"
            >
              what’s the tiniest first step you could do in 2 minutes?
            </label>
            <input
              id="tiny-step-input"
              type="text"
              value={tinyStep}
              onChange={(e) => setTinyStep(e.target.value)}
              placeholder="e.g. open the doc and write just the heading"
              maxLength={140}
              autoFocus
              className="neo-input w-full min-h-[46px] px-3.5 bg-white text-[0.9375rem] font-semibold text-[#3F292B]"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={suggesting}
                onClick={() => void handleSuggest()}
                className="min-h-[42px] px-3.5 rounded-[12px] border-2 border-[#3F292B] bg-[#CDBDFF] text-[#3F292B] font-bold text-[0.875rem] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{suggesting ? 'thinking...' : 'suggest one with AI'}</span>
              </button>
              {suggestError && (
                <p className="text-[0.8125rem] font-semibold text-[#670626] w-full">{suggestError}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPhase('running')}
              className="neo-btn w-full bg-[#004F49] text-[#FFFDD0] py-3 text-[1rem] font-extrabold cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Emoji name="stopwatch" size={20} />
              <span>start 2-minute starter timer</span>
            </button>
          </div>
        )}

        {phase === 'running' && (
          <div className="text-center space-y-4 py-2">
            {tinyStep.trim() && (
              <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 text-[0.9375rem] font-bold">
                tiny step: “{tinyStep.trim()}”
              </div>
            )}

            <div className="relative inline-flex items-center justify-center">
              <svg width="144" height="144" viewBox="0 0 144 144" aria-hidden="true">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="white"
                  stroke="#3F292B"
                  strokeOpacity="0.16"
                  strokeWidth="10"
                />
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  fill="none"
                  stroke="#004F49"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 72 72)"
                  className="transition-[stroke-dashoffset] duration-500"
                />
              </svg>
              <span className="absolute font-display text-[2rem] font-extrabold tabular-nums">
                {mins}:{String(secs).padStart(2, '0')}
              </span>
            </div>

            <p className="text-[0.875rem] font-medium text-[#3F292B]/80">
              you only promised 2 minutes — stopping after that is 100% okay.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPhase('done')}
                className="neo-btn bg-white text-[#3F292B] py-2.5 font-bold text-[0.875rem] cursor-pointer"
              >
                finished early
              </button>
              <button
                type="button"
                onClick={() => {
                  onSwitchToFullFocus(task);
                  onClose();
                }}
                className="neo-btn bg-[#670626] text-[#FFFDD0] py-2.5 font-bold text-[0.875rem] cursor-pointer"
              >
                keep going in focus →
              </button>
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className="text-center space-y-4 py-2">
            <div className="flex justify-center">
              <Emoji name="party" size={44} />
            </div>
            <h3 className="font-display text-[1.25rem] font-extrabold">
              you started — that was the hardest part!
            </h3>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/80">
              want to keep momentum going with a full focus sprint, or rest here?
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="neo-btn bg-white text-[#3F292B] py-2.5 font-bold text-[0.875rem] cursor-pointer"
              >
                done for now
              </button>
              <button
                type="button"
                onClick={() => {
                  onSwitchToFullFocus(task);
                  onClose();
                }}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] py-2.5 font-bold text-[0.875rem] cursor-pointer"
              >
                continue in focus →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
