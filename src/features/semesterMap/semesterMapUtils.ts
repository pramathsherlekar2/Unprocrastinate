import { tsToMs } from '../../lib/dateKeys';
import type {
  CalendarEvent,
  MapBossRecord,
  StudyFlashcard,
  StudyQuizSet,
  StudySubject,
  TaskItem,
} from '../../types';

export type LevelStatus = 'done' | 'weak' | 'todo';

export interface MapLevel {
  id: string;
  unitTitle: string;
  title: string;
  status: LevelStatus;
  scorePct: number | null;
  why: string;
}

export interface MapCheckpoint {
  id: string;
  kind: 'task' | 'event';
  title: string;
  atMs: number | null;
  done: boolean;
}

export interface MapBoss {
  eventId: string;
  title: string;
  atMs: number;
  daysLeft: number;
  defeated: boolean;
  marks: string | null;
}

export interface MapWorld {
  subject: StudySubject;
  color: string;
  emoji: string;
  levels: MapLevel[];
  checkpoints: MapCheckpoint[];
  bosses: MapBoss[];
  readinessPct: number;
  doneCount: number;
  nextLevel: MapLevel | null;
  weakLevels: MapLevel[];
  behind: boolean;
}

const WORLD_COLORS = ['#CDBDFF', '#CAD183', '#9ABCD7', '#FFBDC5', '#FEFFAF', '#F4A2D0', '#78A2D2'];

const EMOJI_RULES: Array<[RegExp, string]> = [
  [/math|calc|algebra|stat|probab/i, '🧮'],
  [/phys/i, '⚛️'],
  [/chem/i, '🧪'],
  [/bio|zoo|bot/i, '🧬'],
  [/data|dbms|sql|database/i, '🗄️'],
  [/network|cn\b/i, '🌐'],
  [/os\b|operating/i, '🖥️'],
  [/program|code|java|python|c\+\+|dsa|algo|software/i, '💻'],
  [/econ|finance|account/i, '📈'],
  [/hist/i, '🏛️'],
  [/english|lit|language/i, '📖'],
  [/electr|circuit/i, '🔌'],
  [/mech|thermo/i, '⚙️'],
  [/law|legal/i, '⚖️'],
];

