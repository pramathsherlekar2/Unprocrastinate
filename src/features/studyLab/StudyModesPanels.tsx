import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  FileUp,
  Headphones,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  ExtraTimePercent,
  StudyCheatSheet,
  StudyDifficulty,
  StudyFlashcard,
  StudyMockTest,
  StudyPracticeSet,
  StudyPyqAnalysis,
  StudyQuizSet,
  StudySubject,
} from '../../types';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import {
  HighlightedSpeakableText,
  READ_ALOUD_SPEEDS,
  ReadAloudButton,
} from '../../components/ReadAloudButton';
import { SimplifyButtonPanel } from '../../components/SimplifyDrawer';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { useReadAloud } from '../../hooks/useReadAloud';
import { fuzzyMatch } from '../../lib/fuzzySearch';
import { MarkdownContent } from '../sidekick/MarkdownContent';
import { validateAndPrepareStudyFile } from '../../lib/fileSecurity';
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
    className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F4A2D0]"
  >
    <Emoji name="robot" size={16} />
    <span>ask Sidekick</span>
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
  ttsRate?: number;
  audioFlashcardsAutoPlay?: boolean;
  hasMoreCards?: boolean;
  onLoadMoreCards?: () => void;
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
  ttsRate = 1,
  audioFlashcardsAutoPlay = false,
  hasMoreCards,
  onLoadMoreCards,
}) => {
  const [flipped, setFlipped] = useState(false);
  const [audioMode, setAudioMode] = useState(audioFlashcardsAutoPlay);
  const [replayNonce, setReplayNonce] = useState(0);

  const {
    isSupported: ttsSupported,
    speakingId,
    activeCharIndex,
    rate,
    setRate,
    speak,
    stop,
  } = useReadAloud(ttsRate);

  const pauseTimerRef = useRef<number | null>(null);
  const speakRef = useRef(speak);
  speakRef.current = speak;
  const stopRef = useRef(stop);
  stopRef.current = stop;
  const rateRef = useRef(rate);
  rateRef.current = rate;

  useEffect(() => {
    if (audioFlashcardsAutoPlay) {
      setAudioMode(true);
    }
  }, [audioFlashcardsAutoPlay]);

  const scopedCards = useMemo(() => {
    const filtered = cards.filter(
      (c) =>
        c.subjectId === subject.id &&
        c.unitId === unitId &&
        (!topicId || c.topicId === topicId)
    );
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

  // Audio Mode: speak front -> pause briefly -> flip card -> speak back
  useEffect(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }

    if (!audioMode || !activeCard || !ttsSupported) {
      return;
    }

    let cancelled = false;
    setFlipped(false);

    speakRef.current(`card-${activeCard.id}-front`, activeCard.front, {
      rate: rateRef.current,
      onFinish: () => {
        if (cancelled) return;
        pauseTimerRef.current = window.setTimeout(() => {
          if (cancelled) return;
          setFlipped(true);
          speakRef.current(`card-${activeCard.id}-back`, activeCard.back, {
            rate: rateRef.current,
          });
        }, 1600);
      },
    });

    return () => {
      cancelled = true;
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
        pauseTimerRef.current = null;
      }
      stopRef.current();
    };
  }, [audioMode, activeCard?.id, replayNonce, ttsSupported]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="joker" size={22} />
            <span>spaced-repetition flashcards</span>
          </h3>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
            scope: {topicLabel} · {dueCards.length} due / {scopedCards.length} total
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={() => void onGenerate()}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{generating ? 'generating…' : `generate ${difficulty} cards`}</span>
        </button>
      </div>

      {!activeCard ? (
        <EmptyState
          emoji="joker"
          emojiSize={56}
          title={`no flashcards for ${topicLabel} yet`}
          description="generate 8 spaced-repetition cards from your uploaded syllabus. hard cards resurface more often."
        />
      ) : (
        <div className="neo-card bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-[0.8125rem]">
                {activeCard.topicTitle}
              </span>
              <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 text-[0.8125rem]">
                {activeCard.difficulty}
              </span>
              {activeCard.lapses > 0 && (
                <span className="neo-pill bg-[#FFBDC5] text-[#670626] px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1">
                  <Emoji name="fire" size={14} />
                  <span>hard repeat ({activeCard.lapses}×)</span>
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ttsSupported && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (audioMode) {
                        setAudioMode(false);
                        stop();
                      } else {
                        setAudioMode(true);
                      }
                    }}
                    aria-pressed={audioMode}
                    className={`neo-pill px-3 py-1 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                      audioMode
                        ? 'bg-[#004F49] text-[#FFFDD0]'
                        : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>{audioMode ? 'audio mode on' : 'audio mode'}</span>
                  </button>

                  {audioMode ? (
                    <button
                      type="button"
                      onClick={() => setReplayNonce((n) => n + 1)}
                      className="neo-pill bg-white text-[#3F292B] px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer hover:bg-[#FEFFAF]"
                    >
                      replay
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const sideId = `card-${activeCard.id}-${flipped ? 'back' : 'front'}`;
                        const sideText = flipped ? activeCard.back : activeCard.front;
                        if (speakingId === sideId) {
                          stop();
                        } else {
                          speak(sideId, sideText, { rate });
                        }
                      }}
                      className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer ${
                        speakingId === `card-${activeCard.id}-${flipped ? 'back' : 'front'}`
                          ? 'bg-[#670626] text-[#FFFDD0]'
                          : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                      }`}
                    >
                      {speakingId === `card-${activeCard.id}-${flipped ? 'back' : 'front'}` ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {speakingId === `card-${activeCard.id}-${flipped ? 'back' : 'front'}`
                          ? 'stop'
                          : 'listen'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const idx = READ_ALOUD_SPEEDS.indexOf(
                        rate as (typeof READ_ALOUD_SPEEDS)[number]
                      );
                      const next = READ_ALOUD_SPEEDS[(idx + 1) % READ_ALOUD_SPEEDS.length];
                      setRate(next);
                      rateRef.current = next;
                      if (speakingId) {
                        const sideText = flipped ? activeCard.back : activeCard.front;
                        speak(speakingId, sideText, { rate: next });
                      }
                    }}
                    title="change read-aloud speed"
                    className="rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] px-2 py-1 font-mono-label text-[0.75rem] font-bold text-[#3F292B] cursor-pointer"
                  >
                    {rate}x
                  </button>
                </>
              )}
              <AskSidekickButton
                prompt={`explain this flashcard concept clearly and quiz me on it (${subject.name}):\nFront: ${activeCard.front}\nBack: ${activeCard.back}`}
                onAskSidekick={onAskSidekick}
              />
              <button
                type="button"
                onClick={() => void onDeleteCard(activeCard.id)}
                aria-label="delete flashcard"
                className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full text-left rounded-[20px] border-2 border-[#3F292B] bg-[#FFFDD0] p-5 sm:p-6 min-h-[168px] flex flex-col justify-between cursor-pointer hover:bg-[#FEFFAF]/70 transition-colors"
          >
            <span className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]/70">
              {flipped ? 'answer (tap to flip back)' : 'question (tap to reveal answer)'}
            </span>
            <p className="text-[1.0625rem] sm:text-[1.125rem] font-extrabold text-[#3F292B] py-4 whitespace-pre-wrap leading-relaxed">
              <HighlightedSpeakableText
                text={flipped ? activeCard.back : activeCard.front}
                activeCharIndex={
                  speakingId === `card-${activeCard.id}-${flipped ? 'back' : 'front'}`
                    ? activeCharIndex
                    : -1
                }
              />
            </p>
            <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/70">
              interval: {activeCard.intervalDays === 0 ? 'due now' : `${activeCard.intervalDays}d`} · ease {activeCard.ease.toFixed(1)}
            </span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => void onRateCard(activeCard, 'hard')}
              className="neo-btn bg-[#670626] text-[#FFFDD0] py-2.5 px-3 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Emoji name="downcast" size={18} />
              <span>hard · repeat soon</span>
            </button>
            <button
              type="button"
              onClick={() => void onRateCard(activeCard, 'good')}
              className="neo-btn bg-[#004F49] text-[#FFFDD0] py-2.5 px-3 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Emoji name="thumbs-up" size={18} />
              <span>
                good · {activeCard.reps === 0 ? '1d' : `${Math.max(2, Math.round(activeCard.intervalDays * activeCard.ease))}d`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void onRateCard(activeCard, 'easy')}
              className="neo-btn bg-[#CAD183] text-[#3F292B] py-2.5 px-3 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Emoji name="lightning" size={18} />
              <span>
                easy · {Math.max(3, Math.round((activeCard.intervalDays || 1) * activeCard.ease * 1.4))}d
              </span>
            </button>
          </div>
        </div>
      )}
      {hasMoreCards && onLoadMoreCards && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onLoadMoreCards}
            className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-5 py-2 font-mono-label text-[0.8125rem] font-bold cursor-pointer"
          >
            load more flashcards
          </button>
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
  ttsRate?: number;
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
  ttsRate = 1,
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="question" size={22} />
            <span>MCQ quiz &amp; instant explanations</span>
          </h3>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
            scope: {topicLabel} · real answers update weak-topic scores
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {weakTopics.length > 0 && (
            <button
              type="button"
              onClick={() => setFocusWeak((v) => !v)}
              className={`neo-pill px-3.5 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                focusWeak
                  ? 'bg-[#670626] text-[#FFFDD0]'
                  : 'bg-[#FFBDC5] text-[#3F292B]'
              }`}
            >
              <Emoji name="target" size={16} />
              <span>{focusWeak ? 'focusing weak topics' : `target ${weakTopics.length} weak topics`}</span>
            </button>
          )}
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? 'building quiz…' : `new ${difficulty} quiz`}</span>
          </button>
        </div>
      </div>

      {subjectQuizzes.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {subjectQuizzes.slice(0, 6).map((qz, i) => (
            <button
              key={qz.id}
              type="button"
              onClick={() => setActiveQuizId(qz.id)}
              className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] cursor-pointer ${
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
        <EmptyState
          emoji="question"
          emojiSize={56}
          title="no MCQ quizzes yet"
          description={`generate instant-feedback MCQs for ${topicLabel} — wrong answers automatically flag weak topics.`}
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-[20px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
              <span>
                {activeQuiz.topicTitle} · {activeQuiz.difficulty}
              </span>
              {activeQuiz.focusedWeakTopics && (
                <>
                  <span>·</span>
                  <Emoji name="target" size={16} />
                  <span>weak-topic drill</span>
                </>
              )}
            </span>
            <span className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3.5 py-1 text-[0.8125rem] tabular-nums">
              score: {activeQuiz.scoreCorrect}/{activeQuiz.scoreTotal}
            </span>
          </div>

          {activeQuiz.questions.map((q, idx) => {
            const answered = q.selectedIndex !== null;
            return (
              <div key={q.id} className="neo-card bg-white p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[1rem] font-extrabold text-[#3F292B] leading-snug">
                    <span className="font-mono-label text-[0.875rem] text-[#670626] mr-2">
                      Q{idx + 1}.
                    </span>
                    {q.question}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <ReadAloudButton
                      compact
                      id={`quiz-q-${q.id}`}
                      text={`${q.question}. Options: ${q.options
                        .map((o, i) => `${String.fromCharCode(65 + i)}: ${o}`)
                        .join('. ')}`}
                      defaultRate={ttsRate}
                    />
                    <AskSidekickButton
                      prompt={`help me understand this ${subject.name} MCQ (${q.topicTitle}):\n${q.question}\nOptions: ${q.options.join(' | ')}`}
                      onAskSidekick={onAskSidekick}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                        cls = 'bg-white text-[#3F292B]/75 border-[#3F292B]/40';
                      }
                    }

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => void onAnswerQuestion(activeQuiz, q.id, oIdx)}
                        className={`text-left rounded-[14px] border-2 px-3.5 py-2.5 text-[0.875rem] font-bold transition-colors ${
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
                  <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF]/85 px-4 py-3 text-[0.875rem] text-[#3F292B] flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <Emoji
                        name={q.selectedIndex === q.correctIndex ? 'check' : 'bulb'}
                        size={18}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-extrabold">
                          {q.selectedIndex === q.correctIndex ? 'spot on!' : 'explanation:'}
                        </span>{' '}
                        <span>{q.explanation}</span>
                      </div>
                    </div>
                    <ReadAloudButton
                      compact
                      showSpeedSelector={false}
                      id={`quiz-exp-${q.id}`}
                      text={q.explanation}
                      defaultRate={ttsRate}
                    />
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
  ttsRate?: number;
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
  ttsRate = 1,
}) => {
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const scoped = practiceSets.filter(
    (p) => p.subjectId === subject.id && p.unitId === unitId
  );
  const activeSet = scoped[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="writing" size={22} />
            <span>exam-style practice (2, 5 &amp; 10 marks)</span>
          </h3>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
            scope: {topicLabel} · university marking rubrics &amp; model answers
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={() => void onGenerate()}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{generating ? 'writing questions…' : `generate ${difficulty} set`}</span>
        </button>
      </div>

      {!activeSet ? (
        <EmptyState
          emoji="writing"
          emojiSize={56}
          title="no exam practice sets for this unit yet"
          description="get realistic 2-mark, 5-mark, and 10-mark questions with step-by-step model answers."
        />
      ) : (
        <div className="space-y-4">
          {activeSet.questions.map((item) => {
            const isShown = Boolean(revealed[item.id]);
            const markBg =
              item.marks === 10
                ? 'bg-[#670626] text-[#FFFDD0]'
                : item.marks === 5
                ? 'bg-[#66023C] text-[#FFFDD0]'
                : 'bg-[#78A2D2] text-[#3F292B]';
            return (
              <div key={item.id} className="neo-card bg-white p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`neo-pill px-3 py-1 text-[0.8125rem] ${markBg}`}>
                    {item.marks} marks
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <ReadAloudButton
                      compact
                      id={`practice-q-${item.id}`}
                      text={item.question}
                      defaultRate={ttsRate}
                    />
                    <AskSidekickButton
                      prompt={`walk me through how to write a full-marks answer for this ${item.marks}-mark question in ${subject.name}:\n${item.question}`}
                      onAskSidekick={onAskSidekick}
                    />
                    <button
                      type="button"
                      onClick={() => void onToggleCheck(activeSet, item.id)}
                      className={`neo-pill px-3 py-1.5 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer ${
                        item.selfChecked
                          ? 'bg-[#004F49] text-[#FFFDD0]'
                          : 'bg-[#FFFDD0] text-[#3F292B]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{item.selfChecked ? 'practiced' : 'mark done'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-[1rem] font-extrabold text-[#3F292B] leading-snug">
                  {item.question}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealed((r) => ({ ...r, [item.id]: !r[item.id] }))
                    }
                    className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {isShown ? (
                      <span>hide model answer</span>
                    ) : (
                      <>
                        <Emoji name="eyes" size={16} />
                        <span>reveal marking points &amp; model answer</span>
                      </>
                    )}
                  </button>
                </div>

                <SimplifyButtonPanel
                  compact
                  sourceText={`${item.question}\n\nModel answer:\n${item.modelAnswer}`}
                  contextLabel={`exam question (${item.marks} marks)`}
                  defaultRate={ttsRate}
                />

                {isShown && (
                  <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-4 space-y-3">
                    {item.markingPoints.length > 0 && (
                      <div>
                        <p className="font-mono-label text-[0.8125rem] font-bold text-[#670626] mb-1.5">
                          examiner checklist
                        </p>
                        <ul className="list-disc pl-5 space-y-1 text-[0.875rem] font-bold text-[#3F292B]">
                          {item.markingPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="border-t border-dashed border-[#3F292B]/30 pt-3">
                      <p className="font-mono-label text-[0.8125rem] font-bold text-[#004F49] mb-1.5">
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
  ttsRate?: number;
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
  ttsRate = 1,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const scoped = useMemo(
    () => notes.filter((n) => n.subjectId === subject.id && n.unitId === unitId),
    [notes, subject.id, unitId]
  );

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return scoped;
    return scoped.filter((n) =>
      fuzzyMatch(
        q,
        n.title,
        n.bulletSummary.join(' '),
        n.keyFormulas.join(' '),
        n.commonTraps.join(' '),
        n.cheatSheetMarkdown
      )
    );
  }, [scoped, searchQuery]);

  const activeNote =
    filteredNotes.find((n) => n.id === selectedNoteId) ?? filteredNotes[0] ?? null;

  const speakableNoteText = activeNote
    ? [
        activeNote.title,
        ...activeNote.keyFormulas,
        ...activeNote.commonTraps,
        activeNote.cheatSheetMarkdown.replace(/[#*_`~]/g, ' '),
      ]
        .join('. ')
        .replace(/\s+/g, ' ')
        .trim()
    : '';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="memo" size={22} />
            <span>quick notes &amp; one-page cheat sheets</span>
          </h3>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
            scope: {topicLabel} · formulas, traps &amp; fast revision
          </p>
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={() => void onGenerate()}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          <span>{generating ? 'summarizing…' : `generate ${difficulty} cheat sheet`}</span>
        </button>
      </div>

      {scoped.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-[#3F292B]/65 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="search cheat sheets & formulas (spelling-tolerant)..."
            aria-label="search cheat sheets"
            className="neo-input w-full min-h-[42px] pl-9 pr-3 bg-white text-[0.875rem] font-bold text-[#3F292B]"
          />
        </div>
      )}

      {filteredNotes.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {filteredNotes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedNoteId(n.id)}
              className={`neo-pill px-3 py-1 text-[0.8125rem] cursor-pointer ${
                activeNote?.id === n.id ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
              }`}
            >
              {n.title}
            </button>
          ))}
        </div>
      )}

      {scoped.length === 0 ? (
        <EmptyState
          emoji="memo"
          emojiSize={56}
          title="no cheat sheet generated here yet"
          description="create a crisp one-pager with formulas, key bullets, and common exam traps."
        />
      ) : !activeNote ? (
        <div className="rounded-[18px] border-2 border-dashed border-[#3F292B]/50 bg-white p-5 text-center space-y-2">
          <p className="text-[0.9375rem] font-extrabold text-[#3F292B]">
            no cheat sheet matched &ldquo;{searchQuery}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-[0.8125rem] font-bold cursor-pointer"
          >
            clear search
          </button>
        </div>
      ) : (
        <div className="neo-card bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-[1.125rem] font-bold text-[#3F292B]">
              {activeNote.title}
            </h4>
            <div className="flex flex-wrap items-center gap-2">
              <ReadAloudButton
                id={`cheat-${activeNote.id}`}
                text={speakableNoteText}
                defaultRate={ttsRate}
                compact
              />
              <AskSidekickButton
                prompt={`quiz me rapidly from this cheat sheet (${activeNote.title} in ${subject.name}):\n${activeNote.bulletSummary.join('\n')}`}
                onAskSidekick={onAskSidekick}
              />
            </div>
          </div>

          <SimplifyButtonPanel
            sourceText={activeNote.cheatSheetMarkdown}
            contextLabel={`cheat sheet: ${activeNote.title}`}
            defaultRate={ttsRate}
          />

          {activeNote.keyFormulas.length > 0 && (
            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] p-4 space-y-2">
              <p className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="lightning" size={16} />
                <span>key formulas / syntax</span>
              </p>
              <ul className="space-y-1 font-mono-label text-[0.875rem] text-[#3F292B]">
                {activeNote.keyFormulas.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            </div>
          )}

          {activeNote.commonTraps.length > 0 && (
            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5] p-4 space-y-2">
              <p className="font-mono-label text-[0.875rem] font-bold text-[#670626] inline-flex items-center gap-1.5">
                <Emoji name="siren" size={16} />
                <span>common exam traps</span>
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[0.875rem] font-bold text-[#3F292B]">
                {activeNote.commonTraps.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/65 p-4 sm:p-5">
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
  extraTimePercent?: ExtraTimePercent;
  ttsRate?: number;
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
  extraTimePercent = 0,
  ttsRate = 1,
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

  const effectiveDurationMinutes = activeTest
    ? Math.round(activeTest.durationMinutes * (1 + extraTimePercent / 100))
    : 30;

  const remainingSeconds = useMemo(() => {
    if (!activeTest?.startedAtMs) return effectiveDurationMinutes * 60;
    const deadlineMs = activeTest.startedAtMs + effectiveDurationMinutes * 60_000;
    return Math.max(0, Math.floor((deadlineMs - nowMs) / 1000));
  }, [activeTest?.startedAtMs, effectiveDurationMinutes, nowMs]);

  const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const ss = String(remainingSeconds % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="target" size={22} />
            <span>timed mock tests across {subject.name}</span>
          </h3>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
            full syllabus mixed MCQs + 5 &amp; 10-mark written questions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={durationMins}
            onChange={(e) => setDurationMins(Number(e.target.value))}
            aria-label="mock test duration"
            className="neo-input min-h-[44px] bg-white px-3 py-2 text-[0.875rem] font-bold text-[#3F292B]"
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
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {generating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{generating ? 'building mock…' : `new ${difficulty} mock test`}</span>
          </button>
        </div>
      </div>

      {!activeTest ? (
        <EmptyState
          emoji="target"
          emojiSize={56}
          title="no mock tests generated yet"
          description={`simulate exam pressure with a timed paper across all units of ${subject.name}.`}
        />
      ) : (
        <div className="neo-card bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border-2 border-[#3F292B] bg-[#CDBDFF] px-4 py-3.5">
            <div>
              <p className="font-display text-[1rem] font-bold text-[#3F292B]">
                {activeTest.title}
              </p>
              <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80">
                {activeTest.totalMarks} marks · {effectiveDurationMinutes} min
                {extraTimePercent > 0 ? ` (+${extraTimePercent}% extra time)` : ''} ·{' '}
                {activeTest.difficulty}
              </p>
            </div>

            {activeTest.status === 'ready' && (
              <button
                type="button"
                onClick={() => void onStartTest(activeTest)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Emoji name="rocket" size={18} />
                <span>start timer</span>
              </button>
            )}

            {activeTest.status === 'in_progress' && (
              <div className="flex items-center gap-2">
                <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 text-[1rem] font-extrabold tabular-nums inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4" />
                  <span>
                    {mm}:{ss}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void onSaveAndSubmit(activeTest, draftQuestions, true)}
                  className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
                >
                  submit paper ✓
                </button>
              </div>
            )}

            {activeTest.status === 'submitted' && (
              <span className="neo-pill bg-[#004F49] text-[#FFFDD0] px-4 py-1.5 text-[0.875rem] font-extrabold tabular-nums inline-flex items-center gap-1.5">
                <Emoji name="check" size={16} />
                <span>
                  submitted · {activeTest.scoreEarned}/{activeTest.scorePossible} marks
                </span>
              </span>
            )}
          </div>

          <div className="space-y-3.5">
            {draftQuestions.map((q, idx) => {
              const submitted = activeTest.status === 'submitted';
              return (
                <div
                  key={q.id}
                  className="rounded-[20px] border-2 border-[#3F292B] bg-[#FFFDD0]/60 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-label text-[0.875rem] font-bold text-[#670626]">
                      Q{idx + 1} · {q.marks} marks · {q.topicTitle}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <ReadAloudButton
                        compact
                        id={`mock-q-${q.id}`}
                        text={
                          q.kind === 'mcq' && q.options.length > 0
                            ? `${q.question}. Options: ${q.options.join(', ')}`
                            : q.question
                        }
                        defaultRate={ttsRate}
                      />
                      <AskSidekickButton
                        prompt={`help me with this mock test question (${q.marks} marks, ${subject.name}):\n${q.question}`}
                        onAskSidekick={onAskSidekick}
                      />
                    </div>
                  </div>
                  <p className="text-[1rem] font-extrabold text-[#3F292B] leading-snug">
                    {q.question}
                  </p>

                  {q.kind === 'mcq' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                            className={`text-left rounded-[14px] border-2 border-[#3F292B] px-3.5 py-2.5 text-[0.875rem] font-bold cursor-pointer disabled:cursor-default ${bg}`}
                          >
                            {String.fromCharCode(65 + oIdx)}. {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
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
                            : 'write or speak your structured answer points here...'
                        }
                        className="neo-input flex-1 bg-white px-3.5 py-2.5 text-[0.875rem] text-[#3F292B]"
                      />
                      {!submitted && activeTest.status === 'in_progress' && (
                        <VoiceMicButton
                          compact
                          ariaLabel={`speak answer for question ${idx + 1}`}
                          onTranscript={(spoken) =>
                            setDraftQuestions((prev) =>
                              prev.map((item) =>
                                item.id === q.id
                                  ? {
                                      ...item,
                                      userAnswerText: item.userAnswerText.trim()
                                        ? `${item.userAnswerText.trim()} ${spoken}`
                                        : spoken,
                                    }
                                  : item
                              )
                            )
                          }
                        />
                      )}
                    </div>
                  )}

                  {submitted && (
                    <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] px-3.5 py-2.5 text-[0.875rem] text-[#3F292B]">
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
  ttsRate?: number;
}

export const PyqPanel: React.FC<PyqPanelProps> = ({
  subject,
  difficulty,
  pyqs,
  busy,
  onAnalyzePyq,
  onAskSidekick,
  onAddPyqTask,
  ttsRate = 1,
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
    try {
      const prepared = await validateAndPrepareStudyFile(file);
      setFilePayload(prepared);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'could not read the selected file.'
      );
    }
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
    <div className="space-y-5">
      <div>
        <h3 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
          <Emoji name="page" size={22} />
          <span>previous year papers (PYQs) &amp; pattern finder</span>
        </h3>
        <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
          spot repeated high-weightage topics and generate similar practice questions
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="neo-card bg-white p-5 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={paperTitle}
            onChange={(e) => setPaperTitle(e.target.value)}
            placeholder="paper title (e.g. Dec 2024 End-Sem)"
            className="neo-input min-h-[44px] bg-[#FFFDD0]/60 px-3.5 py-2 text-[0.875rem] font-bold text-[#3F292B]"
          />
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.pptx,.txt,.md,image/jpeg,image/png,image/webp"
              onChange={(e) => void handleFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="w-full min-h-[44px] rounded-[14px] border-2 border-dashed border-[#3F292B] bg-[#FEFFAF] px-3.5 py-2 text-[0.875rem] font-bold text-[#3F292B] flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileUp className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {filePayload ? filePayload.name : 'upload PYQ paper (PDF/image/DOCX)'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <textarea
            rows={3}
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder="or paste previous year questions here..."
            className="neo-input flex-1 bg-[#FFFDD0]/50 px-3.5 py-2.5 text-[0.875rem] text-[#3F292B]"
          />
          <VoiceMicButton
            compact
            ariaLabel="speak previous year questions"
            onTranscript={(spoken) =>
              setPastedText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
            }
          />
        </div>

        {localError && (
          <p className="text-[0.875rem] font-bold text-[#670626] inline-flex items-center gap-1.5">
            <Emoji name="warning" size={16} />
            <span>{localError}</span>
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>analyzing PYQs…</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" />
                <span>find repeated topics &amp; predict questions</span>
              </>
            )}
          </button>
        </div>
      </form>

      {activePyq && (
        <div className="space-y-5">
          <div className="neo-card bg-[#FEFFAF] p-5 space-y-3">
            <p className="font-display text-[1rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="repeat" size={18} />
              <span>repeated topics in {activePyq.paperTitle}</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activePyq.repeatedTopics.map((rt, idx) => (
                <div
                  key={idx}
                  className="rounded-[18px] border-2 border-[#3F292B] bg-white p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.9375rem] font-extrabold text-[#3F292B]">
                      {rt.topic}
                    </span>
                    <span className="neo-pill bg-[#670626] text-[#FFFDD0] px-2.5 py-0.5 text-[0.8125rem] shrink-0">
                      {rt.frequencyCount}× {rt.marksWeight ? `· ${rt.marksWeight}` : ''}
                    </span>
                  </div>
                  <p className="text-[0.875rem] text-[#3F292B]/80 leading-relaxed">
                    {rt.notes}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void onAddPyqTask(`revise PYQ topic: ${rt.topic} (${subject.name})`)
                    }
                    className="font-mono-label text-[0.875rem] font-bold text-[#004F49] underline cursor-pointer inline-flex items-center gap-1.5 pt-1"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>+ add revision task</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3.5">
            <p className="font-display text-[1rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="target" size={18} />
              <span>similar questions generated from PYQ style</span>
            </p>
            {activePyq.similarQuestions.map((sq) => {
              const shown = Boolean(showAnswers[sq.id]);
              return (
                <div key={sq.id} className="neo-card bg-white p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="neo-pill bg-[#66023C] text-[#FFFDD0] px-3 py-0.5 text-[0.8125rem]">
                        {sq.marks} marks
                      </span>
                      <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-0.5 text-[0.8125rem]">
                        {sq.topic}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <ReadAloudButton
                        compact
                        id={`pyq-q-${sq.id}`}
                        text={sq.question}
                        defaultRate={ttsRate}
                      />
                      <AskSidekickButton
                        prompt={`solve and explain this PYQ-style ${sq.marks}-mark question for ${subject.name}:\n${sq.question}`}
                        onAskSidekick={onAskSidekick}
                      />
                    </div>
                  </div>

                  <p className="text-[1rem] font-extrabold text-[#3F292B] leading-snug">
                    {sq.question}
                  </p>
                  <p className="font-mono-label text-[0.875rem] text-[#004F49]">
                    why likely: {sq.whyLikely}
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      setShowAnswers((s) => ({ ...s, [sq.id]: !s[sq.id] }))
                    }
                    className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] cursor-pointer"
                  >
                    {shown ? 'hide model answer' : 'reveal model answer'}
                  </button>

                  {shown && (
                    <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-4">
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
