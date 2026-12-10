import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, reportListenerError, OperationType } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';

/**
 * Friends study rooms (Study Lab → study with friends).
 *
 * Data:
 *   studyRooms/{roomId}            room settings + shared timer + memberUids
 *   studyRooms/{roomId}/members/{uid}   name, status, working on, focus minutes
 *   studyRooms/{roomId}/messages/{id}   short encouragement chat
 *   studyRoomCodes/{CODE}          → { roomId } so a code can only be looked up, never listed
 *
 * Kept cheap on purpose: the timer is stored as (phase, startedAtMs, durationSec)
 * and every device counts down locally, so nothing is written every second.
 */

export type RoomPhase = 'idle' | 'focus' | 'break';

export interface RoomTimer {
  phase: RoomPhase;
  startedAtMs: number;
  durationSec: number;
  paused: boolean;
  remainingSec: number;
}

export interface StudyRoom {
  id: string;
  name: string;
  emoji: string;
  code: string;
  hostUid: string;
  focusMin: 25 | 50;
  breakMin: 5 | 10;
  anyoneControls: boolean;
  memberUids: string[];
  timer: RoomTimer;
  sessionsDone: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type MemberStatus = 'focusing' | 'break' | 'idle' | 'away';

export interface RoomMember {
  uid: string;
  name: string;
  status: MemberStatus;
  workingOn: string;
  focusMinutes: number;
  lastSeenMs: number;
}

export interface RoomMessage {
  id: string;
  uid: string;
  name: string;
  text: string;
  createdAtMs: number;
}

export const MAX_ROOM_MEMBERS = 8;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INACTIVE_AFTER_MS = 24 * 60 * 60 * 1000;
const HEARTBEAT_MS = 2 * 60 * 1000;
export const AWAY_AFTER_MS = 5 * 60 * 1000;

const IDLE_TIMER: RoomTimer = { phase: 'idle', startedAtMs: 0, durationSec: 0, paused: false, remainingSec: 0 };

function randomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

/** Seconds left on the shared timer, computed locally from the room doc. */
export function secondsLeft(timer: RoomTimer, nowMs: number): number {
  if (timer.phase === 'idle') return 0;
  if (timer.paused) return Math.max(0, timer.remainingSec);
  return Math.max(0, Math.ceil(timer.durationSec - (nowMs - timer.startedAtMs) / 1000));
}

function toRoom(id: string, d: Record<string, unknown>): StudyRoom {
  const t = (d.timer ?? {}) as Partial<RoomTimer>;
  return {
    id,
    name: String(d.name ?? 'study room'),
    emoji: String(d.emoji ?? '📚'),
    code: String(d.code ?? ''),
    hostUid: String(d.hostUid ?? ''),
    focusMin: d.focusMin === 50 ? 50 : 25,
    breakMin: d.breakMin === 10 ? 10 : 5,
    anyoneControls: Boolean(d.anyoneControls),
    memberUids: Array.isArray(d.memberUids) ? (d.memberUids as string[]) : [],
    timer: {
      phase: t.phase === 'focus' || t.phase === 'break' ? t.phase : 'idle',
      startedAtMs: Number(t.startedAtMs) || 0,
      durationSec: Number(t.durationSec) || 0,
      paused: Boolean(t.paused),
      remainingSec: Number(t.remainingSec) || 0,
    },
    sessionsDone: Number(d.sessionsDone) || 0,
    createdAt: (d.createdAt as Timestamp) ?? null,
    updatedAt: (d.updatedAt as Timestamp) ?? null,
  };
}

function friendlyError(err: unknown, fallback: string): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code === 'permission-denied') return fallback;
  if (code === 'unavailable') return "you're offline — try again when you're back online.";
  if (code === 'resource-exhausted') return 'the app is very busy right now — try again later.';
  return fallback;
}

