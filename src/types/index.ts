import type { Timestamp } from 'firebase/firestore';

export type Quadrant = 'q1' | 'q2' | 'q3' | 'q4';

export type TaskFont =
  | 'Bricolage Grotesque'
  | 'Space Mono'
  | 'Caveat'
  | 'Playfair Display'
  | 'Syne'
  | 'Patrick Hand';

export type TaskColor = '#3F292B' | '#670626' | '#004F49' | '#66023C' | '#355E3B';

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
  | 'study'
  | 'sidekick'
  | 'manifest'
  | 'hype'
  | 'lore';

export type ThemeId = 'cream' | 'mint' | 'lavender' | 'peach' | 'mindaro';

export type FocusMode = 'timer' | 'stopwatch';

export type SnoozeOption = '1h' | 'tonight' | 'tomorrow';

export type StuckReason = 'too_big' | 'unclear' | 'boring' | 'other';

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
  memoryEnabled?: boolean;
  username?: string | null;
  college?: string | null;
  branch?: string | null;
  year?: string | null;
  bio?: string | null;
  goals?: string | null;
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

export interface TaskItem {
  id: string;
  title: string;
  quadrant: Quadrant;
  font: TaskFont;
  color: TaskColor;
  dueAt: Timestamp | null;
  futureNote?: string | null;
  completed: boolean;
  completedAt: Timestamp | null;
  snoozeCount: number;
  order: number;
  source: TaskSource;
  externalId: string | null;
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

export const TASK_FONTS: { id: TaskFont; label: string; sample: string; cssFamily: string }[] = [
  {
    id: 'Bricolage Grotesque',
    label: 'Bricolage',
    sample: 'clean & bold',
    cssFamily: "'Bricolage Grotesque', sans-serif",
  },
  {
    id: 'Space Mono',
    label: 'Space Mono',
    sample: 'techy mono',
    cssFamily: "'Space Mono', monospace",
  },
  {
    id: 'Caveat',
    label: 'Caveat',
    sample: 'handwritten',
    cssFamily: "'Caveat', cursive",
  },
  {
    id: 'Playfair Display',
    label: 'Playfair',
    sample: 'editorial serif',
    cssFamily: "'Playfair Display', serif",
  },
  {
    id: 'Syne',
    label: 'Syne',
    sample: 'wide display',
    cssFamily: "'Syne', sans-serif",
  },
  {
    id: 'Patrick Hand',
    label: 'Patrick Hand',
    sample: 'marker note',
    cssFamily: "'Patrick Hand', cursive",
  },
];

export const TASK_COLORS: { id: TaskColor; name: string }[] = [
  { id: '#670626', name: 'claret' },
  { id: '#004F49', name: 'pine teal' },
  { id: '#66023C', name: 'tyrian purple' },
  { id: '#355E3B', name: 'hunter green' },
  { id: '#3F292B', name: 'deep mocha' },
];

export interface NavItem {
  id: NavSection;
  emoji: string;
  label: string;
  tagline: string;
}

export const DESKTOP_NAV_ITEMS: NavItem[] = [
  { id: 'home', emoji: '🏠', label: 'Home', tagline: 'your daily command center' },
  { id: 'habits', emoji: '🔥', label: 'Habit tracker', tagline: 'daily loops & streak reports' },
  { id: 'calendar', emoji: '📅', label: 'Event calendar', tagline: 'exams, hackathons & clashes' },
  { id: 'study', emoji: '🧪', label: 'Study Lab', tagline: 'flashcards & active recall' },
  { id: 'sidekick', emoji: '🤖', label: 'Sidekick', tagline: 'your AI study & rescue buddy' },
  { id: 'manifest', emoji: '✨', label: 'Manifest mode', tagline: 'vision boards & daily intentions' },
  { id: 'hype', emoji: '💬', label: 'Hype wall', tagline: 'pep talks & wins wall' },
  { id: 'lore', emoji: '📜', label: 'Lore Drop', tagline: 'your monthly productivity wrapped' },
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
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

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
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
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
