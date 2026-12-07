import React, { useMemo, useState } from 'react';
import {
  Bell,
  Download,
  Heart,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  TASK_FONTS,
  type HypeContextTag,
  type HypeQuote,
  type TaskFont,
  type VisionItemKind,
} from '../../types';
import {
  downloadHypeStoryImage,
  HYPE_PACKS,
  HYPE_STICKER_PALETTES,
  HYPE_SUGGESTED_COLLECTIONS,
} from './hypePacks';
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
  const [font, setFont] = useState<TaskFont>('Bricolage Grotesque');
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [selectedCollections, setSelectedCollections] = useState<string[]>(['lock in']);
  const [customCollectionInput, setCustomCollectionInput] = useState('');
  const [contextTags, setContextTags] = useState<HypeContextTag[]>(['daily']);
  const [saving, setSaving] = useState(false);

  const [filterMode, setFilterMode] = useState<string>('all');
  const [aiVibe, setAiVibe] = useState('exam grind');
  const [newTimeInput, setNewTimeInput] = useState('08:30');
  const [editingCollectionsQuoteId, setEditingCollectionsQuoteId] = useState<string | null>(null);
  const [quickColInput, setQuickColInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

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
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-xs font-bold text-[#3F292B]/75">
            custom hype stickers, curated packs, Sidekick quotes &amp; 9:16 story export
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#3F292B] leading-tight mt-0.5">
            hype wall 💬
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#CDBDFF]"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              reminders {currentNotifEnabled ? `(${currentTimes.length})` : 'off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPacksOpen((v) => !v)}
            className="neo-pill bg-white text-[#3F292B] px-3.5 py-2 cursor-pointer hover:bg-[#FFBDC5]"
          >
            📦 quote packs
          </button>

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{composerOpen ? 'close' : 'write quote'}</span>
          </button>
        </div>
      </header>

      {/* Context Status + Sidekick Personalized Quote Bar */}
      <div className="neo-card p-4 sm:p-5 bg-[#CDBDFF] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-sm font-extrabold text-[#3F292B]">
            🤖 want Sidekick to write a quote from your real goals?
          </p>
          <p className="font-mono-label text-[11px] text-[#3F292B]/80">
            {hypeWall.homeQuotePick.upcomingExamTitle
              ? `exam week detected (${hypeWall.homeQuotePick.upcomingExamTitle}) · auto-prioritizing exam hype`
              : 'uses your Manifest goals, streak & upcoming exams via Gemini'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={aiVibe}
            onChange={(e) => setAiVibe(e.target.value)}
            aria-label="quote vibe"
            className="min-h-[40px] px-3 rounded-xl border-2 border-[#3F292B] bg-white text-xs font-bold text-[#3F292B]"
          >
            <option value="exam grind">📝 exam grind</option>
            <option value="discipline">⚔️ discipline</option>
            <option value="self-love">🩷 self-love</option>
            <option value="career">💼 career</option>
            <option value="gen z unhinged">💀 gen z unhinged</option>
          </select>

          <button
            type="button"
            disabled={hypeWall.generatingAi}
            onClick={() => void hypeWall.generatePersonalizedQuote(aiVibe)}
            className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{hypeWall.generatingAi ? 'cooking...' : 'generate from my goals'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2 text-xs font-extrabold text-[#3F292B] flex items-center justify-between">
          <span>✨ {notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-mono-label text-[11px] underline cursor-pointer"
          >
            ok
          </button>
        </div>
      )}

      {hypeWall.error && (
        <div className="rounded-2xl border-2 border-[#670626] bg-[#FFBDC5] px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#670626]">
          <span>⚠️ {hypeWall.error}</span>
          <button
            type="button"
            onClick={() => hypeWall.setError(null)}
            className="neo-pill bg-white text-[#3F292B] px-2.5 py-0.5 cursor-pointer"
          >
            ok
          </button>
        </div>
      )}

      {/* Notification Schedule Drawer */}
      {notifOpen && (
        <div className="neo-card p-5 space-y-4 bg-[#FEFFAF]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#3F292B]">
                🔔 scheduled quote notifications
              </h2>
              <p className="font-mono-label text-xs text-[#3F292B]/75">
                receive a context-aware quote notification at the exact times you pick
              </p>
            </div>
            <label className="inline-flex items-center gap-2 font-mono-label text-xs font-bold cursor-pointer">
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
              className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer"
            >
              🔔 allow browser notifications
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {currentTimes.length === 0 ? (
              <span className="font-mono-label text-xs text-[#3F292B]/70">
                no reminder times set yet
              </span>
            ) : (
              currentTimes.map((time) => (
                <span
                  key={time}
                  className="neo-pill bg-white text-[#3F292B] pl-3 pr-1.5 py-1 inline-flex items-center gap-1.5"
                >
                  <span>⏰ {time}</span>
                  <button
                    type="button"
                    onClick={() =>
                      void hypeWall.saveReminderSettings(
                        currentNotifEnabled,
                        currentTimes.filter((t) => t !== time)
                      )
                    }
                    className="w-5 h-5 rounded-full hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer"
                  >
                    ✕
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="time"
              value={newTimeInput}
              onChange={(e) => setNewTimeInput(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border-2 border-[#3F292B] bg-white text-xs font-bold text-[#3F292B]"
            />
            <button
              type="button"
              onClick={() =>
                void hypeWall.saveReminderSettings(true, [...currentTimes, newTimeInput])
              }
              className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              + add time
            </button>
          </div>
        </div>
      )}

      {/* Custom Quote Composer */}
      {composerOpen && (
        <form onSubmit={handleSaveCustom} className="neo-card p-5 space-y-4 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8 space-y-3">
              <div>
                <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                  your hype quote
                </label>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  required
                  rows={3}
                  maxLength={360}
                  placeholder="write something that snaps you straight into lock-in mode..."
                  className="w-full p-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                    author / source (optional)
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    maxLength={80}
                    placeholder="e.g. me at 2am / coach"
                    className="w-full min-h-[40px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-xs font-bold text-[#3F292B]"
                  />
                </div>
                <div>
                  <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                    font
                  </label>
                  <select
                    value={font}
                    onChange={(e) => setFont(e.target.value as TaskFont)}
                    className="w-full min-h-[40px] px-3 rounded-xl border-2 border-[#3F292B] bg-white text-xs font-bold text-[#3F292B]"
                  >
                    {TASK_FONTS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Live Sticker Preview */}
            <div className="md:col-span-4 flex flex-col justify-between">
              <span className="font-mono-label text-xs font-bold text-[#3F292B] mb-1">
                live sticker preview
              </span>
              <div
                style={{
                  backgroundColor: (HYPE_STICKER_PALETTES[paletteIdx] ?? HYPE_STICKER_PALETTES[0]).bgHex,
                  color: (HYPE_STICKER_PALETTES[paletteIdx] ?? HYPE_STICKER_PALETTES[0]).textColor,
                  fontFamily:
                    TASK_FONTS.find((f) => f.id === font)?.cssFamily ||
                    "'Bricolage Grotesque', sans-serif",
                }}
                className="flex-1 rounded-2xl border-[2.5px] border-[#3F292B] shadow-[4px_4px_0_#3F292B] p-4 flex flex-col justify-center min-h-[120px]"
              >
                <p className="text-base font-extrabold leading-snug break-words">
                  “{text.trim() || 'your quote preview shows up right here ✨'}”
                </p>
                {author.trim() && (
                  <p className="font-mono-label text-[10px] mt-2 opacity-80">— {author.trim()}</p>
                )}
              </div>
            </div>
          </div>

          {/* Sticker Colour Picker */}
          <div>
            <span className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1.5">
              sticker colour &amp; contrast
            </span>
            <div className="flex flex-wrap gap-2">
              {HYPE_STICKER_PALETTES.map((pal, idx) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => setPaletteIdx(idx)}
                  className={`neo-pill px-3 py-1 text-[11px] cursor-pointer ${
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
            <div className="space-y-2">
              <span className="font-mono-label text-xs font-bold text-[#3F292B] block">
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
                      className={`neo-pill px-2.5 py-1 text-[10px] cursor-pointer ${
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
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={customCollectionInput}
                  onChange={(e) => setCustomCollectionInput(e.target.value)}
                  maxLength={40}
                  placeholder="new collection name..."
                  className="flex-1 min-h-[36px] px-2.5 rounded-xl border-2 border-[#3F292B] bg-white text-xs font-bold"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCollectionDraft}
                  className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 cursor-pointer"
                >
                  + tag
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-mono-label text-xs font-bold text-[#3F292B] block">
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
                      className={`neo-pill px-2.5 py-1 text-[10px] cursor-pointer ${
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
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'pinning...' : 'pin to hype wall 💬'}
            </button>
          </div>
        </form>
      )}

      {/* Built-In Curated Quote Packs Browser */}
      {packsOpen && (
        <div className="neo-card p-5 space-y-4 bg-[#FFFDD0]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#3F292B]">📦 built-in quote packs</h2>
              <p className="font-mono-label text-xs text-[#3F292B]/70">
                add any individual quote or save a full themed pack to your personal wall
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPacksOpen(false)}
              className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
            >
              close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {HYPE_PACKS.map((pack) => (
              <div key={pack.id} className="rounded-2xl border-2 border-[#3F292B] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#3F292B]">
                      {pack.emoji} {pack.label}
                    </h3>
                    <p className="font-mono-label text-[10px] text-[#3F292B]/70">{pack.tagline}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void hypeWall.importPackQuotes(pack)}
                    className="neo-pill px-3 py-1 text-[11px] cursor-pointer"
                    style={{
                      backgroundColor: pack.defaultBgHex,
                      color: pack.defaultTextColor,
                    }}
                  >
                    + add whole pack
                  </button>
                </div>

                <ul className="space-y-1.5">
                  {pack.quotes.map((pq) => {
                    const already = savedTexts.has(pq.text.toLowerCase());
                    return (
                      <li
                        key={pq.text}
                        className="rounded-xl border border-[#3F292B]/35 bg-[#FFFDD0]/60 px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-bold text-[#3F292B] leading-snug">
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
                              font: 'Bricolage Grotesque',
                              textColor: pack.defaultTextColor,
                              bgHex: pack.defaultBgHex,
                              contextTags: [pack.defaultContextTag],
                            })
                          }
                          className={`neo-pill px-2.5 py-0.5 text-[10px] shrink-0 ${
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

      {/* Filter Chips: All, Favourites, Collections */}
      {hypeWall.quotes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`neo-pill px-3.5 py-1.5 text-xs cursor-pointer ${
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
            className={`neo-pill px-3.5 py-1.5 text-xs cursor-pointer ${
              filterMode === 'favorites'
                ? 'bg-[#670626] text-[#FFFDD0]'
                : 'bg-[#FFBDC5] text-[#3F292B] hover:bg-[#F4A2D0]'
            }`}
          >
            ⭐ favourites ({hypeWall.quotes.filter((q) => q.isFavorite).length})
          </button>

          {allCollections.map((col) => {
            const count = hypeWall.quotes.filter((q) => q.collections.includes(col)).length;
            if (count === 0 && !HYPE_SUGGESTED_COLLECTIONS.includes(col)) return null;
            return (
              <button
                key={col}
                type="button"
                onClick={() => setFilterMode(col)}
                className={`neo-pill px-3 py-1.5 text-xs cursor-pointer ${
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl border-2 border-[#3F292B]/25 bg-white/70 animate-pulse"
            />
          ))}
        </div>
      ) : hypeWall.quotes.length === 0 ? (
        <div className="neo-card p-8 sm:p-10 text-center space-y-4">
          <div className="text-4xl">💬</div>
          <h2 className="text-2xl font-extrabold text-[#3F292B]">
            no hype quotes pinned yet ✨ add your first one
          </h2>
          <p className="text-sm text-[#3F292B]/75 max-w-md mx-auto leading-relaxed">
            write your own pep talk, import a pack (exam grind, discipline, self-love, career, gen z
            unhinged), or ask Sidekick to generate one from your real goals.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold cursor-pointer"
            >
              + write a quote
            </button>
            <button
              type="button"
              onClick={() => setPacksOpen(true)}
              className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-5 py-2.5 text-sm font-bold cursor-pointer"
            >
              📦 browse quote packs
            </button>
          </div>
        </div>
      ) : filteredQuotes.length === 0 ? (
        <div className="neo-card p-8 text-center space-y-2">
          <p className="text-base font-extrabold text-[#3F292B]">
            no quotes in &ldquo;{filterMode}&rdquo; yet ✨
          </p>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-4 py-1.5 cursor-pointer"
          >
            show all quotes
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {filteredQuotes.map((q) => {
            const fontCss =
              TASK_FONTS.find((f) => f.id === q.font)?.cssFamily ||
              "'Bricolage Grotesque', sans-serif";
            const editingCols = editingCollectionsQuoteId === q.id;

            return (
              <div
                key={q.id}
                style={{
                  backgroundColor: q.bgHex,
                  color: q.textColor,
                  fontFamily: fontCss,
                }}
                className="rounded-[24px] border-[3px] border-[#3F292B] shadow-[5px_5px_0_#3F292B] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-label text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-current/40">
                      {q.pack === 'sidekick' ? '🤖 sidekick' : q.pack.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => void hypeWall.toggleFavorite(q)}
                      aria-label={q.isFavorite ? 'unfavourite quote' : 'favourite quote'}
                      className="w-8 h-8 rounded-full border border-current/40 bg-white/25 flex items-center justify-center cursor-pointer"
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={q.isFavorite ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  <p className="text-xl font-extrabold leading-snug break-words">
                    “{q.text}”
                  </p>

                  {q.author && (
                    <p className="font-mono-label text-xs opacity-85">— {q.author}</p>
                  )}

                  {q.collections.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {q.collections.map((c) => (
                        <span
                          key={c}
                          className="font-mono-label text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/25 border border-current/30"
                        >
                          #{c}
                        </span>
                      ))}
                    </div>
                  )}

                  {editingCols && (
                    <div className="rounded-xl border-2 border-[#3F292B] bg-white text-[#3F292B] p-2.5 space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {allCollections.map((col) => {
                          const has = q.collections.includes(col);
                          return (
                            <button
                              key={col}
                              type="button"
                              onClick={() => void handleToggleQuoteCollection(q, col)}
                              className={`px-2 py-0.5 rounded-full border border-[#3F292B] font-mono-label text-[10px] font-bold cursor-pointer ${
                                has ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FFFDD0]'
                              }`}
                            >
                              #{col}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-1">
                        <input
                          type="text"
                          value={quickColInput}
                          onChange={(e) => setQuickColInput(e.target.value)}
                          placeholder="add collection..."
                          className="flex-1 px-2 py-1 rounded border border-[#3F292B] text-[11px] font-bold"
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
                          className="px-2 py-1 rounded bg-[#3F292B] text-[#FFFDD0] font-mono-label text-[10px] font-bold cursor-pointer"
                        >
                          add
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-3 border-t border-current/25">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      title="export 9:16 story PNG with logo"
                      onClick={() => downloadHypeStoryImage(q)}
                      className="font-mono-label text-[10px] font-bold px-2.5 py-1.5 rounded-xl border border-current/45 bg-white/20 hover:bg-white/35 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>9:16 story</span>
                    </button>

                    <button
                      type="button"
                      title="edit collections"
                      onClick={() =>
                        setEditingCollectionsQuoteId((prev) => (prev === q.id ? null : q.id))
                      }
                      className="w-7 h-7 rounded-xl border border-current/45 bg-white/20 hover:bg-white/35 flex items-center justify-center cursor-pointer"
                    >
                      <Tag className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      title="pin to vision board"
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
                      className="font-mono-label text-[10px] font-bold px-2 py-1.5 rounded-xl border border-current/45 bg-white/20 hover:bg-white/35 cursor-pointer"
                    >
                      📌 vision
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void hypeWall.deleteQuote(q.id)}
                    aria-label="delete quote"
                    className="w-7 h-7 rounded-xl border border-current/45 bg-white/20 hover:bg-[#FFBDC5] hover:text-[#670626] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
