import React, { useState } from 'react';
import { Lock, MailOpen, Plus, Trash2, X } from 'lucide-react';
import type { FutureSelfLetter } from '../../types';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { VoiceMicButton } from '../../components/VoiceMicButton';

interface FutureLettersPanelProps {
  letters: FutureSelfLetter[];
  todayKey: string;
  onAddLetter: (input: {
    title: string;
    body: string;
    emoji: string;
    unlockDate: string;
  }) => Promise<string | null>;
  onMarkNotified: (letterId: string) => Promise<void>;
  onDeleteLetter: (letterId: string) => Promise<void>;
}

const LETTER_EMOJIS = ['💌', '🕊️', '🎓', '🌱', '✨', '🕯️'];

function daysBetween(fromKey: string, toKey: string): number {
  const a = new Date(`${fromKey}T00:00:00Z`).getTime();
  const b = new Date(`${toKey}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export const FutureLettersPanel: React.FC<FutureLettersPanelProps> = ({
  letters,
  todayKey,
  onAddLetter,
  onMarkNotified,
  onDeleteLetter,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [emoji, setEmoji] = useState('💌');
  const [unlockDate, setUnlockDate] = useState(todayKey);
  const [saving, setSaving] = useState(false);
  const [openedLetter, setOpenedLetter] = useState<FutureSelfLetter | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || !unlockDate) return;
    setSaving(true);
    try {
      await onAddLetter({
        title: title.trim(),
        body: body.trim(),
        emoji,
        unlockDate,
      });
      setTitle('');
      setBody('');
      setUnlockDate(todayKey);
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenLetter = async (letter: FutureSelfLetter) => {
    setOpenedLetter(letter);
    if (!letter.unlockedNotified) {
      await onMarkNotified(letter.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="neo-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 bg-[#FFBDC5]">
        <div>
          <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="love-letter" size={24} />
            <span>future self letters</span>
          </h2>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80 mt-1">
            seal a letter until your chosen date — unlocks automatically with a notification
          </p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{composerOpen ? 'close' : 'write future letter'}</span>
        </button>
      </div>

      {composerOpen && (
        <form onSubmit={handleSubmit} className="neo-card p-5 sm:p-6 space-y-4 bg-white">
          <div className="flex flex-wrap gap-2">
            {LETTER_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-11 h-11 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer transition-transform ${
                  emoji === em
                    ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] -translate-y-0.5'
                    : 'bg-white hover:bg-[#FFFDD0]'
                }`}
              >
                <Emoji emoji={em} size={22} />
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                letter title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={160}
                placeholder="e.g. open after finals week"
                className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
              />
            </div>

            <div>
              <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                unlock date
              </label>
              <input
                type="date"
                value={unlockDate}
                min={todayKey}
                onChange={(e) => setUnlockDate(e.target.value)}
                required
                className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B]">
                your message to future you
              </label>
              <VoiceMicButton
                compact
                ariaLabel="dictate future letter"
                onTranscript={(spoken) =>
                  setBody((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
            </div>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              rows={5}
              maxLength={6000}
              placeholder="hey future me, remember why we started this..."
              className="neo-input w-full p-4 bg-[#FFFDD0]/50 text-[1rem] font-medium text-[#3F292B] leading-relaxed"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !title.trim() || !body.trim()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Emoji name="lock" size={18} />
              <span>{saving ? 'sealing...' : `seal until ${unlockDate}`}</span>
            </button>
          </div>
        </form>
      )}

      {letters.length === 0 ? (
        <EmptyState
          emoji="love-letter"
          emojiSize={64}
          title="no time-locked letters yet — write to future you"
          description="seal a letter for after exams, your birthday, or end of semester — it stays locked until that exact day and notifies you when it opens."
          ctaLabel="write your first letter"
          onCta={() => setComposerOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {letters.map((letter) => {
            const isUnlocked = letter.unlockDate <= todayKey;
            const daysLeft = daysBetween(todayKey, letter.unlockDate);

            return (
              <div
                key={letter.id}
                className={`neo-card p-5 sm:p-6 space-y-4 ${
                  isUnlocked ? 'bg-[#FEFFAF]' : 'bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`neo-pill px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1.5 ${
                        isUnlocked
                          ? 'bg-[#004F49] text-[#FFFDD0]'
                          : 'bg-[#3F292B] text-[#FFFDD0]'
                      }`}
                    >
                      {isUnlocked ? (
                        <>
                          <MailOpen className="w-3.5 h-3.5" />
                          <span>unlocked!</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>sealed · {daysLeft}d left</span>
                        </>
                      )}
                    </span>
                    <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] mt-2.5 flex items-center gap-2">
                      <Emoji emoji={letter.emoji} size={22} />
                      <span>{letter.title}</span>
                    </h3>
                    <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
                      unlocks {letter.unlockDate}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteLetter(letter.id)}
                    aria-label="delete letter"
                    className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5] shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => void handleOpenLetter(letter)}
                    className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-2.5 px-4 text-[0.875rem] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Emoji name="love-letter" size={18} />
                    <span>open &amp; read letter</span>
                  </button>
                ) : (
                  <div className="rounded-[18px] border-2 border-dashed border-[#3F292B]/40 bg-[#FFFDD0] p-3.5 text-center font-mono-label text-[0.875rem] text-[#3F292B]/75 inline-flex items-center justify-center gap-2 w-full">
                    <Emoji name="lock" size={16} />
                    <span>wax sealed until {letter.unlockDate}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Letter Reading Modal */}
      {openedLetter && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/65 flex items-center justify-center p-4"
          onClick={() => setOpenedLetter(null)}
          role="dialog"
          aria-modal="true"
          aria-label="future self letter"
        >
          <div
            className="neo-card bg-[#FFFDD0] max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1.5">
                  <Emoji name="love-letter" size={16} />
                  <span>unlocked {openedLetter.unlockDate}</span>
                </span>
                <h3 className="font-display text-[1.375rem] font-bold text-[#3F292B] mt-2.5 flex items-center gap-2">
                  <Emoji emoji={openedLetter.emoji} size={24} />
                  <span>{openedLetter.title}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenedLetter(null)}
                aria-label="close letter"
                className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-[20px] border-2 border-[#3F292B] bg-white p-5 whitespace-pre-wrap text-[1rem] font-medium leading-[1.65] text-[#3F292B]">
              {openedLetter.body}
            </div>
            <p className="font-hand text-[1.5rem] text-[#670626] font-bold text-right">
              — with love from past you
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
