import { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { trackEvent } from '../../lib/analytics';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';
import {
  TASK_XP_BY_QUADRANT,
  type ClassroomSyncCandidate,
  type Quadrant,
  type SnoozeOption,
  type StuckReason,
  type TaskColor,
  type TaskFont,
  type TaskGroupRole,
  type TaskItem,
  type TaskSource,
  type TaskSubtask,
} from '../../types';

export function suggestQuadrantFromDue(dueDate: Date | null): Quadrant {
  if (!dueDate) return 'q2';
  const diffHours = (dueDate.getTime() - Date.now()) / (60 * 60 * 1000);
  if (diffHours <= 48) return 'q1';
  return 'q2';
}

export interface TaskInput {
  title: string;
  quadrant: Quadrant;
  font: TaskFont;
  color: TaskColor;
  dueAt: Timestamp | null;
  futureNote?: string | null;
  subtasks?: TaskSubtask[];
  groupRoles?: TaskGroupRole[];
  placeId?: string | null;
  source?: TaskSource;
  externalId?: string | null;
}

function sanitizeSubtasks(list?: TaskSubtask[]): TaskSubtask[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((s) => ({
      id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 40) : crypto.randomUUID().slice(0, 12),
      title: typeof s.title === 'string' ? s.title.trim().slice(0, 140) : '',
      done: Boolean(s.done),
    }))
    .filter((s) => s.title.length > 0)
    .slice(0, 20);
}

function sanitizeGroupRoles(list?: TaskGroupRole[]): TaskGroupRole[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((r) => ({
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 40) : crypto.randomUUID().slice(0, 12),
      role: typeof r.role === 'string' ? r.role.trim().slice(0, 80) : '',
      owner: typeof r.owner === 'string' ? r.owner.trim().slice(0, 60) : '',
      done: Boolean(r.done),
    }))
    .filter((r) => r.role.length > 0)
    .slice(0, 15);
}

