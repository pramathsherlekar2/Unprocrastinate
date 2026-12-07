import React, { useMemo, useState } from 'react';
import type { Quadrant, TaskItem } from '../../types';
import { formatHeaderDate } from '../../lib/date';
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
    <div className="space-y-4 pb-28">
      {/* Header matching mockup 08 */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-mono-label text-[11px] font-bold text-[#3F292B]/75">
            {formatHeaderDate()}
          </p>
          <h1 className="text-3xl font-extrabold text-[#3F292B] mt-0.5">📝 to-do</h1>
        </div>
        <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 tabular-nums shrink-0">
          {doneCount}/{tasks.length} done
        </span>
      </div>

      {/* Horizontal Filter Chips */}
      <TodoFilterChips value={filter} onChange={setFilter} horizontal />

      {/* Task Cards */}
      <div className="space-y-2.5">
        {loading ? (
          <div className="space-y-2.5">
            <div className="h-16 rounded-2xl border-2 border-[#3F292B]/30 bg-white animate-pulse" />
            <div className="h-16 rounded-2xl border-2 border-[#3F292B]/30 bg-white animate-pulse" />
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="neo-card p-6 text-center space-y-3">
            <div className="text-3xl">✨</div>
            <p className="text-sm font-bold text-[#3F292B]">
              {tasks.length === 0
                ? 'no tasks yet ✨ add your first one'
                : 'no tasks in this quadrant yet ✨'}
            </p>
            <button
              type="button"
              onClick={() => onOpenNewModal(filter === 'all' ? 'q1' : filter)}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold cursor-pointer"
            >
              + add your first task
            </button>
          </div>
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

      {/* Inline Mobile Composer matching mockup 08 */}
      <div className="pt-2">
        <TodoComposer onAdd={onAdd} />
      </div>
    </div>
  );
};
