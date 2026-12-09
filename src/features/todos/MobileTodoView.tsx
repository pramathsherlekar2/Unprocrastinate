import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { formatHeaderDate } from '../../lib/date';
import { fuzzyMatch } from '../../lib/fuzzySearch';
import type { Quadrant, TaskItem } from '../../types';
import { TaskCard } from './TaskCard';
import { TodoComposer } from './TodoComposer';
import { TodoFilterChips, type TaskFilter } from './TodoFilterChips';
import type { TaskInput } from './useTasks';

interface MobileTodoViewProps {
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

export const MobileTodoView: React.FC<MobileTodoViewProps> = ({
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
  const [filter, setFilter] = useState<TaskFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const doneCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const visibleTasks = useMemo(() => {
    const byQuad = filter === 'all' ? tasks : tasks.filter((t) => t.quadrant === filter);
    return searchQuery.trim()
      ? byQuad.filter((t) => fuzzyMatch(searchQuery, t.title, t.futureNote))
      : byQuad;
  }, [tasks, filter, searchQuery]);

  return (
    <div className="space-y-6 pb-32">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
            {formatHeaderDate()}
          </p>
          <h1 className="font-display text-[1.75rem] font-bold text-[#3F292B] mt-1 inline-flex items-center gap-2">
            <Emoji name="memo" size={28} />
            <span>to-do</span>
          </h1>
        </div>
        <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 tabular-nums shrink-0">
          {doneCount}/{tasks.length} done
        </span>
      </div>

      {headerSlot && <div className="mb-3">{headerSlot}</div>}

      {/* Spelling-tolerant search */}
      {tasks.length > 0 && (
        <div className="relative">
          <Search className="w-4 h-4 text-[#3F292B]/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="search tasks (spelling typos ok)..."
            aria-label="search mobile tasks"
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
      )}

      {/* Horizontal Filter Chips */}
      <TodoFilterChips value={filter} onChange={setFilter} horizontal />

      {/* Task Cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            <SkeletonCard heightClass="h-20" />
            <SkeletonCard heightClass="h-20" />
          </div>
        ) : visibleTasks.length === 0 ? (
          <EmptyState
            emoji="sparkles"
            emojiSize={64}
            title={
              searchQuery.trim()
                ? 'no matching tasks found'
                : tasks.length === 0
                ? 'no tasks yet. add your first one'
                : 'no tasks in this quadrant yet'
            }
            description={
              searchQuery.trim()
                ? 'try a different keyword or clear the search filter.'
                : 'break deadlines down into small steps and watch your streak climb.'
            }
            ctaLabel={searchQuery.trim() ? undefined : '+ add your first task'}
            onCta={
              searchQuery.trim()
                ? undefined
                : () => onOpenNewModal(filter === 'all' ? 'q1' : filter)
            }
            className="bg-white neo-card"
          />
        ) : (
          visibleTasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              ttsRate={ttsRate}
              canMoveUp={idx > 0}
              canMoveDown={idx < visibleTasks.length - 1}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
              onSnooze={onSnooze}
              onMoveUp={() => {
                if (idx > 0) void onReorderPair(task.id, visibleTasks[idx - 1].id);
              }}
              onMoveDown={() => {
                if (idx < visibleTasks.length - 1)
                  void onReorderPair(task.id, visibleTasks[idx + 1].id);
              }}
            />
          ))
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

      {/* Inline Mobile Composer */}
      <div className="pt-2">
        <TodoComposer onAdd={onAdd} />
      </div>
    </div>
  );
};

