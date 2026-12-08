import React, { useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { useAuth } from '../features/auth/AuthContext';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface VoiceMicButtonProps {
  onTranscript: (spokenText: string) => void;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read audio data.'));
    reader.readAsDataURL(blob);
  });
}

export const VoiceMicButton: React.FC<VoiceMicButtonProps> = ({
  onTranscript,
  ariaLabel = 'speak instead of typing',
  compact = false,
  className = '',
}) => {
  const { user } = useAuth();
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const stopRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
  };

  const handleToggle = async () => {
    setErrMsg(null);
    if (listening) {
      stopRecording();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-US';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.continuous = false;

        rec.onresult = (e: SpeechRecognitionEventLike) => {
          const text = Array.from(e.results)
            .map((r) => r[0]?.transcript ?? '')
            .join(' ')
            .trim();
          if (text) {
            onTranscript(text);
          }
        };
        rec.onerror = () => {
          setErrMsg('voice input unavailable — try typing or allow mic.');
          setListening(false);
        };
        rec.onend = () => {
          setListening(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = rec;
        setListening(true);
        rec.start();
        return;
      } catch {
        // fall through to MediaRecorder + server transcription
      }
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrMsg('microphone dictation is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        if (blob.size < 400 || !user) return;

        setTranscribing(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const token = await user.getIdToken();
          const res = await fetch('/api/sidekick/transcribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              audioBase64,
              mimeType: blob.type || 'audio/webm',
            }),
          });
          const data = (await res.json()) as { text?: string; error?: string };
          if (!res.ok) {
            throw new Error(data.error || 'Could not transcribe audio.');
          }
          if (data.text?.trim()) {
            onTranscript(data.text.trim());
          }
        } catch (err) {
          setErrMsg(err instanceof Error ? err.message : 'Transcription failed.');
        } finally {
          setTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      setListening(true);
      recorder.start();
    } catch {
      setErrMsg('microphone permission denied.');
      setListening(false);
    }
  };

  return (
    <div className={`inline-flex flex-col items-start ${className}`}>
      <button
        type="button"
        onClick={() => void handleToggle()}
        disabled={transcribing}
        aria-pressed={listening}
        aria-label={listening ? 'stop voice dictation' : ariaLabel}
        title={listening ? 'tap to stop listening' : ariaLabel}
        className={`inline-flex items-center justify-center gap-1 rounded-[12px] border-2 border-[#3F292B] font-extrabold cursor-pointer transition-colors shrink-0 ${
          listening
            ? 'bg-[#670626] text-[#FFFDD0] animate-pulse'
            : 'bg-[#FFFDD0] hover:bg-[#FEFFAF] text-[#3F292B]'
        } ${compact ? 'w-9 h-9 min-h-[36px]' : 'min-h-[44px] min-w-[44px] px-2.5'}`}
      >
        {transcribing ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : listening ? (
          <Square className="w-3.5 h-3.5 fill-current" />
        ) : (
          <Mic className="w-4 h-4" />
        )}
      </button>
      {errMsg && (
        <span className="text-[0.75rem] font-bold text-[#670626] mt-1">{errMsg}</span>
      )}
    </div>
  );
};
