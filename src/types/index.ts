import type { Timestamp } from 'firebase/firestore';

export type Quadrant = 'q1' | 'q2' | 'q3' | 'q4';

export type TaskFontCategory = 'clean' | 'bold' | 'serif' | 'handwritten' | 'mono/retro';

export type TaskFont =
  | 'Bricolage Grotesque'
  | 'Poppins'
  | 'Inter'
  | 'Lexend'
  | 'Comfortaa'
  | 'Quicksand'
  | 'Nunito'
  | 'Rubik'
  | 'Syne'
  | 'Righteous'
  | 'Bebas Neue'
  | 'Abril Fatface'
  | 'Archivo Black'
  | 'Playfair Display'
  | 'DM Serif Display'
  | 'Fraunces'
  | 'Lora'
  | 'Merriweather'
  | 'Caveat'
  | 'Patrick Hand'
  | 'Pacifico'
  | 'Dancing Script'
  | 'Shadows Into Light'
  | 'Permanent Marker'
  | 'Indie Flower'
  | 'Kalam'
  | 'Satisfy'
  | 'Space Mono'
  | 'JetBrains Mono'
  | 'Press Start 2P';

export type TaskColor =
  | '#3F292B'
  | '#670626'
  | '#004F49'
  | '#66023C'
  | '#355E3B'
  | '#1B3B6F'
  | '#1D4E89'
  | '#264653'
  | '#1E4D5C'
  | '#2D3A8C'
  | '#4A2574'
  | '#5B2333'
  | '#7A1F3D'
  | '#8B2635'
  | '#8F2D14'
  | '#7C3A16'
  | '#6B4423'
  | '#583E26'
  | '#4F5D2F'
  | '#3E5622'
  | '#1B4332'
  | '#2F3E46'
  | '#36454F'
  | '#1F1F24'
  | '#5C4B1C'
  | '#5E2B5C';

export type TaskSource =
  | 'manual'
  | 'classroom'
  | 'gmail'
  | 'sidekick'
  | 'calendar'
  | 'exam_planner';

export type NavSection =
  | 'home'
  | 'todo'
  | 'habits'
  | 'calendar'
  | 'subscriptions'
  | 'study'
  | 'sidekick'
  | 'manifest'
  | 'hype'
  | 'lore'
  | 'wellbeing'
  | 'map';

export type ThemeId = string;

export interface UnlockedRewardsSummary {
  highestLevel: number;
  stickers: string[];
  themes: string[];
  titles: string[];
  badges: string[];
  loreFrames: string[];
}

export type FocusMode = 'timer' | 'stopwatch';

export type SnoozeOption = '1h' | 'tonight' | 'tomorrow';

export type StuckReason = 'too_big' | 'unclear' | 'boring' | 'other';

export type AgeBand = '18+';

export interface UserProfile {
  name: string;
  email: string;
  photoURL: string | null;
  timezone: string;
  xp: number;
  level: number;
  currentStreak: number;
  createdAt: Timestamp | null;
  activeTheme?: ThemeId;
  activeSticker?: string;
  activeTitle?: string | null;
  activeBadge?: string | null;
  activeLoreFrame?: string | null;
  unlockedRewards?: UnlockedRewardsSummary | null;
  activePetId?: string | null;
  memoryEnabled?: boolean;
  username?: string | null;
  college?: string | null;
  branch?: string | null;
  year?: string | null;
  bio?: string | null;
  goals?: string | null;
  ageBand?: AgeBand;
  ageConfirmedAt?: Timestamp | null;
  petSettings?: PetSettings | null;
}

export type WellbeingSupportKey =
  | 'sleep'
  | 'learning'
  | 'focus'
  | 'social'
  | 'toughTime'
  | 'lowMood';

export interface WellbeingSupportProfile {
  sleep: boolean;
  learning: boolean;
  focus: boolean;
  social: boolean;
  toughTime: boolean;
  lowMood: boolean;
  updatedAt?: Timestamp | null;
}

