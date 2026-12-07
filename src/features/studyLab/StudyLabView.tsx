import React, { useEffect, useMemo, useState } from 'react';
import type { Timestamp } from 'firebase/firestore';
import { Plus } from 'lucide-react';
import type { CalendarEvent, StudyDifficulty } from '../../types';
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
import type { useStudyLab } from './useStudyLab';

type StudyTab = 'flashcards' | 'quiz' | 'practice' | 'notes' | 'mock' | 'pyq';

interface StudyLabViewProps {
  studyLab: ReturnType<typeof useStudyLab>;
  events: CalendarEvent[];
  onAddTask: (input: TaskInput) => Promise<unknown>;
  onAskSidekick: (prompt: string) => void;
}

const STUDY_TABS: { id: StudyTab; emoji: string; label: string }[] = [
  { id: 'flashcards', emoji: '🃏', label: 'flashcards' },
  { id: 'quiz', emoji: '❓', label: 'quiz' },
  { id: 'practice', emoji: '✍️', label: '2/5/10m' },
  { id: 'notes', emoji: '📝', label: 'cheat sheet' },
  { id: 'mock', emoji: '🎯', label: 'mock test' },
  { id: 'pyq', emoji: '📄', label: 'PYQs' },
];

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
}) => {
  const [uploadOpen, setUploadOpen] = useState(false);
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
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-xs font-bold text-[#3F292B]/75">
            upload syllabus, notes, slides or PYQs · real Gemini active recall
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#3F292B] leading-tight mt-0.5">
            study lab 🧪
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>upload syllabus / notes</span>
        </button>
      </header>

      {studyLab.error && (
        <div className="rounded-2xl border-2 border-[#670626] bg-[#FFBDC5] px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#670626]">
          <span>⚠️ {studyLab.error}</span>
          <button
            type="button"
            onClick={() => studyLab.setError(null)}
            className="neo-pill bg-white text-[#3F292B] px-2.5 py-0.5 cursor-pointer"
          >
            ok
          </button>
        </div>
      )}

      {studyLab.loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 h-64 rounded-2xl border-2 border-[#3F292B]/25 bg-white/70 animate-pulse" />
          <div className="lg:col-span-8 h-80 rounded-2xl border-2 border-[#3F292B]/25 bg-white/70 animate-pulse" />
        </div>
      ) : !activeSubject ? (
        <div className="neo-card p-8 sm:p-10 text-center space-y-4">
          <div className="text-5xl">🧪</div>
          <h2 className="text-2xl font-extrabold text-[#3F292B]">
            no subjects uploaded yet ✨ add your first syllabus or notes
          </h2>
          <p className="text-sm text-[#3F292B]/80 max-w-md mx-auto leading-relaxed">
            drop a PDF, lecture slide deck (PPTX), Word doc (DOCX), image of handwritten notes, or
            paste text — Gemini splits it into units &amp; topics and builds flashcards, MCQs,
            2/5/10-mark answers, cheat sheets, timed mocks, and PYQ predictions.
          </p>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>upload your first syllabus</span>
          </button>
        </div>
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
                  className={`neo-pill px-3.5 py-2 text-xs font-extrabold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#3F292B] text-[#FFFDD0]'
                      : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                  }`}
                >
                  📚 {subj.name}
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
            <div className="lg:col-span-8 space-y-4">
              {/* Mode Tabs + Difficulty Selector */}
              <div className="neo-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#CDBDFF]">
                <div className="flex flex-wrap gap-1.5">
                  {STUDY_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`neo-pill px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? 'bg-[#3F292B] text-[#FFFDD0]'
                            : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        <span>{tab.emoji}</span>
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
                        className={`px-2.5 py-1 rounded-full font-mono-label text-[10px] font-bold cursor-pointer transition-colors ${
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
