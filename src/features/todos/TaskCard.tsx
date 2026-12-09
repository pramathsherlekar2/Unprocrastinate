import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Moon,
  MoreHorizontal,
  Pencil,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { useReadAloud } from '../../hooks/useReadAloud';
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

  const speakText = task.futureNote ? `${task.title}. note: ${task.futureNote}` : task.title;
  const readAloudId = `task-card-${task.id}`;
  const {
    isSupported: isReadAloudSupported,
    speakingId,
    speak,
    stop,
  } = useReadAloud(ttsRate);
  const isSpeaking = speakingId === readAloudId;

  const [menuOpen, setMenuOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const menuButtonId = useId();

  const closeMenu = useCallback((restoreFocus = false) => {
    setMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        menuButtonRef.current?.focus();
      });
    }
  }, []);

  const getEnabledMenuItems = useCallback((): HTMLButtonElement[] => {
    if (!menuRef.current) return [];
    return Array.from(
      menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
    );
  }, []);

  const openMenuAndFocus = useCallback(
    (focusTarget: 'first' | 'last' | 'none' = 'first') => {
      const btn = menuButtonRef.current;
      if (btn) {
        const rect = btn.getBoundingClientRect();
        const scrollParent = btn.closest('.sidebar-scroll');
        const boundaryBottom = scrollParent
          ? Math.min(window.innerHeight, scrollParent.getBoundingClientRect().bottom)
          : window.innerHeight;
        const boundaryTop = scrollParent
          ? Math.max(0, scrollParent.getBoundingClientRect().top)
          : 0;
        const spaceBelow = boundaryBottom - rect.bottom;
        const spaceAbove = rect.top - boundaryTop;
        setOpenUpward(spaceBelow < 240 && spaceAbove > spaceBelow);
      }
      setMenuOpen(true);
      if (focusTarget !== 'none') {
        requestAnimationFrame(() => {
          const items = getEnabledMenuItems();
          if (items.length === 0) return;
          const target = focusTarget === 'last' ? items[items.length - 1] : items[0];
          target?.focus();
        });
      }
    },
    [getEnabledMenuItems]
  );

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    if (!compact && menuOpen) {
      setMenuOpen(false);
    }
  }, [compact, menuOpen]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (menuOpen) {
        closeMenu(false);
      } else {
        openMenuAndFocus('first');
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      openMenuAndFocus('last');
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = getEnabledMenuItems();
    if (items.length === 0) return;
    const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % items.length;
      items[nextIdx]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = currentIdx <= 0 ? items.length - 1 : currentIdx - 1;
      items[prevIdx]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      setMenuOpen(false);
    }
  };

  const renderTitleAndMeta = () => (
    <div className="flex-1 min-w-0">
      <button
        type="button"
        onClick={() => onEdit(task)}
        className="text-left w-full min-w-0 cursor-pointer"
        style={{
          fontFamily: fontCss,
          color: task.color,
        }}
      >
        <span
          className={`block break-normal [overflow-wrap:anywhere] leading-snug font-bold text-[1rem] ${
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
            title={task.groupRoles!
              .map((r) => `${r.done ? '✓' : '•'} ${r.role}${r.owner ? ` — ${r.owner}` : ''}`)
              .join('\n')}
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
  );

  return (
    <div
      draggable={Boolean(onDragStart) && !menuOpen}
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
      className={`@container group bg-white border-2 border-[#3F292B] transition-all duration-200 ${
        menuOpen ? 'relative z-40' : 'hover:-translate-y-0.5'
      } ${
        compact
          ? 'p-3 rounded-[20px] shadow-[3px_3px_0_#3F292B] hover:shadow-[4px_4px_0_#3F292B]'
          : 'p-4 sm:p-5 rounded-[24px] shadow-[4px_4px_0_#3F292B] hover:shadow-[6px_6px_0_#3F292B]'
      }`}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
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

        {compact ? (
          <>
            {renderTitleAndMeta()}

            {/* Single compact actions trigger opening an accessible popover menu */}
            <div ref={menuContainerRef} className="relative shrink-0">
              <button
                ref={menuButtonRef}
                type="button"
                id={menuButtonId}
                onClick={() => (menuOpen ? closeMenu(false) : openMenuAndFocus('first'))}
                onKeyDown={handleTriggerKeyDown}
                aria-label={`task actions for "${task.title}"`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                title="task actions"
                className={`w-8 h-8 shrink-0 rounded-lg border-2 flex items-center justify-center cursor-pointer transition-colors ${
                  menuOpen
                    ? 'bg-[#FEFFAF] text-[#3F292B] border-[#3F292B]'
                    : isSpeaking
                    ? 'bg-[#670626] text-[#FFFDD0] border-[#3F292B]'
                    : 'text-[#3F292B] border-transparent hover:border-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  ref={menuRef}
                  id={menuId}
                  role="menu"
                  aria-labelledby={menuButtonId}
                  aria-orientation="vertical"
                  onKeyDown={handleMenuKeyDown}
                  className={`absolute right-0 z-50 w-48 rounded-[14px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] p-1.5 flex flex-col gap-0.5 ${
                    openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                  }`}
                >
                  {isReadAloudSupported && speakText.trim().length > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        if (isSpeaking) {
                          stop();
                        } else {
                          speak(readAloudId, speakText, { rate: ttsRate });
                        }
                        closeMenu(false);
                      }}
                      aria-label={isSpeaking ? 'stop reading aloud' : 'read aloud'}
                      className={`w-full px-2.5 py-2 rounded-[10px] text-left flex items-center gap-2.5 text-[0.8125rem] font-bold cursor-pointer transition-colors ${
                        isSpeaking
                          ? 'bg-[#670626] text-[#FFFDD0]'
                          : 'text-[#3F292B] hover:bg-[#FEFFAF] focus-visible:bg-[#FEFFAF]'
                      }`}
                    >
                      {isSpeaking ? (
                        <Square className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{isSpeaking ? 'stop reading' : 'read aloud'}</span>
                    </button>
                  )}

                  {!task.completed && onSnooze && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu(false);
                        onSnooze(task);
                      }}
                      aria-label={`snooze "${task.title}"`}
                      className="w-full px-2.5 py-2 rounded-[10px] text-left flex items-center gap-2.5 text-[0.8125rem] font-bold text-[#3F292B] hover:bg-[#FEFFAF] focus-visible:bg-[#FEFFAF] cursor-pointer transition-colors"
                    >
                      <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>snooze task</span>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    disabled={!canMoveUp}
                    aria-disabled={!canMoveUp}
                    onClick={() => {
                      if (!canMoveUp) return;
                      closeMenu(true);
                      onMoveUp();
                    }}
                    aria-label="move task up"
                    className="w-full px-2.5 py-2 rounded-[10px] text-left flex items-center gap-2.5 text-[0.8125rem] font-bold text-[#3F292B] hover:bg-[#FEFFAF] focus-visible:bg-[#FEFFAF] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>move up</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={!canMoveDown}
                    aria-disabled={!canMoveDown}
                    onClick={() => {
                      if (!canMoveDown) return;
                      closeMenu(true);
                      onMoveDown();
                    }}
                    aria-label="move task down"
                    className="w-full px-2.5 py-2 rounded-[10px] text-left flex items-center gap-2.5 text-[0.8125rem] font-bold text-[#3F292B] hover:bg-[#FEFFAF] focus-visible:bg-[#FEFFAF] disabled:opacity-35 disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>move down</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu(false);
                      onEdit(task);
                    }}
                    aria-label="edit task"
                    className="w-full px-2.5 py-2 rounded-[10px] text-left flex items-center gap-2.5 text-[0.8125rem] font-bold text-[#3F292B] hover:bg-[#CDBDFF] focus-visible:bg-[#CDBDFF] cursor-pointer transition-colors"
                  >
                    <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>edit</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu(false);
                      onDelete(task.id);
                    }}
                    aria-label="delete task"
                    className="w-full px-2.5 py-2 rounded-[10px] text-left flex items-center gap-2.5 text-[0.8125rem] font-bold text-[#670626] hover:bg-[#FFBDC5] focus-visible:bg-[#FFBDC5] cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>delete</span>
                  </button>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Full view: wrap actions onto their own row under meta row when card < ~420px */
          <div className="flex-1 min-w-0 flex flex-col @[384px]:flex-row @[384px]:items-start @[384px]:justify-between gap-2.5 @[384px]:gap-3">
            {renderTitleAndMeta()}

            <div className="flex flex-wrap items-center gap-0.5 shrink-0 pt-1.5 @[384px]:pt-0 border-t border-dashed border-[#3F292B]/15 @[384px]:border-t-0">
              <ReadAloudButton
                compact
                showSpeedSelector={false}
                defaultRate={ttsRate}
                id={readAloudId}
                text={speakText}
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
        )}
      </div>
    </div>
  );
};

