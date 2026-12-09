import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { PetPose, PetProp } from '../../types';
import { usePetContext } from './PetContext';
import { PetSvg } from './PetSvg';

interface RoamPos {
  x: number;
  y: number;
  customDragged?: boolean;
}

const STORAGE_KEY_PREFIX = 'unp_pet_roam_pos_v1';

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 62,
  md: 80,
  lg: 98,
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export const PetRoamingLayer: React.FC<{ uid?: string | null }> = ({ uid }) => {
  const petCtx = usePetContext();
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const storageKey = uid ? `${STORAGE_KEY_PREFIX}_${uid}` : STORAGE_KEY_PREFIX;

  const [pos, setPos] = useState<RoamPos>(() => {
    if (typeof window === 'undefined') return { x: 24, y: 660 };
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as RoamPos;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return {
      x: Math.max(20, window.innerWidth - 130),
      y: Math.max(120, window.innerHeight - 170),
    };
  });

  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [roamPose, setRoamPose] = useState<'idle' | 'walk' | 'sit' | 'sleep'>('idle');
  const [dodgeOffset, setDodgeOffset] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [dragging, setDragging] = useState(false);
  const [hasModalOpen, setHasModalOpen] = useState(false);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const tapTimeoutRef = useRef<number | null>(null);
  const lastTapRef = useRef(0);

  const petSizePx = petCtx ? SIZE_PX[petCtx.settings.size] : 80;
  const isMobile = viewport.w < 768;
  const bottomSafeMargin = isMobile ? 96 : 20;

  useEffect(() => {
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Keep pet away from open modals so it never covers interactive dialogs
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const checkModals = () => {
      setHasModalOpen(Boolean(document.querySelector('[role="dialog"]')));
    };
    checkModals();
    const obs = new MutationObserver(checkModals);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  // Clamp saved pos inside current viewport
  useEffect(() => {
    setPos((prev) => ({
      ...prev,
      x: clamp(prev.x, 12, Math.max(16, viewport.w - petSizePx - 12)),
      y: clamp(prev.y, 72, Math.max(100, viewport.h - petSizePx - bottomSafeMargin)),
    }));
  }, [viewport.w, viewport.h, petSizePx, bottomSafeMargin]);

  // Autonomous roaming loop (bottom edge, sidebar edge climb on desktop, perch on cards, corner nap)
  useEffect(() => {
    if (!petCtx || !petCtx.activePet || !petCtx.settings.enabled) return;
    if (petCtx.settings.stayStill || !petCtx.animationsEnabled || dragging) return;

    const interval = window.setInterval(() => {
      if (document.hidden || pos.customDragged) return;

      const roll = Math.random();
      const maxX = Math.max(24, viewport.w - petSizePx - 20);
      const bottomY = Math.max(100, viewport.h - petSizePx - bottomSafeMargin);

      // 25% chance: nap in bottom-right corner
      if (roll < 0.25) {
        setFacing('left');
        setRoamPose('sleep');
        setPos((prev) => ({ ...prev, x: maxX - 8, y: bottomY }));
        return;
      }

      // 25% chance on desktop: perch / climb sidebar border edge
      if (!isMobile && roll < 0.5) {
        const sidebarEl = document.querySelector('aside');
        if (sidebarEl) {
          const rect = sidebarEl.getBoundingClientRect();
          if (rect.width > 0 && rect.left < viewport.w - 180) {
            const targetX = clamp(rect.left - petSizePx * 0.65, 16, maxX);
            const targetY = clamp(rect.top + 80 + Math.random() * 180, 90, bottomY);
            setFacing(targetX >= pos.x ? 'right' : 'left');
            setRoamPose('walk');
            setPos((prev) => ({ ...prev, x: targetX, y: targetY }));
            window.setTimeout(() => setRoamPose('sit'), 1400);
            return;
          }
        }
      }

      // 20% chance: sit gently on a marked card perch if visible
      if (roll < 0.7) {
        const perches = Array.from(document.querySelectorAll('[data-pet-perch]'));
        const visiblePerch = perches.find((el) => {
          const r = el.getBoundingClientRect();
          return r.top > 110 && r.top < viewport.h - bottomSafeMargin - 40 && r.width > 120;
        });
        if (visiblePerch) {
          const r = visiblePerch.getBoundingClientRect();
          const targetX = clamp(r.right - petSizePx - 14, 16, maxX);
          const targetY = clamp(r.top - petSizePx + 14, 72, bottomY);
          setFacing(targetX >= pos.x ? 'right' : 'left');
          setRoamPose('walk');
          setPos((prev) => ({ ...prev, x: targetX, y: targetY }));
          window.setTimeout(() => setRoamPose('sit'), 1300);
          return;
        }
      }

      // Default: stroll along bottom edge
      const targetX = clamp(24 + Math.random() * (maxX - 24), 16, maxX);
      setFacing(targetX >= pos.x ? 'right' : 'left');
      setRoamPose('walk');
      setPos((prev) => ({ ...prev, x: targetX, y: bottomY }));
      window.setTimeout(() => setRoamPose('idle'), 1500);
    }, 9000);

    return () => window.clearInterval(interval);
  }, [
    petCtx,
    dragging,
    viewport.w,
    viewport.h,
    petSizePx,
    bottomSafeMargin,
    isMobile,
    pos.x,
    pos.customDragged,
  ]);

  // Dodge cursor & active focused form inputs politely
  useEffect(() => {
    if (!petCtx || !petCtx.settings.enabled || !petCtx.activePet) return;

    const onMouseMove = (e: MouseEvent) => {
      if (dragging) return;
      const cx = pos.x + petSizePx / 2;
      const cy = pos.y + petSizePx / 2;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      if (dist < 72) {
        // Check if hovering over an interactive button/input underneath
        const pushX = e.clientX < cx ? 38 : -38;
        const pushY = e.clientY > cy ? -26 : 16;
        setDodgeOffset({ dx: pushX, dy: pushY });
      } else if (dodgeOffset.dx !== 0 || dodgeOffset.dy !== 0) {
        setDodgeOffset({ dx: 0, dy: 0 });
      }
    };

    const onFocusIn = () => {
      const active = document.activeElement as HTMLElement | null;
      if (!active || active.tagName === 'BODY') return;
      const r = active.getBoundingClientRect();
      const petRight = pos.x + petSizePx;
      const petBottom = pos.y + petSizePx;
      const overlaps =
        r.left < petRight + 16 &&
        r.right > pos.x - 16 &&
        r.top < petBottom + 16 &&
        r.bottom > pos.y - 16;
      if (overlaps) {
        const shiftX = pos.x > viewport.w / 2 ? -96 : 96;
        setDodgeOffset({ dx: shiftX, dy: -44 });
      }
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('focusin', onFocusIn);
    };
  }, [petCtx, dragging, pos.x, pos.y, petSizePx, dodgeOffset.dx, dodgeOffset.dy, viewport.w]);

  const hiddenDuringFocus =
    Boolean(petCtx?.settings.hideDuringFocus) &&
    (petCtx?.focusPhase === 'running' || petCtx?.focusPhase === 'break_running');

  if (!petCtx || !petCtx.activePet || !petCtx.settings.enabled || hiddenDuringFocus || hasModalOpen) {
    return null;
  }

  const {
    activePet,
    animationsEnabled,
    transientEvent,
    breakNudgeVisible,
    bedtimeWalkVisible,
    lowMoodComfortVisible,
    activeEvolution,
    timePoseAndProp,
    triggerPetted,
    triggerDoubleTapJump,
    snoozeBreakNudge,
    dismissBreakNudge,
    dismissBedtimePrompt,
    onStartBreak,
    onDimScreen,
    onOpenCalmCorner,
  } = petCtx;

  const activePose: PetPose = transientEvent
    ? transientEvent.pose
    : breakNudgeVisible
    ? 'sleep'
    : bedtimeWalkVisible
    ? 'walk'
    : lowMoodComfortVisible
    ? 'sit'
    : petCtx.settings.stayStill
    ? 'idle'
    : roamPose !== 'idle'
    ? roamPose
    : timePoseAndProp.pose;

  const activeProp: PetProp = transientEvent
    ? transientEvent.prop
    : breakNudgeVisible
    ? 'water'
    : bedtimeWalkVisible
    ? 'lamp_bed'
    : lowMoodComfortVisible
    ? 'heart'
    : timePoseAndProp.prop;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow button clicks inside speech bubble without initiating drag
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      dragRef.current.moved = true;
    }
    if (dragRef.current.moved) {
      const nextX = clamp(dragRef.current.origX + dx, 12, viewport.w - petSizePx - 12);
      const nextY = clamp(
        dragRef.current.origY + dy,
        72,
        viewport.h - petSizePx - bottomSafeMargin
      );
      setFacing(dx >= 0 ? 'right' : 'left');
      setPos({ x: nextX, y: nextY, customDragged: true });
    }
  };

  const handlePointerUp = () => {
    const info = dragRef.current;
    dragRef.current = null;
    setDragging(false);

    if (info?.moved) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(pos));
      } catch {
        // ignore storage failures
      }
      return;
    }

    // Tap vs Double-tap
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      if (tapTimeoutRef.current) window.clearTimeout(tapTimeoutRef.current);
      lastTapRef.current = 0;
      triggerDoubleTapJump();
    } else {
      lastTapRef.current = now;
      tapTimeoutRef.current = window.setTimeout(() => {
        triggerPetted();
      }, 250);
    }
  };

  const clampedLeft = clamp(pos.x + dodgeOffset.dx, 8, Math.max(12, viewport.w - petSizePx - 8));
  const clampedTop = clamp(
    pos.y + dodgeOffset.dy,
    68,
    Math.max(88, viewport.h - petSizePx - bottomSafeMargin)
  );
  const bubbleOnLeft = clampedLeft > viewport.w * 0.55;

  const moodForSvg = lowMoodComfortVisible
    ? 'comforting'
    : breakNudgeVisible || activePose === 'sleep'
    ? 'sleepy'
    : transientEvent
    ? 'happy'
    : 'cozy';

  return (
    <div
      className="fixed inset-0 z-[45] pointer-events-none select-none overflow-hidden"
      aria-live="polite"
    >
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={() => triggerDoubleTapJump()}
        title={`drag ${activePet.name} anywhere · tap to pet · double-tap to hop`}
        style={{
          transform: `translate3d(${clampedLeft}px, ${clampedTop}px, 0)`,
          transition: dragging || !animationsEnabled
            ? 'none'
            : 'transform 1.15s cubic-bezier(0.22, 1, 0.36, 1)',
          touchAction: 'none',
        }}
        className="pointer-events-auto absolute top-0 left-0 cursor-grab active:cursor-grabbing group"
      >
        {/* Celebration fireworks sparks (suppressed automatically in calm/gentle/reduced-motion) */}
        {transientEvent?.showFireworks && animationsEnabled && (
          <div className="absolute inset-0 pointer-events-none">
            {[
              { x: '-26px', y: '-34px', c: '#FEFFAF' },
              { x: '28px', y: '-38px', c: '#FFBDC5' },
              { x: '-32px', y: '-10px', c: '#CDBDFF' },
              { x: '34px', y: '-12px', c: '#CAD183' },
            ].map((sp, idx) => (
              <span
                key={idx}
                className="pet-firework-spark absolute left-1/2 top-4 w-2.5 h-2.5 rounded-full border border-[#3F292B]"
                style={
                  {
                    backgroundColor: sp.c,
                    '--fw-x': sp.x,
                    '--fw-y': sp.y,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Contextual care or transient speech bubble */}
        {transientEvent && (
          <div
            className={`absolute bottom-full mb-1.5 ${
              bubbleOnLeft ? 'right-0' : 'left-0'
            } w-max max-w-[215px] rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0] px-3 py-1.5 shadow-[3px_3px_0_#3F292B] text-[0.75rem] font-bold text-[#3F292B] pointer-events-none`}
          >
            {transientEvent.bubble}
          </div>
        )}

        {!transientEvent && breakNudgeVisible && (
          <div
            className={`absolute bottom-full mb-1.5 ${
              bubbleOnLeft ? 'right-0' : 'left-0'
            } w-[225px] rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] p-2.5 shadow-[4px_4px_0_#3F292B] space-y-2 pointer-events-auto`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[0.75rem] font-extrabold text-[#3F292B] leading-snug">
                {activePet.name}: rest with me for 5? you&apos;ve focused 50+ min ✨
              </p>
              <button
                type="button"
                onClick={dismissBreakNudge}
                aria-label="dismiss break suggestion"
                className="w-6 h-6 rounded-lg border border-[#3F292B] bg-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {onStartBreak && (
                <button
                  type="button"
                  onClick={() => {
                    onStartBreak(5);
                    dismissBreakNudge();
                  }}
                  className="neo-pill bg-[#004F49] text-[#FFFDD0] px-2.5 py-1 text-[0.7rem] cursor-pointer"
                >
                  5m break
                </button>
              )}
              <button
                type="button"
                onClick={snoozeBreakNudge}
                className="neo-pill bg-white text-[#3F292B] px-2.5 py-1 text-[0.7rem] cursor-pointer"
              >
                in 15m
              </button>
            </div>
          </div>
        )}

        {!transientEvent && !breakNudgeVisible && bedtimeWalkVisible && (
          <div
            className={`absolute bottom-full mb-1.5 ${
              bubbleOnLeft ? 'right-0' : 'left-0'
            } w-[225px] rounded-[18px] border-2 border-[#3F292B] bg-[#EDE7FF] p-2.5 shadow-[4px_4px_0_#3F292B] space-y-2 pointer-events-auto`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-[0.75rem] font-extrabold text-[#3F292B] leading-snug">
                {activePet.name} turned off the lamp — dim app for sleep? 🌙
              </p>
              <button
                type="button"
                onClick={dismissBedtimePrompt}
                aria-label="dismiss bedtime prompt"
                className="w-6 h-6 rounded-lg border border-[#3F292B] bg-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {onDimScreen && (
                <button
                  type="button"
                  onClick={() => {
                    onDimScreen();
                    dismissBedtimePrompt();
                  }}
                  className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-2.5 py-1 text-[0.7rem] cursor-pointer"
                >
                  dim screen
                </button>
              )}
              <button
                type="button"
                onClick={dismissBedtimePrompt}
                className="neo-pill bg-white text-[#3F292B] px-2.5 py-1 text-[0.7rem] cursor-pointer"
              >
                later
              </button>
            </div>
          </div>
        )}

        {!transientEvent &&
          !breakNudgeVisible &&
          !bedtimeWalkVisible &&
          lowMoodComfortVisible && (
            <div
              className={`absolute bottom-full mb-1.5 ${
                bubbleOnLeft ? 'right-0' : 'left-0'
              } w-[210px] rounded-[18px] border-2 border-[#3F292B] bg-[#FFE8EE] p-2.5 shadow-[4px_4px_0_#3F292B] space-y-1.5 pointer-events-auto`}
            >
              <p className="text-[0.75rem] font-extrabold text-[#3F292B] leading-snug">
                no rush today — {activePet.name} brought you a little heart 💛
              </p>
              {onOpenCalmCorner && (
                <button
                  type="button"
                  onClick={onOpenCalmCorner}
                  className="neo-pill bg-white text-[#3F292B] px-2.5 py-1 text-[0.7rem] cursor-pointer"
                >
                  open calm corner
                </button>
              )}
            </div>
          )}

        <PetSvg
          species={activePet.species}
          accessory={activePet.activeAccessory}
          mood={moodForSvg}
          pose={activePose}
          prop={activeProp}
          evolution={activeEvolution}
          facing={facing}
          animate={animationsEnabled}
          size={petSizePx}
        />

        {pos.customDragged && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              localStorage.removeItem(storageKey);
              setPos({
                x: Math.max(20, viewport.w - 130),
                y: Math.max(120, viewport.h - petSizePx - bottomSafeMargin),
                customDragged: false,
              });
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute -top-2 -right-2 w-6 h-6 rounded-full border-2 border-[#3F292B] bg-white text-[0.6875rem] font-bold flex items-center justify-center cursor-pointer"
            title="let pet roam freely again"
            aria-label="reset pet position to auto roam"
          >
            ↺
          </button>
        )}
      </div>
    </div>
  );
};
