import React, { useEffect, useState } from 'react';
import { Emoji, type EmojiName } from '../../components/Emoji';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import {
  TASK_FONTS,
  type FutureNote,
  type SnoozeOption,
  type StuckReason,
  type TaskItem,
} from '../../types';
import type { ContextQuotePick } from '../hypeWall/hypePacks';

interface SnoozeModalProps {
  task: TaskItem | null;
  generalNotes: FutureNote[];
  hypeQuote?: ContextQuotePick;
  onClose: () => void;
  onConfirmSnooze: (
    task: TaskItem,
    option: SnoozeOption,
    stuckReason: StuckReason | null,
    stuckNote: string | null
  ) => Promise<void>;
}

const SNOOZE_OPTIONS: { id: SnoozeOption; emoji: EmojiName; label: string; hint: string }[] = [
  { id: '1h', emoji: 'alarm', label: '1 hour', hint: 'quick breather' },
  { id: 'tonight', emoji: 'moon', label: 'tonight', hint: '9:00 pm today' },
  { id: 'tomorrow', emoji: 'sun', label: 'tomorrow', hint: '9:00 am next day' },
];

const STUCK_REASONS: { id: StuckReason; emoji: EmojiName; label: string }[] = [
  { id: 'too_big', emoji: 'elephant', label: 'too big' },
  { id: 'unclear', emoji: 'fog', label: 'unclear' },
  { id: 'boring', emoji: 'yawn', label: 'boring' },
  { id: 'other', emoji: 'thought', label: 'other' },
];

export const SnoozeModal: React.FC<SnoozeModalProps> = ({
  task,
  generalNotes,
  hypeQuote,
  onClose,
  onConfirmSnooze,
}) => {
  const [acknowledgedNote, setAcknowledgedNote] = useState(false);
  const [option, setOption] = useState<SnoozeOption>('1h');
  const [stuckReason, setStuckReason] = useState<StuckReason | null>(null);
  const [stuckNote, setStuckNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!task) return;
    if (hypeQuote?.quote?.font) ensureFontsLoaded([hypeQuote.quote.font]);
    setAcknowledgedNote(false);
    setOption('1h');
    setStuckReason(null);
    setStuckNote('');
    setError(null);
  }, [task, hypeQuote?.quote?.font]);

  if (!task) return null;

  const taskSpecificNote =
    task.futureNote?.trim() ||
    generalNotes.find((n) => n.taskId === task.id)?.message ||
    generalNotes[0]?.message ||
    null;

  const needsPromisePopup = Boolean(taskSpecificNote) && !acknowledgedNote;
  const nextSnoozeCount = task.snoozeCount + 1;
  const needsStuckReflection = nextSnoozeCount >= 3;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (needsStuckReflection && !stuckReason) {
      setError('tell us why you are stuck first');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onConfirmSnooze(
        task,
        option,
        needsStuckReflection ? stuckReason : null,
        needsStuckReflection && stuckNote.trim() ? stuckNote.trim() : null
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not snooze task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="snooze task"
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[4px_4px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {needsPromisePopup ? (
          <div className="space-y-4 text-center py-2">
            <span className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3.5 py-1 inline-flex items-center gap-1.5">
              <Emoji name="love-letter" size={16} />
              <span>future-you note</span>
            </span>

            <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center justify-center gap-2">
              <span>bro you promised</span>
              <Emoji name="cry" size={26} />
            </h2>

            <div className="bg-[#FEFFAF] border-2 border-[#3F292B] rounded-[20px] p-5 shadow-[4px_4px_0_#3F292B] -rotate-1">
              <p className="font-hand text-[1.625rem] font-bold text-[#3F292B] leading-snug break-words">
                &ldquo;{taskSpecificNote}&rdquo;
              </p>
            </div>

            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80">
              task: <span className="font-bold">{task.title}</span>
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 px-4 text-[1rem] font-bold cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Emoji name="muscle" size={20} />
                <span>okay, i&apos;ll do it now</span>
              </button>
              <button
                type="button"
                onClick={() => setAcknowledgedNote(true)}
                className="neo-btn w-full bg-white text-[#3F292B] py-2.5 px-4 text-[0.875rem] font-bold cursor-pointer hover:bg-[#FFBDC5] inline-flex items-center justify-center gap-2"
              >
                <Emoji name="sleep" size={18} />
                <span>still snooze anyway</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="sleep" size={22} />
                  <span>snooze task</span>
                </h2>
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-0.5">
                  snooze #{nextSnoozeCount} · {task.title}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="close snooze modal"
                className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {hypeQuote?.quote && (
              <div
                className="rounded-[18px] border-2 border-[#3F292B] shadow-[4px_4px_0_#3F292B] p-4 space-y-1.5"
                style={{
                  backgroundColor: hypeQuote.quote.bgHex,
                  color: hypeQuote.quote.textColor,
                  fontFamily:
                    TASK_FONTS.find((f) => f.id === hypeQuote.quote?.font)?.cssFamily ||
                    "'Plus Jakarta Sans', sans-serif",
                }}
              >
                <p className="font-mono-label text-[0.8125rem] font-medium opacity-85 inline-flex items-center gap-1.5">
                  <Emoji name="speech" size={16} />
                  <span>hype wall reminder</span>
                </p>
                <p className="text-[1rem] font-bold leading-snug">
                  “{hypeQuote.quote.text}”
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {SNOOZE_OPTIONS.map((opt) => {
                const active = option === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOption(opt.id)}
                    className={`min-h-[78px] p-2.5 rounded-[16px] border-2 border-[#3F292B] text-center flex flex-col items-center justify-center gap-1 cursor-pointer transition-all duration-150 ${
                      active
                        ? 'bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] -translate-y-0.5'
                        : 'bg-white hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <Emoji name={opt.emoji} size={22} />
                    <span className="text-[0.875rem] font-bold text-[#3F292B]">{opt.label}</span>
                    <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 leading-tight">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {needsStuckReflection && (
              <div className="bg-[#FFBDC5] border-2 border-[#3F292B] rounded-[20px] p-4 space-y-3">
                <div>
                  <span className="font-mono-label text-[0.8125rem] font-medium text-[#670626]">
                    snoozed {nextSnoozeCount}x
                  </span>
                  <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2 mt-0.5">
                    <Emoji name="thinking" size={20} />
                    <span>why are you stuck?</span>
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {STUCK_REASONS.map((r) => {
                    const active = stuckReason === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setStuckReason(r.id)}
                        className={`min-h-[44px] px-3 rounded-[14px] border-2 border-[#3F292B] text-[0.875rem] font-bold flex items-center gap-2 cursor-pointer ${
                          active
                            ? 'bg-[#3F292B] text-[#FFFDD0]'
                            : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        <Emoji name={r.emoji} size={18} />
                        <span>{r.label}</span>
                      </button>
                    );
                  })}
                </div>

                {stuckReason === 'other' && (
                  <input
                    type="text"
                    value={stuckNote}
                    onChange={(e) => setStuckNote(e.target.value)}
                    placeholder="what's holding you back?"
                    maxLength={200}
                    className="neo-input w-full min-h-[44px] px-3.5 bg-white text-[0.875rem] font-semibold text-[#3F292B]"
                  />
                )}
              </div>
            )}

            {error && (
              <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[0.875rem] font-bold text-[#3F292B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 text-[1rem] font-bold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <Emoji name="sleep" size={18} />
              <span>{saving ? 'snoozing...' : `confirm snooze (${option})`}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
