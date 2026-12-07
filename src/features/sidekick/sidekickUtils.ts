import type {
  CalendarEvent,
  MemoryCategory,
  SidekickChat,
  SidekickMemory,
  SidekickMode,
  TaskItem,
  UserProfile,
} from '../../types';
import { formatDueTimestamp } from '../../lib/date';
import { getNowInTimezone } from '../habits/habitUtils';

export interface SidekickModeMeta {
  id: SidekickMode;
  emoji: string;
  label: string;
  subtitle: string;
  starters: string[];
}

export const SIDEKICK_MODES: Record<SidekickMode, SidekickModeMeta> = {
  study: {
    id: 'study',
    emoji: '📚',
    label: 'study',
    subtitle: 'study mode · explains step by step and quizzes you',
    starters: [
      'make a step-by-step revision plan from my upcoming exams and add tasks',
      'explain BCNF vs 3NF with an example and quiz me',
      'quiz me on my toughest subject right now',
    ],
  },
  career: {
    id: 'career',
    emoji: '💼',
    label: 'career',
    subtitle: 'career mode · internships, resumes, hackathons & interviews',
    starters: [
      'help me plan prep tasks for my next hackathon or interview',
      'how should I frame a college project on my resume?',
      'give me a realistic 2-week internship prep sprint',
    ],
  },
  personal: {
    id: 'personal',
    emoji: '💬',
    label: 'personal',
    subtitle: 'personal mode · warm, supportive check-ins & focus reset',
    starters: [
      "i'm feeling overwhelmed with deadlines — help me triage gently",
      'help me pick just one tiny win for the next 25 minutes',
      'reflect on how my week is going based on my habits & tasks',
    ],
  },
  code: {
    id: 'code',
    emoji: '💻',
    label: 'code',
    subtitle: 'code mode · clean examples, debugging & complexity breakdowns',
    starters: [
      'explain recursion vs dynamic programming with clean code',
      'help me debug why my SQL join or API call is failing',
      'walk me through sliding window with TypeScript/Python code',
    ],
  },
};

export const MEMORY_CATEGORIES: { id: MemoryCategory; label: string; emoji: string }[] = [
  { id: 'branch', label: 'branch', emoji: '🎓' },
  { id: 'year', label: 'year', emoji: '📅' },
  { id: 'goal', label: 'goal', emoji: '🎯' },
  { id: 'preference', label: 'preference', emoji: '✨' },
  { id: 'other', label: 'other', emoji: '📝' },
];

export const INDIAN_HELPLINES = [
  {
    name: 'Tele-MANAS (Govt. of India 24/7)',
    number: '14416 / 1800-891-4416',
    detail: 'Free, confidential 24x7 mental health support across India in 20+ languages.',
  },
  {
    name: 'Kiran Mental Health Helpline',
    number: '1800-599-0019',
    detail: '24/7 national helpline by the Ministry of Social Justice & Empowerment.',
  },
];

export interface GroupedChats {
  today: SidekickChat[];
  thisWeek: SidekickChat[];
  earlier: SidekickChat[];
}

export function groupChatsByDate(chats: SidekickChat[], now = new Date()): GroupedChats {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;

  const grouped: GroupedChats = {
    today: [],
    thisWeek: [],
    earlier: [],
  };

  for (const chat of chats) {
    const ms = chat.updatedAt?.toMillis() ?? chat.createdAt?.toMillis() ?? now.getTime();
    if (ms >= startOfToday) {
      grouped.today.push(chat);
    } else if (ms >= startOfWeek) {
      grouped.thisWeek.push(chat);
    } else {
      grouped.earlier.push(chat);
    }
  }

  return grouped;
}

export function deriveChatTitleAndEmoji(
  firstMessage: string,
  mode: SidekickMode
): { title: string; emoji: string } {
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return {
      title: 'uploaded notes chat',
      emoji: SIDEKICK_MODES[mode].emoji,
    };
  }

  const lower = cleaned.toLowerCase();
  let emoji = SIDEKICK_MODES[mode].emoji;
  if (lower.includes('sos') || lower.includes('rescue') || lower.includes('exam') || lower.includes('haven\'t started')) {
    emoji = '🆘';
  } else if (lower.includes('idea') || lower.includes('brainstorm') || lower.includes('hackathon')) {
    emoji = '💡';
  } else if (lower.includes('resume') || lower.includes('intern')) {
    emoji = '💼';
  } else if (lower.includes('burnt out') || lower.includes('tired') || lower.includes('stress')) {
    emoji = '🫂';
  } else if (lower.includes('debug') || lower.includes('bug') || lower.includes('code') || lower.includes('recursion')) {
    emoji = '💻';
  }

  const short = cleaned.length > 42 ? `${cleaned.slice(0, 40).trim()}…` : cleaned;
  return { title: short, emoji };
}

export interface SidekickContextPayload {
  summaryText: string;
  studentName: string;
  todayDate: string;
  timezone: string;
  streak: number;
  memoryEnabled: boolean;
}

const QUADRANT_PRIORITY: Record<string, number> = {
  q1: 0,
  q2: 1,
  q3: 2,
  q4: 3,
};

function clampWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  return `${words.slice(0, maxWords).join(' ')}…`;
}

