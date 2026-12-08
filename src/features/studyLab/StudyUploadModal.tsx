import React, { useRef, useState } from 'react';
import { FileUp, Loader2, Upload, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { CalendarEvent } from '../../types';
import { readFileAsBase64 } from '../sidekick/sidekickUtils';
import type { StudyFilePayload } from './useStudyLab';

interface StudyUploadModalProps {
  isOpen: boolean;
  events: CalendarEvent[];
  busy: boolean;
  error: string | null;
  onUpload: (params: {
    subjectHint: string;
    pastedText: string;
    file: StudyFilePayload | null;
    linkedEventId: string | null;
  }) => Promise<string | null>;
  onClose: () => void;
}

export const StudyUploadModal: React.FC<StudyUploadModalProps> = ({
  isOpen,
  events,
  busy,
  error,
  onUpload,
  onClose,
}) => {
  const [subjectHint, setSubjectHint] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [filePayload, setFilePayload] = useState<StudyFilePayload | null>(null);
  const [linkedEventId, setLinkedEventId] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const examEvents = events.filter(
    (e) => e.type === 'exam' || e.type === 'quiz' || e.type === 'hackathon'
  );

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 9 * 1024 * 1024) {
      setLocalError('file exceeds 9 MB limit — please choose a smaller file.');
      return;
    }
    try {
      const base64 = await readFileAsBase64(file);
      setFilePayload({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64: base64,
      });
    } catch {
      setLocalError('could not read the selected file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!filePayload && !pastedText.trim()) {
      setLocalError('upload a PDF, image, DOCX, PPTX, or paste text first.');
      return;
    }
    const createdId = await onUpload({
      subjectHint,
      pastedText,
      file: filePayload,
      linkedEventId: linkedEventId || null,
    });
    if (createdId) {
      setSubjectHint('');
      setPastedText('');
      setFilePayload(null);
      setLinkedEventId('');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="upload syllabus notes or slides"
        className="neo-card w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="test-tube" size={22} />
              <span>add syllabus, notes, or slides</span>
            </h2>
            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
              upload PDF, image, DOCX, PPTX, or paste text — Gemini organizes units &amp; topics.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close upload dialog"
            className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
              subject name (optional — Gemini can detect it)
            </label>
            <input
              type="text"
              value={subjectHint}
              onChange={(e) => setSubjectHint(e.target.value)}
              maxLength={120}
              placeholder="e.g. Database Management Systems"
              className="neo-input w-full px-3.5 py-2.5 text-[0.9375rem] font-medium text-[#3F292B]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
              link to an exam in event calendar (optional)
            </label>
            <select
              value={linkedEventId}
              onChange={(e) => setLinkedEventId(e.target.value)}
              className="neo-input w-full px-3.5 py-2.5 text-[0.9375rem] font-medium text-[#3F292B]"
            >
              <option value="">none right now</option>
              {examEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} (
                  {ev.startAt.toDate().toLocaleDateString('en-US', {
                    day: 'numeric',
                    month: 'short',
                  })}
                  )
                </option>
              ))}
            </select>
          </div>

          {/* File Drop / Pick */}
          <div className="space-y-1.5">
            <label className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
              upload PDF, image, DOCX, or PPTX
            </label>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.md,image/jpeg,image/png,image/webp,image/gif,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
              onChange={(e) => void handleFilePick(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-[18px] border-2 border-dashed border-[#3F292B] bg-[#FEFFAF]/75 hover:bg-[#CDBDFF]/50 p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileUp className="w-6 h-6 text-[#3F292B]" />
              <span className="text-[0.875rem] font-extrabold text-[#3F292B] inline-flex items-center gap-1.5">
                {filePayload ? (
                  <>
                    <Emoji name="paperclip" size={16} />
                    <span>{filePayload.name}</span>
                  </>
                ) : (
                  'click to choose PDF, PPTX, DOCX, or image'
                )}
              </span>
              <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                max 9 MB · parsed directly by server-side Gemini
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
              or paste syllabus / lecture notes
            </label>
            <textarea
              rows={5}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              maxLength={28000}
              placeholder="paste units, topics, or raw lecture notes here..."
              className="neo-input w-full px-3.5 py-2.5 text-[0.9375rem] text-[#3F292B]"
            />
          </div>

          {(localError || error) && (
            <div
              role="alert"
              className="rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] px-3.5 py-2.5 shadow-[3px_3px_0_#3F292B] text-[0.875rem] font-extrabold text-[#3F292B]"
            >
              {localError || error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold cursor-pointer"
            >
              cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.9375rem] font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>splitting syllabus…</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>parse &amp; save</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
