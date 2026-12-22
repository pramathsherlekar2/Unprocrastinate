import React, { useMemo, useState } from 'react';
import { ChevronDown, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { StudySubject, StudyUnit } from '../../types';
import type { useStudyLab } from './useStudyLab';

/**
 * Syllabus checklist: every subject's units and topics with a tick box, so a
 * student can see what's left to study and what's done. Subjects come from
 * Study Lab (uploaded syllabus) or can be typed / pasted in by hand.
 */

type StudyLabApi = ReturnType<typeof useStudyLab>;

function rid(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

const UNIT_LINE = /^\s*(#+\s*|(unit|module|chapter|part|section)\b)/i;
const BULLET = /^\s*([-*•◦▪]|\d+[.)]|[a-z][.)]|[ivx]+[.)])\s+/i;

/**
 * Turns pasted syllabus text into units and topics.
 *  - "Unit 1: A, B, C" → unit "Unit 1" with topics A, B, C
 *  - "# Unit 2" or "Module 3 - Trees" → a new unit; following lines are its topics
 *  - long comma-separated lines are split into separate topics
 */
export function parseSyllabusText(text: string): StudyUnit[] {
  const units: StudyUnit[] = [];
  let current: StudyUnit | null = null;
  const splitTopics = (line: string) =>
    (line.includes(',') || line.includes(';') ? line.split(/[,;]/) : [line])
      .map((t) => t.replace(BULLET, '').replace(/[.\s]+$/, '').trim())
      .filter((t) => t.length > 1)
      .map((t) => ({ id: rid('t_'), title: t.slice(0, 140) }));

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (UNIT_LINE.test(line)) {
      const cleaned = line.replace(/^#+\s*/, '');
      const sep = cleaned.search(/[:\u2013\u2014-]\s/);
      const title = (sep > 0 ? cleaned.slice(0, sep) : cleaned).trim();
      const rest = sep > 0 ? cleaned.slice(sep + 1).trim() : '';
      current = { id: rid('u_'), title: title.slice(0, 140) || `Unit ${units.length + 1}`, topics: [] };
      units.push(current);
      if (rest) {
        // "Unit 1 - Trees: AVL, B-trees" keeps "Trees" in the title when there's a second colon
        const colon = rest.indexOf(':');
        if (colon > 0 && colon < 60) {
          current.title = `${current.title} – ${rest.slice(0, colon).trim()}`.slice(0, 140);
          current.topics.push(...splitTopics(rest.slice(colon + 1)));
        } else if (rest.includes(',') || rest.includes(';')) {
          current.topics.push(...splitTopics(rest));
        } else {
          current.title = `${current.title} – ${rest}`.slice(0, 140);
        }
      }
      continue;
    }
    if (!current) {
      current = { id: rid('u_'), title: 'Topics', topics: [] };
      units.push(current);
    }
    if ((line.length > 40 && line.includes(',')) || line.includes(';')) current.topics.push(...splitTopics(line));
    else current.topics.push({ id: rid('t_'), title: line.replace(BULLET, '').replace(/[.\s]+$/, '').slice(0, 140) });
  }
  return units
    .filter((u) => u.title || u.topics.length)
    .slice(0, 30)
    .map((u) => ({ ...u, topics: u.topics.slice(0, 60) }));
}

/** Items that can be ticked: each topic, or the unit itself when it has no topics. */
function checkItems(subject: StudySubject): string[] {
  return subject.units.flatMap((u) => (u.topics.length ? u.topics.map((t) => t.id) : [u.id]));
}

const ProgressBar: React.FC<{ done: number; total: number; tone?: string }> = ({ done, total, tone = '#004F49' }) => {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="w-full h-3 rounded-full border-2 border-[#3F292B] bg-white overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: tone }} />
    </div>
  );
};

interface SyllabusChecklistPanelProps {
  studyLab: StudyLabApi;
  onUploadSyllabus: () => void;
}