function selectNextFiveTasks(tasks: TaskItem[]) {
  return tasks
    .filter((t) => !t.completed)
    .sort((a, b) => {
      const aDue = a.dueAt ? a.dueAt.toMillis() : Number.MAX_SAFE_INTEGER;
      const bDue = b.dueAt ? b.dueAt.toMillis() : Number.MAX_SAFE_INTEGER;
      if (aDue !== bDue) return aDue - bDue;
      return (QUADRANT_PRIORITY[a.quadrant] ?? 9) - (QUADRANT_PRIORITY[b.quadrant] ?? 9);
    })
    .slice(0, 5);
}

function selectNextThreeEvents(events: CalendarEvent[]) {
  const cutoff = Date.now() - 3600000;
  return events
    .filter((e) => e.endAt.toMillis() >= cutoff)
    .sort((a, b) => a.startAt.toMillis() - b.startAt.toMillis())
    .slice(0, 3);
}

export function getPersonalContextFingerprint(params: {
  firstName: string;
  profile: UserProfile | null;
  timezone: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  memories: SidekickMemory[];
}): string {
  const { firstName, profile, timezone, tasks, events, memories } = params;
  const zoned = getNowInTimezone(timezone);
  const topTasks = selectNextFiveTasks(tasks).map(
    (t) => `${t.id}:${t.title}:${t.quadrant}:${t.dueAt ? t.dueAt.toMillis() : 0}`
  );
  const topEvents = selectNextThreeEvents(events).map(
    (e) => `${e.id}:${e.title}:${e.type}:${e.startAt.toMillis()}`
  );
  const memPart =
    profile?.memoryEnabled === false
      ? ['off']
      : memories.slice(0, 12).map((m) => `${m.id}:${m.category}:${m.fact}`);

  return JSON.stringify({
    name: profile?.name || firstName,
    date: zoned.dateKey,
    tz: timezone,
    streak: profile?.currentStreak ?? 0,
    memOn: profile?.memoryEnabled !== false,
    tasks: topTasks,
    events: topEvents,
    mem: memPart,
  });
}

export function buildPersonalContextSummary(params: {
  firstName: string;
  profile: UserProfile | null;
  timezone: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  memories: SidekickMemory[];
}): SidekickContextPayload {
  const { firstName, profile, timezone, tasks, events, memories } = params;

  const zoned = getNowInTimezone(timezone);
  const studentName = (profile?.name || firstName || 'student').slice(0, 50);
  const streak = profile?.currentStreak ?? 0;
  const memoryEnabled = profile?.memoryEnabled !== false;

  const openTasks = selectNextFiveTasks(tasks).map(
    (t) => `[${t.id}] "${t.title.slice(0, 50)}" (${t.quadrant}, ${formatDueTimestamp(t.dueAt)})`
  );

  const upcomingEvents = selectNextThreeEvents(events).map((e) => {
    const label = e.type === 'custom' && e.customTypeLabel ? e.customTypeLabel : e.type;
    const when = e.startAt.toDate().toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    return `"${e.title.slice(0, 45)}" (${label}, ${when})`;
  });

  const memoryItems = memoryEnabled
    ? memories.slice(0, 8).map((m) => `[${m.category}] ${m.fact.slice(0, 80)}`)
    : [];

  const summaryText = clampWords(
    [
      `Student: ${studentName} | Today: ${zoned.dateKey} (${timezone}) | Streak: ${streak}d`,
      `Next 5 tasks: ${openTasks.length > 0 ? openTasks.join('; ') : 'none'}`,
      `Next 3 events: ${upcomingEvents.length > 0 ? upcomingEvents.join('; ') : 'none'}`,
      `Memories: ${
        !memoryEnabled ? 'off' : memoryItems.length > 0 ? memoryItems.join('; ') : 'none'
      }`,
    ].join('\n'),
    150
  );

  return {
    summaryText,
    studentName,
    todayDate: zoned.dateKey,
    timezone,
    streak,
    memoryEnabled,
  };
}

export async function consumeSseResponse(
  response: Response,
  handlers: {
    onMeta?: (payload: { isSafetyNotice?: boolean }) => void;
    onDelta?: (text: string) => void;
    onToolCalls?: (calls: Array<{ id?: string; name: string; args: Record<string, unknown> }>) => void;
    onDone?: (payload: { isSafetyNotice?: boolean }) => void;
    onError?: (message: string) => void;
  }
): Promise<void> {
  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchBlock = (rawBlock: string) => {
    const lines = rawBlock.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.replace(/\r$/, '');
      if (line.startsWith('event:')) {
        eventName = line.slice('event:'.length).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice('data:'.length).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawJson = dataLines.join('\n');
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawJson) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'meta') {
      handlers.onMeta?.({ isSafetyNotice: Boolean(parsed.isSafetyNotice) });
    } else if (eventName === 'delta' && typeof parsed.text === 'string') {
      handlers.onDelta?.(parsed.text);
    } else if (eventName === 'tool_calls' && Array.isArray(parsed.calls)) {
      handlers.onToolCalls?.(
        parsed.calls as Array<{ id?: string; name: string; args: Record<string, unknown> }>
      );
    } else if (eventName === 'done') {
      handlers.onDone?.({ isSafetyNotice: Boolean(parsed.isSafetyNotice) });
    } else if (eventName === 'error') {
      handlers.onError?.(
        typeof parsed.error === 'string' ? parsed.error : 'Sidekick encountered a streaming error.'
      );
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sepIdx = buffer.indexOf('\n\n');
    while (sepIdx !== -1) {
      const block = buffer.slice(0, sepIdx);
      buffer = buffer.slice(sepIdx + 2);
      if (block.trim()) {
        dispatchBlock(block);
      }
      sepIdx = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    dispatchBlock(buffer);
  }
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}
