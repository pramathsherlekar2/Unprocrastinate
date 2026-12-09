import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import {
  TASK_COLORS,
  TASK_FONT_GROUPS,
  TASK_FONTS,
  type TaskColor,
  type TaskFont,
} from '../../types';

interface FontOptionButtonProps {
  font: (typeof TASK_FONTS)[number];
  selected: boolean;
  menuRootRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (id: TaskFont) => void;
}

const FontOptionButton: React.FC<FontOptionButtonProps> = ({
  font,
  selected,
  menuRootRef,
  onSelect,
}) => {
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const el = btnRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      ensureFontsLoaded([font.id]);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            ensureFontsLoaded([font.id]);
            observer.disconnect();
            break;
          }
        }
      },
      { root: menuRootRef.current, rootMargin: '60px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [font.id, menuRootRef]);

  return (
    <button
      ref={btnRef}
      type="button"
      role="option"
      aria-selected={selected}
      onMouseEnter={() => ensureFontsLoaded([font.id])}
      onFocus={() => ensureFontsLoaded([font.id])}
      onClick={() => onSelect(font.id)}
      className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
        selected
          ? 'border-[#3F292B] bg-[#CDBDFF] text-[#3F292B]'
          : 'border-transparent hover:border-[#3F292B] hover:bg-[#FEFFAF] text-[#3F292B]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <span
          style={{ fontFamily: font.cssFamily }}
          className="block text-[0.9375rem] font-bold leading-snug truncate"
        >
          {font.label}
        </span>
        <span
          style={{ fontFamily: font.cssFamily }}
          className="block text-[0.75rem] text-[#3F292B]/75 truncate"
        >
          {font.sample}
        </span>
      </div>
      {selected && <Check className="w-4 h-4 shrink-0 text-[#3F292B]" />}
    </button>
  );
};

interface FontStyleDropdownProps {
  value: TaskFont;
  onChange: (font: TaskFont) => void;
  id?: string;
  compact?: boolean;
  label?: string;
}

export const FontStyleDropdown: React.FC<FontStyleDropdownProps> = ({
  value,
  onChange,
  id,
  compact = false,
  label = 'font style',
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    ensureFontsLoaded([value]);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentFont =
    TASK_FONTS.find((f) => f.id === value) ?? TASK_FONTS[0];

  return (
    <div ref={wrapRef} className="relative min-w-0">
      {!compact && (
        <label
          htmlFor={id}
          className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={compact ? `${label}: ${currentFont.label}` : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`neo-input w-full ${
          compact ? 'min-h-[38px] px-2.5 text-[0.8125rem]' : 'min-h-[44px] px-3.5 text-[0.875rem]'
        } bg-white text-[#3F292B] flex items-center justify-between gap-2 cursor-pointer hover:bg-[#FEFFAF]/60`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {compact && (
            <span className="font-mono-label text-[0.75rem] text-[#3F292B]/70 shrink-0">
              font:
            </span>
          )}
          <span
            style={{ fontFamily: currentFont.cssFamily }}
            className="font-bold truncate"
          >
            {currentFont.label}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#3F292B] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          ref={listRef}
          role="listbox"
          aria-label={label}
          className="absolute left-0 z-50 mt-1.5 w-[min(90vw,310px)] max-h-64 overflow-y-auto rounded-[18px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] p-2 space-y-2"
        >
          {TASK_FONT_GROUPS.map((group) => {
            const items = TASK_FONTS.filter((f) => f.category === group.id);
            return (
              <div key={group.id} className="space-y-1">
                <p className="px-2 pt-1 font-mono-label text-[0.75rem] font-bold uppercase tracking-wide text-[#3F292B]/65">
                  {group.label}
                </p>
                {items.map((f) => (
                  <FontOptionButton
                    key={f.id}
                    font={f}
                    selected={f.id === value}
                    menuRootRef={listRef}
                    onSelect={(picked) => {
                      ensureFontsLoaded([picked]);
                      onChange(picked);
                      setOpen(false);
                    }}
                  />
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface TaskColorDropdownProps {
  value: TaskColor;
  onChange: (color: TaskColor) => void;
  id?: string;
  compact?: boolean;
  label?: string;
}

export const TaskColorDropdown: React.FC<TaskColorDropdownProps> = ({
  value,
  onChange,
  id,
  compact = false,
  label = 'colour',
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const currentColor =
    TASK_COLORS.find((c) => c.id.toLowerCase() === value.toLowerCase()) ?? {
      id: value,
      name: value,
    };

  return (
    <div ref={wrapRef} className="relative min-w-0">
      {!compact && (
        <label
          htmlFor={id}
          className="block font-mono-label text-[0.875rem] font-medium text-[#3F292B] mb-1.5"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={compact ? `${label}: ${currentColor.name}` : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`neo-input w-full ${
          compact ? 'min-h-[38px] px-2.5 text-[0.8125rem]' : 'min-h-[44px] px-3.5 text-[0.875rem]'
        } bg-white text-[#3F292B] flex items-center justify-between gap-2 cursor-pointer hover:bg-[#FEFFAF]/60`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span
            className="w-4 h-4 rounded-full border-2 border-[#3F292B] shrink-0"
            style={{ backgroundColor: currentColor.id }}
          />
          <span className="font-bold truncate">{currentColor.name}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#3F292B] transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 sm:left-auto sm:right-0 z-50 mt-1.5 w-[min(90vw,300px)] max-h-64 overflow-y-auto rounded-[18px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] p-2 space-y-1"
        >
          {TASK_COLORS.map((c) => {
            const active = c.id.toLowerCase() === value.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(c.id);
                  setOpen(false);
                }}
                className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#3F292B] bg-[#FEFFAF] text-[#3F292B]'
                    : 'border-transparent hover:border-[#3F292B] hover:bg-[#FFFDD0] text-[#3F292B]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-5 h-5 rounded-full border-2 border-[#3F292B] shrink-0"
                    style={{ backgroundColor: c.id }}
                  />
                  <span className="font-bold text-[0.875rem] truncate">{c.name}</span>
                </span>
                {active && <Check className="w-4 h-4 shrink-0 text-[#3F292B]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
