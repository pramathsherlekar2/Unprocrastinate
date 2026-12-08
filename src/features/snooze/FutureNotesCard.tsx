import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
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
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!message.trim()) {
      setError('write a short promise to future-you first.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onAddNote(message.trim());
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label="future-you messages"
      className="neo-card bg-[#FEFFAF] p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="love-letter" size={22} />
          <span>future-you notes</span>
        </h2>
        <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 tabular-nums">
          {notes.length} saved
        </span>
      </div>

      <p className="text-[0.875rem] font-medium text-[#3F292B]/80 inline-flex flex-wrap items-center gap-1.5">
        <span>write a promise to future-you. if you try to snooze a task, this pops up first</span>
        <Emoji name="eyes" size={18} />
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex items-center gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (error) setError(null);
          }}
          placeholder="e.g. bro don't skip tonight"
          maxLength={280}
          aria-label="note to future-you"
          className="neo-input flex-1 min-h-[44px] px-3.5 bg-white font-hand text-[1.25rem] font-bold text-[#3F292B] placeholder:text-[#3F292B]/65"
        />
        <button
          type="submit"
          disabled={saving}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'saving...' : 'save'}
        </button>
      </form>
      {error && (
        <p role="alert" className="text-[0.8125rem] font-bold text-[#670626]">
          {error}
        </p>
      )}

      {loading ? (
        <SkeletonCard heightClass="h-14" className="bg-white/75" />
      ) : notes.length === 0 ? (
        <EmptyState
          compact
          emoji="love-letter"
          emojiSize={48}
          title="no future-you notes yet"
          description="add one above or attach one to any task."
          className="bg-white/60"
        />
      ) : (
        <ul className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
          {notes.map((n) => (
            <li
              key={n.id}
              className="bg-white border-2 border-[#3F292B] rounded-[14px] px-3.5 py-2.5 flex items-start justify-between gap-2"
            >
              <p className="font-hand text-[1.25rem] font-bold text-[#3F292B] leading-snug break-words">
                &ldquo;{n.message}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => void onDeleteNote(n.id)}
                aria-label="delete future-you note"
                className="w-8 h-8 rounded-lg hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
