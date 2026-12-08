import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';

type Tool = 'breathe' | 'ground' | 'scan';

const BOX_PHASES = ['breathe in', 'hold', 'breathe out', 'hold'] as const;
const BOX_SECONDS = 4;

const GROUNDING = [
  { n: 5, sense: 'things you can see', emoji: '👀' },
  { n: 4, sense: 'things you can touch', emoji: '✋' },
  { n: 3, sense: 'things you can hear', emoji: '👂' },
  { n: 2, sense: 'things you can smell', emoji: '👃' },
  { n: 1, sense: 'thing you can taste', emoji: '👅' },
];

const BODY_SCAN = [
  'notice your feet on the floor. let them be heavy.',
  'soften your legs and knees.',
  'let your stomach rise and fall on its own.',
  'drop your shoulders away from your ears.',
  'unclench your jaw. let your tongue rest.',
  'soften the space between your eyebrows.',
  'take one slow breath. you’re here, and that’s enough for now.',
];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const CalmCorner: React.FC<{ onUsedSkill?: (skill: 'breathing' | 'grounding' | 'body_scan') => void }> = ({
  onUsedSkill,
}) => {
  const [tool, setTool] = useState<Tool | null>(null);
  const [tick, setTick] = useState(0);
  const [running, setRunning] = useState(false);
  const [groundIdx, setGroundIdx] = useState(0);
  const [scanIdx, setScanIdx] = useState(0);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (tool !== 'breathe' || !running) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [tool, running]);

  useEffect(() => {
    if (tool !== 'scan' || !running) return;
    if (scanIdx >= BODY_SCAN.length - 1) {
      setRunning(false);
      return;
    }
    const id = window.setTimeout(() => setScanIdx((i) => i + 1), 15_000);
    return () => window.clearTimeout(id);
  }, [tool, running, scanIdx]);

  const open = (t: Tool) => {
    onUsedSkill?.(t === 'breathe' ? 'breathing' : t === 'ground' ? 'grounding' : 'body_scan');
    setTool(t);
    setTick(0);
    setGroundIdx(0);
    setScanIdx(0);
    setRunning(t !== 'ground');
  };

  const phaseIdx = Math.floor(tick / BOX_SECONDS) % 4;
  const secondInPhase = (tick % BOX_SECONDS) + 1;
  const rounds = Math.floor(tick / (BOX_SECONDS * 4));
  const expanded = phaseIdx === 0 || phaseIdx === 1;

  return (
    <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#9ABCD7]/35 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="dove" size={18} />
          <span>calm corner</span>
        </h3>
        {tool && (
          <button
            type="button"
            onClick={() => {
              setTool(null);
              setRunning(false);
            }}
            className="text-[0.8125rem] font-bold underline text-[#3F292B] cursor-pointer"
          >
            back
          </button>
        )}
      </div>

      {!tool && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              { id: 'breathe', emoji: 'wind', label: 'box breathing', sub: '4 in · 4 hold · 4 out · 4 hold' },
              { id: 'ground', emoji: 'eyes', label: '5-4-3-2-1 grounding', sub: 'come back to the room' },
              { id: 'scan', emoji: 'meditate', label: 'body scan', sub: 'about 2 minutes' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => open(t.id)}
              className="neo-card-sm bg-white p-3 text-left cursor-pointer hover:bg-[#FFFDD0]"
            >
              <span className="font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name={t.emoji} size={20} />
                {t.label}
              </span>
              <span className="block text-[0.75rem] text-[#3F292B]/70 font-medium mt-0.5">{t.sub}</span>
            </button>
          ))}
        </div>
      )}

      {tool === 'breathe' && (
        <div className="flex flex-col items-center gap-3 py-2" aria-live="polite">
          <div className="w-40 h-40 flex items-center justify-center">
            <div
              className="rounded-[24px] border-[3px] border-[#3F292B] bg-[#FFFDD0] flex items-center justify-center"
              style={{
                width: reduced ? 140 : expanded ? 150 : 80,
                height: reduced ? 140 : expanded ? 150 : 80,
                transition: reduced ? 'none' : `all ${BOX_SECONDS}s ease-in-out`,
              }}
            >
              <span className="font-display text-[1.5rem] font-bold text-[#3F292B]">{secondInPhase}</span>
            </div>
          </div>
          <p className="font-display text-[1.25rem] font-bold text-[#3F292B]">{BOX_PHASES[phaseIdx]}</p>
          <p className="text-[0.8125rem] font-medium text-[#3F292B]/70">
            {rounds === 0 ? 'follow the square' : `${rounds} round${rounds === 1 ? '' : 's'} — stop whenever you like`}
          </p>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
          >
            {running ? 'pause' : 'resume'}
          </button>
        </div>
      )}

      {tool === 'ground' && (
        <div className="space-y-3 py-1">
          {groundIdx < GROUNDING.length ? (
            <>
              <p className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                <Emoji emoji={GROUNDING[groundIdx].emoji} size={26} />
                name {GROUNDING[groundIdx].n} {GROUNDING[groundIdx].sense}
              </p>
              <p className="text-[0.875rem] font-medium text-[#3F292B]/75">
                say them out loud or in your head. no rush.
              </p>
              <button
                type="button"
                onClick={() => setGroundIdx((i) => i + 1)}
                className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
              >
                done, next
              </button>
            </>
          ) : (
            <p className="text-[0.9375rem] font-bold text-[#3F292B]">
              nice. you’re here, in this room, right now. 🌿
            </p>
          )}
        </div>
      )}

      {tool === 'scan' && (
        <div className="space-y-3 py-1" aria-live="polite">
          <p className="font-display text-[1.125rem] font-bold text-[#3F292B] leading-snug">{BODY_SCAN[scanIdx]}</p>
          <div className="h-2 rounded-full bg-white border border-[#3F292B] overflow-hidden">
            <div
              className="h-full bg-[#004F49] transition-all"
              style={{ width: `${((scanIdx + 1) / BODY_SCAN.length) * 100}%` }}
            />
          </div>
          <div className="flex gap-2">
            {scanIdx < BODY_SCAN.length - 1 && (
              <button
                type="button"
                onClick={() => setScanIdx((i) => Math.min(BODY_SCAN.length - 1, i + 1))}
                className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
              >
                next
              </button>
            )}
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
            >
              {running ? 'pause' : 'auto-play'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
