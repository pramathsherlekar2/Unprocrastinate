import type { TaskFont } from '../types';

const OPTIONAL_FONT_FAMILIES: Partial<Record<TaskFont, string>> = {
  'Bricolage Grotesque': 'Bricolage+Grotesque:opsz,wght@12..96,500..800',
  'Space Mono': 'Space+Mono:wght@400;700',
  'Playfair Display': 'Playfair+Display:wght@600;700',
  Syne: 'Syne:wght@600;700;800',
  'Patrick Hand': 'Patrick+Hand',
};

const loadedFonts = new Set<TaskFont>(['Caveat']);

export function ensureFontsLoaded(fonts: (TaskFont | undefined | null)[]): void {
  if (typeof document === 'undefined') return;
  const toLoad: string[] = [];

  for (const font of fonts) {
    if (!font || loadedFonts.has(font)) continue;
    const spec = OPTIONAL_FONT_FAMILIES[font];
    loadedFonts.add(font);
    if (spec) toLoad.push(spec);
  }

  if (toLoad.length === 0) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?${toLoad
    .map((f) => `family=${f}`)
    .join('&')}&display=swap`;
  document.head.appendChild(link);
}

export function ensureAllOptionalTaskFonts(): void {
  ensureFontsLoaded([
    'Bricolage Grotesque',
    'Space Mono',
    'Playfair Display',
    'Syne',
    'Patrick Hand',
  ]);
}
