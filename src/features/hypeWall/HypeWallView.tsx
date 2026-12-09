import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Download,
  Heart,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import {
  TASK_FONTS,
  type HypeContextTag,
  type HypeQuote,
  type TaskFont,
  type VisionItemKind,
} from '../../types';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { FontStyleDropdown } from '../todos/TaskStyleDropdowns';
import {
  downloadHypeStoryImage,
  HYPE_PACKS,
  HYPE_STICKER_PALETTES,
  HYPE_SUGGESTED_COLLECTIONS,
} from './hypePacks';
import { QuoteCardsGallery } from './QuoteCardsGallery';
import type { useHypeWall } from './useHypeWall';

interface HypeWallViewProps {
  hypeWall: ReturnType<typeof useHypeWall>;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotifications: () => Promise<void>;
  onPinToVisionBoard: (input: {
    kind: VisionItemKind;
    title: string;
    caption: string;
    imageDataUrl: string | null;
    goalId: string | null;
    bgHex: string;
    textColor: string;
    font: TaskFont;
    tiltDeg: number;
  }) => Promise<string | null>;
}

const CONTEXT_TAG_OPTIONS: { id: HypeContextTag; label: string }[] = [
  { id: 'daily', label: 'daily boost' },
  { id: 'exam', label: 'before exams' },
  { id: 'streak', label: 'streak win' },
  { id: 'bad_day', label: 'for bad days' },
];

