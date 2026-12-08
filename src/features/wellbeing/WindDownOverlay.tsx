import React, { useEffect, useMemo, useState } from 'react';
import { Check, Moon, Pause, Play, RotateCcw, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { formatHhmm12h } from '../../lib/sleepUtils';
import { toDateKey } from '../../lib/date';
import type { CalendarEvent, TaskItem, WorryNote } from '../../types';

interface WindDownOverlayProps {
  isOpen: boolean;
  bedtime: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  worries: WorryNote[];
  onParkWorry: (text: string) => Promise<void>;
  onDeleteWorry: (id: string) => Promise<void>;
  onClose: (keepDimTheme?: boolean) => void;
}

const BREATHING_TOTAL_SECONDS = 120;

export const WindDownOverlay: React.FC<WindDownOverlayProps> = ({
  isOpen,
  bedtime,
  tasks,
  events,
  worries,
  onParkWorry,
  onDeleteWorry,
  onClose,
}) => {
  const [worryInput, setWorryInput] = useState('');
  const [savingWorry, setSavingWorry] = useState(false);
  const [worrySavedToast, setWorrySavedToast] = useState(false);

  const [breathingRunning, setBreathingRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(BREATHING_TOTAL_SECONDS);

  useEffect(() => {
    if (!breathingRunning || !isOpen) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setBreathingRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [breathingRunning, isOpen]);

  const tomorrowKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toDateKey(d);
  }, []);

  const tomorrowTop3 = useMemo(() => {
    const open = tasks.filter((t) => !t.completed);
    const tomorrowTasks = open.filter((t) => t.dueAt && toDateKey(t.dueAt.toDate()) === tomorrowKey);
    const priorityScore = (q: TaskItem['quadrant']) =>
      q === 'q1' ? 0 : q === 'q2' ? 1 : q === 'q3' ? 2 : 3;
    const pickedTasks = (tomorrowTasks.length > 0 ? tomorrowTasks : open)
      .slice()
      .sort((a, b) => priorityScore(a.quadrant) - priorityScore(b.quadrant))
      .slice(0, 3)
      .map((t) => ({ id: t.id, title: t.title, tag: 'task' as const }));

    if (pickedTasks.length < 3) {
      const tomorrowEvents = events
        .filter((e) => toDateKey(e.startAt.toDate()) === tomorrowKey)
        .slice(0, 3 - pickedTasks.length)
        .map((e) => ({ id: `ev-${e.id}`, title: e.title, tag: 'event' as const }));
      return [...pickedTasks, ...tomorrowEvents];
    }
    return pickedTasks;
  }, [tasks, events, tomorrowKey]);

  const tomorrowParkedWorries = useMemo(
    () => worries.filter((w) => !w.resolved && w.targetDateKey === tomorrowKey),
    [worries, tomorrowKey]
  );

  if (!isOpen) return null;

  // Breathing cadence: 4s inhale -> 4s hold -> 6s exhale (14s cycle)
  const elapsed = BREATHING_TOTAL_SECONDS - secondsLeft;
  const cyclePos = elapsed % 14;
  const breathPhase =
    secondsLeft === 0
      ? 'all done · take a soft breath'
      : !breathingRunning
        ? 'ready for 2 calm minutes'
        : cyclePos < 4
          ? 'breathe in slowly…'
          : cyclePos < 8
            ? 'hold gently…'
            : 'breathe out longer…';

  const circleScale =
    !breathingRunning || secondsLeft === 0
      ? 1
      : cyclePos < 4
        ? 1 + ((cyclePos + 1) / 4) * 0.25
        : cyclePos < 8
          ? 1.25
          : 1.25 - ((cyclePos - 7) / 6) * 0.25;

  const minsStr = Math.floor(secondsLeft / 60);
  const secsStr = String(secondsLeft % 60).padStart(2, '0');

  const handleSaveWorry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worryInput.trim()) return;
    setSavingWorry(true);
    try {
      await onParkWorry(worryInput);
      setWorryInput('');
      setWorrySavedToast(true);
      window.setTimeout(() => setWorrySavedToast(false), 2500);
    } finally {
      setSavingWorry(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#140E0C]/80 flex items-center justify-center p-4"
      onClick={() => onClose(true)}
    >
      <div
        role="dialog"
        aria-label="evening wind-down mode"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-[24px] border-2 border-[#D4B89B] bg-[#2B221E] text-[#F7EBDD] p-5 sm:p-6 shadow-[6px_6px_0_#120C0A] space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#D4B89B] bg-[#3A2D28] px-3 py-1 font-mono-label text-[0.75rem] font-bold text-[#FDE68A]">
              <Moon className="w-3.5 h-3.5" />
              <span>wind-down mode · bedtime {formatHhmm12h(bedtime)}</span>
            </span>
            <h2 className="font-display text-[1.375rem] sm:text-[1.625rem] font-extrabold text-[#F7EBDD] mt-2 inline-flex items-center gap-2">
              <Emoji name="moon" size={24} />
              <span>slow down for tonight</span>
            </h2>
            <p className="text-[0.9375rem] text-[#E6D3C1] font-medium mt-0.5">
              everything else can wait until morning. warm dim theme stays on while you unwind.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onClose(false)}
            aria-label="exit wind-down mode"
            className="min-w-[44px] min-h-[44px] rounded-[12px] border-2 border-[#D4B89B] bg-[#3A2D28] text-[#F7EBDD] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Park tomorrow's worries */}
          <section className="rounded-[20px] border-2 border-[#D4B89B] bg-[#231B18] p-4 space-y-3">
            <div>
              <h3 className="font-display text-[1rem] font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
                <Emoji name="thought" size={18} />
                <span>park tomorrow’s worries</span>
              </h3>
              <p className="text-[0.8125rem] text-[#E6D3C1] mt-0.5">
                drop any looping thought here — we’ll hold it privately until morning.
              </p>
            </div>

            <form onSubmit={(e) => void handleSaveWorry(e)} className="space-y-2">
              <div className="flex items-start gap-2">
                <textarea
                  rows={3}
                  value={worryInput}
                  onChange={(e) => setWorryInput(e.target.value)}
                  maxLength={500}
                  placeholder="what’s on your mind for tomorrow?"
                  className="w-full rounded-[14px] border-2 border-[#D4B89B] bg-[#1E1815] text-[#F7EBDD] placeholder:text-[#C7B2A0] px-3 py-2 text-[0.9375rem]"
                />
                <VoiceMicButton
                  ariaLabel="dictate tomorrow worry"
                  onTranscript={(txt) =>
                    setWorryInput((prev) => (prev.trim() ? `${prev.trim()} ${txt}` : txt))
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={savingWorry || !worryInput.trim()}
                  className="rounded-[12px] border-2 border-[#D4B89B] bg-[#FDE68A] text-[#231B18] font-extrabold text-[0.875rem] px-4 py-2 min-h-[44px] cursor-pointer disabled:opacity-50"
                >
                  {savingWorry ? 'parking…' : 'park for morning'}
                </button>
                {worrySavedToast && (
                  <span className="inline-flex items-center gap-1 text-[0.8125rem] font-bold text-[#A7F3D0]">
                    <Check className="w-3.5 h-3.5" />
                    <span>safely parked</span>
                  </span>
                )}
              </div>
            </form>

            {tomorrowParkedWorries.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-[#D4B89B]/30">
                <p className="font-mono-label text-[0.75rem] text-[#E6D3C1]">
                  parked for tomorrow ({tomorrowParkedWorries.length}):
                </p>
                {tomorrowParkedWorries.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-[10px] border border-[#D4B89B]/40 bg-[#2E2420] px-2.5 py-1.5 text-[0.8125rem] flex items-center justify-between gap-2"
                  >
                    <span className="text-[#F7EBDD] break-words">{w.text}</span>
                    <button
                      type="button"
                      onClick={() => void onDeleteWorry(w.id)}
                      aria-label="remove parked worry"
                      className="text-[#E6D3C1] hover:text-[#FFBDC5] p-1 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Tomorrow's Top 3 + Breathing */}
          <div className="space-y-4">
            <section className="rounded-[20px] border-2 border-[#D4B89B] bg-[#231B18] p-4 space-y-2.5">
              <h3 className="font-display text-[1rem] font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
                <Emoji name="sunrise" size={18} />
                <span>tomorrow’s top 3</span>
              </h3>
              {tomorrowTop3.length === 0 ? (
                <p className="text-[0.875rem] text-[#E6D3C1]">
                  nothing urgent queued for tomorrow — your morning starts clear.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {tomorrowTop3.map((item, idx) => (
                    <li
                      key={item.id}
                      className="rounded-[12px] border border-[#D4B89B]/45 bg-[#2E2420] px-3 py-2 text-[0.875rem] font-semibold text-[#F7EBDD] flex items-center gap-2"
                    >
                      <span className="font-mono-label text-[0.75rem] font-bold text-[#FDE68A]">
                        #{idx + 1}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 3. 2-minute breathing exercise */}
            <section className="rounded-[20px] border-2 border-[#D4B89B] bg-[#231B18] p-4 space-y-3 text-center">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[1rem] font-bold text-[#FDE68A] inline-flex items-center gap-1.5">
                  <Emoji name="wind" size={18} />
                  <span>2-minute breathing</span>
                </h3>
                <span className="font-mono-label text-[0.875rem] font-bold text-[#F7EBDD]">
                  {minsStr}:{secsStr}
                </span>
              </div>

              <div className="py-3 flex flex-col items-center justify-center gap-3">
                <div
                  className="w-24 h-24 rounded-full border-2 border-[#D4B89B] bg-[#3A2D28] flex items-center justify-center transition-transform duration-1000 ease-in-out"
                  style={{ transform: `scale(${circleScale})` }}
                >
                  <Emoji name="moon" size={28} />
                </div>
                <p className="text-[0.9375rem] font-bold text-[#FDE68A]">{breathPhase}</p>
              </div>

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(BREATHING_TOTAL_SECONDS);
                    setBreathingRunning((prev) => !prev);
                  }}
                  className="rounded-[12px] border-2 border-[#D4B89B] bg-[#004F49] text-[#FFFDD0] font-extrabold text-[0.875rem] px-4 py-2 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {breathingRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{breathingRunning ? 'pause' : secondsLeft === 0 ? 'restart' : 'start'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBreathingRunning(false);
                    setSecondsLeft(BREATHING_TOTAL_SECONDS);
                  }}
                  aria-label="reset 2 minute breathing timer"
                  className="rounded-[12px] border-2 border-[#D4B89B] bg-[#3A2D28] text-[#F7EBDD] font-bold text-[0.875rem] px-3 py-2 min-h-[44px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>reset</span>
                </button>
              </div>
            </section>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onClose(true)}
            className="rounded-[12px] border-2 border-[#D4B89B] bg-[#3A2D28] text-[#F7EBDD] font-bold text-[0.875rem] px-4 py-2 min-h-[44px] cursor-pointer"
          >
            minimize &amp; keep dim warm theme
          </button>
          <button
            type="button"
            onClick={() => onClose(false)}
            className="rounded-[12px] border-2 border-[#D4B89B] bg-[#F7EBDD] text-[#231B18] font-extrabold text-[0.875rem] px-4 py-2 min-h-[44px] cursor-pointer"
          >
            exit wind-down theme
          </button>
        </div>
      </div>
    </div>
  );
};
