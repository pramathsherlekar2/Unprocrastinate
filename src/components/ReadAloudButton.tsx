import React, { useMemo, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { splitSpeakableSegments, useReadAloud } from '../hooks/useReadAloud';

interface HighlightedTextProps {
  text: string;
  activeCharIndex: number;
  className?: string;
}

export const HighlightedSpeakableText: React.FC<HighlightedTextProps> = ({
  text,
  activeCharIndex,
  className = '',
}) => {
  const clean = useMemo(() => text.replace(/\s+/g, ' ').trim(), [text]);
  const segments = useMemo(() => splitSpeakableSegments(clean), [clean]);

  if (activeCharIndex < 0) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        const isCurrent =
          seg.isWord && activeCharIndex >= seg.start && activeCharIndex < seg.end;
        return (
          <span
            key={`${idx}-${seg.start}`}
            className={
              isCurrent
                ? 'bg-[#FEFFAF] text-[#3F292B] rounded px-0.5 border-b-2 border-[#670626] font-extrabold'
                : undefined
            }
          >
            {seg.text}
          </span>
        );
      })}
    </span>
  );
};

interface ReadAloudButtonProps {
  text: string;
  id?: string;
  defaultRate?: number;
  compact?: boolean;
  showSpeedSelector?: boolean;
  label?: string;
  className?: string;
  /** Optional render prop so callers can highlight words inside custom containers */
  onHighlightChange?: (speaking: boolean, activeCharIndex: number) => void;
}

export const READ_ALOUD_SPEEDS = [0.75, 1, 1.25, 1.5] as const;

export const ReadAloudButton: React.FC<ReadAloudButtonProps> = ({
  text,
  id = 'read-aloud',
  defaultRate = 1,
  compact = false,
  showSpeedSelector = true,
  label = 'listen',
  className = '',
}) => {
  const { isSupported, speakingId, rate, setRate, speak, stop } = useReadAloud(defaultRate);
  const isSpeaking = speakingId === id;

  if (!isSupported || !text.trim()) return null;

  const handleToggle = () => {
    if (isSpeaking) {
      stop();
    } else {
      speak(id, text, { rate });
    }
  };

  const cycleRate = () => {
    const idx = READ_ALOUD_SPEEDS.indexOf(rate as (typeof READ_ALOUD_SPEEDS)[number]);
    const next = READ_ALOUD_SPEEDS[(idx + 1) % READ_ALOUD_SPEEDS.length];
    setRate(next);
    if (isSpeaking) {
      speak(id, text, { rate: next });
    }
  };

  return (
    <div className={`inline-flex items-center gap-1 ${className}`}>
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={isSpeaking}
        aria-label={isSpeaking ? 'stop reading aloud' : 'read aloud'}
        title={isSpeaking ? 'stop reading' : 'read aloud'}
        className={`inline-flex items-center justify-center gap-1.5 rounded-[10px] border-2 border-[#3F292B] font-extrabold cursor-pointer transition-colors ${
          isSpeaking
            ? 'bg-[#670626] text-[#FFFDD0]'
            : 'bg-white hover:bg-[#FEFFAF] text-[#3F292B]'
        } ${compact ? 'min-h-[34px] min-w-[34px] px-2 text-[0.75rem]' : 'min-h-[40px] px-3 py-1.5 text-[0.8125rem]'}`}
      >
        {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
        {!compact && <span>{isSpeaking ? 'stop' : label}</span>}
      </button>

      {showSpeedSelector && (
        <button
          type="button"
          onClick={cycleRate}
          aria-label={`reading speed ${rate}x, tap to change`}
          title="change read-aloud speed"
          className={`rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] hover:bg-[#FEFFAF] text-[#3F292B] font-mono-label font-bold cursor-pointer ${
            compact ? 'min-h-[34px] px-1.5 text-[0.6875rem]' : 'min-h-[40px] px-2 text-[0.75rem]'
          }`}
        >
          {rate}x
        </button>
      )}
    </div>
  );
};

interface ReadAloudInlineBlockProps {
  id: string;
  text: string;
  defaultRate?: number;
  className?: string;
  textClassName?: string;
}

/**
 * Renders text together with a compact read-aloud toolbar and live word highlighting.
 */
export const ReadAloudInlineBlock: React.FC<ReadAloudInlineBlockProps> = ({
  id,
  text,
  defaultRate = 1,
  className = '',
  textClassName = '',
}) => {
  const { isSupported, speakingId, activeCharIndex, rate, setRate, speak, stop } =
    useReadAloud(defaultRate);
  const [showControl] = useState(true);
  const isSpeaking = speakingId === id;

  return (
    <div className={className}>
      <HighlightedSpeakableText
        text={text}
        activeCharIndex={isSpeaking ? activeCharIndex : -1}
        className={textClassName}
      />
      {showControl && isSupported && text.trim() && (
        <div className="mt-2 inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (isSpeaking ? stop() : speak(id, text, { rate }))}
            aria-pressed={isSpeaking}
            aria-label={isSpeaking ? 'stop reading aloud' : 'read aloud'}
            className={`inline-flex items-center gap-1.5 rounded-[10px] border-2 border-[#3F292B] px-2.5 py-1 min-h-[36px] text-[0.75rem] font-extrabold cursor-pointer ${
              isSpeaking ? 'bg-[#670626] text-[#FFFDD0]' : 'bg-[#FFFDD0] hover:bg-[#FEFFAF] text-[#3F292B]'
            }`}
          >
            {isSpeaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{isSpeaking ? 'stop' : 'read aloud'}</span>
          </button>
          <select
            aria-label="read aloud speed"
            value={rate}
            onChange={(e) => {
              const next = Number(e.target.value);
              setRate(next);
              if (isSpeaking) speak(id, text, { rate: next });
            }}
            className="rounded-[10px] border-2 border-[#3F292B] bg-white px-2 py-1 min-h-[36px] font-mono-label text-[0.75rem] font-bold text-[#3F292B]"
          >
            {READ_ALOUD_SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
