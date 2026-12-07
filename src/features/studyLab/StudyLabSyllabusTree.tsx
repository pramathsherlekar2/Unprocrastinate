import React, { useState } from 'react';
import { Calendar, CheckSquare, Edit3, Plus, Trash2, X } from 'lucide-react';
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
    setTaskAddedToast(`added "${label}" to to-do ✅`);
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
    <div className="neo-card p-4 sm:p-5 space-y-4">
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
                className="w-full rounded-xl border-2 border-[#3F292B] bg-white px-2.5 py-1 text-sm font-extrabold text-[#3F292B]"
              />
            </div>
          ) : (
            <h2 className="text-lg font-extrabold text-[#3F292B] break-words">
              📚 {subject.name}
            </h2>
          )}
          <p className="font-mono-label text-[10px] text-[#3F292B]/70">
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
            className={`neo-pill px-2.5 py-1 text-[11px] inline-flex items-center gap-1 cursor-pointer ${
              editingTree ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FEFFAF] text-[#3F292B]'
            }`}
          >
            <Edit3 className="w-3 h-3" />
            <span>{editingTree ? 'done' : 'edit'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onDeleteSubject(subject.id)}
            aria-label={`delete subject "${subject.name}"`}
            className="w-8 h-8 rounded-xl border-2 border-[#3F292B] bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Link Subject to Exam in Event Calendar */}
      <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0] p-3 space-y-1.5">
        <label className="font-mono-label text-[10px] font-bold text-[#3F292B]/75 flex items-center gap-1">
          <Calendar className="w-3 h-3" />
          <span>linked calendar exam</span>
        </label>
        <select
          value={subject.linkedEventId || ''}
          onChange={(e) =>
            void onUpdateSubject(subject.id, {
              linkedEventId: e.target.value || null,
            })
          }
          className="w-full rounded-xl border-2 border-[#3F292B] bg-white px-2.5 py-1.5 text-xs font-bold text-[#3F292B]"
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
          <p className="font-mono-label text-[10px] font-bold text-[#004F49]">
            🗓️ synced due date:{' '}
            {linkedEvent.startAt.toDate().toLocaleDateString('en-US', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </p>
        )}
      </div>

      {/* Weak Topics Alert Strip */}
      {weakTopics.length > 0 && (
        <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFBDC5] p-3 space-y-1">
          <p className="font-mono-label text-[10px] font-extrabold text-[#670626]">
            ⚠️ weak topics detected from quizzes
          </p>
          <div className="flex flex-wrap gap-1.5">
            {weakTopics.slice(0, 4).map((w) => (
              <span
                key={w.topicTitle}
                className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-2 py-0.5 text-[10px]"
              >
                {w.topicTitle} ({w.accuracyPct}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {taskAddedToast && (
        <div className="rounded-xl border-2 border-[#3F292B] bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 font-mono-label text-[11px] font-bold">
          {taskAddedToast}
        </div>
      )}

      {/* Units -> Topics Tree */}
      <div className="space-y-3 max-h-[460px] overflow-y-auto pr-0.5">
        {subject.units.map((unit) => {
          const unitSelected = selectedUnitId === unit.id && selectedTopicId === null;
          return (
            <div
              key={unit.id}
              className="rounded-2xl border-2 border-[#3F292B] bg-white p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                {editingTree ? (
                  <input
                    type="text"
                    defaultValue={unit.title}
                    onBlur={(e) => void handleRenameUnit(unit.id, e.target.value)}
                    className="flex-1 min-w-0 rounded-lg border border-[#3F292B] px-2 py-1 text-xs font-extrabold text-[#3F292B]"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectScope(unit.id, null)}
                    className={`flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      unitSelected
                        ? 'bg-[#3F292B] text-[#FFFDD0]'
                        : 'bg-[#FEFFAF]/80 text-[#3F292B] hover:bg-[#CDBDFF]'
                    }`}
                  >
                    📂 {unit.title}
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
                      className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2 py-1 text-[10px] inline-flex items-center gap-1 cursor-pointer hover:bg-[#CDBDFF]"
                    >
                      <CheckSquare className="w-3 h-3" />
                      <span>+ task</span>
                    </button>
                  )}
                  {editingTree && subject.units.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteUnit(unit.id)}
                      aria-label={`delete unit "${unit.title}"`}
                      className="w-7 h-7 rounded-lg hover:bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <ul className="space-y-1 pl-2">
                {unit.topics.map((topic) => {
                  const topicSelected =
                    selectedUnitId === unit.id && selectedTopicId === topic.id;
                  const weakPct = weakMap.get(topic.title.toLowerCase());
                  return (
                    <li key={topic.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectScope(unit.id, topic.id)}
                        className={`flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          topicSelected
                            ? 'border-[#3F292B] bg-[#CDBDFF] text-[#3F292B]'
                            : 'border-[#3F292B]/25 bg-[#FFFDD0]/65 text-[#3F292B] hover:bg-[#FEFFAF]'
                        }`}
                      >
                        <span className="truncate">{topic.title}</span>
                        {weakPct !== undefined && (
                          <span className="rounded-full bg-[#670626] text-[#FFFDD0] px-1.5 py-0.5 font-mono-label text-[9px] shrink-0">
                            {weakPct}%
                          </span>
                        )}
                      </button>
                      {editingTree && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteTopic(unit.id, topic.id)}
                          aria-label={`remove topic "${topic.title}"`}
                          className="w-6 h-6 rounded-lg hover:bg-[#FFBDC5] text-[#670626] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              {editingTree && (
                <div className="flex gap-1.5 pt-1 pl-2">
                  <input
                    type="text"
                    value={newTopicDrafts[unit.id] ?? ''}
                    onChange={(e) =>
                      setNewTopicDrafts((p) => ({ ...p, [unit.id]: e.target.value }))
                    }
                    placeholder="add topic..."
                    className="flex-1 min-w-0 rounded-lg border border-[#3F292B] px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddTopic(unit.id)}
                    className="neo-pill bg-[#004F49] text-[#FFFDD0] px-2.5 py-1 text-[10px] cursor-pointer"
                  >
                    + topic
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {editingTree && (
          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newUnitTitle}
              onChange={(e) => setNewUnitTitle(e.target.value)}
              placeholder="new unit title..."
              className="flex-1 min-w-0 rounded-xl border-2 border-[#3F292B] bg-white px-2.5 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => void handleAddUnit()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>unit</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
