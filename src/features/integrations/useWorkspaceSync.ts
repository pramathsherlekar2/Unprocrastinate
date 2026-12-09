import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, OperationType, reportListenerError } from '../../lib/firebase';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { getDeviceTimezone } from '../../lib/date';
import { useAuth } from '../auth/AuthContext';
import type { CalendarEventInput } from '../calendar/useEvents';
import { suggestQuadrantFromDue, type TaskInput } from '../todos/useTasks';
import type {
  CalendarEvent,
  CalendarEventType,
  ClassroomSyncCandidate,
  GmailInboxItem,
  GmailItemType,
  GoogleIntegrationState,
  GoogleSyncResponse,
  TaskItem,
} from '../../types';

interface UseWorkspaceSyncParams {
  tasks: TaskItem[];
  tasksLoading: boolean;
  events: CalendarEvent[];
  eventsLoading: boolean;
  addTask: (input: TaskInput) => Promise<unknown>;
  syncClassroomTasks: (
    items: ClassroomSyncCandidate[]
  ) => Promise<{ created: number; updatedDue: number; completed: number }>;
  addEvent: (input: CalendarEventInput) => Promise<string | null>;
}

function mapGmailTypeToEventType(itemType: GmailItemType): CalendarEventType {
  if (itemType === 'exam') return 'exam';
  if (itemType === 'hackathon' || itemType === 'competition') return 'hackathon';
  if (itemType === 'quiz') return 'quiz';
  if (itemType === 'event') return 'tech_event';
  return 'custom';
}

function buildImportSummary(
  classroomRes: { created: number; updatedDue: number; completed: number },
  newGmailCount: number
): string {
  const parts: string[] = [];
  if (classroomRes.created > 0) {
    parts.push(
      `📥 ${classroomRes.created} new ${
        classroomRes.created === 1 ? 'assignment' : 'assignments'
      } from Classroom`
    );
  }
  if (classroomRes.updatedDue > 0) {
    parts.push(
      `🗓️ ${classroomRes.updatedDue} due ${
        classroomRes.updatedDue === 1 ? 'date' : 'dates'
      } updated`
    );
  }
  if (classroomRes.completed > 0) {
    parts.push(`✅ ${classroomRes.completed} turned in`);
  }
  if (newGmailCount > 0) {
    parts.push(`📥 ${newGmailCount} new from Gmail`);
  }
  if (parts.length === 0) {
    return '✓ Classroom & Gmail up to date';
  }
  return parts.join(' · ');
}

