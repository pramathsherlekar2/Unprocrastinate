import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Download, ImagePlus, Plus, Trash2 } from 'lucide-react';
import {
  TASK_FONTS,
  type Habit,
  type HabitLog,
  type HypeQuote,
  type ManifestGoal,
  type TaskFont,
  type TaskItem,
  type VisionBoardItem,
  type VisionItemKind,
} from '../../types';
import {
  compressVisionImageFile,
  downloadVisionBoardWallpaper,
  VISION_STICKER_STYLES,
} from './manifestPacks';
import { computeGoalProgress } from './useManifest';

interface VisionBoardPanelProps {
  items: VisionBoardItem[];
  goals: ManifestGoal[];
  hypeQuotes: HypeQuote[];
  tasks: TaskItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  todayKey: string;
  userName: string;
  themeBgHex: string;
  onAddItem: (input: {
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
  onMoveItem: (itemId: string, direction: -1 | 1) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export const VisionBoardPanel: React.FC<VisionBoardPanelProps> = ({
  items,
  goals,
  hypeQuotes,
  tasks,
  habits,
  habitLogs,
  todayKey,
  userName,
  themeBgHex,
  onAddItem,
  onMoveItem,
  onDeleteItem,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [kind, setKind] = useState<VisionItemKind>('image');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [goalId, setGoalId] = useState<string>('');
  const [styleIdx, setStyleIdx] = useState(0);
  const [font, setFont] = useState<TaskFont>('Bricolage Grotesque');
  const [tiltDeg, setTiltDeg] = useState(-2);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<'desktop' | 'phone' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressVisionImageFile(file);
      setImageDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (kind === 'image' && !imageDataUrl) {
      setError('please pick an image first 📸');
      return;
    }
    if (kind === 'quote' && !title.trim()) {
      setError('write or pick a quote first 💬');
      return;
    }
    if (kind === 'goal' && !goalId && !title.trim()) {
      setError('choose one of your goals or enter a goal label 🎯');
      return;
    }

    const chosenStyle = VISION_STICKER_STYLES[styleIdx] ?? VISION_STICKER_STYLES[0];
    const linkedGoal = goals.find((g) => g.id === goalId);

    setSaving(true);
    try {
      await onAddItem({
        kind,
        title:
          kind === 'goal'
            ? linkedGoal?.title || title.trim()
            : kind === 'quote'
            ? title.trim()
            : caption.trim() || 'vision',
        caption: caption.trim(),
        imageDataUrl: kind === 'image' ? imageDataUrl : null,
        goalId: kind === 'goal' ? linkedGoal?.id || null : null,
        bgHex: chosenStyle.bgHex,
        textColor: chosenStyle.textColor,
        font,
        tiltDeg,
      });
      setTitle('');
      setCaption('');
      setImageDataUrl(null);
      setGoalId('');
      setComposerOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add sticker.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async (ratio: 'desktop' | 'phone') => {
    if (items.length === 0) return;
    setDownloading(ratio);
    setError(null);
    try {
      await downloadVisionBoardWallpaper({
        items,
        goals,
        userName,
        ratio,
        bgThemeHex: themeBgHex,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export wallpaper.');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="neo-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 bg-[#FEFFAF]">
        <div>
          <h2 className="text-xl font-extrabold text-[#3F292B]">📌 sticker vision board</h2>
          <p className="font-mono-label text-xs text-[#3F292B]/75 mt-0.5">
            pin your photos, quotes &amp; goals — export anytime as a desktop or phone wallpaper
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownload('desktop')}
                className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#CDBDFF] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading === 'desktop' ? 'rendering...' : 'desktop png'}</span>
              </button>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownload('phone')}
                className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FFBDC5] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading === 'phone' ? 'rendering...' : 'phone png'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{composerOpen ? 'close' : 'add sticker'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border-2 border-[#670626] bg-[#FFBDC5] px-4 py-2.5 text-xs font-bold text-[#670626]">
          ⚠️ {error}
        </div>
      )}

      {/* Add Sticker Form */}
      {composerOpen && (
        <form onSubmit={handleSave} className="neo-card p-5 space-y-4 bg-white">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'image', label: '📸 photo sticker' },
                { id: 'quote', label: '💬 quote / mantra' },
                { id: 'goal', label: '🎯 linked goal' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKind(tab.id)}
                className={`neo-pill px-3.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                  kind === tab.id
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {kind === 'image' && (
            <div className="space-y-3">
              <label className="block">
                <span className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1.5">
                  upload photo (auto-optimized for collage &amp; wallpaper export)
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F4A2D0]">
                    <ImagePlus className="w-4 h-4" />
                    <span>{imageDataUrl ? 'change photo' : 'choose image'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleImagePick}
                      className="hidden"
                    />
                  </label>
                  {imageDataUrl && (
                    <img
                      src={imageDataUrl}
                      alt="preview"
                      className="w-20 h-20 object-cover rounded-xl border-2 border-[#3F292B]"
                    />
                  )}
                </div>
              </label>

              <div>
                <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                  polaroid caption (optional)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. dream desk setup / graduation day ✨"
                  className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                />
              </div>
            </div>
          )}

          {kind === 'quote' && (
            <div className="space-y-3">
              <div>
                <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                  quote or manifestation line
                </label>
                <textarea
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  rows={2}
                  placeholder="e.g. i am walking across that stage with zero regrets."
                  className="w-full p-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                />
              </div>

              {hypeQuotes.length > 0 && (
                <div>
                  <span className="font-mono-label text-[10px] font-bold text-[#3F292B]/70 block mb-1">
                    or pick from your hype wall:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {hypeQuotes.slice(0, 6).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setTitle(q.text.slice(0, 160));
                          setCaption(q.author || '');
                        }}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-xl border border-[#3F292B] bg-[#FFFDD0] hover:bg-[#CDBDFF] cursor-pointer max-w-[220px] truncate"
                      >
                        “{q.text}”
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                  sub-note / author (optional)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. winter 2026 promise"
                  className="w-full min-h-[40px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                />
              </div>
            </div>
          )}

          {kind === 'goal' && (
            <div className="space-y-3">
              {goals.length > 0 ? (
                <div>
                  <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                    link one of your real goals
                  </label>
                  <select
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                  >
                    <option value="">-- select a goal --</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.emoji} {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs font-bold text-[#3F292B]/75">
                  no goals created yet — add a goal label below or create one in the 🎯 goals tab!
                </p>
              )}

              <div>
                <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                  goal headline {goalId ? '(override or leave blank)' : ''}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. 9.0+ SGPA this sem"
                  className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                />
              </div>

              <div>
                <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
                  why it matters (optional)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. proving to myself i can lock in"
                  className="w-full min-h-[40px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
                />
              </div>
            </div>
          )}

          {/* Sticker Style, Font & Tilt */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div>
              <span className="font-mono-label text-[11px] font-bold text-[#3F292B] block mb-1.5">
                sticker colour
              </span>
              <div className="flex flex-wrap gap-1.5">
                {VISION_STICKER_STYLES.map((st, idx) => (
                  <button
                    key={st.label}
                    type="button"
                    title={st.label}
                    onClick={() => setStyleIdx(idx)}
                    className={`w-7 h-7 rounded-full border-2 border-[#3F292B] cursor-pointer ${
                      styleIdx === idx ? 'ring-2 ring-[#3F292B] ring-offset-2' : ''
                    }`}
                    style={{ backgroundColor: st.bgHex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="font-mono-label text-[11px] font-bold text-[#3F292B] block mb-1.5">
                font
              </label>
              <select
                value={font}
                onChange={(e) => setFont(e.target.value as TaskFont)}
                className="w-full min-h-[38px] px-2.5 rounded-xl border-2 border-[#3F292B] bg-white text-xs font-bold text-[#3F292B]"
              >
                {TASK_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-mono-label text-[11px] font-bold text-[#3F292B] block mb-1.5">
                sticker tilt ({tiltDeg}°)
              </label>
              <input
                type="range"
                min={-6}
                max={6}
                step={1}
                value={tiltDeg}
                onChange={(e) => setTiltDeg(Number(e.target.value))}
                className="w-full accent-[#670626]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'pinning...' : 'pin to vision board ✨'}
            </button>
          </div>
        </form>
      )}

      {/* Collage Grid */}
      {items.length === 0 ? (
        <div className="neo-card p-8 sm:p-10 text-center space-y-3">
          <div className="text-4xl">📌</div>
          <h3 className="text-xl font-extrabold text-[#3F292B]">
            your vision board is empty ✨ pin your first dream
          </h3>
          <p className="text-sm text-[#3F292B]/75 max-w-md mx-auto">
            add aesthetic photos, personal quotes, or linked goals as neo-brutalist stickers — then
            export the whole collage as a wallpaper for your laptop or phone.
          </p>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>add your first sticker</span>
          </button>
        </div>
      ) : (
        <div className="rounded-[26px] border-[3px] border-[#3F292B] bg-[#FFFDD0]/80 p-5 sm:p-7 shadow-[5px_5px_0_#3F292B] bg-[radial-gradient(rgba(63,41,43,0.12)_1.5px,transparent_1.5px)] [background-size:22px_22px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {items.map((item, idx) => {
              const fontCss =
                TASK_FONTS.find((f) => f.id === item.font)?.cssFamily ||
                "'Bricolage Grotesque', sans-serif";
              const linkedGoal = item.goalId
                ? goals.find((g) => g.id === item.goalId) ?? null
                : null;
              const goalProgress = linkedGoal
                ? computeGoalProgress(linkedGoal, tasks, habits, habitLogs, todayKey)
                : null;

              return (
                <div
                  key={item.id}
                  style={{
                    backgroundColor: item.bgHex,
                    color: item.textColor,
                    transform: `rotate(${item.tiltDeg}deg)`,
                    fontFamily: fontCss,
                  }}
                  className="relative rounded-[22px] border-[3px] border-[#3F292B] shadow-[5px_5px_0_#3F292B] p-4 flex flex-col justify-between transition-transform hover:rotate-0 group min-h-[210px]"
                >
                  {/* Washi Tape Accent */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-4 rounded border-2 border-[#3F292B] bg-[#FFBDC5]/90"
                  />

                  <div className="pt-2 space-y-2.5">
                    {item.kind === 'image' && item.imageDataUrl ? (
                      <>
                        <div className="rounded-xl border-2 border-[#3F292B] overflow-hidden bg-white aspect-[4/3]">
                          <img
                            src={item.imageDataUrl}
                            alt={item.caption || 'vision sticker'}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {item.caption && (
                          <p className="text-sm font-extrabold leading-snug break-words">
                            {item.caption}
                          </p>
                        )}
                      </>
                    ) : item.kind === 'goal' ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-2xl">{linkedGoal?.emoji || '🎯'}</span>
                          <span className="font-mono-label text-[10px] font-bold px-2 py-0.5 rounded-full border border-current/40">
                            goal sticker
                          </span>
                        </div>
                        <p className="text-lg font-extrabold leading-snug break-words">
                          {linkedGoal?.title || item.title}
                        </p>
                        {item.caption && (
                          <p className="text-xs opacity-85 break-words">{item.caption}</p>
                        )}
                        {goalProgress && (
                          <div className="pt-1 space-y-1">
                            <div className="flex justify-between font-mono-label text-[10px] font-bold">
                              <span>real progress</span>
                              <span>{goalProgress.percent}%</span>
                            </div>
                            <div className="h-2.5 rounded-full border border-[#3F292B] bg-white/80 overflow-hidden">
                              <div
                                className="h-full bg-[#3F292B] transition-all"
                                style={{ width: `${goalProgress.percent}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-3 flex flex-col justify-center space-y-2">
                        <p className="text-lg sm:text-xl font-extrabold leading-snug break-words">
                          “{item.title}”
                        </p>
                        {item.caption && (
                          <p className="font-mono-label text-[11px] opacity-80">
                            — {item.caption}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sticker Controls */}
                  <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-current/20">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void onMoveItem(item.id, -1)}
                        aria-label="move sticker earlier"
                        className="w-7 h-7 rounded-lg border border-current/40 bg-white/30 flex items-center justify-center cursor-pointer disabled:opacity-30"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => void onMoveItem(item.id, 1)}
                        aria-label="move sticker later"
                        className="w-7 h-7 rounded-lg border border-current/40 bg-white/30 flex items-center justify-center cursor-pointer disabled:opacity-30"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteItem(item.id)}
                      aria-label="delete vision sticker"
                      className="w-7 h-7 rounded-lg border border-current/40 bg-white/30 hover:bg-[#FFBDC5] hover:text-[#670626] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
