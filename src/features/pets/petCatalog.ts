import type {
  PetAccessoryId,
  PetEvolutionStage,
  PetMood,
  PetRarity,
  PetRoomItemId,
  PetSettings,
  PetSpeciesId,
  PetTrickId,
  SleepQuietWindow,
} from '../../types';
import { getNowInTimezone } from '../habits/habitUtils';
import { HERO_META } from './heroArt';

export interface PetSpeciesMeta {
  species: PetSpeciesId;
  speciesLabel: string;
  defaultName: string;
  rarity: PetRarity;
  personality: string;
  cardBgHex: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  /** 'hero' for the study superheroes; pets leave this out. */
  kind?: 'pet' | 'hero';
  /** Heroes only: their power and what they help with. */
  power?: string;
  helpsWith?: string;
}

export const DEFAULT_PET_SETTINGS: PetSettings = {
  enabled: true,
  size: 'md',
  stayStill: false,
  hideDuringFocus: false,
};

/** The 16 animal pets. */
export const ANIMAL_PET_CATALOG: PetSpeciesMeta[] = [
  {
    species: 'study_cat',
    speciesLabel: 'Study Cat',
    defaultName: 'Mochi',
    rarity: 'common',
    personality: 'quietly sits beside your notes and purrs through pomodoro blocks.',
    cardBgHex: '#FFE8EE',
    primaryHex: '#FFF6E8',
    secondaryHex: '#FFBDC5',
    accentHex: '#670626',
  },
  {
    species: 'sleepy_owl',
    speciesLabel: 'Sleepy Owl',
    defaultName: 'Hootie',
    rarity: 'common',
    personality: 'keeps gentle watch over late-night revision without judging your bedtime.',
    cardBgHex: '#EDE7FF',
    primaryHex: '#CDBDFF',
    secondaryHex: '#FFFDD0',
    accentHex: '#3F292B',
  },
  {
    species: 'axolotl',
    speciesLabel: 'Axolotl',
    defaultName: 'Bubbles',
    rarity: 'common',
    personality: 'waves tiny pink gills whenever you cross one small task off.',
    cardBgHex: '#FFE8EE',
    primaryHex: '#FFBDC5',
    secondaryHex: '#F4A2D0',
    accentHex: '#670626',
  },
  {
    species: 'dumpling_dog',
    speciesLabel: 'Dumpling Dog',
    defaultName: 'Bao',
    rarity: 'common',
    personality: 'squishy, warm, and always hyped for your tiniest wins.',
    cardBgHex: '#FCFFCC',
    primaryHex: '#FFF6D6',
    secondaryHex: '#E8B87D',
    accentHex: '#6B4423',
  },
  {
    species: 'headphone_frog',
    speciesLabel: 'Frog with Headphones',
    defaultName: 'Lo-Fi',
    rarity: 'common',
    personality: 'vibing to brown noise and keeping the study playlist steady.',
    cardBgHex: '#E7F6E7',
    primaryHex: '#CAD183',
    secondaryHex: '#93B85A',
    accentHex: '#004F49',
  },
  {
    species: 'capybara',
    speciesLabel: 'Capybara',
    defaultName: 'Yuzu',
    rarity: 'common',
    personality: 'unbothered icon. reminds you to breathe and sip water.',
    cardBgHex: '#FAF1DC',
    primaryHex: '#C69262',
    secondaryHex: '#E5B98A',
    accentHex: '#583E26',
  },
  {
    species: 'red_panda',
    speciesLabel: 'Red Panda',
    defaultName: 'Maple',
    rarity: 'rare',
    personality: 'fluffy tail energy for tackling big scary syllabi piece by piece.',
    cardBgHex: '#FFE9E4',
    primaryHex: '#D8633A',
    secondaryHex: '#FFF5EB',
    accentHex: '#3F292B',
  },
  {
    species: 'penguin',
    speciesLabel: 'Penguin',
    defaultName: 'Pebble',
    rarity: 'rare',
    personality: 'waddles into focus blocks with fresh cold-brew enthusiasm.',
    cardBgHex: '#E4EEF7',
    primaryHex: '#2F3E46',
    secondaryHex: '#FFFDD0',
    accentHex: '#F4A261',
  },
  {
    species: 'hamster',
    speciesLabel: 'Hamster',
    defaultName: 'Nori',
    rarity: 'rare',
    personality: 'packs cheek pouches full of flashcards for exam week.',
    cardBgHex: '#FFF8D6',
    primaryHex: '#E8B57C',
    secondaryHex: '#FFFDF2',
    accentHex: '#7C3A16',
  },
  {
    species: 'fox',
    speciesLabel: 'Fox',
    defaultName: 'Cinder',
    rarity: 'rare',
    personality: 'clever streak tracker who spots the easiest first step.',
    cardBgHex: '#FFE3D1',
    primaryHex: '#D96B27',
    secondaryHex: '#FFF8EC',
    accentHex: '#3F292B',
  },
  {
    species: 'bunny',
    speciesLabel: 'Bunny',
    defaultName: 'Clover',
    rarity: 'rare',
    personality: 'soft-spoken study pal who celebrates calm, steady days.',
    cardBgHex: '#FCE6F2',
    primaryHex: '#FFF8FA',
    secondaryHex: '#FFBDC5',
    accentHex: '#66023C',
  },
  {
    species: 'turtle',
    speciesLabel: 'Turtle',
    defaultName: 'Moss',
    rarity: 'epic',
    personality: 'proves slow and steady really does finish the semester.',
    cardBgHex: '#E4F3E8',
    primaryHex: '#528A63',
    secondaryHex: '#CAD183',
    accentHex: '#1B4332',
  },
  {
    species: 'dragon_chick',
    speciesLabel: 'Dragon Chick',
    defaultName: 'Spark',
    rarity: 'epic',
    personality: 'breathes tiny harmless sparkles whenever you crush a Q1 deadline.',
    cardBgHex: '#FFE8EE',
    primaryHex: '#9A4C95',
    secondaryHex: '#FEFFAF',
    accentHex: '#670626',
  },
  {
    species: 'ghost',
    speciesLabel: 'Sheet Ghost',
    defaultName: 'Boo',
    rarity: 'epic',
    personality: 'cozy midnight companion who floats quietly beside your screen.',
    cardBgHex: '#EDE7FF',
    primaryHex: '#FFFDF5',
    secondaryHex: '#CDBDFF',
    accentHex: '#3F292B',
  },
  {
    species: 'cloud_sheep',
    speciesLabel: 'Cloud Sheep',
    defaultName: 'Nimbus',
    rarity: 'legendary',
    personality: 'softest sky fluff in the universe — zero stress, maximum comfort.',
    cardBgHex: '#E6F1FA',
    primaryHex: '#FFFFFF',
    secondaryHex: '#9ABCD7',
    accentHex: '#1D4E89',
  },
  {
    species: 'tiny_robot',
    speciesLabel: 'Tiny Robot',
    defaultName: 'Beep',
    rarity: 'legendary',
    personality: 'solar-powered pocket bot cheering your focus sprints on.',
    cardBgHex: '#E2F5F0',
    primaryHex: '#78A2D2',
    secondaryHex: '#FEFFAF',
    accentHex: '#004F49',
  },
];

