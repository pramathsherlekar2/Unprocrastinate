import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { FutureNote } from '../../types';

interface FutureNotesCardProps {
  notes: FutureNote[];
  loading: boolean;
  onAddNote: (message: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export const FutureNotesCard: React.FC<FutureNotesCardProps> = ({
  notes,
  loading,
  onAddNote,
  onDeleteNote,
}) => {
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || saving) return;
    setSaving(true);
    try {
      await onAddNote(message);
      setMessage('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="future-you messages"
      className="neo-card bg-[#FEFFAF] p-5 space-y-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-[#3F292B]">💌 future-you notes</h2>
        <span className="font-mono-label text-[10px] font-bold text-[#3F292B]/70 tabular-nums">
          {notes.length} saved
        </span>
      </div>

      <p className="text-xs font-semibold text-[#3F292B]/80">
        write a promise to future-you. if you try to snooze a task, this pops up first 👀
      </p>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. bro don't skip tonight 😭"
          maxLength={280}
          className="flex-1 min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-white font-hand text-base font-bold text-[#3F292B] placeholder:text-[#3F292B]/40"
        />
        <button
          type="submit"
          disabled={!message.trim() || saving}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-extrabold cursor-pointer disabled:opacity-50"
        >
          save
        </button>
      </form>

      {loading ? (
        <div className="h-12 rounded-xl border-2 border-[#3F292B]/25 bg-white/70 animate-pulse" />
      ) : notes.length === 0 ? (
        <p className="font-mono-label text-[11px] text-[#3F292B]/65 text-center py-2">
          no future-you notes yet ✨ add one above or attach one to any task
        </p>
      ) : (
        <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
          {notes.map((n) => (
            <li
              key={n.id}
              className="bg-white border-2 border-[#3F292B] rounded-xl px-3 py-2 flex items-start justify-between gap-2"
            >
              <p className="font-hand text-lg font-bold text-[#3F292B] leading-snug break-words">
                &ldquo;{n.message}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => void onDeleteNote(n.id)}
                aria-label="delete future-you note"
                className="w-7 h-7 rounded-lg hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
