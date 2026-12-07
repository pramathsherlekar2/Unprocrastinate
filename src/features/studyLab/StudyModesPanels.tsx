import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  Clock,
  FileUp,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  StudyCheatSheet,
  StudyDifficulty,
  StudyFlashcard,
  StudyMockTest,
  StudyPracticeSet,
  StudyPyqAnalysis,
  StudyQuizSet,
  StudySubject,
} from '../../types';
import { MarkdownContent } from '../sidekick/MarkdownContent';
import { readFileAsBase64 } from '../sidekick/sidekickUtils';
import { getWeakTopicsForSubject, type StudyFilePayload } from './useStudyLab';

interface AskSidekickButtonProps {
  prompt: string;
  onAskSidekick: (prompt: string) => void;
}

const AskSidekickButton: React.FC<AskSidekickButtonProps> = ({
  prompt,
  onAskSidekick,
}) => (
  <button
    type="button"
    onClick={() => onAskSidekick(prompt)}
    className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#F4A2D0]"
  >
    <Bot className="w-3 h-3" />
    <span>ask sidekick</span>
  </button>
);

/* ================= 1. SPACED-REPETITION FLASHCARDS ================= */
interface FlashcardsPanelProps {
  subject: StudySubject;
  unitId: string;
  topicId: string | null;
  topicLabel: string;
  difficulty: StudyDifficulty;
  cards: StudyFlashcard[];
  generating: boolean;
  onGenerate: () => Promise<string | null>;
  onRateCard: (card: StudyFlashcard, rating: 'hard' | 'good' | 'easy') => Promise<void>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onAskSidekick: (prompt: string) => void;
}

