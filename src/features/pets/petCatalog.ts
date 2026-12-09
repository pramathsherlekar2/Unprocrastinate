import type {
  PetAccessoryId,
  PetMood,
  PetRarity,
  PetSpeciesId,
  SleepQuietWindow,
} from '../../types';
import { getNowInTimezone } from '../habits/habitUtils';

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
}

export const PET_CATALOG: PetSpeciesMeta[] = [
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
}

export const PET_ACCESSORIES: AccessoryMeta[] = [
  { id: 'none', label: 'no accessory', emoji: '✨', requiredLevel: 0 },
  { id: 'tiny_grad_cap', label: 'tiny grad cap', emoji: '🎓', requiredLevel: 3 },
  { id: 'cozy_scarf', label: 'cozy scarf', emoji: '🧣', requiredLevel: 5 },
  { id: 'round_glasses', label: 'scholar glasses', emoji: '🤓', requiredLevel: 10 },
  { id: 'headband', label: 'focus headband', emoji: '🎀', requiredLevel: 15 },
  { id: 'bow_tie', label: 'dapper bow tie', emoji: '🎗️', requiredLevel: 20 },
  { id: 'star_crown', label: 'starlight crown', emoji: '👑', requiredLevel: 30 },
  { id: 'wizard_hat', label: 'study wizard hat', emoji: '🪄', requiredLevel: 40 },
  { id: 'sun_shades', label: 'cool shades', emoji: '😎', requiredLevel: 50 },
];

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
export function pickThreePetChoices(
  userLevel: number,
  ownedSpecies: PetSpeciesId[],
  seed = Date.now()
): PetSpeciesMeta[] {
  const ownedSet = new Set(ownedSpecies);
  const unowned = PET_CATALOG.filter((p) => !ownedSet.has(p.species));
  const pool = unowned.length >= 3 ? unowned : PET_CATALOG;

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
