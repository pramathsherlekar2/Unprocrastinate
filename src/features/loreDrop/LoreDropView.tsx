import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Share2, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { trackEvent } from '../../lib/analytics';
import type { CalendarEvent, Habit, HabitLog, MapBossRecord, TaskItem } from '../../types';
import { computeRestStats, monthQueryRange, type LoreRestInput, type LoreRestStats } from './loreUtils';
import {
  computeLoreStats,
  formatHours,
  formatHoursShort,
  monthKeyOf,
  monthLabelOf,
  percentChange,
  shiftMonthKey,
  type LoreStats,
} from './loreUtils';
import { resolveLoreFrameById, type LoreFrameDef } from '../rewards/levelSystem';
import { usePetContext } from '../pets/PetContext';
import { PetSvg } from '../pets/PetSvg';
import { LoreShareSheetModal } from './LoreShareSheetModal';
import type { LoreSharePetInfo, LoreShareSlideId } from './shareCard';
import { useLoreMonthData } from './useLoreMonthData';

interface LoreDropViewProps {
  tasks: TaskItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  events: CalendarEvent[];
  timezone: string;
  displayName: string;
  loading: boolean;
  bedtimeHhmm?: string | null;
  /** Only passed when the user turned on "include wellbeing in Lore Drop". */
  wellbeingLore?: LoreRestInput['wellbeing'];
  includeWellbeingInLore?: boolean;
  mapBosses?: MapBossRecord[];
  activeLoreFrameId?: string | null;
  userLevel?: number;
  activeBadge?: string | null;
}

interface SlideDef {
  id: LoreShareSlideId;
  bg: string;
  fg: string;
  grid: string;
  render: () => React.ReactNode;
}

/* Animated count-up for big numbers (respects reduced motion) */
function useCountUp(target: number, active: boolean, durationMs = 900): number {
  const [value, setValue] = useState(active ? 0 : target);
  useEffect(() => {
    if (!active) {
      setValue(target);
      return;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || target <= 0) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, durationMs]);
  return value;
}

const CountUp: React.FC<{ value: number }> = ({ value }) => {
  const v = useCountUp(value, true);
  return <>{v.toLocaleString()}</>;
};

const Pill: React.FC<{ children: React.ReactNode; fg: string }> = ({ children, fg }) => (
  <span
    className="self-start font-mono-label text-[0.8125rem] px-3 py-1.5 rounded-full border-2 inline-flex items-center gap-1.5"
    style={{ borderColor: fg }}
  >
    {children}
  </span>
);

/* ---------------- Slides ---------------- */

