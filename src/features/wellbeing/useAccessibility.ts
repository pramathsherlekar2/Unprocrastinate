import { useCallback, useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import { DEFAULT_ACCESSIBILITY_SETTINGS, applyAccessibilityToDom } from '../../lib/accessibility';
import type { AccessibilitySettings } from '../../types';

export function useAccessibility(
  supportLearningEnabled: boolean,
  windDownActive: boolean
) {
  const { user, isEmailVerified, profile } = useAuth();
  const [settings, setSettings] = useState<AccessibilitySettings>(DEFAULT_ACCESSIBILITY_SETTINGS);

  const canAccess = Boolean(user && isEmailVerified && profile?.ageBand === '18+');

  useEffect(() => {
    if (!user || !canAccess) {
      setSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
      return;
    }

    const ref = doc(db, 'users', user.uid, 'wellbeing', 'accessibility');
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

          setSettings({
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
          });
        } else {
          setSettings(DEFAULT_ACCESSIBILITY_SETTINGS);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}/wellbeing/accessibility`);
      }
    );

    return () => unsub();
  }, [user, canAccess]);

  const readingToolsEnabled = supportLearningEnabled || settings.manualEnabled;

  // Apply reading-friendly typography, tints, and wind-down warm theme globally to DOM
  useEffect(() => {
    applyAccessibilityToDom(settings, windDownActive);
  }, [settings, windDownActive]);

  const saveAccessibility = useCallback(
    async (partial: Partial<Omit<AccessibilitySettings, 'updatedAt'>>) => {
      if (!user) return;
      if (!canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return;
      }
      const merged: AccessibilitySettings = { ...settings, ...partial };
      setSettings(merged);
      const ref = doc(db, 'users', user.uid, 'wellbeing', 'accessibility');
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
          `users/${user.uid}/wellbeing/accessibility`
        );
      }
    },
    [user, settings, canAccess, isEmailVerified, profile?.ageBand]
  );

  return {
    settings,
    readingToolsEnabled,
    saveAccessibility,
  };
}
