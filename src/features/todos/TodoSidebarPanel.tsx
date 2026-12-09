import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { fuzzyMatch } from '../../lib/fuzzySearch';
import type { Quadrant, TaskItem } from '../../types';
import { TaskCard } from './TaskCard';
import { TodoComposer } from './TodoComposer';
import { TodoFilterChips, type TaskFilter } from './TodoFilterChips';
import type { TaskInput } from './useTasks';

interface TodoSidebarPanelProps {
  tasks: TaskItem[];
  loading: boolean;
  hideComposer?: boolean;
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

export const TodoSidebarPanel: React.FC<TodoSidebarPanelProps> = ({
  tasks,
  loading,
  hideComposer = false,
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
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const doneCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const visibleTasks = useMemo(() => {
    const byQuad = filter === 'all' ? tasks : tasks.filter((t) => t.quadrant === filter);
    return searchQuery.trim()
      ? byQuad.filter((t) => fuzzyMatch(searchQuery, t.title, t.futureNote))
      : byQuad;
  }, [tasks, filter, searchQuery]);

  return (
    <div className="flex flex-col pt-4 border-t-2 border-[#3F292B]/20">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="memo" size={20} />
            <span>to-do</span>
          </h2>
          <button
            type="button"
            onClick={() => onOpenNewModal(filter === 'all' ? 'q1' : filter)}
            title="add detailed task"
            aria-label="add detailed task"
            className="w-7 h-7 rounded-full border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] text-[0.875rem] font-extrabold flex items-center justify-center cursor-pointer hover:bg-[#CDBDFF] transition-colors"
          >
            +
          </button>
        </div>
        <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/85 tabular-nums">
          {doneCount}/{tasks.length} done
        </span>
      </div>

      {headerSlot && <div className="mb-3">{headerSlot}</div>}

      {/* Spelling-tolerant task search */}
      {tasks.length > 0 && (
        <div className="relative mb-2.5">
          <Search className="w-3.5 h-3.5 text-[#3F292B]/65 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="find tasks (typos ok)..."
            aria-label="search sidebar tasks"
            className="neo-input w-full min-h-[38px] pl-8 pr-7 bg-white text-[0.8125rem] font-semibold text-[#3F292B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="clear task search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#3F292B]/70 hover:text-[#670626] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Filter Chips */}
      <div className="mb-3">
        <TodoFilterChips value={filter} onChange={setFilter} />
      </div>

      {/* Task List (scrolls seamlessly with parent sidebar-scroll) */}
      <div className="space-y-2.5 pb-2">
        {loading ? (
          <div className="space-y-2.5">
            <SkeletonCard heightClass="h-16" />
            <SkeletonCard heightClass="h-16" />
          </div>
        ) : visibleTasks.length === 0 ? (
          <EmptyState
            compact
            emoji="sparkles"
            emojiSize={48}
            title={
              searchQuery.trim()
                ? 'no matching tasks found'
                : tasks.length === 0
                ? 'no tasks yet. add your first one'
                : 'nothing in this quadrant yet'
            }
            ctaLabel={searchQuery.trim() ? undefined : '+ add a task'}
            onCta={
              searchQuery.trim()
                ? undefined
                : () => onOpenNewModal(filter === 'all' ? 'q1' : filter)
            }
            className="bg-white/90"
          />
        ) : (
          visibleTasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              compact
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
              onDragStart={(id) => setDraggedId(id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(targetId) => {
                if (draggedId && draggedId !== targetId) {
                  void onReorderPair(draggedId, targetId);
                }
                setDraggedId(null);
              }}
            />
          ))
        )}
        {hasMoreTasks && onLoadMoreTasks && (
          <button
            type="button"
            onClick={onLoadMoreTasks}
            className="w-full py-2 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] font-mono-label text-[0.75rem] font-bold text-[#3F292B] cursor-pointer"
          >
            load more tasks
          </button>
        )}
      </div>

      {/* Inline Add Composer (optional when parent pins it at bottom of sidebar) */}
      {!hideComposer && (
        <div className="pt-2 shrink-0 border-t-2 border-dashed border-[#3F292B]/25">
          <TodoComposer compact onAdd={onAdd} />
        </div>
      )}
    </div>
  );
};

