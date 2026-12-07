import React, { useMemo, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { formatHeaderDate } from '../../lib/date';
import type { Quadrant, TaskItem } from '../../types';
import { TaskCard } from './TaskCard';
import { TodoComposer } from './TodoComposer';
import { TodoFilterChips, type TaskFilter } from './TodoFilterChips';
import type { TaskInput } from './useTasks';

interface MobileTodoViewProps {
  tasks: TaskItem[];
  loading: boolean;
  onAdd: (input: TaskInput) => Promise<unknown>;
  onToggle: (task: TaskItem) => Promise<void>;
  onEdit: (task: TaskItem) => void;
  onOpenNewModal: (quadrant?: Quadrant) => void;
  onDelete: (taskId: string) => Promise<void>;
  onSnooze: (task: TaskItem) => void;
  onReorderPair: (firstId: string, secondId: string) => Promise<void>;
}

export const MobileTodoView: React.FC<MobileTodoViewProps> = ({
  tasks,
  loading,
  onAdd,
  onToggle,
  onEdit,
  onOpenNewModal,
  onDelete,
  onSnooze,
  onReorderPair,
}) => {
  const [filter, setFilter] = useState<TaskFilter>('all');

  const doneCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const visibleTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((t) => t.quadrant === filter)),
    [tasks, filter]
  );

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
              tasks.length === 0
                ? 'no tasks yet. add your first one'
                : 'no tasks in this quadrant yet'
            }
            description="break deadlines down into small steps and watch your streak climb."
            ctaLabel="+ add your first task"
            onCta={() => onOpenNewModal(filter === 'all' ? 'q1' : filter)}
            className="bg-white neo-card"
          />
        ) : (
          visibleTasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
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
      </div>

      {/* Inline Mobile Composer */}
      <div className="pt-2">
        <TodoComposer onAdd={onAdd} />
      </div>
    </div>
  );
};
