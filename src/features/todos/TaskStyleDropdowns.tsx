import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import {
  TASK_COLORS,
  TASK_FONT_GROUPS,
  TASK_FONTS,
  type TaskColor,
  type TaskFont,
} from '../../types';

function useIsMobileSheet(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}

interface FloatingPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  openUpward: boolean;
}

function measureFloatingPosition(
  triggerEl: HTMLElement,
  desiredMinWidth: number,
  alignRightPreferred = false
): FloatingPosition {
  const rect = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const edgePad = 8;
  const gap = 6;
  const spaceAbove = Math.max(0, rect.top);
  const spaceBelow = Math.max(0, vh - rect.bottom);
  const openUpward = spaceAbove > spaceBelow;
  const rawAvailable = openUpward ? spaceAbove : spaceBelow;
  const maxHeight = Math.max(120, Math.floor(rawAvailable - 16));

  const width = Math.min(Math.max(rect.width, desiredMinWidth), Math.max(200, vw - edgePad * 2));
  let left = alignRightPreferred ? rect.right - width : rect.left;
  if (left + width > vw - edgePad) {
    left = vw - edgePad - width;
  }
  if (left < edgePad) {
    left = edgePad;
  }

  if (openUpward) {
    return {
      bottom: Math.round(vh - rect.top + gap),
      left: Math.round(left),
      width: Math.round(width),
      maxHeight,
      openUpward: true,
    };
  }

  return {
    top: Math.round(rect.bottom + gap),
    left: Math.round(left),
    width: Math.round(width),
    maxHeight,
    openUpward: false,
  };
}

interface FontOptionButtonProps {
  font: (typeof TASK_FONTS)[number];
  optionId: string;
  selected: boolean;
  highlighted: boolean;
  menuRootRef: React.RefObject<HTMLDivElement | null>;
  registerOptionRef: (id: TaskFont, el: HTMLButtonElement | null) => void;
  onHighlight: (id: TaskFont) => void;
  onSelect: (id: TaskFont) => void;
}

