import { useCallback, useEffect, useRef, useState } from 'react';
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
} from 'firebase/firestore';
import { trackEvent } from '../../lib/analytics';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { useAuth } from '../auth/AuthContext';
import type {
  DistractionItem,
  ExtraTimePercent,
  FocusMode,
  FocusSession,
} from '../../types';

export type FocusPhase =
  | 'idle'
  | 'running'
  | 'paused'
  | 'break_prompt'
  | 'break_running'
  | 'break_paused';

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // AudioContext blocked or unsupported
  }
}

export function useFocus(extraTimePercent: ExtraTimePercent = 0) {
  const { user, authReady, awardXp } = useAuth();
  const uid = user?.uid ?? null;

  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [sessionsLimit, setSessionsLimit] = useState<number>(30);
  const [distractions, setDistractions] = useState<DistractionItem[]>([]);

  // Timer configuration & state
  const [mode, setMode] = useState<FocusMode>('timer');
  const [focusMinutes, setFocusMinutes] = useState<number>(25);
  const [breakMinutes, setBreakMinutes] = useState<number>(5);
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(null);
  const [phase, setPhase] = useState<FocusPhase>('idle');
  const [fullscreenOpen, setFullscreenOpen] = useState<boolean>(false);

  // Timestamp-driven timing refs + tick render trigger
  const runStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const sessionOriginMsRef = useRef<number | null>(null);
  const completionLockRef = useRef<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!authReady || !uid) {
      setSessions([]);
      return;
    }

    const sessionsPath = `users/${uid}/focusSessions`;
    const sessionsQ = query(
      collection(db, sessionsPath),
      orderBy('endedAt', 'desc'),
      limit(sessionsLimit)
    );
    return onSnapshot(
      sessionsQ,
      (snap) => {
        setSessions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              mode: (data.mode as FocusMode) || 'timer',
              taskId: typeof data.taskId === 'string' ? data.taskId : null,
              startedAt: data.startedAt ?? null,
              endedAt: data.endedAt ?? null,
              durationSeconds:
                typeof data.durationSeconds === 'number' ? data.durationSeconds : 0,
            };
          })
        );
      },
      (err) => reportListenerError(err, OperationType.LIST, sessionsPath)
    );
  }, [authReady, uid, sessionsLimit]);

  useEffect(() => {
    if (!authReady || !uid || !fullscreenOpen) {
      if (!authReady || !uid) setDistractions([]);
      return;
    }

    const distPath = `users/${uid}/distractions`;
    const distQ = query(
      collection(db, distPath),
      orderBy('createdAt', 'asc'),
      limit(30)
    );
    return onSnapshot(
      distQ,
      (snap) => {
        setDistractions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              label: typeof data.label === 'string' ? data.label : '',
              createdAt: data.createdAt ?? null,
            };
          })
        );
      },
      (err) => reportListenerError(err, OperationType.LIST, distPath)
    );
  }, [authReady, uid, fullscreenOpen]);

  const loadMoreSessions = useCallback(() => {
    setSessionsLimit((n) => n + 30);
  }, []);

  const persistSession = useCallback(
    async (
      sessionMode: FocusMode,
      taskId: string | null,
      startedMs: number,
      endedMs: number,
      durationSeconds: number
    ) => {
      if (!uid || durationSeconds < 1) return;
      const clampedSecs = Math.min(86400, Math.max(1, Math.round(durationSeconds)));
      const path = `users/${uid}/focusSessions`;
      try {
        await addDoc(collection(db, path), {
          mode: sessionMode,
          taskId: taskId || null,
          startedAt: Timestamp.fromMillis(startedMs),
          endedAt: Timestamp.fromMillis(endedMs),
          durationSeconds: clampedSecs,
        });
        if (clampedSecs >= 10) {
          const xpEarned = Math.max(2, Math.floor(clampedSecs / 60) * 2);
          await awardXp(xpEarned);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, awardXp]
  );

  // Keep clock accurate using timestamps + visibilitychange listener
  useEffect(() => {
    if (phase !== 'running' && phase !== 'break_running') return;

    const updateNow = () => setNowMs(Date.now());
    updateNow();
    const interval = window.setInterval(updateNow, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') updateNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [phase]);

  const elapsedMs =
    phase === 'running' || phase === 'break_running'
      ? accumulatedMsRef.current +
        (runStartMsRef.current !== null ? Math.max(0, nowMs - runStartMsRef.current) : 0)
      : accumulatedMsRef.current;

  const effectiveFocusMinutes = Math.max(
    1,
    Math.round(focusMinutes * (1 + (extraTimePercent || 0) / 100))
  );
  const targetFocusMs = effectiveFocusMinutes * 60 * 1000;
  const targetBreakMs = breakMinutes * 60 * 1000;

  // Detect automatic timer / break completion based on timestamps
  useEffect(() => {
    if (phase === 'running' && mode === 'timer' && elapsedMs >= targetFocusMs) {
      if (completionLockRef.current) return;
      completionLockRef.current = true;
      const startMs = sessionOriginMsRef.current ?? Date.now() - targetFocusMs;
      const endMs = Date.now();
      runStartMsRef.current = null;
      accumulatedMsRef.current = 0;
      setPhase('break_prompt');
      playGentleChime();
      void persistSession('timer', linkedTaskId, startMs, endMs, effectiveFocusMinutes * 60);
    } else if (phase === 'break_running' && elapsedMs >= targetBreakMs) {
      runStartMsRef.current = null;
      accumulatedMsRef.current = 0;
      sessionOriginMsRef.current = null;
      completionLockRef.current = false;
      setPhase('idle');
      playGentleChime();
    }
  }, [
    phase,
    mode,
    elapsedMs,
    targetFocusMs,
    targetBreakMs,
    linkedTaskId,
    effectiveFocusMinutes,
    persistSession,
  ]);

  const startFocus = useCallback((openFullscreen = true) => {
    const now = Date.now();
    completionLockRef.current = false;
    accumulatedMsRef.current = 0;
    runStartMsRef.current = now;
    sessionOriginMsRef.current = now;
    setNowMs(now);
    setPhase('running');
    if (openFullscreen) setFullscreenOpen(true);
    void trackEvent('focus_started');
  }, []);

  const pauseFocus = useCallback(() => {
    if (phase !== 'running' && phase !== 'break_running') return;
    const now = Date.now();
    if (runStartMsRef.current !== null) {
      accumulatedMsRef.current += Math.max(0, now - runStartMsRef.current);
    }
    runStartMsRef.current = null;
    setNowMs(now);
    setPhase(phase === 'running' ? 'paused' : 'break_paused');
  }, [phase]);

  const resumeFocus = useCallback(() => {
    if (phase !== 'paused' && phase !== 'break_paused') return;
    const now = Date.now();
    runStartMsRef.current = now;
    setNowMs(now);
    setPhase(phase === 'paused' ? 'running' : 'break_running');
  }, [phase]);

  const stopAndSaveFocus = useCallback(async () => {
    const now = Date.now();
    const totalMs =
      phase === 'running'
        ? accumulatedMsRef.current +
          (runStartMsRef.current !== null ? Math.max(0, now - runStartMsRef.current) : 0)
        : accumulatedMsRef.current;

    const startMs = sessionOriginMsRef.current ?? now - totalMs;
    const secs = Math.floor(totalMs / 1000);

    runStartMsRef.current = null;
    accumulatedMsRef.current = 0;
    sessionOriginMsRef.current = null;
    completionLockRef.current = false;
    setPhase('idle');
    setFullscreenOpen(false);

    if (secs >= 5) {
      await persistSession(mode, linkedTaskId, startMs, now, secs);
    }
  }, [phase, mode, linkedTaskId, persistSession]);

  const startBreak = useCallback(() => {
    const now = Date.now();
    accumulatedMsRef.current = 0;
    runStartMsRef.current = now;
    setNowMs(now);
    setPhase('break_running');
  }, []);

  const skipBreak = useCallback(() => {
    runStartMsRef.current = null;
    accumulatedMsRef.current = 0;
    sessionOriginMsRef.current = null;
    completionLockRef.current = false;
    setPhase('idle');
  }, []);

  const addDistraction = useCallback(
    async (label: string) => {
      if (!uid) return;
      const trimmed = label.trim().slice(0, 80);
      if (!trimmed) return;
      const path = `users/${uid}/distractions`;
      try {
        await addDoc(collection(db, path), {
          label: trimmed,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid]
  );

  const deleteDistraction = useCallback(
    async (id: string) => {
      if (!uid) return;
      const path = `users/${uid}/distractions/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'distractions', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  // Display seconds
  let displaySeconds = 0;
  if (phase === 'idle') {
    displaySeconds = mode === 'timer' ? effectiveFocusMinutes * 60 : 0;
  } else if (phase === 'break_prompt') {
    displaySeconds = breakMinutes * 60;
  } else if (phase === 'break_running' || phase === 'break_paused') {
    displaySeconds = Math.max(0, Math.ceil((targetBreakMs - elapsedMs) / 1000));
  } else if (mode === 'timer') {
    displaySeconds = Math.max(0, Math.ceil((targetFocusMs - elapsedMs) / 1000));
  } else {
    displaySeconds = Math.floor(elapsedMs / 1000);
  }

  const elapsedFocusSeconds =
    phase === 'running' || phase === 'paused' ? Math.floor(elapsedMs / 1000) : 0;

  return {
    sessions,
    hasMoreSessions: sessions.length >= sessionsLimit,
    loadMoreSessions,
    distractions,
    mode,
    setMode,
    focusMinutes,
    effectiveFocusMinutes,
    setFocusMinutes,
    breakMinutes,
    setBreakMinutes,
    linkedTaskId,
    setLinkedTaskId,
    phase,
    displaySeconds,
    elapsedFocusSeconds,
    fullscreenOpen,
    setFullscreenOpen,
    startFocus,
    pauseFocus,
    resumeFocus,
    stopAndSaveFocus,
    startBreak,
    skipBreak,
    addDistraction,
    deleteDistraction,
  };
}
