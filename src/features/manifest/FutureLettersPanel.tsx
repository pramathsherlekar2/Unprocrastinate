import React, { useState } from 'react';
import { Lock, MailOpen, Plus, Trash2 } from 'lucide-react';
import type { FutureSelfLetter } from '../../types';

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
    <div className="space-y-5">
      <div className="neo-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 bg-[#FFBDC5]">
        <div>
          <h2 className="text-xl font-extrabold text-[#3F292B]">💌 future self letters</h2>
          <p className="font-mono-label text-xs text-[#3F292B]/80 mt-0.5">
            seal a letter until your chosen date — unlocks automatically with a notification
          </p>
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen((v) => !v)}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{composerOpen ? 'close' : 'write future letter'}</span>
        </button>
      </div>

      {composerOpen && (
        <form onSubmit={handleSubmit} className="neo-card p-5 space-y-4 bg-white">
          <div className="flex flex-wrap gap-2">
            {LETTER_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-10 h-10 rounded-xl border-2 border-[#3F292B] text-lg cursor-pointer ${
                  emoji === em ? 'bg-[#FEFFAF]' : 'bg-white'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                letter title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={160}
                placeholder="e.g. open after finals week"
                className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
              />
            </div>

            <div>
              <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                unlock date
              </label>
              <input
                type="date"
                value={unlockDate}
                min={todayKey}
                onChange={(e) => setUnlockDate(e.target.value)}
                required
                className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
              />
            </div>
          </div>

          <div>
            <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
              your message to future you
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              rows={5}
              maxLength={6000}
              placeholder="hey future me, remember why we started this..."
              className="w-full p-3.5 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-medium text-[#3F292B] leading-relaxed"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !title.trim() || !body.trim()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'sealing...' : `🔒 seal until ${unlockDate}`}
            </button>
          </div>
        </form>
      )}

      {letters.length === 0 ? (
        <div className="neo-card p-8 text-center space-y-3">
          <div className="text-4xl">💌</div>
          <h3 className="text-xl font-extrabold text-[#3F292B]">
            no time-locked letters yet ✨ write to future you
          </h3>
          <p className="text-sm text-[#3F292B]/75 max-w-md mx-auto">
            seal a letter for after exams, your birthday, or end of semester — it stays locked
            until that exact day and notifies you when it opens.
          </p>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>write your first letter</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {letters.map((letter) => {
            const isUnlocked = letter.unlockDate <= todayKey;
            const daysLeft = daysBetween(todayKey, letter.unlockDate);

            return (
              <div
                key={letter.id}
                className={`neo-card p-5 space-y-3 ${
                  isUnlocked ? 'bg-[#FEFFAF]' : 'bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`neo-pill px-2.5 py-0.5 text-[10px] inline-flex items-center gap-1 ${
                        isUnlocked
                          ? 'bg-[#004F49] text-[#FFFDD0]'
                          : 'bg-[#3F292B] text-[#FFFDD0]'
                      }`}
                    >
                      {isUnlocked ? (
                        <>
                          <MailOpen className="w-3 h-3" />
                          <span>unlocked!</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>sealed · {daysLeft}d left</span>
                        </>
                      )}
                    </span>
                    <h3 className="text-lg font-extrabold text-[#3F292B] mt-2">
                      {letter.emoji} {letter.title}
                    </h3>
                    <p className="font-mono-label text-[11px] text-[#3F292B]/70 mt-0.5">
                      unlocks {letter.unlockDate}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onDeleteLetter(letter.id)}
                    aria-label="delete letter"
                    className="w-8 h-8 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => void handleOpenLetter(letter)}
                    className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-2.5 text-sm font-extrabold cursor-pointer"
                  >
                    💌 open &amp; read letter
                  </button>
                ) : (
                  <div className="rounded-xl border-2 border-dashed border-[#3F292B]/40 bg-[#FFFDD0] p-3 text-center font-mono-label text-xs text-[#3F292B]/70">
                    🔒 wax sealed until {letter.unlockDate}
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
                <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 text-[11px]">
                  💌 unlocked {openedLetter.unlockDate}
                </span>
                <h3 className="text-2xl font-extrabold text-[#3F292B] mt-2">
                  {openedLetter.emoji} {openedLetter.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpenedLetter(null)}
                className="w-9 h-9 rounded-xl border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-2xl border-2 border-[#3F292B] bg-white p-4 sm:p-5 whitespace-pre-wrap text-sm sm:text-base font-medium leading-relaxed text-[#3F292B]">
              {openedLetter.body}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
