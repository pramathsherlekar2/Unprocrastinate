import React, { useMemo, useState } from 'react';
import { ChevronDown, LayoutGrid, List, Plus, Search, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { formatHeaderDate, toDateKey } from '../../lib/date';
import { fuzzyMatch } from '../../lib/fuzzySearch';
import type { Quadrant, TaskItem } from '../../types';
import { TaskCard } from './TaskCard';
import { TodoComposer } from './TodoComposer';
import { TodoFilterChips, type TaskFilter } from './TodoFilterChips';
import type { TaskInput } from './useTasks';

/**
 * The full to-do page (its own section in the app, on desktop and mobile).
 * List view groups tasks by when they're due; grid view shows the four
 * priority quadrants side by side.
 */

interface TodoPageViewProps {
  tasks: TaskItem[];
  loading: boolean;
  ttsRate?: number;
  onAdd: (input: TaskInput) => Promise<unknown>;
  onToggle: (task: TaskItem) => Promise<void>;
  onEdit: (task: TaskItem) => void;
  onOpenNewModal: (quadrant?: Quadrant) => void;
  onDelete: (taskId: string) => Promise<void>;
  onSnooze: (task: TaskItem) => void;
  onReorderPair: (firstId: string, secondId: string) => Promise<void>;
  hasMoreTasks?: boolean;
  onLoadMoreTasks?: () => void;
  /** Place filter, fresh start button etc. */
  headerSlot?: React.ReactNode;
}

type ViewMode = 'list' | 'grid';
type GroupId = 'overdue' | 'today' | 'upcoming' | 'nodate' | 'done';

const GROUPS: { id: GroupId; emoji: string; label: string; tone: string }[] = [
  { id: 'overdue', emoji: '⚠️', label: 'overdue', tone: 'bg-[#FFBDC5]' },
  { id: 'today', emoji: '📌', label: 'today', tone: 'bg-[#FEFFAF]' },
  { id: 'upcoming', emoji: '📅', label: 'upcoming', tone: 'bg-[#CDBDFF]' },
  { id: 'nodate', emoji: '🗂️', label: 'no due date', tone: 'bg-white' },
  { id: 'done', emoji: '✅', label: 'completed', tone: 'bg-[#CAD183]' },
];

const QUADRANTS: { id: Quadrant; emoji: string; label: string; hint: string; tone: string }[] = [
  { id: 'q1', emoji: '🚨', label: 'urgent + important', hint: 'do it now', tone: 'bg-[#FFBDC5]' },
  { id: 'q2', emoji: '🎯', label: 'important, not urgent', hint: 'plan it', tone: 'bg-[#CDBDFF]' },
  { id: 'q3', emoji: '⚡', label: 'urgent, not important', hint: 'keep it quick', tone: 'bg-[#FEFFAF]' },
  { id: 'q4', emoji: '🧊', label: 'neither', hint: 'later / maybe', tone: 'bg-white' },
];

const VIEW_KEY = 'unp_todo_view';

function dueMs(t: TaskItem): number | null {
  try {
    return t.dueAt?.toMillis ? t.dueAt.toMillis() : null;
  } catch {
    return null;
  }
}

function completedMs(t: TaskItem): number {
  try {
    return t.completedAt?.toMillis ? t.completedAt.toMillis() : 0;
  } catch {
    return 0;
  }
}

export const TodoPageView: React.FC<TodoPageViewProps> = ({
  tasks,
  loading,
  ttsRate = 1,
  onAdd,
  onToggle,
  onEdit,
  onOpenNewModal,
  onDelete,
  onSnooze,
  onReorderPair,
  hasMoreTasks = false,
  onLoadMoreTasks,
  headerSlot,
}) => {
  const [view, setViewState] = useState<ViewMode>(() => {
    try {
      return window.localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list';
    } catch {
      return 'list';
    }
  });
  const setView = (v: ViewMode) => {
    setViewState(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // ignore
    }
  };
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showDone, setShowDone] = useState(false);

  const todayKey = toDateKey();
  const now = Date.now();

  const searched = useMemo(
    () => (searchQuery.trim() ? tasks.filter((t) => fuzzyMatch(searchQuery, t.title, t.futureNote)) : tasks),
    [tasks, searchQuery]
  );

  const stats = useMemo(() => {
    const open = tasks.filter((t) => !t.completed);
    const overdue = open.filter((t) => {
      const d = dueMs(t);
      return d !== null && d < now;
    }).length;
    const doneToday = tasks.filter((t) => t.completed && completedMs(t) > 0 && toDateKey(new Date(completedMs(t))) === todayKey).length;
    return { open: open.length, overdue, doneToday };
  }, [tasks, now, todayKey]);

  const groups = useMemo(() => {
    const byQuad = filter === 'all' ? searched : searched.filter((t) => t.quadrant === filter);
    const out: Record<GroupId, TaskItem[]> = { overdue: [], today: [], upcoming: [], nodate: [], done: [] };
    for (const t of byQuad) {
      if (t.completed) {
        out.done.push(t);
        continue;
      }
      const d = dueMs(t);
      if (d === null) out.nodate.push(t);
      else if (d < now) out.overdue.push(t);
      else if (toDateKey(new Date(d)) === todayKey) out.today.push(t);
      else out.upcoming.push(t);
    }
    const byDue = (a: TaskItem, b: TaskItem) => (dueMs(a) ?? 0) - (dueMs(b) ?? 0);
    out.overdue.sort(byDue);
    out.today.sort(byDue);
    out.upcoming.sort(byDue);
    out.done.sort((a, b) => completedMs(b) - completedMs(a));
    return out;
  }, [searched, filter, now, todayKey]);

  const quadrantTasks = useMemo(() => {
    const out: Record<Quadrant, TaskItem[]> = { q1: [], q2: [], q3: [], q4: [] };
    for (const t of searched) if (!t.completed) out[t.quadrant]?.push(t);
    return out;
  }, [searched]);

  const renderCards = (list: TaskItem[]) =>
    list.map((task, idx) => (
      <TaskCard
        key={task.id}
        task={task}
        ttsRate={ttsRate}
        canMoveUp={idx > 0}
        canMoveDown={idx < list.length - 1}
        onToggle={onToggle}
        onEdit={onEdit}
        onDelete={onDelete}
        onSnooze={onSnooze}
        onMoveUp={() => {
          if (idx > 0) void onReorderPair(task.id, list[idx - 1].id);
        }}
        onMoveDown={() => {
          if (idx < list.length - 1) void onReorderPair(task.id, list[idx + 1].id);
        }}
      />
    ));

  const nothingAtAll = !loading && tasks.length === 0;
  const visibleOpenCount = groups.overdue.length + groups.today.length + groups.upcoming.length + groups.nodate.length;

  return (
    <div className="space-y-5 pb-32 md:pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">{formatHeaderDate()}</p>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold text-[#3F292B] mt-1 inline-flex items-center gap-2">
            <Emoji name="memo" size={32} />
            <span>to-do list</span>
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 tabular-nums">{stats.open} open</span>
          <span className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1.5 tabular-nums">{stats.doneToday} done today</span>
          {stats.overdue > 0 && (
            <span className="neo-pill bg-[#FFBDC5] text-[#670626] px-3 py-1.5 tabular-nums">{stats.overdue} overdue</span>
          )}
          <button
            type="button"
            onClick={() => onOpenNewModal(filter === 'all' ? 'q1' : filter)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold text-[0.875rem] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> new task
          </button>
        </div>
      </div>

      {/* Quick add */}
      <div className="neo-card bg-[#FFBDC5] p-3.5 sm:p-4">
        <TodoComposer onAdd={onAdd} />
      </div>

      {headerSlot && <div>{headerSlot}</div>}

      {/* Toolbar: search + view switch */}
      {!nothingAtAll && (
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#3F292B]/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="search tasks (spelling typos ok)..."
              aria-label="search tasks"
              className="neo-input w-full min-h-[44px] pl-10 pr-8 bg-white text-[0.875rem] font-semibold text-[#3F292B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#3F292B]/70 hover:text-[#670626] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <div className="inline-flex rounded-[14px] border-2 border-[#3F292B] bg-white p-1 shrink-0 self-start" role="tablist" aria-label="to-do view">
            {(
              [
                { id: 'list', label: 'by date', icon: <List className="w-4 h-4" /> },
                { id: 'grid', label: 'by priority', icon: <LayoutGrid className="w-4 h-4" /> },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={view === v.id}
                onClick={() => setView(v.id)}
                className={`px-3 py-1.5 rounded-[10px] text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  view === v.id ? 'bg-[#3F292B] text-[#FFFDD0]' : 'text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                {v.icon}
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard heightClass="h-20" />
          <SkeletonCard heightClass="h-20" />
          <SkeletonCard heightClass="h-20" />
        </div>
      ) : nothingAtAll ? (
        <EmptyState
          emoji="sparkles"
          emojiSize={64}
          title="no tasks yet. add your first one"
          description="type it in the box above, or tap new task for dates, priority and reminders."
          ctaLabel="+ add your first task"
          onCta={() => onOpenNewModal('q1')}
          className="bg-white neo-card"
        />
      ) : view === 'list' ? (
        <div className="space-y-5">
          <TodoFilterChips value={filter} onChange={setFilter} horizontal />

          {visibleOpenCount === 0 && (
            <p className="rounded-[18px] border-2 border-dashed border-[#3F292B]/40 bg-white px-4 py-3.5 text-[0.9375rem] font-semibold text-[#3F292B]/80">
              {searchQuery.trim() ? 'no matching tasks found.' : 'nothing left to do here — enjoy it ✨'}
            </p>
          )}

          {GROUPS.filter((g) => g.id !== 'done').map((g) =>
            groups[g.id].length === 0 ? null : (
              <section key={g.id} className="space-y-2.5" aria-label={g.label}>
                <h2 className="flex items-center gap-2">
                  <span className={`neo-pill ${g.tone} text-[#3F292B] px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1.5`}>
                    <Emoji emoji={g.emoji} size={15} />
                    {g.label}
                  </span>
                  <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/70 tabular-nums">{groups[g.id].length}</span>
                </h2>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">{renderCards(groups[g.id])}</div>
              </section>
            )
          )}

          {groups.done.length > 0 && (
            <section className="space-y-2.5" aria-label="completed">
              <button
                type="button"
                onClick={() => setShowDone((v) => !v)}
                aria-expanded={showDone}
                className="flex items-center gap-2 cursor-pointer"
              >
                <span className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1.5">
                  <Emoji emoji="✅" size={15} />
                  completed
                </span>
                <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/70 tabular-nums">{groups.done.length}</span>
                <ChevronDown className={`w-4 h-4 text-[#3F292B] transition-transform ${showDone ? 'rotate-180' : ''}`} />
              </button>
              {showDone && <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">{renderCards(groups.done)}</div>}
            </section>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {QUADRANTS.map((q) => (
            <section key={q.id} className={`neo-card ${q.tone} p-4 space-y-3 min-w-0`} aria-label={q.label}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-[1.0625rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                    <Emoji emoji={q.emoji} size={20} />
                    <span>{q.label}</span>
                  </h2>
                  <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">
                    {q.hint} · {quadrantTasks[q.id].length} open
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNewModal(q.id)}
                  aria-label={`add task to ${q.label}`}
                  className="w-9 h-9 shrink-0 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {quadrantTasks[q.id].length === 0 ? (
                <p className="text-[0.875rem] font-semibold text-[#3F292B]/65">nothing here.</p>
              ) : (
                <div className="space-y-2.5">{renderCards(quadrantTasks[q.id])}</div>
              )}
            </section>
          ))}
        </div>
      )}

      {hasMoreTasks && onLoadMoreTasks && (
        <button
          type="button"
          onClick={onLoadMoreTasks}
          className="w-full py-2.5 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] font-mono-label text-[0.8125rem] font-bold text-[#3F292B] cursor-pointer"
        >
          load more tasks
        </button>
      )}
    </div>
  );
};
