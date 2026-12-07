import React, { useState } from 'react';
import { Edit3, Pin, Plus, Trash2 } from 'lucide-react';
import type {
  Habit,
  HabitLog,
  ManifestGoal,
  ManifestGoalCategory,
  TaskFont,
  TaskItem,
  VisionItemKind,
} from '../../types';
import { GOAL_CATEGORIES } from './manifestPacks';
import { computeGoalProgress } from './useManifest';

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
  onPinToVisionBoard,
}) => {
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
    setFormOpen(true);
  };

  const toggleId = (list: string[], id: string, max: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id].slice(0, max);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const catMeta = GOAL_CATEGORIES.find((c) => c.id === category) ?? GOAL_CATEGORIES[0];
    setSaving(true);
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
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="neo-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 bg-[#CDBDFF]">
        <div>
          <h2 className="text-xl font-extrabold text-[#3F292B]">🎯 goals &amp; real progress</h2>
          <p className="font-mono-label text-xs text-[#3F292B]/80 mt-0.5">
            link each goal to real tasks &amp; habits so the bar moves only when you do
          </p>
        </div>
        <button
          type="button"
          onClick={() => (formOpen ? setFormOpen(false) : openNew())}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{formOpen ? 'close' : 'new goal'}</span>
        </button>
      </div>

      {pinnedMsg && (
        <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2 text-xs font-extrabold text-[#3F292B]">
          📌 {pinnedMsg}
        </div>
      )}

      {formOpen && (
        <form onSubmit={handleSave} className="neo-card p-5 space-y-4 bg-white">
          <div className="flex flex-wrap items-center gap-2">
            {GOAL_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-10 h-10 rounded-xl border-2 border-[#3F292B] text-lg cursor-pointer ${
                  emoji === em ? 'bg-[#FEFFAF] shadow-[2px_2px_0_#3F292B]' : 'bg-white'
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                goal title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={160}
                placeholder="e.g. land summer SWE internship / 9.2 SGPA"
                className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
              />
            </div>

            <div>
              <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                target date (optional)
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {GOAL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`neo-pill px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  category === cat.id
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0] text-[#3F292B]'
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>

          {/* Link real tasks and habits */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 p-3.5 space-y-2">
              <p className="font-mono-label text-xs font-bold text-[#3F292B]">
                ✅ link tasks ({linkedTaskIds.length} selected)
              </p>
              {tasks.length === 0 ? (
                <p className="text-xs text-[#3F292B]/65">
                  no tasks in your to-do list yet — add tasks anytime and link them here.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {tasks.slice(0, 35).map((t) => {
                    const checked = linkedTaskIds.includes(t.id);
                    return (
                      <label
                        key={t.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer text-xs font-bold ${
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
                          className="accent-[#670626]"
                        />
                        <span className={`truncate ${t.completed ? 'line-through opacity-60' : ''}`}>
                          {t.title}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 p-3.5 space-y-2">
              <p className="font-mono-label text-xs font-bold text-[#3F292B]">
                🔥 link habits ({linkedHabitIds.length} selected)
              </p>
              {activeHabits.length === 0 ? (
                <p className="text-xs text-[#3F292B]/65">
                  no habits created yet — add habits in Habit tracker to link them here.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {activeHabits.map((h) => {
                    const checked = linkedHabitIds.includes(h.id);
                    return (
                      <label
                        key={h.id}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border cursor-pointer text-xs font-bold ${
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
                          className="accent-[#004F49]"
                        />
                        <span className="truncate">
                          {h.emoji} {h.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="neo-pill bg-white text-[#3F292B] px-4 py-2 cursor-pointer"
            >
              cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2 text-sm font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'saving...' : editingGoalId ? 'update goal' : 'create goal'}
            </button>
          </div>
        </form>
      )}

      {goals.length === 0 ? (
        <div className="neo-card p-8 text-center space-y-3">
          <div className="text-4xl">🎯</div>
          <h3 className="text-xl font-extrabold text-[#3F292B]">
            no goals set yet ✨ add your first goal
          </h3>
          <p className="text-sm text-[#3F292B]/75 max-w-md mx-auto">
            attach real tasks and daily habits to any goal so every checkbox moves your goal
            progress bar in real time.
          </p>
          <button
            type="button"
            onClick={openNew}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>add your first goal</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const stats = computeGoalProgress(g, tasks, habits, habitLogs, todayKey);
            const catMeta =
              GOAL_CATEGORIES.find((c) => c.id === g.category) ?? GOAL_CATEGORIES[0];

            return (
              <div key={g.id} className="neo-card p-5 space-y-3.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className="neo-pill px-2.5 py-0.5 text-[10px]"
                        style={{ backgroundColor: g.accentHex, color: '#FFFDD0' }}
                      >
                        {catMeta.emoji} {catMeta.label}
                      </span>
                      {g.targetDate && (
                        <span className="font-mono-label text-[10px] font-bold text-[#3F292B]/70">
                          🗓️ {g.targetDate}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-extrabold text-[#3F292B] leading-snug">
                      {g.emoji} {g.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="pin goal to vision board"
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
                      className="w-8 h-8 rounded-xl border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center cursor-pointer hover:bg-[#CDBDFF]"
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(g)}
                      aria-label="edit goal"
                      className="w-8 h-8 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteGoal(g.id)}
                      aria-label="delete goal"
                      className="w-8 h-8 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Real Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono-label text-xs font-bold text-[#3F292B]">
                    <span>
                      {stats.tasksTotal === 0 && stats.habitsTotal === 0
                        ? 'no tasks or habits linked yet'
                        : `${stats.tasksDone}/${stats.tasksTotal} tasks · ${stats.habitsDoneToday}/${stats.habitsTotal} habits today`}
                    </span>
                    <span className="tabular-nums text-sm">{stats.percent}%</span>
                  </div>
                  <div className="h-4 rounded-full border-2 border-[#3F292B] bg-[#FFFDD0] overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${stats.percent}%`,
                        backgroundColor: g.accentHex,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
