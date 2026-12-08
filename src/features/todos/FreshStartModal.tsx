import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Emoji } from '../../components/Emoji';
import { addDays, tsToMs } from '../../lib/dateKeys';
import { dayCapacity, dueTimeOn, type DayWindow } from '../../lib/freeTime';
import type { CalendarEvent, TaskItem, TaskSubtask, TimetableSlot } from '../../types';

type Action = 'reschedule' | 'breakdown' | 'archive' | 'keep';

interface FreshStartModalProps {
  open: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  slots: TimetableSlot[];
  events: CalendarEvent[];
  dayWindow: DayWindow;
  onReschedule: (taskId: string, dueAt: Timestamp | null) => Promise<void>;
  onSetSubtasks: (taskId: string, subtasks: TaskSubtask[]) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
  onBreakdown: (title: string, quadrant?: string) => Promise<string[]>;
  onUsedSkill?: () => void;
}

const MAX_PER_DAY = 3;
const QUADRANT_RANK = { q1: 0, q2: 1, q3: 2, q4: 3 } as const;

export function overdueTasks(tasks: TaskItem[]): TaskItem[] {
  const now = Date.now();
  return tasks.filter((t) => !t.completed && (tsToMs(t.dueAt) ?? Infinity) < now);
}

function suggestAction(t: TaskItem): Action {
  const ageDays = (Date.now() - (tsToMs(t.dueAt) ?? Date.now())) / 86_400_000;
  if (ageDays > 30 && (t.quadrant === 'q3' || t.quadrant === 'q4')) return 'archive';
  if ((t.subtasks?.length ?? 0) === 0 && (t.snoozeCount >= 2 || t.quadrant === 'q2') && t.title.length > 12) return 'breakdown';
  return 'reschedule';
}

/** Spreads tasks across upcoming days with free time, max 3 per day, urgent+important first. */
function planDates(
  list: TaskItem[],
  slots: TimetableSlot[],
  events: CalendarEvent[],
  dayWindow: DayWindow
): Record<string, Date> {
  const sorted = [...list].sort(
    (a, b) => QUADRANT_RANK[a.quadrant] - QUADRANT_RANK[b.quadrant] || (tsToMs(a.dueAt) ?? 0) - (tsToMs(b.dueAt) ?? 0)
  );
  const plan: Record<string, Date> = {};
  const perDay = new Map<number, number>();
  let dayOffset = 1;
  for (const t of sorted) {
    while (dayOffset <= 28) {
      const day = addDays(new Date(), dayOffset);
      const used = perDay.get(dayOffset) ?? 0;
      const cap = dayCapacity(day, slots, events, dayWindow);
      const slotsToday = Math.min(MAX_PER_DAY, Math.floor(cap.freeMinutes / 60));
      if (used < slotsToday) {
        perDay.set(dayOffset, used + 1);
        plan[t.id] = dueTimeOn(day, dayWindow);
        break;
      }
      dayOffset += 1;
    }
    if (!plan[t.id]) plan[t.id] = dueTimeOn(addDays(new Date(), 28), dayWindow);
  }
  return plan;
}