export const SyllabusChecklistPanel: React.FC<SyllabusChecklistPanelProps> = ({ studyLab, onUploadSyllabus }) => {
  const { subjects } = studyLab;
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newText, setNewText] = useState('');
  const [saving, setSaving] = useState(false);
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(subjects[0] ? [subjects[0].id] : []));
  const [editingId, setEditingId] = useState<string | null>(null);

  const overall = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const s of subjects) {
      const items = checkItems(s);
      total += items.length;
      done += items.filter((id) => s.topicChecks?.[id]).length;
    }
    return { done, total };
  }, [subjects]);

  const preview = useMemo(() => (newText.trim() ? parseSyllabusText(newText) : []), [newText]);
  const previewTopics = preview.reduce((n, u) => n + Math.max(1, u.topics.length), 0);

  const toggleOpen = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const create = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    const id = await studyLab.createManualSubject(newName, preview);
    setSaving(false);
    if (id) {
      setCreating(false);
      setNewName('');
      setNewText('');
      setOpenIds((prev) => new Set(prev).add(id));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji emoji="✅" size={26} /> syllabus checklist
          </h2>
          <p className="text-[0.9375rem] font-medium text-[#3F292B]/75">
            tick topics as you finish them. ticked topics also count as done on your Semester Map.
          </p>
        </div>
        {overall.total > 0 && (
          <div className="min-w-[200px] space-y-1">
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 tabular-nums">
              all subjects · {overall.done}/{overall.total} topics · {Math.round((overall.done / overall.total) * 100)}%
            </p>
            <ProgressBar done={overall.done} total={overall.total} />
          </div>
        )}
      </div>

      {/* New subject */}
      {!creating ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold text-[0.9375rem] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> new subject checklist
          </button>
          <button
            type="button"
            onClick={onUploadSyllabus}
            className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 font-bold text-[0.9375rem] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Emoji emoji="📄" size={17} /> upload a syllabus PDF / photo
          </button>
        </div>
      ) : (
        <div className="neo-card bg-[#FEFFAF] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-[1.0625rem] font-bold text-[#3F292B]">new subject checklist</p>
            <button type="button" onClick={() => setCreating(false)} aria-label="cancel" className="w-9 h-9 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value.slice(0, 160))}
            placeholder="subject name, e.g. Data Structures (CS-302)"
            aria-label="subject name"
            className="neo-input w-full bg-white px-3 py-2.5 text-[0.9375rem] text-[#3F292B]"
          />
          <textarea
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            rows={7}
            placeholder={'paste or type the syllabus — one topic per line, or comma-separated:\n\nUnit 1: Arrays, Linked lists, Stacks, Queues\nUnit 2: Trees\nBinary trees\nAVL trees\n# Unit 3 - Graphs\nBFS, DFS, Dijkstra'}
            aria-label="syllabus topics"
            className="neo-input w-full bg-white px-3 py-2.5 text-[0.875rem] font-mono-label text-[#3F292B]"
          />
          {preview.length > 0 && (
            <p className="text-[0.8125rem] font-semibold text-[#3F292B]/80">
              found {preview.length} unit{preview.length === 1 ? '' : 's'} · {previewTopics} topic{previewTopics === 1 ? '' : 's'} — you can edit them after saving.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!newName.trim() || saving}
              onClick={() => void create()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold cursor-pointer disabled:opacity-40"
            >
              {saving ? 'saving…' : 'create checklist'}
            </button>
            <span className="self-center text-[0.8125rem] font-medium text-[#3F292B]/70">
              you can leave the syllabus empty and add units later.
            </span>
          </div>
        </div>
      )}

      {subjects.length === 0 && !creating && (
        <p className="rounded-[18px] border-2 border-dashed border-[#3F292B]/40 bg-white px-4 py-4 text-[0.9375rem] font-semibold text-[#3F292B]/80">
          no subjects yet — create a checklist by pasting your syllabus, or upload the syllabus PDF and the units and topics fill in automatically.
        </p>
      )}

      <div className="space-y-4">
        {subjects.map((s) => (
          <SubjectChecklist
            key={s.id}
            subject={s}
            open={openIds.has(s.id)}
            editing={editingId === s.id}
            onToggleOpen={() => toggleOpen(s.id)}
            onToggleEdit={() => setEditingId((cur) => (cur === s.id ? null : s.id))}
            studyLab={studyLab}
          />
        ))}
      </div>
    </div>
  );
};

