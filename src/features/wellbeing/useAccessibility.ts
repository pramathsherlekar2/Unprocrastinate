import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { createDebouncedWriter, shallowEqualRecord } from '../../lib/debounce';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import { DEFAULT_ACCESSIBILITY_SETTINGS, applyAccessibilityToDom } from '../../lib/accessibility';
import type { AccessibilitySettings } from '../../types';

export function useAccessibility(
  supportLearningEnabled: boolean,
  windDownActive: boolean
) {
  const { user, isEmailVerified, profile } = useAuth();
  const uid = user?.uid ?? null;
  const ageBand = profile?.ageBand;
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_ACCESSIBILITY_SETTINGS);
  const latestRef = useRef<AccessibilitySettings>(DEFAULT_ACCESSIBILITY_SETTINGS);

  const canAccess = Boolean(uid && isEmailVerified && ageBand === '18+');

  const writerRef = useRef(
    createDebouncedWriter<{ targetUid: string; merged: AccessibilitySettings }>(
      async ({ targetUid, merged }) => {
        const ref = doc(db, 'users', targetUid, 'wellbeing', 'accessibility');
        try {
          await setDoc(ref, {
            manualEnabled: Boolean(merged.manualEnabled),
            font: merged.font,
            textScale: Math.max(100, Math.min(150, Math.round(merged.textScale))),
            letterSpacing: merged.letterSpacing,
            lineSpacing: merged.lineSpacing,
            tint: merged.tint,
            readingRuler: Boolean(merged.readingRuler),
            extraTimePercent: merged.extraTimePercent,
            ttsRate: Number(merged.ttsRate),
            audioFlashcardsAutoPlay: Boolean(merged.audioFlashcardsAutoPlay),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(
            error,
            OperationType.WRITE,
            `users/${targetUid}/wellbeing/accessibility`
          );
        }
      },
      700
    )
  );

  useEffect(() => {
    return () => {
      void writerRef.current.flush();
    };
  }, []);

  useEffect(() => {
    if (!uid || !canAccess) {
      writerRef.current.cancel();
      latestRef.current = DEFAULT_ACCESSIBILITY_SETTINGS;
      setSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
      return;
    }

    const ref = doc(db, 'users', uid, 'wellbeing', 'accessibility');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const font =
            d.font === 'lexend' || d.font === 'opendyslexic' || d.font === 'default'
              ? d.font
              : 'default';
          const letterSpacing =
            d.letterSpacing === 'relaxed' || d.letterSpacing === 'wide' ? d.letterSpacing : 'normal';
          const lineSpacing =
            d.lineSpacing === 'relaxed' || d.lineSpacing === 'loose' ? d.lineSpacing : 'normal';
          const tint =
            d.tint === 'cream' ||
            d.tint === 'peach' ||
            d.tint === 'blue' ||
            d.tint === 'green' ||
            d.tint === 'default'
              ? d.tint
              : 'default';
          const extraTimePercent =
            d.extraTimePercent === 25 || d.extraTimePercent === 50 ? d.extraTimePercent : 0;

          const next: AccessibilitySettings = {
            manualEnabled: Boolean(d.manualEnabled),
            font,
            textScale:
              typeof d.textScale === 'number'
                ? Math.max(100, Math.min(150, Math.round(d.textScale)))
                : 100,
            letterSpacing,
            lineSpacing,
            tint,
            readingRuler: Boolean(d.readingRuler),
            extraTimePercent,
            ttsRate:
              typeof d.ttsRate === 'number'
                ? Math.max(0.75, Math.min(1.5, d.ttsRate))
                : 1,
            audioFlashcardsAutoPlay: Boolean(d.audioFlashcardsAutoPlay),
            updatedAt: d.updatedAt ?? null,
          };
          latestRef.current = next;
          setSettings(next);
        } else {
          latestRef.current = DEFAULT_ACCESSIBILITY_SETTINGS;
          setSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
        }
      },
      (error) => {
        reportListenerError(error, OperationType.GET, `users/${uid}/wellbeing/accessibility`);
      }
    );

    return () => unsub();
  }, [uid, canAccess]);

  const readingToolsEnabled = supportLearningEnabled || settings.manualEnabled;

  // Apply reading-friendly typography, tints, and wind-down warm theme globally to DOM
  useEffect(() => {
    applyAccessibilityToDom(settings, windDownActive);
  }, [settings, windDownActive]);

  const saveAccessibility = useCallback(
    async (partial: Partial<Omit<AccessibilitySettings, 'updatedAt'>>) => {
      if (!uid) return;
      if (!canAccess) {
        notifyBlocked(isEmailVerified, ageBand);
        return;
      }
      const prev = latestRef.current;
      const merged: AccessibilitySettings = { ...prev, ...partial };
      if (shallowEqualRecord(prev, merged)) return;
      latestRef.current = merged;
      setSettings(merged);
      writerRef.current.schedule({ targetUid: uid, merged });
    },
    [uid, canAccess, isEmailVerified, ageBand]
  );

  return {
    settings,
    readingToolsEnabled,
    saveAccessibility,
  };
}