export const HERO_CATALOG: PetSpeciesMeta[] = HERO_META.map((h) => ({
  species: h.id as PetSpeciesId,
  speciesLabel: h.name,
  defaultName: h.name,
  rarity: h.rarity,
  personality: `${h.power} — ${h.tagline}.`,
  cardBgHex: '#FFFDD0',
  primaryHex: h.suit,
  secondaryHex: h.accent,
  accentHex: '#3F292B',
  kind: 'hero',
  power: h.power,
  helpsWith: h.study,
}));

/** Every study companion: the 16 pets, then the 20 heroes. */
export const PET_CATALOG: PetSpeciesMeta[] = [...ANIMAL_PET_CATALOG, ...HERO_CATALOG];

/** Pets first, then heroes. Every unlock / collection list uses this. */
export function isHeroSpecies(species: string | null | undefined): boolean {
  return typeof species === 'string' && species.startsWith('hero_');
}

export const PET_RARITY_META: Record<PetRarity, { label: string; bgHex: string; textHex: string }> = {
  common: { label: 'common', bgHex: '#CAD183', textHex: '#3F292B' },
  rare: { label: 'rare', bgHex: '#9ABCD7', textHex: '#3F292B' },
  epic: { label: 'epic', bgHex: '#CDBDFF', textHex: '#3F292B' },
  legendary: { label: 'legendary', bgHex: '#FEFFAF', textHex: '#670626' },
};