function buildSlides(
  stats: LoreStats,
  displayName: string,
  onShareSlide: (slideId: LoreShareSlideId) => void,
  rest: LoreRestStats | null = null,
  loreFrame: LoreFrameDef | null = null,
  petHost: { info: LoreSharePetInfo; animationsEnabled: boolean } | null = null
): SlideDef[] {
  const slides: SlideDef[] = [];
  const cubeFaces = [
    { t: 'translateZ(65px)', bg: '#CDBDFF', emoji: '📜', label: 'lore drop' },
    { t: 'rotateY(90deg) translateZ(65px)', bg: '#CAD183', emoji: '✅', label: String(stats.tasksDone) },
    {
      t: 'rotateY(180deg) translateZ(65px)',
      bg: '#FFBDC5',
      emoji: '🔥',
      label: stats.topHabit ? `${stats.topHabit.doneDays} days` : `${stats.habitCheckIns} check-ins`,
    },
    { t: 'rotateY(-90deg) translateZ(65px)', bg: '#9ABCD7', emoji: '⏱️', label: formatHoursShort(stats.focusSeconds) },
    { t: 'rotateX(90deg) translateZ(65px)', bg: '#FEFFAF', emoji: stats.personality?.emoji ?? '✨', label: '' },
    { t: 'rotateX(-90deg) translateZ(65px)', bg: '#F4A2D0', emoji: '💀', label: '' },
  ];

  slides.push({
    id: 'intro',
    bg: '#66023C',
    fg: '#FFFDD0',
    grid: 'rgba(255,189,197,0.35)',
    render: () => (
      <div className="flex-1 flex flex-col justify-center gap-6">
        <div className="h-[210px] flex items-center justify-center" style={{ perspective: 700 }}>
          <div className="relative w-[130px] h-[130px] preserve-3d ld-spin">
            {cubeFaces.map((f, i) => (
              <div
                key={i}
                className="absolute inset-0 rounded-[22px] border-[3px] border-[#3F292B] flex flex-col items-center justify-center gap-1 text-[#3F292B]"
                style={{ background: f.bg, transform: f.t }}
              >
                <Emoji emoji={f.emoji} size={46} />
                {f.label && <span className="font-display text-[1.125rem] font-bold">{f.label}</span>}
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <h2 className="font-display text-[2.75rem] sm:text-[3.25rem] font-bold leading-[0.95] ld-extrude">
            {stats.isCurrentMonth ? 'your lore so far 👀' : 'your lore just dropped 👀'}
          </h2>
          <p className="font-hand text-[1.75rem] leading-tight">
            {displayName}, let’s see how much you didn’t procrastinate in {stats.monthName} ✨
          </p>
          {petHost && (
            <div className="inline-flex items-center gap-3 rounded-[20px] border-2 border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] px-3.5 py-2 shadow-[4px_4px_0_#3F292B]">
              <PetSvg
                species={petHost.info.species}
                accessory={petHost.info.accessory}
                evolution={petHost.info.evolution}
                pose="wave"
                mood="happy"
                animate={petHost.animationsEnabled}
                size={58}
              />
              <p className="font-bold text-[0.875rem] leading-snug">
                {petHost.info.name}: &ldquo;pulling up {stats.monthName}&apos;s highlights!&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>
    ),
  });

  if (stats.tasksDone > 0) {
    const change = percentChange(stats.tasksDone, stats.prevTasksDone);
    slides.push({
      id: 'tasks',
      bg: '#CAD183',
      fg: '#3F292B',
      grid: 'rgba(63,41,43,0.22)',
      render: () => (
        <div className="flex-1 relative flex flex-col justify-center gap-4">
          <div aria-hidden className="absolute top-6 right-1 rotate-[10deg]">
            <div className="p-2.5 rounded-[18px] border-[3px] border-[#3F292B] bg-[#FFFDD0] shadow-[5px_5px_0_#3F292B] ld-bob">
              <Emoji emoji="📚" size={44} />
            </div>
          </div>
          <div aria-hidden className="absolute bottom-16 right-6 -rotate-[12deg]">
            <div className="p-2 rounded-[16px] border-[3px] border-[#3F292B] bg-[#CDBDFF] shadow-[5px_5px_0_#3F292B] ld-bob" style={{ animationDelay: '0.6s' }}>
              <Emoji emoji="🎯" size={38} />
            </div>
          </div>
          <Pill fg="#3F292B">
            <Emoji emoji="✅" size={16} /> tasks crushed
          </Pill>
          <div style={{ perspective: 600 }}>
            <span className="inline-block font-display text-[7rem] sm:text-[8.5rem] font-bold leading-[0.9] text-[#FFFDD0] ld-extrude ld-wobble tabular-nums">
              <CountUp value={stats.tasksDone} />
            </span>
          </div>
          <p className="font-display text-[1.5rem] font-bold">tasks done in {stats.monthName}</p>
          {change && (
            <span className="self-start text-[0.9375rem] font-bold px-3.5 py-2 rounded-[14px] border-[3px] border-[#3F292B] bg-[#004F49] text-[#FFFDD0] shadow-[4px_4px_0_#3F292B]">
              {change}
            </span>
          )}
        </div>
      ),
    });
  }

  if (stats.personality) {
    const p = stats.personality;
    slides.push({
      id: 'personality',
      bg: '#670626',
      fg: '#FFFDD0',
      grid: 'rgba(254,255,175,0.28)',
      render: () => (
        <div className="flex-1 flex flex-col justify-center items-center gap-6 text-center">
          <Pill fg="#FFFDD0">
            <Emoji emoji="🧩" size={16} /> your quadrant personality
          </Pill>
          <div style={{ perspective: 800 }}>
            <div className="relative w-[230px] h-[230px] preserve-3d ld-coin">
              <div
                className="absolute inset-0 rounded-full border-4 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] flex flex-col items-center justify-center gap-1 backface-hidden"
                style={{ boxShadow: 'inset 0 0 0 10px #FFFDD0, inset 0 0 0 13px #3F292B' }}
              >
                <Emoji emoji={p.emoji} size={76} />
                <span className="font-display text-[1.25rem] font-bold px-6 leading-tight">{p.title}</span>
              </div>
              <div
                className="absolute inset-0 rounded-full border-4 border-[#3F292B] bg-[#FFBDC5] text-[#3F292B] flex flex-col items-center justify-center gap-1 backface-hidden"
                style={{ transform: 'rotateY(180deg)', boxShadow: 'inset 0 0 0 10px #FFFDD0, inset 0 0 0 13px #3F292B' }}
              >
                <span className="font-display text-[3.5rem] font-bold leading-none">{p.share}%</span>
                <span className="font-mono-label text-[0.8125rem] px-6">of your finished tasks</span>
              </div>
            </div>
          </div>
          <p className="font-display text-[1.375rem] font-bold leading-snug">{p.line}</p>
          <div className="grid grid-cols-4 gap-1.5 w-full max-w-[320px] font-mono-label text-[0.75rem]">
            {(
              [
                ['🚨', stats.quadrantCounts.q1],
                ['🎯', stats.quadrantCounts.q2],
                ['⚡', stats.quadrantCounts.q3],
                ['🧊', stats.quadrantCounts.q4],
              ] as const
            ).map(([e, n]) => (
              <span key={e} className="rounded-[12px] border-2 border-[#FFFDD0]/60 py-1.5 inline-flex items-center justify-center gap-1">
                <Emoji emoji={e} size={14} /> {n}
              </span>
            ))}
          </div>
        </div>
      ),
    });
  }

  if (stats.focusSeconds > 0) {
    slides.push({
      id: 'focus',
      bg: '#004F49',
      fg: '#FFFDD0',
      grid: 'rgba(202,209,131,0.35)',
      render: () => (
        <div className="flex-1 flex flex-col justify-center gap-5">
          <Pill fg="#FFFDD0">
            <Emoji emoji="⏱️" size={16} /> focus hours
          </Pill>
          <div className="relative h-[240px] flex items-center justify-center" style={{ perspective: 600 }}>
            <div aria-hidden className="absolute w-[240px] h-[240px] rounded-full border-[14px] border-[#CAD183] border-t-[#FFFDD0] border-r-[#F4A2D0] ld-orbit" />
            <div aria-hidden className="absolute w-[180px] h-[180px] rounded-full border-[8px] border-dashed border-[#9ABCD7] ld-orbit-slow" />
            <div className="relative flex flex-col items-center ld-bob">
              <Emoji emoji="⏱️" size={52} />
              <span className="font-display text-[3.75rem] font-bold leading-none ld-extrude">
                {formatHoursShort(stats.focusSeconds)}
              </span>
            </div>
          </div>
          <p className="font-display text-[1.5rem] font-bold leading-tight">
            locked in across {stats.focusSessions} focus session{stats.focusSessions === 1 ? '' : 's'} 🔒
          </p>
          <div className="grid grid-cols-2 gap-2.5 text-[#3F292B]">
            <div className="p-3 rounded-[16px] border-[3px] border-[#3F292B] bg-[#FFFDD0] shadow-[4px_4px_0_#3F292B]">
              <span className="block font-display text-[1.25rem] font-bold">{formatHours(stats.longestSessionSeconds)}</span>
              <span className="font-mono-label text-[0.75rem]">longest session</span>
            </div>
            {stats.peak && (
              <div className="p-3 rounded-[16px] border-[3px] border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B]">
                <span className="font-display text-[1.125rem] font-bold inline-flex items-center gap-1.5">
                  <Emoji emoji={stats.peak.emoji} size={20} /> {stats.peak.title}
                </span>
                <span className="block font-mono-label text-[0.75rem]">peak: {stats.peak.range}</span>
              </div>
            )}
          </div>
        </div>
      ),
    });
  }

  if (stats.topHabit) {
    const h = stats.topHabit;
    slides.push({
      id: 'habit',
      bg: '#9ABCD7',
      fg: '#3F292B',
      grid: 'rgba(63,41,43,0.22)',
      render: () => (
        <div className="flex-1 flex flex-col justify-center gap-5">
          <Pill fg="#3F292B">
            <Emoji emoji="🔁" size={16} /> top habit
          </Pill>
          <div className="flex justify-center" style={{ perspective: 600 }}>
            <div className="w-[170px] h-[170px] rounded-[36px] border-[3px] border-[#3F292B] bg-[#FFFDD0] shadow-[8px_8px_0_#3F292B] flex items-center justify-center ld-wobble">
              <Emoji emoji={h.emoji} size={96} />
            </div>
          </div>
          <p className="font-display text-[2rem] font-bold leading-tight">{h.name}</p>
          <p className="text-[1.25rem] font-bold">
            showed up <span className="font-display text-[1.75rem]"><CountUp value={h.doneDays} /></span> days this month
          </p>
          <p className="font-hand text-[1.5rem]">{stats.habitCheckIns} habit check-ins total. that’s the lore 💪</p>
        </div>
      ),
    });
  }

  if (stats.mostSnoozed) {
    const s = stats.mostSnoozed;
    slides.push({
      id: 'snooze',
      bg: '#FFBDC5',
      fg: '#3F292B',
      grid: 'rgba(103,6,38,0.22)',
      render: () => (
        <div className="flex-1 relative flex flex-col justify-center gap-4">
          {[
            { e: '💤', l: '8%', b: '18%', d: '0s' },
            { e: '😴', l: '42%', b: '12%', d: '1s' },
            { e: '💤', l: '78%', b: '22%', d: '2s' },
            { e: '⏰', l: '62%', b: '6%', d: '0.5s' },
          ].map((z, i) => (
            <span key={i} aria-hidden className="absolute ld-rise" style={{ left: z.l, bottom: z.b, animationDelay: z.d }}>
              <Emoji emoji={z.e} size={34} />
            </span>
          ))}
          <Pill fg="#3F292B">
            <Emoji emoji="😴" size={16} /> snooze confession
          </Pill>
          <div style={{ perspective: 600 }}>
            <span className="inline-block font-display text-[8rem] font-bold leading-[0.85] text-[#670626] ld-extrude ld-shake">
              {s.count}×
            </span>
          </div>
          <p className="font-display text-[1.375rem] font-bold leading-tight">
            you snoozed “{s.title}” {s.count === 1 ? 'once' : `${s.count} times`} 💀
          </p>
          <p className="font-mono-label text-[0.875rem]">{stats.totalSnoozes} snoozes this month in total</p>
          <div className="self-start p-3 rounded-[16px] border-[3px] border-[#3F292B] bg-[#FFFDD0] shadow-[4px_4px_0_#3F292B] -rotate-2">
            <span className="font-hand text-[1.5rem]">future-you is still waiting 😭</span>
          </div>
        </div>
      ),
    });
  }

  if (rest && rest.hasData) {
    const lines: Array<{ e: string; t: string }> = [];
    if (rest.restDays) lines.push({ e: '🛌', t: `${rest.restDays} rest day${rest.restDays === 1 ? '' : 's'} after busy weeks` });
    if (rest.earlyNights) lines.push({ e: '🌙', t: `${rest.earlyNights} night${rest.earlyNights === 1 ? '' : 's'} you stopped before bedtime` });
    if (rest.windDowns) lines.push({ e: '🕯️', t: `${rest.windDowns} wind-down${rest.windDowns === 1 ? '' : 's'}` });
    if (rest.calmUses) lines.push({ e: '🌬️', t: `${rest.calmUses} calm-corner break${rest.calmUses === 1 ? '' : 's'}` });
    if (rest.goodThings) lines.push({ e: '🌼', t: `${rest.goodThings} small good thing${rest.goodThings === 1 ? '' : 's'} done` });
    if (rest.avgMood !== null) lines.push({ e: rest.avgMood >= 3.5 ? '🙂' : rest.avgMood >= 2.5 ? '😐' : '🌧️', t: `average mood ${rest.avgMood.toFixed(1)}/5 — every day counted` });
    if (rest.bossesBeaten) lines.push({ e: '👾', t: `${rest.bossesBeaten} exam boss${rest.bossesBeaten === 1 ? '' : 'es'} beaten on your Semester Map` });
    slides.push({
      id: 'rest',
      bg: '#9ABCD7',
      fg: '#3F292B',
      grid: 'rgba(63,41,43,0.14)',
      render: () => (
        <div className="flex-1 flex flex-col justify-center gap-4">
          <Pill fg="#3F292B">
            <Emoji emoji="🛌" size={16} /> rest &amp; care
          </Pill>
          <p className="font-display text-[2rem] font-bold leading-tight">
            {rest.restDays
              ? `you took ${rest.restDays} rest day${rest.restDays === 1 ? '' : 's'}. recovery is part of the grind 🛌`
              : 'you looked after yourself too 💛'}
          </p>
          <ul className="space-y-2">
            {lines.map((l) => (
              <li key={l.t} className="flex items-center gap-2.5 p-2.5 rounded-[14px] border-[3px] border-[#3F292B] bg-[#FFFDD0] shadow-[3px_3px_0_#3F292B] font-bold text-[1rem]">
                <Emoji emoji={l.e} size={22} />
                <span>{l.t}</span>
              </li>
            ))}
          </ul>
        </div>
      ),
    });
  }

  slides.push({
    id: 'summary',
    bg: '#CDBDFF',
    fg: '#3F292B',
    grid: 'rgba(63,41,43,0.22)',
    render: () => (
      <div className="flex-1 relative flex flex-col justify-center gap-4">
        {['🎉', '✨', '🔥', '⭐', '💜'].map((e, i) => (
          <span key={i} aria-hidden className="absolute top-0 ld-fall" style={{ left: `${8 + i * 20}%`, animationDelay: `${i * 0.7}s` }}>
            <Emoji emoji={e} size={22} />
          </span>
        ))}
        <div style={{ perspective: 900 }}>
          <div
            className="p-4 rounded-[26px] bg-white shadow-[8px_8px_0_#3F292B] space-y-3 preserve-3d ld-tilt"
            style={{
              border: loreFrame ? `5px solid ${loreFrame.borderHex}` : '3px solid #3F292B',
              outline: loreFrame ? `3px dashed ${loreFrame.accentHex}` : undefined,
              outlineOffset: loreFrame ? '-10px' : undefined,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-[1.375rem] font-bold leading-tight">
                {displayName}’s {stats.monthName} lore 📜
              </p>
              {loreFrame && (
                <span
                  className="neo-pill px-2.5 py-0.5 text-[0.75rem]"
                  style={{ backgroundColor: loreFrame.accentHex, color: '#3F292B' }}
                >
                  {loreFrame.badgeEmoji} {loreFrame.name}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { v: String(stats.tasksDone), l: '✅ tasks done', bg: '#CAD183' },
                { v: formatHoursShort(stats.focusSeconds), l: '⏱️ locked in', bg: '#9ABCD7' },
                stats.topHabit
                  ? { v: String(stats.topHabit.doneDays), l: `${stats.topHabit.emoji} habit days`, bg: '#F4A2D0' }
                  : { v: String(stats.habitCheckIns), l: '🔁 check-ins', bg: '#F4A2D0' },
                stats.assignments
                  ? { v: `${stats.assignments.onTime}/${stats.assignments.total}`, l: '📚 on time', bg: '#FEFFAF' }
                  : { v: String(stats.events.total), l: '📅 events', bg: '#FEFFAF' },
              ].map((t, i) => (
                <div
                  key={t.l}
                  className="p-3 rounded-[16px] border-[3px] border-[#3F292B] ld-pop"
                  style={{ background: t.bg, animationDelay: `${0.1 + i * 0.15}s` }}
                >
                  <span className="block font-display text-[1.5rem] font-bold">{t.v}</span>
                  <span className="font-mono-label text-[0.75rem]">{t.l}</span>
                </div>
              ))}
            </div>
            <div className="p-3 rounded-[16px] border-[3px] border-[#3F292B] bg-[#670626] text-[#FFFDD0] flex flex-wrap justify-between gap-2 font-bold">
              <span>{stats.personality ? `${stats.personality.emoji} ${stats.personality.title}` : '✨ just getting started'}</span>
              {stats.peak && <span>{stats.peak.emoji} {stats.peak.title}</span>}
            </div>
            {stats.events.won + stats.events.attended > 0 && (
              <p className="font-mono-label text-[0.8125rem]">
                🏆 {stats.events.attended} events attended{stats.events.won ? ` · ${stats.events.won} won` : ''}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onShareSlide('summary');
          }}
          className="neo-btn bg-[#3F292B] text-[#FFFDD0] font-bold text-[1.0625rem] cursor-pointer"
        >
          📲 share to story
        </button>
      </div>
    ),
  });

  return slides;
}

/* ---------------- Story player ---------------- */

const StoryPlayer: React.FC<{
  slides: SlideDef[];
  monthLabel: string;
  shareSheetOpen: boolean;
  loreFrame: LoreFrameDef | null;
  onShareSlide: (slideId: LoreShareSlideId) => void;
  onClose: () => void;
}> = ({ slides, monthLabel, shareSheetOpen, loreFrame, onShareSlide, onClose }) => {
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  const slide = slides[Math.min(index, slides.length - 1)];
  const last = slides.length - 1;

  const next = useCallback(() => setIndex((i) => (i >= last ? 0 : i + 1)), [last]);
  const prev = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shareSheetOpen) return;
      if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [next, prev, onClose, shareSheetOpen]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#3F292B]/85 flex items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`lore drop for ${monthLabel}`}
    >
      <div
        className="relative w-full sm:w-[420px] h-[100dvh] sm:h-[min(860px,94vh)] sm:rounded-[32px] overflow-hidden flex flex-col px-5 pt-5 pb-5 transition-colors duration-500"
        style={{
          background: slide.bg,
          color: slide.fg,
          border: loreFrame ? `6px solid ${loreFrame.borderHex}` : '3px solid #3F292B',
          boxShadow: loreFrame ? `0 0 0 3px ${loreFrame.accentHex}` : undefined,
          ['--ld-grid' as string]: slide.grid,
        } as React.CSSProperties}
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchX.current == null) return;
          const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
          touchX.current = null;
          if (dx < -50) next();
          else if (dx > 50) prev();
        }}
      >
        <div aria-hidden className="ld-floor" />

        <div className="relative z-[2] space-y-3">
          <div className="flex gap-1.5">
            {slides.map((s, i) => (
              <span
                key={s.id}
                className="flex-1 h-[5px] rounded-full transition-opacity"
                style={{ background: slide.fg, opacity: i <= index ? 1 : 0.3 }}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-display text-[1rem] font-bold truncate">
              <Emoji emoji="📜" size={22} /> lore drop · {monthLabel}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onShareSlide(slide.id)}
                aria-label="share this slide"
                className="h-11 px-3 rounded-[14px] border-2 inline-flex items-center gap-1.5 text-[0.8125rem] font-bold cursor-pointer"
                style={{ borderColor: slide.fg }}
              >
                <Share2 className="w-4 h-4" />
                <span>share</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="close lore drop"
                className="w-11 h-11 rounded-[14px] border-2 flex items-center justify-center cursor-pointer"
                style={{ borderColor: slide.fg }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div key={slide.id} className="relative z-[2] flex-1 flex flex-col min-h-0 py-4 ld-enter">
          {slide.render()}
        </div>

        <div className="relative z-[3] flex gap-2.5">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            aria-label="previous slide"
            className="w-14 min-h-[52px] rounded-[16px] border-[3px] border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={next}
            className="flex-1 min-h-[52px] rounded-[16px] border-[3px] border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] font-bold text-[1.0625rem] shadow-[4px_4px_0_#3F292B] cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            {index === 0 ? 'show me 👀' : index === last ? 'replay ↺' : (
              <>
                next <ChevronRight className="w-5 h-5" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------------- Page ---------------- */

export const LoreDropView: React.FC<LoreDropViewProps> = ({
  tasks,
  habits,
  habitLogs,
  events,
  timezone,
  displayName,
  loading,
  bedtimeHhmm = null,
  wellbeingLore = null,
  includeWellbeingInLore = false,
  mapBosses = [],
  activeLoreFrameId = null,
  userLevel = 0,
  activeBadge = null,
}) => {
  const currentKey = useMemo(() => monthKeyOf(new Date(), timezone), [timezone]);
  const monthOptions = useMemo(
    () => Array.from({ length: 6 }, (_, i) => shiftMonthKey(currentKey, -i)),
    [currentKey]
  );
  // Last month's recap is the "drop"; this month is available as "so far"
  const [monthKey, setMonthKey] = useState(() => shiftMonthKey(currentKey, -1));
  const [playing, setPlaying] = useState(false);
  const [shareSlideId, setShareSlideId] = useState<LoreShareSlideId | null>(null);

  const monthData = useLoreMonthData(monthKey, true);
  const loreFrame = useMemo(
    () => resolveLoreFrameById(activeLoreFrameId, userLevel),
    [activeLoreFrameId, userLevel]
  );

  const stats = useMemo(
    () =>
      computeLoreStats({
        monthKey,
        timezone,
        tasks,
        habits,
        habitLogs,
        events,
        focusSessions: monthData.focusSessions,
        snoozes: monthData.snoozes,
      }),
    [monthKey, timezone, tasks, habits, habitLogs, events, monthData.focusSessions, monthData.snoozes]
  );

  const name = (displayName || 'you').trim().split(/\s+/)[0].toLowerCase();
  const wellbeingAllowed = Boolean(includeWellbeingInLore && wellbeingLore);

  const openShareSheet = useCallback((slideId: LoreShareSlideId) => {
    setShareSlideId(slideId);
  }, []);

  const rest = useMemo(() => {
    const { start, end } = monthQueryRange(monthKey);
    const bossesBeaten = mapBosses.filter((b) => {
      const ms = (b.defeatedAt as { toMillis?: () => number } | null)?.toMillis?.();
      return b.defeated && ms != null && ms >= start.getTime() && ms < end.getTime();
    }).length;
    return computeRestStats({
      monthKey,
      tasks,
      focusSessions: monthData.focusSessions,
      bedtimeHhmm,
      wellbeing: wellbeingAllowed ? wellbeingLore : null,
      bossesBeaten,
    });
  }, [monthKey, tasks, monthData.focusSessions, bedtimeHhmm, wellbeingAllowed, wellbeingLore, mapBosses]);

  const petCtx = usePetContext();
  const petShareInfo = useMemo<LoreSharePetInfo | null>(() => {
    if (!petCtx?.activePet || !petCtx.settings.enabled) return null;
    return {
      name: petCtx.activePet.name,
      species: petCtx.activePet.species,
      accessory: petCtx.activePet.activeAccessory,
      evolution: petCtx.activeEvolution,
    };
  }, [petCtx?.activePet, petCtx?.settings.enabled, petCtx?.activeEvolution]);

  const slides = useMemo(
    () =>
      buildSlides(
        stats,
        name,
        openShareSheet,
        rest,
        loreFrame,
        petShareInfo && petCtx
          ? { info: petShareInfo, animationsEnabled: petCtx.animationsEnabled }
          : null
      ),
    [stats, name, openShareSheet, rest, loreFrame, petShareInfo, petCtx]
  );
  const availableSlideIds = useMemo(() => slides.map((s) => s.id), [slides]);

  const busy = loading || monthData.loading;

  return (
    <div className="space-y-6 pb-32 md:pb-10">
      <header className="space-y-2">
        <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">your monthly productivity wrapped</p>
        <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold inline-flex items-center gap-3">
          <Emoji emoji="📜" size={36} />
          <span>Lore Drop</span>
        </h1>
      </header>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="choose a month">
        {monthOptions.map((key) => {
          const active = key === monthKey;
          const label = key === currentKey ? `${monthLabelOf(key).name} (so far)` : monthLabelOf(key).label;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMonthKey(key)}
              className={`neo-pill shrink-0 px-3.5 py-2 cursor-pointer ${
                active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {monthData.error && (
        <div role="alert" className="neo-card-sm bg-[#FFBDC5] p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="font-bold">{monthData.error}</span>
          <button type="button" onClick={monthData.reload} className="neo-pill bg-white px-3.5 py-1.5 cursor-pointer">
            retry
          </button>
        </div>
      )}

      {busy ? (
        <div className="neo-card p-8 text-center font-mono-label text-[0.9375rem]" aria-busy="true">
          digging up your lore… 📜
        </div>
      ) : !stats.hasAnyData ? (
        <EmptyState
          emoji="scroll"
          title={`no lore for ${stats.monthName} yet`}
          description="finish tasks, check off habits and run focus sessions — your lore drop builds itself from what you actually do."
        />
      ) : (
        <>
          {/* Hero launcher */}
          <div
            className="relative overflow-hidden rounded-[28px] shadow-[6px_6px_0_#3F292B] bg-[#66023C] text-[#FFFDD0] p-6 sm:p-8"
            style={{
              border: loreFrame ? `5px solid ${loreFrame.borderHex}` : '2px solid #3F292B',
              outline: loreFrame ? `3px dashed ${loreFrame.accentHex}` : undefined,
              outlineOffset: loreFrame ? '-10px' : undefined,
              ['--ld-grid' as string]: 'rgba(255,189,197,0.3)',
            } as React.CSSProperties}
          >
            <div aria-hidden className="ld-floor" />
            <div className="relative z-[2] flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="neo-pill inline-block bg-[#FEFFAF] text-[#3F292B] px-3 py-1">
                    {stats.isCurrentMonth ? 'month so far' : 'ready to drop'}
                  </span>
                  {loreFrame && (
                    <span
                      className="neo-pill inline-flex items-center gap-1 px-3 py-1 text-[#3F292B]"
                      style={{ backgroundColor: loreFrame.accentHex }}
                    >
                      <Emoji emoji={loreFrame.badgeEmoji} size={14} />
                      <span>{loreFrame.name}</span>
                    </span>
                  )}
                </div>
                <h2 className="font-display text-[1.75rem] sm:text-[2.25rem] font-bold leading-tight ld-extrude">
                  your {stats.monthName} lore {stats.isCurrentMonth ? 'is loading' : 'just dropped'} 👀
                </h2>
                <p className="font-hand text-[1.5rem]">{slides.length} slides · made from your real data</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(true);
                    void trackEvent('lore_drop_played');
                  }}
                  className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-6 font-bold text-[1.125rem] cursor-pointer"
                >
                  ▶ play lore drop
                </button>
                <button
                  type="button"
                  onClick={() => openShareSheet('summary')}
                  className="neo-btn bg-[#FFFDD0] text-[#3F292B] px-5 font-bold text-[1rem] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>share lore</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick preview tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { e: '✅', v: stats.tasksDone.toLocaleString(), l: 'tasks done', bg: '#CAD183' },
              { e: '⏱️', v: formatHoursShort(stats.focusSeconds), l: 'focused', bg: '#9ABCD7' },
              { e: '🔁', v: stats.habitCheckIns.toLocaleString(), l: 'habit check-ins', bg: '#F4A2D0' },
              { e: '😴', v: stats.totalSnoozes.toLocaleString(), l: 'snoozes', bg: '#FEFFAF' },
            ].map((t) => (
              <div key={t.l} className="neo-card neo-card-interactive p-4" style={{ background: t.bg }}>
                <Emoji emoji={t.e} size={28} />
                <p className="font-display text-[1.75rem] font-bold mt-2 tabular-nums">{t.v}</p>
                <p className="font-mono-label text-[0.8125rem]">{t.l}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {playing && stats.hasAnyData && (
        <StoryPlayer
          slides={slides}
          monthLabel={stats.monthLabel}
          shareSheetOpen={shareSlideId !== null}
          loreFrame={loreFrame}
          onShareSlide={openShareSheet}
          onClose={() => setPlaying(false)}
        />
      )}

      {stats.hasAnyData && (
        <LoreShareSheetModal
          isOpen={shareSlideId !== null}
          onClose={() => setShareSlideId(null)}
          initialSlideId={shareSlideId ?? 'summary'}
          availableSlideIds={availableSlideIds}
          stats={stats}
          displayName={name}
          rest={rest}
          includeWellbeingInLore={wellbeingAllowed}
          loreFrame={loreFrame}
          activeBadge={activeBadge}
          pet={petShareInfo}
        />
      )}
    </div>
  );
};