export const FreshStartModal: React.FC<FreshStartModalProps> = ({
  open,
  onClose,
  tasks,
  slots,
  events,
  dayWindow,
  onReschedule,
  onSetSubtasks,
  onDelete,
  onBreakdown,
  onUsedSkill,
}) => {
  const overdue = useMemo(() => overdueTasks(tasks), [tasks]);
  const [actions, setActions] = useState<Record<string, Action>>({});
  const [phase, setPhase] = useState<'review' | 'working' | 'done'>('review');
  const [undoLeft, setUndoLeft] = useState(0);
  const [failed, setFailed] = useState(0);
  const undoRef = useRef<{ restore: Array<{ id: string; dueAt: Timestamp | null }>; pendingDeletes: string[] } | null>(null);
  const deleteTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setPhase('review');
    setFailed(0);
    const next: Record<string, Action> = {};
    overdueTasks(tasks).forEach((t) => (next[t.id] = suggestAction(t)));
    setActions(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (undoLeft <= 0) return;
    const id = window.setTimeout(() => setUndoLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(id);
  }, [undoLeft]);

  const plan = useMemo(() => {
    const toPlan = overdue.filter((t) => actions[t.id] === 'reschedule' || actions[t.id] === 'breakdown');
    return planDates(toPlan, slots, events, dayWindow);
  }, [overdue, actions, slots, events, dayWindow]);

  if (!open) return null;

  const apply = async () => {
    setPhase('working');
    const restore: Array<{ id: string; dueAt: Timestamp | null }> = [];
    const pendingDeletes: string[] = [];
    let fails = 0;
    await Promise.all(
      overdue.map(async (t) => {
        const action = actions[t.id] ?? 'keep';
        try {
          if (action === 'archive') {
            pendingDeletes.push(t.id);
            return;
          }
          if (action === 'keep') return;
          if (action === 'breakdown') {
            const steps = await onBreakdown(t.title, t.quadrant).catch(() => [] as string[]);
            if (steps.length) {
              await onSetSubtasks(
                t.id,
                steps.slice(0, 8).map((title) => ({ id: crypto.randomUUID().slice(0, 12), title, done: false }))
              );
              onUsedSkill?.();
            }
          }
          const when = plan[t.id];
          if (when) {
            restore.push({ id: t.id, dueAt: t.dueAt });
            await onReschedule(t.id, Timestamp.fromDate(when));
          }
        } catch {
          fails += 1;
        }
      })
    );
    undoRef.current = { restore, pendingDeletes };
    setFailed(fails);
    setPhase('done');
    setUndoLeft(10);
    if (pendingDeletes.length) {
      deleteTimer.current = window.setTimeout(() => {
        pendingDeletes.forEach((id) => void onDelete(id));
        deleteTimer.current = null;
      }, 10_000);
    }
  };

  const undo = async () => {
    if (deleteTimer.current) {
      window.clearTimeout(deleteTimer.current);
      deleteTimer.current = null;
    }
    const u = undoRef.current;
    if (u) await Promise.all(u.restore.map((r) => onReschedule(r.id, r.dueAt)));
    undoRef.current = null;
    setUndoLeft(0);
    onClose();
  };

  const close = () => {
    onClose();
  };

  const counts = Object.values(actions).reduce<Record<Action, number>>(
    (acc, a) => ({ ...acc, [a]: acc[a] + 1 }),
    { reschedule: 0, breakdown: 0, archive: 0, keep: 0 }
  );

  return (
    <div className="fixed inset-0 z-[70] bg-[#3F292B]/50 flex items-end sm:items-center justify-center p-3" onClick={phase === 'working' ? undefined : close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="fresh start"
        onClick={(e) => e.stopPropagation()}
        className="neo-card bg-[#FFFDD0] w-full max-w-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
      >
        {phase === 'done' ? (
          <div className="space-y-4 text-center py-4">
            <Emoji name="seedling" size={56} />
            <p className="font-display text-[1.5rem] font-bold text-[#3F292B]">clean slate. one small step at a time 🌱</p>
            <p className="text-[0.9375rem] font-medium text-[#3F292B]/80">
              {counts.reschedule + counts.breakdown} spread across your free days · {counts.archive} cleared
              {failed ? ` · ${failed} couldn’t update (try again later)` : ''}
            </p>
            <div className="flex justify-center gap-2">
              {undoLeft > 0 && (
                <button type="button" onClick={() => void undo()} className="neo-btn bg-white px-4 py-2 text-[0.875rem] font-bold cursor-pointer">
                  undo ({undoLeft}s)
                </button>
              )}
              <button type="button" onClick={close} className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer">
                done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="seedling" size={24} />
                  fresh start
                </h2>
                <p className="text-[0.875rem] font-medium text-[#3F292B]/75 mt-0.5">
                  {overdue.length === 0
                    ? 'nothing overdue — you’re all caught up.'
                    : `${overdue.length} things slipped. that happens. here’s a realistic plan — change anything you like.`}
                </p>
              </div>
              <button type="button" onClick={close} aria-label="close" className="neo-pill bg-white px-2.5 py-1 font-bold cursor-pointer">
                ×
              </button>
            </div>

            <ul className="space-y-2">
              {overdue.map((t) => {
                const a = actions[t.id] ?? 'reschedule';
                const when = plan[t.id];
                return (
                  <li key={t.id} className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3 space-y-2">
                    <p className="font-bold text-[0.9375rem] text-[#3F292B]">{t.title}</p>
                    <div className="flex flex-wrap gap-1">
                      {(['reschedule', 'breakdown', 'archive', 'keep'] as Action[]).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          aria-pressed={a === opt}
                          onClick={() => setActions((prev) => ({ ...prev, [t.id]: opt }))}
                          className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ${
                            a === opt ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FFFDD0]'
                          }`}
                        >
                          {opt === 'reschedule' ? '📅 reschedule' : opt === 'breakdown' ? '🧩 break down' : opt === 'archive' ? '🗂️ clear' : 'leave as is'}
                        </button>
                      ))}
                    </div>
                    {(a === 'reschedule' || a === 'breakdown') && when && (
                      <p className="font-mono-label text-[0.75rem] text-[#004F49]">
                        → {when.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })},{' '}
                        {when.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                        {a === 'breakdown' ? ' · split into small steps' : ''}
                      </p>
                    )}
                    {a === 'archive' && <p className="font-mono-label text-[0.75rem] text-[#670626]">→ removed (you can undo for 10 seconds)</p>}
                  </li>
                );
              })}
            </ul>

            {overdue.length > 0 && (
              <button
                type="button"
                disabled={phase === 'working'}
                onClick={() => void apply()}
                className="neo-btn w-full bg-[#670626] text-[#FFFDD0] px-4 py-3 text-[1rem] font-extrabold cursor-pointer disabled:opacity-60"
              >
                {phase === 'working' ? 'tidying up…' : 'apply my fresh start'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