export interface AccessoryMeta {
  id: PetAccessoryId;
  label: string;
  emoji: string;
  requiredLevel: number;
  unlockHint: string;
}

export const PET_ACCESSORIES: AccessoryMeta[] = [
  { id: 'none', label: 'no accessory', emoji: '✨', requiredLevel: 0, unlockHint: 'always available' },
  { id: 'tiny_grad_cap', label: 'tiny grad cap', emoji: '🎓', requiredLevel: 3, unlockHint: 'level 3 or defeat 1 exam boss' },
  { id: 'cozy_scarf', label: 'cozy scarf', emoji: '🧣', requiredLevel: 5, unlockHint: 'level 5 or 7-day streak' },
  { id: 'headphones', label: 'lofi headphones', emoji: '🎧', requiredLevel: 8, unlockHint: 'level 8 or 10h total focus' },
  { id: 'round_glasses', label: 'scholar glasses', emoji: '🤓', requiredLevel: 10, unlockHint: 'level 10 or 15 tasks done' },
  { id: 'exam_armour', label: 'exam knight crest', emoji: '🛡️', requiredLevel: 12, unlockHint: 'level 12 or defeat an exam boss' },
  { id: 'headband', label: 'focus headband', emoji: '🎀', requiredLevel: 15, unlockHint: 'level 15' },
  { id: 'bow_tie', label: 'dapper bow tie', emoji: '🎗️', requiredLevel: 20, unlockHint: 'level 20' },
  { id: 'star_crown', label: 'starlight crown', emoji: '👑', requiredLevel: 30, unlockHint: 'level 30' },
  { id: 'wizard_hat', label: 'study wizard hat', emoji: '🪄', requiredLevel: 40, unlockHint: 'level 40' },
  { id: 'sun_shades', label: 'cool shades', emoji: '😎', requiredLevel: 50, unlockHint: 'level 50' },
];

export interface PetEvolutionMeta {
  stage: PetEvolutionStage;
  label: string;
  emoji: string;
  minLevel: number;
  maxLevel: number | null;
  scale: number;
  description: string;
}

export const PET_EVOLUTIONS: PetEvolutionMeta[] = [
  {
    stage: 'baby',
    label: 'baby',
    emoji: '🌱',
    minLevel: 1,
    maxLevel: 4,
    scale: 0.9,
    description: 'smol bean learning the ropes beside your desk.',
  },
  {
    stage: 'teen',
    label: 'teen',
    emoji: '⚡',
    minLevel: 5,
    maxLevel: 14,
    scale: 1,
    description: 'curious study pal with a tiny sprout & extra bounce.',
  },
  {
    stage: 'grown_up',
    label: 'grown-up',
    emoji: '🌟',
    minLevel: 15,
    maxLevel: null,
    scale: 1.08,
    description: 'seasoned semester sidekick with a golden star crest.',
  },
];

export function getEvolutionStage(level: number): PetEvolutionStage {
  if (level >= 15) return 'grown_up';
  if (level >= 5) return 'teen';
  return 'baby';
}

export function getEvolutionMeta(stage: PetEvolutionStage): PetEvolutionMeta {
  return PET_EVOLUTIONS.find((e) => e.stage === stage) ?? PET_EVOLUTIONS[0];
}

export interface PetTrickMeta {
  id: PetTrickId;
  label: string;
  emoji: string;
  requiredLevel: number;
  caption: string;
}

export const PET_TRICKS: PetTrickMeta[] = [
  { id: 'wave', label: 'friendly wave', emoji: '👋', requiredLevel: 1, caption: 'hiii!' },
  { id: 'spin', label: 'happy spin', emoji: '🌀', requiredLevel: 3, caption: 'wheee~' },
  { id: 'moonwalk', label: 'moonwalk', emoji: '🪩', requiredLevel: 5, caption: 'smooth moves!' },
  { id: 'backflip', label: 'backflip', emoji: '🤸', requiredLevel: 10, caption: 'nailed the landing!' },
];

export interface PetRoomItemMeta {
  id: PetRoomItemId;
  label: string;
  emoji: string;
  unlockHint: string;
  bgHex: string;
}

