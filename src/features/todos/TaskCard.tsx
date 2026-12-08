import React, { useEffect } from 'react';
import { ArrowDown, ArrowUp, Moon, Pencil, Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { triggerTaskConfetti } from '../../lib/confetti';
import { formatDueTimestamp, isOverdue } from '../../lib/date';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import { kindDueLabel, useGentleMode } from '../../lib/gentleMode';
import { QUADRANTS, TASK_FONTS, type TaskItem } from '../../types';

interface TaskCardProps {
  task: TaskItem;
  canMoveUp: boolean;
  canMoveDown: boolean;
  compact?: boolean;
  ttsRate?: number;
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
  ttsRate = 1,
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
  useEffect(() => {
    ensureFontsLoaded([task.font]);
  }, [task.font]);
  const fontCss =
    TASK_FONTS.find((f) => f.id === task.font)?.cssFamily ||
    "'Plus Jakarta Sans', sans-serif";
  const gentle = useGentleMode();
  const overdue = isOverdue(task.dueAt, task.completed);
  const dueText = kindDueLabel(formatDueTimestamp(task.dueAt), overdue, gentle);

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
      className={`group bg-white border-2 border-[#3F292B] rounded-[20px] transition-all duration-200 hover:-translate-y-0.5 ${
        compact
          ? 'p-3 shadow-[3px_3px_0_#3F292B] hover:shadow-[4px_4px_0_#3F292B]'
          : 'p-4 sm:p-5 rounded-[24px] shadow-[4px_4px_0_#3F292B] hover:shadow-[6px_6px_0_#3F292B]'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={(e) => {
            if (!task.completed) {
              triggerTaskConfetti(e.currentTarget);
            }
            onToggle(task);
          }}
          aria-label={task.completed ? `mark "${task.title}" incomplete` : `complete "${task.title}"`}
          className="min-w-[36px] min-h-[36px] -m-1.5 flex items-center justify-center shrink-0 cursor-pointer"
        >
          <span
            className={`w-6 h-6 rounded-lg border-2 border-[#3F292B] flex items-center justify-center transition-colors duration-150 ${
              task.completed ? 'bg-[#CDBDFF] animate-tick-pop' : 'bg-white hover:bg-[#FEFFAF]'
            }`}
          >
            {task.completed && (
              <svg
                viewBox="0 0 20 20"
                className="w-4 h-4 text-[#3F292B]"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4.5 10.5L8.5 14.5L15.5 6.5" className="animate-tick-stroke" />
              </svg>
            )}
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
              className={`block break-words leading-snug font-bold text-[1rem] ${
                task.completed ? 'line-through opacity-55' : ''
              }`}
            >
              {task.title}
            </span>
          </button>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-label text-[0.8125rem] font-medium border border-[#3F292B]"
              style={{
                backgroundColor: quadrantMeta.bgHex,
                color: quadrantMeta.textHex,
              }}
            >
              {compact ? (
                <span>{quadrantMeta.shortLabel}</span>
              ) : (
                <>
                  <Emoji emoji={quadrantMeta.emoji} size={16} />
                  <span>{quadrantMeta.label}</span>
                </>
              )}
            </span>

            <span
              className={`font-mono-label text-[0.8125rem] font-medium ${
                overdue && !gentle ? 'text-[#670626] underline' : 'text-[#3F292B]/75'
              }`}
            >
              {dueText}
            </span>

            {(task.groupRoles?.length ?? 0) > 0 && (
              <span
                title={task.groupRoles!.map((r) => `${r.done ? '✓' : '•'} ${r.role}${r.owner ? ` — ${r.owner}` : ''}`).join('\n')}
                className="inline-flex items-center gap-1 font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80"
              >
                <Emoji name="hug" size={16} />
                <span>
                  {task.groupRoles!.filter((r) => r.done).length}/{task.groupRoles!.length} roles
                </span>
              </span>
            )}

            {task.source === 'classroom' && (
              <span className="inline-flex items-center gap-1 font-mono-label text-[0.8125rem] font-medium text-[#004F49]">
                <Emoji name="school" size={16} />
                <span>via classroom</span>
              </span>
            )}

            {task.source === 'gmail' && (
              <span className="inline-flex items-center gap-1 font-mono-label text-[0.8125rem] font-medium text-[#66023C]">
                <Emoji name="email" size={16} />
                <span>via gmail</span>
              </span>
            )}

            {task.snoozeCount > 0 && (
              <span
                title={`snoozed ${task.snoozeCount} time${task.snoozeCount === 1 ? '' : 's'}`}
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono-label text-[0.8125rem] font-medium bg-[#FEFFAF] border border-[#3F292B] text-[#3F292B]"
              >
                <Emoji name="sleep" size={16} />
                <span>{task.snoozeCount}</span>
              </span>
            )}

            {task.futureNote && (
              <span
                title={`future-you note: "${task.futureNote}"`}
                aria-label="has future-you note"
                className="inline-flex items-center"
              >
                <Emoji name="love-letter" size={18} />
              </span>
            )}
          </div>
        </div>

        {/* Actions: edit, snooze, reorder up/down, delete */}
        <div
          className={`flex items-center gap-0.5 shrink-0 ${
            compact
              ? 'opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100'
              : 'opacity-100'
          } transition-opacity duration-150`}
        >
          <ReadAloudButton
            compact
            showSpeedSelector={false}
            defaultRate={ttsRate}
            id={`task-card-${task.id}`}
            text={task.futureNote ? `${task.title}. note: ${task.futureNote}` : task.title}
          />
          {!task.completed && onSnooze && (
            <button
              type="button"
              onClick={() => onSnooze(task)}
              aria-label={`snooze "${task.title}"`}
              title="snooze task"
              className="w-8 h-8 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] cursor-pointer transition-colors"
            >
              <Moon className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            aria-label="move task up"
            title="move up"
            className="w-8 h-8 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] disabled:opacity-25 cursor-pointer transition-colors"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            aria-label="move task down"
            title="move down"
            className="w-8 h-8 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] disabled:opacity-25 cursor-pointer transition-colors"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label="edit task"
            title="edit"
            className="w-8 h-8 rounded-lg hover:bg-[#CDBDFF] flex items-center justify-center text-[#3F292B] cursor-pointer transition-colors"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label="delete task"
            title="delete"
            className="w-8 h-8 rounded-lg hover:bg-[#FFBDC5] flex items-center justify-center text-[#670626] cursor-pointer transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
