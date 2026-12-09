import React, { useMemo, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { UserProfile } from '../../types';
import type { EquipRewardsPatch } from '../auth/AuthContext';
import {
  getAllUnlockedRewardsUpTo,
  getLevelProgress,
  getLevelVisual,
  getRewardsForLevel,
  pickReadableInk,
  totalXpForLevel,
} from './levelSystem';

interface RewardsModalProps {
  isOpen: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onEquipRewards: (patch: EquipRewardsPatch) => Promise<void>;
}

type RewardsTab = 'road' | 'themes' | 'stickers' | 'titles' | 'frames';

export const RewardsModal: React.FC<RewardsModalProps> = ({
  isOpen,
  profile,
  onClose,
  onEquipRewards,
}) => {
  const [tab, setTab] = useState<RewardsTab>('road');
  const [showAllPast, setShowAllPast] = useState(false);

  const xp = profile?.xp ?? 0;
  const progress = useMemo(
    () => getLevelProgress(xp, profile?.level ?? 0),
    [xp, profile?.level]
  );
  const level = progress.level;
  const tier = useMemo(() => getLevelVisual(level), [level]);
  const unlocked = useMemo(() => getAllUnlockedRewardsUpTo(level), [level]);

  const roadLevels = useMemo(() => {
    const start = showAllPast ? 1 : Math.max(1, level - 5);
    const end = level + 5;
    const list = [];
    for (let l = start; l <= end; l++) {
      list.push({
        lvl: l,
        bundle: getRewardsForLevel(l),
        tier: getLevelVisual(l),
        requiredXp: totalXpForLevel(l),
      });
    }
    return list;
  }, [level, showAllPast]);

  if (!isOpen) return null;

  const activeTheme = profile?.activeTheme ?? 'cream';
  const activeSticker = profile?.activeSticker ?? '✨';
  const activeTitle = profile?.activeTitle ?? null;
  const activeLoreFrame = profile?.activeLoreFrame ?? null;

  const TABS: { id: RewardsTab; label: string }[] = [
    { id: 'road', label: 'level road' },
    { id: 'themes', label: `themes (${unlocked.themes.length})` },
    { id: 'stickers', label: `stickers (${unlocked.stickers.length})` },
    { id: 'titles', label: `titles (${unlocked.titles.length})` },
    { id: 'frames', label: `lore frames (${unlocked.loreFrames.length})` },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="levels and unlocked rewards"
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[4px_4px_0_#3F292B] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="gift" size={24} />
            <span>levels &amp; rewards</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close rewards modal"
            className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tiered XP Progress Card */}
        <div
          className="border-2 border-[#3F292B] rounded-[24px] p-5 shadow-[4px_4px_0_#3F292B] space-y-3 transition-colors"
          style={{ backgroundColor: tier.bgHex, color: tier.textHex }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[1.125rem] font-extrabold inline-flex items-center gap-2">
                <Emoji emoji={activeSticker} size={22} />
                <span>level {level}</span>
              </span>
              <span className="neo-pill bg-white text-[#3F292B] px-2.5 py-0.5 text-[0.75rem]">
                {tier.displayLabel}
              </span>
              {profile?.activeBadge && (
                <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 text-[0.75rem]">
                  {profile.activeBadge}
                </span>
              )}
            </div>
            <span className="font-mono-label text-[0.875rem] font-medium tabular-nums">
              {xp.toLocaleString()} total xp
            </span>
          </div>

          <div className="w-full h-4 rounded-full border-2 border-[#3F292B] bg-white overflow-hidden">
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${progress.progressPct}%`,
                backgroundColor: tier.barHex,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 font-mono-label text-[0.8125rem] font-medium opacity-90 tabular-nums">
            <span>
              {progress.xpIntoLevel.toLocaleString()}/{progress.xpNeededForStep.toLocaleString()} xp ·{' '}
              {progress.xpRemaining.toLocaleString()} xp to lvl {level + 1}
            </span>
            <span>tasks +10–30 · habits +15 · focus +2/min</span>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="reward categories">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`neo-pill shrink-0 px-3.5 py-1.5 text-[0.8125rem] cursor-pointer ${
                  active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Scrollable Infinite Level Road */}
        {tab === 'road' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                past unlocked, current, &amp; next 5 levels (infinite curve)
              </p>
              {level > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllPast((v) => !v)}
                  className="neo-pill bg-white text-[#3F292B] px-3 py-1 text-[0.75rem] cursor-pointer"
                >
                  {showAllPast ? 'show recent' : `show lvl 1–${level + 5}`}
                </button>
              )}
            </div>

            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {roadLevels.map(({ lvl, bundle, tier: lvlTier, requiredXp }) => {
                const reached = level >= lvl;
                const isCurrent = lvl === level;
                const xpLeft = Math.max(0, requiredXp - xp);
                return (
                  <div
                    key={lvl}
                    className={`rounded-[18px] border-2 border-[#3F292B] p-3.5 space-y-2 ${
                      isCurrent
                        ? 'bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B]'
                        : reached
                        ? 'bg-white'
                        : 'bg-white/65 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="neo-pill px-2.5 py-0.5 text-[0.75rem] font-bold"
                          style={{ backgroundColor: lvlTier.bgHex, color: lvlTier.textHex }}
                        >
                          lvl {lvl} · {lvlTier.displayLabel}
                        </span>
                        {isCurrent && (
                          <span className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-2.5 py-0.5 text-[0.7rem]">
                            you are here
                          </span>
                        )}
                      </div>
                      <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75 tabular-nums">
                        {reached
                          ? `unlocked ✓ (${requiredXp.toLocaleString()} xp)`
                          : `${xpLeft.toLocaleString()} xp left (${requiredXp.toLocaleString()} total)`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[0.8125rem] font-bold text-[#3F292B]">
                      <span className="rounded-[10px] border border-[#3F292B] bg-[#FFFDD0] px-2.5 py-1 inline-flex items-center gap-1">
                        <Emoji emoji={bundle.sticker} size={15} />
                        <span>sticker</span>
                      </span>
                      {bundle.theme && (
                        <span
                          className="rounded-[10px] border border-[#3F292B] px-2.5 py-1 inline-flex items-center gap-1"
                          style={{
                            backgroundColor: bundle.theme.bgHex,
                            color: pickReadableInk(bundle.theme.bgHex),
                          }}
                        >
                          <Emoji emoji={bundle.theme.isPremium ? '🌌' : '🎨'} size={15} />
                          <span>{bundle.theme.name}</span>
                        </span>
                      )}
                      {bundle.badge && (
                        <span className="rounded-[10px] border border-[#3F292B] bg-[#CDBDFF] px-2.5 py-1 inline-flex items-center gap-1">
                          <span>{bundle.badge}</span>
                        </span>
                      )}
                      {bundle.loreFrame && (
                        <span className="rounded-[10px] border border-[#3F292B] bg-[#FFBDC5] px-2.5 py-1 inline-flex items-center gap-1">
                          <Emoji emoji={bundle.loreFrame.badgeEmoji} size={15} />
                          <span>frame: {bundle.loreFrame.name}</span>
                        </span>
                      )}
                      {bundle.petAccessory && (
                        <span className="rounded-[10px] border border-[#3F292B] bg-[#E7F6E7] px-2.5 py-1 inline-flex items-center gap-1">
                          <Emoji emoji={bundle.petAccessory.emoji} size={15} />
                          <span>pet: {bundle.petAccessory.label}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Unlocked Themes & Colour Skins */}
        {tab === 'themes' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {unlocked.themes.map((t) => {
              const selected = activeTheme === t.id;
              const ink = pickReadableInk(t.bgHex);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void onEquipRewards({ activeTheme: t.id })}
                  className={`min-h-[60px] px-4 py-3 rounded-[18px] border-2 border-[#3F292B] flex items-center justify-between gap-3 text-left cursor-pointer shadow-[3px_3px_0_#3F292B] hover:-translate-y-0.5 transition-transform ${
                    selected ? 'ring-2 ring-[#670626]' : ''
                  }`}
                  style={{ backgroundColor: t.bgHex, color: ink }}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[0.9375rem] truncate">
                      {t.isPremium ? '🌌 ' : ''}{t.name}
                    </p>
                    <p className="font-mono-label text-[0.75rem] opacity-80">
                      lvl {t.requiredLevel}
                    </p>
                  </div>
                  <span
                    className={`neo-pill px-3 py-1 text-[0.75rem] shrink-0 ${
                      selected ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                    }`}
                  >
                    {selected ? 'active ✓' : 'equip'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Tab 3: Unlocked Stickers */}
        {tab === 'stickers' && (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
            {unlocked.stickers.map((s) => {
              const selected = activeSticker === s.sticker;
              return (
                <button
                  key={`${s.level}-${s.sticker}`}
                  type="button"
                  onClick={() => void onEquipRewards({ activeSticker: s.sticker })}
                  className={`p-3 rounded-[16px] border-2 border-[#3F292B] flex flex-col items-center gap-1 cursor-pointer transition-transform hover:-translate-y-0.5 ${
                    selected ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]' : 'bg-white'
                  }`}
                >
                  <Emoji emoji={s.sticker} size={28} />
                  <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                    {selected ? 'active ✓' : `lvl ${s.level}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Tab 4: Titles & Profile Badges */}
        {tab === 'titles' && (
          <div className="space-y-2.5">
            {unlocked.titles.length === 0 ? (
              <div className="neo-card-sm bg-white p-5 text-center space-y-1">
                <p className="font-bold text-[1rem] text-[#3F292B]">first title unlocks at level 5</p>
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
                  a new title &amp; profile badge unlocks every 5 levels.
                </p>
              </div>
            ) : (
              <>
                {activeTitle && (
                  <button
                    type="button"
                    onClick={() => void onEquipRewards({ activeTitle: null, activeBadge: null })}
                    className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] cursor-pointer"
                  >
                    clear equipped title
                  </button>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {unlocked.titles.map((t) => {
                    const selected = activeTitle === t.title;
                    return (
                      <button
                        key={t.level}
                        type="button"
                        onClick={() =>
                          void onEquipRewards({ activeTitle: t.title, activeBadge: t.badge })
                        }
                        className={`min-h-[54px] px-4 py-2.5 rounded-[16px] border-2 border-[#3F292B] flex items-center justify-between gap-2 text-left cursor-pointer ${
                          selected ? 'bg-[#CDBDFF] shadow-[3px_3px_0_#3F292B]' : 'bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                            {t.badge}
                          </p>
                          <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">
                            lvl {t.level}
                          </p>
                        </div>
                        <span
                          className={`neo-pill px-2.5 py-0.5 text-[0.75rem] shrink-0 ${
                            selected ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FFFDD0] text-[#3F292B]'
                          }`}
                        >
                          {selected ? 'active ✓' : 'equip'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* Tab 5: Lore Drop Frames */}
        {tab === 'frames' && (
          <div className="space-y-2.5">
            {unlocked.loreFrames.length === 0 ? (
              <div className="neo-card-sm bg-white p-5 text-center space-y-1">
                <p className="font-bold text-[1rem] text-[#3F292B]">first Lore Drop frame unlocks at level 10</p>
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
                  frames decorate your Lore Drop recap &amp; shareable story PNGs.
                </p>
              </div>
            ) : (
              <>
                {activeLoreFrame && (
                  <button
                    type="button"
                    onClick={() => void onEquipRewards({ activeLoreFrame: null })}
                    className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] cursor-pointer"
                  >
                    use default frame
                  </button>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {unlocked.loreFrames.map((f) => {
                    const selected = activeLoreFrame === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => void onEquipRewards({ activeLoreFrame: f.id })}
                        className={`min-h-[60px] px-4 py-3 rounded-[18px] border-[3px] flex items-center justify-between gap-2 text-left cursor-pointer bg-white shadow-[3px_3px_0_#3F292B]`}
                        style={{
                          borderColor: f.borderHex,
                          backgroundColor: selected ? f.accentHex : '#FFFFFF',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Emoji emoji={f.badgeEmoji} size={22} />
                          <div className="min-w-0">
                            <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                              {f.name}
                            </p>
                            <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">
                              lvl {f.requiredLevel}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`neo-pill px-2.5 py-0.5 text-[0.75rem] shrink-0 ${
                            selected ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-[#FFFDD0] text-[#3F292B]'
                          }`}
                        >
                          {selected ? 'active ✓' : 'equip'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
