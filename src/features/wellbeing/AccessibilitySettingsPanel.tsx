import React from 'react';
import { BookOpen, Clock, Eye, Volume2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { TINT_PRESETS } from '../../lib/accessibility';
import { READ_ALOUD_SPEEDS } from '../../components/ReadAloudButton';
import type {
  AccessibilityFont,
  AccessibilityLetterSpacing,
  AccessibilityLineSpacing,
  AccessibilitySettings,
  ExtraTimePercent,
} from '../../types';

interface AccessibilitySettingsPanelProps {
  settings: AccessibilitySettings;
  onSave: (partial: Partial<Omit<AccessibilitySettings, 'updatedAt'>>) => Promise<void>;
  compact?: boolean;
}

const FONT_OPTIONS: Array<{ id: AccessibilityFont; label: string; helper: string }> = [
  { id: 'default', label: 'default (Jakarta)', helper: 'app standard' },
  { id: 'lexend', label: 'Lexend', helper: 'easier tracking' },
  { id: 'opendyslexic', label: 'OpenDyslexic', helper: 'weighted bottoms' },
];

const EXTRA_TIME_OPTIONS: Array<{ value: ExtraTimePercent; label: string }> = [
  { value: 0, label: 'none' },
  { value: 25, label: '+25%' },
  { value: 50, label: '+50%' },
];

export const AccessibilitySettingsPanel: React.FC<AccessibilitySettingsPanelProps> = ({
  settings,
  onSave,
  compact = false,
}) => {
  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="open-book" size={22} />
              <span>reading &amp; writing support</span>
            </h2>
            <p className="text-[0.875rem] text-[#3F292B]/75 font-medium mt-0.5">
              applies across the whole app — tasks, Study Lab, and Sidekick.
            </p>
          </div>
          <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-0.5 text-[0.75rem]">
            owner-only
          </span>
        </div>
      )}

      {/* Font Family (On-demand loading) */}
      <div className="space-y-1.5">
        <p className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" />
          <span>reading font (loaded on-demand when picked)</span>
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {FONT_OPTIONS.map((opt) => {
            const active = settings.font === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => void onSave({ font: opt.id })}
                className={`rounded-[14px] border-2 border-[#3F292B] px-3 py-2.5 min-h-[52px] text-left cursor-pointer transition-colors ${
                  active ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]' : 'bg-white hover:bg-[#FFFDD0]'
                }`}
              >
                <p className="text-[0.875rem] font-extrabold text-[#3F292B]">{opt.label}</p>
                <p className="text-[0.75rem] text-[#3F292B]/70 font-medium">{opt.helper}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Text Size */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="a11y-text-scale"
            className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]"
          >
            text size ({settings.textScale}%)
          </label>
          <div className="flex gap-1">
            {[100, 115, 130, 150].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => void onSave({ textScale: v })}
                className={`rounded-[8px] border-2 border-[#3F292B] px-2 py-0.5 text-[0.75rem] font-bold cursor-pointer ${
                  settings.textScale === v ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                }`}
              >
                {v}%
              </button>
            ))}
          </div>
        </div>
        <input
          id="a11y-text-scale"
          type="range"
          min={100}
          max={150}
          step={5}
          value={settings.textScale}
          onChange={(e) => void onSave({ textScale: Number(e.target.value) })}
          className="w-full accent-[#670626]"
        />
      </div>

      {/* Letter Spacing + Line Spacing */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <p className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]">
            letter spacing
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {(['normal', 'relaxed', 'wide'] as AccessibilityLetterSpacing[]).map((sp) => (
              <button
                key={sp}
                type="button"
                aria-pressed={settings.letterSpacing === sp}
                onClick={() => void onSave({ letterSpacing: sp })}
                className={`rounded-[12px] border-2 border-[#3F292B] py-2 min-h-[44px] text-[0.8125rem] font-extrabold cursor-pointer ${
                  settings.letterSpacing === sp
                    ? 'bg-[#FEFFAF] text-[#3F292B] shadow-[2px_2px_0_#3F292B]'
                    : 'bg-white text-[#3F292B]'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]">
            line spacing
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {(['normal', 'relaxed', 'loose'] as AccessibilityLineSpacing[]).map((ls) => (
              <button
                key={ls}
                type="button"
                aria-pressed={settings.lineSpacing === ls}
                onClick={() => void onSave({ lineSpacing: ls })}
                className={`rounded-[12px] border-2 border-[#3F292B] py-2 min-h-[44px] text-[0.8125rem] font-extrabold cursor-pointer ${
                  settings.lineSpacing === ls
                    ? 'bg-[#FEFFAF] text-[#3F292B] shadow-[2px_2px_0_#3F292B]'
                    : 'bg-white text-[#3F292B]'
                }`}
              >
                {ls}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Soft Background Tints */}
      <div className="space-y-1.5">
        <p className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]">
          soft reading background tint
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {TINT_PRESETS.map((preset) => {
            const active = settings.tint === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => void onSave({ tint: preset.id })}
                className={`rounded-[14px] border-2 border-[#3F292B] px-2.5 py-2 min-h-[50px] text-left flex items-center gap-2 cursor-pointer ${
                  active ? 'shadow-[3px_3px_0_#3F292B] ring-2 ring-[#670626]' : ''
                }`}
                style={{ backgroundColor: preset.bgHex }}
              >
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full border border-[#3F292B] shrink-0"
                  style={{ backgroundColor: preset.cardHex }}
                />
                <span className="text-[0.75rem] font-extrabold text-[#3F292B] leading-tight">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reading Ruler + Extra Time + Voice Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <label className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[#3F292B] bg-white px-3.5 py-3 min-h-[52px] cursor-pointer">
          <span className="inline-flex items-center gap-2 text-[0.875rem] font-bold text-[#3F292B]">
            <Eye className="w-4 h-4 shrink-0" />
            <span>reading ruler (line focus band)</span>
          </span>
          <input
            type="checkbox"
            checked={settings.readingRuler}
            onChange={(e) => void onSave({ readingRuler: e.target.checked })}
            className="w-5 h-5 accent-[#004F49]"
          />
        </label>

        <label className="flex items-center justify-between gap-3 rounded-[14px] border-2 border-[#3F292B] bg-white px-3.5 py-3 min-h-[52px] cursor-pointer">
          <span className="inline-flex items-center gap-2 text-[0.875rem] font-bold text-[#3F292B]">
            <Volume2 className="w-4 h-4 shrink-0" />
            <span>audio flashcards auto-play</span>
          </span>
          <input
            type="checkbox"
            checked={settings.audioFlashcardsAutoPlay}
            onChange={(e) => void onSave({ audioFlashcardsAutoPlay: e.target.checked })}
            className="w-5 h-5 accent-[#004F49]"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3 space-y-2">
          <p className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>extra time (focus &amp; mock tests)</span>
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {EXTRA_TIME_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={settings.extraTimePercent === opt.value}
                onClick={() => void onSave({ extraTimePercent: opt.value })}
                className={`rounded-[10px] border-2 border-[#3F292B] py-1.5 min-h-[40px] text-[0.8125rem] font-extrabold cursor-pointer ${
                  settings.extraTimePercent === opt.value
                    ? 'bg-[#004F49] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0]/60 text-[#3F292B]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3 space-y-2">
          <p className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]">
            default read-aloud speed
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {READ_ALOUD_SPEEDS.map((spd) => (
              <button
                key={spd}
                type="button"
                aria-pressed={settings.ttsRate === spd}
                onClick={() => void onSave({ ttsRate: spd })}
                className={`rounded-[10px] border-2 border-[#3F292B] py-1.5 min-h-[40px] font-mono-label text-[0.8125rem] font-bold cursor-pointer ${
                  settings.ttsRate === spd
                    ? 'bg-[#670626] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0]/60 text-[#3F292B]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