const FontOptionButton: React.FC<FontOptionButtonProps> = ({
  font,
  optionId,
  selected,
  highlighted,
  menuRootRef,
  registerOptionRef,
  onHighlight,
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

  useEffect(() => {
    if (highlighted) {
      ensureFontsLoaded([font.id]);
    }
  }, [highlighted, font.id]);

  return (
    <button
      ref={(el) => {
        btnRef.current = el;
        registerOptionRef(font.id, el);
      }}
      id={optionId}
      type="button"
      role="option"
      aria-selected={selected}
      data-selected={selected ? 'true' : undefined}
      onMouseEnter={() => {
        ensureFontsLoaded([font.id]);
        onHighlight(font.id);
      }}
      onFocus={() => {
        ensureFontsLoaded([font.id]);
        onHighlight(font.id);
      }}
      onClick={() => onSelect(font.id)}
      className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
        selected
          ? 'border-[#3F292B] bg-[#CDBDFF] text-[#3F292B]'
          : highlighted
          ? 'border-[#3F292B] bg-[#FEFFAF] text-[#3F292B]'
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
      {selected && <Check className="w-4 h-4 shrink-0 text-[#3F292B]" aria-hidden="true" />}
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
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<TaskFont>(value);
  const [pos, setPos] = useState<FloatingPosition | null>(null);
  const isMobile = useIsMobileSheet();

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Map<TaskFont, HTMLButtonElement>>(new Map());
  const touchStartYRef = useRef<number | null>(null);

  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const getOptionDomId = (fontId: TaskFont) =>
    `${baseId}-opt-${fontId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const registerOptionRef = useCallback((fontId: TaskFont, el: HTMLButtonElement | null) => {
    if (el) {
      optionRefs.current.set(fontId, el);
    } else {
      optionRefs.current.delete(fontId);
    }
  }, []);

  useEffect(() => {
    ensureFontsLoaded([value]);
  }, [value]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TASK_FONT_GROUPS.map((group) => {
      const items = TASK_FONTS.filter((f) => {
        if (f.category !== group.id) return false;
        if (!q) return true;
        return (
          f.label.toLowerCase().includes(q) ||
          f.sample.toLowerCase().includes(q) ||
          group.label.toLowerCase().includes(q)
        );
      });
      return { group, items };
    }).filter((g) => g.items.length > 0);
  }, [query]);

  const visibleFonts = useMemo(
    () => filteredGroups.flatMap((g) => g.items),
    [filteredGroups]
  );

  // Keep activeId synced with filtered results
  useEffect(() => {
    if (!open) return;
    if (visibleFonts.length === 0) return;
    if (!visibleFonts.some((f) => f.id === activeId)) {
      setActiveId(visibleFonts[0].id);
    }
  }, [open, visibleFonts, activeId]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || isMobile) return;
    setPos(measureFloatingPosition(triggerRef.current, 310, false));
  }, [isMobile]);

  const openMenu = useCallback(
    (initialPick?: TaskFont) => {
      setQuery('');
      setActiveId(initialPick ?? value);
      if (!isMobile && triggerRef.current) {
        setPos(measureFloatingPosition(triggerRef.current, 310, false));
      }
      setOpen(true);
    },
    [isMobile, value]
  );

  // Scroll selected option into view & manage initial focus on open
  useEffect(() => {
    if (!open) return;
    const targetId = value;
    const raf = requestAnimationFrame(() => {
      const selectedEl = optionRefs.current.get(targetId);
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'center' });
      }
      if (!isMobile) {
        searchInputRef.current?.focus({ preventScroll: true });
      } else {
        portalRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [open, isMobile, value]);

  // Reposition on scroll and resize
  useEffect(() => {
    if (!open || isMobile) return;
    updatePosition();
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updatePosition();
      });
    };
    const handleScroll = (e: Event) => {
      if (portalRef.current && portalRef.current.contains(e.target as Node)) {
        return;
      }
      scheduleUpdate();
    };
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open, isMobile, updatePosition]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target) || portalRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, closeMenu]);

  const selectFont = useCallback(
    (picked: TaskFont) => {
      ensureFontsLoaded([picked]);
      onChange(picked);
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  const moveActive = useCallback(
    (delta: number) => {
      if (visibleFonts.length === 0) return;
      const idx = visibleFonts.findIndex((f) => f.id === activeId);
      const nextIdx =
        idx < 0
          ? 0
          : (idx + delta + visibleFonts.length) % visibleFonts.length;
      const next = visibleFonts[nextIdx];
      if (!next) return;
      setActiveId(next.id);
      ensureFontsLoaded([next.id]);
      requestAnimationFrame(() => {
        optionRefs.current.get(next.id)?.scrollIntoView({ block: 'nearest' });
      });
    },
    [visibleFonts, activeId]
  );

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) openMenu(value);
      else moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openMenu(value);
      else moveActive(-1);
    } else if ((e.key === 'Enter' || e.key === ' ') && !open) {
      e.preventDefault();
      openMenu(value);
    }
  };

  const handlePortalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Home') {
      if (document.activeElement !== searchInputRef.current && visibleFonts.length > 0) {
        e.preventDefault();
        const first = visibleFonts[0];
        setActiveId(first.id);
        optionRefs.current.get(first.id)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'End') {
      if (document.activeElement !== searchInputRef.current && visibleFonts.length > 0) {
        e.preventDefault();
        const last = visibleFonts[visibleFonts.length - 1];
        setActiveId(last.id);
        optionRefs.current.get(last.id)?.scrollIntoView({ block: 'nearest' });
      }
    } else if (e.key === 'Enter') {
      const activeEl = document.activeElement as HTMLElement | null;
      const isAuxiliaryBtn =
        activeEl?.tagName === 'BUTTON' && activeEl.getAttribute('role') !== 'option';
      if (!isAuxiliaryBtn && visibleFonts.length > 0) {
        e.preventDefault();
        const targetFont =
          visibleFonts.find((f) => f.id === activeId) ?? visibleFonts[0];
        if (targetFont) {
          selectFont(targetFont.id);
        }
      }
    }
  };

  const currentFont =
    TASK_FONTS.find((f) => f.id === value) ?? TASK_FONTS[0];

  const renderSearchHeader = () => (
    <div className="relative px-2 pt-2 pb-1.5 border-b-2 border-[#3F292B]/15 shrink-0 bg-white">
      <Search className="w-3.5 h-3.5 text-[#3F292B]/65 absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        ref={searchInputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="search 30 fonts..."
        aria-label="search font styles"
        aria-controls={listboxId}
        aria-activedescendant={
          visibleFonts.some((f) => f.id === activeId) ? getOptionDomId(activeId) : undefined
        }
        className="neo-input w-full min-h-[38px] pl-8 pr-8 bg-[#FFFDD0]/55 text-[0.8125rem] font-semibold text-[#3F292B] placeholder:text-[#3F292B]/60"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            searchInputRef.current?.focus();
          }}
          aria-label="clear font search"
          className="absolute right-4 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#3F292B]/70 hover:text-[#670626] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );

  const renderFontOptions = () => (
    <div
      ref={listRef}
      id={listboxId}
      role="listbox"
      aria-label={label}
      style={{ overscrollBehavior: 'contain' }}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2"
    >
      {filteredGroups.length === 0 ? (
        <div className="py-6 text-center space-y-2">
          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
            no fonts match &ldquo;{query.trim()}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              searchInputRef.current?.focus();
            }}
            className="neo-pill bg-[#FEFFAF] px-3 py-1 text-[0.75rem] font-bold text-[#3F292B] cursor-pointer"
          >
            show all fonts
          </button>
        </div>
      ) : (
        filteredGroups.map(({ group, items }) => (
          <div key={group.id} className="space-y-1">
            <p className="px-2 pt-1 font-mono-label text-[0.75rem] font-bold uppercase tracking-wide text-[#3F292B]/65">
              {group.label}
            </p>
            {items.map((f) => (
              <FontOptionButton
                key={f.id}
                font={f}
                optionId={getOptionDomId(f.id)}
                selected={f.id === value}
                highlighted={f.id === activeId}
                menuRootRef={listRef}
                registerOptionRef={registerOptionRef}
                onHighlight={setActiveId}
                onSelect={selectFont}
              />
            ))}
          </div>
        ))
      )}
    </div>
  );

  const portalContent =
    open && typeof document !== 'undefined'
      ? createPortal(
          isMobile ? (
            <div
              className="fixed inset-0 z-[70] bg-[#3F292B]/55 flex items-end justify-center"
              onClick={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget) {
                  closeMenu(true);
                }
              }}
            >
              <div
                ref={portalRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handlePortalKeyDown}
                className="w-full max-h-[80vh] flex flex-col rounded-t-[24px] border-t-2 border-x-2 border-[#3F292B] bg-white shadow-[0_-4px_0_#3F292B] overflow-hidden outline-none"
              >
                <div
                  className="shrink-0 bg-[#FFFDD0] border-b-2 border-[#3F292B] px-4 pt-2.5 pb-2.5"
                  onTouchStart={(e) => {
                    touchStartYRef.current = e.touches[0]?.clientY ?? null;
                  }}
                  onTouchEnd={(e) => {
                    const startY = touchStartYRef.current;
                    const endY = e.changedTouches[0]?.clientY ?? null;
                    touchStartYRef.current = null;
                    if (startY !== null && endY !== null && endY - startY > 60) {
                      closeMenu(true);
                    }
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="w-10 h-1.5 rounded-full bg-[#3F292B]/25 mx-auto mb-2"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[1rem] font-bold text-[#3F292B]">
                      {label}
                    </span>
                    <button
                      type="button"
                      onClick={() => closeMenu(true)}
                      aria-label={`close ${label} list`}
                      className="min-h-[36px] min-w-[36px] rounded-[10px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {renderSearchHeader()}
                {renderFontOptions()}
              </div>
            </div>
          ) : pos ? (
            <div
              ref={portalRef}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={handlePortalKeyDown}
              style={{
                position: 'fixed',
                left: `${pos.left}px`,
                width: `${pos.width}px`,
                maxHeight: `${pos.maxHeight}px`,
                ...(pos.openUpward ? { bottom: `${pos.bottom}px` } : { top: `${pos.top}px` }),
              }}
              className="z-[70] flex flex-col rounded-[18px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] overflow-hidden"
            >
              {renderSearchHeader()}
              {renderFontOptions()}
            </div>
          ) : null,
          document.body
        )
      : null;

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
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={compact ? `${label}: ${currentFont.label}` : undefined}
        onClick={() => (open ? closeMenu(false) : openMenu(value))}
        onKeyDown={handleTriggerKeyDown}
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

      {portalContent}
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
  const [activeId, setActiveId] = useState<TaskColor>(value);
  const [pos, setPos] = useState<FloatingPosition | null>(null);
  const isMobile = useIsMobileSheet();

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const touchStartYRef = useRef<number | null>(null);

  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        triggerRef.current?.focus();
      });
    }
  }, []);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || isMobile) return;
    setPos(measureFloatingPosition(triggerRef.current, 300, true));
  }, [isMobile]);

  const openMenu = useCallback(() => {
    setActiveId(value);
    if (!isMobile && triggerRef.current) {
      setPos(measureFloatingPosition(triggerRef.current, 300, true));
    }
    setOpen(true);
  }, [isMobile, value]);

  // Scroll selected colour into view & focus it / sheet on open
  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      const key = value.toLowerCase();
      const selectedEl = optionRefs.current.get(key) ?? optionRefs.current.get(TASK_COLORS[0].id.toLowerCase());
      if (selectedEl) {
        selectedEl.scrollIntoView({ block: 'center' });
        if (!isMobile) {
          selectedEl.focus({ preventScroll: true });
        } else {
          portalRef.current?.focus({ preventScroll: true });
        }
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [open, isMobile, value]);

  // Reposition on scroll and resize
  useEffect(() => {
    if (!open || isMobile) return;
    updatePosition();
    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        updatePosition();
      });
    };
    const handleScroll = (e: Event) => {
      if (portalRef.current && portalRef.current.contains(e.target as Node)) {
        return;
      }
      scheduleUpdate();
    };
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open, isMobile, updatePosition]);

  // Outside click and Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target) || portalRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, closeMenu]);

  const selectColor = useCallback(
    (picked: TaskColor) => {
      onChange(picked);
      closeMenu(true);
    },
    [onChange, closeMenu]
  );

  const moveActive = useCallback(
    (delta: number) => {
      const idx = TASK_COLORS.findIndex(
        (c) => c.id.toLowerCase() === activeId.toLowerCase()
      );
      const nextIdx =
        idx < 0
          ? 0
          : (idx + delta + TASK_COLORS.length) % TASK_COLORS.length;
      const next = TASK_COLORS[nextIdx];
      if (!next) return;
      setActiveId(next.id);
      requestAnimationFrame(() => {
        const el = optionRefs.current.get(next.id.toLowerCase());
        el?.scrollIntoView({ block: 'nearest' });
        if (!isMobile) {
          el?.focus({ preventScroll: true });
        }
      });
    },
    [activeId, isMobile]
  );

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      if (!open) {
        e.preventDefault();
        openMenu();
      }
    }
  };

  const handleListKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      const first = TASK_COLORS[0];
      setActiveId(first.id);
      const el = optionRefs.current.get(first.id.toLowerCase());
      el?.scrollIntoView({ block: 'nearest' });
      if (!isMobile) el?.focus({ preventScroll: true });
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = TASK_COLORS[TASK_COLORS.length - 1];
      setActiveId(last.id);
      const el = optionRefs.current.get(last.id.toLowerCase());
      el?.scrollIntoView({ block: 'nearest' });
      if (!isMobile) el?.focus({ preventScroll: true });
    } else if (e.key === 'Enter') {
      const activeEl = document.activeElement as HTMLElement | null;
      const isAuxiliaryBtn =
        activeEl?.tagName === 'BUTTON' && activeEl.getAttribute('role') !== 'option';
      if (!isAuxiliaryBtn) {
        e.preventDefault();
        const picked =
          TASK_COLORS.find((c) => c.id.toLowerCase() === activeId.toLowerCase()) ??
          TASK_COLORS[0];
        selectColor(picked.id);
      }
    }
  };

  const currentColor =
    TASK_COLORS.find((c) => c.id.toLowerCase() === value.toLowerCase()) ?? {
      id: value,
      name: value,
    };

  const renderColorOptions = () => (
    <div
      ref={listRef}
      id={listboxId}
      role="listbox"
      aria-label={label}
      style={{ overscrollBehavior: 'contain' }}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1"
    >
      {TASK_COLORS.map((c) => {
        const active = c.id.toLowerCase() === value.toLowerCase();
        const highlighted = c.id.toLowerCase() === activeId.toLowerCase();
        return (
          <button
            key={c.id}
            ref={(el) => {
              const key = c.id.toLowerCase();
              if (el) optionRefs.current.set(key, el);
              else optionRefs.current.delete(key);
            }}
            type="button"
            role="option"
            aria-selected={active}
            data-selected={active ? 'true' : undefined}
            onMouseEnter={() => setActiveId(c.id)}
            onClick={() => selectColor(c.id)}
            className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              active
                ? 'border-[#3F292B] bg-[#FEFFAF] text-[#3F292B]'
                : highlighted
                ? 'border-[#3F292B] bg-[#FFFDD0] text-[#3F292B]'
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
            {active && <Check className="w-4 h-4 shrink-0 text-[#3F292B]" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );

  const portalContent =
    open && typeof document !== 'undefined'
      ? createPortal(
          isMobile ? (
            <div
              className="fixed inset-0 z-[70] bg-[#3F292B]/55 flex items-end justify-center"
              onClick={(e) => {
                e.stopPropagation();
                if (e.target === e.currentTarget) {
                  closeMenu(true);
                }
              }}
            >
              <div
                ref={portalRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label={label}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={handleListKeyDown}
                className="w-full max-h-[80vh] flex flex-col rounded-t-[24px] border-t-2 border-x-2 border-[#3F292B] bg-white shadow-[0_-4px_0_#3F292B] overflow-hidden outline-none"
              >
                <div
                  className="shrink-0 bg-[#FFFDD0] border-b-2 border-[#3F292B] px-4 pt-2.5 pb-2.5"
                  onTouchStart={(e) => {
                    touchStartYRef.current = e.touches[0]?.clientY ?? null;
                  }}
                  onTouchEnd={(e) => {
                    const startY = touchStartYRef.current;
                    const endY = e.changedTouches[0]?.clientY ?? null;
                    touchStartYRef.current = null;
                    if (startY !== null && endY !== null && endY - startY > 60) {
                      closeMenu(true);
                    }
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="w-10 h-1.5 rounded-full bg-[#3F292B]/25 mx-auto mb-2"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[1rem] font-bold text-[#3F292B]">
                      {label}
                    </span>
                    <button
                      type="button"
                      onClick={() => closeMenu(true)}
                      aria-label={`close ${label} list`}
                      className="min-h-[36px] min-w-[36px] rounded-[10px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {renderColorOptions()}
              </div>
            </div>
          ) : pos ? (
            <div
              ref={portalRef}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={handleListKeyDown}
              style={{
                position: 'fixed',
                left: `${pos.left}px`,
                width: `${pos.width}px`,
                maxHeight: `${pos.maxHeight}px`,
                ...(pos.openUpward ? { bottom: `${pos.bottom}px` } : { top: `${pos.top}px` }),
              }}
              className="z-[70] flex flex-col rounded-[18px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] overflow-hidden"
            >
              {renderColorOptions()}
            </div>
          ) : null,
          document.body
        )
      : null;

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
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={compact ? `${label}: ${currentColor.name}` : undefined}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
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

      {portalContent}
    </div>
  );
};
