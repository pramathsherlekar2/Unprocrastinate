import type {
  AccessibilityFont,
  AccessibilityLetterSpacing,
  AccessibilityLineSpacing,
  AccessibilitySettings,
  AccessibilityTint,
} from '../types';

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  manualEnabled: false,
  font: 'default',
  textScale: 100,
  letterSpacing: 'normal',
  lineSpacing: 'normal',
  tint: 'default',
  readingRuler: false,
  extraTimePercent: 0,
  ttsRate: 1,
  audioFlashcardsAutoPlay: false,
  updatedAt: null,
};

const LEXEND_LINK_ID = 'unp-a11y-font-lexend';
const OPENDYSLEXIC_LINK_ID = 'unp-a11y-font-opendyslexic';

/**
 * Dynamically injects Lexend or OpenDyslexic stylesheet ONLY when explicitly selected.
 * Zero extra network requests for users who keep the default font.
 */
export function ensureAccessibilityFontLoaded(font: AccessibilityFont): void {
  if (typeof document === 'undefined') return;

  if (font === 'lexend' && !document.getElementById(LEXEND_LINK_ID)) {
    const link = document.createElement('link');
    link.id = LEXEND_LINK_ID;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700;800&display=swap';
    document.head.appendChild(link);
  }

  if (font === 'opendyslexic' && !document.getElementById(OPENDYSLEXIC_LINK_ID)) {
    const link = document.createElement('link');
    link.id = OPENDYSLEXIC_LINK_ID;
    link.rel = 'stylesheet';
    link.href = 'https://cdn.jsdelivr.net/npm/open-dyslexic@1.0.3/open-dyslexic-regular.min.css';
    document.head.appendChild(link);
  }
}

export const TINT_PRESETS: Array<{
  id: AccessibilityTint;
  label: string;
  bgHex: string;
  cardHex: string;
  description: string;
}> = [
  {
    id: 'default',
    label: 'app default',
    bgHex: '#FFFDD0',
    cardHex: '#FFFFFF',
    description: 'follows your selected reward theme',
  },
  {
    id: 'cream',
    label: 'soft cream',
    bgHex: '#FDF9E2',
    cardHex: '#FFFEF7',
    description: 'warm low-glare paper',
  },
  {
    id: 'peach',
    label: 'warm peach',
    bgHex: '#FCE8DF',
    cardHex: '#FFF6F2',
    description: 'gentle rose-tinted warmth',
  },
  {
    id: 'blue',
    label: 'calm blue',
    bgHex: '#E4F0FA',
    cardHex: '#F3F8FD',
    description: 'cool glare-reducing tint',
  },
  {
    id: 'green',
    label: 'sage green',
    bgHex: '#E4F3E8',
    cardHex: '#F2FAF4',
    description: 'soft botanical backdrop',
  },
];

const LETTER_SPACING_MAP: Record<AccessibilityLetterSpacing, string> = {
  normal: '0em',
  relaxed: '0.03em',
  wide: '0.06em',
};

const LINE_SPACING_MAP: Record<AccessibilityLineSpacing, string> = {
  normal: '1.5',
  relaxed: '1.7',
  loose: '1.9',
};

export function applyAccessibilityToDom(
  settings: AccessibilitySettings,
  windDownActive: boolean
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  ensureAccessibilityFontLoaded(settings.font);

  root.setAttribute('data-a11y-font', settings.font);
  root.setAttribute('data-a11y-tint', settings.tint);
  root.setAttribute('data-winddown', windDownActive ? 'true' : 'false');

  const safeScale = Math.max(100, Math.min(150, Math.round(settings.textScale || 100)));
  root.style.setProperty('--a11y-scale', String(safeScale / 100));
  root.style.setProperty('--a11y-tracking', LETTER_SPACING_MAP[settings.letterSpacing] ?? '0em');
  root.style.setProperty('--a11y-leading', LINE_SPACING_MAP[settings.lineSpacing] ?? '1.5');
}
