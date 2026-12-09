import { useCallback, useEffect, useRef, useState } from 'react';
import {
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { createDebouncedWriter } from '../../lib/debounce';
import { auth, db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import type {
  QuietRoom,
  QuietRoomId,
  SocialPracticeScenario,
  SocialStepRecord,
  SocialSupportConfig,
} from '../../types';
import { useAuth } from '../auth/AuthContext';

export interface PracticeMessage {
  role: 'user' | 'model';
  text: string;
}

export const QUIET_ROOM_PRESETS: Array<{
  id: QuietRoomId;
  label: string;
  emoji: string;
  cycleMinutes: 25 | 50;
  vibe: string;
}> = [
  { id: 'library', label: 'the library', emoji: '📚', cycleMinutes: 50, vibe: 'long, steady 50-minute blocks' },
  { id: 'rainy_desk', label: 'rainy desk', emoji: '🌧️', cycleMinutes: 25, vibe: 'short 25-minute sprints' },
  { id: 'night_owl', label: 'night owl', emoji: '🦉', cycleMinutes: 25, vibe: 'late-night 25-minute sprints' },
];

const SESSION_KEY = 'unproc_quiet_room_session';

/** Monday of the current week as YYYY-MM-DD in local time. */
export function currentWeekKey(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function useSocialSupport(supportSocialEnabled: boolean, isWellbeingOpen = true) {
  const { user, isEmailVerified, profile } = useAuth();
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');

  const [config, setConfig] = useState<SocialSupportConfig>({ manualEnabled: false });
  const [weekStep, setWeekStep] = useState<SocialStepRecord | null>(null);
  const [rooms, setRooms] = useState<Partial<Record<QuietRoomId, QuietRoom>>>({});
  const [joinedRoom, setJoinedRoom] = useState<QuietRoomId | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const latestConfigRef = useRef<SocialSupportConfig>({ manualEnabled: false });
  const joinedRef = useRef<QuietRoomId | null>(null);
  const weekKey = currentWeekKey();

  const socialEnabled = canAccess && (supportSocialEnabled || config.manualEnabled);

  const configWriterRef = useRef(
    createDebouncedWriter<{ targetUid: string; manualEnabled: boolean }>(
      async ({ targetUid, manualEnabled }) => {
        const path = `users/${targetUid}/wellbeing/socialConfig`;
        try {
          await setDoc(doc(db, 'users', targetUid, 'wellbeing', 'socialConfig'), {
            manualEnabled,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      },
      300
    )
  );

  useEffect(() => {
    return () => {
      void configWriterRef.current.flush();
    };
  }, []);

  // Config listener
  useEffect(() => {
    if (!uid || !canAccess) {
      configWriterRef.current.cancel();
      latestConfigRef.current = { manualEnabled: false };
      setConfig({ manualEnabled: false });
      setWeekStep(null);
      return;
    }
    const cfgPath = `users/${uid}/wellbeing/socialConfig`;
    return onSnapshot(
      doc(db, 'users', uid, 'wellbeing', 'socialConfig'),
      (snap) => {
        const data = snap.data();
        const next: SocialSupportConfig = { manualEnabled: Boolean(data?.manualEnabled) };
        latestConfigRef.current = next;
        setConfig(next);
      },
      (err) => reportListenerError(err, OperationType.GET, cfgPath)
    );
  }, [uid, canAccess]);

  // Weekly step listener (only when Wellbeing social section is active)
  useEffect(() => {
    if (!uid || !canAccess) {
      setWeekStep(null);
      return;
    }
    if (!socialEnabled || !isWellbeingOpen) return;
    const stepPath = `users/${uid}/wellbeing/social/steps/${weekKey}`;
    return onSnapshot(
      doc(db, 'users', uid, 'wellbeing', 'social', 'steps', weekKey),
      (snap) => {
        if (!snap.exists()) {
          setWeekStep(null);
          return;
        }
        const data = snap.data();
        setWeekStep({
          id: snap.id,
          weekKey: String(data.weekKey ?? weekKey),
          text: String(data.text ?? ''),
          status: data.status === 'done' || data.status === 'skipped' ? data.status : 'active',
          createdAt: data.createdAt ?? null,
          updatedAt: data.updatedAt ?? null,
        } as SocialStepRecord);
      },
      (err) => reportListenerError(err, OperationType.GET, stepPath)
    );
  }, [uid, canAccess, weekKey, socialEnabled, isWellbeingOpen]);

  // Quiet room live counts (only when Wellbeing is open & social support is enabled)
  useEffect(() => {
    if (!uid || !canAccess || !socialEnabled || !isWellbeingOpen) {
      if (!uid || !canAccess || !socialEnabled) setRooms({});
      return;
    }
    const unsubs = QUIET_ROOM_PRESETS.map((preset) =>
      onSnapshot(
        doc(db, 'quietRooms', preset.id),
        (snap) => {
          setRooms((prev) => {
            const next = { ...prev };
            if (snap.exists()) {
              const d = snap.data();
              next[preset.id] = {
                id: preset.id,
                isPublic: true,
                label: String(d.label ?? preset.label),
                cycleMinutes: d.cycleMinutes === 50 ? 50 : 25,
                activeCount: typeof d.activeCount === 'number' ? Math.max(0, d.activeCount) : 0,
                updatedAt: d.updatedAt ?? null,
              } as QuietRoom;
            } else {
              delete next[preset.id];
            }
            return next;
          });
        },
        () => undefined
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [uid, canAccess, socialEnabled, isWellbeingOpen]);

  const saveConfig = useCallback(
    async (manualEnabled: boolean) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, ageBand);
        return;
      }
      if (latestConfigRef.current.manualEnabled === manualEnabled) return;
      latestConfigRef.current = { manualEnabled };
      setConfig({ manualEnabled });
      configWriterRef.current.schedule({ targetUid: uid, manualEnabled });
    },
    [uid, canAccess, isEmailVerified, ageBand]
  );

  const saveWeekStep = useCallback(
    async (text: string, status: SocialStepRecord['status'] = 'active') => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const clean = text.trim().slice(0, 180);
      if (!clean) return;
      const ref = doc(db, 'users', uid, 'wellbeing', 'social', 'steps', weekKey);
      const path = `users/${uid}/wellbeing/social/steps/${weekKey}`;
      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists()) {
            tx.set(ref, {
              weekKey,
              text: clean,
              status,
              createdAt: snap.data().createdAt,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(ref, {
              weekKey,
              text: clean,
              status,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, canAccess, weekKey]
  );

  const leaveRoomInternal = useCallback(
    async (roomId: QuietRoomId) => {
      if (!uid) return;
      const roomRef = doc(db, 'quietRooms', roomId);
      const sessRef = doc(db, 'quietRooms', roomId, 'sessions', uid);
      await runTransaction(db, async (tx) => {
        const roomSnap = await tx.get(roomRef);
        const sessSnap = await tx.get(sessRef);
        if (!sessSnap.exists()) return;
        tx.delete(sessRef);
        const count = roomSnap.exists() ? Number(roomSnap.data().activeCount ?? 0) : 0;
        if (roomSnap.exists() && count > 0) {
          tx.update(roomRef, { activeCount: count - 1, updatedAt: serverTimestamp() });
        }
      });
    },
    [uid]
  );

  // Clean up a session left behind by a closed tab on this device.
  useEffect(() => {
    if (!uid || !canAccess) return;
    let stale: QuietRoomId | null = null;
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { uid?: string; roomId?: QuietRoomId };
        if (parsed.uid === uid && QUIET_ROOM_PRESETS.some((p) => p.id === parsed.roomId)) {
          stale = parsed.roomId as QuietRoomId;
        }
      }
    } catch {
      // ignore
    }
    if (stale) {
      void leaveRoomInternal(stale)
        .catch(() => undefined)
        .finally(() => {
          try {
            window.localStorage.removeItem(SESSION_KEY);
          } catch {
            // ignore
          }
        });
    }
  }, [uid, canAccess, leaveRoomInternal]);

  const joinRoom = useCallback(
    async (roomId: QuietRoomId) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const preset = QUIET_ROOM_PRESETS.find((p) => p.id === roomId);
      if (!preset) return;
      setRoomBusy(true);
      try {
        if (joinedRef.current && joinedRef.current !== roomId) {
          await leaveRoomInternal(joinedRef.current).catch(() => undefined);
        }
        const roomRef = doc(db, 'quietRooms', roomId);
        const sessRef = doc(db, 'quietRooms', roomId, 'sessions', uid);
        await runTransaction(db, async (tx) => {
          const roomSnap = await tx.get(roomRef);
          const sessSnap = await tx.get(sessRef);
          tx.set(sessRef, {
            active: true,
            expiresAtMs: Date.now() + preset.cycleMinutes * 2 * 60_000,
            updatedAt: serverTimestamp(),
          });
          if (!roomSnap.exists()) {
            tx.set(roomRef, {
              isPublic: true,
              label: preset.label,
              cycleMinutes: preset.cycleMinutes,
              activeCount: 1,
              updatedAt: serverTimestamp(),
            });
          } else {
            const count = Number(roomSnap.data().activeCount ?? 0);
            tx.update(roomRef, {
              activeCount: sessSnap.exists() ? count : count + 1,
              updatedAt: serverTimestamp(),
            });
          }
        });
        joinedRef.current = roomId;
        setJoinedRoom(roomId);
        try {
          window.localStorage.setItem(SESSION_KEY, JSON.stringify({ uid, roomId }));
        } catch {
          // ignore
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `quietRooms/${roomId}`);
      } finally {
        setRoomBusy(false);
      }
    },
    [uid, canAccess, leaveRoomInternal]
  );

  const leaveRoom = useCallback(async () => {
    const current = joinedRef.current;
    if (!current) return;
    setRoomBusy(true);
    try {
      await leaveRoomInternal(current);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `quietRooms/${current}`);
    } finally {
      joinedRef.current = null;
      setJoinedRoom(null);
      setRoomBusy(false);
      try {
        window.localStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore
      }
    }
  }, [leaveRoomInternal]);

  // Leave when the hook unmounts (sign-out, closing the view tree).
  useEffect(() => {
    return () => {
      const current = joinedRef.current;
      if (current) void leaveRoomInternal(current).catch(() => undefined);
    };
  }, [leaveRoomInternal]);

  const callPractice = useCallback(
    async (
      scenario: SocialPracticeScenario,
      action: 'turn' | 'feedback',
      messages: PracticeMessage[],
      customContext?: string
    ): Promise<string> => {
      const currentUser = auth.currentUser;
      if (!uid || !currentUser) throw new Error('Please sign in first.');
      const token = await currentUser.getIdToken();
      const resp = await fetch('/api/social/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          scenario,
          action,
          ...(customContext && customContext.trim()
            ? { customContext: customContext.trim().slice(0, 400) }
            : {}),
          messages: messages.slice(-24).map((m) => ({ role: m.role, text: m.text.slice(0, 2000) })),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!resp.ok || !data.reply) {
        throw new Error(sanitizeAiErrorMessage(data.error, 'Practice partner is busy — try again in a moment.'));
      }
      return data.reply;
    },
    [uid]
  );

  return {
    socialEnabled,
    config,
    saveConfig,
    weekKey,
    weekStep,
    saveWeekStep,
    rooms,
    joinedRoom,
    roomBusy,
    joinRoom,
    leaveRoom,
    callPractice,
  };
}
