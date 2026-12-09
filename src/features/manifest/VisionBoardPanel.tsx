import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Download, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { ensureFontsLoaded } from '../../lib/fontLoader';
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
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { FontStyleDropdown } from '../todos/TaskStyleDropdowns';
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
  hasMoreVision?: boolean;
  onLoadMoreVision?: () => void;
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
  hasMoreVision,
  onLoadMoreVision,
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

  useEffect(() => {
    ensureFontsLoaded(items.map((i) => i.font));
  }, [items]);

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
      setError('please pick an image first');
      return;
    }
    if (kind === 'quote' && !title.trim()) {
      setError('write or pick a quote first');
      return;
    }
    if (kind === 'goal' && !goalId && !title.trim()) {
      setError('choose one of your goals or enter a goal label');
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
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="neo-card p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 bg-[#FEFFAF]">
        <div>
          <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="pushpin" size={24} />
            <span>sticker vision board</span>
          </h2>
          <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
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
                className="neo-pill bg-white text-[#3F292B] px-3.5 py-2 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#CDBDFF] disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{downloading === 'desktop' ? 'rendering...' : 'desktop png'}</span>
              </button>
              <button
                type="button"
                disabled={downloading !== null}
                onClick={() => void handleDownload('phone')}
                className="neo-pill bg-white text-[#3F292B] px-3.5 py-2 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FFBDC5] disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{downloading === 'phone' ? 'rendering...' : 'phone png'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{composerOpen ? 'close' : 'add sticker'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-[18px] border-2 border-[#670626] bg-[#FFBDC5] px-4 py-3 text-[0.875rem] font-bold text-[#670626] flex items-center gap-2">
          <Emoji name="warning" size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Add Sticker Form */}
      {composerOpen && (
        <form onSubmit={handleSave} className="neo-card p-5 sm:p-6 space-y-5 bg-white">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'image', emoji: 'camera', label: 'photo sticker' },
                { id: 'quote', emoji: 'speech', label: 'quote / mantra' },
                { id: 'goal', emoji: 'target', label: 'linked goal' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKind(tab.id)}
                className={`neo-pill px-3.5 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  kind === tab.id
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <Emoji name={tab.emoji} size={16} />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {kind === 'image' && (
            <div className="space-y-3.5">
              <label className="block">
                <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-2">
                  upload photo (auto-optimized for collage &amp; wallpaper export)
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-4 py-2 text-[0.8125rem] inline-flex items-center gap-2 cursor-pointer hover:bg-[#F4A2D0]">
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
                      loading="lazy"
                      className="w-20 h-20 object-cover rounded-[14px] border-2 border-[#3F292B]"
                    />
                  )}
                </div>
              </label>

              <div>
                <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                  polaroid caption (optional)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. dream desk setup / graduation day"
                  className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                />
              </div>
            </div>
          )}

          {kind === 'quote' && (
            <div className="space-y-3.5">
              <div>
                <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                  quote or manifestation line
                </label>
                <textarea
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={160}
                  rows={2}
                  placeholder="e.g. i am walking across that stage with zero regrets."
                  className="neo-input w-full p-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                />
              </div>

              {hypeQuotes.length > 0 && (
                <div>
                  <span className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]/75 block mb-1.5">
                    or pick from your hype wall:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {hypeQuotes.slice(0, 6).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setTitle(q.text.slice(0, 160));
                          setCaption(q.author || '');
                        }}
                        className="text-[0.8125rem] font-bold px-3 py-1.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] hover:bg-[#CDBDFF] cursor-pointer max-w-[240px] truncate"
                      >
                        “{q.text}”
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                  sub-note / author (optional)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. winter 2026 promise"
                  className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                />
              </div>
            </div>
          )}

          {kind === 'goal' && (
            <div className="space-y-3.5">
              {goals.length > 0 ? (
                <div>
                  <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                    link one of your real goals
                  </label>
                  <select
                    value={goalId}
                    onChange={(e) => setGoalId(e.target.value)}
                    className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                  >
                    <option value="">-- select a goal --</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-[0.875rem] font-bold text-[#3F292B]/75">
                  no goals created yet — add a goal label below or create one in the goals tab!
                </p>
              )}

              <div>
                <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                  goal headline {goalId ? '(override or leave blank)' : ''}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. 9.0+ SGPA this sem"
                  className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                />
              </div>

              <div>
                <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
                  why it matters (optional)
                </label>
                <input
                  type="text"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={140}
                  placeholder="e.g. proving to myself i can lock in"
                  className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
                />
              </div>
            </div>
          )}

          {/* Sticker Style, Font & Tilt */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-2">
                sticker colour
              </span>
              <div className="flex flex-wrap gap-2">
                {VISION_STICKER_STYLES.map((st, idx) => (
                  <button
                    key={st.label}
                    type="button"
                    title={st.label}
                    onClick={() => setStyleIdx(idx)}
                    className={`w-8 h-8 rounded-full border-2 border-[#3F292B] cursor-pointer ${
                      styleIdx === idx ? 'ring-2 ring-[#3F292B] ring-offset-2' : ''
                    }`}
                    style={{ backgroundColor: st.bgHex }}
                  />
                ))}
              </div>
            </div>

            <FontStyleDropdown
              id="vision-sticker-font"
              label="font style"
              value={font}
              onChange={setFont}
            />

            <div>
              <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-2">
                sticker tilt ({tiltDeg}°)
              </label>
              <input
                type="range"
                min={-6}
                max={6}
                step={1}
                value={tiltDeg}
                onChange={(e) => setTiltDeg(Number(e.target.value))}
                className="w-full accent-[#670626] mt-2"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Emoji name="sparkles" size={18} />
              <span>{saving ? 'pinning...' : 'pin to vision board'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Collage Grid */}
      {items.length === 0 ? (
        <EmptyState
          emoji="pushpin"
          emojiSize={64}
          title="your vision board is empty — pin your first dream"
          description="add aesthetic photos, personal quotes, or linked goals as stickers — then export the whole collage as a wallpaper for your laptop or phone."
          ctaLabel="add your first sticker"
          onCta={() => setComposerOpen(true)}
        />
      ) : (
        <div className="rounded-[24px] border-2 border-[#3F292B] bg-[#FFFDD0]/85 p-5 sm:p-7 shadow-[4px_4px_0_#3F292B] bg-[radial-gradient(rgba(63,41,43,0.12)_1.5px,transparent_1.5px)] [background-size:22px_22px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {items.map((item, idx) => {
              const fontCss =
                TASK_FONTS.find((f) => f.id === item.font)?.cssFamily ||
                "'Plus Jakarta Sans', sans-serif";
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
                  className="relative rounded-[24px] border-2 border-[#3F292B] shadow-[4px_4px_0_#3F292B] p-5 flex flex-col justify-between transition-transform hover:rotate-0 group min-h-[220px]"
                >
                  {/* Washi Tape Accent */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-4 rounded border-2 border-[#3F292B] bg-[#FFBDC5]/90"
                  />

                  <div className="pt-2 space-y-3">
                    {item.kind === 'image' && item.imageDataUrl ? (
                      <>
                        <div className="rounded-[14px] border-2 border-[#3F292B] overflow-hidden bg-white aspect-[4/3]">
                          <img
                            src={item.imageDataUrl}
                            alt={item.caption || 'vision sticker'}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        {item.caption && (
                          <p className="text-[0.9375rem] font-extrabold leading-snug break-words">
                            {item.caption}
                          </p>
                        )}
                      </>
                    ) : item.kind === 'goal' ? (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <Emoji emoji={linkedGoal?.emoji || '🎯'} size={28} />
                          <span className="font-mono-label text-[0.8125rem] font-bold px-2.5 py-0.5 rounded-full border border-current/40">
                            goal sticker
                          </span>
                        </div>
                        <p className="text-[1.125rem] font-extrabold leading-snug break-words">
                          {linkedGoal?.title || item.title}
                        </p>
                        {item.caption && (
                          <p className="text-[0.875rem] opacity-90 break-words">{item.caption}</p>
                        )}
                        {goalProgress && (
                          <div className="pt-1 space-y-1.5">
                            <div className="flex justify-between font-mono-label text-[0.8125rem] font-bold">
                              <span>real progress</span>
                              <span>{goalProgress.percent}%</span>
                            </div>
                            <div className="h-3 rounded-full border-2 border-[#3F292B] bg-white/90 overflow-hidden">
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
                        <p className="font-hand text-[1.5rem] sm:text-[1.75rem] font-bold leading-snug break-words">
                          “{item.title}”
                        </p>
                        {item.caption && (
                          <p className="font-mono-label text-[0.8125rem] opacity-90">
                            — {item.caption}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sticker Controls */}
                  <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-current/25">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void onMoveItem(item.id, -1)}
                        aria-label="move sticker earlier"
                        className="w-8 h-8 rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] flex items-center justify-center cursor-pointer disabled:opacity-35"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => void onMoveItem(item.id, 1)}
                        aria-label="move sticker later"
                        className="w-8 h-8 rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] flex items-center justify-center cursor-pointer disabled:opacity-35"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteItem(item.id)}
                      aria-label="delete vision sticker"
                      className="w-8 h-8 rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FFBDC5] hover:text-[#670626] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {hasMoreVision && onLoadMoreVision && (
            <div className="flex justify-center pt-5">
              <button
                type="button"
                onClick={onLoadMoreVision}
                className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-5 py-2 font-mono-label text-[0.8125rem] font-bold cursor-pointer"
              >
                load more stickers
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
