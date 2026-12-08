import React, { useMemo, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import { addDays, dateKeyOf, tsToMs } from '../../lib/dateKeys';
import type {
  FocusSession,
  HabitLog,
  StudyFlashcard,
  StudyQuizSet,
  TaskItem,
} from '../../types';

export interface EffortSources {
  tasks: TaskItem[];
  focusSessions: FocusSession[];
  habitLogs: HabitLog[];
  flashcards: StudyFlashcard[];
  quizzes: StudyQuizSet[];
}

export interface EffortReceipt {
  tasksDone: number;
  focusMinutes: number;
  focusSessions: number;
  habitCheckIns: number;
  topicsRevised: number;
  quizzesDone: number;
  activeDays: number;
}

export function computeEffort(src: EffortSources, days: number): EffortReceipt {
  const startMs = addDays(new Date(), -(days - 1)).getTime();
  const startKey = dateKeyOf(new Date(startMs));
  const active = new Set<string>();
  const mark = (ms: number | null) => {
    if (ms != null && ms >= startMs) active.add(dateKeyOf(new Date(ms)));
  };

  const doneTasks = src.tasks.filter((t) => t.completed && (tsToMs(t.completedAt) ?? 0) >= startMs);
  doneTasks.forEach((t) => mark(tsToMs(t.completedAt)));

  const sessions = src.focusSessions.filter((s) => (tsToMs(s.endedAt) ?? 0) >= startMs);
  sessions.forEach((s) => mark(tsToMs(s.endedAt)));

  const habits = src.habitLogs.filter((l) => l.done && l.date >= startKey);
  habits.forEach((l) => active.add(l.date));

  const revisedTopics = new Set(
    src.flashcards
      .filter((c) => c.reps > 0 && (tsToMs(c.updatedAt) ?? 0) >= startMs)
      .map((c) => `${c.subjectId}:${c.topicId ?? c.topicTitle}`)
  );
  const quizzes = src.quizzes.filter((q) => q.completed && (tsToMs(q.updatedAt) ?? 0) >= startMs);
  quizzes.forEach((q) => mark(tsToMs(q.updatedAt)));

  return {
    tasksDone: doneTasks.length,
    focusMinutes: Math.round(sessions.reduce((sum, s) => sum + (s.durationSeconds || 0), 0) / 60),
    focusSessions: sessions.length,
    habitCheckIns: habits.length,
    topicsRevised: revisedTopics.size,
    quizzesDone: quizzes.length,
    activeDays: active.size,
  };
}

export function effortLines(r: EffortReceipt): Array<{ emoji: string; text: string }> {
  const lines: Array<{ emoji: string; text: string }> = [];
  if (r.tasksDone) lines.push({ emoji: '✅', text: `${r.tasksDone} task${r.tasksDone === 1 ? '' : 's'} finished` });
  if (r.focusMinutes)
    lines.push({
      emoji: '⏱️',
      text: `${r.focusMinutes >= 60 ? `${(r.focusMinutes / 60).toFixed(1)} h` : `${r.focusMinutes} min`} of focus across ${r.focusSessions} session${r.focusSessions === 1 ? '' : 's'}`,
    });
  if (r.topicsRevised) lines.push({ emoji: '🧠', text: `${r.topicsRevised} topic${r.topicsRevised === 1 ? '' : 's'} revised with flashcards` });
  if (r.quizzesDone) lines.push({ emoji: '📝', text: `${r.quizzesDone} practice quiz${r.quizzesDone === 1 ? '' : 'zes'} completed` });
  if (r.habitCheckIns) lines.push({ emoji: '🔥', text: `${r.habitCheckIns} habit check-in${r.habitCheckIns === 1 ? '' : 's'}` });
  if (r.activeDays) lines.push({ emoji: '📆', text: `you showed up on ${r.activeDays} day${r.activeDays === 1 ? '' : 's'}` });
  return lines;
}

export const EffortReceiptsList: React.FC<{ sources: EffortSources; days: number }> = ({ sources, days }) => {
  const receipt = useMemo(() => computeEffort(sources, days), [sources, days]);
  const lines = effortLines(receipt);
  if (lines.length === 0) {
    return (
      <p className="text-[0.9375rem] font-medium text-[#3F292B]">
        nothing logged in this window yet — and that’s okay. rest and life count too. 🌱
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {lines.map((l) => (
        <li key={l.text} className="flex items-center gap-2.5 rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2">
          <Emoji emoji={l.emoji} size={20} />
          <span className="font-bold text-[0.9375rem] text-[#3F292B]">{l.text}</span>
        </li>
      ))}
    </ul>
  );
};

interface EffortReceiptsModalProps {
  open: boolean;
  onClose: () => void;
  sources: EffortSources;
}

export const EffortReceiptsModal: React.FC<EffortReceiptsModalProps> = ({ open, onClose, sources }) => {
  const [days, setDays] = useState(7);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-[#3F292B]/50 flex items-end sm:items-center justify-center p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="effort receipts"
        onClick={(e) => e.stopPropagation()}
        className="neo-card bg-[#FFFDD0] w-full max-w-md p-5 space-y-4 max-h-[88vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="scroll" size={22} />
              effort receipts
            </h2>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/75 mt-0.5">
              feeling like you did nothing? here’s what your own data says.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="close" className="neo-pill bg-white px-2.5 py-1 font-bold cursor-pointer">
            ×
          </button>
        </div>
        <div className="flex gap-1.5">
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`neo-pill px-3 py-1 text-[0.8125rem] font-bold cursor-pointer ${days === d ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}
            >
              last {d} days
            </button>
          ))}
        </div>
        <EffortReceiptsList sources={sources} days={days} />
        <p className="font-hand text-[1.375rem] text-[#3F292B]">one result doesn’t erase all of this. 💛</p>
      </div>
    </div>
  );
};
