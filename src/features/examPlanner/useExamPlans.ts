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
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';
import type { ExamPlan, ExamPlanSession, ExamSubjectInput } from '../../types';

export function useExamPlans(enabled = true) {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [plans, setPlans] = useState<ExamPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !uid) {
      setPlans([]);
      setLoading(false);
      return;
    }
    if (!enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `users/${uid}/examPlans`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setPlans(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: typeof data.title === 'string' ? data.title : 'revision plan',
              subjects: Array.isArray(data.subjects)
                ? (data.subjects as ExamSubjectInput[])
                : [],
              summary: typeof data.summary === 'string' ? data.summary : '',
              sessions: Array.isArray(data.sessions)
                ? (data.sessions as ExamPlanSession[])
                : [],
              createdAt: data.createdAt ?? null,
            };
          })
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, enabled]);

  const savePlan = useCallback(
    async (
      title: string,
      subjects: ExamSubjectInput[],
      summary: string,
      sessions: ExamPlanSession[]
    ): Promise<string | null> => {
      if (!uid || subjects.length === 0 || sessions.length === 0) return null;
      const path = `users/${uid}/examPlans`;
      try {
        const ref = await addDoc(collection(db, path), {
          title: title.trim().slice(0, 160) || 'exam revision plan',
          subjects: subjects.slice(0, 12),
          summary: summary.trim().slice(0, 500),
          sessions: sessions.slice(0, 60),
          createdAt: serverTimestamp(),
        });
        return ref.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const markSessionsAdded = useCallback(
    async (plan: ExamPlan, sessionIndices: number[]) => {
      if (!uid) return;
      const indexSet = new Set(sessionIndices);
      const updatedSessions = plan.sessions.map((s, idx) =>
        indexSet.has(idx) ? { ...s, addedToTasks: true } : s
      );
      const path = `users/${uid}/examPlans/${plan.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'examPlans', plan.id), {
          sessions: updatedSessions,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deletePlan = useCallback(
    async (planId: string) => {
      if (!uid) return;
      const path = `users/${uid}/examPlans/${planId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'examPlans', planId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  return { plans, loading, savePlan, markSessionsAdded, deletePlan };
}
