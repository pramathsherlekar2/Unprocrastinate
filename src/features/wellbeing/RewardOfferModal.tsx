import React, { useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { FocusReward } from '../../types';

interface RewardOfferModalProps {
  open: boolean;
  reasonTitle: string;
  rewards: FocusReward[];
  onClose: () => void;
  onClaimReward: (reward: FocusReward) => Promise<void>;
}

export const RewardOfferModal: React.FC<RewardOfferModalProps> = ({
  open,
  reasonTitle,
  rewards,
  onClose,
  onClaimReward,
}) => {
  const [claimedTitle, setClaimedTitle] = useState<string | null>(null);

  if (!open || rewards.length === 0) return null;

  const handlePick = async (r: FocusReward) => {
    await onClaimReward(r);
    setClaimedTitle(`${r.emoji} ${r.title}`);
    window.setTimeout(() => {
      setClaimedTitle(null);
      onClose();
    }, 1100);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="pick a small reward"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="neo-card bg-[#FFFDD0] text-[#3F292B] w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
              <Emoji name="gift" size={16} />
              <span>small reward menu</span>
            </span>
            <h2 className="font-display text-[1.25rem] font-extrabold mt-2 leading-snug">
              nice finish on “{reasonTitle}”
            </h2>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/80 mt-0.5">
              want to enjoy one small reward from your own menu? completely optional.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close reward offer"
            className="min-w-[44px] min-h-[44px] rounded-[12px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {claimedTitle ? (
          <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] p-5 text-center space-y-2">
            <Emoji name="sparkles" size={32} />
            <p className="font-display text-[1.125rem] font-extrabold">
              enjoy: {claimedTitle}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {rewards.map((reward) => (
              <button
                key={reward.id}
                type="button"
                onClick={() => void handlePick(reward)}
                className="w-full text-left rounded-[16px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors"
              >
                <span className="font-extrabold text-[0.9375rem] inline-flex items-center gap-2">
                  <span>{reward.emoji}</span>
                  <span>{reward.title}</span>
                </span>
                <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-2.5 py-0.5 text-[0.75rem]">
                  enjoy →
                </span>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-[12px] border-2 border-[#3F292B] bg-white font-bold text-[0.875rem] cursor-pointer"
        >
          save for later
        </button>
      </div>
    </div>
  );
};
