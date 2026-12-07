import React, { useEffect, useState } from 'react';
import { Award, ExternalLink, Upload } from 'lucide-react';
import type { CalendarEvent, EventOutcome } from '../../types';

interface EventOutcomeModalProps {
  event: CalendarEvent | null;
  onClose: () => void;
  onSaveOutcome: (
    event: CalendarEvent,
    outcome: EventOutcome,
    outcomeNotes: string,
    certificateFile?: File | null
  ) => Promise<void>;
}

const OUTCOMES: { id: EventOutcome; emoji: string; label: string; bgHex: string }[] = [
  { id: 'attended', emoji: '🙌', label: 'attended', bgHex: '#FEFFAF' },
  { id: 'won', emoji: '🏆', label: 'won / placed', bgHex: '#CDBDFF' },
  { id: 'certificate', emoji: '📜', label: 'got certificate', bgHex: '#CAD183' },
];

export const EventOutcomeModal: React.FC<EventOutcomeModalProps> = ({
  event,
  onClose,
  onSaveOutcome,
}) => {
  const [outcome, setOutcome] = useState<EventOutcome>('attended');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!event) return;
    setOutcome(event.outcome === 'none' ? 'attended' : event.outcome);
    setNotes(event.outcomeNotes ?? '');
    setFile(null);
    setError(null);
  }, [event]);

  if (!event) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSaveOutcome(event, outcome, notes, file);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'could not save outcome';
      if (msg.includes('storage/')) {
        setError(
          `certificate upload failed (${msg}). check that Firebase Storage is enabled in your Firebase Console, or save without a file.`
        );
      } else {
        setError(msg);
      }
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
      aria-label="log event outcome"
    >
      <div
        className="bg-[#FFFDD0] border-t-[3px] sm:border-[3px] border-[#3F292B] rounded-t-[28px] sm:rounded-[28px] shadow-[6px_6px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-[#3F292B]">🏆 log outcome</h2>
            <p className="font-mono-label text-[11px] text-[#3F292B]/70 mt-0.5 truncate max-w-[260px]">
              {event.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close outcome modal"
            className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {OUTCOMES.map((item) => {
              const active = outcome === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setOutcome(item.id)}
                  className={`min-h-[68px] p-2 rounded-2xl border-2 border-[#3F292B] flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform ${
                    active ? 'shadow-[3px_3px_0_#3F292B] -translate-y-0.5' : 'bg-white'
                  }`}
                  style={active ? { backgroundColor: item.bgHex } : undefined}
                >
                  <span className="text-xl">{item.emoji}</span>
                  <span className="font-mono-label text-[10px] font-bold text-[#3F292B]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="outcome-notes" className="block font-mono-label text-xs font-bold mb-1">
              highlights / placement / reflection (optional)
            </label>
            <textarea
              id="outcome-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. top 5 finalist! built AI study buddy with team."
              maxLength={500}
              className="w-full p-3 rounded-2xl border-2 border-[#3F292B] bg-white text-xs sm:text-sm font-semibold"
            />
          </div>

          <div className="bg-white border-2 border-[#3F292B] rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-label text-xs font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#670626]" />
                <span>certificate upload (Firebase Storage)</span>
              </span>
            </div>

            {event.certificateUrl && (
              <a
                href={event.certificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1.5"
              >
                <span>📎 {event.certificateName || 'view uploaded certificate'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            <label className="flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl border-2 border-dashed border-[#3F292B]/50 bg-[#FFFDD0]/60 text-xs font-bold cursor-pointer hover:bg-[#FEFFAF]">
              <Upload className="w-4 h-4" />
              <span className="truncate">
                {file ? file.name : 'upload certificate (PDF, PNG, JPG)'}
              </span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-2xl border-2 border-[#3F292B] bg-[#FFBDC5] text-xs font-bold text-[#3F292B]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 text-sm font-extrabold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'saving...' : 'save outcome ✨'}
          </button>
        </form>
      </div>
    </div>
  );
};