export const PET_ROOM_ITEMS: PetRoomItemMeta[] = [
  { id: 'rug', label: 'checker rug', emoji: '🧶', unlockHint: 'level 1 starter', bgHex: '#FFBDC5' },
  { id: 'desk', label: 'tiny oak desk', emoji: '🪑', unlockHint: 'level 2 or 3 tasks done', bgHex: '#FFE8EE' },
  { id: 'plant', label: 'sunny pothos', emoji: '🪴', unlockHint: 'level 3 or 5 habit check-ins', bgHex: '#CAD183' },
  { id: 'lamp', label: 'mushroom lamp', emoji: '🛋️', unlockHint: 'level 5 or 10 focus sessions', bgHex: '#FEFFAF' },
  { id: 'posters', label: 'pinboard posters', emoji: '🖼️', unlockHint: 'level 7 or 10 tasks done', bgHex: '#CDBDFF' },
  { id: 'beanbag', label: 'cloud beanbag', emoji: '☁️', unlockHint: 'level 10 or 5h total focus', bgHex: '#9ABCD7' },
];

export interface PetUnlocksInput {
  userLevel: number;
  streak?: number;
  totalFocusSeconds?: number;
  bossesDefeated?: number;
  completedTasksCount?: number;
  totalHabitLogsCount?: number;
  focusSessionsCount?: number;
}

export interface PetUnlocksResult {
  accessories: PetAccessoryId[];
  tricks: PetTrickId[];
  roomItems: PetRoomItemId[];
  achievementBadges: string[];
}

export function computePetUnlocks(input: PetUnlocksInput): PetUnlocksResult {
  const {
    userLevel,
    streak = 0,
    totalFocusSeconds = 0,
    bossesDefeated = 0,
    completedTasksCount = 0,
    totalHabitLogsCount = 0,
    focusSessionsCount = 0,
  } = input;

  const accessories = new Set<PetAccessoryId>();
  const achievementBadges: string[] = [];

  if (userLevel >= 3 || bossesDefeated >= 1) accessories.add('tiny_grad_cap');
  if (userLevel >= 5 || streak >= 7) accessories.add('cozy_scarf');
  if (userLevel >= 8 || totalFocusSeconds >= 36000) {
    accessories.add('headphones');
    if (totalFocusSeconds >= 36000) achievementBadges.push('10h deep focus');
  }
  if (userLevel >= 10 || completedTasksCount >= 15) accessories.add('round_glasses');
  if (userLevel >= 12 || bossesDefeated >= 1) {
    accessories.add('exam_armour');
    if (bossesDefeated >= 1) achievementBadges.push('exam boss victor');
  }
  if (userLevel >= 15) accessories.add('headband');
  if (userLevel >= 20) accessories.add('bow_tie');
  if (userLevel >= 30) accessories.add('star_crown');
  if (userLevel >= 40) accessories.add('wizard_hat');
  if (userLevel >= 50) accessories.add('sun_shades');

  if (streak >= 7) achievementBadges.push('7-day gentle streak');
  if (completedTasksCount >= 15) achievementBadges.push('15 tasks shipped');

  const tricks: PetTrickId[] = PET_TRICKS.filter((t) => userLevel >= t.requiredLevel).map((t) => t.id);

  const roomItems = new Set<PetRoomItemId>(['rug']);
  if (userLevel >= 2 || completedTasksCount >= 3) roomItems.add('desk');
  if (userLevel >= 3 || totalHabitLogsCount >= 5) roomItems.add('plant');
  if (userLevel >= 5 || focusSessionsCount >= 10) roomItems.add('lamp');
  if (userLevel >= 7 || completedTasksCount >= 10) roomItems.add('posters');
  if (userLevel >= 10 || totalFocusSeconds >= 18000) roomItems.add('beanbag');

  return {
    accessories: Array.from(accessories),
    tricks: tricks.length > 0 ? tricks : ['wave'],
    roomItems: Array.from(roomItems),
    achievementBadges,
  };
}

export function getPetSpeciesMeta(species: PetSpeciesId): PetSpeciesMeta {
  return PET_CATALOG.find((p) => p.species === species) ?? PET_CATALOG[0];
}

export function getUnlockedAccessoriesForLevel(level: number): PetAccessoryId[] {
  return PET_ACCESSORIES.filter((a) => a.id !== 'none' && level >= a.requiredLevel).map((a) => a.id);
}

/**
 * Picks 3 distinct pet species to offer on level-up.
 * Rarity scales with user level while prioritizing unowned species.
 */
export type CompanionKind = 'pet' | 'hero' | 'both';

