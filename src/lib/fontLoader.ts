import type { TaskFont } from '../types';

const OPTIONAL_FONT_FAMILIES: Partial<Record<TaskFont, string>> = {
  'Bricolage Grotesque': 'Bricolage+Grotesque:opsz,wght@12..96,500..800',
  Poppins: 'Poppins:wght@500;600;700',
  Inter: 'Inter:wght@500;600;700',
  Lexend: 'Lexend:wght@500;600;700',
  Comfortaa: 'Comfortaa:wght@500;700',
  Quicksand: 'Quicksand:wght@500;700',
  Nunito: 'Nunito:wght@600;700;800',
  Rubik: 'Rubik:wght@500;700',
  Syne: 'Syne:wght@600;700;800',
  Righteous: 'Righteous',
  'Bebas Neue': 'Bebas+Neue',
  'Abril Fatface': 'Abril+Fatface',
  'Archivo Black': 'Archivo+Black',
  'Playfair Display': 'Playfair+Display:wght@600;700',
  'DM Serif Display': 'DM+Serif+Display',
  Fraunces: 'Fraunces:opsz,wght@9..144,600;9..144,700',
  Lora: 'Lora:wght@600;700',
  Merriweather: 'Merriweather:wght@700',
  'Patrick Hand': 'Patrick+Hand',
  Pacifico: 'Pacifico',
  'Dancing Script': 'Dancing+Script:wght@600;700',
  'Shadows Into Light': 'Shadows+Into+Light',
  'Permanent Marker': 'Permanent+Marker',
  'Indie Flower': 'Indie+Flower',
  Kalam: 'Kalam:wght@400;700',
  Satisfy: 'Satisfy',
  'Space Mono': 'Space+Mono:wght@400;700',
  'JetBrains Mono': 'JetBrains+Mono:wght@500;700',
  'Press Start 2P': 'Press+Start+2P',
};

const loadedFonts = new Set<TaskFont>(['Caveat']);
const pendingQueue = new Set<string>();
let flushScheduled = false;
const loadWaiters: Array<() => void> = [];

function flushPendingFonts(): void {
  flushScheduled = false;
  if (typeof document === 'undefined' || pendingQueue.size === 0) {
    while (loadWaiters.length) loadWaiters.shift()?.();
    return;
  }

  const specs = Array.from(pendingQueue);
  pendingQueue.clear();

  // Split into safe URL batches (~10 families max per link tag)
  const linkPromises: Promise<void>[] = [];
  for (let i = 0; i < specs.length; i += 10) {
    const chunk = specs.slice(i, i + 10);
    const href = `https://fonts.googleapis.com/css2?${chunk
      .map((f) => `family=${f}`)
      .join('&')}&display=swap`;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    linkPromises.push(
      new Promise<void>((resolve) => {
        link.addEventListener('load', () => resolve(), { once: true });
        link.addEventListener('error', () => resolve(), { once: true });
        setTimeout(resolve, 2500);
      })
    );
    document.head.appendChild(link);
  }

  void Promise.all(linkPromises).then(() => {
    while (loadWaiters.length) loadWaiters.shift()?.();
  });
}

/**
 * Lazily queues one or more Google Fonts for loading, coalescing simultaneous
 * requests into clean batched `<link>` tags without loading unused fonts upfront.
 */
export function ensureFontsLoaded(fonts: (TaskFont | undefined | null)[]): void {
  if (typeof document === 'undefined') return;
  let added = false;

  for (const font of fonts) {
    if (!font || loadedFonts.has(font)) continue;
    const spec = OPTIONAL_FONT_FAMILIES[font];
    loadedFonts.add(font);
    if (spec) {
      pendingQueue.add(spec);
      added = true;
    }
  }

  if (added && !flushScheduled) {
    flushScheduled = true;
    queueMicrotask(flushPendingFonts);
  }
}

/**
 * Loads the specified fonts and waits briefly for browser font faces to settle
 * before Canvas text rendering.
 */
export async function waitForFontsReady(fonts: (TaskFont | undefined | null)[]): Promise<void> {
  if (typeof document === 'undefined') return;
  const target = fonts.filter((f): f is TaskFont => Boolean(f));
  ensureFontsLoaded(target);

  if (flushScheduled || pendingQueue.size > 0) {
    await new Promise<void>((resolve) => {
      loadWaiters.push(resolve);
      setTimeout(resolve, 1800);
    });
  }

  if (document.fonts) {
    await Promise.all(
      target.map((f) => document.fonts.load(`700 28px "${f}"`).catch(() => undefined))
    );
    await document.fonts.ready.catch(() => undefined);
  }
}

/**
 * Kept for backwards compatibility; callers should prefer `ensureFontsLoaded`
 * for individual fonts as options are previewed or used.
 */
export function ensureAllOptionalTaskFonts(): void {
  ensureFontsLoaded(Object.keys(OPTIONAL_FONT_FAMILIES) as TaskFont[]);
}
