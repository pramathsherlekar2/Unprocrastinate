import React from 'react';
import { ArrowDown, ArrowUp, Check, Moon, Pencil, Trash2 } from 'lucide-react';
import { QUADRANTS, TASK_FONTS, type TaskItem } from '../../types';
import { formatDueTimestamp, isOverdue } from '../../lib/date';

interface TaskCardProps {
  task: TaskItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  compact?: boolean;
  onToggle: (task: TaskItem) => void;
  onEdit: (task: TaskItem) => void;
  onDelete: (taskId: string) => void;
  onSnooze?: (task: TaskItem) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDragStart?: (taskId: string) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (targetTaskId: string) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  canMoveUp,
  canMoveDown,
  compact = false,
  onToggle,
  onEdit,
  onDelete,
  onSnooze,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  const quadrantMeta = QUADRANTS[task.quadrant];
  const fontCss =
    TASK_FONTS.find((f) => f.id === task.font)?.cssFamily ||
    "'Bricolage Grotesque', sans-serif";
  const overdue = isOverdue(task.dueAt, task.completed);
  const dueText = formatDueTimestamp(task.dueAt);

  return (
    <div
      draggable={Boolean(onDragStart)}
      onDragStart={() => onDragStart?.(task.id)}
      onDragOver={(e) => {
        if (onDragOver) {
          e.preventDefault();
          onDragOver(e);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDrop?.(task.id);
      }}
      className={`group bg-white border-[2px] border-[#3F292B] rounded-2xl transition-transform ${
        compact ? 'p-2.5' : 'p-3.5 shadow-[3px_3px_0_#3F292B]'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <button
          type="button"
          onClick={() => onToggle(task)}
          aria-label={task.completed ? `mark "${task.title}" incomplete` : `complete "${task.title}"`}
          className="min-w-[36px] min-h-[36px] -m-1.5 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <span
            className={`w-5 h-5 rounded-md border-2 border-[#3F292B] flex items-center justify-center transition-colors ${
              task.completed ? 'bg-[#CDBDFF]' : 'bg-white hover:bg-[#FEFFAF]'
            }`}
          >
            {task.completed && <Check className="w-3.5 h-3.5 text-[#3F292B]" strokeWidth={3} />}
          </span>
        </button>

        <div className="flex-1 min-w-0">
          <button
            type="button"
            onClick={() => onEdit(task)}
            className="text-left w-full cursor-pointer"
            style={{
              fontFamily: fontCss,
              color: task.color,
            }}
          >
            <span
              className={`block break-words leading-snug font-bold ${
                compact ? 'text-[13.5px]' : 'text-[15px]'
              } ${task.completed ? 'line-through opacity-55' : ''}`}
            >
              {task.title}
            </span>
          </button>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-label text-[10px] font-bold border border-[#3F292B]"
              style={{
                backgroundColor: quadrantMeta.bgHex,
                color: quadrantMeta.textHex,
              }}
            >
              {compact ? quadrantMeta.shortLabel : `${quadrantMeta.emoji} ${quadrantMeta.label}`}
            </span>

            <span
              className={`font-mono-label text-[10px] font-bold ${
                overdue ? 'text-[#670626] underline' : 'text-[#3F292B]/70'
              }`}
            >
              {dueText}
            </span>

            {task.source === 'classroom' && (
              <span className="font-mono-label text-[10px] font-bold text-[#004F49]">
                🏫 via classroom
              </span>
            )}

            {task.source === 'gmail' && (
              <span className="font-mono-label text-[10px] font-bold text-[#66023C]">
                📧 via gmail
              </span>
            )}

            {task.snoozeCount > 0 && (
              <span
                title={`snoozed ${task.snoozeCount} time${task.snoozeCount === 1 ? '' : 's'}`}
                className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono-label text-[10px] font-bold bg-[#FEFFAF] border border-[#3F292B] text-[#3F292B]"
              >
                😴 {task.snoozeCount}
              </span>
            )}

            {task.futureNote && (
              <span
                title={`future-you note: "${task.futureNote}"`}
                aria-label="has future-you note"
                className="text-[11px] leading-none"
              >
                💌
              </span>
            )}
          </div>
        </div>

        {/* Actions: edit, snooze, reorder up/down, delete */}
        <div
          className={`flex items-center gap-0.5 shrink-0 ${
            compact ? 'opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100' : 'opacity-100'
          } transition-opacity`}
        >
          {!task.completed && onSnooze && (
            <button
              type="button"
              onClick={() => onSnooze(task)}
              aria-label={`snooze "${task.title}"`}
              title="snooze task"
              className="w-7 h-7 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] cursor-pointer"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            aria-label="move task up"
            title="move up"
            className="w-7 h-7 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] disabled:opacity-25 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            aria-label="move task down"
            title="move down"
            className="w-7 h-7 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] disabled:opacity-25 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label="edit task"
            title="edit"
            className="w-7 h-7 rounded-lg hover:bg-[#CDBDFF] flex items-center justify-center text-[#3F292B] cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label="delete task"
            title="delete"
            className="w-7 h-7 rounded-lg hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
