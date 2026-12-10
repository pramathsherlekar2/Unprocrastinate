import React, { useState } from 'react';
import { Edit3, Pin, Plus, Trash2, X } from 'lucide-react';
import type {
  GoalStep,
  Habit,
  HabitLog,
  ManifestGoal,
  ManifestGoalCategory,
  TaskFont,
  TaskItem,
  VisionItemKind,
} from '../../types';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { GOAL_CATEGORIES } from './manifestPacks';
import { computeGoalProgress } from './useManifest';
import { usePetContext } from '../pets/PetContext';

interface GoalsProgressPanelProps {
  goals: ManifestGoal[];
  tasks: TaskItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  todayKey: string;
  onAddGoal: (input: {
    title: string;
    emoji: string;
    category: ManifestGoalCategory;
    targetDate: string | null;
    linkedTaskIds: string[];
    linkedHabitIds: string[];
    accentHex: string;
  }) => Promise<string | null>;
  onUpdateGoal: (
    goalId: string,
    patch: Partial<
      Pick<
        ManifestGoal,
        | 'title'
        | 'emoji'
        | 'category'
        | 'targetDate'
        | 'linkedTaskIds'
        | 'linkedHabitIds'
        | 'accentHex'
      >
    >
  ) => Promise<void>;
  onDeleteGoal: (goalId: string) => Promise<void>;
  onSetGoalAchieved?: (goalId: string, achieved: boolean) => Promise<void>;
  onSetGoalSteps?: (goalId: string, steps: GoalStep[]) => Promise<void>;
  onPinToVisionBoard: (input: {
    kind: VisionItemKind;
    title: string;
    caption: string;
    imageDataUrl: string | null;
    goalId: string | null;
    bgHex: string;
    textColor: string;
    font: TaskFont;
    tiltDeg: number;
  }) => Promise<string | null>;
}

const GOAL_EMOJIS = ['🎯', '📚', '💼', '🏆', '💪', '🧠', '🚀', '✨'];

