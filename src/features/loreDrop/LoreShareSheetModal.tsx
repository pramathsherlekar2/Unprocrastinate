import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { LoreRestStats, LoreStats } from './loreUtils';
import {
  canNativeShareFiles,
  getLoreShareCaption,
  LORE_SLIDE_LABELS,
  openWhatsAppCaptionFallback,
  renderLoreSlideImage,
  triggerBlobDownload,
  type LoreSharePetInfo,
  type LoreShareSlideId,
} from './shareCard';

import type { LoreFrameDef } from '../rewards/levelSystem';

interface LoreShareSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSlideId: LoreShareSlideId;
  availableSlideIds: LoreShareSlideId[];
  stats: LoreStats;
  displayName: string;
  rest: LoreRestStats | null;
  includeWellbeingInLore: boolean;
  loreFrame?: LoreFrameDef | null;
  activeBadge?: string | null;
  pet?: LoreSharePetInfo | null;
}

export const LoreShareSheetModal: React.FC<LoreShareSheetModalProps> = ({
  isOpen,
  onClose,
  initialSlideId,
  availableSlideIds,
  stats,
  displayName,
  rest,
  includeWellbeingInLore,
  loreFrame = null,
  activeBadge = null,
  pet = null,
}) => {
  const [selectedSlide, setSelectedSlide] = useState<LoreShareSlideId>(initialSlideId);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [busyAction, setBusyAction] = useState<'ig' | 'wa' | 'all' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedSlide(initialSlideId);
      setStatusMessage(null);
    }
  }, [isOpen, initialSlideId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setRendering(true);
    setBlob(null);
    setPreviewUrl(null);
    setStatusMessage(null);

    void renderLoreSlideImage({
      slideId: selectedSlide,
      stats,
      displayName,
      rest,
      includeWellbeingInLore,
      loreFrame,
      activeBadge,
      pet,
    })
      .then((rendered) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(rendered);
        setBlob(rendered);
        setPreviewUrl(objectUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('[LoreShareSheet] failed to render preview:', err);
          setStatusMessage('could not create story image — please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, selectedSlide, stats, displayName, rest, includeWellbeingInLore, loreFrame, activeBadge, pet]);

  const fileName = useMemo(
    () => `lore-drop-${stats.monthKey}-${selectedSlide}.png`,
    [stats.monthKey, selectedSlide]
  );

  const caption = useMemo(() => getLoreShareCaption(stats), [stats]);

  const mainShareSlideIds = useMemo(() => {
    // Include core main slides that exist, skipping wellbeing-heavy 'rest' unless permitted or non-wellbeing
    const nonWellbeingRest = rest ? rest.restDays > 0 || rest.earlyNights > 0 || rest.bossesBeaten > 0 : false;
    return availableSlideIds.filter((id) => {
      if (id === 'rest' && !includeWellbeingInLore && !nonWellbeingRest) return false;
      return true;
    });
  }, [availableSlideIds, includeWellbeingInLore, rest]);

  const handleSaveImage = useCallback(() => {
    if (!blob) return;
    triggerBlobDownload(blob, fileName);
    setStatusMessage('saved! ready to upload anywhere.');
  }, [blob, fileName]);

  const handleInstagramStory = useCallback(async () => {
    if (!blob) return;
    setBusyAction('ig');
    setStatusMessage(null);
    const file = new File([blob], fileName, { type: 'image/png' });
    try {
      if (canNativeShareFiles([file])) {
        await navigator.share({
          files: [file],
          title: `my ${stats.monthName} lore drop`,
          text: caption,
        });
        setStatusMessage('shared! pick Instagram → Stories if it didn’t open directly.');
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setBusyAction(null);
        return;
      }
      // Fall through to download fallback
    } finally {
      setBusyAction(null);
    }

    triggerBlobDownload(blob, fileName);
    setStatusMessage('saved! open Instagram → your story → pick the image');
  }, [blob, fileName, stats.monthName, caption]);

  const handleWhatsApp = useCallback(async () => {
    if (!blob) return;
    setBusyAction('wa');
    setStatusMessage(null);
    const file = new File([blob], fileName, { type: 'image/png' });
    try {
      if (canNativeShareFiles([file])) {
        await navigator.share({
          files: [file],
          title: `my ${stats.monthName} lore drop`,
          text: caption,
        });
        setStatusMessage('shared via native share sheet!');
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setBusyAction(null);
        return;
      }
      // Fall through to download + wa.me caption fallback
    } finally {
      setBusyAction(null);
    }

    triggerBlobDownload(blob, fileName);
    openWhatsAppCaptionFallback(caption);
    setStatusMessage('image saved + WhatsApp opened — attach the image in chat!');
  }, [blob, fileName, stats.monthName, caption]);

  const handleShareAll = useCallback(async () => {
    if (mainShareSlideIds.length === 0) return;
    setBusyAction('all');
    setStatusMessage(null);
    try {
      const files: Array<{ file: File; blob: Blob; name: string }> = [];
      for (const slideId of mainShareSlideIds) {
        const slideBlob = await renderLoreSlideImage({
          slideId,
          stats,
          displayName,
          rest,
          includeWellbeingInLore,
          loreFrame,
          activeBadge,
          pet,
        });
        const name = `lore-drop-${stats.monthKey}-${slideId}.png`;
        files.push({
          file: new File([slideBlob], name, { type: 'image/png' }),
          blob: slideBlob,
          name,
        });
      }

      const rawFiles = files.map((f) => f.file);
      if (canNativeShareFiles(rawFiles)) {
        try {
          await navigator.share({
            files: rawFiles,
            title: `my ${stats.monthName} lore drop`,
            text: caption,
          });
          setStatusMessage(`shared all ${rawFiles.length} slides!`);
          return;
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          // Fall through to sequential downloads if gesture expired during multi-render
        }
      }

      for (let i = 0; i < files.length; i++) {
        triggerBlobDownload(files[i].blob, files[i].name);
        if (i < files.length - 1) {
          await new Promise((r) => setTimeout(r, 150));
        }
      }
      setStatusMessage(`saved all ${files.length} story images! open Instagram or WhatsApp and pick them.`);
    } catch (err) {
      console.error('[LoreShareSheet] share all failed:', err);
      setStatusMessage('could not export all slides — try saving individually.');
    } finally {
      setBusyAction(null);
    }
  }, [mainShareSlideIds, stats, displayName, rest, includeWellbeingInLore, loreFrame, activeBadge, pet, caption]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[90] bg-[#3F292B]/80 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="share lore drop slide"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[540px] max-h-[92dvh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border-[3px] border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] shadow-[8px_8px_0_#3F292B] p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Emoji emoji="📲" size={24} />
            <h2 className="font-display text-[1.25rem] font-bold">share lore drop</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close share sheet"
            className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Slide selector pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="choose slide to share">
          {mainShareSlideIds.map((id) => {
            const active = id === selectedSlide;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedSlide(id)}
                className={`neo-pill shrink-0 px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer ${
                  active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                }`}
              >
                {LORE_SLIDE_LABELS[id]}
              </button>
            );
          })}
        </div>

        {/* Exact PNG preview */}
        <div className="flex justify-center">
          <div className="w-[210px] sm:w-[230px] aspect-[9/16] rounded-[22px] border-[3px] border-[#3F292B] bg-white shadow-[5px_5px_0_#3F292B] overflow-hidden flex items-center justify-center">
            {rendering ? (
              <span className="font-mono-label text-[0.75rem] px-4 text-center" aria-busy="true">
                rendering story png…
              </span>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt={`lore drop ${selectedSlide} story preview`}
                className="w-full h-full object-cover block"
              />
            ) : (
              <span className="font-mono-label text-[0.75rem] px-4 text-center">preview unavailable</span>
            )}
          </div>
        </div>

        {/* Share actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={!blob || rendering || busyAction !== null}
            onClick={() => void handleInstagramStory()}
            className="neo-btn bg-[#F4A2D0] text-[#3F292B] font-bold py-3 px-4 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <Emoji emoji="📸" size={18} />
            <span>{busyAction === 'ig' ? 'opening…' : 'Instagram story'}</span>
          </button>

          <button
            type="button"
            disabled={!blob || rendering || busyAction !== null}
            onClick={() => void handleWhatsApp()}
            className="neo-btn bg-[#CAD183] text-[#3F292B] font-bold py-3 px-4 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <Emoji emoji="💬" size={18} />
            <span>{busyAction === 'wa' ? 'opening…' : 'WhatsApp'}</span>
          </button>

          <button
            type="button"
            disabled={!blob || rendering || busyAction !== null}
            onClick={handleSaveImage}
            className="neo-btn bg-white text-[#3F292B] font-bold py-3 px-4 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <Download className="w-4 h-4" />
            <span>save image</span>
          </button>

          <button
            type="button"
            disabled={rendering || busyAction !== null}
            onClick={() => void handleShareAll()}
            className="neo-btn bg-[#3F292B] text-[#FFFDD0] font-bold py-3 px-4 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
          >
            <Share2 className="w-4 h-4" />
            <span>
              {busyAction === 'all' ? 'exporting all…' : `share all slides (${mainShareSlideIds.length})`}
            </span>
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 text-[0.875rem] font-bold text-[#3F292B]"
          >
            {statusMessage}
          </div>
        )}
      </div>
    </div>
  );
};
