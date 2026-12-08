import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { trackEvent } from '../../lib/analytics';
import { auth, db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { fromDateTimeInputs } from '../../lib/date';
import {
  QUADRANTS,
  type CalendarEvent,
  type CalendarEventType,
  type FocusMode,
  type Habit,
  type HabitLog,
  type MemoryCategory,
  type Quadrant,
  type SidekickActionRecord,
  type SidekickAttachmentMeta,
  type SidekickChat,
  type SidekickMemory,
  type SidekickMessage,
  type SidekickMode,
  type TaskItem,
  type TimetableSlot,
  type UserProfile,
} from '../../types';
import type { CalendarEventInput } from '../calendar/useEvents';
import type { HabitInput } from '../habits/useHabits';
import type { TaskInput } from '../todos/useTasks';
import {
  buildPersonalContextSummary,
  consumeSseResponse,
  deriveChatTitleAndEmoji,
  getPersonalContextFingerprint,
  type SidekickContextPayload,
} from './sidekickUtils';
import { sanitizeAiErrorMessage, VOICE_UNAVAILABLE_MESSAGE } from '../../lib/aiErrors';

const CONTEXT_CACHE_TTL_MS = 10 * 60 * 1000;

interface FailedSidekickRequest {
  targetChatId: string | null;
  activeMode: SidekickMode;
  attachment: PendingAttachment | null;
  cleanText: string;
  historyForApi: Array<{ role: 'user' | 'model'; text: string }> | null;
  userMessageSaved: boolean;
}

export interface PendingAttachment {
  name: string;
  mimeType: string;
  kind: 'image' | 'pdf';
  dataBase64: string;
}

interface UseSidekickParams {
  firstName: string;
  profile: UserProfile | null;
  timezone: string;
  tasks: TaskItem[];
  events: CalendarEvent[];
  habits: Habit[];
  habitLogs: HabitLog[];
  timetableSlots: TimetableSlot[];
  addTask: (input: TaskInput) => Promise<string | null>;
  toggleTask: (task: TaskItem) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  addEvent: (input: CalendarEventInput) => Promise<string | null>;
  deleteEvent: (eventId: string) => Promise<void>;
  addHabit: (input: HabitInput) => Promise<string | null>;
  deleteHabit: (habitId: string) => Promise<void>;
  launchFocus: (params: {
    mode: FocusMode;
    minutes: number;
    taskId: string | null;
  }) => void;
  stopFocus: () => Promise<void>;
}

const VALID_EVENT_TYPES = new Set<CalendarEventType>([
  'exam',
  'hackathon',
  'quiz',
  'tech_event',
  'function',
  'custom',
]);

const VALID_MEMORY_CATS = new Set<MemoryCategory>([
  'branch',
  'year',
  'goal',
  'preference',
  'other',
]);

function makeActionId(): string {
  return `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function useSidekick(params: UseSidekickParams) {
  const {
    firstName,
    profile,
    timezone,
    tasks,
    events,
    habits,
    habitLogs,
    timetableSlots,
    addTask,
    toggleTask,
    deleteTask,
    addEvent,
    deleteEvent,
    addHabit,
    deleteHabit,
    launchFocus,
    stopFocus,
  } = params;

  const uid = auth.currentUser?.uid ?? null;

  const [chats, setChats] = useState<SidekickChat[]>([]);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [mode, setMode] = useState<SidekickMode>('study');
  const [messages, setMessages] = useState<SidekickMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [memories, setMemories] = useState<SidekickMemory[]>([]);
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingSafety, setStreamingSafety] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const userStartedNewRef = useRef(false);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastFailedRequestRef = useRef<FailedSidekickRequest | null>(null);
  const contextCacheRef = useRef<{
    fingerprint: string;
    builtAtMs: number;
    payload: SidekickContextPayload;
  } | null>(null);

  // Listen to chats list
  useEffect(() => {
    if (!uid) {
      setChats([]);
      setChatsLoading(false);
      return;
    }
    setChatsLoading(true);
    const path = `users/${uid}/chats`;
    const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(40));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SidekickChat[] = snap.docs.map((d) => {
          const data = d.data();
          const m = data.mode;
          const chatMode: SidekickMode =
            m === 'study' || m === 'career' || m === 'personal' || m === 'code'
              ? m
              : 'study';
          return {
            id: d.id,
            title: typeof data.title === 'string' ? data.title : 'chat',
            emoji: typeof data.emoji === 'string' ? data.emoji : '🤖',
            mode: chatMode,
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setChats(list);
        setChatsLoading(false);
        setActiveChatId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          if (!userStartedNewRef.current && list.length > 0) {
            return list[0].id;
          }
          return null;
        });
      },
      (err) => {
        setChatsLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [uid]);

  // Listen to active chat messages
  useEffect(() => {
    if (!uid || !activeChatId) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }
    setMessagesLoading(true);
    const path = `users/${uid}/chats/${activeChatId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: SidekickMessage[] = snap.docs.map((d) => {
          const data = d.data();
          const m = data.mode;
          const msgMode: SidekickMode =
            m === 'study' || m === 'career' || m === 'personal' || m === 'code'
              ? m
              : 'study';
          return {
            id: d.id,
            role: data.role === 'assistant' ? 'assistant' : 'user',
            content: typeof data.content === 'string' ? data.content : '',
            mode: msgMode,
            attachment:
              data.attachment && typeof data.attachment === 'object'
                ? (data.attachment as SidekickAttachmentMeta)
                : null,
            actions: Array.isArray(data.actions)
              ? (data.actions as SidekickActionRecord[])
              : [],
            isSafetyNotice: Boolean(data.isSafetyNotice),
            createdAt: data.createdAt ?? null,
          };
        });
        setMessages(list);
        setMessagesLoading(false);
      },
      (err) => {
        setMessagesLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [uid, activeChatId]);

  // Listen to saved memories concurrently alongside tasks, events, and habits
  useEffect(() => {
    if (!uid) {
      setMemories([]);
      return;
    }
    const path = `users/${uid}/memory`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMemories(
          snap.docs.map((d) => {
            const data = d.data();
            const cat = VALID_MEMORY_CATS.has(data.category)
              ? (data.category as MemoryCategory)
              : 'other';
            return {
              id: d.id,
              fact: typeof data.fact === 'string' ? data.fact : '',
              category: cat,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [uid]);

  const loadWorkspaceSnapshotParallel = useCallback(async (targetUid: string) => {
    const tasksQ = query(collection(db, `users/${targetUid}/tasks`), orderBy('order', 'asc'), limit(50));
    const eventsQ = query(collection(db, `users/${targetUid}/events`), orderBy('startAt', 'asc'), limit(30));
    const habitsQ = query(collection(db, `users/${targetUid}/habits`), orderBy('createdAt', 'asc'), limit(50));
    const memoriesQ = query(collection(db, `users/${targetUid}/memory`), orderBy('createdAt', 'desc'), limit(30));

    const [tasksSnap, eventsSnap, _habitsSnap, memoriesSnap] = await Promise.all([
      getDocs(tasksQ),
      getDocs(eventsQ),
      getDocs(habitsQ),
      getDocs(memoriesQ),
    ]);

    const freshTasks: TaskItem[] = tasksSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: typeof data.title === 'string' ? data.title : '',
        quadrant: (data.quadrant as Quadrant) || 'q1',
        font: data.font || 'Bricolage Grotesque',
        color: data.color || '#3F292B',
        dueAt: data.dueAt ?? null,
        futureNote: typeof data.futureNote === 'string' ? data.futureNote : null,
        completed: Boolean(data.completed),
        completedAt: data.completedAt ?? null,
        snoozeCount: typeof data.snoozeCount === 'number' ? data.snoozeCount : 0,
        order: typeof data.order === 'number' ? data.order : 0,
        source: data.source || 'manual',
        externalId: data.externalId ?? null,
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    });

    const freshEvents: CalendarEvent[] = eventsSnap.docs.map((d) => {
      const data = d.data();
      const startAt = data.startAt instanceof Timestamp ? data.startAt : Timestamp.now();
      const endAt = data.endAt instanceof Timestamp ? data.endAt : startAt;
      return {
        id: d.id,
        title: typeof data.title === 'string' ? data.title : '',
        type: (data.type as CalendarEventType) || 'custom',
        customTypeLabel: typeof data.customTypeLabel === 'string' ? data.customTypeLabel : null,
        startAt,
        endAt,
        regDeadline: data.regDeadline instanceof Timestamp ? data.regDeadline : null,
        venueOrLink: typeof data.venueOrLink === 'string' ? data.venueOrLink : null,
        notes: typeof data.notes === 'string' ? data.notes : null,
        outcome: data.outcome || 'none',
        outcomeNotes: typeof data.outcomeNotes === 'string' ? data.outcomeNotes : null,
        certificateUrl: typeof data.certificateUrl === 'string' ? data.certificateUrl : null,
        certificateName: typeof data.certificateName === 'string' ? data.certificateName : null,
        source: data.source || 'manual',
        externalId: typeof data.externalId === 'string' ? data.externalId : null,
        googleEventId: typeof data.googleEventId === 'string' ? data.googleEventId : null,
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    });

    const freshMemories: SidekickMemory[] = memoriesSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        fact: typeof data.fact === 'string' ? data.fact : '',
        category: VALID_MEMORY_CATS.has(data.category) ? (data.category as MemoryCategory) : 'other',
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null,
      };
    });

    return { freshTasks, freshEvents, freshMemories };
  }, []);

  const getCachedContextSummary = useCallback(async (): Promise<SidekickContextPayload> => {
    const now = Date.now();
    const fingerprint = getPersonalContextFingerprint({
      firstName,
      profile,
      timezone,
      tasks,
      events,
      memories,
    });

    const cached = contextCacheRef.current;
    if (
      cached &&
      cached.fingerprint === fingerprint &&
      now - cached.builtAtMs < CONTEXT_CACHE_TTL_MS
    ) {
      return cached.payload;
    }

    let sourceTasks = tasks;
    let sourceEvents = events;
    let sourceMemories = memories;

    // If the cache TTL expired (10+ min) and we have an authenticated user, refresh snapshot in parallel
    if (uid && cached && now - cached.builtAtMs >= CONTEXT_CACHE_TTL_MS) {
      try {
        const fresh = await loadWorkspaceSnapshotParallel(uid);
        sourceTasks = fresh.freshTasks;
        sourceEvents = fresh.freshEvents;
        sourceMemories = fresh.freshMemories;
      } catch {
        // Fall back to already-live listener data if offline
      }
    }

    const refreshedFingerprint = getPersonalContextFingerprint({
      firstName,
      profile,
      timezone,
      tasks: sourceTasks,
      events: sourceEvents,
      memories: sourceMemories,
    });

    const payload = buildPersonalContextSummary({
      firstName,
      profile,
      timezone,
      tasks: sourceTasks,
      events: sourceEvents,
      memories: sourceMemories,
    });

    contextCacheRef.current = {
      fingerprint: refreshedFingerprint,
      builtAtMs: now,
      payload,
    };

    return payload;
  }, [
    uid,
    firstName,
    profile,
    timezone,
    tasks,
    events,
    memories,
    loadWorkspaceSnapshotParallel,
  ]);

  // Keep cached summary warm whenever user data updates
  useEffect(() => {
    if (!uid) {
      contextCacheRef.current = null;
      return;
    }
    const fingerprint = getPersonalContextFingerprint({
      firstName,
      profile,
      timezone,
      tasks,
      events,
      memories,
    });
    const now = Date.now();
    const cached = contextCacheRef.current;
    if (!cached || cached.fingerprint !== fingerprint || now - cached.builtAtMs >= CONTEXT_CACHE_TTL_MS) {
      contextCacheRef.current = {
        fingerprint,
        builtAtMs: now,
        payload: buildPersonalContextSummary({
          firstName,
          profile,
          timezone,
          tasks,
          events,
          memories,
        }),
      };
    }
  }, [uid, firstName, profile, timezone, tasks, events, memories]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId]
  );

  // Sync local mode chip when selecting a saved chat
  useEffect(() => {
    if (activeChat) {
      setMode(activeChat.mode);
    }
  }, [activeChat?.id, activeChat?.mode]);

  const startNewChat = useCallback((initialMode?: SidekickMode) => {
    userStartedNewRef.current = true;
    setActiveChatId(null);
    setMessages([]);
    setErrorMessage(null);
    setCanRetry(false);
    lastFailedRequestRef.current = null;
    if (initialMode) {
      setMode(initialMode);
    }
  }, []);

  const selectChat = useCallback(
    (chatId: string) => {
      userStartedNewRef.current = false;
      setActiveChatId(chatId);
      setErrorMessage(null);
      setCanRetry(false);
      lastFailedRequestRef.current = null;
      const found = chats.find((c) => c.id === chatId);
      if (found) setMode(found.mode);
    },
    [chats]
  );

  const changeMode = useCallback(
    async (nextMode: SidekickMode) => {
      setMode(nextMode);
      if (!uid || !activeChatId) return;
      const path = `users/${uid}/chats/${activeChatId}`;
      try {
        await updateDoc(doc(db, path), {
          mode: nextMode,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, activeChatId]
  );

  const deleteChat = useCallback(
    async (chatId: string) => {
      if (!uid) return;
      const path = `users/${uid}/chats/${chatId}`;
      try {
        await deleteDoc(doc(db, path));
        if (activeChatId === chatId) {
          userStartedNewRef.current = true;
          setActiveChatId(null);
          setMessages([]);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, activeChatId]
  );

  const addMemory = useCallback(
    async (fact: string, category: MemoryCategory): Promise<string | null> => {
      if (!uid) return null;
      const trimmed = fact.trim().slice(0, 240);
      if (!trimmed) return null;
      const duplicate = memories.find(
        (m) => m.fact.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (duplicate) return duplicate.id;
      const path = `users/${uid}/memory`;
      try {
        const refDoc = await addDoc(collection(db, path), {
          fact: trimmed,
          category,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        return null;
      }
    },
    [uid, memories]
  );

  const updateMemory = useCallback(
    async (memoryId: string, fact: string, category: MemoryCategory) => {
      if (!uid) return;
      const trimmed = fact.trim().slice(0, 240);
      if (!trimmed) return;
      const path = `users/${uid}/memory/${memoryId}`;
      try {
        await updateDoc(doc(db, path), {
          fact: trimmed,
          category,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteMemory = useCallback(
    async (memoryId: string) => {
      if (!uid) return;
      const path = `users/${uid}/memory/${memoryId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const toggleVoiceOutput = useCallback(() => {
    setVoiceNotice(null);
    setVoiceOutputEnabled((prev) => !prev);
  }, []);

  const dismissVoiceNotice = useCallback(() => {
    setVoiceNotice(null);
  }, []);

  const speakText = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setVoiceNotice(null);
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/sidekick/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ text: clean }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
        voiceUnavailable?: boolean;
      };
      if (!res.ok || !data.audioBase64) {
        setVoiceOutputEnabled(false);
        setVoiceNotice(
          data.error
            ? sanitizeAiErrorMessage(data.error, VOICE_UNAVAILABLE_MESSAGE)
            : VOICE_UNAVAILABLE_MESSAGE
        );
        return;
      }
      const audio = new Audio(
        `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`
      );
      activeAudioRef.current = audio;
      await audio.play();
    } catch {
      setVoiceOutputEnabled(false);
      setVoiceNotice(VOICE_UNAVAILABLE_MESSAGE);
    }
  }, []);

  const executeToolCall = useCallback(
    async (call: {
      id?: string;
      name: string;
      args: Record<string, unknown>;
    }): Promise<SidekickActionRecord | null> => {
      if (call.name === 'create_tasks') {
        const rawTasks = Array.isArray(call.args.tasks) ? call.args.tasks.slice(0, 10) : [];
        const quadrantsUsed: Quadrant[] = [];

        const createdResults = await Promise.all(
          rawTasks.map(async (item) => {
            const t = item as {
              title?: unknown;
              quadrant?: unknown;
              dueDate?: unknown;
              dueTime?: unknown;
            };
            const title = typeof t.title === 'string' ? t.title.trim().slice(0, 200) : '';
            if (!title) return null;
            const q: Quadrant =
              t.quadrant === 'q1' || t.quadrant === 'q2' || t.quadrant === 'q3' || t.quadrant === 'q4'
                ? t.quadrant
                : 'q2';
            const dueAt =
              typeof t.dueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate)
                ? fromDateTimeInputs(
                    t.dueDate,
                    typeof t.dueTime === 'string' ? t.dueTime : ''
                  )
                : null;

            const id = await addTask({
              title,
              quadrant: q,
              font: 'Bricolage Grotesque',
              color: q === 'q1' ? '#670626' : q === 'q2' ? '#004F49' : '#3F292B',
              dueAt,
              futureNote: null,
              source: 'sidekick',
            });
            return id ? { id, quadrant: q } : null;
          })
        );

        const createdIds: string[] = [];
        for (const res of createdResults) {
          if (res) {
            createdIds.push(res.id);
            quadrantsUsed.push(res.quadrant);
          }
        }

        if (createdIds.length === 0) return null;
        const primaryQ = quadrantsUsed[0] ?? 'q2';
        const qMeta = QUADRANTS[primaryQ];
        const label =
          createdIds.length === 1
            ? `added 1 task to ${qMeta.emoji} ${qMeta.label}`
            : `added ${createdIds.length} tasks to ${qMeta.emoji} ${qMeta.label}`;
        return {
          id: makeActionId(),
          type: 'create_tasks',
          label,
          undone: false,
          createdIds,
        };
      }

      if (call.name === 'complete_task') {
        const taskId = typeof call.args.taskId === 'string' ? call.args.taskId : '';
        const taskTitle = typeof call.args.taskTitle === 'string' ? call.args.taskTitle : '';
        const matched =
          tasks.find((t) => t.id === taskId && !t.completed) ??
          tasks.find(
            (t) =>
              !t.completed &&
              taskTitle &&
              t.title.toLowerCase().includes(taskTitle.toLowerCase())
          );
        if (!matched) return null;
        await toggleTask(matched);
        return {
          id: makeActionId(),
          type: 'complete_task',
          label: `checked off "${matched.title}"`,
          undone: false,
          createdIds: [],
          targetId: matched.id,
        };
      }

      if (call.name === 'add_event') {
        const title = typeof call.args.title === 'string' ? call.args.title.trim() : '';
        const date = typeof call.args.date === 'string' ? call.args.date.trim() : '';
        if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
        const startTime =
          typeof call.args.startTime === 'string' && /^\d{2}:\d{2}$/.test(call.args.startTime)
            ? call.args.startTime
            : '10:00';
        const endTime =
          typeof call.args.endTime === 'string' && /^\d{2}:\d{2}$/.test(call.args.endTime)
            ? call.args.endTime
            : '11:30';
        const evType: CalendarEventType = VALID_EVENT_TYPES.has(
          call.args.type as CalendarEventType
        )
          ? (call.args.type as CalendarEventType)
          : 'custom';
        const startAt = fromDateTimeInputs(date, startTime) ?? Timestamp.now();
        let endAt = fromDateTimeInputs(date, endTime) ?? startAt;
        if (endAt.toMillis() <= startAt.toMillis()) {
          endAt = Timestamp.fromMillis(startAt.toMillis() + 60 * 60 * 1000);
        }
        const regDeadline =
          typeof call.args.regDeadlineDate === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(call.args.regDeadlineDate)
            ? fromDateTimeInputs(call.args.regDeadlineDate, '23:59')
            : null;

        const id = await addEvent({
          title,
          type: evType,
          customTypeLabel: null,
          startAt,
          endAt,
          regDeadline,
          venueOrLink:
            typeof call.args.venueOrLink === 'string' ? call.args.venueOrLink : null,
          notes: typeof call.args.notes === 'string' ? call.args.notes : null,
          source: 'manual',
        });
        if (!id) return null;
        return {
          id: makeActionId(),
          type: 'add_event',
          label: `added event "${title}" on ${date}`,
          undone: false,
          createdIds: [id],
        };
      }

      if (call.name === 'add_habit') {
        const name = typeof call.args.name === 'string' ? call.args.name.trim() : '';
        if (!name) return null;
        const emoji =
          typeof call.args.emoji === 'string' && call.args.emoji.trim()
            ? call.args.emoji.trim().slice(0, 16)
            : '✨';
        const reminderTime =
          typeof call.args.reminderTime === 'string' &&
          /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(call.args.reminderTime)
            ? call.args.reminderTime
            : null;
        const rawDays = Array.isArray(call.args.days)
          ? call.args.days.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
          : [0, 1, 2, 3, 4, 5, 6];
        const days = rawDays.length > 0 ? rawDays : [0, 1, 2, 3, 4, 5, 6];

        const id = await addHabit({
          name,
          emoji,
          reminderTime,
          days,
        });
        if (!id) return null;
        return {
          id: makeActionId(),
          type: 'add_habit',
          label: `added habit ${emoji} "${name}"`,
          undone: false,
          createdIds: [id],
        };
      }

      if (call.name === 'start_focus_session') {
        const minutes = Math.max(5, Math.min(120, Math.round(Number(call.args.minutes) || 25)));
        const focusMode: FocusMode = call.args.mode === 'stopwatch' ? 'stopwatch' : 'timer';
        const taskId = typeof call.args.taskId === 'string' ? call.args.taskId : null;
        const taskTitle = typeof call.args.taskTitle === 'string' ? call.args.taskTitle : null;
        launchFocus({ mode: focusMode, minutes, taskId });
        return {
          id: makeActionId(),
          type: 'start_focus',
          label:
            focusMode === 'stopwatch'
              ? `started focus stopwatch${taskTitle ? ` for "${taskTitle}"` : ''}`
              : `started ${minutes}-min focus timer${taskTitle ? ` for "${taskTitle}"` : ''}`,
          undone: false,
          createdIds: [],
        };
      }

      if (call.name === 'save_memory' && profile?.memoryEnabled !== false) {
        const fact = typeof call.args.fact === 'string' ? call.args.fact.trim() : '';
        if (!fact) return null;
        const category = VALID_MEMORY_CATS.has(call.args.category as MemoryCategory)
          ? (call.args.category as MemoryCategory)
          : 'other';
        const id = await addMemory(fact, category);
        if (!id) return null;
        return {
          id: makeActionId(),
          type: 'save_memory',
          label: `remembered: "${fact}"`,
          undone: false,
          createdIds: [id],
        };
      }

      return null;
    },
    [addTask, tasks, toggleTask, addEvent, addHabit, launchFocus, profile?.memoryEnabled, addMemory]
  );

  const runChatCompletion = useCallback(
    async (request: {
      targetChatId: string;
      activeMode: SidekickMode;
      attachment: PendingAttachment | null;
      historyForApi: Array<{ role: 'user' | 'model'; text: string }>;
      preFetchedIdToken?: string;
    }) => {
      if (!uid) return;
      const msgPath = `users/${uid}/chats/${request.targetChatId}/messages`;

      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('Please sign in first.');

      const [contextSummary, idToken] = await Promise.all([
        getCachedContextSummary(),
        request.preFetchedIdToken ? Promise.resolve(request.preFetchedIdToken) : currentUser.getIdToken(),
      ]);

      const res = await fetch('/api/sidekick/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          messages: request.historyForApi.slice(-10),
          mode: request.activeMode,
          attachment: request.attachment
            ? {
                name: request.attachment.name,
                mimeType: request.attachment.mimeType,
                dataBase64: request.attachment.dataBase64,
              }
            : null,
          contextSummary,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(sanitizeAiErrorMessage(errJson.error));
      }

      let finalReply = '';
      let finalSafety = false;
      const collectedCalls: Array<{
        id?: string;
        name: string;
        args: Record<string, unknown>;
      }> = [];
      let streamError: string | null = null;

      await consumeSseResponse(res, {
        onMeta: (meta) => {
          if (meta.isSafetyNotice) {
            finalSafety = true;
            setStreamingSafety(true);
          }
        },
        onDelta: (delta) => {
          finalReply += delta;
          setStreamingText(finalReply);
        },
        onToolCalls: (calls) => {
          collectedCalls.push(...calls);
        },
        onDone: (doneMeta) => {
          if (doneMeta.isSafetyNotice) finalSafety = true;
        },
        onError: (msg) => {
          streamError = msg;
        },
      });

      if (streamError && !finalReply) {
        throw new Error(sanitizeAiErrorMessage(streamError));
      }

      const assistantContent =
        finalReply.trim() ||
        (collectedCalls.length > 0 ? 'on it — saving that to your workspace ✨' : '');

      // Show reply text first, before executing Firestore tool writes or TTS
      const assistantMsgRef = await addDoc(collection(db, msgPath), {
        role: 'assistant',
        content: assistantContent.slice(0, 20000),
        mode: request.activeMode,
        attachment: null,
        actions: [],
        isSafetyNotice: finalSafety,
        createdAt: serverTimestamp(),
      });

      // Clear streaming placeholder right after reply message is posted
      setSending(false);
      setStreamingText('');
      setStreamingSafety(false);

      // Voice only when enabled, and strictly after the reply text is shown
      if (voiceOutputEnabled && assistantContent) {
        void speakText(assistantContent);
      }

      // Execute Firestore writes in parallel after reply is visible, then attach action cards
      const chatRef = doc(db, `users/${uid}/chats/${request.targetChatId}`);
      if (collectedCalls.length > 0) {
        const [actionResults] = await Promise.all([
          Promise.all(collectedCalls.map((call) => executeToolCall(call))),
          updateDoc(chatRef, { updatedAt: serverTimestamp() }),
        ]);
        const executedActions = actionResults.filter(
          (a): a is SidekickActionRecord => a !== null
        );
        if (executedActions.length > 0) {
          await updateDoc(assistantMsgRef, { actions: executedActions });
        }
      } else {
        await updateDoc(chatRef, { updatedAt: serverTimestamp() });
      }
    },
    [
      uid,
      getCachedContextSummary,
      executeToolCall,
      voiceOutputEnabled,
      speakText,
    ]
  );

  const sendMessage = useCallback(
    async (payload: {
      text: string;
      attachment?: PendingAttachment | null;
      modeOverride?: SidekickMode;
      forceNewChat?: boolean;
    }) => {
      if (!uid || sending) return;
      const cleanText = payload.text.trim();
      const attachment = payload.attachment ?? null;
      if (!cleanText && !attachment) return;

      const currentUser = auth.currentUser;
      if (!currentUser) return;
      void trackEvent('sidekick_message');

      const activeMode = payload.modeOverride ?? mode;
      if (payload.modeOverride) setMode(payload.modeOverride);

      setErrorMessage(null);
      setCanRetry(false);
      lastFailedRequestRef.current = null;
      setSending(true);
      setStreamingText('');
      setStreamingSafety(false);

      const isNewChat = payload.forceNewChat || !activeChatId;
      const chatRef = isNewChat
        ? doc(collection(db, `users/${uid}/chats`))
        : doc(db, `users/${uid}/chats/${activeChatId}`);
      const targetChatId = chatRef.id;

      if (isNewChat) {
        userStartedNewRef.current = false;
        setActiveChatId(targetChatId);
      }

      let userMessageSaved = false;
      const baseMessages = payload.forceNewChat ? [] : messages;
      const historyForApi = [
        ...baseMessages.slice(-9).map((m) => ({
          role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
          text: m.content,
        })),
        {
          role: 'user' as const,
          text: cleanText,
        },
      ].slice(-10);

      try {
        const attachmentMeta: SidekickAttachmentMeta | null = attachment
          ? {
              name: attachment.name,
              mimeType: attachment.mimeType,
              kind: attachment.kind,
            }
          : null;

        const chatWritePromise = isNewChat
          ? (() => {
              const { title, emoji } = deriveChatTitleAndEmoji(cleanText, activeMode);
              return setDoc(chatRef, {
                title,
                emoji,
                mode: activeMode,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            })()
          : updateDoc(chatRef, {
              mode: activeMode,
              updatedAt: serverTimestamp(),
            });

        const msgPath = `users/${uid}/chats/${targetChatId}/messages`;
        const userMsgWritePromise = addDoc(collection(db, msgPath), {
          role: 'user',
          content: cleanText,
          mode: activeMode,
          attachment: attachmentMeta,
          actions: [],
          isSafetyNotice: false,
          createdAt: serverTimestamp(),
        }).then(() => {
          userMessageSaved = true;
        });

        // Overlap token fetch + Firestore chat/user message persistence
        const [idToken] = await Promise.all([
          currentUser.getIdToken(),
          chatWritePromise,
        ]);

        const [, completionResult] = await Promise.allSettled([
          userMsgWritePromise,
          runChatCompletion({
            targetChatId,
            activeMode,
            attachment,
            historyForApi,
            preFetchedIdToken: idToken,
          }),
        ]);

        if (completionResult.status === 'rejected') {
          throw completionResult.reason;
        }
      } catch (err) {
        lastFailedRequestRef.current = {
          targetChatId,
          activeMode,
          attachment,
          cleanText,
          historyForApi,
          userMessageSaved,
        };
        setCanRetry(true);
        setErrorMessage(sanitizeAiErrorMessage(err));
      } finally {
        setSending(false);
        setStreamingText('');
        setStreamingSafety(false);
      }
    },
    [uid, sending, mode, activeChatId, messages, runChatCompletion]
  );

  const retryLastMessage = useCallback(async () => {
    if (!uid || sending) return;
    const failed = lastFailedRequestRef.current;
    if (!failed) return;

    if (!failed.userMessageSaved || !failed.targetChatId || !failed.historyForApi) {
      await sendMessage({
        text: failed.cleanText,
        attachment: failed.attachment,
        modeOverride: failed.activeMode,
      });
      return;
    }

    setErrorMessage(null);
    setCanRetry(false);
    setSending(true);
    setStreamingText('');
    setStreamingSafety(false);

    try {
      await runChatCompletion({
        targetChatId: failed.targetChatId,
        activeMode: failed.activeMode,
        attachment: failed.attachment,
        historyForApi: failed.historyForApi,
      });
      lastFailedRequestRef.current = null;
    } catch (err) {
      lastFailedRequestRef.current = failed;
      setCanRetry(true);
      setErrorMessage(sanitizeAiErrorMessage(err));
    } finally {
      setSending(false);
      setStreamingText('');
      setStreamingSafety(false);
    }
  }, [uid, sending, runChatCompletion, sendMessage]);

  const undoAction = useCallback(
    async (messageId: string, actionId: string) => {
      if (!uid || !activeChatId) return;
      const msg = messages.find((m) => m.id === messageId);
      if (!msg) return;
      const target = msg.actions.find((a) => a.id === actionId);
      if (!target || target.undone) return;

      if (target.type === 'create_tasks') {
        await Promise.all(target.createdIds.map((tid) => deleteTask(tid)));
      } else if (target.type === 'complete_task' && target.targetId) {
        const task = tasks.find((t) => t.id === target.targetId);
        if (task && task.completed) {
          await toggleTask(task);
        }
      } else if (target.type === 'add_event') {
        await Promise.all(target.createdIds.map((eid) => deleteEvent(eid)));
      } else if (target.type === 'add_habit') {
        await Promise.all(target.createdIds.map((hid) => deleteHabit(hid)));
      } else if (target.type === 'start_focus') {
        await stopFocus();
      } else if (target.type === 'save_memory') {
        await Promise.all(target.createdIds.map((mid) => deleteMemory(mid)));
      }

      const nextActions = msg.actions.map((a) =>
        a.id === actionId ? { ...a, undone: true } : a
      );
      const path = `users/${uid}/chats/${activeChatId}/messages/${messageId}`;
      try {
        await updateDoc(doc(db, path), {
          actions: nextActions,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [
      uid,
      activeChatId,
      messages,
      deleteTask,
      tasks,
      toggleTask,
      deleteEvent,
      deleteHabit,
      stopFocus,
      deleteMemory,
    ]
  );

  return {
    chats,
    chatsLoading,
    activeChatId,
    activeChat,
    mode,
    messages,
    messagesLoading,
    memories,
    memoryEnabled: profile?.memoryEnabled !== false,
    sending,
    streamingText,
    streamingSafety,
    errorMessage,
    canRetry,
    voiceOutputEnabled,
    setVoiceOutputEnabled,
    toggleVoiceOutput,
    voiceNotice,
    dismissVoiceNotice,
    startNewChat,
    selectChat,
    changeMode,
    deleteChat,
    sendMessage,
    retryLastMessage,
    undoAction,
    addMemory,
    updateMemory,
    deleteMemory,
    speakText,
  };
}