export function useWorkspaceSync({
  tasks,
  tasksLoading,
  events,
  eventsLoading,
  addTask,
  syncClassroomTasks,
  addEvent,
}: UseWorkspaceSyncParams) {
  const { user, profile, authReady, connectWorkspaceIntegrations, reauthenticate } = useAuth();
  const uid = user?.uid ?? null;

  const [integration, setIntegration] = useState<GoogleIntegrationState | null>(null);
  const [integrationLoading, setIntegrationLoading] = useState(true);
  const [gmailInbox, setGmailInbox] = useState<GmailInboxItem[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [inboxLimit, setInboxLimit] = useState(60);

  const [hasServerToken, setHasServerToken] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const autoSyncedUidRef = useRef<string | null>(null);
  const syncingRef = useRef(false);

  // Listen to users/{uid}/integrations/google
  useEffect(() => {
    if (!authReady || !uid) {
      setIntegration(null);
      setIntegrationLoading(false);
      setHasServerToken(null);
      autoSyncedUidRef.current = null;
      return;
    }

    setIntegrationLoading(true);
    const path = `users/${uid}/integrations/google`;
    const unsubscribe = onSnapshot(
      doc(db, 'users', uid, 'integrations', 'google'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setIntegration({
            connected: Boolean(data.connected),
            email: typeof data.email === 'string' ? data.email : null,
            scopes: Array.isArray(data.scopes)
              ? data.scopes.filter((s): s is string => typeof s === 'string')
              : [],
            connectedAt: data.connectedAt instanceof Timestamp ? data.connectedAt : null,
            lastSyncedAt: data.lastSyncedAt instanceof Timestamp ? data.lastSyncedAt : null,
            lastSyncSummary:
              typeof data.lastSyncSummary === 'string' ? data.lastSyncSummary : null,
            updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
          });
        } else {
          setIntegration(null);
        }
        setIntegrationLoading(false);
      },
      (err) => {
        setIntegrationLoading(false);
        reportListenerError(err, OperationType.GET, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  // Listen to users/{uid}/gmailInbox only when Google Workspace is connected
  useEffect(() => {
    if (!authReady || !uid || !integration?.connected) {
      setGmailInbox([]);
      setInboxLoading(false);
      return;
    }

    setInboxLoading(true);
    const path = `users/${uid}/gmailInbox`;
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(inboxLimit));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setGmailInbox(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              messageId: typeof data.messageId === 'string' ? data.messageId : d.id,
              title: typeof data.title === 'string' ? data.title : '',
              itemType: (data.itemType as GmailItemType) || 'deadline',
              suggestedTarget: data.suggestedTarget === 'event' ? 'event' : 'task',
              subject: typeof data.subject === 'string' ? data.subject : '',
              sender: typeof data.sender === 'string' ? data.sender : '',
              eventDate: data.eventDate instanceof Timestamp ? data.eventDate : null,
              endDate: data.endDate instanceof Timestamp ? data.endDate : null,
              regDeadline: data.regDeadline instanceof Timestamp ? data.regDeadline : null,
              link: typeof data.link === 'string' ? data.link : null,
              notes: typeof data.notes === 'string' ? data.notes : null,
              status: data.status || 'pending',
              acceptedAs:
                data.acceptedAs === 'task' || data.acceptedAs === 'event'
                  ? data.acceptedAs
                  : null,
              createdAt: data.createdAt instanceof Timestamp ? data.createdAt : null,
              updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : null,
            };
          })
        );
        setInboxLoading(false);
      },
      (err) => {
        setInboxLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, integration?.connected, inboxLimit]);

  const loadMoreInbox = useCallback(() => {
    setInboxLimit((n) => n + 60);
  }, []);

  // Verify whether server holds a live encrypted token for this user
  const refreshServerTokenStatus = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!uid || !currentUser) {
      setHasServerToken(null);
      return false;
    }
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/integrations/google/status', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        setHasServerToken(false);
        return false;
      }
      const data = (await res.json()) as { hasServerToken?: boolean };
      const active = Boolean(data.hasServerToken);
      setHasServerToken(active);
      return active;
    } catch {
      setHasServerToken(false);
      return false;
    }
  }, [uid]);

  useEffect(() => {
    if (!authReady || !uid) return;
    if (integration?.connected) {
      void refreshServerTokenStatus();
    } else {
      setHasServerToken(false);
    }
  }, [authReady, uid, integration?.connected, refreshServerTokenStatus]);

  const syncNow = useCallback(async (): Promise<string | null> => {
    if (!user || !uid || syncingRef.current) return null;
    syncingRef.current = true;
    setSyncing(true);
    setSyncError(null);

    try {
      const idToken = await user.getIdToken();
      const knownGmailIds = Array.from(
        new Set([
          ...gmailInbox.map((g) => g.messageId),
          ...tasks
            .filter((t) => t.source === 'gmail' && t.externalId)
            .map((t) => t.externalId!),
          ...events
            .filter((e) => e.source === 'gmail' && e.externalId)
            .map((e) => e.externalId!),
        ])
      );

      const now = new Date();
      const refDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(now.getDate()).padStart(2, '0')}`;

      const res = await fetch('/api/integrations/google/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          knownGmailIds,
          timezone: profile?.timezone || getDeviceTimezone(),
          referenceDate: refDate,
        }),
      });

      const payload = (await res.json()) as GoogleSyncResponse & {
        error?: string;
        code?: string;
      };

      if (!res.ok) {
        if (res.status === 401 && payload.code === 'TOKEN_MISSING_OR_EXPIRED') {
          setHasServerToken(false);
        }
        throw new Error(payload.error || 'Could not sync Classroom & Gmail.');
      }

      setHasServerToken(true);

      // 1) Sync Classroom coursework into tasks
      const classroomRes = await syncClassroomTasks(payload.classroomItems ?? []);

      // 2) Store unseen Gmail review candidates (keyed by messageId so no duplicates)
      const existingIds = new Set(gmailInbox.map((g) => g.messageId));
      let newGmailCount = 0;

      for (const candidate of payload.gmailItems ?? []) {
        if (existingIds.has(candidate.messageId)) continue;
        existingIds.add(candidate.messageId);

        const toTs = (iso: string | null): Timestamp | null => {
          if (!iso) return null;
          const d = new Date(iso);
          return Number.isNaN(d.getTime()) ? null : Timestamp.fromDate(d);
        };

        await setDoc(doc(db, 'users', uid, 'gmailInbox', candidate.messageId), {
          messageId: candidate.messageId,
          title: candidate.title.slice(0, 200),
          itemType: candidate.itemType,
          suggestedTarget: candidate.suggestedTarget,
          subject: candidate.subject.slice(0, 300),
          sender: candidate.sender.slice(0, 200),
          eventDate: toTs(candidate.eventDateIso),
          endDate: toTs(candidate.endDateIso),
          regDeadline: toTs(candidate.regDeadlineIso),
          link: candidate.link ? candidate.link.slice(0, 1000) : null,
          notes: candidate.notes ? candidate.notes.slice(0, 500) : null,
          status: 'pending',
          acceptedAs: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        newGmailCount++;
      }

      // 3) Record filtered/irrelevant Gmail message IDs so Gemini never re-scans them
      for (const ignoredId of payload.ignoredMessageIds ?? []) {
        if (!ignoredId || existingIds.has(ignoredId)) continue;
        existingIds.add(ignoredId);
        await setDoc(doc(db, 'users', uid, 'gmailInbox', ignoredId), {
          messageId: ignoredId,
          title: 'filtered',
          itemType: 'event',
          suggestedTarget: 'event',
          subject: '',
          sender: '',
          eventDate: null,
          endDate: null,
          regDeadline: null,
          link: null,
          notes: null,
          status: 'ignored',
          acceptedAs: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const summary = buildImportSummary(classroomRes, newGmailCount);

      await setDoc(
        doc(db, 'users', uid, 'integrations', 'google'),
        {
          connected: true,
          email: integration?.email ?? user.email ?? null,
          scopes: integration?.scopes ?? [
            'classroom.courses.readonly',
            'classroom.coursework.me.readonly',
            'classroom.student-submissions.me.readonly',
            'gmail.readonly',
          ],
          connectedAt: integration?.connectedAt ?? serverTimestamp(),
          lastSyncedAt: serverTimestamp(),
          lastSyncSummary: summary.slice(0, 300),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setImportNotice(summary);
      return summary;
    } catch (err) {
      setSyncError(sanitizeAiErrorMessage(err));
      return null;
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [
    user,
    uid,
    gmailInbox,
    tasks,
    events,
    profile?.timezone,
    syncClassroomTasks,
    integration,
  ]);

  // Auto-sync once on app open when connected and server token is valid
  useEffect(() => {
    if (!authReady || !uid) return;
    if (integrationLoading || tasksLoading || eventsLoading || inboxLoading) return;
    if (!integration?.connected || hasServerToken !== true) return;
    if (autoSyncedUidRef.current === uid) return;

    autoSyncedUidRef.current = uid;
    void syncNow();
  }, [
    authReady,
    uid,
    integrationLoading,
    tasksLoading,
    eventsLoading,
    inboxLoading,
    integration?.connected,
    hasServerToken,
    syncNow,
  ]);

  const connect = useCallback(async () => {
    if (!uid || !user) return;
    setConnecting(true);
    setSyncError(null);
    try {
      const { email, scopes } = await connectWorkspaceIntegrations();
      setHasServerToken(true);
      await setDoc(doc(db, 'users', uid, 'integrations', 'google'), {
        connected: true,
        email: email || user.email || null,
        scopes: scopes.slice(0, 10),
        connectedAt: integration?.connectedAt ?? serverTimestamp(),
        lastSyncedAt: integration?.lastSyncedAt ?? null,
        lastSyncSummary: integration?.lastSyncSummary ?? null,
        updatedAt: serverTimestamp(),
      });
      autoSyncedUidRef.current = uid;
      await syncNow();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not connect Google Classroom & Gmail.';
      setSyncError(msg);
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [
    uid,
    user,
    connectWorkspaceIntegrations,
    integration?.connectedAt,
    integration?.lastSyncedAt,
    integration?.lastSyncSummary,
    syncNow,
  ]);

  const disconnect = useCallback(
    async (currentPassword?: string) => {
      if (!uid || !user) return;
      setDisconnecting(true);
      setSyncError(null);
      try {
        await reauthenticate(currentPassword);
        const idToken = await user.getIdToken();
        const res = await fetch('/api/integrations/google/disconnect', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok) {
          throw new Error('Could not revoke server tokens.');
        }
        setHasServerToken(false);
        setImportNotice(null);
        await setDoc(doc(db, 'users', uid, 'integrations', 'google'), {
          connected: false,
          email: null,
          scopes: [],
          connectedAt: null,
          lastSyncedAt: null,
          lastSyncSummary: null,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to disconnect.';
        setSyncError(msg);
        throw err;
      } finally {
        setDisconnecting(false);
      }
    },
    [uid, user, reauthenticate]
  );

  const acceptGmailItemAsTask = useCallback(
    async (item: GmailInboxItem) => {
      if (!uid) return;
      const duplicateTask = tasks.some(
        (t) => t.source === 'gmail' && t.externalId === item.messageId
      );
      if (!duplicateTask) {
        const dueAt = item.regDeadline ?? item.eventDate ?? null;
        const quadrant = suggestQuadrantFromDue(dueAt ? dueAt.toDate() : null);
        await addTask({
          title: item.title,
          quadrant,
          font: 'Bricolage Grotesque',
          color: quadrant === 'q1' ? '#670626' : '#004F49',
          dueAt,
          futureNote: item.link ? `link: ${item.link}`.slice(0, 280) : null,
          source: 'gmail',
          externalId: item.messageId,
        });
      }
      await updateDoc(doc(db, 'users', uid, 'gmailInbox', item.messageId), {
        status: 'accepted',
        acceptedAs: 'task',
        updatedAt: serverTimestamp(),
      });
    },
    [uid, tasks, addTask]
  );

  const acceptGmailItemAsEvent = useCallback(
    async (item: GmailInboxItem) => {
      if (!uid) return;
      const duplicateEvent = events.some(
        (e) => e.source === 'gmail' && e.externalId === item.messageId
      );
      if (!duplicateEvent) {
        const startAt = item.eventDate ?? item.regDeadline ?? Timestamp.now();
        const endAt =
          item.endDate && item.endDate.toMillis() >= startAt.toMillis()
            ? item.endDate
            : Timestamp.fromMillis(startAt.toMillis() + 60 * 60 * 1000);
        await addEvent({
          title: item.title,
          type: mapGmailTypeToEventType(item.itemType),
          customTypeLabel:
            mapGmailTypeToEventType(item.itemType) === 'custom' ? item.itemType : null,
          startAt,
          endAt,
          regDeadline: item.regDeadline,
          venueOrLink: item.link,
          notes: item.notes,
          source: 'gmail',
          externalId: item.messageId,
        });
      }
      await updateDoc(doc(db, 'users', uid, 'gmailInbox', item.messageId), {
        status: 'accepted',
        acceptedAs: 'event',
        updatedAt: serverTimestamp(),
      });
    },
    [uid, events, addEvent]
  );

  const dismissGmailItem = useCallback(
    async (item: GmailInboxItem) => {
      if (!uid) return;
      await updateDoc(doc(db, 'users', uid, 'gmailInbox', item.messageId), {
        status: 'dismissed',
        acceptedAs: null,
        updatedAt: serverTimestamp(),
      });
    },
    [uid]
  );

  const pendingGmailItems = useMemo(
    () => gmailInbox.filter((i) => i.status === 'pending'),
    [gmailInbox]
  );

  const needsReconnect = Boolean(integration?.connected && hasServerToken === false);

  return {
    integration,
    integrationLoading,
    pendingGmailItems,
    hasMoreInbox: gmailInbox.length >= inboxLimit,
    loadMoreInbox,
    inboxLoading,
    hasServerToken,
    needsReconnect,
    syncing,
    connecting,
    disconnecting,
    syncError,
    importNotice,
    dismissImportNotice: () => setImportNotice(null),
    connect,
    disconnect,
    syncNow,
    acceptGmailItemAsTask,
    acceptGmailItemAsEvent,
    dismissGmailItem,
  };
}