export const FlashcardsPanel: React.FC<FlashcardsPanelProps> = ({
  subject,
  unitId,
  topicId,
  topicLabel,
  difficulty,
  cards,
  generating,
  onGenerate,
  onRateCard,
  onDeleteCard,
  onAskSidekick,
}) => {
  const [flipped, setFlipped] = useState(false);

  const scopedCards = useMemo(() => {
    const filtered = cards.filter(
      (c) =>
        c.subjectId === subject.id &&
        c.unitId === unitId &&
        (!topicId || c.topicId === topicId)
    );
    // Prioritize due & hard cards first
    return [...filtered].sort((a, b) => {
      if (a.lastRated === 'hard' && b.lastRated !== 'hard') return -1;
      if (b.lastRated === 'hard' && a.lastRated !== 'hard') return 1;
      return a.dueAtMs - b.dueAtMs;
    });
  }, [cards, subject.id, unitId, topicId]);

  const nowMs = Date.now();
  const dueCards = scopedCards.filter((c) => c.dueAtMs <= nowMs);
  const activeCard = dueCards[0] ?? scopedCards[0] ?? null;

  useEffect(() => {
    setFlipped(false);
  }, [activeCard?.id]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-[#3F292B]">
            🃏 spaced-repetition flashcards
          </h3>
          <p className="font-mono-label text-[11px] text-[#3F292B]/70">
            scope: {topicLabel} · {dueCards.length} due / {scopedCards.length} total
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={() => void onGenerate()}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{generating ? 'generating…' : `generate ${difficulty} cards`}</span>
        </button>
      </div>

      {!activeCard ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-6 text-center space-y-2">
          <p className="text-sm font-extrabold text-[#3F292B]">
            no flashcards for {topicLabel} yet 🃏
          </p>
          <p className="text-xs text-[#3F292B]/75">
            generate 8 spaced-repetition cards from your uploaded syllabus. hard cards resurface more often!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="neo-card bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 text-[10px]">
                  {activeCard.topicTitle}
                </span>
                <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-2.5 py-0.5 text-[10px]">
                  {activeCard.difficulty}
                </span>
                {activeCard.lapses > 0 && (
                  <span className="neo-pill bg-[#FFBDC5] text-[#670626] px-2.5 py-0.5 text-[10px]">
                    🔥 hard repeat ({activeCard.lapses}×)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <AskSidekickButton
                  prompt={`explain this flashcard concept clearly and quiz me on it (${subject.name}):\nFront: ${activeCard.front}\nBack: ${activeCard.back}`}
                  onAskSidekick={onAskSidekick}
                />
                <button
                  type="button"
                  onClick={() => void onDeleteCard(activeCard.id)}
                  aria-label="delete flashcard"
                  className="w-7 h-7 rounded-lg hover:bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="w-full text-left rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0] p-5 min-h-[150px] flex flex-col justify-between cursor-pointer hover:bg-[#FEFFAF]/60 transition-colors"
            >
              <span className="font-mono-label text-[10px] font-bold text-[#3F292B]/65">
                {flipped ? 'answer (tap to flip back)' : 'question (tap to reveal answer)'}
              </span>
              <p className="text-base sm:text-lg font-extrabold text-[#3F292B] py-3 whitespace-pre-wrap">
                {flipped ? activeCard.back : activeCard.front}
              </p>
              <span className="font-mono-label text-[10px] text-[#3F292B]/65">
                interval: {activeCard.intervalDays === 0 ? 'due now' : `${activeCard.intervalDays}d`} · ease {activeCard.ease.toFixed(1)}
              </span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void onRateCard(activeCard, 'hard')}
                className="neo-btn bg-[#670626] text-[#FFFDD0] py-2.5 px-2 text-xs font-bold cursor-pointer"
              >
                😓 hard · repeat soon
              </button>
              <button
                type="button"
                onClick={() => void onRateCard(activeCard, 'good')}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] py-2.5 px-2 text-xs font-bold cursor-pointer"
              >
                👍 good · {activeCard.reps === 0 ? '1d' : `${Math.max(2, Math.round(activeCard.intervalDays * activeCard.ease))}d`}
              </button>
              <button
                type="button"
                onClick={() => void onRateCard(activeCard, 'easy')}
                className="neo-btn bg-[#CAD183] text-[#3F292B] py-2.5 px-2 text-xs font-bold cursor-pointer"
              >
                ⚡ easy · {Math.max(3, Math.round((activeCard.intervalDays || 1) * activeCard.ease * 1.4))}d
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ================= 2. MCQ QUIZ PANEL WITH WEAK TOPIC FOCUS ================= */
interface QuizPanelProps {
  subject: StudySubject;
  unitId: string;
  topicId: string | null;
  topicLabel: string;
  difficulty: StudyDifficulty;
  quizzes: StudyQuizSet[];
  generating: boolean;
  onGenerate: (focusWeakTopics: boolean) => Promise<string | null>;
  onAnswerQuestion: (quiz: StudyQuizSet, questionId: string, selectedIdx: number) => Promise<void>;
  onAskSidekick: (prompt: string) => void;
}

export const QuizPanel: React.FC<QuizPanelProps> = ({
  subject,
  unitId,
  topicLabel,
  difficulty,
  quizzes,
  generating,
  onGenerate,
  onAnswerQuestion,
  onAskSidekick,
}) => {
  const [focusWeak, setFocusWeak] = useState(false);
  const weakTopics = getWeakTopicsForSubject(subject);

  const subjectQuizzes = useMemo(
    () =>
      quizzes.filter(
        (q) => q.subjectId === subject.id && (q.unitId === unitId || q.focusedWeakTopics)
      ),
    [quizzes, subject.id, unitId]
  );

  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const activeQuiz =
    subjectQuizzes.find((q) => q.id === activeQuizId) ?? subjectQuizzes[0] ?? null;

  const handleGenerate = async () => {
    const id = await onGenerate(focusWeak);
    if (id) setActiveQuizId(id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-[#3F292B]">
            ❓ MCQ quiz &amp; instant explanations
          </h3>
          <p className="font-mono-label text-[11px] text-[#3F292B]/70">
            scope: {topicLabel} · real answers update weak-topic scores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {weakTopics.length > 0 && (
            <button
              type="button"
              onClick={() => setFocusWeak((v) => !v)}
              className={`neo-pill px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                focusWeak
                  ? 'bg-[#670626] text-[#FFFDD0]'
                  : 'bg-[#FFBDC5] text-[#3F292B]'
              }`}
            >
              🎯 {focusWeak ? 'focusing weak topics' : `target ${weakTopics.length} weak topics`}
            </button>
          )}
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{generating ? 'building quiz…' : `new ${difficulty} quiz`}</span>
          </button>
        </div>
      </div>

      {subjectQuizzes.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {subjectQuizzes.slice(0, 6).map((qz, i) => (
            <button
              key={qz.id}
              type="button"
              onClick={() => setActiveQuizId(qz.id)}
              className={`neo-pill px-3 py-1 text-[11px] cursor-pointer ${
                activeQuiz?.id === qz.id
                  ? 'bg-[#3F292B] text-[#FFFDD0]'
                  : 'bg-white text-[#3F292B]'
              }`}
            >
              quiz #{subjectQuizzes.length - i} ({qz.scoreCorrect}/{qz.scoreTotal})
            </button>
          ))}
        </div>
      )}

      {!activeQuiz ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-6 text-center space-y-2">
          <p className="text-sm font-extrabold text-[#3F292B]">
            no MCQ quizzes yet ❓
          </p>
          <p className="text-xs text-[#3F292B]/75">
            generate instant-feedback MCQs for {topicLabel} — wrong answers automatically flag weak topics.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="font-mono-label text-xs font-bold text-[#3F292B]">
              {activeQuiz.topicTitle} · {activeQuiz.difficulty}
              {activeQuiz.focusedWeakTopics ? ' · 🎯 weak-topic drill' : ''}
            </span>
            <span className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-0.5 text-xs tabular-nums">
              score: {activeQuiz.scoreCorrect}/{activeQuiz.scoreTotal}
            </span>
          </div>

          {activeQuiz.questions.map((q, idx) => {
            const answered = q.selectedIndex !== null;
            return (
              <div
                key={q.id}
                className="neo-card bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#3F292B]">
                    <span className="font-mono-label text-xs text-[#670626] mr-1.5">
                      Q{idx + 1}.
                    </span>
                    {q.question}
                  </p>
                  <AskSidekickButton
                    prompt={`help me understand this ${subject.name} MCQ (${q.topicTitle}):\n${q.question}\nOptions: ${q.options.join(' | ')}`}
                    onAskSidekick={onAskSidekick}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = q.selectedIndex === oIdx;
                    const isCorrect = q.correctIndex === oIdx;
                    let cls =
                      'bg-[#FFFDD0]/70 text-[#3F292B] border-[#3F292B] hover:bg-[#FEFFAF]';
                    if (answered) {
                      if (isCorrect) {
                        cls = 'bg-[#004F49] text-[#FFFDD0] border-[#3F292B]';
                      } else if (isSelected && !isCorrect) {
                        cls = 'bg-[#670626] text-[#FFFDD0] border-[#3F292B]';
                      } else {
                        cls = 'bg-white text-[#3F292B]/60 border-[#3F292B]/30';
                      }
                    }

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => void onAnswerQuestion(activeQuiz, q.id, oIdx)}
                        className={`text-left rounded-xl border-2 px-3 py-2 text-xs font-bold transition-colors ${
                          answered ? 'cursor-default' : 'cursor-pointer'
                        } ${cls}`}
                      >
                        <span className="font-mono-label mr-1.5">
                          {String.fromCharCode(65 + oIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <div className="rounded-xl border-2 border-[#3F292B] bg-[#FEFFAF]/85 px-3 py-2 text-xs text-[#3F292B]">
                    <span className="font-extrabold">
                      {q.selectedIndex === q.correctIndex ? '✅ spot on!' : '💡 explanation:'}
                    </span>{' '}
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ================= 3. EXAM PRACTICE (2, 5, 10 MARKS) ================= */
interface PracticePanelProps {
  subject: StudySubject;
  unitId: string;
  topicLabel: string;
  difficulty: StudyDifficulty;
  practiceSets: StudyPracticeSet[];
  generating: boolean;
  onGenerate: () => Promise<string | null>;
  onToggleCheck: (set: StudyPracticeSet, qId: string) => Promise<void>;
  onAskSidekick: (prompt: string) => void;
}

export const PracticePanel: React.FC<PracticePanelProps> = ({
  subject,
  unitId,
  topicLabel,
  difficulty,
  practiceSets,
  generating,
  onGenerate,
  onToggleCheck,
  onAskSidekick,
}) => {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const scoped = practiceSets.filter(
    (p) => p.subjectId === subject.id && p.unitId === unitId
  );
  const activeSet = scoped[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-[#3F292B]">
            ✍️ exam-style practice (2, 5 &amp; 10 marks)
          </h3>
          <p className="font-mono-label text-[11px] text-[#3F292B]/70">
            scope: {topicLabel} · university marking rubrics &amp; model answers
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={() => void onGenerate()}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{generating ? 'writing questions…' : `generate ${difficulty} set`}</span>
        </button>
      </div>

      {!activeSet ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-6 text-center space-y-2">
          <p className="text-sm font-extrabold text-[#3F292B]">
            no exam practice sets for this unit yet ✍️
          </p>
          <p className="text-xs text-[#3F292B]/75">
            get realistic 2-mark, 5-mark, and 10-mark questions with step-by-step model answers.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeSet.questions.map((item) => {
            const isShown = Boolean(revealed[item.id]);
            const markBg =
              item.marks === 10
                ? 'bg-[#670626] text-[#FFFDD0]'
                : item.marks === 5
                ? 'bg-[#66023C] text-[#FFFDD0]'
                : 'bg-[#78A2D2] text-[#3F292B]';
            return (
              <div key={item.id} className="neo-card bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`neo-pill px-2.5 py-0.5 text-[11px] ${markBg}`}>
                    {item.marks} marks
                  </span>
                  <div className="flex items-center gap-2">
                    <AskSidekickButton
                      prompt={`walk me through how to write a full-marks answer for this ${item.marks}-mark question in ${subject.name}:\n${item.question}`}
                      onAskSidekick={onAskSidekick}
                    />
                    <button
                      type="button"
                      onClick={() => void onToggleCheck(activeSet, item.id)}
                      className={`neo-pill px-2.5 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                        item.selfChecked
                          ? 'bg-[#004F49] text-[#FFFDD0]'
                          : 'bg-[#FFFDD0] text-[#3F292B]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{item.selfChecked ? 'practiced' : 'mark done'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-sm font-extrabold text-[#3F292B]">{item.question}</p>

                <button
                  type="button"
                  onClick={() =>
                    setRevealed((r) => ({ ...r, [item.id]: !r[item.id] }))
                  }
                  className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-xs cursor-pointer"
                >
                  {isShown ? 'hide model answer' : '👀 reveal marking points & model answer'}
                </button>

                {isShown && (
                  <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0] p-3.5 space-y-2">
                    {item.markingPoints.length > 0 && (
                      <div>
                        <p className="font-mono-label text-[10px] font-bold text-[#670626] mb-1">
                          examiner checklist
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5 text-xs font-bold text-[#3F292B]">
                          {item.markingPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="border-t border-dashed border-[#3F292B]/30 pt-2">
                      <p className="font-mono-label text-[10px] font-bold text-[#004F49] mb-1">
                        model answer
                      </p>
                      <MarkdownContent content={item.modelAnswer} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ================= 4. CHEAT SHEETS / QUICK NOTES ================= */
interface CheatSheetsPanelProps {
  subject: StudySubject;
  unitId: string;
  topicLabel: string;
  difficulty: StudyDifficulty;
  notes: StudyCheatSheet[];
  generating: boolean;
  onGenerate: () => Promise<string | null>;
  onAskSidekick: (prompt: string) => void;
}

export const CheatSheetsPanel: React.FC<CheatSheetsPanelProps> = ({
  subject,
  unitId,
  topicLabel,
  difficulty,
  notes,
  generating,
  onGenerate,
  onAskSidekick,
}) => {
  const scoped = notes.filter((n) => n.subjectId === subject.id && n.unitId === unitId);
  const activeNote = scoped[0] ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-[#3F292B]">
            📝 quick notes &amp; one-page cheat sheets
          </h3>
          <p className="font-mono-label text-[11px] text-[#3F292B]/70">
            scope: {topicLabel} · formulas, traps &amp; fast revision
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={() => void onGenerate()}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{generating ? 'summarizing…' : `generate ${difficulty} cheat sheet`}</span>
        </button>
      </div>

      {!activeNote ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-6 text-center space-y-2">
          <p className="text-sm font-extrabold text-[#3F292B]">
            no cheat sheet generated here yet 📝
          </p>
          <p className="text-xs text-[#3F292B]/75">
            create a crisp one-pager with formulas, key bullets, and common exam traps.
          </p>
        </div>
      ) : (
        <div className="neo-card bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-base font-extrabold text-[#3F292B]">{activeNote.title}</h4>
            <AskSidekickButton
              prompt={`quiz me rapidly from this cheat sheet (${activeNote.title} in ${subject.name}):\n${activeNote.bulletSummary.join('\n')}`}
              onAskSidekick={onAskSidekick}
            />
          </div>

          {activeNote.keyFormulas.length > 0 && (
            <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FEFFAF] p-3.5 space-y-1.5">
              <p className="font-mono-label text-[11px] font-extrabold text-[#3F292B]">
                ⚡ key formulas / syntax
              </p>
              <ul className="space-y-1 font-mono-label text-xs text-[#3F292B]">
                {activeNote.keyFormulas.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>
          )}

          {activeNote.commonTraps.length > 0 && (
            <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFBDC5] p-3.5 space-y-1.5">
              <p className="font-mono-label text-[11px] font-extrabold text-[#670626]">
                🚨 common exam traps
              </p>
              <ul className="list-disc pl-4 space-y-1 text-xs font-bold text-[#3F292B]">
                {activeNote.commonTraps.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0]/65 p-4">
            <MarkdownContent content={activeNote.cheatSheetMarkdown} />
          </div>
        </div>
      )}
    </div>
  );
};

/* ================= 5. TIMED MOCK TESTS ================= */
interface MockTestPanelProps {
  subject: StudySubject;
  difficulty: StudyDifficulty;
  mockTests: StudyMockTest[];
  generating: boolean;
  onGenerate: (durationMinutes: number) => Promise<string | null>;
  onStartTest: (test: StudyMockTest) => Promise<void>;
  onSaveAndSubmit: (
    test: StudyMockTest,
    questions: StudyMockTest['questions'],
    submit: boolean
  ) => Promise<void>;
  onAskSidekick: (prompt: string) => void;
}

export const MockTestPanel: React.FC<MockTestPanelProps> = ({
  subject,
  difficulty,
  mockTests,
  generating,
  onGenerate,
  onStartTest,
  onSaveAndSubmit,
  onAskSidekick,
}) => {
  const [durationMins, setDurationMins] = useState(30);
  const [nowMs, setNowMs] = useState(Date.now());
  const subjectTests = mockTests.filter((m) => m.subjectId === subject.id);
  const activeTest = subjectTests[0] ?? null;

  const [draftQuestions, setDraftQuestions] = useState<StudyMockTest['questions']>([]);

  useEffect(() => {
    if (activeTest) {
      setDraftQuestions(activeTest.questions);
    } else {
      setDraftQuestions([]);
    }
  }, [activeTest?.id, activeTest?.status]);

  useEffect(() => {
    if (activeTest?.status !== 'in_progress') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [activeTest?.status]);

  const remainingSeconds = useMemo(() => {
    if (!activeTest?.startedAtMs) return (activeTest?.durationMinutes ?? 30) * 60;
    const deadlineMs = activeTest.startedAtMs + activeTest.durationMinutes * 60_000;
    return Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
  }, [activeTest, nowMs]);

  const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const ss = String(remainingSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-[#3F292B]">
            🎯 timed mock tests across {subject.name}
          </h3>
          <p className="font-mono-label text-[11px] text-[#3F292B]/70">
            full syllabus mixed MCQs + 5 &amp; 10-mark written questions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={durationMins}
            onChange={(e) => setDurationMins(Number(e.target.value))}
            aria-label="mock test duration"
            className="rounded-xl border-2 border-[#3F292B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#3F292B]"
          >
            <option value={15}>15 min</option>
            <option value={30}>30 min</option>
            <option value={45}>45 min</option>
            <option value={60}>60 min</option>
          </select>
          <button
            type="button"
            disabled={generating}
            onClick={() => void onGenerate(durationMins)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{generating ? 'building mock…' : `new ${difficulty} mock test`}</span>
          </button>
        </div>
      </div>

      {!activeTest ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-6 text-center space-y-2">
          <p className="text-sm font-extrabold text-[#3F292B]">
            no mock tests generated yet 🎯
          </p>
          <p className="text-xs text-[#3F292B]/75">
            simulate exam pressure with a timed paper across all units of {subject.name}.
          </p>
        </div>
      ) : (
        <div className="neo-card bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#3F292B] bg-[#CDBDFF] px-4 py-3">
            <div>
              <p className="text-sm font-extrabold text-[#3F292B]">{activeTest.title}</p>
              <p className="font-mono-label text-[11px] text-[#3F292B]/80">
                {activeTest.totalMarks} marks · {activeTest.durationMinutes} min · {activeTest.difficulty}
              </p>
            </div>

            {activeTest.status === 'ready' && (
              <button
                type="button"
                onClick={() => void onStartTest(activeTest)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                🚀 start timer
              </button>
            )}

            {activeTest.status === 'in_progress' && (
              <div className="flex items-center gap-2">
                <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 text-sm font-extrabold tabular-nums inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  <span>
                    {mm}:{ss}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void onSaveAndSubmit(activeTest, draftQuestions, true)}
                  className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  submit paper ✓
                </button>
              </div>
            )}

            {activeTest.status === 'submitted' && (
              <span className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3.5 py-1.5 text-xs font-extrabold tabular-nums">
                ✅ submitted · {activeTest.scoreEarned}/{activeTest.scorePossible} marks
              </span>
            )}
          </div>

          <div className="space-y-3">
            {draftQuestions.map((q, idx) => {
              const submitted = activeTest.status === 'submitted';
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-label text-[11px] font-bold text-[#670626]">
                      Q{idx + 1} · {q.marks} marks · {q.topicTitle}
                    </span>
                    <AskSidekickButton
                      prompt={`help me with this mock test question (${q.marks} marks, ${subject.name}):\n${q.question}`}
                      onAskSidekick={onAskSidekick}
                    />
                  </div>
                  <p className="text-sm font-extrabold text-[#3F292B]">{q.question}</p>

                  {q.kind === 'mcq' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const picked = q.userSelectedIndex === oIdx;
                        const isCorrect = q.correctIndex === oIdx;
                        let bg = 'bg-white text-[#3F292B]';
                        if (submitted) {
                          if (isCorrect) bg = 'bg-[#004F49] text-[#FFFDD0]';
                          else if (picked) bg = 'bg-[#670626] text-[#FFFDD0]';
                        } else if (picked) {
                          bg = 'bg-[#3F292B] text-[#FFFDD0]';
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={submitted || activeTest.status === 'ready'}
                            onClick={() =>
                              setDraftQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id
                                    ? { ...item, userSelectedIndex: oIdx }
                                    : item
                                )
                              )
                            }
                            className={`text-left rounded-xl border-2 border-[#3F292B] px-3 py-2 text-xs font-bold cursor-pointer disabled:cursor-default ${bg}`}
                          >
                            {String.fromCharCode(65 + oIdx)}. {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <textarea
                      rows={3}
                      disabled={submitted || activeTest.status === 'ready'}
                      value={q.userAnswerText}
                      onChange={(e) =>
                        setDraftQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id
                              ? { ...item, userAnswerText: e.target.value }
                              : item
                          )
                        )
                      }
                      placeholder={
                        activeTest.status === 'ready'
                          ? 'click "start timer" above to unlock writing...'
                          : 'write your structured answer points here...'
                      }
                      className="w-full rounded-xl border-2 border-[#3F292B] bg-white px-3 py-2 text-xs text-[#3F292B]"
                    />
                  )}

                  {submitted && (
                    <div className="rounded-xl border-2 border-[#3F292B] bg-[#FEFFAF] px-3 py-2 text-xs text-[#3F292B]">
                      <span className="font-extrabold">rubric / solution: </span>
                      {q.explanationOrRubric}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* ================= 6. PYQ ANALYZER PANEL ================= */
interface PyqPanelProps {
  subject: StudySubject;
  difficulty: StudyDifficulty;
  pyqs: StudyPyqAnalysis[];
  busy: boolean;
  onAnalyzePyq: (params: {
    subject: StudySubject;
    paperTitle: string;
    difficulty: StudyDifficulty;
    pastedText: string;
    file: StudyFilePayload | null;
  }) => Promise<string | null>;
  onAskSidekick: (prompt: string) => void;
  onAddPyqTask: (title: string) => Promise<void>;
}

export const PyqPanel: React.FC<PyqPanelProps> = ({
  subject,
  difficulty,
  pyqs,
  busy,
  onAnalyzePyq,
  onAskSidekick,
  onAddPyqTask,
}) => {
  const [paperTitle, setPaperTitle] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [filePayload, setFilePayload] = useState<StudyFilePayload | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement | null>(null);

  const subjectPyqs = pyqs.filter((p) => p.subjectId === subject.id);
  const activePyq = subjectPyqs[0] ?? null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 9 * 1024 * 1024) {
      setLocalError('file exceeds 9 MB limit.');
      return;
    }
    const base64 = await readFileAsBase64(file);
    setFilePayload({
      name: file.name,
      mimeType: file.type || 'application/pdf',
      dataBase64: base64,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!filePayload && !pastedText.trim()) {
      setLocalError('upload a PYQ PDF/image/DOCX or paste past exam questions.');
      return;
    }
    const id = await onAnalyzePyq({
      subject,
      paperTitle,
      difficulty,
      pastedText,
      file: filePayload,
    });
    if (id) {
      setPaperTitle('');
      setPastedText('');
      setFilePayload(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-extrabold text-[#3F292B]">
          📄 previous year papers (PYQs) &amp; pattern finder
        </h3>
        <p className="font-mono-label text-[11px] text-[#3F292B]/70">
          spot repeated high-weightage topics and generate similar practice questions
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="neo-card bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={paperTitle}
            onChange={(e) => setPaperTitle(e.target.value)}
            placeholder="paper title (e.g. Dec 2024 End-Sem)"
            className="rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 px-3 py-2 text-xs font-bold text-[#3F292B]"
          />
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.pptx,.txt,image/*"
              onChange={(e) => void handleFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-[#3F292B] bg-[#FEFFAF] px-3 py-2 text-xs font-bold text-[#3F292B] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileUp className="w-4 h-4" />
              <span className="truncate">
                {filePayload ? filePayload.name : 'upload PYQ paper (PDF/image/DOCX)'}
              </span>
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={pastedText}
          onChange={(e) => setPastedText(e.target.value)}
          placeholder="or paste previous year questions here..."
          className="w-full rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 px-3 py-2 text-xs text-[#3F292B]"
        />

        {localError && (
          <p className="text-xs font-bold text-[#670626]">⚠️ {localError}</p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>analyzing PYQs…</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>find repeated topics &amp; predict questions</span>
              </>
            )}
          </button>
        </div>
      </form>

      {activePyq && (
        <div className="space-y-4">
          <div className="neo-card bg-[#FEFFAF] p-4 space-y-2.5">
            <p className="text-sm font-extrabold text-[#3F292B]">
              🔁 repeated topics in {activePyq.paperTitle}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activePyq.repeatedTopics.map((rt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border-2 border-[#3F292B] bg-white p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#3F292B]">{rt.topic}</span>
                    <span className="neo-pill bg-[#670626] text-[#FFFDD0] px-2 py-0.5 text-[10px] shrink-0">
                      {rt.frequencyCount}× {rt.marksWeight ? `· ${rt.marksWeight}` : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#3F292B]/80">{rt.notes}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void onAddPyqTask(`revise PYQ topic: ${rt.topic} (${subject.name})`)
                    }
                    className="font-mono-label text-[10px] font-bold text-[#004F49] underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>+ add revision task</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-extrabold text-[#3F292B]">
              🎯 similar questions generated from PYQ style
            </p>
            {activePyq.similarQuestions.map((sq) => {
              const shown = Boolean(showAnswers[sq.id]);
              return (
                <div key={sq.id} className="neo-card bg-white p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="neo-pill bg-[#66023C] text-[#FFFDD0] px-2.5 py-0.5 text-[10px]">
                        {sq.marks} marks
                      </span>
                      <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 text-[10px]">
                        {sq.topic}
                      </span>
                    </div>
                    <AskSidekickButton
                      prompt={`solve and explain this PYQ-style ${sq.marks}-mark question for ${subject.name}:\n${sq.question}`}
                      onAskSidekick={onAskSidekick}
                    />
                  </div>

                  <p className="text-sm font-extrabold text-[#3F292B]">{sq.question}</p>
                  <p className="font-mono-label text-[11px] text-[#004F49]">
                    why likely: {sq.whyLikely}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      setShowAnswers((s) => ({ ...s, [sq.id]: !s[sq.id] }))
                    }
                    className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-xs cursor-pointer"
                  >
                    {shown ? 'hide model answer' : 'reveal model answer'}
                  </button>

                  {shown && (
                    <div className="rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0] p-3">
                      <MarkdownContent content={sq.modelAnswer} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