export function pickThreePetChoices(
  userLevel: number,
  ownedSpecies: PetSpeciesId[],
  seed = Date.now(),
  kind: CompanionKind = 'both'
): PetSpeciesMeta[] {
  const ownedSet = new Set(ownedSpecies);
  const source =
    kind === 'hero' ? HERO_CATALOG : kind === 'pet' ? ANIMAL_PET_CATALOG : PET_CATALOG;
  const unowned = source.filter((p) => !ownedSet.has(p.species));
  const pool = unowned.length >= 3 ? unowned : source;

  const weightFor = (r: PetRarity): number => {
    if (userLevel <= 2) {
      return r === 'common' ? 6 : r === 'rare' ? 3 : r === 'epic' ? 1 : 0.3;
    }
    if (userLevel <= 6) {
      return r === 'common' ? 3 : r === 'rare' ? 5 : r === 'epic' ? 2.5 : 1;
    }
    if (userLevel <= 14) {
      return r === 'common' ? 1.5 : r === 'rare' ? 4 : r === 'epic' ? 4.5 : 2.5;
    }
    return r === 'common' ? 1 : r === 'rare' ? 2.5 : r === 'epic' ? 4 : 5;
  };

  let s = Math.abs(Math.floor(seed)) || 1337;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  const remaining = [...pool];
  const picked: PetSpeciesMeta[] = [];

  while (picked.length < 3 && remaining.length > 0) {
    const totalWeight = remaining.reduce((sum, item) => sum + weightFor(item.rarity), 0);
    let r = rand() * totalWeight;
    let chosenIdx = 0;
    for (let i = 0; i < remaining.length; i++) {
      r -= weightFor(remaining[i].rarity);
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(remaining.splice(chosenIdx, 1)[0]);
  }

  return picked;
}

export interface PetReaction {
  mood: PetMood;
  moodEmoji: string;
  moodLabel: string;
  line: string;
}

function isHhmmInWindow(hhmm: string, start: string, end: string): boolean {
  if (start === end) return false;
  return start < end ? hhmm >= start && hhmm < end : hhmm >= start || hhmm < end;
}

/**
 * Computes pet mood & line from real user activity.
 * Strictly NO guilt mechanics: never gets sick, sad-shames, or dies when away.
 */
export function computePetReaction(params: {
  petName: string;
  species: PetSpeciesId;
  tasksCompletedToday: number;
  focusMinutesToday: number;
  streak: number;
  lowMoodActive: boolean;
  timezone: string;
  sleepQuietWindow?: SleepQuietWindow | null;
  now?: Date;
}): PetReaction {
  const {
    petName,
    species,
    tasksCompletedToday,
    focusMinutesToday,
    streak,
    lowMoodActive,
    timezone,
    sleepQuietWindow,
    now = new Date(),
  } = params;

  const zoned = getNowInTimezone(timezone, now);
  const zonedHour = Number(zoned.hhmm.slice(0, 2));
  const inSleepWindow = Boolean(
    sleepQuietWindow &&
      isHhmmInWindow(zoned.hhmm, sleepQuietWindow.bedtime, sleepQuietWindow.wakeTime)
  );
  const lateNight = zonedHour >= 22 || zonedHour < 6;

  if (lowMoodActive) {
    return {
      mood: 'comforting',
      moodEmoji: '💛',
      moodLabel: 'gentle company',
      line: `i'm here with you — zero rush today, ${petName} is just keeping you company.`,
    };
  }

  if (inSleepWindow || lateNight) {
    return {
      mood: 'sleepy',
      moodEmoji: '😴',
      moodLabel: 'sleepy',
      line: `${petName} is getting cozy for the night — rest counts too.`,
    };
  }

  if (tasksCompletedToday > 0 || focusMinutesToday >= 10) {
    const bits: string[] = [];
    if (tasksCompletedToday > 0) {
      bits.push(`${tasksCompletedToday} task${tasksCompletedToday === 1 ? '' : 's'} done`);
    }
    if (focusMinutesToday > 0) {
      bits.push(`${focusMinutesToday}m focused`);
    }
    return {
      mood: 'happy',
      moodEmoji: '🎉',
      moodLabel: 'happy',
      line: `yay! ${bits.join(' · ')} today — ${petName} is cheering for you!`,
    };
  }

  if (streak >= 2) {
    return {
      mood: 'cheering',
      moodEmoji: '🔥',
      moodLabel: 'cheering',
      line: `${streak}-day streak! ${petName} saved a front-row seat for today's tiny win.`,
    };
  }

  const meta = getPetSpeciesMeta(species);
  return {
    mood: 'cozy',
    moodEmoji: '✨',
    moodLabel: 'cozy',
    line: meta.personality,
  };
}

export interface PetDailyJournalEntry {
  dateLabel: string;
  headline: string;
  opener: string;
  notes: string[];
  signOff: string;
}

/**
 * Generates a short deterministic daily journal entry in the pet's voice
 * using strictly real user activity from today (no AI calls, no Firestore writes).
 */
export function generatePetJournalEntry(params: {
  petName: string;
  species: PetSpeciesId;
  evolutionStage: PetEvolutionStage;
  tasksCompletedToday: number;
  openTasksCount: number;
  focusMinutesToday: number;
  focusSessionsToday: number;
  habitsDoneToday: number;
  habitsDueToday: number;
  streak: number;
  lowMoodActive: boolean;
  timezone: string;
  now?: Date;
}): PetDailyJournalEntry {
  const {
    petName,
    species,
    evolutionStage,
    tasksCompletedToday,
    openTasksCount,
    focusMinutesToday,
    focusSessionsToday,
    habitsDoneToday,
    habitsDueToday,
    streak,
    lowMoodActive,
    timezone,
    now = new Date(),
  } = params;

  const meta = getPetSpeciesMeta(species);
  const zoned = getNowInTimezone(timezone, now);
  const zonedHour = Number(zoned.hhmm.slice(0, 2));
  const dateLabel = now.toLocaleDateString('en-US', {
    timeZone: timezone || undefined,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).toLowerCase();

  let headline = `dear diary, hanging out with my human`;
  if (lowMoodActive) {
    headline = `dear diary, keeping today soft & quiet`;
  } else if (tasksCompletedToday >= 3 || focusMinutesToday >= 45) {
    headline = `dear diary, we were unstoppable today!`;
  } else if (tasksCompletedToday > 0 || focusMinutesToday > 0 || habitsDoneToday > 0) {
    headline = `dear diary, steady little steps today`;
  } else if (zonedHour < 11) {
    headline = `dear diary, morning stretch by the desk`;
  }

  const opener = lowMoodActive
    ? `${petName} (${meta.speciesLabel.toLowerCase()}) sat right next to your teacup today. showing up softly is plenty.`
    : zonedHour >= 22
    ? `${petName} tucked into the corner rug while the evening wound down.`
    : `${petName} kept watch as a ${evolutionStage.replace('_', '-')} ${meta.speciesLabel.toLowerCase()}.`;

  const notes: string[] = [];

  if (tasksCompletedToday > 0) {
    notes.push(
      `stamped "done ✅" on ${tasksCompletedToday} task${tasksCompletedToday === 1 ? '' : 's'} and tossed ${tasksCompletedToday === 1 ? 'it' : 'them'} into my basket.`
    );
  } else if (openTasksCount > 0) {
    notes.push(
      `guarded ${openTasksCount} open task${openTasksCount === 1 ? '' : 's'} — whenever you want one tiny step, i've got my courier satchel ready.`
    );
  } else {
    notes.push(`our task basket is wide open for whatever matters most next.`);
  }

  if (focusMinutesToday > 0) {
    notes.push(
      `sat at my tiny desk for ${focusMinutesToday} min${focusSessionsToday > 1 ? ` across ${focusSessionsToday} sessions` : ''}. great focus energy!`
    );
  } else {
    notes.push(`kept a mug warm by the focus timer in case you feel like a 10-minute sprint.`);
  }

  if (habitsDueToday > 0) {
    if (habitsDoneToday > 0) {
      notes.push(
        `watered ${habitsDoneToday} of ${habitsDueToday} habit sprout${habitsDueToday === 1 ? '' : 's'} — every drop helps them glow.`
      );
    } else {
      notes.push(
        `${habitsDueToday} gentle habit sprout${habitsDueToday === 1 ? '' : 's'} resting calmly until you check in.`
      );
    }
  }

  if (streak >= 2 && !lowMoodActive) {
    notes.push(`cheered quietly for our ${streak}-day rhythm without rushing.`);
  }

  return {
    dateLabel,
    headline,
    opener,
    notes,
    signOff: `paw-signed, ${petName} 🐾`,
  };
}
