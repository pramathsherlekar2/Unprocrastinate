import { useCallback, useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';
import type { TimetableColor, TimetableSlot } from '../../types';

export interface TimetableSlotInput {
  day: number;
  startTime: string;
  endTime: string;
  subject: string;
  room?: string | null;
  color: TimetableColor;
}

export function useTimetable() {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !uid) {
      setSlots([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `users/${uid}/timetable`;
    const q = query(collection(db, path), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: TimetableSlot[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            day: typeof data.day === 'number' ? data.day : 1,
            startTime: typeof data.startTime === 'string' ? data.startTime : '09:00',
            endTime: typeof data.endTime === 'string' ? data.endTime : '10:00',
            subject: typeof data.subject === 'string' ? data.subject : '',
            room: typeof data.room === 'string' ? data.room : null,
            color: (data.color as TimetableColor) || 'claret',
            createdAt: data.createdAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        items.sort((a, b) => a.day - b.day || a.startTime.localeCompare(b.startTime));
        setSlots(items);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const addSlot = useCallback(
    async (input: TimetableSlotInput) => {
      if (!uid) return;
      const subject = input.subject.trim().slice(0, 120);
      if (!subject || input.endTime <= input.startTime) return;
      const path = `users/${uid}/timetable`;
      try {
        await addDoc(collection(db, path), {
          day: input.day,
          startTime: input.startTime,
          endTime: input.endTime,
          subject,
          room: input.room?.trim().slice(0, 80) || null,
          color: input.color,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateSlot = useCallback(
    async (slotId: string, input: TimetableSlotInput) => {
      if (!uid) return;
      const subject = input.subject.trim().slice(0, 120);
      if (!subject || input.endTime <= input.startTime) return;
      const path = `users/${uid}/timetable/${slotId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'timetable', slotId), {
          day: input.day,
          startTime: input.startTime,
          endTime: input.endTime,
          subject,
          room: input.room?.trim().slice(0, 80) || null,
          color: input.color,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteSlot = useCallback(
    async (slotId: string) => {
      if (!uid) return;
      const path = `users/${uid}/timetable/${slotId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'timetable', slotId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  return { slots, loading, addSlot, updateSlot, deleteSlot };
}
