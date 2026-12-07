import React, { useEffect, useState } from 'react';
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

const SNOOZE_OPTIONS: { id: SnoozeOption; emoji: string; label: string; hint: string }[] = [
  { id: '1h', emoji: '⏰', label: '1 hour', hint: 'quick breather' },
  { id: 'tonight', emoji: '🌙', label: 'tonight', hint: '9:00 pm today' },
  { id: 'tomorrow', emoji: '☀️', label: 'tomorrow', hint: '9:00 am next day' },
];

const STUCK_REASONS: { id: StuckReason; emoji: string; label: string }[] = [
  { id: 'too_big', emoji: '🐘', label: 'too big' },
  { id: 'unclear', emoji: '🌫️', label: 'unclear' },
  { id: 'boring', emoji: '🥱', label: 'boring' },
  { id: 'other', emoji: '💭', label: 'other' },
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
    setAcknowledgedNote(false);
    setOption('1h');
    setStuckReason(null);
    setStuckNote('');
    setError(null);
  }, [task]);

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
      setError('tell us why you are stuck first 🤔');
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
        className="bg-[#FFFDD0] border-t-[3px] sm:border-[3px] border-[#3F292B] rounded-t-[28px] sm:rounded-[28px] shadow-[6px_6px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {needsPromisePopup ? (
          /* Future-You Sticker Pop-up ("bro you promised 😭") */
          <div className="space-y-4 text-center py-2">
            <span className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3.5 py-1 inline-block">
              💌 future-you note
            </span>

            <h2 className="text-2xl font-extrabold text-[#3F292B]">
              bro you promised 😭
            </h2>

            <div className="bg-[#FEFFAF] border-[3px] border-[#3F292B] rounded-2xl p-5 shadow-[5px_5px_0_#3F292B] -rotate-1">
              <p className="font-hand text-2xl font-bold text-[#3F292B] leading-snug break-words">
                &ldquo;{taskSpecificNote}&rdquo;
              </p>
            </div>

            <p className="font-mono-label text-xs text-[#3F292B]/75">
              task: <span className="font-bold">{task.title}</span>
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="neo-btn w-full bg-[#004F49] text-[#FFFDD0] py-3 px-4 text-sm font-extrabold cursor-pointer"
              >
                💪 okay, i&apos;ll do it now
              </button>
              <button
                type="button"
                onClick={() => setAcknowledgedNote(true)}
                className="neo-btn w-full bg-white text-[#3F292B] py-2.5 px-4 text-xs font-bold cursor-pointer hover:bg-[#FFBDC5]"
              >
                😴 still snooze anyway
              </button>
            </div>
          </div>
        ) : (
          /* Snooze Preset + 3+ Stuck Prompt */
          <form onSubmit={handleConfirm} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold text-[#3F292B]">😴 snooze task</h2>
                <p className="font-mono-label text-[11px] text-[#3F292B]/70 mt-0.5">
                  snooze #{nextSnoozeCount} · {task.title}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="close snooze modal"
                className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {hypeQuote?.quote && (
              <div
                className="rounded-2xl border-2 border-[#3F292B] shadow-[3px_3px_0_#3F292B] p-3.5 space-y-1"
                style={{
                  backgroundColor: hypeQuote.quote.bgHex,
                  color: hypeQuote.quote.textColor,
                  fontFamily:
                    TASK_FONTS.find((f) => f.id === hypeQuote.quote?.font)?.cssFamily ||
                    "'Bricolage Grotesque', sans-serif",
                }}
              >
                <p className="font-mono-label text-[10px] font-bold opacity-80">
                  💬 hype wall reminder
                </p>
                <p className="text-sm font-extrabold leading-snug">
                  “{hypeQuote.quote.text}”
                </p>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              {SNOOZE_OPTIONS.map((opt) => {
                const active = option === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOption(opt.id)}
                    className={`min-h-[68px] p-2.5 rounded-2xl border-2 border-[#3F292B] text-center flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform ${
                      active
                        ? 'bg-[#CDBDFF] shadow-[3px_3px_0_#3F292B] -translate-y-0.5'
                        : 'bg-white hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <span className="text-lg">{opt.emoji}</span>
                    <span className="text-xs font-extrabold text-[#3F292B]">{opt.label}</span>
                    <span className="font-mono-label text-[9px] text-[#3F292B]/70">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>

            {needsStuckReflection && (
              <div className="bg-[#FFBDC5] border-[2.5px] border-[#3F292B] rounded-2xl p-4 space-y-3">
                <div>
                  <span className="font-mono-label text-[10px] font-bold text-[#670626]">
                    snoozed {nextSnoozeCount}x
                  </span>
                  <h3 className="text-base font-extrabold text-[#3F292B]">
                    🤔 why are you stuck?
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
                        className={`min-h-[44px] px-3 rounded-xl border-2 border-[#3F292B] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-[#3F292B] text-[#FFFDD0]'
                            : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        <span>{r.emoji}</span>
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
                    className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-white text-xs font-bold text-[#3F292B]"
                  />
                )}
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-xl border-2 border-[#3F292B] bg-[#FFBDC5] text-xs font-bold text-[#3F292B]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 text-sm font-extrabold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'snoozing...' : `confirm snooze (${option}) 😴`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
