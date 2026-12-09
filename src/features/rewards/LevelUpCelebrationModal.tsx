import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { triggerTaskConfetti } from '../../lib/confetti';
import type { EquipRewardsPatch } from '../auth/AuthContext';
import { getLevelVisual, getRewardsForLevel } from './levelSystem';

interface LevelUpCelebrationModalProps {
  event: { id: string; fromLevel: number; toLevel: number } | null;
  gentleMode: boolean;
  calmInterface: boolean;
  pendingPetUnlocks: number;
  onClose: () => void;
  onEquipRewards: (patch: EquipRewardsPatch) => Promise<void>;
  onOpenPetUnlock: () => void;
  onEquipPetAccessory?: (accId: string) => Promise<void>;
}

export const LevelUpCelebrationModal: React.FC<LevelUpCelebrationModalProps> = ({
  event,
  gentleMode,
  calmInterface,
  pendingPetUnlocks,
  onClose,
  onEquipRewards,
  onOpenPetUnlock,
  onEquipPetAccessory,
}) => {
  const [usedKeys, setUsedKeys] = useState<Set<string>>(() => new Set());
  const burstRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUsedKeys(new Set());
  }, [event?.id]);

  useEffect(() => {
    if (!event || gentleMode || calmInterface) return;
    const t = window.setTimeout(() => {
      triggerTaskConfetti(burstRef.current);
    }, 120);
    return () => window.clearTimeout(t);
  }, [event, gentleMode, calmInterface]);

  const bundles = useMemo(() => {
    if (!event) return [];
    const list = [];
    for (let lvl = event.fromLevel + 1; lvl <= event.toLevel; lvl++) {
      list.push(getRewardsForLevel(lvl));
    }
    return list;
  }, [event]);

  if (!event) return null;

  const tier = getLevelVisual(event.toLevel);

  const markUsed = (key: string) => {
    setUsedKeys((prev) => new Set(prev).add(key));
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-[#3F292B]/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`level ${event.toLevel} unlocked`}
      onClick={onClose}
    >
      <div
        ref={burstRef}
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[26px] sm:rounded-[26px] shadow-[6px_6px_0_#3F292B] p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <span
              className="neo-pill px-3 py-1 inline-flex items-center gap-1.5 font-mono-label text-[0.75rem]"
              style={{ backgroundColor: tier.bgHex, color: tier.textHex }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tier.displayLabel}</span>
            </span>
            <h2 className="font-display text-[1.625rem] sm:text-[1.875rem] font-bold text-[#3F292B]">
              level {event.toLevel}! 🎉
            </h2>
            <p className="text-[0.9375rem] font-semibold text-[#3F292B]/80">
              {event.toLevel - event.fromLevel > 1
                ? `you jumped ${event.toLevel - event.fromLevel} levels — here’s everything you unlocked:`
                : 'new rewards unlocked from your real effort:'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close celebration"
            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {bundles.map((b) => (
            <div key={b.level} className="space-y-2">
              {bundles.length > 1 && (
                <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70 pt-1">
                  level {b.level}
                </p>
              )}

              {/* Sticker */}
              <div className="rounded-[18px] border-2 border-[#3F292B] bg-white p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center shrink-0">
                    <Emoji emoji={b.sticker} size={22} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                      new sticker badge
                    </p>
                    <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">
                      shows on your level pill
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    markUsed(`sticker-${b.level}`);
                    void onEquipRewards({ activeSticker: b.sticker });
                  }}
                  className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1.5 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {usedKeys.has(`sticker-${b.level}`) ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> using
                    </>
                  ) : (
                    'use it now'
                  )}
                </button>
              </div>

              {/* Theme / Skin */}
              {b.theme && (
                <div
                  className="rounded-[18px] border-2 border-[#3F292B] p-3 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: b.theme.bgHex,
                    color: b.theme.isDark ? '#FFFDD0' : '#3F292B',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
                      <Emoji emoji={b.theme.isPremium ? '🌌' : '🎨'} size={22} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[0.9375rem] truncate">
                        {b.theme.isPremium ? `premium theme: ${b.theme.name}` : `colour skin: ${b.theme.name}`}
                      </p>
                      <p className="font-mono-label text-[0.75rem] opacity-80">
                        changes your app canvas
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      markUsed(`theme-${b.level}`);
                      void onEquipRewards({ activeTheme: b.theme!.id });
                    }}
                    className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1.5 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {usedKeys.has(`theme-${b.level}`) ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> active
                      </>
                    ) : (
                      'use it now'
                    )}
                  </button>
                </div>
              )}

              {/* Title + Profile badge */}
              {b.title && b.badge && (
                <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#CDBDFF] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
                      <Emoji emoji="🏅" size={22} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                        title: {b.badge}
                      </p>
                      <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                        profile title &amp; badge
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      markUsed(`title-${b.level}`);
                      void onEquipRewards({ activeTitle: b.title, activeBadge: b.badge });
                    }}
                    className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1.5 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {usedKeys.has(`title-${b.level}`) ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> equipped
                      </>
                    ) : (
                      'use it now'
                    )}
                  </button>
                </div>
              )}

              {/* Lore Drop frame */}
              {b.loreFrame && (
                <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
                      <Emoji emoji={b.loreFrame.badgeEmoji} size={22} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                        lore drop frame: {b.loreFrame.name}
                      </p>
                      <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                        frames your monthly wrapped &amp; png cards
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      markUsed(`frame-${b.level}`);
                      void onEquipRewards({ activeLoreFrame: b.loreFrame!.id });
                    }}
                    className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1.5 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {usedKeys.has(`frame-${b.level}`) ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> active
                      </>
                    ) : (
                      'use it now'
                    )}
                  </button>
                </div>
              )}

              {/* Pet milestone accessory */}
              {b.petAccessory && (
                <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#E7F6E7] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
                      <Emoji emoji={b.petAccessory.emoji} size={22} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                        pet accessory: {b.petAccessory.label}
                      </p>
                      <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                        wearable on any adopted pet
                      </p>
                    </div>
                  </div>
                  {onEquipPetAccessory && (
                    <button
                      type="button"
                      onClick={() => {
                        markUsed(`acc-${b.level}`);
                        void onEquipPetAccessory(b.petAccessory!.id);
                      }}
                      className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 text-[0.75rem] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {usedKeys.has(`acc-${b.level}`) ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> worn
                        </>
                      ) : (
                        'put on pet'
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}

          {pendingPetUnlocks > 0 && (
            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
                  <Emoji emoji="🐾" size={22} />
                </span>
                <div>
                  <p className="font-bold text-[0.9375rem] text-[#3F292B]">
                    choose a new pet companion!
                  </p>
                  <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                    pick 1 of 3 study buddies unlocked at this level
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPetUnlock();
                }}
                className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 text-[0.8125rem] font-bold cursor-pointer shrink-0"
              >
                choose pet →
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="neo-btn w-full bg-[#3F292B] text-[#FFFDD0] font-bold cursor-pointer"
        >
          keep going ✨
        </button>
      </div>
    </div>
  );
};
