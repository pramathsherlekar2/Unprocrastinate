import React, { useEffect, useMemo, useState } from 'react';
import type { Timestamp } from 'firebase/firestore';
import { Plus, Ruler } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import type { CalendarEvent, ExtraTimePercent, StudyDifficulty } from '../../types';
import type { TaskInput } from '../todos/useTasks';
import {
  CheatSheetsPanel,
  FlashcardsPanel,
  MockTestPanel,
  PracticePanel,
  PyqPanel,
  QuizPanel,
} from './StudyModesPanels';
import { StudyLabSyllabusTree } from './StudyLabSyllabusTree';
import { StudyUploadModal } from './StudyUploadModal';
import { StudyExportModal } from './StudyExportModal';
import { StudyBuilderChat } from './StudyBuilderChat';
import { FriendsStudyRoomsPanel } from './FriendsStudyRoomsPanel';
import { SyllabusChecklistPanel } from './SyllabusChecklistPanel';
import type { ExportKind } from './studyExport';
import type { useStudyLab } from './useStudyLab';

type StudyTab = 'flashcards' | 'quiz' | 'practice' | 'notes' | 'mock' | 'pyq';

interface StudyLabViewProps {
  studyLab: ReturnType<typeof useStudyLab>;
  events: CalendarEvent[];
  onAddTask: (input: TaskInput) => Promise<unknown>;
  onAskSidekick: (prompt: string) => void;
  extraTimePercent?: ExtraTimePercent;
  ttsRate?: number;
  audioFlashcardsAutoPlay?: boolean;
  readingRuler?: boolean;
  onToggleReadingRuler?: () => void;
  /** Code from a friends study room invite link. */
  inviteRoomCode?: string | null;
  onOpenQuietRooms?: () => void;
}

const STUDY_TABS: { id: StudyTab; emoji: string; label: string }[] = [
  { id: 'flashcards', emoji: '🃏', label: 'flashcards' },
  { id: 'quiz', emoji: '❓', label: 'quiz' },
  { id: 'practice', emoji: '✍️', label: '2/5/10m' },
  { id: 'notes', emoji: '📝', label: 'cheat sheet' },
  { id: 'mock', emoji: '🎯', label: 'mock test' },
  { id: 'pyq', emoji: '📄', label: 'PYQs' },
];

const EXPORT_KIND_BY_TAB: Record<StudyTab, ExportKind> = {
  flashcards: 'flashcards',
  quiz: 'quiz',
  practice: 'practice',
  notes: 'notes',
  mock: 'mock',
  pyq: 'quiz',
};

const DIFFICULTIES: { id: StudyDifficulty; label: string }[] = [
  { id: 'easy', label: 'easy' },
  { id: 'medium', label: 'medium' },
  { id: 'hard', label: 'hard' },
];