export function worldEmoji(name: string): string {
  return EMOJI_RULES.find(([re]) => re.test(name))?.[1] ?? '🗺️';
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function mentions(haystack: string, needle: string): boolean {
  const n = norm(needle);
  if (n.length < 3) return false;
  return norm(haystack).includes(n);
}

export function buildWorlds(params: {
  subjects: StudySubject[];
  flashcards: StudyFlashcard[];
  quizzes: StudyQuizSet[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  bosses: MapBossRecord[];
}): MapWorld[] {
  const { subjects, flashcards, quizzes, tasks, events, bosses } = params;
  const now = Date.now();
  const bossById = new Map(bosses.map((b) => [b.id, b]));

  return subjects.map((subject, idx) => {
    const cards = flashcards.filter((c) => c.subjectId === subject.id);
    const subjectQuizzes = quizzes.filter((q) => q.subjectId === subject.id && q.completed);

    const levels: MapLevel[] = [];
    subject.units.forEach((unit) => {
      const topics = unit.topics.length ? unit.topics : [{ id: unit.id, title: unit.title }];
      topics.forEach((topic) => {
        const stat = subject.topicStats?.[topic.id];
        const topicCards = cards.filter((c) => c.topicId === topic.id || (c.topicId === null && mentions(c.topicTitle, topic.title)));
        const mastered = topicCards.length > 0 && topicCards.every((c) => c.reps >= 2 && c.lastRated !== 'hard');
        const quizPcts = subjectQuizzes
          .filter((q) => q.topicId === topic.id || mentions(q.topicTitle, topic.title))
          .map((q) => (q.scoreTotal ? (q.scoreCorrect / q.scoreTotal) * 100 : 0));
        const scorePct = stat && stat.attempts > 0 ? stat.lastScorePct : quizPcts.length ? Math.max(...quizPcts) : null;
        const linkedTasks = tasks.filter((t) => mentions(t.title, topic.title));
        const tasksDone = linkedTasks.length > 0 && linkedTasks.every((t) => t.completed);

        let status: LevelStatus = 'todo';
        let why = 'not revised yet';
        const ticked = Boolean(subject.topicChecks?.[topic.id]);
        if (ticked) {
          status = 'done';
          why = 'ticked in syllabus checklist';
        } else if (mastered) {
          status = 'done';
          why = 'flashcards mastered';
        } else if (scorePct !== null && scorePct >= 70) {
          status = 'done';
          why = `quiz score ${Math.round(scorePct)}%`;
        } else if (tasksDone) {
          status = 'done';
          why = 'linked tasks done';
        } else if (scorePct !== null && scorePct < 50) {
          status = 'weak';
          why = `quiz score ${Math.round(scorePct)}% — needs another pass`;
        } else if (scorePct !== null) {
          why = `quiz score ${Math.round(scorePct)}%`;
        }
        levels.push({ id: `${unit.id}:${topic.id}`, unitTitle: unit.title, title: topic.title, status, scorePct, why });
      });
    });

    const checkpoints: MapCheckpoint[] = [
      ...tasks
        .filter((t) => mentions(t.title, subject.name))
        .map((t) => ({ id: `t:${t.id}`, kind: 'task' as const, title: t.title, atMs: tsToMs(t.dueAt), done: t.completed })),
      ...events
        .filter((e) => e.type !== 'exam' && mentions(e.title, subject.name))
        .map((e) => ({ id: `e:${e.id}`, kind: 'event' as const, title: e.title, atMs: tsToMs(e.startAt), done: (tsToMs(e.endAt) ?? 0) < now })),
    ].sort((a, b) => (a.atMs ?? Infinity) - (b.atMs ?? Infinity));

    const bossEvents = events.filter(
      (e) => e.id === subject.linkedEventId || (e.type === 'exam' && mentions(e.title, subject.name))
    );
    const bossList: MapBoss[] = bossEvents
      .map((e) => {
        const atMs = tsToMs(e.startAt) ?? now;
        const rec = bossById.get(e.id);
        return {
          eventId: e.id,
          title: e.title,
          atMs,
          daysLeft: Math.ceil((atMs - now) / 86_400_000),
          defeated: Boolean(rec?.defeated),
          marks: rec?.marks ?? null,
        };
      })
      .sort((a, b) => a.atMs - b.atMs);

    const doneCount = levels.filter((l) => l.status === 'done').length;
    const readinessPct = levels.length ? Math.round((doneCount / levels.length) * 100) : 0;
    const nextBoss = bossList.find((b) => !b.defeated && b.daysLeft >= 0);
    return {
      subject,
      color: WORLD_COLORS[idx % WORLD_COLORS.length],
      emoji: worldEmoji(subject.name),
      levels,
      checkpoints,
      bosses: bossList,
      readinessPct,
      doneCount,
      nextLevel: levels.find((l) => l.status !== 'done') ?? null,
      weakLevels: levels.filter((l) => l.status === 'weak'),
      behind: Boolean(nextBoss && nextBoss.daysLeft <= 7 && readinessPct < 50),
    };
  });
}

export const MAP_THEMES = {
  sticker: { label: 'sticker', bg: '#FFFDD0', path: '#3F292B', unlockAt: 0 },
  pixel: { label: 'pixel', bg: '#E8F0D8', path: '#355E3B', unlockAt: 1 },
  ocean: { label: 'ocean', bg: '#DCEAF5', path: '#004F49', unlockAt: 2 },
  space: { label: 'space', bg: '#2B1E3D', path: '#CDBDFF', unlockAt: 3 },
} as const;
