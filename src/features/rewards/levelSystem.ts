import type { PetAccessoryId, UnlockedRewardsSummary } from '../../types';

export interface LevelTierInfo {
  tierName: string;
  starCount: number;
  displayLabel: string;
  bgHex: string;
  textHex: string;
  barHex: string;
  borderHex: string;
}

export interface RewardThemeDef {
  id: string;
  name: string;
  bgHex: string;
  accentHex: string;
  isDark?: boolean;
  isPremium?: boolean;
  requiredLevel: number;
}

export interface LoreFrameDef {
  id: string;
  name: string;
  borderHex: string;
  accentHex: string;
  badgeEmoji: string;
  pattern: 'grid' | 'petals' | 'waves' | 'sunburst' | 'botanical' | 'stars';
  requiredLevel: number;
}

export interface LevelRewardsBundle {
  level: number;
  sticker: string;
  theme: RewardThemeDef | null;
  title: string | null;
  badge: string | null;
  loreFrame: LoreFrameDef | null;
  petAccessory: { id: PetAccessoryId; label: string; emoji: string } | null;
}

/* ---------------- Infinite XP Curve ---------------- */

/**
 * XP needed to advance from `level` to `level + 1`.
 * Level 0 -> 1 requires 100 XP; level n -> n+1 requires round(100 * n^1.35).
 */
export function xpRequiredForNextLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return Math.round(100 * Math.pow(n, 1.35));
}

/** Total cumulative XP threshold required to reach `level`. */
export function totalXpForLevel(level: number): number {
  const target = Math.max(0, Math.floor(level));
  let total = 0;
  for (let i = 0; i < target; i++) {
    total += xpRequiredForNextLevel(i);
  }
  return total;
}

/**
 * Computes effective level from XP using the infinite curve.
 * Never lowers an existing user's stored level.
 */
export function computeLevelFromXp(xp: number, storedLevel = 0): number {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  const safeStored = Math.max(0, Math.floor(Number.isFinite(storedLevel) ? storedLevel : 0));
  let lvl = 0;
  let cumulative = 0;
  while (lvl < 1000) {
    const step = xpRequiredForNextLevel(lvl);
    if (cumulative + step > safeXp) break;
    cumulative += step;
    lvl++;
  }
  return Math.max(safeStored, lvl);
}

export interface LevelProgressInfo {
  level: number;
  xp: number;
  xpIntoLevel: number;
  xpNeededForStep: number;
  xpRemaining: number;
  progressPct: number;
  currentLevelFloorXp: number;
  nextLevelThresholdXp: number;
}

export function getLevelProgress(xp: number, storedLevel = 0): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = computeLevelFromXp(safeXp, storedLevel);
  const currentLevelFloorXp = totalXpForLevel(level);
  const xpNeededForStep = xpRequiredForNextLevel(level);
  const nextLevelThresholdXp = currentLevelFloorXp + xpNeededForStep;
  const xpIntoLevel = Math.max(0, safeXp - currentLevelFloorXp);
  const xpRemaining = Math.max(0, nextLevelThresholdXp - safeXp);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((xpIntoLevel / Math.max(1, xpNeededForStep)) * 100))
  );

  return {
    level,
    xp: safeXp,
    xpIntoLevel,
    xpNeededForStep,
    xpRemaining,
    progressPct,
    currentLevelFloorXp,
    nextLevelThresholdXp,
  };
}

