import { useCallback, useEffect, useRef, useState } from 'react';

export interface ReadAloudOptions {
  rate?: number;
  onFinish?: () => void;
}

export interface WordSegment {
  text: string;
  isWord: boolean;
  start: number;
  end: number;
}

export function splitSpeakableSegments(text: string): WordSegment[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const parts = clean.split(/(\s+)/);
  const segments: WordSegment[] = [];
  let cursor = 0;
  for (const part of parts) {
    if (!part) continue;
    const isWord = !/^\s+$/.test(part);
    segments.push({
      text: part,
      isWord,
      start: cursor,
      end: cursor + part.length,
    });
    cursor += part.length;
  }
  return segments;
}

export function useReadAloud(defaultRate = 1) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [activeCharIndex, setActiveCharIndex] = useState<number>(-1);
  const [rate, setRate] = useState<number>(defaultRate);

  const fallbackTimerRef = useRef<number | null>(null);
  const sessionTokenRef = useRef(0);
  const onFinishRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    setRate(defaultRate);
  }, [defaultRate]);

  const clearTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    sessionTokenRef.current += 1;
    clearTimer();
    onFinishRef.current = undefined;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synthesis cancel errors
      }
    }
    setSpeakingId(null);
    setActiveCharIndex(-1);
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearInterval(fallbackTimerRef.current);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const speak = useCallback(
    (id: string, rawText: string, options?: ReadAloudOptions) => {
      const clean = rawText
        .replace(/[#*_`~]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }

      const useRate = options?.rate ?? rate;
      if (speakingId === id && !options?.onFinish) {
        stop();
        return;
      }

      stop();
      const myToken = sessionTokenRef.current;
      onFinishRef.current = options?.onFinish;
      setSpeakingId(id);
      setActiveCharIndex(0);

      const segments = splitSpeakableSegments(clean);
      const wordSegments = segments.filter((s) => s.isWord);
      let sawBoundaryEvent = false;
      let fallbackCursor = 0;

      // Fallback highlighter timer for browsers/voices that do not fire `onboundary`
      const approxMsPerWord = Math.max(140, Math.round(320 / Math.max(0.75, useRate)));
      fallbackTimerRef.current = window.setInterval(() => {
        if (sessionTokenRef.current !== myToken || sawBoundaryEvent) return;
        fallbackCursor = Math.min(wordSegments.length - 1, fallbackCursor + 1);
        const seg = wordSegments[fallbackCursor];
        if (seg) {
          setActiveCharIndex(seg.start);
        }
      }, approxMsPerWord);

      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = Math.max(0.75, Math.min(1.5, useRate));

      utterance.onboundary = (event: SpeechSynthesisEvent) => {
        if (sessionTokenRef.current !== myToken) return;
        if (typeof event.charIndex === 'number') {
          sawBoundaryEvent = true;
          setActiveCharIndex(event.charIndex);
        }
      };

      const finish = () => {
        if (sessionTokenRef.current !== myToken) return;
        clearTimer();
        setSpeakingId(null);
        setActiveCharIndex(-1);
        const cb = onFinishRef.current;
        onFinishRef.current = undefined;
        cb?.();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        finish();
      }
    },
    [clearTimer, rate, speakingId, stop]
  );

  const isSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

  return {
    isSupported,
    speakingId,
    activeCharIndex,
    rate,
    setRate,
    speak,
    stop,
  };
}
