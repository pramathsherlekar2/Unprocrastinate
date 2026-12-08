import React, { useMemo, useState } from 'react';
import { Search, Trash2, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { SkeletonCard } from '../../components/Skeleton';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { fuzzyMatch } from '../../lib/fuzzySearch';
import type { FutureNote } from '../../types';

interface FutureNotesCardProps {
  notes: FutureNote[];
  loading: boolean;
  ttsRate?: number;
  onAddNote: (message: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export const FutureNotesCard: React.FC<FutureNotesCardProps> = ({
  notes,
  loading,
  ttsRate = 1,
  onAddNote,
  onDeleteNote,
}) => {
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleNotes = useMemo(
    () =>
      searchQuery.trim()
        ? notes.filter((n) => fuzzyMatch(searchQuery, n.message))
        : notes,
    [notes, searchQuery]
  );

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
          className="neo-input flex-1 min-w-0 min-h-[44px] px-3.5 bg-white font-hand text-[1.25rem] font-bold text-[#3F292B] placeholder:text-[#3F292B]/65"
        />
        <VoiceMicButton
          compact
          ariaLabel="dictate future-you note"
          onTranscript={(spoken) => {
            setMessage((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
            if (error) setError(null);
          }}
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

      {notes.length > 2 && (
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#3F292B]/65 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="search notes (typos ok)..."
            aria-label="search future-you notes"
            className="neo-input w-full min-h-[38px] pl-8 pr-7 bg-white text-[0.8125rem] font-semibold text-[#3F292B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="clear note search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#3F292B]/70 hover:text-[#670626] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {loading ? (
        <SkeletonCard heightClass="h-14" className="bg-white/75" />
      ) : visibleNotes.length === 0 ? (
        <EmptyState
          compact
          emoji="love-letter"
          emojiSize={48}
          title={searchQuery.trim() ? 'no matching notes' : 'no future-you notes yet'}
          description={
            searchQuery.trim()
              ? 'try a different word or clear search.'
              : 'add one above or attach one to any task.'
          }
          className="bg-white/60"
        />
      ) : (
        <ul className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
          {visibleNotes.map((n) => (
            <li
              key={n.id}
              className="bg-white border-2 border-[#3F292B] rounded-[14px] px-3.5 py-2.5 flex items-start justify-between gap-2"
            >
              <p className="font-hand text-[1.25rem] font-bold text-[#3F292B] leading-snug break-words flex-1 min-w-0">
                &ldquo;{n.message}&rdquo;
              </p>
              <div className="flex items-center gap-0.5 shrink-0">
                <ReadAloudButton
                  compact
                  showSpeedSelector={false}
                  defaultRate={ttsRate}
                  id={`future-note-${n.id}`}
                  text={n.message}
                />
                <button
                  type="button"
                  onClick={() => void onDeleteNote(n.id)}
                  aria-label="delete future-you note"
                  className="w-8 h-8 rounded-lg hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