/* ---------------- Colour Math & WCAG Contrast ---------------- */

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const channels = [0, 2, 4].map((idx) => {
    const val = parseInt(clean.slice(idx, idx + 2), 16) / 255;
    return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function pickReadableInk(bgHex: string): '#3F292B' | '#FFFDD0' {
  const bgL = relativeLuminance(bgHex);
  const mochaL = relativeLuminance('#3F292B');
  const creamL = relativeLuminance('#FFFDD0');
  const contrastMocha = (Math.max(bgL, mochaL) + 0.05) / (Math.min(bgL, mochaL) + 0.05);
  const contrastCream = (Math.max(bgL, creamL) + 0.05) / (Math.min(bgL, creamL) + 0.05);
  return contrastMocha >= contrastCream ? '#3F292B' : '#FFFDD0';
}

/* ---------------- Per-Level Tier Colours ---------------- */

const TIERS: Array<{
  name: string;
  baseHue: number;
  sat: number;
  light: number;
  barHex: string;
}> = [
  { name: 'Seedling', baseHue: 70, sat: 46, light: 74, barHex: '#355E3B' }, // Citron / Sage
  { name: 'Sprout', baseHue: 170, sat: 42, light: 76, barHex: '#004F49' }, // Mint / Pine Teal
  { name: 'Bloom', baseHue: 342, sat: 72, light: 84, barHex: '#670626' }, // Pink / Claret
  { name: 'Comet', baseHue: 208, sat: 52, light: 76, barHex: '#1B3B6F' }, // Powder / Vista Blue
  { name: 'Nova', baseHue: 340, sat: 82, light: 26, barHex: '#FEFFAF' }, // Claret / Mindaro
  { name: 'Galaxy', baseHue: 256, sat: 74, light: 84, barHex: '#66023C' }, // Lavender / Tyrian
  { name: 'Legend', baseHue: 46, sat: 84, light: 76, barHex: '#670626' }, // Gold / Mindaro
];

function contrastRatioHex(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function getLevelVisual(level: number): LevelTierInfo {
  const safe = Math.max(0, Math.floor(level));
  const tierBlock = Math.floor(safe / 10);
  const tierIdx = tierBlock % TIERS.length;
  const starCount = Math.floor(tierBlock / TIERS.length);
  const stepInTier = safe % 10;
  const tier = TIERS[tierIdx];

  // Gentle hue and lightness shift per level within tier
  const hue = tier.baseHue + (stepInTier - 4) * 2.6 + starCount * 14;
  let light =
    tier.light < 50
      ? Math.max(20, Math.min(32, tier.light + (stepInTier % 5) * 2))
      : Math.max(70, Math.min(89, tier.light - (stepInTier % 5) * 2));

  let bgHex = safe === 0 ? '#CDBDFF' : hslToHex(hue, tier.sat, light);
  let textHex = pickReadableInk(bgHex);
  for (let i = 0; i < 12 && contrastRatioHex(bgHex, textHex) < 4.7; i++) {
    light = tier.light < 50 ? Math.max(12, light - 2) : Math.min(94, light + 2);
    bgHex = hslToHex(hue, tier.sat, light);
    textHex = pickReadableInk(bgHex);
  }
  const stars = starCount > 0 ? ` ${'✦'.repeat(Math.min(starCount, 5))}${starCount > 5 ? starCount : ''}` : '';

  return {
    tierName: tier.name,
    starCount,
    displayLabel: `${tier.name}${stars}`,
    bgHex,
    textHex,
    barHex: textHex === '#FFFDD0' ? '#FEFFAF' : tier.barHex,
    borderHex: '#3F292B',
  };
}

/* ---------------- Curated + Infinite Deterministic Rewards ---------------- */

const STICKER_POOL = [
  '✨', '🔥', '🚀', '🏆', '👑', '⭐', '🎯', '🌈', '💎', '⚡',
  '🦊', '🪷', '🍓', '🍀', '🪐', '🎨', '🎧', '📚', '🧁', '🐉',
  '🌻', '🦋', '🧠', '💡', '🌊', '🔮', '🫧', '🧸', '🍡', '🏅',
];

const CURATED_SKIN_THEMES: Omit<RewardThemeDef, 'requiredLevel'>[] = [
  { id: 'mint', name: 'mint matcha', bgHex: '#E7F6E7', accentHex: '#004F49' },
  { id: 'lavender', name: 'lavender haze', bgHex: '#EDE7FF', accentHex: '#66023C' },
  { id: 'peach', name: 'peach fizz', bgHex: '#FFE8EE', accentHex: '#670626' },
  { id: 'mindaro', name: 'sunlit mindaro', bgHex: '#FCFFCC', accentHex: '#355E3B' },
  { id: 'sky_breeze', name: 'sky breeze', bgHex: '#E6F1FA', accentHex: '#1D4E89' },
  { id: 'sage_dew', name: 'sage dew', bgHex: '#E8F0E1', accentHex: '#3E5622' },
  { id: 'apricot_milk', name: 'apricot milk', bgHex: '#FFEDE0', accentHex: '#8F2D14' },
  { id: 'lilac_cloud', name: 'lilac cloud', bgHex: '#F3E8FF', accentHex: '#4A2574' },
  { id: 'butter_cream', name: 'buttercream', bgHex: '#FFF8D6', accentHex: '#5C4B1C' },
  { id: 'powder_mist', name: 'powder mist', bgHex: '#E4EEF7', accentHex: '#264653' },
  { id: 'berry_blush', name: 'berry blush', bgHex: '#FCE6F2', accentHex: '#7A1F3D' },
  { id: 'pistachio', name: 'pistachio pop', bgHex: '#ECF5DF', accentHex: '#1B4332' },
  { id: 'periwinkle', name: 'periwinkle desk', bgHex: '#E8ECFF', accentHex: '#2D3A8C' },
  { id: 'honey_oat', name: 'honey oat', bgHex: '#FAF1DC', accentHex: '#6B4423' },
  { id: 'rosewater', name: 'rosewater', bgHex: '#FDE9EC', accentHex: '#670626' },
  { id: 'seafoam', name: 'seafoam', bgHex: '#E2F5F0', accentHex: '#004F49' },
  { id: 'plum_sorbet', name: 'plum sorbet', bgHex: '#F5E6F5', accentHex: '#5E2B5C' },
  { id: 'lemon_soda', name: 'lemon soda', bgHex: '#FBFFCE', accentHex: '#4F5D2F' },
  { id: 'coral_candy', name: 'coral candy', bgHex: '#FFE9E4', accentHex: '#8B2635' },
  { id: 'frost_mint', name: 'frost mint', bgHex: '#E5F7F3', accentHex: '#1E4D5C' },
  { id: 'champagne', name: 'champagne paper', bgHex: '#FAF3E3', accentHex: '#583E26' },
  { id: 'orchid_tint', name: 'orchid tint', bgHex: '#F6E8FA', accentHex: '#66023C' },
  { id: 'warm_sand', name: 'warm sand', bgHex: '#F7F0DF', accentHex: '#3F292B' },
  { id: 'glacier_blue', name: 'glacier blue', bgHex: '#E7F3FA', accentHex: '#1B3B6F' },
];

export const PREMIUM_THEMES: Omit<RewardThemeDef, 'requiredLevel'>[] = [
  { id: 'midnight', name: 'midnight', bgHex: '#17192D', accentHex: '#CDBDFF', isDark: true, isPremium: true },
  { id: 'sakura', name: 'sakura', bgHex: '#FFE2EC', accentHex: '#670626', isPremium: true },
  { id: 'ocean', name: 'ocean', bgHex: '#D8ECFA', accentHex: '#004F49', isPremium: true },
  { id: 'sunset', name: 'sunset', bgHex: '#FFE3D1', accentHex: '#8F2D14', isPremium: true },
  { id: 'matcha', name: 'matcha', bgHex: '#DFEFD5', accentHex: '#355E3B', isPremium: true },
  { id: 'galaxy', name: 'galaxy', bgHex: '#1F1638', accentHex: '#F4A2D0', isDark: true, isPremium: true },
];

const TITLES_POOL: { title: string; badgeEmoji: string }[] = [
  { title: 'focused freshman', badgeEmoji: '🎓' },
  { title: 'deadline slayer', badgeEmoji: '⚔️' },
  { title: 'syllabus speedrunner', badgeEmoji: '⚡' },
  { title: 'midnight scholar', badgeEmoji: '🦉' },
  { title: 'habit architect', badgeEmoji: '🧱' },
  { title: 'deep work wizard', badgeEmoji: '🧙' },
  { title: 'exam boss buster', badgeEmoji: '👾' },
  { title: 'calm commander', badgeEmoji: '🌊' },
  { title: 'streak keeper', badgeEmoji: '🔥' },
  { title: 'semester sage', badgeEmoji: '🌿' },
  { title: 'starlight prodigy', badgeEmoji: '🌠' },
  { title: 'unprocrastination legend', badgeEmoji: '👑' },
];

const CURATED_LORE_FRAMES: Omit<LoreFrameDef, 'requiredLevel'>[] = [
  { id: 'midnight_grid', name: 'midnight neon grid', borderHex: '#CDBDFF', accentHex: '#FEFFAF', badgeEmoji: '🌙', pattern: 'grid' },
  { id: 'sakura_petals', name: 'sakura petal border', borderHex: '#670626', accentHex: '#FFBDC5', badgeEmoji: '🌸', pattern: 'petals' },
  { id: 'ocean_waves', name: 'ocean tide frame', borderHex: '#004F49', accentHex: '#9ABCD7', badgeEmoji: '🌊', pattern: 'waves' },
  { id: 'sunset_glow', name: 'sunset sticker frame', borderHex: '#8F2D14', accentHex: '#FEFFAF', badgeEmoji: '🌅', pattern: 'sunburst' },
  { id: 'matcha_botanical', name: 'matcha leaf frame', borderHex: '#355E3B', accentHex: '#CAD183', badgeEmoji: '🍵', pattern: 'botanical' },
  { id: 'galaxy_cosmos', name: 'galaxy starframe', borderHex: '#F4A2D0', accentHex: '#CDBDFF', badgeEmoji: '🌌', pattern: 'stars' },
];

const MILESTONE_ACCESSORIES: Record<number, { id: PetAccessoryId; label: string; emoji: string }> = {
  3: { id: 'tiny_grad_cap', label: 'tiny grad cap', emoji: '🎓' },
  5: { id: 'cozy_scarf', label: 'cozy scarf', emoji: '🧣' },
  10: { id: 'round_glasses', label: 'scholar glasses', emoji: '🤓' },
  15: { id: 'headband', label: 'focus headband', emoji: '🎀' },
  20: { id: 'bow_tie', label: 'dapper bow tie', emoji: '🎀' },
  30: { id: 'star_crown', label: 'starlight crown', emoji: '👑' },
  40: { id: 'wizard_hat', label: 'study wizard hat', emoji: '🪄' },
  50: { id: 'sun_shades', label: 'cool shades', emoji: '😎' },
};

export const CLASSIC_CREAM_THEME: RewardThemeDef = {
  id: 'cream',
  name: 'cream classic',
  bgHex: '#FFFDD0',
  accentHex: '#670626',
  requiredLevel: 0,
};

export function getStickerForLevel(level: number): string {
  if (level <= 0) return '✨';
  const idx = (level - 1) % STICKER_POOL.length;
  return STICKER_POOL[idx];
}

export function getThemeRewardForLevel(level: number): RewardThemeDef | null {
  if (level === 0) return CLASSIC_CREAM_THEME;
  if (level % 10 === 0) {
    const idx = Math.floor(level / 10) - 1;
    const base = PREMIUM_THEMES[idx % PREMIUM_THEMES.length];
    const loop = Math.floor(idx / PREMIUM_THEMES.length);
    if (loop === 0) {
      return { ...base, requiredLevel: level };
    }
    const hueShift = loop * 37;
    const bgHex = base.isDark
      ? hslToHex(230 + hueShift, 36, 15)
      : hslToHex((idx * 55 + hueShift) % 360, 72, 92);
    return {
      id: `${base.id}_s${loop + 1}`,
      name: `${base.name} +${'✦'.repeat(Math.min(loop, 4))}`,
      bgHex,
      accentHex: base.accentHex,
      isDark: base.isDark,
      isPremium: true,
      requiredLevel: level,
    };
  }
  if (level % 2 === 0) {
    // Non-10 even levels: 2,4,6,8, 12,14,16,18, ...
    const nonTenIndex = Math.floor(level / 2) - Math.floor(level / 10) - 1;
    if (nonTenIndex < CURATED_SKIN_THEMES.length) {
      const base = CURATED_SKIN_THEMES[nonTenIndex];
      return { ...base, requiredLevel: level };
    }
    const loop = Math.floor(nonTenIndex / CURATED_SKIN_THEMES.length);
    const base = CURATED_SKIN_THEMES[nonTenIndex % CURATED_SKIN_THEMES.length];
    const bgHex = hslToHex((nonTenIndex * 31 + loop * 45) % 360, 58, 92);
    return {
      id: `skin_${level}_s${loop + 1}`,
      name: `${base.name} +${'✦'.repeat(Math.min(loop, 4))}`,
      bgHex,
      accentHex: base.accentHex,
      requiredLevel: level,
    };
  }
  return null;
}

export function getTitleAndBadgeForLevel(level: number): { title: string; badge: string } | null {
  if (level <= 0 || level % 5 !== 0) return null;
  const idx = Math.floor(level / 5) - 1;
  const base = TITLES_POOL[idx % TITLES_POOL.length];
  const loop = Math.floor(idx / TITLES_POOL.length);
  if (loop === 0) {
    return {
      title: base.title,
      badge: `${base.badgeEmoji} ${base.title}`,
    };
  }
  const stars = '✦'.repeat(Math.min(loop, 4));
  const title = `${base.title} +${stars}`;
  return {
    title,
    badge: `${base.badgeEmoji} ${title}`,
  };
}

export function getLoreFrameForLevel(level: number): LoreFrameDef | null {
  if (level <= 0 || level % 10 !== 0) return null;
  const idx = Math.floor(level / 10) - 1;
  const base = CURATED_LORE_FRAMES[idx % CURATED_LORE_FRAMES.length];
  const loop = Math.floor(idx / CURATED_LORE_FRAMES.length);
  if (loop === 0) return { ...base, requiredLevel: level };
  const stars = '✦'.repeat(Math.min(loop, 4));
  return {
    ...base,
    id: `${base.id}_s${loop + 1}`,
    name: `${base.name} +${stars}`,
    borderHex: hslToHex((idx * 47 + loop * 53) % 360, 62, 34),
    requiredLevel: level,
  };
}

export function getPetAccessoryForLevel(level: number): { id: PetAccessoryId; label: string; emoji: string } | null {
  return MILESTONE_ACCESSORIES[level] ?? null;
}

export function getRewardsForLevel(level: number): LevelRewardsBundle {
  const tb = getTitleAndBadgeForLevel(level);
  return {
    level,
    sticker: getStickerForLevel(level),
    theme: getThemeRewardForLevel(level),
    title: tb?.title ?? null,
    badge: tb?.badge ?? null,
    loreFrame: getLoreFrameForLevel(level),
    petAccessory: getPetAccessoryForLevel(level),
  };
}

/** Looks up any theme definition by id up to maxLevel (or classic/curated fallback). */
export function resolveThemeById(themeId: string | undefined | null, maxLevel = 120): RewardThemeDef {
  if (!themeId || themeId === 'cream') return CLASSIC_CREAM_THEME;
  const curated = CURATED_SKIN_THEMES.find((t) => t.id === themeId);
  if (curated) {
    const idx = CURATED_SKIN_THEMES.indexOf(curated);
    const req = (idx + 1 + Math.floor(idx / 4)) * 2;
    return { ...curated, requiredLevel: req };
  }
  const premium = PREMIUM_THEMES.find((t) => t.id === themeId);
  if (premium) {
    return { ...premium, requiredLevel: (PREMIUM_THEMES.indexOf(premium) + 1) * 10 };
  }
  const limit = Math.max(maxLevel, 100);
  for (let lvl = 2; lvl <= limit; lvl += 2) {
    const t = getThemeRewardForLevel(lvl);
    if (t && t.id === themeId) return t;
  }
  // Parse dynamic suffix if beyond 100
  const m = themeId.match(/^skin_(\d+)_s\d+$/);
  if (m) {
    const t = getThemeRewardForLevel(Number(m[1]));
    if (t) return t;
  }
  return CLASSIC_CREAM_THEME;
}

/** Looks up any Lore Drop frame by id. */
export function resolveLoreFrameById(frameId: string | null | undefined, maxLevel = 120): LoreFrameDef | null {
  if (!frameId) return null;
  const base = CURATED_LORE_FRAMES.find((f) => f.id === frameId);
  if (base) {
    return { ...base, requiredLevel: (CURATED_LORE_FRAMES.indexOf(base) + 1) * 10 };
  }
  const limit = Math.max(maxLevel, 100);
  for (let lvl = 10; lvl <= limit; lvl += 10) {
    const f = getLoreFrameForLevel(lvl);
    if (f && f.id === frameId) return f;
  }
  return null;
}

/** Builds a bounded UnlockedRewardsSummary document slice for users/{uid}. */
export function buildUnlockedRewardsSummary(highestLevel: number): UnlockedRewardsSummary {
  const safeMax = Math.max(0, Math.min(1000, Math.floor(highestLevel)));
  const stickers = new Set<string>(['✨']);
  const themes = new Set<string>(['cream']);
  const titles: string[] = [];
  const badges: string[] = [];
  const loreFrames: string[] = [];

  for (let lvl = 1; lvl <= safeMax; lvl++) {
    const bundle = getRewardsForLevel(lvl);
    stickers.add(bundle.sticker);
    if (bundle.theme) themes.add(bundle.theme.id);
    if (bundle.title) titles.push(bundle.title);
    if (bundle.badge) badges.push(bundle.badge);
    if (bundle.loreFrame) loreFrames.push(bundle.loreFrame.id);
  }

  return {
    highestLevel: safeMax,
    stickers: Array.from(stickers).slice(-200),
    themes: Array.from(themes).slice(-200),
    titles: titles.slice(-200),
    badges: badges.slice(-200),
    loreFrames: loreFrames.slice(-200),
  };
}

export function getAllUnlockedRewardsUpTo(level: number): {
  stickers: { level: number; sticker: string }[];
  themes: RewardThemeDef[];
  titles: { level: number; title: string; badge: string }[];
  loreFrames: LoreFrameDef[];
  accessories: { level: number; id: PetAccessoryId; label: string; emoji: string }[];
} {
  const stickers: { level: number; sticker: string }[] = [{ level: 0, sticker: '✨' }];
  const themes: RewardThemeDef[] = [CLASSIC_CREAM_THEME];
  const titles: { level: number; title: string; badge: string }[] = [];
  const loreFrames: LoreFrameDef[] = [];
  const accessories: { level: number; id: PetAccessoryId; label: string; emoji: string }[] = [];

  const seenStickers = new Set<string>(['✨']);
  const maxLvl = Math.max(0, Math.floor(level));
  for (let l = 1; l <= maxLvl; l++) {
    const b = getRewardsForLevel(l);
    if (!seenStickers.has(b.sticker)) {
      seenStickers.add(b.sticker);
      stickers.push({ level: l, sticker: b.sticker });
    }
    if (b.theme) themes.push(b.theme);
    if (b.title && b.badge) titles.push({ level: l, title: b.title, badge: b.badge });
    if (b.loreFrame) loreFrames.push(b.loreFrame);
    if (b.petAccessory) accessories.push({ level: l, ...b.petAccessory });
  }
  return { stickers, themes, titles, loreFrames, accessories };
}
