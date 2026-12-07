import React from 'react';
import { THEME_REWARDS, XP_PER_LEVEL, type ThemeId, type UserProfile } from '../../types';

interface RewardsModalProps {
  isOpen: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onSelectReward: (theme: ThemeId, sticker: string) => Promise<void>;
}

export const RewardsModal: React.FC<RewardsModalProps> = ({
  isOpen,
  profile,
  onClose,
  onSelectReward,
}) => {
  if (!isOpen) return null;

  const xp = profile?.xp ?? 0;
  const level = profile?.level ?? 0;
  const activeTheme = profile?.activeTheme ?? 'cream';
  const activeSticker = profile?.activeSticker ?? '✨';
  const xpIntoLevel = xp % XP_PER_LEVEL;
  const progressPct = Math.round((xpIntoLevel / XP_PER_LEVEL) * 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="levels and unlocked rewards"
    >
      <div
        className="bg-[#FFFDD0] border-t-[3px] sm:border-[3px] border-[#3F292B] rounded-t-[28px] sm:rounded-[28px] shadow-[6px_6px_0_#3F292B] w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#3F292B]">
            🎁 levels & rewards
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close rewards modal"
            className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#3F292B] bg-white font-bold text-[#3F292B] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* XP Progress Card */}
        <div className="bg-[#CDBDFF] border-[2.5px] border-[#3F292B] rounded-2xl p-4 shadow-[4px_4px_0_#3F292B] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-extrabold text-[#3F292B]">
              {activeSticker} level {level}
            </span>
            <span className="font-mono-label text-xs font-bold text-[#3F292B] tabular-nums">
              {xp.toLocaleString()} total xp
            </span>
          </div>

          <div className="w-full h-4 rounded-full border-2 border-[#3F292B] bg-white overflow-hidden">
            <div
              className="h-full bg-[#670626] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between font-mono-label text-[11px] font-bold text-[#3F292B]/80 tabular-nums">
            <span>{xpIntoLevel}/{XP_PER_LEVEL} xp to lvl {level + 1}</span>
            <span>tasks +10–30 · habits +15 · focus +2/min</span>
          </div>
        </div>

        {/* Theme & Sticker Unlocks */}
        <div className="space-y-2.5">
          <h3 className="font-mono-label text-xs font-bold text-[#3F292B]">
            canvas themes & sticker badges
          </h3>
          <div className="grid grid-cols-1 gap-2.5">
            {THEME_REWARDS.map((reward) => {
              const unlocked = level >= reward.requiredLevel;
              const selected = activeTheme === reward.id;
              return (
                <button
                  key={reward.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => void onSelectReward(reward.id, reward.sticker)}
                  className={`min-h-[56px] px-4 py-2.5 rounded-2xl border-[2.5px] border-[#3F292B] flex items-center justify-between gap-3 text-left transition-transform ${
                    unlocked
                      ? 'cursor-pointer hover:-translate-y-0.5'
                      : 'opacity-55 cursor-not-allowed'
                  } ${selected ? 'shadow-[4px_4px_0_#3F292B] ring-2 ring-[#670626]' : ''}`}
                  style={{ backgroundColor: reward.bgHex }}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center text-xl">
                      {unlocked ? reward.sticker : '🔒'}
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#3F292B]">
                        {reward.name}
                      </p>
                      <p className="font-mono-label text-[11px] font-bold text-[#3F292B]/70">
                        {unlocked
                          ? `unlocked · ${reward.sticker} sticker`
                          : `unlocks at lvl ${reward.requiredLevel} (${reward.requiredLevel * XP_PER_LEVEL} xp)`}
                      </p>
                    </div>
                  </div>
                  {selected ? (
                    <span className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1">
                      active ✓
                    </span>
                  ) : unlocked ? (
                    <span className="neo-pill bg-white text-[#3F292B] px-3 py-1">
                      equip
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