export function useFriendsStudyRooms(enabled = true) {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? null;
  const myName = useMemo(() => {
    const raw = (profile?.name || user?.displayName || 'friend').trim();
    return (raw.split(/\s+/)[0] || 'friend').slice(0, 40);
  }, [profile?.name, user?.displayName]);

  const [rooms, setRooms] = useState<StudyRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !uid) {
      setRooms([]);
      setRoomsLoading(false);
      return;
    }
    setRoomsLoading(true);
    const q = query(collection(db, 'studyRooms'), where('memberUids', 'array-contains', uid), limit(10));
    return onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const list = snap.docs
          .map((d) => toRoom(d.id, d.data()))
          .filter((r) => {
            const updated = r.updatedAt?.toMillis?.() ?? now;
            return now - updated < INACTIVE_AFTER_MS || r.hostUid === uid;
          })
          .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
        setRooms(list);
        setRoomsLoading(false);
      },
      (err) => {
        reportListenerError(err, OperationType.LIST, 'studyRooms');
        setRoomsLoading(false);
      }
    );
  }, [enabled, uid]);

  const writeMember = useCallback(
    async (roomId: string, patch: Partial<RoomMember> & { focusMinutes: number }) => {
      if (!uid) return;
      await setDoc(doc(db, 'studyRooms', roomId, 'members', uid), {
        name: myName,
        status: patch.status ?? 'idle',
        workingOn: (patch.workingOn ?? '').slice(0, 80),
        focusMinutes: Math.max(0, Math.round(patch.focusMinutes)),
        lastSeenMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    },
    [uid, myName]
  );

  const createRoom = useCallback(
    async (input: { name: string; emoji: string; focusMin: 25 | 50; breakMin: 5 | 10; anyoneControls: boolean }) => {
      if (!uid) return null;
      setBusy(true);
      setError(null);
      try {
        for (let attempt = 0; attempt < 4; attempt++) {
          const roomRef = doc(collection(db, 'studyRooms'));
          const code = randomCode();
          await setDoc(roomRef, {
            name: input.name.trim().slice(0, 40) || `${myName}'s room`,
            emoji: input.emoji || '📚',
            code,
            hostUid: uid,
            focusMin: input.focusMin,
            breakMin: input.breakMin,
            anyoneControls: input.anyoneControls,
            memberUids: [uid],
            timer: IDLE_TIMER,
            sessionsDone: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          try {
            await setDoc(doc(db, 'studyRoomCodes', code), {
              roomId: roomRef.id,
              hostUid: uid,
              createdAt: serverTimestamp(),
            });
          } catch {
            // Code already taken (very rare): remove this room and try a new code.
            await deleteDoc(roomRef).catch(() => undefined);
            continue;
          }
          await writeMember(roomRef.id, { status: 'idle', workingOn: '', focusMinutes: 0 });
          return roomRef.id;
        }
        setError("couldn't create a room right now — try again.");
        return null;
      } catch (err) {
        setError(friendlyError(err, "couldn't create the room. make sure you're signed in."));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [uid, myName, writeMember]
  );

  const joinByCode = useCallback(
    async (rawCode: string) => {
      if (!uid) return null;
      const code = normalizeCode(rawCode);
      if (code.length !== 6) {
        setError('room codes have 6 letters/numbers, like K7P2QX.');
        return null;
      }
      setBusy(true);
      setError(null);
      try {
        const codeSnap = await getDoc(doc(db, 'studyRoomCodes', code));
        if (!codeSnap.exists()) {
          setError("that code doesn't match any room. check it with your friend.");
          return null;
        }
        const roomId = String(codeSnap.data().roomId ?? '');
        const roomRef = doc(db, 'studyRooms', roomId);
        // Already a member? Reading the room only works for members.
        const already = await getDoc(roomRef)
          .then((s) => s.exists())
          .catch(() => false);
        if (!already) {
          await updateDoc(roomRef, { memberUids: arrayUnion(uid), updatedAt: serverTimestamp() });
        }
        const mine = await getDoc(doc(db, 'studyRooms', roomId, 'members', uid)).catch(() => null);
        if (!mine?.exists()) await writeMember(roomId, { status: 'idle', workingOn: '', focusMinutes: 0 });
        return roomId;
      } catch (err) {
        setError(friendlyError(err, `couldn't join — the room may be full (max ${MAX_ROOM_MEMBERS}) or closed.`));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [uid, writeMember]
  );

  const leaveRoom = useCallback(
    async (room: StudyRoom) => {
      if (!uid) return;
      setError(null);
      try {
        await deleteDoc(doc(db, 'studyRooms', room.id, 'members', uid)).catch(() => undefined);
        await updateDoc(doc(db, 'studyRooms', room.id), { memberUids: arrayRemove(uid), updatedAt: serverTimestamp() });
      } catch (err) {
        setError(friendlyError(err, "couldn't leave the room. try again."));
      }
    },
    [uid]
  );

  const closeRoom = useCallback(
    async (room: StudyRoom) => {
      if (!uid || room.hostUid !== uid) return;
      setError(null);
      try {
        await deleteDoc(doc(db, 'studyRoomCodes', room.code)).catch(() => undefined);
        await deleteDoc(doc(db, 'studyRooms', room.id));
      } catch (err) {
        setError(friendlyError(err, "couldn't close the room. try again."));
      }
    },
    [uid]
  );

  const removeMember = useCallback(
    async (room: StudyRoom, memberUid: string) => {
      if (!uid || room.hostUid !== uid || memberUid === uid) return;
      try {
        await updateDoc(doc(db, 'studyRooms', room.id), {
          memberUids: arrayRemove(memberUid),
          updatedAt: serverTimestamp(),
        });
        await deleteDoc(doc(db, 'studyRooms', room.id, 'members', memberUid)).catch(() => undefined);
      } catch (err) {
        setError(friendlyError(err, "couldn't remove that member."));
      }
    },
    [uid]
  );

  return {
    uid,
    myName,
    rooms,
    roomsLoading,
    busy,
    error,
    setError,
    createRoom,
    joinByCode,
    leaveRoom,
    closeRoom,
    removeMember,
    writeMember,
  };
}

/** Live data for one open room: room doc, members, chat, timer controls and presence. */
export function useStudyRoomLive(roomId: string | null, api: ReturnType<typeof useFriendsStudyRooms>) {
  const { uid, myName, writeMember } = api;
  const [room, setRoom] = useState<StudyRoom | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [gone, setGone] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [workingOn, setWorkingOnState] = useState('');
  const myFocusRef = useRef(0);
  const lastSessionsRef = useRef<number | null>(null);
  const advancingRef = useRef(false);

  useEffect(() => {
    setRoom(null);
    setMembers([]);
    setMessages([]);
    setGone(false);
    lastSessionsRef.current = null;
    if (!roomId || !uid) return;
    const unsubs = [
      onSnapshot(
        doc(db, 'studyRooms', roomId),
        (snap) => {
          if (!snap.exists()) {
            setGone(true);
            return;
          }
          setRoom(toRoom(snap.id, snap.data()));
        },
        () => setGone(true)
      ),
      onSnapshot(
        collection(db, 'studyRooms', roomId, 'members'),
        (snap) => {
          const list = snap.docs.map((d) => {
            const x = d.data();
            return {
              uid: d.id,
              name: String(x.name ?? 'friend'),
              status: (['focusing', 'break', 'idle', 'away'].includes(x.status) ? x.status : 'idle') as MemberStatus,
              workingOn: String(x.workingOn ?? ''),
              focusMinutes: Number(x.focusMinutes) || 0,
              lastSeenMs: Number(x.lastSeenMs) || 0,
            };
          });
          const me = list.find((m) => m.uid === uid);
          if (me) {
            myFocusRef.current = me.focusMinutes;
            setWorkingOnState((cur) => cur || me.workingOn);
          }
          setMembers(list);
        },
        (err) => reportListenerError(err, OperationType.LIST, `studyRooms/${roomId}/members`)
      ),
      onSnapshot(
        query(collection(db, 'studyRooms', roomId, 'messages'), orderBy('createdAt', 'desc'), limit(50)),
        (snap) => {
          setMessages(
            snap.docs
              .map((d) => {
                const x = d.data();
                return {
                  id: d.id,
                  uid: String(x.uid ?? ''),
                  name: String(x.name ?? 'friend'),
                  text: String(x.text ?? ''),
                  createdAtMs: (x.createdAt as Timestamp | null)?.toMillis?.() ?? Date.now(),
                };
              })
              .reverse()
          );
        },
        (err) => reportListenerError(err, OperationType.LIST, `studyRooms/${roomId}/messages`)
      ),
    ];
    return () => unsubs.forEach((u) => u());
  }, [roomId, uid]);

  // Local 1-second tick for the countdown (no writes).
  useEffect(() => {
    if (!roomId) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [roomId]);

  const isHost = Boolean(room && uid && room.hostUid === uid);
  const canControl = Boolean(room && (isHost || room.anyoneControls));
  const left = room ? secondsLeft(room.timer, now) : 0;
  const myStatus: MemberStatus = !room
    ? 'idle'
    : room.timer.phase === 'focus' && !room.timer.paused
    ? 'focusing'
    : room.timer.phase === 'break'
    ? 'break'
    : 'idle';

  // Credit my focus minutes each time a shared focus block finishes while I'm here.
  useEffect(() => {
    if (!room || !roomId) return;
    const prev = lastSessionsRef.current;
    lastSessionsRef.current = room.sessionsDone;
    if (prev !== null && room.sessionsDone > prev) {
      const credited = myFocusRef.current + room.focusMin * (room.sessionsDone - prev);
      myFocusRef.current = credited;
      void writeMember(roomId, { status: myStatus, workingOn, focusMinutes: credited }).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.sessionsDone]);

  // Presence: write when my status changes and every 2 minutes while the room is open.
  useEffect(() => {
    if (!roomId || !room || !uid) return;
    const write = () =>
      writeMember(roomId, { status: myStatus, workingOn, focusMinutes: myFocusRef.current }).catch(() => undefined);
    void write();
    const t = setInterval(write, HEARTBEAT_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, uid, myStatus, Boolean(room)]);

  // Mark myself away when I close the room.
  useEffect(() => {
    if (!roomId || !uid) return;
    const id = roomId;
    return () => {
      void writeMember(id, { status: 'away', workingOn, focusMinutes: myFocusRef.current }).catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, uid]);

  const setTimer = useCallback(
    async (timer: RoomTimer, extra: Record<string, unknown> = {}) => {
      if (!roomId) return;
      try {
        await updateDoc(doc(db, 'studyRooms', roomId), { timer, ...extra, updatedAt: serverTimestamp() });
      } catch (err) {
        api.setError(friendlyError(err, 'only the host can control the timer in this room.'));
      }
    },
    [roomId, api]
  );

  const startFocus = useCallback(() => {
    if (!room) return;
    const d = room.focusMin * 60;
    void setTimer({ phase: 'focus', startedAtMs: Date.now(), durationSec: d, paused: false, remainingSec: d });
  }, [room, setTimer]);

  const startBreak = useCallback(() => {
    if (!room) return;
    const d = room.breakMin * 60;
    void setTimer({ phase: 'break', startedAtMs: Date.now(), durationSec: d, paused: false, remainingSec: d });
  }, [room, setTimer]);

  const togglePause = useCallback(() => {
    if (!room || room.timer.phase === 'idle') return;
    const t = room.timer;
    if (t.paused) {
      void setTimer({ ...t, paused: false, startedAtMs: Date.now(), durationSec: t.remainingSec });
    } else {
      void setTimer({ ...t, paused: true, remainingSec: secondsLeft(t, Date.now()) });
    }
  }, [room, setTimer]);

  const stopTimer = useCallback(() => void setTimer(IDLE_TIMER), [setTimer]);

  /** Moves to the next phase; used by "skip" and automatically when the timer runs out. */
  const advance = useCallback(async () => {
    if (!roomId || advancingRef.current) return;
    advancingRef.current = true;
    try {
      await runTransaction(db, async (tx) => {
        const ref = doc(db, 'studyRooms', roomId);
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const r = toRoom(snap.id, snap.data());
        if (r.timer.phase === 'idle') return;
        if (r.timer.phase === 'focus') {
          const d = r.breakMin * 60;
          tx.update(ref, {
            timer: { phase: 'break', startedAtMs: Date.now(), durationSec: d, paused: false, remainingSec: d },
            sessionsDone: r.sessionsDone + 1,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(ref, { timer: IDLE_TIMER, updatedAt: serverTimestamp() });
        }
      });
    } catch {
      // Another friend already moved the timer on, or this device's clock is a bit ahead: try again next tick.
    } finally {
      advancingRef.current = false;
    }
  }, [roomId]);

  // Auto-advance when the shared timer hits zero (a few seconds' grace for clock differences).
  useEffect(() => {
    if (!room || room.timer.phase === 'idle' || room.timer.paused) return;
    const overdueSec = (now - room.timer.startedAtMs) / 1000 - room.timer.durationSec;
    if (overdueSec >= 2 && Math.floor(overdueSec) % 5 === 2) void advance();
  }, [now, room, advance]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!roomId || !uid) return false;
      const clean = text.trim().slice(0, 200);
      if (!clean) return false;
      try {
        await setDoc(doc(collection(db, 'studyRooms', roomId, 'messages')), {
          uid,
          name: myName,
          text: clean,
          createdAt: serverTimestamp(),
        });
        return true;
      } catch (err) {
        api.setError(friendlyError(err, "couldn't send that message."));
        return false;
      }
    },
    [roomId, uid, myName, api]
  );

  const saveWorkingOn = useCallback(
    async (text: string) => {
      if (!roomId) return;
      const clean = text.slice(0, 80);
      setWorkingOnState(clean);
      await writeMember(roomId, { status: myStatus, workingOn: clean, focusMinutes: myFocusRef.current }).catch(
        () => undefined
      );
    },
    [roomId, myStatus, writeMember]
  );

  return {
    room,
    members,
    messages,
    gone,
    now,
    left,
    isHost,
    canControl,
    myStatus,
    workingOn,
    setWorkingOnDraft: setWorkingOnState,
    saveWorkingOn,
    startFocus,
    startBreak,
    togglePause,
    stopTimer,
    advance,
    sendMessage,
  };
}
