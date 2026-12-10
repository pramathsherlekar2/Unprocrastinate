import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type {
  StudyCheatSheet,
  StudyFlashcard,
  StudyMockTest,
  StudyPracticeSet,
  StudyQuizSet,
  StudySubject,
} from '../../types';
import {
  buildPrintableHtml,
  canShareFiles,
  cheatSheetToMarkdown,
  copyText,
  downloadText,
  flashcardsToAnki,
  flashcardsToCsv,
  flashcardsToMarkdown,
  mockToMarkdown,
  openPrintable,
  practiceToMarkdown,
  quizToMarkdown,
  safeFileName,
  shareText,
  type ExportKind,
} from './studyExport';

interface StudyExportModalProps {
  isOpen: boolean;
  initialKind: ExportKind;
  subject: StudySubject;
  flashcards: StudyFlashcard[];
  quizzes: StudyQuizSet[];
  practiceSets: StudyPracticeSet[];
  notes: StudyCheatSheet[];
  mockTests: StudyMockTest[];
  onClose: () => void;
}

const KINDS: { id: ExportKind; label: string; emoji: string }[] = [
  { id: 'flashcards', label: 'flashcards', emoji: '🃏' },
  { id: 'quiz', label: 'quiz', emoji: '❓' },
  { id: 'practice', label: '2/5/10m', emoji: '✍️' },
  { id: 'notes', label: 'cheat sheet', emoji: '📝' },
  { id: 'mock', label: 'mock test', emoji: '🎯' },
];

const ALL_CARDS = '__all__';

function tsMs(t: { toMillis?: () => number } | null | undefined): number {
  try {
    return t?.toMillis?.() ?? 0;
  } catch {
    return 0;
  }
}

