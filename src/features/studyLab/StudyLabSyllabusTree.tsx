import React, { useState } from 'react';
import { Calendar, CheckSquare, Edit3, Plus, Trash2, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { CalendarEvent, StudySubject, StudyUnit } from '../../types';
import { getWeakTopicsForSubject } from './useStudyLab';

interface StudyLabSyllabusTreeProps {
  subject: StudySubject;
  selectedUnitId: string;
  selectedTopicId: string | null;
  events: CalendarEvent[];
  onSelectScope: (unitId: string, topicId: string | null) => void;
  onUpdateSubject: (
    subjectId: string,
    patch: { name?: string; linkedEventId?: string | null; units?: StudyUnit[] }
  ) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
  onAddRevisionTask: (title: string, linkedEvent?: CalendarEvent | null) => Promise<void>;
}

export const StudyLabSyllabusTree: React.FC<StudyLabSyllabusTreeProps> = ({
  subject,
  selectedUnitId,
  selectedTopicId,
  events,
  onSelectScope,
  onUpdateSubject,
  onDeleteSubject,
  onAddRevisionTask,
}) => {
  const [editingTree, setEditingTree] = useState(false);
  const [subjectNameDraft, setSubjectNameDraft] = useState(subject.name);
  const [newUnitTitle, setNewUnitTitle] = useState('');
  const [newTopicDrafts, setNewTopicDrafts] = useState<Record<string, string>>({});
  const [taskAddedToast, setTaskAddedToast] = useState<string | null>(null);

  const weakTopics = getWeakTopicsForSubject(subject);
  const weakMap = new Map(weakTopics.map((w) => [w.topicTitle.toLowerCase(), w.accuracyPct]));

  const examEvents = events.filter(
    (e) => e.type === 'exam' || e.type === 'quiz' || e.type === 'hackathon'
  );
  const linkedEvent =
    events.find((e) => e.id === subject.linkedEventId) ?? null;

  const triggerAddTask = async (label: string) => {
    await onAddRevisionTask(label, linkedEvent);
    setTaskAddedToast(`added "${label}" to to-do`);
    window.setTimeout(() => setTaskAddedToast(null), 2500);
  };

  const handleRenameSubject = async () => {
    const trimmed = subjectNameDraft.trim();
    if (!trimmed || trimmed === subject.name) return;
    await onUpdateSubject(subject.id, { name: trimmed });
  };

  const handleAddUnit = async () => {
    const title = newUnitTitle.trim();
    if (!title) return;
    const nextUnits: StudyUnit[] = [
      ...subject.units,
      {
        id: `unit_${Date.now()}`,
        title: title.slice(0, 120),
        topics: [{ id: `top_${Date.now()}`, title: `${title} Overview`.slice(0, 140) }],
      },
    ];
    setNewUnitTitle('');
    await onUpdateSubject(subject.id, { units: nextUnits });
  };

  const handleDeleteUnit = async (unitId: string) => {
    if (subject.units.length <= 1) return;
    const nextUnits = subject.units.filter((u) => u.id !== unitId);
    await onUpdateSubject(subject.id, { units: nextUnits });
    if (selectedUnitId === unitId && nextUnits[0]) {
      onSelectScope(nextUnits[0].id, null);
    }
  };

  const handleRenameUnit = async (unitId: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const nextUnits = subject.units.map((u) =>
      u.id === unitId ? { ...u, title: trimmed.slice(0, 120) } : u
    );
    await onUpdateSubject(subject.id, { units: nextUnits });
  };

  const handleAddTopic = async (unitId: string) => {
    const draft = (newTopicDrafts[unitId] ?? '').trim();
    if (!draft) return;
    const nextUnits = subject.units.map((u) =>
      u.id === unitId
        ? {
            ...u,
            topics: [
              ...u.topics,
              { id: `top_${Date.now()}`, title: draft.slice(0, 140) },
            ],
          }
        : u
    );
    setNewTopicDrafts((p) => ({ ...p, [unitId]: '' }));
    await onUpdateSubject(subject.id, { units: nextUnits });
  };

  const handleDeleteTopic = async (unitId: string, topicId: string) => {
    const nextUnits = subject.units.map((u) => {
      if (u.id !== unitId) return u;
      return {
        ...u,
        topics: u.topics.filter((t) => t.id !== topicId),
      };
    });
    await onUpdateSubject(subject.id, { units: nextUnits });
    if (selectedTopicId === topicId) {
      onSelectScope(unitId, null);
    }
  };

  return (
    <div className="neo-card p-5 space-y-4">
      {/* Subject Header & Exam Calendar Link */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          {editingTree ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={subjectNameDraft}
                onChange={(e) => setSubjectNameDraft(e.target.value)}
                onBlur={() => void handleRenameSubject()}
                className="neo-input w-full px-3 py-1.5 text-[0.9375rem] font-extrabold text-[#3F292B]"
              />
            </div>
          ) : (
            <h2 className="font-display text-[1.125rem] font-extrabold text-[#3F292B] break-words inline-flex items-center gap-2">
              <Emoji name="books" size={20} />
              <span>{subject.name}</span>
            </h2>
          )}
          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/70">
            {subject.units.length} {subject.units.length === 1 ? 'unit' : 'units'} ·{' '}
            {subject.sourceFileName ? `from ${subject.sourceFileName}` : 'from pasted notes'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSubjectNameDraft(subject.name);
              setEditingTree((v) => !v);
            }}
            aria-label="edit syllabus units and topics"
            className={`neo-pill px-3 py-1.5 text-[0.8125rem] inline-flex items-center gap-1 cursor-pointer ${
              editingTree ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>{editingTree ? 'done' : 'edit'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onDeleteSubject(subject.id)}
            aria-label={`delete subject "${subject.name}"`}
            className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Link Subject to Exam in Event Calendar */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-3.5 space-y-1.5">
        <label className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          <span>linked calendar exam</span>
        </label>
        <select
          value={subject.linkedEventId || ''}
          onChange={(e) =>
            void onUpdateSubject(subject.id, {
              linkedEventId: e.target.value || null,
            })
          }
          className="w-full rounded-[14px] border-2 border-[#3F292B] bg-white px-3 py-2 text-[0.875rem] font-bold text-[#3F292B]"
        >
          <option value="">not linked to an exam yet</option>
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
        {linkedEvent && (
          <p className="font-mono-label text-[0.8125rem] font-medium text-[#004F49] inline-flex items-center gap-1.5 pt-0.5">
            <Emoji name="spiral-calendar" size={14} />
            <span>
              synced due date:{' '}
              {linkedEvent.startAt.toDate().toLocaleDateString('en-US', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </p>
        )}
      </div>

      {/* Weak Topics Alert Strip */}
      {weakTopics.length > 0 && (
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5] p-3.5 space-y-1.5">
          <p className="font-mono-label text-[0.8125rem] font-medium text-[#670626] inline-flex items-center gap-1.5">
            <Emoji name="warning" size={16} />
            <span>weak topics detected from quizzes</span>
          </p>
          <div className="flex flex-wrap gap-1.5">
            {weakTopics.slice(0, 4).map((w) => (
              <span
                key={w.topicTitle}
                className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-2.5 py-1 text-[0.8125rem]"
              >
                {w.topicTitle} ({w.accuracyPct}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {taskAddedToast && (
        <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#004F49] text-[#FFFDD0] px-3.5 py-2 font-mono-label text-[0.8125rem] font-medium inline-flex items-center gap-1.5 w-full">
          <Emoji name="check" size={16} />
          <span>{taskAddedToast}</span>
        </div>
      )}

      {/* Units -> Topics Tree */}
      <div className="space-y-3 max-h-[460px] overflow-y-auto pr-0.5 sidebar-scroll">
        {subject.units.map((unit) => {
          const unitSelected = selectedUnitId === unit.id && selectedTopicId === null;
          return (
            <div
              key={unit.id}
              className="rounded-[18px] border-2 border-[#3F292B] bg-white p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                {editingTree ? (
                  <input
                    type="text"
                    defaultValue={unit.title}
                    onBlur={(e) => void handleRenameUnit(unit.id, e.target.value)}
                    className="flex-1 min-w-0 rounded-[14px] border-2 border-[#3F292B] px-2.5 py-1.5 text-[0.875rem] font-extrabold text-[#3F292B]"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectScope(unit.id, null)}
                    className={`flex-1 min-w-0 text-left px-3 py-2 rounded-[14px] text-[0.875rem] font-extrabold cursor-pointer transition-colors inline-flex items-center gap-2 ${
                      unitSelected
                        ? 'bg-[#3F292B] text-[#FFFDD0]'
                        : 'bg-[#FEFFAF]/80 text-[#3F292B] hover:bg-[#CDBDFF]'
                    }`}
                  >
                    <Emoji name="folder" size={16} />
                    <span className="truncate">{unit.title}</span>
                  </button>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  {!editingTree && (
                    <button
                      type="button"
                      onClick={() =>
                        void triggerAddTask(
                          `revise ${unit.title} flashcards (${subject.name})`
                        )
                      }
                      title="add revision task to to-do list"
                      className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-1 text-[0.8125rem] inline-flex items-center gap-1 cursor-pointer hover:bg-[#CDBDFF]"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>+ task</span>
                    </button>
                  )}
                  {editingTree && subject.units.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteUnit(unit.id)}
                      aria-label={`delete unit "${unit.title}"`}
                      className="w-8 h-8 rounded-[10px] hover:bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <ul className="space-y-1.5 pl-2">
                {unit.topics.map((topic) => {
                  const topicSelected =
                    selectedUnitId === unit.id && selectedTopicId === topic.id;
                  const weakPct = weakMap.get(topic.title.toLowerCase());
                  return (
                    <li key={topic.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectScope(unit.id, topic.id)}
                        className={`flex-1 min-w-0 text-left px-3 py-2 rounded-[14px] border text-[0.875rem] font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          topicSelected
                            ? 'border-[#3F292B] bg-[#CDBDFF] text-[#3F292B]'
                            : 'border-[#3F292B]/25 bg-[#FFFDD0]/65 text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        <span className="truncate">{topic.title}</span>
                        {weakPct !== undefined && (
                          <span className="rounded-full bg-[#670626] text-[#FFFDD0] px-2 py-0.5 font-mono-label text-[0.8125rem] shrink-0">
                            {weakPct}%
                          </span>
                        )}
                      </button>
                      {editingTree && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteTopic(unit.id, topic.id)}
                          aria-label={`remove topic "${topic.title}"`}
                          className="w-7 h-7 rounded-[10px] hover:bg-[#FFBDC5] text-[#670626] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {editingTree && (
                <div className="flex gap-2 pt-1 pl-2">
                  <input
                    type="text"
                    value={newTopicDrafts[unit.id] ?? ''}
                    onChange={(e) =>
                      setNewTopicDrafts((p) => ({ ...p, [unit.id]: e.target.value }))
                    }
                    placeholder="add topic..."
                    className="flex-1 min-w-0 rounded-[14px] border-2 border-[#3F292B] px-3 py-1.5 text-[0.875rem]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddTopic(unit.id)}
                    className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] cursor-pointer"
                  >
                    + topic
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {editingTree && (
          <div className="flex gap-2 pt-1">
            <input
              type="text"
              value={newUnitTitle}
              onChange={(e) => setNewUnitTitle(e.target.value)}
              placeholder="new unit title..."
              className="flex-1 min-w-0 rounded-[14px] border-2 border-[#3F292B] bg-white px-3 py-2 text-[0.875rem]"
            />
            <button
              type="button"
              onClick={() => void handleAddUnit()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-3.5 py-2 text-[0.875rem] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>unit</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
