import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ReadingRulerProps {
  enabled: boolean;
  onClose: () => void;
}

export const ReadingRuler: React.FC<ReadingRulerProps> = ({ enabled, onClose }) => {
  const [y, setY] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.42) : 320
  );
  const bandHeight = 84;

  useEffect(() => {
    if (!enabled) return;

    const handlePointerMove = (e: PointerEvent) => {
      setY(e.clientY);
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        setY(e.touches[0].clientY);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown' && e.altKey) {
        e.preventDefault();
        setY((prev) => Math.min(window.innerHeight - 60, prev + 28));
      } else if (e.key === 'ArrowUp' && e.altKey) {
        e.preventDefault();
        setY((prev) => Math.max(60, prev - 28));
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, onClose]);

  if (!enabled) return null;

  const topDimHeight = Math.max(0, y - bandHeight / 2);
  const bottomDimTop = Math.max(0, y + bandHeight / 2);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 pointer-events-none z-40 transition-[height] duration-75"
        style={{
          height: `${topDimHeight}px`,
          backgroundColor: 'rgba(20, 12, 13, 0.34)',
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-x-0 pointer-events-none z-40 border-y-2 border-[#670626]/60"
        style={{
          top: `${topDimHeight}px`,
          height: `${bandHeight}px`,
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-x-0 bottom-0 pointer-events-none z-40"
        style={{
          top: `${bottomDimTop}px`,
          backgroundColor: 'rgba(20, 12, 13, 0.34)',
        }}
      />

      <button
        type="button"
        onClick={onClose}
        className="fixed bottom-20 md:bottom-5 right-4 z-50 neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 min-h-[40px] shadow-[3px_3px_0_#3F292B] inline-flex items-center gap-1.5 font-extrabold cursor-pointer"
      >
        <span>reading ruler · off (esc)</span>
        <X className="w-3.5 h-3.5" />
      </button>
    </>
  );
};
