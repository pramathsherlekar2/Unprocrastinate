import type {
  CalendarEvent,
  Habit,
  HabitLog,
  MemoryCategory,
  SidekickChat,
  SidekickMemory,
  SidekickMode,
  TaskItem,
  TimetableSlot,
  UserProfile,
} from '../../types';
import { formatDueTimestamp } from '../../lib/date';
import { getNowInTimezone } from '../habits/habitUtils';
import { computeDayAvailability } from '../timetable/timetableUtils';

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

export function buildPersonalContextSummary(params: {
  firstName: string;
  profile: UserProfile | null;
  timezone: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  habits: Habit[];
  habitLogs: HabitLog[];
  timetableSlots: TimetableSlot[];
  memories: SidekickMemory[];
}) {
  const {
    firstName,
    profile,
    timezone,
    tasks,
    events,
    habits,
    habitLogs,
    timetableSlots,
    memories,
  } = params;

  const zoned = getNowInTimezone(timezone);
  const tomorrowDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const tomorrowAvail = computeDayAvailability(timetableSlots, tomorrowDate.getDay());
  const todayAvail = computeDayAvailability(timetableSlots, zoned.weekday);

  const openTasks = tasks
    .filter((t) => !t.completed)
    .slice(0, 25)
    .map((t) => ({
      id: t.id,
      title: t.title,
      quadrant: t.quadrant,
      dueLabel: formatDueTimestamp(t.dueAt),
    }));

  const cutoff = Date.now() - 3600000;
  const upcomingEvents = events
    .filter((e) => e.endAt.toMillis() >= cutoff)
    .slice(0, 12)
    .map((e) => ({
      title: e.title,
      type: e.type === 'custom' && e.customTypeLabel ? e.customTypeLabel : e.type,
      dateLabel: e.startAt.toDate().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }),
    }));

  const todayDoneSet = new Set(
    habitLogs.filter((l) => l.date === zoned.dateKey && l.done).map((l) => l.habitId)
  );
  const todayHabits = habits
    .filter((h) => !h.archived && h.days.includes(zoned.weekday))
    .slice(0, 15)
    .map((h) => ({
      name: h.name,
      emoji: h.emoji,
      done: todayDoneSet.has(h.id),
    }));

  return {
    studentName: profile?.name || firstName,
    todayDate: zoned.dateKey,
    timezone,
    streak: profile?.currentStreak ?? 0,
    level: profile?.level ?? 0,
    xp: profile?.xp ?? 0,
    memoryEnabled: profile?.memoryEnabled !== false,
    freeHoursToday:
      timetableSlots.length > 0
        ? `${todayAvail.freeHoursLabel} (${todayAvail.freeWindows.join(', ')})`
        : 'no timetable entered yet',
    freeHoursTomorrow:
      timetableSlots.length > 0
        ? `${tomorrowAvail.freeHoursLabel} (${tomorrowAvail.freeWindows.join(', ')})`
        : 'no timetable entered yet',
    openTasks,
    upcomingEvents,
    todayHabits,
    memories: memories.slice(0, 20).map((m) => ({
      category: m.category,
      fact: m.fact,
    })),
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
