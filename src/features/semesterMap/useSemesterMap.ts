import { useCallback, useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { newDocId } from '../../lib/dateKeys';
import type { MapBossRecord, MapTheme, StudyUnit } from '../../types';
import { useAuth } from '../auth/AuthContext';

export function useSemesterMap(enabled = true) {
  const { user, authReady, awardXp } = useAuth();
  const uid = user?.uid ?? null;
  const [theme, setTheme] = useState<MapTheme>('sticker');
  const [clearedSubjectIds, setClearedSubjectIds] = useState<string[]>([]);
  const [bosses, setBosses] = useState<MapBossRecord[]>([]);

  useEffect(() => {
    if (!authReady || !uid) {
      setBosses([]);
      setClearedSubjectIds([]);
      return;
    }
    if (!enabled) return;
    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'mapSettings', 'main'),
      (snap) => {
        const d = snap.data();
        setTheme(d?.theme === 'pixel' || d?.theme === 'ocean' || d?.theme === 'space' ? d.theme : 'sticker');
        setClearedSubjectIds(Array.isArray(d?.clearedSubjectIds) ? d!.clearedSubjectIds.map(String) : []);
      },
      (err) => reportListenerError(err, OperationType.GET, `users/${uid}/mapSettings/main`)
    );
    const unsubBosses = onSnapshot(
      query(collection(db, 'users', uid, 'mapBosses'), limit(100)),
      (snap) =>
        setBosses(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              defeated: Boolean(data.defeated),
              marks: typeof data.marks === 'string' ? data.marks : null,
              defeatedAt: data.defeatedAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/mapBosses`)
    );
    return () => {
      unsubSettings();
      unsubBosses();
    };
  }, [authReady, uid, enabled]);

  const saveSettings = useCallback(
    async (next: { theme?: MapTheme; clearedSubjectIds?: string[] }) => {
      if (!uid) return;
      try {
        await setDoc(doc(db, 'users', uid, 'mapSettings', 'main'), {
          theme: next.theme ?? theme,
          clearedSubjectIds: (next.clearedSubjectIds ?? clearedSubjectIds).slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/mapSettings/main`);
      }
    },
    [uid, theme, clearedSubjectIds]
  );

  /** Awards XP once per cleared world. */
  const markWorldsCleared = useCallback(
    async (subjectIds: string[]) => {
      const fresh = subjectIds.filter((id) => !clearedSubjectIds.includes(id));
      if (!uid || fresh.length === 0) return;
      await saveSettings({ clearedSubjectIds: [...clearedSubjectIds, ...fresh] });
      await awardXp(100 * fresh.length).catch(() => undefined);
    },
    [uid, clearedSubjectIds, saveSettings, awardXp]
  );

  const setBossDefeated = useCallback(
    async (eventId: string, defeated: boolean, marks: string) => {
      if (!uid) return;
      const existing = bosses.find((b) => b.id === eventId);
      try {
        await setDoc(doc(db, 'users', uid, 'mapBosses', eventId), {
          defeated,
          marks: marks.trim() ? marks.trim().slice(0, 40) : null,
          defeatedAt: defeated ? existing?.defeatedAt ?? serverTimestamp() : null,
          updatedAt: serverTimestamp(),
        });
        if (defeated && !existing?.defeated) await awardXp(50).catch(() => undefined);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/mapBosses/${eventId}`);
      }
    },
    [uid, bosses, awardXp]
  );

  /** Creates a Study Lab subject by hand: "Unit name: topic, topic" per line. */
  const createManualSubject = useCallback(
    async (name: string, outline: string): Promise<string | null> => {
      if (!uid) return 'please sign in first';
      const cleanName = name.trim().slice(0, 160);
      if (!cleanName) return 'add a subject name';
      const units: StudyUnit[] = outline
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 30)
        .map((line) => {
          const [unitPart, topicPart] = line.includes(':') ? line.split(/:(.*)/s) : [line, ''];
          const topics = (topicPart || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 30)
            .map((t) => ({ id: newDocId().slice(0, 12), title: t.slice(0, 140) }));
          return { id: newDocId().slice(0, 12), title: unitPart.trim().slice(0, 140) || 'unit', topics };
        });
      if (units.length === 0) return 'add at least one unit (one per line)';
      const id = newDocId();
      try {
        await setDoc(doc(db, 'users', uid, 'studyLab', 'main', 'subjects', id), {
          name: cleanName,
          linkedEventId: null,
          sourceFileName: null,
          sourceType: 'text',
          rawExcerpt: outline.slice(0, 4000),
          units,
          topicStats: {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return null;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/studyLab/main/subjects/${id}`);
        return 'couldn’t save the subject';
      }
    },
    [uid]
  );

  return { theme, saveSettings, clearedSubjectIds, markWorldsCleared, bosses, setBossDefeated, createManualSubject };
}

export type SemesterMapApi = ReturnType<typeof useSemesterMap>;
