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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';
import type { FutureNote } from '../../types';

export function useFutureNotes(enabled = true) {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [notes, setNotes] = useState<FutureNote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !uid) {
      setNotes([]);
      setLoading(false);
      return;
    }
    if (!enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `users/${uid}/futureNotes`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(25));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setNotes(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              message: typeof data.message === 'string' ? data.message : '',
              taskId: typeof data.taskId === 'string' ? data.taskId : null,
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

  const addFutureNote = useCallback(
    async (message: string, taskId: string | null = null) => {
      if (!uid) return;
      const trimmed = message.trim().slice(0, 280);
      if (!trimmed) return;
      const path = `users/${uid}/futureNotes`;
      try {
        await addDoc(collection(db, path), {
          message: trimmed,
          taskId: taskId || null,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteFutureNote = useCallback(
    async (noteId: string) => {
      if (!uid) return;
      const path = `users/${uid}/futureNotes/${noteId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'futureNotes', noteId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  return { notes, loading, addFutureNote, deleteFutureNote };
}