export const StudyLabView: React.FC<StudyLabViewProps> = ({
  studyLab,
  events,
  onAddTask,
  onAskSidekick,
  extraTimePercent = 0,
  ttsRate = 1,
  audioFlashcardsAutoPlay = false,
  readingRuler = false,
  onToggleReadingRuler,
  inviteRoomCode = null,
  onOpenQuietRooms,
}) => {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [labMode, setLabMode] = useState<'solo' | 'checklist' | 'friends'>(inviteRoomCode ? 'friends' : 'solo');
  const [exportOpen, setExportOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    if (inviteRoomCode) setLabMode('friends');
  }, [inviteRoomCode]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<StudyDifficulty>('medium');
  const [activeTab, setActiveTab] = useState<StudyTab>('flashcards');

  const activeSubject = useMemo(
    () =>
      studyLab.subjects.find((s) => s.id === selectedSubjectId) ??
      studyLab.subjects[0] ??
      null,
    [studyLab.subjects, selectedSubjectId]
  );

  // Sync unit selection whenever active subject changes
  useEffect(() => {
    if (!activeSubject) {
      setSelectedUnitId('');
      setSelectedTopicId(null);
      return;
    }
    const hasUnit = activeSubject.units.some((u) => u.id === selectedUnitId);
    if (!hasUnit && activeSubject.units[0]) {
      setSelectedUnitId(activeSubject.units[0].id);
      setSelectedTopicId(null);
    }
  }, [activeSubject, selectedUnitId]);

  const activeUnit = useMemo(
    () =>
      activeSubject?.units.find((u) => u.id === selectedUnitId) ??
      activeSubject?.units[0] ??
      null,
    [activeSubject, selectedUnitId]
  );

  const activeTopic = useMemo(
    () =>
      selectedTopicId
        ? activeUnit?.topics.find((t) => t.id === selectedTopicId) ?? null
        : null,
    [activeUnit, selectedTopicId]
  );

  const scopeLabel = activeTopic?.title || activeUnit?.title || activeSubject?.name || '';

  const handleAddStudyTask = async (
    title: string,
    linkedEvent?: CalendarEvent | null
  ) => {
    const dueAt: Timestamp | null = linkedEvent?.startAt ?? null;
    await onAddTask({
      title: title.slice(0, 180),
      quadrant: 'q2',
      font: 'Bricolage Grotesque',
      color: '#004F49',
      dueAt,
      futureNote: null,
      source: 'manual',
    });
  };

  return (
    <div className="space-y-6 pb-32 md:pb-10">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
            upload syllabus, notes, slides or PYQs · real Gemini active recall
          </p>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight mt-1 inline-flex items-center gap-2.5">
            <span>study lab</span>
            <Emoji name="test-tube" size={32} />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {extraTimePercent > 0 && (
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 text-[0.75rem] font-extrabold">
              +{extraTimePercent}% extra time
            </span>
          )}
          {onToggleReadingRuler && (
            <button
              type="button"
              onClick={onToggleReadingRuler}
              aria-pressed={readingRuler}
              className={`neo-pill px-3 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                readingRuler
                  ? 'bg-[#3F292B] text-[#FFFDD0]'
                  : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>{readingRuler ? 'ruler on' : 'reading ruler'}</span>
            </button>
          )}
          {labMode === 'solo' && activeSubject && (
            <>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="neo-btn bg-[#CDBDFF] text-[#3F292B] px-4 py-2.5 text-[0.9375rem] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Emoji emoji="✨" size={18} />
                <span>build with chat</span>
              </button>
              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.9375rem] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Emoji emoji="📤" size={18} />
                <span>export</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.9375rem] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>upload syllabus / notes</span>
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="study lab mode">
        {(
          [
            { id: 'solo', emoji: '🧪', label: 'my study lab' },
            { id: 'checklist', emoji: '✅', label: 'syllabus checklist' },
            { id: 'friends', emoji: '👥', label: 'study with friends' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={labMode === m.id}
            onClick={() => setLabMode(m.id)}
            className={`neo-pill px-4 py-2 text-[0.875rem] font-extrabold inline-flex items-center gap-2 cursor-pointer ${
              labMode === m.id ? 'bg-[#670626] text-[#FFFDD0]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
            }`}
          >
            <Emoji emoji={m.emoji} size={17} />
            <span>{m.label}</span>
          </button>
        ))}
      </div>

      {labMode === 'checklist' ? (
        <div className="neo-card p-4 sm:p-6">
          <SyllabusChecklistPanel studyLab={studyLab} onUploadSyllabus={() => setUploadOpen(true)} />
        </div>
      ) : labMode === 'friends' ? (
        <div className="neo-card p-4 sm:p-6">
          <FriendsStudyRoomsPanel initialCode={inviteRoomCode} onOpenQuietRooms={onOpenQuietRooms} />
        </div>
      ) : (
      <>
      {studyLab.error && (
        <div
          role="alert"
          className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3 shadow-[4px_4px_0_#3F292B] flex items-center justify-between gap-2 text-[0.875rem] font-extrabold text-[#3F292B]"
        >
          <span>{studyLab.error}</span>
          <button
            type="button"
            onClick={() => studyLab.setError(null)}
            className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer shrink-0"
          >
            ok
          </button>
        </div>
      )}

      {studyLab.loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <SkeletonCard lines={4} />
          </div>
          <div className="lg:col-span-8">
            <SkeletonCard lines={5} />
          </div>
        </div>
      ) : !activeSubject ? (
        <EmptyState
          emoji="test-tube"
          emojiSize={72}
          title="no subjects uploaded yet — add your first syllabus or notes"
          subtitle="drop a PDF, lecture slide deck (PPTX), Word doc (DOCX), image of handwritten notes, or paste text — Gemini splits it into units & topics and builds flashcards, MCQs, 2/5/10-mark answers, cheat sheets, timed mocks, and PYQ predictions."
          actionLabel="+ upload your first syllabus"
          onAction={() => setUploadOpen(true)}
        />
      ) : (
        <>
          {/* Subject Pills Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {studyLab.subjects.map((subj) => {
              const active = subj.id === activeSubject.id;
              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => setSelectedSubjectId(subj.id)}
                  className={`neo-pill px-4 py-2 text-[0.875rem] font-bold cursor-pointer transition-colors inline-flex items-center gap-2 ${
                    active
                      ? 'bg-[#3F292B] text-[#FFFDD0]'
                      : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                  }`}
                >
                  <Emoji name="books" size={16} />
                  <span>{subj.name}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Syllabus Tree */}
            <div className="lg:col-span-4">
              <StudyLabSyllabusTree
                subject={activeSubject}
                selectedUnitId={activeUnit?.id || ''}
                selectedTopicId={selectedTopicId}
                events={events}
                onSelectScope={(uId, tId) => {
                  setSelectedUnitId(uId);
                  setSelectedTopicId(tId);
                }}
                onUpdateSubject={studyLab.updateSubject}
                onDeleteSubject={async (id) => {
                  await studyLab.deleteSubject(id);
                  if (selectedSubjectId === id) setSelectedSubjectId(null);
                }}
                onAddRevisionTask={handleAddStudyTask}
              />
            </div>

            {/* Right Active Study Workspace */}
            <div className="lg:col-span-8 space-y-5">
              {/* Mode Tabs + Difficulty Selector */}
              <div className="neo-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#CDBDFF]">
                <div className="flex flex-wrap gap-2">
                  {STUDY_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`neo-pill px-3.5 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-[#3F292B] text-[#FFFDD0]'
                            : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        <Emoji emoji={tab.emoji} size={16} />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty Chips */}
                <div className="flex items-center gap-1 rounded-full border-2 border-[#3F292B] bg-[#FFFDD0] p-1 self-start sm:self-auto shrink-0">
                  {DIFFICULTIES.map((d) => {
                    const active = difficulty === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={`px-3 py-1 rounded-full font-mono-label text-[0.8125rem] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#670626] text-[#FFFDD0]'
                            : 'text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Study Mode Panel */}
              <div className="neo-card p-4 sm:p-6">
                {activeTab === 'flashcards' && (
                  <FlashcardsPanel
                    subject={activeSubject}
                    unitId={activeUnit?.id || ''}
                    topicId={selectedTopicId}
                    topicLabel={scopeLabel}
                    difficulty={difficulty}
                    cards={studyLab.flashcards}
                    generating={studyLab.busyAction === 'flashcards'}
                    ttsRate={ttsRate}
                    audioFlashcardsAutoPlay={audioFlashcardsAutoPlay}
                    onGenerate={() =>
                      studyLab.generateMaterial({
                        kind: 'flashcards',
                        subject: activeSubject,
                        unitId: activeUnit?.id || '',
                        topicId: selectedTopicId,
                        difficulty,
                      })
                    }
                    onRateCard={studyLab.rateFlashcard}
                    onDeleteCard={studyLab.deleteFlashcard}
                    onAskSidekick={onAskSidekick}
                    hasMoreCards={studyLab.hasMoreFlashcards}
                    onLoadMoreCards={studyLab.loadMoreFlashcards}
                  />
                )}

                {activeTab === 'quiz' && (
                  <QuizPanel
                    subject={activeSubject}
                    unitId={activeUnit?.id || ''}
                    topicId={selectedTopicId}
                    topicLabel={scopeLabel}
                    difficulty={difficulty}
                    quizzes={studyLab.quizzes}
                    generating={studyLab.busyAction === 'quiz'}
                    ttsRate={ttsRate}
                    onGenerate={(focusWeakTopics) =>
                      studyLab.generateMaterial({
                        kind: 'quiz',
                        subject: activeSubject,
                        unitId: activeUnit?.id || '',
                        topicId: selectedTopicId,
                        difficulty,
                        focusWeakTopics,
                      })
                    }
                    onAnswerQuestion={studyLab.answerQuizQuestion}
                    onAskSidekick={onAskSidekick}
                  />
                )}

                {activeTab === 'practice' && (
                  <PracticePanel
                    subject={activeSubject}
                    unitId={activeUnit?.id || ''}
                    topicLabel={scopeLabel}
                    difficulty={difficulty}
                    practiceSets={studyLab.practiceSets}
                    generating={studyLab.busyAction === 'practice'}
                    ttsRate={ttsRate}
                    onGenerate={() =>
                      studyLab.generateMaterial({
                        kind: 'practice',
                        subject: activeSubject,
                        unitId: activeUnit?.id || '',
                        topicId: selectedTopicId,
                        difficulty,
                      })
                    }
                    onToggleCheck={studyLab.togglePracticeSelfCheck}
                    onAskSidekick={onAskSidekick}
                  />
                )}

                {activeTab === 'notes' && (
                  <CheatSheetsPanel
                    subject={activeSubject}
                    unitId={activeUnit?.id || ''}
                    topicLabel={scopeLabel}
                    difficulty={difficulty}
                    notes={studyLab.notes}
                    generating={studyLab.busyAction === 'notes'}
                    ttsRate={ttsRate}
                    onGenerate={() =>
                      studyLab.generateMaterial({
                        kind: 'notes',
                        subject: activeSubject,
                        unitId: activeUnit?.id || '',
                        topicId: selectedTopicId,
                        difficulty,
                      })
                    }
                    onAskSidekick={onAskSidekick}
                  />
                )}

                {activeTab === 'mock' && (
                  <MockTestPanel
                    subject={activeSubject}
                    difficulty={difficulty}
                    mockTests={studyLab.mockTests}
                    generating={studyLab.busyAction === 'mock_test'}
                    extraTimePercent={extraTimePercent}
                    ttsRate={ttsRate}
                    onGenerate={(durationMinutes) =>
                      studyLab.generateMaterial({
                        kind: 'mock_test',
                        subject: activeSubject,
                        unitId: activeUnit?.id || '',
                        topicId: null,
                        difficulty,
                        focusWeakTopics: true,
                        durationMinutes,
                      })
                    }
                    onStartTest={studyLab.startMockTest}
                    onSaveAndSubmit={studyLab.saveMockProgressAndSubmit}
                    onAskSidekick={onAskSidekick}
                  />
                )}

                {activeTab === 'pyq' && (
                  <PyqPanel
                    subject={activeSubject}
                    difficulty={difficulty}
                    pyqs={studyLab.pyqs}
                    busy={studyLab.busyAction === 'pyq'}
                    ttsRate={ttsRate}
                    onAnalyzePyq={studyLab.analyzePyq}
                    onAskSidekick={onAskSidekick}
                    onAddPyqTask={(title) => handleAddStudyTask(title)}
                  />
                )}
              </div>
            </div>
          </div>
        </>
      )}
      </>
      )}

      {activeSubject && (
        <>
          <StudyExportModal
            isOpen={exportOpen}
            initialKind={EXPORT_KIND_BY_TAB[activeTab]}
            subject={activeSubject}
            flashcards={studyLab.flashcards}
            quizzes={studyLab.quizzes}
            practiceSets={studyLab.practiceSets}
            notes={studyLab.notes}
            mockTests={studyLab.mockTests}
            onClose={() => setExportOpen(false)}
          />
          <StudyBuilderChat
            isOpen={chatOpen}
            subject={activeSubject}
            studyLab={studyLab}
            onClose={() => setChatOpen(false)}
            onCreated={(kind) => setActiveTab(kind === 'mock_test' ? 'mock' : kind)}
          />
        </>
      )}

      <StudyUploadModal
        isOpen={uploadOpen}
        events={events}
        busy={studyLab.busyAction === 'parse'}
        error={studyLab.error}
        onUpload={async (params) => {
          const id = await studyLab.uploadAndParseSyllabus(params);
          if (id) setSelectedSubjectId(id);
          return id;
        }}
        onClose={() => setUploadOpen(false)}
      />
    </div>
  );
};
