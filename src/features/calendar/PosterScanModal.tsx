import React, { useState } from 'react';
import { Camera, Sparkles, Upload } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { useAuth } from '../auth/AuthContext';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import type { CalendarEventType } from '../../types';
import { toLocalDateKey } from './eventUtils';
import type { EventPrefill } from './EventModal';

interface PosterScanModalProps {
  isOpen: boolean;
  timezone: string;
  onClose: () => void;
  onExtracted: (prefill: EventPrefill) => void;
}

const VALID_TYPES = new Set<CalendarEventType>([
  'exam',
  'hackathon',
  'quiz',
  'tech_event',
  'function',
  'custom',
]);

export const PosterScanModal: React.FC<PosterScanModalProps> = ({
  isOpen,
  timezone,
  onClose,
  onExtracted,
}) => {
  const { user } = useAuth();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [base64Data, setBase64Data] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/png');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setError(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('please pick an image file (png, jpg, or webp).');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('image must be under 6 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) {
        setError('could not read image data.');
        return;
      }
      setPreviewUrl(dataUrl);
      setBase64Data(dataUrl.slice(commaIdx + 1));
      setMimeType(file.type || 'image/png');
    };
    reader.readAsDataURL(file);
  };

  const handleScan = async () => {
    if (!base64Data || !user) return;
    setScanning(true);
    setError(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/poster-scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType,
          timezone,
          referenceDate: toLocalDateKey(new Date()),
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        event?: Record<string, string>;
      };

      if (!res.ok || !data.event) {
        throw new Error(data.error || 'Poster scan failed.');
      }

      const raw = data.event;
      const safeType: CalendarEventType = VALID_TYPES.has(raw.type as CalendarEventType)
        ? (raw.type as CalendarEventType)
        : 'custom';

      onExtracted({
        title: raw.title || '',
        type: safeType,
        customTypeLabel: raw.customTypeLabel || '',
        date: raw.date || toLocalDateKey(new Date()),
        startTime: raw.startTime || '10:00',
        endTime: raw.endTime || '12:00',
        regDeadlineDate: raw.regDeadlineDate || '',
        regDeadlineTime: raw.regDeadlineTime || '',
        venueOrLink: raw.venueOrLink || '',
        notes: raw.notes || '',
        source: 'poster_scan',
      });
    } catch (err) {
      setError(sanitizeAiErrorMessage(err));
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="scan event poster"
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[6px_6px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="camera" size={22} />
            <span>scan event poster</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close poster scan"
            className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <p className="text-[0.875rem] font-medium text-[#3F292B]/80 leading-relaxed">
          upload a photo or screenshot of a campus flyer, hackathon poster, or exam notice. Gemini
          vision will pull the title, date, time, venue, and registration link for you to confirm.
        </p>

        <label className="block border-2 border-dashed border-[#3F292B] rounded-[18px] bg-white p-5 text-center cursor-pointer hover:bg-[#FEFFAF]/60 transition-colors">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="sr-only"
          />
          {previewUrl ? (
            <div className="space-y-2">
              <img
                src={previewUrl}
                alt="uploaded event poster preview"
                loading="lazy"
                className="max-h-56 mx-auto rounded-[14px] border-2 border-[#3F292B] object-contain"
              />
              <span className="inline-block font-mono-label text-[0.8125rem] font-medium text-[#670626] underline">
                tap to choose another photo
              </span>
            </div>
          ) : (
            <div className="space-y-2 py-4">
              <div className="w-12 h-12 rounded-[14px] border-2 border-[#3F292B] bg-[#CDBDFF] mx-auto flex items-center justify-center">
                <Camera className="w-6 h-6 text-[#3F292B]" />
              </div>
              <p className="text-[0.9375rem] font-extrabold text-[#3F292B] flex items-center justify-center gap-1.5">
                <Upload className="w-4 h-4" />
                <span>choose poster image</span>
              </p>
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                PNG, JPG or WEBP up to 6 MB
              </p>
            </div>
          )}
        </label>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] text-[0.875rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2 w-full"
          >
            <Emoji name="robot" size={18} />
            <span>{error.replace(/^🤖\s*/, '')}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!base64Data || scanning}
          onClick={handleScan}
          className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 px-4 text-[0.9375rem] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          <span>{scanning ? 'reading poster with Gemini...' : 'extract event details'}</span>
          {!scanning && <Emoji name="sparkles" size={18} />}
        </button>
      </div>
    </div>
  );
};
