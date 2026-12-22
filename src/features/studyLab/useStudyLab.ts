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
import { auth, db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { useAuth } from '../auth/AuthContext';
import type {
  StudyCheatSheet,
  StudyDifficulty,
  StudyFlashcard,
  StudyMockTest,
  StudyPracticeSet,
  StudyPyqAnalysis,
  StudyQuizSet,
  StudySourceType,
  StudySubject,
  StudyUnit,
  TopicPerformance,
} from '../../types';

export interface StudyFilePayload {
  name: string;
  mimeType: string;
  dataBase64: string;
}

export function getWeakTopicsForSubject(subject: StudySubject | null): Array<{
  topicTitle: string;
  accuracyPct: number;
  attempts: number;
}> {
  if (!subject) return [];
  const entries = Object.entries(subject.topicStats ?? {});
  return entries
    .map(([topicTitle, perf]) => {
      const pct =
        perf.attempts > 0
          ? Math.round((perf.correct / perf.attempts) * 100)
          : perf.lastScorePct;
      return {
        topicTitle,
        accuracyPct: pct,
        attempts: perf.attempts,
      };
    })
    .filter((item) => item.attempts > 0 && item.accuracyPct < 75)
    .sort((a, b) => a.accuracyPct - b.accuracyPct);
}

export function useStudyLab(enabled = true) {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;

  const [subjects, setSubjects] = useState<StudySubject[]>([]);
  const [flashcards, setFlashcards] = useState<StudyFlashcard[]>([]);
  const [flashcardsLimit, setFlashcardsLimit] = useState(80);
  const [quizzes, setQuizzes] = useState<StudyQuizSet[]>([]);
  const [practiceSets, setPracticeSets] = useState<StudyPracticeSet[]>([]);
  const [notes, setNotes] = useState<StudyCheatSheet[]>([]);
  const [mockTests, setMockTests] = useState<StudyMockTest[]>([]);
  const [pyqs, setPyqs] = useState<StudyPyqAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid) {
      setSubjects([]);
      setQuizzes([]);
      setPracticeSets([]);
      setNotes([]);
      setMockTests([]);
      setPyqs([]);
      setLoading(false);
      return;
    }
    if (!enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const base = `users/${uid}/studyLab/main`;

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/subjects`), orderBy('createdAt', 'desc'), limit(30)),
        (snap) => {
          setSubjects(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                name: typeof data.name === 'string' ? data.name : 'Subject',
                linkedEventId: typeof data.linkedEventId === 'string' ? data.linkedEventId : null,
                sourceFileName: typeof data.sourceFileName === 'string' ? data.sourceFileName : null,
                sourceType: (data.sourceType as StudySourceType) || 'text',
                rawExcerpt: typeof data.rawExcerpt === 'string' ? data.rawExcerpt : '',
                units: Array.isArray(data.units) ? (data.units as StudyUnit[]) : [],
                topicStats:
                  data.topicStats && typeof data.topicStats === 'object'
                    ? (data.topicStats as Record<string, TopicPerformance>)
                    : {},
                topicChecks:
                  data.topicChecks && typeof data.topicChecks === 'object'
                    ? (data.topicChecks as Record<string, number>)
                    : {},
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            })
          );
          setLoading(false);
        },
        (err) => {
          setLoading(false);
          reportListenerError(err, OperationType.LIST, `${base}/subjects`);
        }
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/quizzes`), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          setQuizzes(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                subjectId: String(data.subjectId || ''),
                unitId: String(data.unitId || ''),
                topicId: typeof data.topicId === 'string' ? data.topicId : null,
                topicTitle: String(data.topicTitle || ''),
                difficulty: (data.difficulty as StudyDifficulty) || 'medium',
                focusedWeakTopics: Boolean(data.focusedWeakTopics),
                questions: Array.isArray(data.questions) ? data.questions : [],
                scoreCorrect: typeof data.scoreCorrect === 'number' ? data.scoreCorrect : 0,
                scoreTotal: typeof data.scoreTotal === 'number' ? data.scoreTotal : 1,
                completed: Boolean(data.completed),
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            })
          );
        },
        (err) => reportListenerError(err, OperationType.LIST, `${base}/quizzes`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/practice`), orderBy('createdAt', 'desc'), limit(20)),
        (snap) => {
          setPracticeSets(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                subjectId: String(data.subjectId || ''),
                unitId: String(data.unitId || ''),
                topicId: typeof data.topicId === 'string' ? data.topicId : null,
                topicTitle: String(data.topicTitle || ''),
                difficulty: (data.difficulty as StudyDifficulty) || 'medium',
                questions: Array.isArray(data.questions) ? data.questions : [],
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            })
          );
        },
        (err) => reportListenerError(err, OperationType.LIST, `${base}/practice`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/notes`), orderBy('createdAt', 'desc'), limit(25)),
        (snap) => {
          setNotes(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                subjectId: String(data.subjectId || ''),
                unitId: String(data.unitId || ''),
                topicId: typeof data.topicId === 'string' ? data.topicId : null,
                title: String(data.title || ''),
                difficulty: (data.difficulty as StudyDifficulty) || 'medium',
                keyFormulas: Array.isArray(data.keyFormulas) ? data.keyFormulas : [],
                bulletSummary: Array.isArray(data.bulletSummary) ? data.bulletSummary : [],
                commonTraps: Array.isArray(data.commonTraps) ? data.commonTraps : [],
                cheatSheetMarkdown: String(data.cheatSheetMarkdown || ''),
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            })
          );
        },
        (err) => reportListenerError(err, OperationType.LIST, `${base}/notes`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/mockTests`), orderBy('createdAt', 'desc'), limit(15)),
        (snap) => {
          setMockTests(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                subjectId: String(data.subjectId || ''),
                title: String(data.title || 'Mock Test'),
                difficulty: (data.difficulty as StudyDifficulty) || 'medium',
                durationMinutes: typeof data.durationMinutes === 'number' ? data.durationMinutes : 30,
                totalMarks: typeof data.totalMarks === 'number' ? data.totalMarks : 30,
                questions: Array.isArray(data.questions) ? data.questions : [],
                startedAtMs: typeof data.startedAtMs === 'number' ? data.startedAtMs : null,
                submittedAtMs: typeof data.submittedAtMs === 'number' ? data.submittedAtMs : null,
                scoreEarned: typeof data.scoreEarned === 'number' ? data.scoreEarned : 0,
                scorePossible: typeof data.scorePossible === 'number' ? data.scorePossible : 1,
                status:
                  data.status === 'in_progress' || data.status === 'submitted'
                    ? data.status
                    : 'ready',
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            })
          );
        },
        (err) => reportListenerError(err, OperationType.LIST, `${base}/mockTests`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, `${base}/pyqs`), orderBy('createdAt', 'desc'), limit(15)),
        (snap) => {
          setPyqs(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                subjectId: String(data.subjectId || ''),
                paperTitle: String(data.paperTitle || 'PYQ Analysis'),
                sourceFileName: typeof data.sourceFileName === 'string' ? data.sourceFileName : null,
                difficulty: (data.difficulty as StudyDifficulty) || 'medium',
                repeatedTopics: Array.isArray(data.repeatedTopics) ? data.repeatedTopics : [],
                similarQuestions: Array.isArray(data.similarQuestions) ? data.similarQuestions : [],
                createdAt: data.createdAt ?? null,
                updatedAt: data.updatedAt ?? null,
              };
            })
          );
        },
        (err) => reportListenerError(err, OperationType.LIST, `${base}/pyqs`)
      )
    );

    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, uid, enabled]);

  useEffect(() => {
    if (!authReady || !uid) {
      setFlashcards([]);
      return;
    }
    if (!enabled) return;

    const base = `users/${uid}/studyLab/main`;
    return onSnapshot(
      query(collection(db, `${base}/flashcards`), orderBy('dueAtMs', 'asc'), limit(flashcardsLimit)),
      (snap) => {
        setFlashcards(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              subjectId: String(data.subjectId || ''),
              unitId: String(data.unitId || ''),
              topicId: typeof data.topicId === 'string' ? data.topicId : null,
              topicTitle: String(data.topicTitle || ''),
              difficulty: (data.difficulty as StudyDifficulty) || 'medium',
              front: String(data.front || ''),
              back: String(data.back || ''),
              ease: typeof data.ease === 'number' ? data.ease : 2.5,
              intervalDays: typeof data.intervalDays === 'number' ? data.intervalDays : 0,
              reps: typeof data.reps === 'number' ? data.reps : 0,
              lapses: typeof data.lapses === 'number' ? data.lapses : 0,
              dueAtMs: typeof data.dueAtMs === 'number' ? data.dueAtMs : Date.now(),
              lastRated:
                data.lastRated === 'hard' || data.lastRated === 'good' || data.lastRated === 'easy'
                  ? data.lastRated
                  : null,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        );
      },
      (err) => reportListenerError(err, OperationType.LIST, `${base}/flashcards`)
    );
  }, [authReady, uid, enabled, flashcardsLimit]);

  const loadMoreFlashcards = useCallback(() => {
    setFlashcardsLimit((n) => n + 80);
  }, []);

  const uploadAndParseSyllabus = useCallback(
    async (params: {
      subjectHint: string;
      pastedText: string;
      file: StudyFilePayload | null;
      linkedEventId: string | null;
    }): Promise<string | null> => {
      if (!uid) return null;
      const currentUser = auth.currentUser;
      if (!currentUser) return null;

      setBusyAction('parse');
      setError(null);
      try {
        const idToken = await currentUser.getIdToken();
        const res = await fetch('/api/study-lab/parse-syllabus', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            subjectHint: params.subjectHint,
            pastedText: params.pastedText,
            file: params.file,
          }),
        });
        const data = (await res.json()) as {
          subjectName?: string;
          rawExcerpt?: string;
          sourceType?: StudySourceType;
          sourceFileName?: string | null;
          units?: StudyUnit[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Could not parse syllabus.');

        const path = `users/${uid}/studyLab/main/subjects`;
        const refDoc = await addDoc(collection(db, path), {
          name: String(data.subjectName || 'Untitled Course').slice(0, 160),
          linkedEventId: params.linkedEventId || null,
          sourceFileName: data.sourceFileName ?? null,
          sourceType: data.sourceType || 'text',
          rawExcerpt: String(data.rawExcerpt || '').slice(0, 4000),
          units: Array.isArray(data.units) ? data.units.slice(0, 30) : [],
          topicStats: {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (err) {
        setError(sanitizeAiErrorMessage(err));
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [uid]
  );

  const updateSubject = useCallback(
    async (
      subjectId: string,
      patch: { name?: string; linkedEventId?: string | null; units?: StudyUnit[] }
    ) => {
      if (!uid) return;
      const existing = subjects.find((s) => s.id === subjectId);
      if (!existing) return;
      const path = `users/${uid}/studyLab/main/subjects/${subjectId}`;
      try {
        await updateDoc(doc(db, path), {
          name: (patch.name ?? existing.name).trim().slice(0, 160) || existing.name,
          linkedEventId:
            patch.linkedEventId !== undefined ? patch.linkedEventId : existing.linkedEventId,
          units: patch.units ?? existing.units,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, subjects]
  );

  /** Creates a subject typed in by hand (no syllabus upload or AI needed). */
  const createManualSubject = useCallback(
    async (name: string, units: StudyUnit[]): Promise<string | null> => {
      if (!uid) return null;
      const path = `users/${uid}/studyLab/main/subjects`;
      try {
        const refDoc = await addDoc(collection(db, path), {
          name: name.trim().slice(0, 160) || 'My subject',
          linkedEventId: null,
          sourceFileName: null,
          sourceType: 'text',
          rawExcerpt: '',
          units: units.slice(0, 30),
          topicStats: {},
          topicChecks: {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
        return null;
      }
    },
    [uid]
  );

  /** Ticks / unticks topics in the syllabus checklist (several at once for "whole unit"). */
  const setTopicsChecked = useCallback(
    async (subjectId: string, topicIds: string[], checked: boolean) => {
      if (!uid || topicIds.length === 0) return;
      const existing = subjects.find((s) => s.id === subjectId);
      if (!existing) return;
      const next: Record<string, number> = { ...existing.topicChecks };
      const now = Date.now();
      for (const id of topicIds) {
        if (checked) next[id] = next[id] ?? now;
        else delete next[id];
      }
      // Drop ticks for topics that no longer exist in the syllabus.
      const valid = new Set<string>();
      existing.units.forEach((u) => {
        valid.add(u.id);
        u.topics.forEach((t) => valid.add(t.id));
      });
      Object.keys(next).forEach((k) => {
        if (!valid.has(k)) delete next[k];
      });
      setSubjects((prev) => prev.map((s) => (s.id === subjectId ? { ...s, topicChecks: next } : s)));
      const path = `users/${uid}/studyLab/main/subjects/${subjectId}`;
      try {
        await updateDoc(doc(db, path), { topicChecks: next, updatedAt: serverTimestamp() });
      } catch (err) {
        setSubjects((prev) => prev.map((s) => (s.id === subjectId ? { ...s, topicChecks: existing.topicChecks } : s)));
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, subjects]
  );

  const deleteSubject = useCallback(
    async (subjectId: string) => {
      if (!uid) return;
      const path = `users/${uid}/studyLab/main/subjects/${subjectId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const generateMaterial = useCallback(
    async (params: {
      kind: 'flashcards' | 'quiz' | 'practice' | 'notes' | 'mock_test';
      subject: StudySubject;
      unitId: string;
      topicId: string | null;
      difficulty: StudyDifficulty;
      focusWeakTopics?: boolean;
      durationMinutes?: number;
      customInstructions?: string;
      count?: number;
    }): Promise<string | null> => {
      if (!uid) return null;
      const currentUser = auth.currentUser;
      if (!currentUser) return null;

      const { kind, subject, unitId, topicId, difficulty, focusWeakTopics, durationMinutes, customInstructions, count } =
        params;
      const unitObj = subject.units.find((u) => u.id === unitId) ?? subject.units[0];
      const topicObj = topicId
        ? unitObj?.topics.find((t) => t.id === topicId) ?? null
        : null;
      const scopeTopics =
        kind === 'mock_test'
          ? subject.units.flatMap((u) => u.topics.map((t) => t.title))
          : topicObj
          ? [topicObj.title]
          : unitObj?.topics.map((t) => t.title) ?? [];
      const weakTopics = getWeakTopicsForSubject(subject).map((w) => w.topicTitle);

      setBusyAction(kind);
      setError(null);
      try {
        const idToken = await currentUser.getIdToken();
        const res = await fetch('/api/study-lab/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            kind,
            subjectName: subject.name,
            unitTitle: kind === 'mock_test' ? 'Full Syllabus' : unitObj?.title || subject.name,
            topicTitle: topicObj?.title || '',
            allTopics: scopeTopics,
            weakTopics,
            rawExcerpt: subject.rawExcerpt,
            difficulty,
            focusWeakTopics: Boolean(focusWeakTopics),
            durationMinutes: durationMinutes ?? 30,
            ...(customInstructions?.trim() ? { customInstructions: customInstructions.trim().slice(0, 1000) } : {}),
            ...(count ? { count: Math.max(3, Math.min(30, Math.round(count))) } : {}),
          }),
        });
        const data = (await res.json()) as Record<string, unknown>;
        if (!res.ok) {
          throw new Error(
            typeof data.error === 'string' ? data.error : 'Failed to generate content.'
          );
        }

        const base = `users/${uid}/studyLab/main`;

        if (kind === 'flashcards') {
          const rawCards = Array.isArray(data.cards) ? data.cards : [];
          const nowMs = Date.now();
          let firstId: string | null = null;
          for (const item of rawCards) {
            const c = item as { topicTitle?: string; front?: string; back?: string };
            if (!c.front || !c.back) continue;
            const docRef = await addDoc(collection(db, `${base}/flashcards`), {
              subjectId: subject.id,
              unitId: unitObj?.id || 'unit_1',
              topicId: topicObj?.id ?? null,
              topicTitle: String(c.topicTitle || topicObj?.title || unitObj?.title || subject.name).slice(0, 180),
              difficulty,
              front: String(c.front).slice(0, 600),
              back: String(c.back).slice(0, 1500),
              ease: 2.5,
              intervalDays: 0,
              reps: 0,
              lapses: 0,
              dueAtMs: nowMs,
              lastRated: null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            if (!firstId) firstId = docRef.id;
          }
          return firstId;
        }

        if (kind === 'quiz') {
          const qs = Array.isArray(data.questions)
            ? data.questions.map((q) => {
                const item = q as Record<string, unknown>;
                return {
                  id: String(item.id || `mcq_${Math.random().toString(36).slice(2, 7)}`),
                  topicId: topicObj?.id ?? null,
                  topicTitle: String(item.topicTitle || topicObj?.title || unitObj?.title || subject.name),
                  question: String(item.question || ''),
                  options: Array.isArray(item.options) ? item.options : [],
                  correctIndex: Number(item.correctIndex) || 0,
                  explanation: String(item.explanation || ''),
                  selectedIndex: null,
                };
              })
            : [];
          if (qs.length === 0) throw new Error('No MCQ questions were generated.');
          const docRef = await addDoc(collection(db, `${base}/quizzes`), {
            subjectId: subject.id,
            unitId: unitObj?.id || 'unit_1',
            topicId: topicObj?.id ?? null,
            topicTitle: topicObj?.title || unitObj?.title || subject.name,
            difficulty,
            focusedWeakTopics: Boolean(focusWeakTopics && weakTopics.length > 0),
            questions: qs,
            scoreCorrect: 0,
            scoreTotal: qs.length,
            completed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return docRef.id;
        }

        if (kind === 'practice') {
          const qs = Array.isArray(data.questions) ? data.questions : [];
          if (qs.length === 0) throw new Error('No practice questions were generated.');
          const docRef = await addDoc(collection(db, `${base}/practice`), {
            subjectId: subject.id,
            unitId: unitObj?.id || 'unit_1',
            topicId: topicObj?.id ?? null,
            topicTitle: topicObj?.title || unitObj?.title || subject.name,
            difficulty,
            questions: qs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return docRef.id;
        }

        if (kind === 'notes') {
          const docRef = await addDoc(collection(db, `${base}/notes`), {
            subjectId: subject.id,
            unitId: unitObj?.id || 'unit_1',
            topicId: topicObj?.id ?? null,
            title: String(data.title || `${topicObj?.title || unitObj?.title || subject.name} notes`).slice(0, 180),
            difficulty,
            keyFormulas: Array.isArray(data.keyFormulas) ? data.keyFormulas : [],
            bulletSummary: Array.isArray(data.bulletSummary) ? data.bulletSummary : [],
            commonTraps: Array.isArray(data.commonTraps) ? data.commonTraps : [],
            cheatSheetMarkdown: String(data.cheatSheetMarkdown || '').slice(0, 12000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return docRef.id;
        }

        // mock_test
        const qs = Array.isArray(data.questions) ? data.questions : [];
        if (qs.length === 0) throw new Error('No mock test questions were generated.');
        const totalMarks = Number(data.totalMarks) || 30;
        const docRef = await addDoc(collection(db, `${base}/mockTests`), {
          subjectId: subject.id,
          title: String(data.title || `${subject.name} Mock Test`).slice(0, 180),
          difficulty,
          durationMinutes: Number(data.durationMinutes) || 30,
          totalMarks,
          questions: qs,
          startedAtMs: null,
          submittedAtMs: null,
          scoreEarned: 0,
          scorePossible: totalMarks,
          status: 'ready',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return docRef.id;
      } catch (err) {
        setError(sanitizeAiErrorMessage(err));
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [uid]
  );

  const rateFlashcard = useCallback(
    async (card: StudyFlashcard, rating: 'hard' | 'good' | 'easy') => {
      if (!uid) return;
      const now = Date.now();
      let nextEase = card.ease;
      let nextInterval = card.intervalDays;
      let nextReps = card.reps;
      let nextLapses = card.lapses;
      let dueAtMs = now;

      if (rating === 'hard') {
        nextEase = Math.max(1.3, Number((card.ease - 0.2).toFixed(2)));
        nextInterval = 0;
        nextReps = 0;
        nextLapses = card.lapses + 1;
        // Resurface hard cards quickly (1 minute) so they show up more often
        dueAtMs = now + 60 * 1000;
      } else if (rating === 'good') {
        nextReps = card.reps + 1;
        nextInterval =
          card.reps === 0 ? 1 : card.reps === 1 ? 3 : Math.round(card.intervalDays * card.ease);
        dueAtMs = now + Math.max(1, nextInterval) * 24 * 60 * 60 * 1000;
      } else {
        nextEase = Math.min(3.2, Number((card.ease + 0.15).toFixed(2)));
        nextReps = card.reps + 1;
        nextInterval = Math.max(3, Math.round((card.intervalDays || 1) * card.ease * 1.4));
        dueAtMs = now + nextInterval * 24 * 60 * 60 * 1000;
      }

      const path = `users/${uid}/studyLab/main/flashcards/${card.id}`;
      try {
        await updateDoc(doc(db, path), {
          ease: nextEase,
          intervalDays: nextInterval,
          reps: nextReps,
          lapses: nextLapses,
          dueAtMs,
          lastRated: rating,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const deleteFlashcard = useCallback(
    async (cardId: string) => {
      if (!uid) return;
      const path = `users/${uid}/studyLab/main/flashcards/${cardId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const recordTopicOutcomes = useCallback(
    async (
      subjectId: string,
      results: Array<{ topicTitle: string; isCorrect: boolean }>
    ) => {
      if (!uid || results.length === 0) return;
      const subject = subjects.find((s) => s.id === subjectId);
      if (!subject) return;

      const nextStats: Record<string, TopicPerformance> = { ...(subject.topicStats ?? {}) };
      const byTopic: Record<string, { total: number; correct: number }> = {};

      for (const r of results) {
        const key = r.topicTitle.trim().slice(0, 140) || subject.name;
        if (!byTopic[key]) byTopic[key] = { total: 0, correct: 0 };
        byTopic[key].total += 1;
        if (r.isCorrect) byTopic[key].correct += 1;
      }

      const nowIso = new Date().toISOString();
      for (const [topicKey, batch] of Object.entries(byTopic)) {
        const prev = nextStats[topicKey] ?? {
          attempts: 0,
          correct: 0,
          lastScorePct: 100,
          updatedAtIso: nowIso,
        };
        const attempts = prev.attempts + batch.total;
        const correct = prev.correct + batch.correct;
        const lastScorePct = Math.round((batch.correct / batch.total) * 100);
        nextStats[topicKey] = {
          attempts,
          correct,
          lastScorePct,
          updatedAtIso: nowIso,
        };
      }

      const path = `users/${uid}/studyLab/main/subjects/${subjectId}`;
      try {
        await updateDoc(doc(db, path), {
          topicStats: nextStats,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, subjects]
  );

  const answerQuizQuestion = useCallback(
    async (quiz: StudyQuizSet, questionId: string, selectedIndex: number) => {
      if (!uid) return;
      const targetQ = quiz.questions.find((q) => q.id === questionId);
      if (!targetQ || targetQ.selectedIndex !== null) return;

      const updatedQuestions = quiz.questions.map((q) =>
        q.id === questionId ? { ...q, selectedIndex } : q
      );
      const scoreCorrect = updatedQuestions.filter(
        (q) => q.selectedIndex !== null && q.selectedIndex === q.correctIndex
      ).length;
      const completed = updatedQuestions.every((q) => q.selectedIndex !== null);

      const path = `users/${uid}/studyLab/main/quizzes/${quiz.id}`;
      try {
        await updateDoc(doc(db, path), {
          questions: updatedQuestions,
          scoreCorrect,
          completed,
          updatedAt: serverTimestamp(),
        });

        await recordTopicOutcomes(quiz.subjectId, [
          {
            topicTitle: targetQ.topicTitle || quiz.topicTitle,
            isCorrect: selectedIndex === targetQ.correctIndex,
          },
        ]);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, recordTopicOutcomes]
  );

  const togglePracticeSelfCheck = useCallback(
    async (practiceSet: StudyPracticeSet, questionId: string) => {
      if (!uid) return;
      const updated = practiceSet.questions.map((q) =>
        q.id === questionId ? { ...q, selfChecked: !q.selfChecked } : q
      );
      const path = `users/${uid}/studyLab/main/practice/${practiceSet.id}`;
      try {
        await updateDoc(doc(db, path), {
          questions: updated,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const startMockTest = useCallback(
    async (test: StudyMockTest) => {
      if (!uid || test.status !== 'ready') return;
      const path = `users/${uid}/studyLab/main/mockTests/${test.id}`;
      try {
        await updateDoc(doc(db, path), {
          startedAtMs: Date.now(),
          status: 'in_progress',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const saveMockProgressAndSubmit = useCallback(
    async (
      test: StudyMockTest,
      draftQuestions: StudyMockTest['questions'],
      submit: boolean
    ) => {
      if (!uid) return;
      let scoreEarned = 0;
      const mcqOutcomes: Array<{ topicTitle: string; isCorrect: boolean }> = [];

      if (submit) {
        for (const q of draftQuestions) {
          if (q.kind === 'mcq') {
            const isCorrect =
              q.userSelectedIndex !== null && q.userSelectedIndex === q.correctIndex;
            if (isCorrect) scoreEarned += q.marks;
            mcqOutcomes.push({ topicTitle: q.topicTitle, isCorrect });
          } else if (q.userAnswerText.trim().length >= 25) {
            // Self-assessed written attempt completion credit pending rubric review
            scoreEarned += Math.round(q.marks * 0.6);
          }
        }
      }

      const path = `users/${uid}/studyLab/main/mockTests/${test.id}`;
      try {
        await updateDoc(doc(db, path), {
          questions: draftQuestions,
          ...(submit
            ? {
                submittedAtMs: Date.now(),
                scoreEarned,
                status: 'submitted',
              }
            : {}),
          updatedAt: serverTimestamp(),
        });
        if (submit && mcqOutcomes.length > 0) {
          await recordTopicOutcomes(test.subjectId, mcqOutcomes);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, recordTopicOutcomes]
  );

  const analyzePyq = useCallback(
    async (params: {
      subject: StudySubject;
      paperTitle: string;
      difficulty: StudyDifficulty;
      pastedText: string;
      file: StudyFilePayload | null;
    }): Promise<string | null> => {
      if (!uid) return null;
      const currentUser = auth.currentUser;
      if (!currentUser) return null;

      setBusyAction('pyq');
      setError(null);
      try {
        const idToken = await currentUser.getIdToken();
        const unitsSummary = params.subject.units
          .map((u) => `${u.title}: ${u.topics.map((t) => t.title).join(', ')}`)
          .join('\n');

        const res = await fetch('/api/study-lab/analyze-pyq', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            subjectName: params.subject.name,
            unitsSummary,
            difficulty: params.difficulty,
            paperTitle: params.paperTitle,
            pastedText: params.pastedText,
            file: params.file,
          }),
        });

        const data = (await res.json()) as {
          paperTitle?: string;
          sourceFileName?: string | null;
          repeatedTopics?: StudyPyqAnalysis['repeatedTopics'];
          similarQuestions?: StudyPyqAnalysis['similarQuestions'];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Could not analyze PYQ paper.');

        const path = `users/${uid}/studyLab/main/pyqs`;
        const refDoc = await addDoc(collection(db, path), {
          subjectId: params.subject.id,
          paperTitle: String(data.paperTitle || params.paperTitle || 'PYQ Analysis').slice(0, 180),
          sourceFileName: data.sourceFileName ?? null,
          difficulty: params.difficulty,
          repeatedTopics: Array.isArray(data.repeatedTopics) ? data.repeatedTopics : [],
          similarQuestions: Array.isArray(data.similarQuestions) ? data.similarQuestions : [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return refDoc.id;
      } catch (err) {
        setError(sanitizeAiErrorMessage(err));
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [uid]
  );

  return {
    subjects,
    flashcards,
    hasMoreFlashcards: flashcards.length >= flashcardsLimit,
    loadMoreFlashcards,
    quizzes,
    practiceSets,
    notes,
    mockTests,
    pyqs,
    loading,
    busyAction,
    error,
    setError,
    uploadAndParseSyllabus,
    updateSubject,
    deleteSubject,
    createManualSubject,
    setTopicsChecked,
    generateMaterial,
    rateFlashcard,
    deleteFlashcard,
    answerQuizQuestion,
    togglePracticeSelfCheck,
    startMockTest,
    saveMockProgressAndSubmit,
    analyzePyq,
  };
}
