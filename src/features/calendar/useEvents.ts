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
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { FILE_REF_PREFIX, prepareFileForStore, saveUserFile } from '../../lib/fileStore';
import { useAuth } from '../auth/AuthContext';
import type {
  CalendarEvent,
  CalendarEventType,
  EventOutcome,
  EventSource,
} from '../../types';

export interface CalendarEventInput {
  title: string;
  type: CalendarEventType;
  customTypeLabel?: string | null;
  startAt: Timestamp;
  endAt: Timestamp;
  regDeadline?: Timestamp | null;
  venueOrLink?: string | null;
  notes?: string | null;
  source?: EventSource;
  externalId?: string | null;
  googleEventId?: string | null;
  /** Minutes before start; null/undefined = default reminders, [] = none. */
  reminderOffsetsMin?: number[] | null;
}

function cleanOffsets(v: number[] | null | undefined): number[] | null {
  if (!Array.isArray(v)) return null;
  return [...new Set(v.map((n) => Math.round(n)).filter((n) => Number.isFinite(n) && n >= 0 && n <= 60 * 24 * 30))]
    .sort((a, b) => b - a)
    .slice(0, 8);
}

export function useEvents() {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [eventsLimit, setEventsLimit] = useState(120);

  useEffect(() => {
    if (!authReady || !uid) {
      setEvents([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `users/${uid}/events`;
    const q = query(collection(db, path), orderBy('startAt', 'asc'), limit(eventsLimit));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setEvents(
          snap.docs.map((d) => {
            const data = d.data();
            const startAt =
              data.startAt instanceof Timestamp ? data.startAt : Timestamp.now();
            const endAt =
              data.endAt instanceof Timestamp ? data.endAt : startAt;
            return {
              id: d.id,
              title: typeof data.title === 'string' ? data.title : '',
              type: (data.type as CalendarEventType) || 'custom',
              customTypeLabel:
                typeof data.customTypeLabel === 'string' ? data.customTypeLabel : null,
              startAt,
              endAt,
              regDeadline: data.regDeadline instanceof Timestamp ? data.regDeadline : null,
              venueOrLink: typeof data.venueOrLink === 'string' ? data.venueOrLink : null,
              notes: typeof data.notes === 'string' ? data.notes : null,
              outcome: (data.outcome as EventOutcome) || 'none',
              outcomeNotes:
                typeof data.outcomeNotes === 'string' ? data.outcomeNotes : null,
              certificateUrl:
                typeof data.certificateUrl === 'string' ? data.certificateUrl : null,
              certificateName:
                typeof data.certificateName === 'string' ? data.certificateName : null,
              source: (data.source as EventSource) || 'manual',
              externalId: typeof data.externalId === 'string' ? data.externalId : null,
              googleEventId:
                typeof data.googleEventId === 'string' ? data.googleEventId : null,
              reminderOffsetsMin: Array.isArray(data.reminderOffsetsMin)
                ? (data.reminderOffsetsMin as unknown[]).filter((n): n is number => typeof n === 'number')
                : null,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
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
  }, [authReady, uid, eventsLimit]);

  const loadMoreEvents = useCallback(() => {
    setEventsLimit((n) => n + 100);
  }, []);

  const addEvent = useCallback(
    async (input: CalendarEventInput): Promise<string | null> => {
      if (!uid) return null;
      const title = input.title.trim().slice(0, 200);
      if (!title) return null;
      const safeEnd =
        input.endAt.toMillis() < input.startAt.toMillis()
          ? input.startAt
          : input.endAt;
      const path = `users/${uid}/events`;
      try {
        const refDoc = await addDoc(collection(db, path), {
          title,
          type: input.type,
          customTypeLabel:
            input.type === 'custom' && input.customTypeLabel?.trim()
              ? input.customTypeLabel.trim().slice(0, 40)
              : null,
          startAt: input.startAt,
          endAt: safeEnd,
          regDeadline: input.regDeadline ?? null,
          venueOrLink: input.venueOrLink?.trim().slice(0, 300) || null,
          notes: input.notes?.trim().slice(0, 1000) || null,
          outcome: 'none',
          outcomeNotes: null,
          certificateUrl: null,
          certificateName: null,
          source: input.source ?? 'manual',
          externalId: input.externalId?.slice(0, 256) || null,
          googleEventId: input.googleEventId?.slice(0, 256) || null,
          ...(input.reminderOffsetsMin !== undefined ? { reminderOffsetsMin: cleanOffsets(input.reminderOffsetsMin) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const updateEvent = useCallback(
    async (eventId: string, input: CalendarEventInput) => {
      if (!uid) return;
      const title = input.title.trim().slice(0, 200);
      if (!title) return;
      const safeEnd =
        input.endAt.toMillis() < input.startAt.toMillis()
          ? input.startAt
          : input.endAt;
      const path = `users/${uid}/events/${eventId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'events', eventId), {
          title,
          type: input.type,
          customTypeLabel:
            input.type === 'custom' && input.customTypeLabel?.trim()
              ? input.customTypeLabel.trim().slice(0, 40)
              : null,
          startAt: input.startAt,
          endAt: safeEnd,
          regDeadline: input.regDeadline ?? null,
          venueOrLink: input.venueOrLink?.trim().slice(0, 300) || null,
          notes: input.notes?.trim().slice(0, 1000) || null,
          ...(input.reminderOffsetsMin !== undefined ? { reminderOffsetsMin: cleanOffsets(input.reminderOffsetsMin) } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteEvent = useCallback(
    async (eventId: string) => {
      if (!uid) return;
      const path = `users/${uid}/events/${eventId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'events', eventId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const saveOutcome = useCallback(
    async (
      event: CalendarEvent,
      outcome: EventOutcome,
      outcomeNotes: string,
      certificateFile?: File | null
    ) => {
      if (!uid) return;
      let certificateUrl = event.certificateUrl;
      let certificateName = event.certificateName;

      if (certificateFile) {
        // Starter tier projects have no Cloud Storage: keep a compressed copy in Firestore
        const dataUrl = await prepareFileForStore(certificateFile);
        const fileId = `cert_${event.id}`.slice(0, 120);
        await saveUserFile(uid, fileId, dataUrl, certificateFile.name);
        certificateUrl = `${FILE_REF_PREFIX}${fileId}`;
        certificateName = certificateFile.name.slice(0, 200);
      }

      const path = `users/${uid}/events/${event.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'events', event.id), {
          outcome,
          outcomeNotes: outcomeNotes.trim().slice(0, 500) || null,
          certificateUrl: certificateUrl ?? null,
          certificateName: certificateName ?? null,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const linkGoogleEventId = useCallback(
    async (eventId: string, googleEventId: string) => {
      if (!uid) return;
      const path = `users/${uid}/events/${eventId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'events', eventId), {
          googleEventId: googleEventId.slice(0, 256),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const importFromGoogleCalendar = useCallback(
    async (
      pulled: Array<{
        googleEventId: string;
        title: string;
        type: CalendarEventType;
        startAt: Timestamp;
        endAt: Timestamp;
        venueOrLink: string | null;
        notes: string | null;
      }>
    ): Promise<{ added: number; updated: number }> => {
      if (!uid) return { added: 0, updated: 0 };
      let added = 0;
      let updated = 0;

      const byGoogleId = new Map<string, CalendarEvent>();
      for (const ev of events) {
        if (ev.googleEventId) {
          byGoogleId.set(ev.googleEventId, ev);
        }
      }

      for (const item of pulled) {
        const existing = byGoogleId.get(item.googleEventId);
        if (existing) {
          const changed =
            existing.title !== item.title ||
            existing.startAt.toMillis() !== item.startAt.toMillis() ||
            existing.endAt.toMillis() !== item.endAt.toMillis() ||
            (existing.venueOrLink ?? null) !== (item.venueOrLink ?? null);
          if (changed) {
            await updateDoc(doc(db, 'users', uid, 'events', existing.id), {
              title: item.title,
              startAt: item.startAt,
              endAt: item.endAt,
              venueOrLink: item.venueOrLink,
              notes: item.notes,
              updatedAt: serverTimestamp(),
            });
            updated++;
          }
        } else {
          await addEvent({
            title: item.title,
            type: item.type,
            startAt: item.startAt,
            endAt: item.endAt,
            venueOrLink: item.venueOrLink,
            notes: item.notes,
            source: 'google_calendar',
            googleEventId: item.googleEventId,
          });
          added++;
        }
      }

      return { added, updated };
    },
    [uid, events, addEvent]
  );

  return {
    events,
    loading,
    hasMoreEvents: events.length >= eventsLimit,
    loadMoreEvents,
    addEvent,
    updateEvent,
    deleteEvent,
    saveOutcome,
    linkGoogleEventId,
    importFromGoogleCalendar,
  };
}