function computeSnoozeDueAt(option: SnoozeOption): Timestamp {
  const now = new Date();
  if (option === '1h') {
    return Timestamp.fromDate(new Date(now.getTime() + 60 * 60 * 1000));
  }
  if (option === 'tonight') {
    const tonight = new Date(now);
    tonight.setHours(21, 0, 0, 0);
    if (tonight.getTime() <= now.getTime() + 15 * 60 * 1000) {
      return Timestamp.fromDate(new Date(now.getTime() + 60 * 60 * 1000));
    }
    return Timestamp.fromDate(tonight);
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  return Timestamp.fromDate(tomorrow);
}

export function useTasks() {
  const { user, authReady, awardXp } = useAuth();
  const uid = user?.uid ?? null;
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [tasksLimit, setTasksLimit] = useState<number>(150);

  useEffect(() => {
    if (!authReady || !uid) {
      setTasks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `users/${uid}/tasks`;
    const q = query(collection(db, path), orderBy('order', 'asc'), limit(tasksLimit));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: TaskItem[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            title: typeof data.title === 'string' ? data.title : '',
            quadrant: (data.quadrant as Quadrant) || 'q1',
            font: (data.font as TaskFont) || 'Bricolage Grotesque',
            color: (data.color as TaskColor) || '#3F292B',
            dueAt: data.dueAt ?? null,
            futureNote: typeof data.futureNote === 'string' ? data.futureNote : null,
            subtasks: sanitizeSubtasks(data.subtasks),
            groupRoles: sanitizeGroupRoles(data.groupRoles),
            placeId: typeof data.placeId === 'string' ? data.placeId : null,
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
        setTasks(items);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        reportListenerError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, tasksLimit]);

  const loadMoreTasks = useCallback(() => {
    setTasksLimit((n) => n + 100);
  }, []);

  const addTask = useCallback(
    async (input: TaskInput): Promise<string | null> => {
      if (!uid) return null;
      const trimmed = input.title.trim().slice(0, 200);
      if (!trimmed) return null;
      const path = `users/${uid}/tasks`;
      const nextOrder =
        tasks.length > 0 ? Math.max(...tasks.map((t) => t.order)) + 1 : 1;
      const note = input.futureNote?.trim().slice(0, 280) || null;
      const subtasks = sanitizeSubtasks(input.subtasks);
      const groupRoles = sanitizeGroupRoles(input.groupRoles);

      try {
        const docRef = await addDoc(collection(db, path), {
          title: trimmed,
          quadrant: input.quadrant,
          font: input.font,
          color: input.color,
          dueAt: input.dueAt,
          futureNote: note,
          ...(subtasks.length > 0 ? { subtasks } : {}),
          ...(groupRoles.length > 0 ? { groupRoles } : {}),
          ...(input.placeId ? { placeId: input.placeId.slice(0, 40) } : {}),
          completed: false,
          completedAt: null,
          snoozeCount: 0,
          order: nextOrder,
          source: input.source ?? 'manual',
          externalId: input.externalId ?? null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void trackEvent('task_created');
        return docRef.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
        return null;
      }
    },
    [uid, tasks]
  );

  const toggleTask = useCallback(
    async (task: TaskItem) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${task.id}`;
      const nextCompleted = !task.completed;
      const xpDelta = TASK_XP_BY_QUADRANT[task.quadrant] * (nextCompleted ? 1 : -1);
      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
          completed: nextCompleted,
          completedAt: nextCompleted ? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
        await awardXp(xpDelta);
        if (nextCompleted) void trackEvent('task_completed');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, awardXp]
  );

  const updateTask = useCallback(
    async (taskId: string, input: TaskInput) => {
      if (!uid) return;
      const trimmed = input.title.trim().slice(0, 200);
      if (!trimmed) return;
      const path = `users/${uid}/tasks/${taskId}`;
      const note = input.futureNote?.trim().slice(0, 280) || null;
      const subtasks = sanitizeSubtasks(input.subtasks);
      const groupRoles = sanitizeGroupRoles(input.groupRoles);
      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          title: trimmed,
          quadrant: input.quadrant,
          font: input.font,
          color: input.color,
          dueAt: input.dueAt,
          futureNote: note,
          subtasks,
          groupRoles,
          ...(input.placeId !== undefined ? { placeId: input.placeId ? input.placeId.slice(0, 40) : null } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const updateTaskSubtasksAndRoles = useCallback(
    async (taskId: string, subtasks?: TaskSubtask[], groupRoles?: TaskGroupRole[]) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${taskId}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (subtasks !== undefined) payload.subtasks = sanitizeSubtasks(subtasks);
      if (groupRoles !== undefined) payload.groupRoles = sanitizeGroupRoles(groupRoles);
      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const snoozeTask = useCallback(
    async (
      task: TaskItem,
      option: SnoozeOption,
      stuckReason: StuckReason | null,
      stuckNote: string | null
    ) => {
      if (!uid) return;
      const newDueAt = computeSnoozeDueAt(option);
      const nextCount = task.snoozeCount + 1;
      const path = `users/${uid}/tasks/${task.id}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid, 'tasks', task.id), {
          dueAt: newDueAt,
          snoozeCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        const snoozeRef = doc(collection(db, 'users', uid, 'snoozes'));
        batch.set(snoozeRef, {
          taskId: task.id,
          option,
          newDueAt,
          snoozeNumber: nextCount,
          stuckReason: stuckReason ?? null,
          stuckNote: stuckNote?.slice(0, 200) || null,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [uid]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${taskId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const reorderPair = useCallback(
    async (taskId: string, targetTaskId: string) => {
      if (!uid || taskId === targetTaskId) return;
      const first = tasks.find((t) => t.id === taskId);
      const second = tasks.find((t) => t.id === targetTaskId);
      if (!first || !second) return;

      const path = `users/${uid}/tasks`;
      try {
        const batch = writeBatch(db);
        const firstOrder = first.order;
        const secondOrder = second.order === first.order ? first.order + 0.5 : second.order;

        batch.update(doc(db, 'users', uid, 'tasks', first.id), {
          order: secondOrder,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', uid, 'tasks', second.id), {
          order: firstOrder,
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, tasks]
  );

  const syncClassroomTasks = useCallback(
    async (
      items: ClassroomSyncCandidate[]
    ): Promise<{ created: number; updatedDue: number; completed: number }> => {
      if (!uid || items.length === 0) {
        return { created: 0, updatedDue: 0, completed: 0 };
      }

      const existingByExtId = new Map<string, TaskItem>();
      for (const t of tasks) {
        if (t.source === 'classroom' && t.externalId) {
          existingByExtId.set(t.externalId, t);
        }
      }

      let nextOrder =
        tasks.length > 0 ? Math.max(...tasks.map((t) => t.order)) + 1 : 1;
      let created = 0;
      let updatedDue = 0;
      let completed = 0;
      let xpToAward = 0;
      const path = `users/${uid}/tasks`;

      for (const item of items) {
        const dueDate = new Date(item.dueAtIso);
        if (Number.isNaN(dueDate.getTime())) continue;
        const dueTs = Timestamp.fromDate(dueDate);
        const existing = existingByExtId.get(item.courseWorkId);

        if (!existing) {
          const suggestedQuadrant = suggestQuadrantFromDue(dueDate);
          const color: TaskColor = suggestedQuadrant === 'q1' ? '#670626' : '#004F49';
          try {
            const ref = await addDoc(collection(db, path), {
              title: item.title.trim().slice(0, 200),
              quadrant: suggestedQuadrant,
              font: 'Bricolage Grotesque' as TaskFont,
              color,
              dueAt: dueTs,
              futureNote: null,
              completed: false,
              completedAt: null,
              snoozeCount: 0,
              order: nextOrder++,
              source: 'classroom' as TaskSource,
              externalId: item.courseWorkId.slice(0, 256),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            created++;

            if (item.turnedIn) {
              await updateDoc(doc(db, 'users', uid, 'tasks', ref.id), {
                completed: true,
                completedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              completed++;
            }
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, path);
          }
          continue;
        }

        const existingDueMs = existing.dueAt?.toMillis() ?? 0;
        const dueChanged = Math.abs(existingDueMs - dueTs.toMillis()) > 60_000;
        if (dueChanged) {
          const nextQuadrant = existing.completed
            ? existing.quadrant
            : suggestQuadrantFromDue(dueDate);
          try {
            await updateDoc(doc(db, 'users', uid, 'tasks', existing.id), {
              title: existing.title,
              quadrant: nextQuadrant,
              font: existing.font,
              color: existing.color,
              dueAt: dueTs,
              futureNote: existing.futureNote ?? null,
              updatedAt: serverTimestamp(),
            });
            updatedDue++;
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `${path}/${existing.id}`);
          }
        }

        if (item.turnedIn && !existing.completed) {
          try {
            await updateDoc(doc(db, 'users', uid, 'tasks', existing.id), {
              completed: true,
              completedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            completed++;
            xpToAward += TASK_XP_BY_QUADRANT[existing.quadrant];
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, `${path}/${existing.id}`);
          }
        }
      }

      if (xpToAward > 0) {
        await awardXp(xpToAward);
      }

      return { created, updatedDue, completed };
    },
    [uid, tasks, awardXp]
  );

  const rescheduleTask = useCallback(
    async (taskId: string, dueAt: Timestamp | null) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${taskId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), { dueAt, updatedAt: serverTimestamp() });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const setTaskPlace = useCallback(
    async (taskId: string, placeId: string | null) => {
      if (!uid) return;
      const path = `users/${uid}/tasks/${taskId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
          placeId: placeId ? placeId.slice(0, 40) : null,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  return {
    tasks,
    loading,
    hasMoreTasks: tasks.length >= tasksLimit,
    loadMoreTasks,
    addTask,
    rescheduleTask,
    setTaskPlace,
    updateTaskSubtasksAndRoles,
    toggleTask,
    updateTask,
    snoozeTask,
    deleteTask,
    reorderPair,
    syncClassroomTasks,
  };
}
