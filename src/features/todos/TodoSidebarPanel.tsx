import React, { useMemo, useState } from 'react';
import type { Quadrant, TaskItem } from '../../types';
import { TaskCard } from './TaskCard';
import { TodoComposer } from './TodoComposer';
import { TodoFilterChips, type TaskFilter } from './TodoFilterChips';
import type { TaskInput } from './useTasks';

interface TodoSidebarPanelProps {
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

export const TodoSidebarPanel: React.FC<TodoSidebarPanelProps> = ({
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
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const doneCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);
  const visibleTasks = useMemo(
    () => (filter === 'all' ? tasks : tasks.filter((t) => t.quadrant === filter)),
    [tasks, filter]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col pt-3 border-t-2 border-[#3F292B]/20">
      {/* Header */}
      <div className="flex items-center justify-between mb-2.5 px-0.5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-extrabold text-[#3F292B]">📝 to-do</h2>
          <button
            type="button"
            onClick={() => onOpenNewModal(filter === 'all' ? 'q1' : filter)}
            title="add detailed task"
            aria-label="add detailed task"
            className="w-6 h-6 rounded-full border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] text-xs font-extrabold flex items-center justify-center cursor-pointer hover:bg-[#CDBDFF]"
          >
            +
          </button>
        </div>
        <span className="font-mono-label text-[11px] font-bold text-[#3F292B]/80 tabular-nums">
          {doneCount}/{tasks.length} done
        </span>
      </div>

      {/* Filter Chips */}
      <div className="mb-3">
        <TodoFilterChips value={filter} onChange={setFilter} />
      </div>

      {/* Task List */}
      <div className="flex-1 min-h-[160px] overflow-y-auto space-y-2 pr-1 pb-2">
        {loading ? (
          <div className="space-y-2">
            <div className="h-14 rounded-2xl border-2 border-[#3F292B]/30 bg-white/60 animate-pulse" />
            <div className="h-14 rounded-2xl border-2 border-[#3F292B]/30 bg-white/60 animate-pulse" />
          </div>
        ) : visibleTasks.length === 0 ? (
          <div className="bg-white/90 border-2 border-[#3F292B] rounded-2xl p-4 text-center space-y-2.5">
            <p className="text-xs font-bold text-[#3F292B]">
              {tasks.length === 0
                ? 'no tasks yet ✨ add your first one'
                : 'no tasks in this quadrant yet ✨'}
            </p>
            <button
              type="button"
              onClick={() => onOpenNewModal(filter === 'all' ? 'q1' : filter)}
              className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1.5 cursor-pointer hover:bg-[#FEFFAF]"
            >
              + add a task
            </button>
          </div>
        ) : (
          visibleTasks.map((task, idx) => (
            <TaskCard
              key={task.id}
              task={task}
              compact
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
      </div>

      {/* Inline Add Composer */}
      <div className="pt-1 shrink-0">
        <TodoComposer compact onAdd={onAdd} />
      </div>
    </div>
  );
};