const SubjectChecklist: React.FC<{
  subject: StudySubject;
  open: boolean;
  editing: boolean;
  onToggleOpen: () => void;
  onToggleEdit: () => void;
  studyLab: StudyLabApi;
}> = ({ subject, open, editing, onToggleOpen, onToggleEdit, studyLab }) => {
  const checks = subject.topicChecks ?? {};
  const items = checkItems(subject);
  const done = items.filter((id) => checks[id]).length;
  const [unitDraft, setUnitDraft] = useState('');
  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});
  const [nameDraft, setNameDraft] = useState(subject.name);

  const saveUnits = (units: StudyUnit[]) => void studyLab.updateSubject(subject.id, { units: units.slice(0, 30) });

  const addTopic = (unit: StudyUnit) => {
    const text = (topicDrafts[unit.id] ?? '').trim();
    if (!text) return;
    const newTopics = parseSyllabusText(text).flatMap((u) => (u.topics.length ? u.topics : [{ id: rid('t_'), title: u.title }]));
    saveUnits(subject.units.map((u) => (u.id === unit.id ? { ...u, topics: [...u.topics, ...newTopics].slice(0, 60) } : u)));
    setTopicDrafts((d) => ({ ...d, [unit.id]: '' }));
  };

  return (
    <section className="neo-card bg-white p-4 sm:p-5 space-y-3">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggleOpen}
          aria-expanded={open}
          className="min-w-0 flex-1 text-left cursor-pointer space-y-1.5"
        >
          <span className="flex items-center gap-2 min-w-0">
            <ChevronDown className={`w-5 h-5 shrink-0 text-[#3F292B] transition-transform ${open ? '' : '-rotate-90'}`} />
            <span className="font-display text-[1.125rem] font-bold text-[#3F292B] break-words min-w-0">{subject.name}</span>
            {items.length > 0 && done === items.length && <span className="shrink-0">🏆</span>}
          </span>
          <span className="flex items-center gap-3 pl-7">
            <span className="flex-1">
              <ProgressBar done={done} total={items.length} />
            </span>
            <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 tabular-nums shrink-0">
              {done}/{items.length}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleEdit}
          aria-pressed={editing}
          aria-label={editing ? 'finish editing' : 'edit syllabus'}
          className={`w-10 h-10 shrink-0 rounded-[12px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer ${
            editing ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FEFFAF] text-[#3F292B]'
          }`}
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>

      {open && (
        <div className="space-y-3 pl-0 sm:pl-7">
          {editing && (
            <div className="flex flex-wrap gap-2">
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value.slice(0, 160))}
                aria-label="subject name"
                className="neo-input flex-1 min-w-[180px] bg-white px-3 py-2 text-[0.9375rem] text-[#3F292B]"
              />
              <button
                type="button"
                disabled={!nameDraft.trim() || nameDraft.trim() === subject.name}
                onClick={() => void studyLab.updateSubject(subject.id, { name: nameDraft.trim() })}
                className="neo-btn bg-white text-[#3F292B] px-3 py-2 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-40"
              >
                rename
              </button>
            </div>
          )}

          {subject.units.length === 0 && (
            <p className="text-[0.875rem] font-semibold text-[#3F292B]/70">
              no units yet — tap ✏️ to add units and topics.
            </p>
          )}

          {subject.units.map((unit) => {
            const unitItems = unit.topics.length ? unit.topics.map((t) => t.id) : [unit.id];
            const unitDone = unitItems.filter((id) => checks[id]).length;
            const allDone = unitDone === unitItems.length;
            return (
              <div key={unit.id} className="rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0] p-3 space-y-2">
                <div className="flex items-center gap-2 min-w-0">
                  {unit.topics.length === 0 ? (
                    <CheckBox
                      checked={Boolean(checks[unit.id])}
                      label={unit.title}
                      onChange={(v) => void studyLab.setTopicsChecked(subject.id, [unit.id], v)}
                    />
                  ) : null}
                  <span className={`min-w-0 flex-1 font-bold text-[0.9375rem] text-[#3F292B] break-words ${unit.topics.length === 0 && checks[unit.id] ? 'line-through opacity-60' : ''}`}>
                    {unit.title}
                  </span>
                  {unit.topics.length > 0 && (
                    <>
                      <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75 tabular-nums shrink-0">
                        {unitDone}/{unitItems.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => void studyLab.setTopicsChecked(subject.id, unitItems, !allDone)}
                        className="neo-pill bg-white text-[#3F292B] px-2.5 py-0.5 text-[0.75rem] font-bold cursor-pointer shrink-0"
                      >
                        {allDone ? 'untick all' : 'tick all'}
                      </button>
                    </>
                  )}
                  {editing && (
                    <button
                      type="button"
                      aria-label={`delete ${unit.title}`}
                      onClick={() => {
                        if (window.confirm(`delete "${unit.title}" and its topics?`)) saveUnits(subject.units.filter((u) => u.id !== unit.id));
                      }}
                      className="w-8 h-8 shrink-0 rounded-[10px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer text-[#670626]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {unit.topics.length > 0 && (
                  <ul className="space-y-1.5">
                    {unit.topics.map((t) => (
                      <li key={t.id} className="flex items-start gap-2.5 min-w-0">
                        <CheckBox
                          checked={Boolean(checks[t.id])}
                          label={t.title}
                          onChange={(v) => void studyLab.setTopicsChecked(subject.id, [t.id], v)}
                        />
                        <span className={`min-w-0 flex-1 text-[0.9375rem] font-medium text-[#3F292B] break-words pt-0.5 ${checks[t.id] ? 'line-through opacity-60' : ''}`}>
                          {t.title}
                        </span>
                        {editing && (
                          <button
                            type="button"
                            aria-label={`delete topic ${t.title}`}
                            onClick={() =>
                              saveUnits(subject.units.map((u) => (u.id === unit.id ? { ...u, topics: u.topics.filter((x) => x.id !== t.id) } : u)))
                            }
                            className="w-7 h-7 shrink-0 rounded-[8px] flex items-center justify-center cursor-pointer text-[#3F292B]/60 hover:text-[#670626]"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {editing && (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      addTopic(unit);
                    }}
                  >
                    <input
                      value={topicDrafts[unit.id] ?? ''}
                      onChange={(e) => setTopicDrafts((d) => ({ ...d, [unit.id]: e.target.value.slice(0, 600) }))}
                      placeholder="add topic (or several, comma-separated)"
                      aria-label={`add topic to ${unit.title}`}
                      className="neo-input flex-1 min-w-0 bg-white px-3 py-1.5 text-[0.875rem] text-[#3F292B]"
                    />
                    <button type="submit" className="neo-btn bg-[#670626] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer">
                      add
                    </button>
                  </form>
                )}
              </div>
            );
          })}

          {editing && subject.units.length < 30 && (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const title = unitDraft.trim();
                if (!title) return;
                saveUnits([...subject.units, { id: rid('u_'), title: title.slice(0, 140), topics: [] }]);
                setUnitDraft('');
              }}
            >
              <input
                value={unitDraft}
                onChange={(e) => setUnitDraft(e.target.value.slice(0, 140))}
                placeholder="new unit, e.g. Unit 4 – Sorting"
                aria-label="new unit"
                className="neo-input flex-1 min-w-0 bg-white px-3 py-2 text-[0.875rem] text-[#3F292B]"
              />
              <button type="submit" className="neo-btn bg-white text-[#3F292B] px-3 py-2 text-[0.8125rem] font-bold cursor-pointer inline-flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> unit
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
};

const CheckBox: React.FC<{ checked: boolean; label: string; onChange: (v: boolean) => void }> = ({ checked, label, onChange }) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    aria-label={checked ? `untick ${label}` : `tick ${label}`}
    onClick={() => onChange(!checked)}
    className={`w-6 h-6 shrink-0 rounded-[8px] border-2 border-[#3F292B] flex items-center justify-center text-[0.8125rem] font-extrabold cursor-pointer transition-colors ${
      checked ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-[#3F292B]/20 hover:bg-[#FEFFAF]'
    }`}
  >
    ✓
  </button>
);