export interface WellbeingPreferences {
  campusCounsellingName: string | null;
  campusCounsellingContact: string | null;
  campusCounsellingHours: string | null;
  onboardingCompletedAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const WELLBEING_DISCLAIMER =
  "Unprocrastinate supports your wellbeing but isn't medical care. If you're struggling, please talk to someone you trust or a professional.";

export interface SupportOptionMeta {
  key: WellbeingSupportKey;
  emoji: string;
  label: string;
  helper: string;
}

export const SUPPORT_OPTIONS: SupportOptionMeta[] = [
  {
    key: 'sleep',
    emoji: '😴',
    label: 'help me sleep better',
    helper: 'gentler evening wind-down cues & rest-friendly planning',
  },
  {
    key: 'learning',
    emoji: '📖',
    label: 'make reading & writing easier',
    helper: 'clearer formatting, calmer pacing & bite-sized steps',
  },
  {
    key: 'focus',
    emoji: '🎯',
    label: 'help me focus & start tasks',
    helper: 'low-friction starting steps when tasks feel heavy',
  },
  {
    key: 'social',
    emoji: '🫂',
    label: 'social situations feel hard',
    helper: 'pressure-free planning around group work & campus events',
  },
  {
    key: 'toughTime',
    emoji: '🌧️',
    label: "I'm going through a tough time",
    helper: 'softer tone, zero guilt nudges & quick access to real support',
  },
  {
    key: 'lowMood',
    emoji: '🌤️',
    label: 'I feel stressed or low a lot',
    helper: 'calm check-ins, breathing space & grounded support tools',
  },
];

export interface SleepSettings {
  manualEnabled: boolean;
  wakeTime: string; // HH:MM 24h
  targetHours: number; // e.g. 8
  windDownEnabled: boolean;
  windDownNotify: boolean;
  caffeineCurfewEnabled: boolean;
  caffeineHoursBefore: number;
  screenCurfewEnabled: boolean;
  screenMinsBefore: number;
  updatedAt?: Timestamp | null;
}

export type SleepQualityScore = 1 | 2 | 3 | 4;

export interface SleepLogEntry {
  dateKey: string; // YYYY-MM-DD
  quality: SleepQualityScore;
  hoursSlept: number | null;
  note: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface WorryNote {
  id: string;
  text: string;
  targetDateKey: string; // YYYY-MM-DD (morning it was parked for)
  resolved: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SleepQuietWindow {
  bedtime: string; // HH:MM
  wakeTime: string; // HH:MM
}

export type AccessibilityFont = 'default' | 'lexend' | 'opendyslexic';
export type AccessibilityLetterSpacing = 'normal' | 'relaxed' | 'wide';
export type AccessibilityLineSpacing = 'normal' | 'relaxed' | 'loose';
export type AccessibilityTint = 'default' | 'cream' | 'peach' | 'blue' | 'green';
export type ExtraTimePercent = 0 | 25 | 50;

export interface AccessibilitySettings {
  manualEnabled: boolean;
  font: AccessibilityFont;
  textScale: number; // 100..150
  letterSpacing: AccessibilityLetterSpacing;
  lineSpacing: AccessibilityLineSpacing;
  tint: AccessibilityTint;
  readingRuler: boolean;
  extraTimePercent: ExtraTimePercent;
  ttsRate: number; // 0.75..1.5
  audioFlashcardsAutoPlay: boolean;
  updatedAt?: Timestamp | null;
}

export type SimplifyFormat = 'sentences' | 'bullets' | 'mindmap';

export interface SimplifyMindMapBranch {
  label: string;
  items: string[];
}

export interface SimplifyMindMap {
  root: string;
  branches: SimplifyMindMapBranch[];
}

export interface SimplifyResponse {
  format: SimplifyFormat;
  title: string;
  plainSentences?: string[];
  bullets?: string[];
  mindmap?: SimplifyMindMap;
}

export interface ProfileDetailsInput {
  name: string;
  username: string;
  college: string;
  branch: string;
  year: string;
  bio: string;
  goals: string;
  timezone: string;
}

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskGroupRole {
  id: string;
  role: string;
  owner: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  quadrant: Quadrant;
  font: TaskFont;
  color: TaskColor;
  dueAt: Timestamp | null;
  futureNote?: string | null;
  subtasks?: TaskSubtask[];
  groupRoles?: TaskGroupRole[];
  placeId?: string | null;
  completed: boolean;
  completedAt: Timestamp | null;
  snoozeCount: number;
  order: number;
  source: TaskSource;
  externalId: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type AmbientSound = 'off' | 'rain' | 'brown' | 'hum';

export interface FocusSupportConfig {
  manualEnabled: boolean;
  nowNextOnly: boolean;
  bodyDoublingEnabled: boolean;
  ambientSound: AmbientSound;
  hyperfocusAlertEnabled: boolean;
  transitionWarningEnabled: boolean;
  updatedAt?: Timestamp | null;
}

export interface FocusReward {
  id: string;
  title: string;
  emoji: string;
  timesUsed: number;
  lastUsedAt: Timestamp | null;
  createdAt: Timestamp | null;
}

export interface QuickCaptureItem {
  id: string;
  text: string;
  createdAt: Timestamp | null;
}

export interface TransitionWarning {
  id: string;
  kind: 'class' | 'event';
  title: string;
  startsAtLabel: string;
  minutesUntil: number;
  venueOrLink: string | null;
}

export interface SocialSupportConfig {
  manualEnabled: boolean;
  updatedAt?: Timestamp | null;
}

export type SocialStepStatus = 'active' | 'done' | 'skipped';

export interface SocialStepRecord {
  id: string;
  weekKey: string;
  text: string;
  status: SocialStepStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type SocialPracticeScenario =
  | 'teacher_doubt'
  | 'project_group'
  | 'class_present'
  | 'ask_notes';

export type QuietRoomId = 'library' | 'rainy_desk' | 'night_owl';

export interface QuietRoom {
  id: QuietRoomId;
  isPublic: true;
  label: string;
  cycleMinutes: 25 | 50;
  activeCount: number;
  updatedAt: Timestamp | null;
}

export interface SocialMessageTemplate {
  id: string;
  label: string;
  emoji: string;
  body: string;
}

export interface ToughTimeSupportConfig {
  manualEnabled: boolean;
  calmInterface: boolean;
  updatedAt?: Timestamp | null;
}

export type TrustedContactChannel = 'sms' | 'whatsapp' | 'email';

export interface TrustedContact {
  id: string;
  name: string;
  channel: TrustedContactChannel;
  value: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WellbeingJournalEntry {
  id: string;
  prompt: string | null;
  body: string;
  moodEmoji: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  reminderTime: string | null;
  days: number[]; // 0=Sun .. 6=Sat
  createdAt: Timestamp | null;
  archived: boolean;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  done: boolean;
}

export interface FocusSession {
  id: string;
  mode: FocusMode;
  taskId: string | null;
  startedAt: Timestamp | null;
  endedAt: Timestamp | null;
  durationSeconds: number;
}

export interface SnoozeLog {
  id: string;
  taskId: string;
  option: SnoozeOption;
  newDueAt: Timestamp | null;
  snoozeNumber: number;
  stuckReason: StuckReason | null;
  stuckNote: string | null;
  createdAt: Timestamp | null;
}

export interface FutureNote {
  id: string;
  message: string;
  taskId: string | null;
  createdAt: Timestamp | null;
}

export interface DistractionItem {
  id: string;
  label: string;
  createdAt: Timestamp | null;
}

export interface ThemeReward {
  id: ThemeId;
  name: string;
  bgHex: string;
  requiredLevel: number;
  sticker: string;
}

export const THEME_REWARDS: ThemeReward[] = [
  { id: 'cream', name: 'cream classic', bgHex: '#FFFDD0', requiredLevel: 0, sticker: '✨' },
  { id: 'mint', name: 'mint matcha', bgHex: '#E7F6E7', requiredLevel: 1, sticker: '🔥' },
  { id: 'lavender', name: 'lavender haze', bgHex: '#EDE7FF', requiredLevel: 2, sticker: '🚀' },
  { id: 'peach', name: 'peach fizz', bgHex: '#FFE8EE', requiredLevel: 3, sticker: '🏆' },
  { id: 'mindaro', name: 'sunlit mindaro', bgHex: '#FCFFCC', requiredLevel: 5, sticker: '👑' },
];

export const XP_PER_LEVEL = 100;

export const TASK_XP_BY_QUADRANT: Record<Quadrant, number> = {
  q1: 30, // urgent + important
  q2: 20, // important, not urgent
  q3: 15, // urgent, not important
  q4: 10, // neither
};

export const HABIT_XP = 15;

export interface QuadrantMeta {
  id: Quadrant;
  emoji: string;
  label: string;
  shortLabel: string;
  description: string;
  bgHex: string;
  textHex: string;
}

export const QUADRANTS: Record<Quadrant, QuadrantMeta> = {
  q1: {
    id: 'q1',
    emoji: '🚨',
    label: 'urgent + important',
    shortLabel: 'urgent + important',
    description: 'do it right now',
    bgHex: '#670626',
    textHex: '#FFFDD0',
  },
  q2: {
    id: 'q2',
    emoji: '🎯',
    label: 'important, not urgent',
    shortLabel: 'important',
    description: 'schedule & focus',
    bgHex: '#004F49',
    textHex: '#FFFDD0',
  },
  q3: {
    id: 'q3',
    emoji: '⚡',
    label: 'urgent, not important',
    shortLabel: 'urgent',
    description: 'quick knock-out',
    bgHex: '#78A2D2',
    textHex: '#3F292B',
  },
  q4: {
    id: 'q4',
    emoji: '🧊',
    label: 'not urgent, not important',
    shortLabel: 'neither',
    description: 'do whenever',
    bgHex: '#CAD183',
    textHex: '#3F292B',
  },
};

export const TASK_FONT_GROUPS: { id: TaskFontCategory; label: string }[] = [
  { id: 'clean', label: 'clean' },
  { id: 'bold', label: 'bold' },
  { id: 'serif', label: 'serif' },
  { id: 'handwritten', label: 'handwritten' },
  { id: 'mono/retro', label: 'mono/retro' },
];

export const TASK_FONTS: {
  id: TaskFont;
  label: string;
  sample: string;
  cssFamily: string;
  category: TaskFontCategory;
}[] = [
  // clean
  { id: 'Bricolage Grotesque', label: 'Bricolage Grotesque', sample: 'clean & punchy', cssFamily: "'Bricolage Grotesque', sans-serif", category: 'clean' },
  { id: 'Poppins', label: 'Poppins', sample: 'smooth geometric', cssFamily: "'Poppins', sans-serif", category: 'clean' },
  { id: 'Inter', label: 'Inter', sample: 'crisp & legible', cssFamily: "'Inter', sans-serif", category: 'clean' },
  { id: 'Lexend', label: 'Lexend', sample: 'easy reading', cssFamily: "'Lexend', sans-serif", category: 'clean' },
  { id: 'Comfortaa', label: 'Comfortaa', sample: 'soft rounded', cssFamily: "'Comfortaa', sans-serif", category: 'clean' },
  { id: 'Quicksand', label: 'Quicksand', sample: 'friendly air', cssFamily: "'Quicksand', sans-serif", category: 'clean' },
  { id: 'Nunito', label: 'Nunito', sample: 'warm rounded', cssFamily: "'Nunito', sans-serif", category: 'clean' },
  { id: 'Rubik', label: 'Rubik', sample: 'neat blocks', cssFamily: "'Rubik', sans-serif", category: 'clean' },
  // bold
  { id: 'Syne', label: 'Syne', sample: 'wide display', cssFamily: "'Syne', sans-serif", category: 'bold' },
  { id: 'Righteous', label: 'Righteous', sample: 'retro bubble', cssFamily: "'Righteous', sans-serif", category: 'bold' },
  { id: 'Bebas Neue', label: 'Bebas Neue', sample: 'tall poster', cssFamily: "'Bebas Neue', sans-serif", category: 'bold' },
  { id: 'Abril Fatface', label: 'Abril Fatface', sample: 'drama serif', cssFamily: "'Abril Fatface', serif", category: 'bold' },
  { id: 'Archivo Black', label: 'Archivo Black', sample: 'heavy headline', cssFamily: "'Archivo Black', sans-serif", category: 'bold' },
  // serif
  { id: 'Playfair Display', label: 'Playfair Display', sample: 'editorial serif', cssFamily: "'Playfair Display', serif", category: 'serif' },
  { id: 'DM Serif Display', label: 'DM Serif Display', sample: 'classic book', cssFamily: "'DM Serif Display', serif", category: 'serif' },
  { id: 'Fraunces', label: 'Fraunces', sample: 'soft vintage', cssFamily: "'Fraunces', serif", category: 'serif' },
  { id: 'Lora', label: 'Lora', sample: 'calm essay', cssFamily: "'Lora', serif", category: 'serif' },
  { id: 'Merriweather', label: 'Merriweather', sample: 'study print', cssFamily: "'Merriweather', serif", category: 'serif' },
  // handwritten
  { id: 'Caveat', label: 'Caveat', sample: 'quick pen', cssFamily: "'Caveat', cursive", category: 'handwritten' },
  { id: 'Patrick Hand', label: 'Patrick Hand', sample: 'marker note', cssFamily: "'Patrick Hand', cursive", category: 'handwritten' },
  { id: 'Pacifico', label: 'Pacifico', sample: 'brush script', cssFamily: "'Pacifico', cursive", category: 'handwritten' },
  { id: 'Dancing Script', label: 'Dancing Script', sample: 'flowing ink', cssFamily: "'Dancing Script', cursive", category: 'handwritten' },
  { id: 'Shadows Into Light', label: 'Shadows Into Light', sample: 'neat journal', cssFamily: "'Shadows Into Light', cursive", category: 'handwritten' },
  { id: 'Permanent Marker', label: 'Permanent Marker', sample: 'sharpie bold', cssFamily: "'Permanent Marker', cursive", category: 'handwritten' },
  { id: 'Indie Flower', label: 'Indie Flower', sample: 'doodle pen', cssFamily: "'Indie Flower', cursive", category: 'handwritten' },
  { id: 'Kalam', label: 'Kalam', sample: 'margin notes', cssFamily: "'Kalam', cursive", category: 'handwritten' },
  { id: 'Satisfy', label: 'Satisfy', sample: 'warm cursive', cssFamily: "'Satisfy', cursive", category: 'handwritten' },
  // mono/retro
  { id: 'Space Mono', label: 'Space Mono', sample: 'techy mono', cssFamily: "'Space Mono', monospace", category: 'mono/retro' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', sample: 'code lab', cssFamily: "'JetBrains Mono', monospace", category: 'mono/retro' },
  { id: 'Press Start 2P', label: 'Press Start 2P', sample: '8-bit arcade', cssFamily: "'Press Start 2P', monospace", category: 'mono/retro' },
];

export const TASK_COLORS: { id: TaskColor; name: string }[] = [
  { id: '#3F292B', name: 'deep mocha' },
  { id: '#670626', name: 'claret' },
  { id: '#004F49', name: 'pine teal' },
  { id: '#66023C', name: 'tyrian purple' },
  { id: '#355E3B', name: 'hunter green' },
  { id: '#1B3B6F', name: 'midnight blue' },
  { id: '#1D4E89', name: 'denim blue' },
  { id: '#264653', name: 'deep slate teal' },
  { id: '#1E4D5C', name: 'fjord teal' },
  { id: '#2D3A8C', name: 'royal indigo' },
  { id: '#4A2574', name: 'deep plum' },
  { id: '#5E2B5C', name: 'dark orchid' },
  { id: '#5B2333', name: 'mulberry wine' },
  { id: '#7A1F3D', name: 'crimson berry' },
  { id: '#8B2635', name: 'garnet rose' },
  { id: '#8F2D14', name: 'burnt rust' },
  { id: '#7C3A16', name: 'roasted cinnamon' },
  { id: '#6B4423', name: 'warm chestnut' },
  { id: '#583E26', name: 'dark espresso' },
  { id: '#5C4B1C', name: 'antique bronze' },
  { id: '#4F5D2F', name: 'moss olive' },
  { id: '#3E5622', name: 'forest olive' },
  { id: '#1B4332', name: 'evergreen' },
  { id: '#2F3E46', name: 'charcoal slate' },
  { id: '#36454F', name: 'graphite ink' },
  { id: '#1F1F24', name: 'obsidian black' },
];

export interface NavItem {
  id: NavSection;
  emoji: string;
  label: string;
  tagline: string;
}

export const DESKTOP_NAV_ITEMS: NavItem[] = [
  { id: 'home', emoji: '🏠', label: 'Home', tagline: 'your daily command center' },
  { id: 'todo', emoji: '📝', label: 'To-do list', tagline: 'all your tasks, by date or priority' },
  { id: 'habits', emoji: '🔥', label: 'Habit tracker', tagline: 'daily loops & streak reports' },
  { id: 'calendar', emoji: '📅', label: 'Event calendar', tagline: 'exams, hackathons & clashes' },
  { id: 'subscriptions', emoji: '💳', label: 'Subscriptions', tagline: 'autopays, renewals & trials' },
  { id: 'study', emoji: '🧪', label: 'Study Lab', tagline: 'flashcards & active recall' },
  { id: 'map', emoji: '🗺️', label: 'Semester Map', tagline: 'your syllabus as a game map' },
  { id: 'sidekick', emoji: '🤖', label: 'Sidekick', tagline: 'your AI study & rescue buddy' },
  { id: 'manifest', emoji: '✨', label: 'Manifest mode', tagline: 'vision boards & daily intentions' },
  { id: 'hype', emoji: '💬', label: 'Hype wall', tagline: 'pep talks & wins wall' },
  { id: 'lore', emoji: '📜', label: 'Lore Drop', tagline: 'your monthly productivity wrapped' },
  { id: 'wellbeing', emoji: '🌱', label: 'Wellbeing', tagline: 'support tools, calm & help now' },
];

export type CalendarEventType =
  | 'exam'
  | 'hackathon'
  | 'quiz'
  | 'tech_event'
  | 'function'
  | 'custom';

export type EventOutcome = 'none' | 'attended' | 'won' | 'certificate';

export type EventSource = 'manual' | 'poster_scan' | 'google_calendar' | 'gmail';

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  customTypeLabel: string | null;
  startAt: Timestamp;
  endAt: Timestamp;
  regDeadline: Timestamp | null;
  venueOrLink: string | null;
  notes: string | null;
  outcome: EventOutcome;
  outcomeNotes: string | null;
  certificateUrl: string | null;
  certificateName: string | null;
  source: EventSource;
  externalId?: string | null;
  googleEventId: string | null;
  /** Minutes before the start to remind (0 = at start). null = default reminders. */
  reminderOffsetsMin?: number[] | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/** Default event reminders: 1 week, 1 day, 1 hour, 15 min before, and at the start. */
export const DEFAULT_EVENT_REMINDERS_MIN = [10080, 1440, 60, 15, 0];

export interface EventTypeMeta {
  id: CalendarEventType;
  emoji: string;
  label: string;
  bgHex: string;
  textHex: string;
}

export const EVENT_TYPES: Record<CalendarEventType, EventTypeMeta> = {
  exam: {
    id: 'exam',
    emoji: '📝',
    label: 'exam',
    bgHex: '#670626',
    textHex: '#FFFDD0',
  },
  hackathon: {
    id: 'hackathon',
    emoji: '💻',
    label: 'hackathon',
    bgHex: '#66023C',
    textHex: '#FFFDD0',
  },
  quiz: {
    id: 'quiz',
    emoji: '🧠',
    label: 'quiz',
    bgHex: '#78A2D2',
    textHex: '#3F292B',
  },
  tech_event: {
    id: 'tech_event',
    emoji: '🎤',
    label: 'tech event',
    bgHex: '#004F49',
    textHex: '#FFFDD0',
  },
  function: {
    id: 'function',
    emoji: '🎉',
    label: 'function',
    bgHex: '#F4A2D0',
    textHex: '#3F292B',
  },
  custom: {
    id: 'custom',
    emoji: '✨',
    label: 'custom',
    bgHex: '#FEFFAF',
    textHex: '#3F292B',
  },
};

export type TimetableColor = 'claret' | 'pine_teal' | 'vista_blue' | 'tyrian' | 'citron';

export interface TimetableSlot {
  id: string;
  day: number; // 0=Sun..6=Sat
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  subject: string;
  room: string | null;
  color: TimetableColor;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const TIMETABLE_COLORS: Record<
  TimetableColor,
  { id: TimetableColor; label: string; bgHex: string; textHex: string }
> = {
  claret: { id: 'claret', label: 'claret', bgHex: '#670626', textHex: '#FFFDD0' },
  pine_teal: { id: 'pine_teal', label: 'pine teal', bgHex: '#004F49', textHex: '#FFFDD0' },
  vista_blue: { id: 'vista_blue', label: 'vista blue', bgHex: '#78A2D2', textHex: '#3F292B' },
  tyrian: { id: 'tyrian', label: 'tyrian', bgHex: '#66023C', textHex: '#FFFDD0' },
  citron: { id: 'citron', label: 'citron', bgHex: '#CAD183', textHex: '#3F292B' },
};

export interface ExamSubjectInput {
  name: string;
  examDate: string; // YYYY-MM-DD
  topics: string[];
}

export interface ExamPlanSession {
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMinutes: number;
  subject: string;
  topic: string;
  notes: string;
  addedToTasks: boolean;
}

export interface ExamPlan {
  id: string;
  title: string;
  subjects: ExamSubjectInput[];
  summary: string;
  sessions: ExamPlanSession[];
  createdAt: Timestamp | null;
}

export type GmailItemType =
  | 'assignment'
  | 'deadline'
  | 'quiz'
  | 'hackathon'
  | 'exam'
  | 'event'
  | 'competition';

export type GmailInboxStatus = 'pending' | 'accepted' | 'dismissed' | 'ignored';

export interface GmailInboxItem {
  id: string;
  messageId: string;
  title: string;
  itemType: GmailItemType;
  suggestedTarget: 'task' | 'event';
  subject: string;
  sender: string;
  eventDate: Timestamp | null;
  endDate: Timestamp | null;
  regDeadline: Timestamp | null;
  link: string | null;
  notes: string | null;
  status: GmailInboxStatus;
  acceptedAs: 'task' | 'event' | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GoogleIntegrationState {
  connected: boolean;
  email: string | null;
  scopes: string[];
  connectedAt: Timestamp | null;
  lastSyncedAt: Timestamp | null;
  lastSyncSummary: string | null;
  updatedAt: Timestamp | null;
}

export interface ClassroomSyncCandidate {
  courseId: string;
  courseName: string;
  courseWorkId: string;
  title: string;
  dueAtIso: string;
  link: string | null;
  turnedIn: boolean;
}

export interface GmailSyncCandidate {
  messageId: string;
  title: string;
  itemType: GmailItemType;
  suggestedTarget: 'task' | 'event';
  subject: string;
  sender: string;
  eventDateIso: string | null;
  endDateIso: string | null;
  regDeadlineIso: string | null;
  link: string | null;
  notes: string | null;
}

export interface GoogleSyncResponse {
  classroomItems: ClassroomSyncCandidate[];
  gmailItems: GmailSyncCandidate[];
  ignoredMessageIds: string[];
  syncedAtIso: string;
}

export type SidekickMode = 'study' | 'career' | 'personal' | 'code';

export type SidekickActionType =
  | 'create_tasks'
  | 'complete_task'
  | 'add_event'
  | 'add_habit'
  | 'start_focus'
  | 'save_memory';

export interface SidekickActionRecord {
  id: string;
  type: SidekickActionType;
  label: string;
  undone: boolean;
  createdIds: string[];
  targetId?: string | null;
  meta?: string | null;
}

export interface SidekickAttachmentMeta {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf';
}

export interface SidekickChat {
  id: string;
  title: string;
  emoji: string;
  mode: SidekickMode;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SidekickMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: SidekickMode;
  attachment: SidekickAttachmentMeta | null;
  actions: SidekickActionRecord[];
  isSafetyNotice: boolean;
  createdAt: Timestamp | null;
}

export type MemoryCategory = 'branch' | 'year' | 'goal' | 'preference' | 'other';

export interface SidekickMemory {
  id: string;
  fact: string;
  category: MemoryCategory;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type DailyPlanCategory = 'urgent' | 'important' | 'habit' | 'event' | 'study';

export interface DailyPlanBlock {
  time: string; // e.g. "6:00 pm"
  title: string;
  durationMinutes: number;
  category: DailyPlanCategory;
  emoji: string;
}

export interface DailyPlan {
  id: string; // YYYY-MM-DD
  dateKey: string;
  summary: string;
  blocks: DailyPlanBlock[];
  generatedAt: Timestamp | null;
}

export type StudyDifficulty = 'easy' | 'medium' | 'hard';

export type StudySourceType = 'pdf' | 'image' | 'docx' | 'pptx' | 'text';

export interface StudyTopic {
  id: string;
  title: string;
}

export interface StudyUnit {
  id: string;
  title: string;
  topics: StudyTopic[];
}

export interface TopicPerformance {
  attempts: number;
  correct: number;
  lastScorePct: number;
  updatedAtIso: string;
}

export interface StudySubject {
  id: string;
  name: string;
  linkedEventId: string | null;
  sourceFileName: string | null;
  sourceType: StudySourceType;
  rawExcerpt: string;
  units: StudyUnit[];
  topicStats: Record<string, TopicPerformance>;
  /** Syllabus checklist: topicId (or unitId for units without topics) → time it was ticked (ms). */
  topicChecks: Record<string, number>;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StudyFlashcard {
  id: string;
  subjectId: string;
  unitId: string;
  topicId: string | null;
  topicTitle: string;
  difficulty: StudyDifficulty;
  front: string;
  back: string;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAtMs: number;
  lastRated: 'hard' | 'good' | 'easy' | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface McqQuestionItem {
  id: string;
  topicId: string | null;
  topicTitle: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  selectedIndex: number | null;
}

export interface StudyQuizSet {
  id: string;
  subjectId: string;
  unitId: string;
  topicId: string | null;
  topicTitle: string;
  difficulty: StudyDifficulty;
  focusedWeakTopics: boolean;
  questions: McqQuestionItem[];
  scoreCorrect: number;
  scoreTotal: number;
  completed: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ExamPracticeItem {
  id: string;
  marks: 2 | 5 | 10;
  question: string;
  markingPoints: string[];
  modelAnswer: string;
  selfChecked: boolean;
}

export interface StudyPracticeSet {
  id: string;
  subjectId: string;
  unitId: string;
  topicId: string | null;
  topicTitle: string;
  difficulty: StudyDifficulty;
  questions: ExamPracticeItem[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StudyCheatSheet {
  id: string;
  subjectId: string;
  unitId: string;
  topicId: string | null;
  title: string;
  difficulty: StudyDifficulty;
  keyFormulas: string[];
  bulletSummary: string[];
  commonTraps: string[];
  cheatSheetMarkdown: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MockTestQuestion {
  id: string;
  kind: 'mcq' | 'short' | 'long';
  marks: number;
  topicTitle: string;
  question: string;
  options: string[];
  correctIndex: number | null;
  explanationOrRubric: string;
  userSelectedIndex: number | null;
  userAnswerText: string;
}

export interface StudyMockTest {
  id: string;
  subjectId: string;
  title: string;
  difficulty: StudyDifficulty;
  durationMinutes: number;
  totalMarks: number;
  questions: MockTestQuestion[];
  startedAtMs: number | null;
  submittedAtMs: number | null;
  scoreEarned: number;
  scorePossible: number;
  status: 'ready' | 'in_progress' | 'submitted';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PyqRepeatedTopic {
  topic: string;
  frequencyCount: number;
  marksWeight: string;
  notes: string;
}

export interface PyqSimilarQuestion {
  id: string;
  marks: 2 | 5 | 10;
  topic: string;
  question: string;
  modelAnswer: string;
  whyLikely: string;
}

export interface StudyPyqAnalysis {
  id: string;
  subjectId: string;
  paperTitle: string;
  sourceFileName: string | null;
  difficulty: StudyDifficulty;
  repeatedTopics: PyqRepeatedTopic[];
  similarQuestions: PyqSimilarQuestion[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type ManifestGoalCategory = 'academic' | 'career' | 'health' | 'personal';

export interface ManifestGoal {
  id: string;
  title: string;
  emoji: string;
  category: ManifestGoalCategory;
  targetDate: string | null; // YYYY-MM-DD
  linkedTaskIds: string[];
  linkedHabitIds: string[];
  accentHex: string;
  /** Set when the student ticks the goal as achieved. */
  achievedAt?: Timestamp | null;
  /** Optional steps towards the goal, each with its own tick. */
  steps?: GoalStep[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GoalStep {
  id: string;
  text: string;
  done: boolean;
}

export type VisionItemKind = 'image' | 'quote' | 'goal';

export interface VisionBoardItem {
  id: string;
  kind: VisionItemKind;
  title: string;
  caption: string;
  imageDataUrl: string | null;
  goalId: string | null;
  bgHex: string;
  textColor: string;
  font: TaskFont;
  tiltDeg: number;
  order: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FutureSelfLetter {
  id: string;
  title: string;
  body: string;
  emoji: string;
  unlockDate: string; // YYYY-MM-DD
  unlockedNotified: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface ScriptingEntry {
  id: string;
  prompt: string;
  body: string;
  goalId: string | null;
  goalTitle: string | null;
  emoji: string;
  dateKey: string; // YYYY-MM-DD
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type AffirmationPackId = 'custom' | 'exams' | 'confidence' | 'career';

export interface DailyAffirmation {
  id: string;
  text: string;
  pack: AffirmationPackId;
  pinned: boolean;
  lastCheckedDateKey: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface MonthlyResetRecord {
  id: string; // YYYY-MM
  monthKey: string; // YYYY-MM
  oneWord: string;
  wins: string;
  lettingGo: string;
  intentions: string[];
  completedTasksSnapshot: number;
  habitCheckinsSnapshot: number;
  focusMinutesSnapshot: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type HypePackId =
  | 'custom'
  | 'exam_grind'
  | 'discipline'
  | 'self_love'
  | 'career'
  | 'genz_unhinged'
  | 'sidekick';

export type HypeContextTag = 'exam' | 'streak' | 'bad_day' | 'daily';

export interface HypeQuote {
  id: string;
  text: string;
  author: string | null;
  pack: HypePackId;
  collections: string[];
  isFavorite: boolean;
  font: TaskFont;
  textColor: string;
  bgHex: string;
  contextTags: HypeContextTag[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface HypeWallSettings {
  id: string;
  notificationsEnabled: boolean;
  reminderTimes: string[]; // HH:MM
  updatedAt: Timestamp | null;
}

/* ===================== Part 4: low mood, growth, results day ===================== */

export type MoodValue = 1 | 2 | 3 | 4 | 5;
export const MOOD_FACES: Record<MoodValue, string> = { 1: '😣', 2: '😔', 3: '😐', 4: '🙂', 5: '😄' };
export const MOOD_TAGS = ['exams', 'sleep', 'friends', 'family', 'health', 'money', 'work'] as const;
export type MoodTag = (typeof MOOD_TAGS)[number];

export interface MoodCheckIn {
  id: string; // YYYY-MM-DD
  dateKey: string;
  mood: MoodValue;
  note: string | null;
  tags: MoodTag[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface LowMoodConfig {
  manualEnabled: boolean;
  gentleMode: boolean;
  includeWellbeingInLore: boolean;
  resultsGentleOffKey: string | null;
  updatedAt?: Timestamp | null;
}

export interface GoodThing {
  id: string;
  title: string;
  emoji: string;
  timesDone: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Who5Result {
  id: string;
  answers: number[];
  score: number; // raw 0-25
  createdAt: Timestamp | null;
}

export type CopingSkill =
  | 'breathing'
  | 'grounding'
  | 'body_scan'
  | 'task_breakdown'
  | 'asking_help'
  | 'wind_down'
  | 'good_thing'
  | 'journal';

export interface ToolkitLogEntry {
  id: string;
  skill: CopingSkill;
  helped: boolean | null;
  createdAt: Timestamp | null;
}

export interface StrengthNote {
  id: string;
  kind: 'went_well' | 'learned';
  text: string;
  createdAt: Timestamp | null;
}

export type ResultsOutcome = 'good' | 'mixed' | 'hard';

export interface ResultsDayRecord {
  id: string; // eventId
  eventId: string;
  eventTitle: string;
  dateKey: string;
  planB: string | null;
  talkTo: string | null;
  futureNote: string | null;
  outcome: ResultsOutcome | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/* ===================== Part 5: places & semester map ===================== */

export interface Place {
  id: string;
  name: string;
  emoji: string;
  lat: number | null;
  lng: number | null;
  radiusM: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type MapTheme = 'sticker' | 'pixel' | 'ocean' | 'space';

export interface MapBossRecord {
  id: string; // eventId
  defeated: boolean;
  marks: string | null;
  defeatedAt: Timestamp | null;
}

/* ===================== Subscription Manager ===================== */

export type SubscriptionCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export type SubscriptionBillingCycle =
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'yearly'
  | 'custom';

export type SubscriptionReminderDays = 0 | 1 | 2 | 3 | 7;

export type SubscriptionCategory =
  | 'entertainment'
  | 'study'
  | 'music'
  | 'cloud'
  | 'fitness'
  | 'food'
  | 'other';

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled';

export interface SubscriptionItem {
  id: string;
  name: string;
  emoji: string;
  amount: number;
  currency: SubscriptionCurrency;
  billingCycle: SubscriptionBillingCycle;
  customIntervalDays: number | null;
  nextChargeAt: Timestamp;
  autopay: boolean;
  paymentLabel: string | null;
  reminderDays: SubscriptionReminderDays;
  category: SubscriptionCategory;
  color: string;
  notes: string | null;
  status: SubscriptionStatus;
  freeTrialEndsAt: Timestamp | null;
  cancelledAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SubscriptionInput {
  name: string;
  emoji: string;
  amount: number;
  currency: SubscriptionCurrency;
  billingCycle: SubscriptionBillingCycle;
  customIntervalDays: number | null;
  nextChargeDateKey: string; // YYYY-MM-DD
  autopay: boolean;
  paymentLabel: string | null;
  reminderDays: SubscriptionReminderDays;
  category: SubscriptionCategory;
  color: string;
  notes: string | null;
  status: SubscriptionStatus;
  freeTrialEndsDateKey: string | null; // YYYY-MM-DD | null
}

/* ===================== Pet Mascots ===================== */

export type PetRarity = 'common' | 'rare' | 'epic' | 'legendary';

export type PetMood = 'happy' | 'sleepy' | 'cheering' | 'comforting' | 'cozy';

export type PetSpeciesId =
  | 'study_cat'
  | 'sleepy_owl'
  | 'axolotl'
  | 'dumpling_dog'
  | 'headphone_frog'
  | 'capybara'
  | 'red_panda'
  | 'penguin'
  | 'hamster'
  | 'fox'
  | 'bunny'
  | 'turtle'
  | 'dragon_chick'
  | 'ghost'
  | 'cloud_sheep'
  | 'tiny_robot'
  // Study heroes (original characters)
  | 'hero_captain_deadline'
  | 'hero_zap_sprint'
  | 'hero_stella_notes'
  | 'hero_shadow_scholar'
  | 'hero_steel_focus'
  | 'hero_ember_rush'
  | 'hero_dr_orbit'
  | 'hero_inkblade'
  | 'hero_tidal_calm'
  | 'hero_sprout'
  | 'hero_mindmap'
  | 'hero_frostmind'
  | 'hero_sunrise'
  | 'hero_goal_getter'
  | 'hero_loop'
  | 'hero_rhythm'
  | 'hero_gearhead'
  | 'hero_watchwise'
  | 'hero_heartlight'
  | 'hero_captain_checkmark';

export type PetAccessoryId =
  | 'none'
  | 'tiny_grad_cap'
  | 'cozy_scarf'
  | 'round_glasses'
  | 'star_crown'
  | 'headband'
  | 'bow_tie'
  | 'wizard_hat'
  | 'sun_shades'
  | 'headphones'
  | 'exam_armour';

export type PetEvolutionStage = 'baby' | 'teen' | 'grown_up';

export type PetTrickId = 'wave' | 'spin' | 'moonwalk' | 'backflip';

export type PetRoomItemId = 'desk' | 'plant' | 'posters' | 'beanbag' | 'lamp' | 'rug';

export type PetSize = 'sm' | 'md' | 'lg';

export interface PetSettings {
  enabled: boolean;
  size: PetSize;
  stayStill: boolean;
  hideDuringFocus: boolean;
}

export type PetPose =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'sleep'
  | 'jump'
  | 'wave'
  | 'dance'
  | 'backflip'
  | 'moonwalk'
  | 'spin'
  | 'wiggle'
  | 'stretch';

export type PetProp =
  | 'none'
  | 'coffee'
  | 'desk_book'
  | 'water'
  | 'envelope'
  | 'done_basket'
  | 'watering_can'
  | 'sign'
  | 'umbrella'
  | 'heart'
  | 'armour'
  | 'lamp_bed';

export interface PetCompanion {
  id: string;
  species: PetSpeciesId;
  name: string;
  level: number;
  evolutionStage?: PetEvolutionStage;
  accessories: PetAccessoryId[];
  activeAccessory: PetAccessoryId;
  unlockedTricks?: PetTrickId[];
  roomItems?: PetRoomItemId[];
  placedRoomItems?: PetRoomItemId[];
  unlockedAt: Timestamp | null;
  updatedAt: Timestamp | null;
}