export const GoalsProgressPanel: React.FC<GoalsProgressPanelProps> = ({
  goals,
  tasks,
  habits,
  habitLogs,
  todayKey,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onSetGoalAchieved,
  onSetGoalSteps,
  onPinToVisionBoard,
}) => {
  const petCtx = usePetContext();
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('🎯');
  const [category, setCategory] = useState<ManifestGoalCategory>('academic');
  const [targetDate, setTargetDate] = useState('');
  const [linkedTaskIds, setLinkedTaskIds] = useState<string[]>([]);
  const [linkedHabitIds, setLinkedHabitIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [pinnedMsg, setPinnedMsg] = useState<string | null>(null);

  const activeHabits = habits.filter((h) => !h.archived);

  const openNew = () => {
    setEditingGoalId(null);
    setTitle('');
    setEmoji('🎯');
    setCategory('academic');
    setTargetDate('');
    setLinkedTaskIds([]);
    setLinkedHabitIds([]);
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (g: ManifestGoal) => {
    setEditingGoalId(g.id);
    setTitle(g.title);
    setEmoji(g.emoji);
    setCategory(g.category);
    setTargetDate(g.targetDate || '');
    setLinkedTaskIds(g.linkedTaskIds);
    setLinkedHabitIds(g.linkedHabitIds);
    setError(null);
    setFormOpen(true);
  };

  const toggleId = (list: string[], id: string, max: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id].slice(0, max);

  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('give your goal a title first.');
      return;
    }
    const catMeta = GOAL_CATEGORIES.find((c) => c.id === category) ?? GOAL_CATEGORIES[0];
    setSaving(true);
    setError(null);
    try {
      if (editingGoalId) {
        await onUpdateGoal(editingGoalId, {
          title: title.trim(),
          emoji,
          category,
          targetDate: targetDate || null,
          linkedTaskIds,
          linkedHabitIds,
          accentHex: catMeta.accentHex,
        });
      } else {
        await onAddGoal({
          title: title.trim(),
          emoji,
          category,
          targetDate: targetDate || null,
          linkedTaskIds,
          linkedHabitIds,
          accentHex: catMeta.accentHex,
        });
      }
      setFormOpen(false);
      setEditingGoalId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save goal');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="neo-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 bg-[#CDBDFF]">
        <div>
          <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="target" size={24} />
            <span>goals &amp; real progress</span>
          </h2>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/85 mt-1">
            link each goal to real tasks &amp; habits so the bar moves only when you do
          </p>
        </div>
        <button
          type="button"
          onClick={() => (formOpen ? setFormOpen(false) : openNew())}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{formOpen ? 'close' : 'new goal'}</span>
        </button>
      </div>

      {pinnedMsg && (
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 text-[0.875rem] font-extrabold text-[#3F292B] flex items-center gap-2">
          <Emoji name="pushpin" size={18} />
          <span>{pinnedMsg}</span>
        </div>
      )}

      {formOpen && (
        <form onSubmit={handleSave} noValidate className="neo-card p-5 sm:p-6 space-y-5 bg-white">
          <div className="flex flex-wrap items-center gap-2">
            {GOAL_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                aria-label={`choose emoji ${em}`}
                className={`w-11 h-11 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer transition-transform ${
                  emoji === em
                    ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] -translate-y-0.5'
                    : 'bg-white hover:bg-[#FFFDD0]'
                }`}
              >
                <Emoji emoji={em} size={22} />
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                goal title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(null);
                }}
                maxLength={160}
                placeholder="e.g. land summer SWE internship / 9.2 SGPA"
                className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
              />
              {error && (
                <p role="alert" className="mt-1.5 text-[0.8125rem] font-bold text-[#670626]">
                  {error}
                </p>
              )}
            </div>

            <div>
              <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                target date (optional)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {GOAL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`neo-pill px-3.5 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  category === cat.id
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0] text-[#3F292B]'
                }`}
              >
                <Emoji emoji={cat.emoji} size={16} />
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          {/* Link real tasks and habits */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/60 p-4 space-y-2.5">
              <p className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="check" size={16} />
                <span>link tasks ({linkedTaskIds.length} selected)</span>
              </p>
              {tasks.length === 0 ? (
                <p className="text-[0.875rem] text-[#3F292B]/80">
                  no tasks in your to-do list yet — add tasks anytime and link them here.
                </p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {tasks.slice(0, 35).map((t) => {
                    const checked = linkedTaskIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-[14px] border-2 cursor-pointer text-[0.875rem] font-bold ${
                          checked
                            ? 'bg-[#CDBDFF] border-[#3F292B]'
                            : 'bg-white border-[#3F292B]/30'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setLinkedTaskIds((prev) => toggleId(prev, t.id, 50))
                          }
                          className="accent-[#670626] w-4 h-4"
                        />
                        <span className={`truncate ${t.completed ? 'line-through opacity-75' : ''}`}>
                          {t.title}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/60 p-4 space-y-2.5">
              <p className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="fire" size={16} />
                <span>link habits ({linkedHabitIds.length} selected)</span>
              </p>
              {activeHabits.length === 0 ? (
                <p className="text-[0.875rem] text-[#3F292B]/80">
                  no habits created yet — add habits in Habit tracker to link them here.
                </p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {activeHabits.map((h) => {
                    const checked = linkedHabitIds.includes(h.id);
                    return (
                      <label
                        key={h.id}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-[14px] border-2 cursor-pointer text-[0.875rem] font-bold ${
                          checked
                            ? 'bg-[#FEFFAF] border-[#3F292B]'
                            : 'bg-white border-[#3F292B]/30'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setLinkedHabitIds((prev) => toggleId(prev, h.id, 30))
                          }
                          className="accent-[#004F49] w-4 h-4"
                        />
                        <Emoji emoji={h.emoji} size={18} />
                        <span className="truncate">{h.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="neo-pill bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] cursor-pointer"
            >
              cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'saving...' : editingGoalId ? 'update goal' : 'create goal'}
            </button>
          </div>
        </form>
      )}

      {goals.length === 0 ? (
        <EmptyState
          emoji="target"
          emojiSize={64}
          title="no goals set yet — add your first goal"
          description="attach real tasks and daily habits to any goal so every checkbox moves your goal progress bar in real time."
          ctaLabel="add your first goal"
          onCta={openNew}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[...goals]
            .sort((a, b) => Number(Boolean(a.achievedAt)) - Number(Boolean(b.achievedAt)))
            .map((g) => {
            const stats = computeGoalProgress(g, tasks, habits, habitLogs, todayKey);
            const achieved = Boolean(g.achievedAt);
            const achievedLabel = (() => {
              try {
                return g.achievedAt?.toDate?.().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) ?? '';
              } catch {
                return '';
              }
            })();
            const catMeta =
              GOAL_CATEGORIES.find((c) => c.id === g.category) ?? GOAL_CATEGORIES[0];

            return (
              <div key={g.id} className={`neo-card p-5 sm:p-6 space-y-4 ${achieved ? 'bg-[#CAD183]' : 'bg-white'}`}>
                <div className="flex items-start justify-between gap-2">
                  {onSetGoalAchieved && (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={achieved}
                      aria-label={achieved ? `mark "${g.title}" as not achieved` : `mark "${g.title}" as achieved`}
                      title={achieved ? 'achieved — tap to undo' : 'tick when you achieve this goal'}
                      onClick={() => {
                        if (!achieved) {
                          setPinnedMsg(`🏆 goal achieved: "${g.title}" — so proud of you!`);
                          petCtx?.triggerCelebrate(`goal achieved: ${g.title}! 🏆`);
                        }
                        void onSetGoalAchieved(g.id, !achieved);
                      }}
                      className={`mt-0.5 w-9 h-9 shrink-0 rounded-[12px] border-[3px] border-[#3F292B] flex items-center justify-center text-[1.125rem] font-extrabold cursor-pointer transition-colors ${
                        achieved ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-[#3F292B]/25 hover:bg-[#FEFFAF] hover:text-[#3F292B]/60'
                      }`}
                    >
                      ✓
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span
                        className="neo-pill px-3 py-0.5 text-[0.8125rem] inline-flex items-center gap-1"
                        style={{ backgroundColor: g.accentHex, color: '#FFFDD0' }}
                      >
                        <Emoji emoji={catMeta.emoji} size={14} />
                        <span>{catMeta.label}</span>
                      </span>
                      {g.targetDate && (
                        <span className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]/75 inline-flex items-center gap-1">
                          <Emoji name="spiral-calendar" size={14} />
                          <span>{g.targetDate}</span>
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] leading-snug flex items-center gap-2 min-w-0">
                      <Emoji emoji={g.emoji} size={22} />
                      <span className={`break-words min-w-0 ${achieved ? 'line-through decoration-2' : ''}`}>{g.title}</span>
                    </h3>
                    {achieved ? (
                      <p className="mt-1 font-mono-label text-[0.8125rem] font-bold text-[#004F49]">
                        🏆 achieved{achievedLabel ? ` on ${achievedLabel}` : ''}
                      </p>
                    ) : (
                      onSetGoalAchieved && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinnedMsg(`🏆 goal achieved: "${g.title}" — so proud of you!`);
                            petCtx?.triggerCelebrate(`goal achieved: ${g.title}! 🏆`);
                            void onSetGoalAchieved(g.id, true);
                          }}
                          className="mt-1.5 neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-[0.75rem] font-bold cursor-pointer hover:bg-[#CAD183]"
                        >
                          ✓ mark goal as achieved
                        </button>
                      )
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      title="pin goal to vision board"
                      aria-label="pin goal to vision board"
                      onClick={async () => {
                        await onPinToVisionBoard({
                          kind: 'goal',
                          title: g.title,
                          caption: g.targetDate ? `target: ${g.targetDate}` : `${catMeta.label} goal`,
                          imageDataUrl: null,
                          goalId: g.id,
                          bgHex: '#FEFFAF',
                          textColor: '#3F292B',
                          font: 'Bricolage Grotesque',
                          tiltDeg: -2,
                        });
                        setPinnedMsg(`pinned "${g.title}" to your vision board!`);
                      }}
                      className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center cursor-pointer hover:bg-[#CDBDFF]"
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(g)}
                      aria-label="edit goal"
                      className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteGoal(g.id)}
                      aria-label="delete goal"
                      className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Real Progress Bar */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono-label text-[0.875rem] font-bold text-[#3F292B]">
                    <span>
                      {stats.tasksTotal === 0 && stats.habitsTotal === 0 && stats.stepsTotal === 0
                        ? 'no steps, tasks or habits linked yet'
                        : [
                            stats.stepsTotal > 0 ? `${stats.stepsDone}/${stats.stepsTotal} steps` : null,
                            stats.tasksTotal > 0 ? `${stats.tasksDone}/${stats.tasksTotal} tasks` : null,
                            stats.habitsTotal > 0 ? `${stats.habitsDoneToday}/${stats.habitsTotal} habits today` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </span>
                    <span className="tabular-nums text-[1rem]">{achieved ? 100 : stats.percent}%</span>
                  </div>
                  <div className="h-4 rounded-full border-2 border-[#3F292B] bg-[#FFFDD0] overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${achieved ? 100 : stats.percent}%`,
                        backgroundColor: g.accentHex,
                      }}
                    />
                  </div>
                </div>

                {onSetGoalSteps && (
                  <GoalStepsList
                    goal={g}
                    achieved={achieved}
                    onChange={(steps) => onSetGoalSteps(g.id, steps)}
                    onAllDone={
                      onSetGoalAchieved && !achieved
                        ? () => {
                            setPinnedMsg(`🏆 goal achieved: "${g.title}" — so proud of you!`);
                            petCtx?.triggerCelebrate(`goal achieved: ${g.title}! 🏆`);
                            void onSetGoalAchieved(g.id, true);
                          }
                        : undefined
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** Optional steps towards a goal, each with its own tick. */
const GoalStepsList: React.FC<{
  goal: ManifestGoal;
  achieved: boolean;
  onChange: (steps: GoalStep[]) => Promise<void>;
  onAllDone?: () => void;
}> = ({ goal, achieved, onChange, onAllDone }) => {
  const steps = Array.isArray(goal.steps) ? goal.steps : [];
  const [open, setOpen] = useState(steps.length > 0);
  const [draft, setDraft] = useState('');
  const allDone = steps.length > 0 && steps.every((st) => st.done);

  const addStep = () => {
    const text = draft.trim().slice(0, 120);
    if (!text || steps.length >= 25) return;
    const id = `st_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    void onChange([...steps, { id, text, done: false }]);
    setDraft('');
  };

  if (!open && steps.length === 0) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer hover:bg-[#FEFFAF] inline-flex items-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5" /> add steps to reach this goal (optional)
      </button>
    );
  }

  return (
    <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0] p-3 space-y-2">
      <p className="font-mono-label text-[0.75rem] uppercase tracking-wider text-[#3F292B]/70">
        steps {steps.length > 0 ? `· ${steps.filter((st) => st.done).length}/${steps.length} done` : ''}
      </p>
      {steps.length > 0 && (
        <ul className="space-y-1.5">
          {steps.map((st) => (
            <li key={st.id} className="flex items-start gap-2 min-w-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={st.done}
                aria-label={st.done ? `untick ${st.text}` : `tick ${st.text}`}
                onClick={() => void onChange(steps.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x)))}
                className={`mt-0.5 w-6 h-6 shrink-0 rounded-[8px] border-2 border-[#3F292B] flex items-center justify-center text-[0.8125rem] font-extrabold cursor-pointer ${
                  st.done ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-[#3F292B]/25'
                }`}
              >
                ✓
              </button>
              <span
                className={`min-w-0 flex-1 break-words text-[0.9375rem] font-semibold text-[#3F292B] ${
                  st.done ? 'line-through opacity-60' : ''
                }`}
              >
                {st.text}
              </span>
              <button
                type="button"
                aria-label={`delete step ${st.text}`}
                onClick={() => void onChange(steps.filter((x) => x.id !== st.id))}
                className="w-6 h-6 shrink-0 rounded-[8px] flex items-center justify-center text-[#3F292B]/50 hover:text-[#670626] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {steps.length < 25 && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addStep();
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 120))}
            placeholder={steps.length === 0 ? 'first step, e.g. finish unit 1 notes' : 'next step…'}
            aria-label="new step"
            className="neo-input flex-1 min-w-0 bg-white px-3 py-1.5 text-[0.875rem] text-[#3F292B]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-40"
          >
            add
          </button>
        </form>
      )}
      {allDone && !achieved && onAllDone && (
        <button
          type="button"
          onClick={onAllDone}
          className="w-full neo-btn bg-[#004F49] text-[#FFFDD0] px-3 py-2 text-[0.875rem] font-bold cursor-pointer"
        >
          🎉 all steps done — mark the goal as achieved?
        </button>
      )}
    </div>
  );
};