export const StudyExportModal: React.FC<StudyExportModalProps> = ({
  isOpen,
  initialKind,
  subject,
  flashcards,
  quizzes,
  practiceSets,
  notes,
  mockTests,
  onClose,
}) => {
  const [kind, setKind] = useState<ExportKind>(initialKind);
  const [itemId, setItemId] = useState<string>('');
  const [withAnswers, setWithAnswers] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setKind(initialKind);
      setItemId('');
      setToast(null);
    }
  }, [isOpen, initialKind]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const subjectCards = useMemo(
    () => flashcards.filter((c) => c.subjectId === subject.id),
    [flashcards, subject.id]
  );
  const cardTopics = useMemo(() => {
    const m = new Map<string, number>();
    subjectCards.forEach((c) => m.set(c.topicTitle || 'general', (m.get(c.topicTitle || 'general') ?? 0) + 1));
    return [...m.entries()];
  }, [subjectCards]);

  const options = useMemo<{ id: string; label: string }[]>(() => {
    const byNewest = <T extends { createdAt: { toMillis?: () => number } | null }>(arr: T[]) =>
      [...arr].sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
    if (kind === 'flashcards') {
      return [
        { id: ALL_CARDS, label: `all cards (${subjectCards.length})` },
        ...cardTopics.map(([topic, n]) => ({ id: topic, label: `${topic} (${n})` })),
      ];
    }
    if (kind === 'quiz')
      return byNewest(quizzes.filter((q) => q.subjectId === subject.id)).map((q) => ({
        id: q.id,
        label: `${q.topicTitle} · ${q.questions.length} Qs · ${q.difficulty}`,
      }));
    if (kind === 'practice')
      return byNewest(practiceSets.filter((p) => p.subjectId === subject.id)).map((p) => ({
        id: p.id,
        label: `${p.topicTitle} · ${p.questions.length} Qs · ${p.difficulty}`,
      }));
    if (kind === 'notes')
      return byNewest(notes.filter((n) => n.subjectId === subject.id)).map((n) => ({ id: n.id, label: n.title }));
    return byNewest(mockTests.filter((m) => m.subjectId === subject.id)).map((m) => ({
      id: m.id,
      label: `${m.title} · ${m.durationMinutes} min · ${m.totalMarks} marks`,
    }));
  }, [kind, subjectCards.length, cardTopics, quizzes, practiceSets, notes, mockTests, subject.id]);

  const selectedId = options.some((o) => o.id === itemId) ? itemId : options[0]?.id ?? '';

  if (!isOpen) return null;

  const cardsToExport =
    selectedId === ALL_CARDS ? subjectCards : subjectCards.filter((c) => (c.topicTitle || 'general') === selectedId);
  const quiz = quizzes.find((q) => q.id === selectedId);
  const practice = practiceSets.find((p) => p.id === selectedId);
  const note = notes.find((n) => n.id === selectedId);
  const mock = mockTests.find((m) => m.id === selectedId);

  const title =
    kind === 'flashcards'
      ? `${subject.name} flashcards${selectedId !== ALL_CARDS && selectedId ? ` · ${selectedId}` : ''}`
      : kind === 'quiz'
      ? `${subject.name} quiz · ${quiz?.topicTitle ?? ''}`
      : kind === 'practice'
      ? `${subject.name} exam practice · ${practice?.topicTitle ?? ''}`
      : kind === 'notes'
      ? note?.title ?? `${subject.name} cheat sheet`
      : mock?.title ?? `${subject.name} mock test`;
  const base = safeFileName(title);
  const nothing =
    (kind === 'flashcards' && cardsToExport.length === 0) ||
    (kind === 'quiz' && !quiz) ||
    (kind === 'practice' && !practice) ||
    (kind === 'notes' && !note) ||
    (kind === 'mock' && !mock);
  const hasAnswerChoice = kind === 'quiz' || kind === 'practice' || kind === 'mock';

  const markdown = (): string => {
    if (kind === 'flashcards') return flashcardsToMarkdown(title, cardsToExport);
    if (kind === 'quiz' && quiz) return quizToMarkdown(title, quiz, withAnswers);
    if (kind === 'practice' && practice) return practiceToMarkdown(title, practice, withAnswers);
    if (kind === 'notes' && note) return cheatSheetToMarkdown(note);
    if (kind === 'mock' && mock) return mockToMarkdown(mock, withAnswers);
    return '';
  };

  const doPdf = () => {
    openPrintable(
      buildPrintableHtml({
        kind,
        title,
        subject: subject.name,
        withAnswers,
        flashcards: cardsToExport,
        quiz,
        practice,
        note,
        mock,
      })
    );
  };

  const btn =
    'neo-btn px-3.5 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#3F292B]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="export study material"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="neo-card bg-[#FFFDD0] w-full sm:max-w-[560px] max-h-[92dvh] overflow-y-auto p-5 space-y-4 rounded-b-none sm:rounded-b-[24px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">{subject.name}</p>
            <h2 className="font-display text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji emoji="📤" size={24} />
              export
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close export"
            className="w-11 h-11 shrink-0 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => {
                setKind(k.id);
                setItemId('');
              }}
              className={`neo-pill px-3 py-1.5 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                kind === k.id ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
              }`}
            >
              <Emoji emoji={k.emoji} size={15} />
              {k.label}
            </button>
          ))}
        </div>

        {options.length === 0 || (kind === 'flashcards' && subjectCards.length === 0) ? (
          <p className="rounded-[16px] border-2 border-dashed border-[#3F292B]/50 bg-white p-4 text-[0.9375rem] font-semibold text-[#3F292B]/80">
            nothing to export yet. generate some {KINDS.find((k) => k.id === kind)?.label} for {subject.name} first.
          </p>
        ) : (
          <>
            <label className="block space-y-1.5">
              <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">what to export</span>
              <select
                value={selectedId}
                onChange={(e) => setItemId(e.target.value)}
                className="neo-input w-full bg-white px-3 py-2.5 text-[0.9375rem] font-semibold text-[#3F292B]"
              >
                {options.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            {hasAnswerChoice && (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="answers">
                {[
                  { v: false, label: 'questions only (to practise)' },
                  { v: true, label: 'with answers & explanations' },
                ].map((o) => (
                  <button
                    key={String(o.v)}
                    type="button"
                    role="radio"
                    aria-checked={withAnswers === o.v}
                    onClick={() => setWithAnswers(o.v)}
                    className={`neo-pill px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer ${
                      withAnswers === o.v ? 'bg-[#670626] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button type="button" disabled={nothing} onClick={doPdf} className={`${btn} bg-[#670626] text-[#FFFDD0]`}>
                <Emoji emoji="🖨️" size={17} /> PDF / print
              </button>
              {kind === 'flashcards' && (
                <>
                  <button
                    type="button"
                    disabled={nothing}
                    onClick={() => downloadText(`${base}.csv`, flashcardsToCsv(cardsToExport), 'text/csv')}
                    className={`${btn} bg-white text-[#3F292B]`}
                  >
                    <Emoji emoji="📊" size={17} /> CSV (Quizlet, Sheets)
                  </button>
                  <button
                    type="button"
                    disabled={nothing}
                    onClick={() => downloadText(`${base} - Anki.txt`, flashcardsToAnki(cardsToExport))}
                    className={`${btn} bg-white text-[#3F292B]`}
                  >
                    <Emoji emoji="🧠" size={17} /> Anki (.txt)
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={nothing}
                onClick={() => downloadText(`${base}.md`, markdown(), 'text/markdown')}
                className={`${btn} bg-white text-[#3F292B]`}
              >
                <Emoji emoji="📄" size={17} /> Markdown / text
              </button>
              <button
                type="button"
                disabled={nothing}
                onClick={async () => setToast((await copyText(markdown())) ? 'copied ✓' : "couldn't copy on this device")}
                className={`${btn} bg-[#FEFFAF] text-[#3F292B]`}
              >
                <Emoji emoji="📋" size={17} /> copy
              </button>
              {canShareFiles() && (
                <button
                  type="button"
                  disabled={nothing}
                  onClick={() => void shareText(`${base}.txt`, markdown(), title)}
                  className={`${btn} bg-[#CDBDFF] text-[#3F292B]`}
                >
                  <Emoji emoji="📲" size={17} /> share
                </button>
              )}
            </div>
            <p className="text-[0.8125rem] font-medium text-[#3F292B]/70">
              PDF opens a print page — pick <b>Save as PDF</b>. Anki: File → Import. Quizlet: import → paste CSV, &ldquo;comma&rdquo; between term and definition.
            </p>
          </>
        )}

        {toast && (
          <p role="status" className="neo-pill inline-block bg-[#004F49] text-[#FFFDD0] px-3 py-1 text-[0.8125rem] font-bold">
            {toast}
          </p>
        )}
      </div>
    </div>
  );
};
