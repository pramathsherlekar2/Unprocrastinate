import React, { useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { PetCompanion, SleepQuietWindow } from '../../types';
import {
  computePetReaction,
  getPetSpeciesMeta,
  PET_RARITY_META,
} from './petCatalog';
import { PetSvg } from './PetSvg';

interface PetCompanionCardProps {
  pet: PetCompanion | null;
  userLevel: number;
  pendingUnlocks: number;
  xpRemainingToLevel1: number;
  tasksCompletedToday: number;
  focusMinutesToday: number;
  streak: number;
  lowMoodActive: boolean;
  timezone: string;
  sleepQuietWindow?: SleepQuietWindow | null;
  compact?: boolean;
  onOpenCollection: () => void;
  onOpenUnlock: () => void;
}

export const PetCompanionCard: React.FC<PetCompanionCardProps> = ({
  pet,
  userLevel,
  pendingUnlocks,
  xpRemainingToLevel1,
  tasksCompletedToday,
  focusMinutesToday,
  streak,
  lowMoodActive,
  timezone,
  sleepQuietWindow,
  compact = false,
  onOpenCollection,
  onOpenUnlock,
}) => {
  const reaction = useMemo(() => {
    if (!pet) return null;
    return computePetReaction({
      petName: pet.name,
      species: pet.species,
      tasksCompletedToday,
      focusMinutesToday,
      streak,
      lowMoodActive,
      timezone,
      sleepQuietWindow,
    });
  }, [
    pet,
    tasksCompletedToday,
    focusMinutesToday,
    streak,
    lowMoodActive,
    timezone,
    sleepQuietWindow,
  ]);

  if (!pet) {
    if (compact) {
      return (
        <button
          type="button"
          onClick={pendingUnlocks > 0 ? onOpenUnlock : onOpenCollection}
          className="w-full rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] hover:bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
        >
          <span className="w-9 h-9 rounded-[12px] border-2 border-[#3F292B] bg-[#CDBDFF] flex items-center justify-center shrink-0">
            <Emoji emoji={pendingUnlocks > 0 ? '🎁' : '🥚'} size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-[0.8125rem] text-[#3F292B] truncate">
              {pendingUnlocks > 0 ? 'hatch your study pet!' : 'study pet at lvl 1'}
            </span>
            <span className="block font-mono-label text-[0.75rem] text-[#3F292B]/75 truncate">
              {pendingUnlocks > 0 ? `${pendingUnlocks} unlock waiting` : `${xpRemainingToLevel1} xp away`}
            </span>
          </span>
        </button>
      );
    }

    return (
      <section
        aria-label="study pet companion"
        className="neo-card p-4 sm:p-5 bg-[#FFFDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3.5">
          <div className="w-16 h-16 rounded-[20px] border-2 border-[#3F292B] bg-[#CDBDFF] flex items-center justify-center shrink-0 shadow-[3px_3px_0_#3F292B]">
            <Emoji emoji={pendingUnlocks > 0 ? '🎁' : '🥚'} size={38} />
          </div>
          <div>
            <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
              study companion
            </p>
            <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B]">
              {pendingUnlocks > 0
                ? 'pick your study pet!'
                : 'your study buddy hatches at level 1'}
            </h2>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/80 mt-0.5">
              {pendingUnlocks > 0
                ? `you reached level ${userLevel} — choose 1 of 3 companions to cheer you on.`
                : `just ${xpRemainingToLevel1} xp away — zero guilt, always on your team.`}
            </p>
          </div>
        </div>
        {pendingUnlocks > 0 ? (
          <button
            type="button"
            onClick={onOpenUnlock}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold text-[0.9375rem] inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>choose pet</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenCollection}
            className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] shrink-0 cursor-pointer"
          >
            preview 16 pets
          </button>
        )}
      </section>
    );
  }

  const meta = getPetSpeciesMeta(pet.species);
  const rarityMeta = PET_RARITY_META[meta.rarity];

  if (compact) {
    return (
      <button
        type="button"
        onClick={pendingUnlocks > 0 ? onOpenUnlock : onOpenCollection}
        className="w-full rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] hover:bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] px-3 py-2 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
      >
        <div
          className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center shrink-0 overflow-hidden"
          style={{ backgroundColor: meta.cardBgHex }}
        >
          <PetSvg
            species={pet.species}
            accessory={pet.activeAccessory}
            mood={reaction?.mood ?? 'cozy'}
            size={42}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[0.875rem] text-[#3F292B] truncate">{pet.name}</span>
            <span className="font-mono-label text-[0.75rem] text-[#670626]">
              {reaction?.moodEmoji}
            </span>
          </div>
          <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75 truncate">
            {pendingUnlocks > 0
              ? `🎁 ${pendingUnlocks} new pet unlock!`
              : `lvl ${Math.max(pet.level, userLevel)} · ${reaction?.moodLabel ?? 'cozy'}`}
          </p>
        </div>
      </button>
    );
  }

  return (
    <section
      aria-label="your study pet companion"
      className="neo-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      style={{ backgroundColor: meta.cardBgHex }}
    >
      <div className="flex items-center gap-4 min-w-0">
        <button
          type="button"
          onClick={onOpenCollection}
          aria-label={`open ${pet.name} companion settings`}
          className="w-20 h-20 rounded-[22px] border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] flex items-center justify-center shrink-0 cursor-pointer hover:-translate-y-0.5 transition-transform"
        >
          <PetSvg
            species={pet.species}
            accessory={pet.activeAccessory}
            mood={reaction?.mood ?? 'cozy'}
            size={76}
          />
        </button>

        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] truncate">
              {pet.name}
            </h2>
            <span className="neo-pill bg-white text-[#3F292B] px-2.5 py-0.5">
              lvl {Math.max(pet.level, userLevel)}
            </span>
            <span
              className="neo-pill px-2.5 py-0.5"
              style={{ backgroundColor: rarityMeta.bgHex, color: rarityMeta.textHex }}
            >
              {meta.speciesLabel}
            </span>
            {reaction && (
              <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 inline-flex items-center gap-1">
                <span>{reaction.moodEmoji}</span>
                <span>{reaction.moodLabel}</span>
              </span>
            )}
          </div>
          {reaction && (
            <p className="text-[0.9375rem] font-semibold text-[#3F292B]/90 leading-snug">
              &ldquo;{reaction.line}&rdquo;
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {pendingUnlocks > 0 && (
          <button
            type="button"
            onClick={onOpenUnlock}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold text-[0.875rem] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Emoji emoji="🎁" size={18} />
            <span>unlock pet ({pendingUnlocks})</span>
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCollection}
          className="neo-btn bg-white text-[#3F292B] px-3.5 py-2 font-bold text-[0.875rem] cursor-pointer hover:bg-[#FEFFAF]"
        >
          pets &amp; gear
        </button>
      </div>
    </section>
  );
};