export const HypeWallView: React.FC<HypeWallViewProps> = ({
  hypeWall,
  notificationPermission,
  onRequestNotifications,
  onPinToVisionBoard,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [packsOpen, setPacksOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [text, setText] = useState('');
  const [author, setAuthor] = useState('');
  const [font, setFont] = useState<TaskFont>('Caveat');
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [selectedCollections, setSelectedCollections] = useState<string[]>(['lock in']);
  const [customCollectionInput, setCustomCollectionInput] = useState('');
  const [contextTags, setContextTags] = useState<HypeContextTag[]>(['daily']);
  const [saving, setSaving] = useState(false);

  const [hypeSection, setHypeSection] = useState<'wall' | 'cards'>('wall');
  const [customCardDraft, setCustomCardDraft] = useState<HypeQuote | null>(null);

  const [filterMode, setFilterMode] = useState<string>('all');
  const [aiVibe, setAiVibe] = useState('exam grind');
  const [newTimeInput, setNewTimeInput] = useState('08:30');
  const [editingCollectionsQuoteId, setEditingCollectionsQuoteId] = useState<string | null>(null);
  const [quickColInput, setQuickColInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    ensureFontsLoaded(hypeWall.quotes.map((q) => q.font));
  }, [hypeWall.quotes]);

  const allCollections = useMemo(() => {
    const set = new Set<string>(HYPE_SUGGESTED_COLLECTIONS);
    for (const q of hypeWall.quotes) {
      for (const c of q.collections) set.add(c);
    }
    return Array.from(set);
  }, [hypeWall.quotes]);

  const filteredQuotes = useMemo(() => {
    if (filterMode === 'all') return hypeWall.quotes;
    if (filterMode === 'favorites') return hypeWall.quotes.filter((q) => q.isFavorite);
    return hypeWall.quotes.filter((q) => q.collections.includes(filterMode));
  }, [hypeWall.quotes, filterMode]);

  const savedTexts = useMemo(
    () => new Set(hypeWall.quotes.map((q) => q.text.toLowerCase())),
    [hypeWall.quotes]
  );

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const palette = HYPE_STICKER_PALETTES[paletteIdx] ?? HYPE_STICKER_PALETTES[0];
    setSaving(true);
    try {
      await hypeWall.addQuote({
        text: text.trim(),
        author: author.trim() || null,
        pack: 'custom',
        collections: selectedCollections,
        isFavorite: false,
        font,
        textColor: palette.textColor,
        bgHex: palette.bgHex,
        contextTags: contextTags.length > 0 ? contextTags : ['daily'],
      });
      setText('');
      setAuthor('');
      setComposerOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const toggleCollectionDraft = (col: string) => {
    setSelectedCollections((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col].slice(0, 10)
    );
  };

  const handleAddCustomCollectionDraft = () => {
    const clean = customCollectionInput.trim().toLowerCase().slice(0, 40);
    if (!clean) return;
    if (!selectedCollections.includes(clean)) {
      setSelectedCollections((prev) => [...prev, clean].slice(0, 10));
    }
    setCustomCollectionInput('');
  };

  const handleToggleContextTag = (tag: HypeContextTag) => {
    setContextTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleToggleQuoteCollection = async (quote: HypeQuote, col: string) => {
    const next = quote.collections.includes(col)
      ? quote.collections.filter((c) => c !== col)
      : [...quote.collections, col].slice(0, 10);
    await hypeWall.updateQuote(quote.id, { collections: next });
  };

  const currentNotifEnabled = hypeWall.settings?.notificationsEnabled ?? false;
  const currentTimes = hypeWall.settings?.reminderTimes ?? [];

  return (
    <div className="space-y-6 pb-32 md:pb-10">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
            custom hype stickers, curated packs, Sidekick quotes &amp; 9:16 story export
          </p>
          <h1 className="font-display text-[1.75rem] sm:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight mt-1 flex items-center gap-2.5">
            <span>hype wall</span>
            <Emoji name="speech" size={28} />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="neo-pill bg-white text-[#3F292B] px-4 py-2 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEFFAF]"
          >
            <Bell className="w-4 h-4" />
            <span>
              reminders {currentNotifEnabled ? `(${currentTimes.length})` : 'off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPacksOpen((v) => !v)}
            className="neo-pill bg-white text-[#3F292B] px-4 py-2 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FFBDC5]"
          >
            <Emoji name="package" size={16} />
            <span>quote packs</span>
          </button>

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{composerOpen ? 'close' : 'write quote'}</span>
          </button>
        </div>
      </header>

      {/* Section Switcher: My Hype Wall vs Pinterest-style Quote Cards */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="hype wall views">
        <button
          type="button"
          role="tab"
          aria-selected={hypeSection === 'wall'}
          onClick={() => setHypeSection('wall')}
          className={`neo-pill px-4 py-2 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer ${
            hypeSection === 'wall'
              ? 'bg-[#3F292B] text-[#FFFDD0]'
              : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
          }`}
        >
          <Emoji name="speech" size={18} />
          <span>my hype wall ({hypeWall.quotes.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={hypeSection === 'cards'}
          onClick={() => setHypeSection('cards')}
          className={`neo-pill px-4 py-2 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer ${
            hypeSection === 'cards'
              ? 'bg-[#3F292B] text-[#FFFDD0]'
              : 'bg-white text-[#3F292B] hover:bg-[#CDBDFF]'
          }`}
        >
          <Emoji name="sparkles" size={18} />
          <span>quote cards</span>
        </button>
      </div>

      {/* Context Status + Sidekick Personalized Quote Bar */}
      <div className="neo-card p-5 sm:p-6 bg-[#CDBDFF] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-display text-[1rem] sm:text-[1.125rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="robot" size={22} />
            <span>want Sidekick to write a quote from your real goals?</span>
          </p>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80">
            {hypeWall.homeQuotePick.upcomingExamTitle
              ? `exam week detected (${hypeWall.homeQuotePick.upcomingExamTitle}) · auto-prioritizing exam hype`
              : 'uses your Manifest goals, streak & upcoming exams'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={aiVibe}
            onChange={(e) => setAiVibe(e.target.value)}
            aria-label="quote vibe"
            className="neo-input min-h-[44px] px-3.5 bg-white text-[0.875rem] font-bold text-[#3F292B]"
          >
            <option value="exam grind">exam grind</option>
            <option value="discipline">discipline</option>
            <option value="self-love">self-love</option>
            <option value="career">career</option>
            <option value="gen z unhinged">gen z unhinged</option>
          </select>

          <button
            type="button"
            disabled={hypeWall.generatingAi}
            onClick={() => void hypeWall.generatePersonalizedQuote(aiVibe)}
            className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 hover:bg-[#FEFFAF]"
          >
            <Sparkles className="w-4 h-4" />
            <span>{hypeWall.generatingAi ? 'cooking...' : 'generate from my goals'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3 text-[0.875rem] font-extrabold text-[#3F292B] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <Emoji name="sparkles" size={18} />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-mono-label text-[0.875rem] underline cursor-pointer"
          >
            ok
          </button>
        </div>
      )}

      {hypeWall.error && (
        <div
          role="alert"
          className="neo-card bg-[#FEFFAF] px-4 py-3.5 flex items-center justify-between gap-2 text-[0.875rem] font-extrabold text-[#3F292B]"
        >
          <span className="inline-flex items-center gap-2">
            {hypeWall.error.startsWith('🤖') && <Emoji name="robot" size={18} />}
            <span>{hypeWall.error.replace(/^🤖\s*/, '')}</span>
          </span>
          <button
            type="button"
            onClick={() => hypeWall.setError(null)}
            className="neo-pill bg-white text-[#3F292B] px-3.5 py-1 cursor-pointer shrink-0"
          >
            ok
          </button>
        </div>
      )}

      {/* Notification Schedule Drawer */}
      {notifOpen && (
        <div className="neo-card p-5 sm:p-6 space-y-4 bg-[#FEFFAF]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] flex items-center gap-2">
                <Emoji name="bell" size={20} />
                <span>scheduled quote notifications</span>
              </h2>
              <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
                receive a context-aware quote notification at the exact times you pick
              </p>
            </div>
            <label className="inline-flex items-center gap-2 font-mono-label text-[0.875rem] font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={currentNotifEnabled}
                onChange={(e) =>
                  void hypeWall.saveReminderSettings(e.target.checked, currentTimes)
                }
                className="w-4 h-4 accent-[#670626]"
              />
              <span>{currentNotifEnabled ? 'enabled' : 'disabled'}</span>
            </label>
          </div>

          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={() => void onRequestNotifications()}
              className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-4 py-2 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Emoji name="bell" size={16} />
              <span>allow browser notifications</span>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {currentTimes.length === 0 ? (
              <span className="font-mono-label text-[0.875rem] text-[#3F292B]/80">
                no reminder times set yet
              </span>
            ) : (
              currentTimes.map((time) => (
                <span
                  key={time}
                  className="neo-pill bg-white text-[#3F292B] pl-3.5 pr-2 py-1 text-[0.8125rem] inline-flex items-center gap-2"
                >
                  <Emoji name="alarm" size={16} />
                  <span>{time}</span>
                  <button
                    type="button"
                    aria-label={`remove ${time}`}
                    onClick={() =>
                      void hypeWall.saveReminderSettings(
                        currentNotifEnabled,
                        currentTimes.filter((t) => t !== time)
                      )
                    }
                    className="w-5 h-5 rounded-full hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <input
              type="time"
              value={newTimeInput}
              onChange={(e) => setNewTimeInput(e.target.value)}
              className="neo-input min-h-[44px] px-3.5 bg-white text-[0.875rem] font-bold text-[#3F292B]"
            />
            <button
              type="button"
              onClick={() =>
                void hypeWall.saveReminderSettings(true, [...currentTimes, newTimeInput])
              }
              className="neo-btn bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer hover:bg-[#CDBDFF]"
            >
              + add time
            </button>
          </div>
        </div>
      )}

      {/* Custom Quote Composer */}
      {composerOpen && (
        <form onSubmit={handleSaveCustom} className="neo-card p-5 sm:p-6 space-y-5 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-8 space-y-3.5">
              <div>
                <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                  your hype quote
                </label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  required
                  rows={3}
                  maxLength={360}
                  placeholder="write something that snaps you straight into lock-in mode..."
                  className="neo-input w-full p-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                    author / source (optional)
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    maxLength={80}
                    placeholder="e.g. me at 2am / coach"
                    className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.875rem] font-bold text-[#3F292B]"
                  />
                </div>
                <FontStyleDropdown
                  id="hype-composer-font"
                  label="font style"
                  value={font}
                  onChange={setFont}
                />
              </div>
            </div>

            {/* Live Sticker Preview */}
            <div className="md:col-span-4 flex flex-col justify-between">
              <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] mb-1.5">
                live sticker preview
              </span>
              <div
                style={{
                  backgroundColor: (HYPE_STICKER_PALETTES[paletteIdx] ?? HYPE_STICKER_PALETTES[0]).bgHex,
                  color: (HYPE_STICKER_PALETTES[paletteIdx] ?? HYPE_STICKER_PALETTES[0]).textColor,
                  fontFamily:
                    font !== 'Bricolage Grotesque'
                      ? TASK_FONTS.find((f) => f.id === font)?.cssFamily || "'Caveat', cursive"
                      : "'Caveat', cursive",
                }}
                className="flex-1 rounded-[24px] border-2 border-[#3F292B] shadow-[4px_4px_0_#3F292B] p-5 flex flex-col justify-center min-h-[132px]"
              >
                <p className="text-[1.375rem] font-bold leading-snug break-words">
                  “{text.trim() || 'your quote preview shows up right here'}”
                </p>
                {author.trim() && (
                  <p className="font-mono-label text-[0.8125rem] mt-2 opacity-85">
                    — {author.trim()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Sticker Colour Picker */}
          <div>
            <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-2">
              sticker colour &amp; contrast
            </span>
            <div className="flex flex-wrap gap-2">
              {HYPE_STICKER_PALETTES.map((pal, idx) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => setPaletteIdx(idx)}
                  className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] cursor-pointer ${
                    paletteIdx === idx ? 'ring-2 ring-[#3F292B] ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: pal.bgHex, color: pal.textColor }}
                >
                  {pal.label}
                </button>
              ))}
            </div>
          </div>

          {/* Collections & Context Tags */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block">
                collections
              </span>
              <div className="flex flex-wrap gap-1.5">
                {allCollections.map((col) => {
                  const active = selectedCollections.includes(col);
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => toggleCollectionDraft(col)}
                      className={`neo-pill px-3 py-1 text-[0.8125rem] cursor-pointer ${
                        active
                          ? 'bg-[#3F292B] text-[#FFFDD0]'
                          : 'bg-[#FFFDD0] text-[#3F292B]'
                      }`}
                    >
                      #{col}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customCollectionInput}
                  onChange={(e) => setCustomCollectionInput(e.target.value)}
                  maxLength={40}
                  placeholder="new collection name..."
                  className="neo-input flex-1 min-h-[44px] px-3 bg-white text-[0.875rem] font-bold"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCollectionDraft}
                  className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] cursor-pointer"
                >
                  + tag
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block">
                when should this quote surface? (context-aware)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CONTEXT_TAG_OPTIONS.map((opt) => {
                  const active = contextTags.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleContextTag(opt.id)}
                      className={`neo-pill px-3 py-1 text-[0.8125rem] cursor-pointer ${
                        active
                          ? 'bg-[#004F49] text-[#FFFDD0]'
                          : 'bg-white text-[#3F292B]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !text.trim()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Emoji name="speech" size={18} />
              <span>{saving ? 'pinning...' : 'pin to hype wall'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Built-In Curated Quote Packs Browser */}
      {packsOpen && (
        <div className="neo-card p-5 sm:p-6 space-y-4 bg-[#FFFDD0]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] flex items-center gap-2">
                <Emoji name="package" size={20} />
                <span>built-in quote packs</span>
              </h2>
              <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
                add any individual quote or save a full themed pack to your personal wall
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPacksOpen(false)}
              className="neo-pill bg-white text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] cursor-pointer"
            >
              close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {HYPE_PACKS.map((pack) => (
              <div key={pack.id} className="rounded-[20px] border-2 border-[#3F292B] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-[1rem] font-bold text-[#3F292B] flex items-center gap-2">
                      <Emoji emoji={pack.emoji} size={20} />
                      <span>{pack.label}</span>
                    </h3>
                    <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 mt-0.5">
                      {pack.tagline}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void hypeWall.importPackQuotes(pack)}
                    className="neo-pill px-3.5 py-1.5 text-[0.8125rem] cursor-pointer shrink-0"
                    style={{
                      backgroundColor: pack.defaultBgHex,
                      color: pack.defaultTextColor,
                    }}
                  >
                    + add whole pack
                  </button>
                </div>

                <ul className="space-y-2">
                  {pack.quotes.map((pq) => {
                    const already = savedTexts.has(pq.text.toLowerCase());
                    return (
                      <li
                        key={pq.text}
                        className="rounded-[14px] border border-[#3F292B]/35 bg-[#FFFDD0]/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <span className="text-[0.875rem] font-bold text-[#3F292B] leading-snug">
                          “{pq.text}”
                        </span>
                        <button
                          type="button"
                          disabled={already}
                          onClick={() =>
                            void hypeWall.addQuote({
                              text: pq.text,
                              author: pq.author ?? null,
                              pack: pack.id,
                              collections: [pack.defaultCollection],
                              isFavorite: false,
                              font: 'Caveat',
                              textColor: pack.defaultTextColor,
                              bgHex: pack.defaultBgHex,
                              contextTags: [pack.defaultContextTag],
                            })
                          }
                          className={`neo-pill px-3 py-1 text-[0.8125rem] shrink-0 ${
                            already
                              ? 'bg-[#CAD183] text-[#3F292B]'
                              : 'bg-white text-[#3F292B] cursor-pointer hover:bg-[#FEFFAF]'
                          }`}
                        >
                          {already ? '✓ saved' : '+ add'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {hypeSection === 'cards' ? (
        <QuoteCardsGallery
          hypeWall={hypeWall}
          savedTexts={savedTexts}
          customQuoteDraft={customCardDraft}
          onClearCustomQuoteDraft={() => setCustomCardDraft(null)}
          onNotice={setNotice}
        />
      ) : (
      <>
      {/* Filter Chips: All, Favourites, Collections */}
      {hypeWall.quotes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#3F292B] text-[#FFFDD0]'
                : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
            }`}
          >
            all ({hypeWall.quotes.length})
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('favorites')}
            className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer ${
              filterMode === 'favorites'
                ? 'bg-[#670626] text-[#FFFDD0]'
                : 'bg-[#FFBDC5] text-[#3F292B] hover:bg-[#F4A2D0]'
            }`}
          >
            <Emoji name="star" size={14} />
            <span>favourites ({hypeWall.quotes.filter((q) => q.isFavorite).length})</span>
          </button>

          {allCollections.map((col) => {
            const count = hypeWall.quotes.filter((q) => q.collections.includes(col)).length;
            if (count === 0 && !HYPE_SUGGESTED_COLLECTIONS.includes(col)) return null;
            return (
              <button
                key={col}
                type="button"
                onClick={() => setFilterMode(col)}
                className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] cursor-pointer ${
                  filterMode === col
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                #{col} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Main Wall Content */}
      {hypeWall.loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} lines={4} />
          ))}
        </div>
      ) : hypeWall.quotes.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            emoji="speech"
            emojiSize={64}
            title="no hype quotes pinned yet — add your first one"
            description="write your own pep talk, import a pack (exam grind, discipline, self-love, career, gen z unhinged), or ask Sidekick to generate one from your real goals."
            ctaLabel="+ write a quote"
            onCta={() => setComposerOpen(true)}
          />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setPacksOpen(true)}
              className="neo-pill bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer hover:bg-[#FEFFAF]"
            >
              <Emoji name="package" size={18} />
              <span>browse quote packs</span>
            </button>
          </div>
        </div>
      ) : filteredQuotes.length === 0 ? (
        <EmptyState
          emoji="sparkles"
          emojiSize={56}
          title={`no quotes in "${filterMode}" yet`}
          ctaLabel="show all quotes"
          onCta={() => setFilterMode('all')}
        />
      ) : (
        <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {filteredQuotes.map((q) => {
            const fontCss =
              q.font !== 'Bricolage Grotesque'
                ? TASK_FONTS.find((f) => f.id === q.font)?.cssFamily || "'Caveat', cursive"
                : "'Caveat', cursive";
            const editingCols = editingCollectionsQuoteId === q.id;

            return (
              <div
                key={q.id}
                style={{
                  backgroundColor: q.bgHex,
                  color: q.textColor,
                }}
                className="neo-card p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-label text-[0.8125rem] font-bold px-3 py-0.5 rounded-full border border-current/40 inline-flex items-center gap-1.5">
                      {q.pack === 'sidekick' ? (
                        <>
                          <Emoji name="robot" size={14} />
                          <span>sidekick</span>
                        </>
                      ) : (
                        <span>{q.pack.replace('_', ' ')}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => void hypeWall.toggleFavorite(q)}
                      aria-label={q.isFavorite ? 'unfavourite quote' : 'favourite quote'}
                      className="w-9 h-9 rounded-full border border-current/40 bg-white/25 flex items-center justify-center cursor-pointer"
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={q.isFavorite ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  <p
                    style={{ fontFamily: fontCss }}
                    className="text-[1.5rem] sm:text-[1.625rem] font-bold leading-snug break-words"
                  >
                    “{q.text}”
                  </p>

                  {q.author && (
                    <p className="font-mono-label text-[0.875rem] opacity-85">— {q.author}</p>
                  )}

                  {q.collections.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {q.collections.map((c) => (
                        <span
                          key={c}
                          className="font-mono-label text-[0.8125rem] font-bold px-2.5 py-0.5 rounded-full bg-white/25 border border-current/30"
                        >
                          #{c}
                        </span>
                      ))}
                    </div>
                  )}

                  {editingCols && (
                    <div className="rounded-[16px] border-2 border-[#3F292B] bg-white text-[#3F292B] p-3 space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {allCollections.map((col) => {
                          const has = q.collections.includes(col);
                          return (
                            <button
                              key={col}
                              type="button"
                              onClick={() => void handleToggleQuoteCollection(q, col)}
                              className={`px-2.5 py-0.5 rounded-full border border-[#3F292B] font-mono-label text-[0.8125rem] font-bold cursor-pointer ${
                                has ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FFFDD0]'
                              }`}
                            >
                              #{col}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={quickColInput}
                          onChange={(e) => setQuickColInput(e.target.value)}
                          placeholder="add collection..."
                          className="flex-1 px-2.5 py-1.5 rounded-[10px] border border-[#3F292B] text-[0.875rem] font-bold"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const clean = quickColInput.trim().toLowerCase().slice(0, 40);
                            if (clean && !q.collections.includes(clean)) {
                              await hypeWall.updateQuote(q.id, {
                                collections: [...q.collections, clean].slice(0, 10),
                              });
                            }
                            setQuickColInput('');
                          }}
                          className="px-3 py-1.5 rounded-[10px] bg-[#3F292B] text-[#FFFDD0] font-mono-label text-[0.8125rem] font-bold cursor-pointer"
                        >
                          add
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-current/25">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="export 9:16 story PNG with logo"
                      aria-label="export 9:16 story PNG"
                      onClick={() => void downloadHypeStoryImage(q)}
                      className="font-mono-label text-[0.8125rem] font-bold px-3 py-1.5 rounded-[12px] border border-current/45 bg-white/20 hover:bg-white/35 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>9:16 story</span>
                    </button>

                    <button
                      type="button"
                      title="turn quote into aesthetic card"
                      aria-label="turn quote into aesthetic card"
                      onClick={() => {
                        setCustomCardDraft(q);
                        setHypeSection('cards');
                      }}
                      className="font-mono-label text-[0.8125rem] font-bold px-2.5 py-1.5 rounded-[12px] border border-current/45 bg-white/20 hover:bg-white/35 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>card</span>
                    </button>

                    <button
                      type="button"
                      title="edit collections"
                      aria-label="edit collections"
                      onClick={() =>
                        setEditingCollectionsQuoteId((prev) => (prev === q.id ? null : q.id))
                      }
                      className="w-8 h-8 rounded-[12px] border border-current/45 bg-white/20 hover:bg-white/35 flex items-center justify-center cursor-pointer"
                    >
                      <Tag className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      title="pin to vision board"
                      aria-label="pin quote to vision board"
                      onClick={async () => {
                        await onPinToVisionBoard({
                          kind: 'quote',
                          title: q.text.slice(0, 160),
                          caption: q.author || 'hype wall',
                          imageDataUrl: null,
                          goalId: null,
                          bgHex: q.bgHex,
                          textColor: q.textColor,
                          font: q.font,
                          tiltDeg: -2,
                        });
                        setNotice('pinned quote sticker to your Manifest vision board!');
                      }}
                      className="font-mono-label text-[0.8125rem] font-bold px-2.5 py-1.5 rounded-[12px] border border-current/45 bg-white/20 hover:bg-white/35 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Emoji name="pushpin" size={14} />
                      <span>vision</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void hypeWall.deleteQuote(q.id)}
                    aria-label="delete quote"
                    className="w-8 h-8 rounded-[12px] border border-current/45 bg-white/20 hover:bg-[#FFBDC5] hover:text-[#670626] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {hypeWall.hasMoreQuotes && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={hypeWall.loadMoreQuotes}
              className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-5 py-2 font-mono-label text-[0.8125rem] font-bold cursor-pointer"
            >
              load more quotes
            </button>
          </div>
        )}
        </>
      )}
      </>
      )}
    </div>
  );
};
