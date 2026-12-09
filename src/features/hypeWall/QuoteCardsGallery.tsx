import React, { useMemo, useState } from 'react';
import { Check, Download, Share2, Shuffle, Sparkles, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { HypeQuote } from '../../types';
import {
  mapQuoteCategoryToHype,
  QUOTE_CARD_CATALOG,
  QUOTE_CARD_CATEGORIES,
  QUOTE_CARD_TEMPLATES,
  type QuoteCardCategory,
  type QuoteCardItem,
  type QuoteCardTemplateId,
} from './quoteCardCatalog';
import { QuoteCardPreview } from './QuoteCardPreview';
import { downloadQuoteCardPng, shareQuoteCardPng } from './quoteCardRenderer';
import type { useHypeWall } from './useHypeWall';

interface QuoteCardsGalleryProps {
  hypeWall: ReturnType<typeof useHypeWall>;
  savedTexts: Set<string>;
  /** Optional saved quote opened from "my hype wall" to customize as a card. */
  customQuoteDraft: HypeQuote | null;
  onClearCustomQuoteDraft: () => void;
  onNotice: (msg: string) => void;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed + 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const QuoteCardsGallery: React.FC<QuoteCardsGalleryProps> = ({
  hypeWall,
  savedTexts,
  customQuoteDraft,
  onClearCustomQuoteDraft,
  onNotice,
}) => {
  const [category, setCategory] = useState<'all' | QuoteCardCategory>('all');
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [activeCard, setActiveCard] = useState<{
    text: string;
    smallLead?: string;
    highlightWord?: string;
    author?: string | null;
    category: QuoteCardCategory;
    templateId: QuoteCardTemplateId;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<'save' | 'download' | 'share' | null>(null);
  const [makerOpen, setMakerOpen] = useState(false);
  const [makerQuoteId, setMakerQuoteId] = useState<string>('');
  const [makerCustomText, setMakerCustomText] = useState('');
  const [makerTemplate, setMakerTemplate] = useState<QuoteCardTemplateId>('kraft-sparkle');

  const cards = useMemo(() => {
    const base =
      category === 'all'
        ? QUOTE_CARD_CATALOG
        : QUOTE_CARD_CATALOG.filter((q) => q.category === category);
    if (shuffleSeed === 0) return base;
    const shuffled = deterministicShuffle(base, shuffleSeed);
    return shuffled.map((item, idx) => ({
      ...item,
      defaultTemplate:
        QUOTE_CARD_TEMPLATES[(idx + shuffleSeed) % QUOTE_CARD_TEMPLATES.length].id,
    }));
  }, [category, shuffleSeed]);

  const effectiveActive = customQuoteDraft
    ? {
        text: customQuoteDraft.text,
        author: customQuoteDraft.author,
        category: 'discipline' as QuoteCardCategory,
        templateId: makerTemplate,
      }
    : activeCard;

  const closeModal = () => {
    setActiveCard(null);
    if (customQuoteDraft) onClearCustomQuoteDraft();
  };

  const handleSaveToWall = async (item: NonNullable<typeof effectiveActive>) => {
    if (savedTexts.has(item.text.toLowerCase())) {
      onNotice('already saved to your hype wall!');
      return;
    }
    const meta =
      QUOTE_CARD_TEMPLATES.find((t) => t.id === item.templateId) ??
      QUOTE_CARD_TEMPLATES[0];
    const mapped = mapQuoteCategoryToHype(item.category);
    setBusyAction('save');
    try {
      await hypeWall.addQuote({
        text: item.text,
        author: item.author ?? null,
        pack: mapped.pack,
        collections: [mapped.collection],
        isFavorite: false,
        font: meta.font,
        textColor: meta.saveTextColor,
        bgHex: meta.saveBgHex,
        contextTags: [mapped.contextTag],
      });
      onNotice('saved quote card to your hype wall!');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownload = async (item: NonNullable<typeof effectiveActive>) => {
    setBusyAction('download');
    try {
      await downloadQuoteCardPng({
        text: item.text,
        templateId: item.templateId,
        smallLead: item.smallLead,
        highlightWord: item.highlightWord,
        author: item.author,
      });
      onNotice('quote card PNG downloaded!');
    } catch {
      onNotice('could not render quote image — try again.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async (item: NonNullable<typeof effectiveActive>) => {
    setBusyAction('share');
    try {
      const res = await shareQuoteCardPng({
        text: item.text,
        templateId: item.templateId,
        smallLead: item.smallLead,
        highlightWord: item.highlightWord,
        author: item.author,
      });
      if (res === 'downloaded') {
        onNotice('image saved — share it anywhere!');
      }
    } catch {
      onNotice('could not share quote image right now.');
    } finally {
      setBusyAction(null);
    }
  };

  const openMakerModal = () => {
    const first = hypeWall.quotes[0];
    setMakerQuoteId(first?.id || '');
    setMakerCustomText(first?.text || '');
    setMakerOpen(true);
  };

  const openCardFromCatalog = (c: QuoteCardItem) => {
    setActiveCard({
      text: c.text,
      smallLead: c.smallLead,
      highlightWord: c.highlightWord,
      category: c.category,
      templateId: c.defaultTemplate,
    });
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Category Filter Chips + Shuffle + Turn My Quote Into Card */}
      <div className="neo-card p-4 sm:p-5 bg-[#FFFDD0] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[1.125rem] sm:text-[1.25rem] font-bold text-[#3F292B] flex items-center gap-2">
              <Emoji name="sparkles" size={20} />
              <span>quote cards gallery</span>
            </h2>
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-0.5">
              {QUOTE_CARD_CATALOG.length} original cards · 12 aesthetics · tap any card to save or export 1080×1350 PNG
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShuffleSeed((s) => s + 1)}
              className="neo-pill bg-white text-[#3F292B] px-3.5 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEFFAF]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>shuffle</span>
            </button>

            <button
              type="button"
              onClick={openMakerModal}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>make from my quote</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="tablist" aria-label="quote card categories">
          {QUOTE_CARD_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] font-bold cursor-pointer ${
                  active
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Pinterest-style Masonry Grid (2 cols mobile, 3-4 cols desktop) */}
      <div className="columns-2 md:columns-3 xl:columns-4 gap-4">
        {cards.map((card, idx) => (
          <div key={`${card.id}-${shuffleSeed}`} className="break-inside-avoid mb-4">
            <button
              type="button"
              onClick={() => openCardFromCatalog(card)}
              className="w-full text-left block cursor-pointer transition-transform duration-150 hover:-translate-y-1 focus-visible:outline-none"
              aria-label={`open quote card: ${card.text}`}
            >
              <QuoteCardPreview
                text={card.text}
                templateId={card.defaultTemplate}
                smallLead={card.smallLead}
                highlightWord={card.highlightWord}
                aspect={
                  idx % 3 === 0 ? 'tall' : idx % 3 === 1 ? 'portrait' : 'square'
                }
                className="shadow-[4px_4px_0_#3F292B]"
              />
            </button>
          </div>
        ))}
      </div>

      {/* Large Quote Card Modal */}
      {effectiveActive && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="quote card preview"
          onClick={closeModal}
        >
          <div
            className="neo-card bg-[#FFFDD0] w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[1.125rem] sm:text-[1.25rem] font-bold text-[#3F292B]">
                  {customQuoteDraft ? 'style your hype quote card' : 'quote card'}
                </h3>
                <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                  switch aesthetics anytime · exports crisp 1080×1350 PNG
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="close quote card modal"
                className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <QuoteCardPreview
              text={effectiveActive.text}
              templateId={effectiveActive.templateId}
              smallLead={effectiveActive.smallLead}
              highlightWord={effectiveActive.highlightWord}
              author={effectiveActive.author}
              size="modal"
              className="shadow-[6px_6px_0_#3F292B]"
            />

            {/* Template Switcher Strip */}
            <div className="space-y-1.5">
              <span className="font-mono-label text-[0.75rem] font-bold text-[#3F292B]">
                try another aesthetic (12 templates)
              </span>
              <div className="flex gap-2 overflow-x-auto pb-1.5">
                {QUOTE_CARD_TEMPLATES.map((tpl) => {
                  const selected = effectiveActive.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        if (customQuoteDraft) {
                          setMakerTemplate(tpl.id);
                        } else if (activeCard) {
                          setActiveCard({ ...activeCard, templateId: tpl.id });
                        }
                      }}
                      className={`neo-pill shrink-0 px-3 py-1.5 text-[0.75rem] font-bold cursor-pointer ${
                        selected
                          ? 'bg-[#3F292B] text-[#FFFDD0]'
                          : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                      }`}
                    >
                      {tpl.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={busyAction !== null || savedTexts.has(effectiveActive.text.toLowerCase())}
                onClick={() => void handleSaveToWall(effectiveActive)}
                className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-70"
              >
                {savedTexts.has(effectiveActive.text.toLowerCase()) ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>saved on wall</span>
                  </>
                ) : (
                  <>
                    <Emoji name="pushpin" size={16} />
                    <span>{busyAction === 'save' ? 'saving...' : 'save to my hype wall'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleDownload(effectiveActive)}
                className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 hover:bg-[#CDBDFF]"
              >
                <Download className="w-4 h-4" />
                <span>{busyAction === 'download' ? 'rendering...' : 'download image'}</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleShare(effectiveActive)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Share2 className="w-4 h-4" />
                <span>{busyAction === 'share' ? 'preparing...' : 'share'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Turn Saved Quote Into Card Modal */}
      {makerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="turn your quote into a quote card"
          onClick={() => setMakerOpen(false)}
        >
          <div
            className="neo-card bg-[#FFFDD0] w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[1.125rem] sm:text-[1.25rem] font-bold text-[#3F292B]">
                turn your quote into a card
              </h3>
              <button
                type="button"
                onClick={() => setMakerOpen(false)}
                aria-label="close custom card maker"
                className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FFBDC5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {hypeWall.quotes.length > 0 && (
              <div>
                <label className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B] block mb-1.5">
                  pick from your saved hype wall
                </label>
                <select
                  value={makerQuoteId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setMakerQuoteId(id);
                    const found = hypeWall.quotes.find((q) => q.id === id);
                    if (found) setMakerCustomText(found.text);
                  }}
                  className="neo-input w-full min-h-[44px] px-3 bg-white text-[0.875rem] font-bold text-[#3F292B]"
                >
                  <option value="">-- or type your own below --</option>
                  {hypeWall.quotes.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.text.slice(0, 80)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B] block mb-1.5">
                quote text
              </label>
              <textarea
                value={makerCustomText}
                onChange={(e) => setMakerCustomText(e.target.value)}
                rows={2}
                maxLength={240}
                placeholder="write your quote here..."
                className="neo-input w-full p-3 bg-white text-[0.9375rem] font-bold text-[#3F292B]"
              />
            </div>

            <div>
              <span className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B] block mb-1.5">
                choose template (12 styles)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {QUOTE_CARD_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setMakerTemplate(tpl.id)}
                    className={`min-h-[40px] px-3 py-1.5 rounded-[12px] border-2 border-[#3F292B] text-[0.8125rem] font-bold text-left cursor-pointer ${
                      makerTemplate === tpl.id
                        ? 'bg-[#CDBDFF] text-[#3F292B] shadow-[3px_3px_0_#3F292B]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            <QuoteCardPreview
              text={makerCustomText.trim() || 'your quote appears right here'}
              templateId={makerTemplate}
              size="modal"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!makerCustomText.trim() || busyAction !== null}
                onClick={() =>
                  void handleDownload({
                    text: makerCustomText.trim(),
                    category: 'discipline',
                    templateId: makerTemplate,
                  })
                }
                className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>download 1080×1350 PNG</span>
              </button>
              <button
                type="button"
                disabled={!makerCustomText.trim() || busyAction !== null}
                onClick={() =>
                  void handleShare({
                    text: makerCustomText.trim(),
                    category: 'discipline',
                    templateId: makerTemplate,
                  })
                }
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Share2 className="w-4 h-4" />
                <span>share card</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
