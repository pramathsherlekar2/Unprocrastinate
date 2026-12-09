import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type {
  PetCompanion,
  PetEvolutionStage,
  PetRoomItemId,
  PetTrickId,
} from '../../types';
import {
  getEvolutionMeta,
  getEvolutionStage,
  getPetSpeciesMeta,
  PET_EVOLUTIONS,
  PET_ROOM_ITEMS,
  PET_TRICKS,
  type PetDailyJournalEntry,
} from './petCatalog';
import { PetSvg } from './PetSvg';

interface PetRoomPanelProps {
  pet: PetCompanion;
  userLevel: number;
  unlockedTricks: PetTrickId[];
  unlockedRoomItems: PetRoomItemId[];
  achievementBadges: string[];
  animationsEnabled: boolean;
  onToggleRoomItem: (petId: string, item: PetRoomItemId) => Promise<void>;
  onDoTrick?: (trickId: PetTrickId) => void;
}

const INK = '#3F292B';

export const PetRoomPanel: React.FC<PetRoomPanelProps> = ({
  pet,
  userLevel,
  unlockedTricks,
  unlockedRoomItems,
  achievementBadges,
  animationsEnabled,
  onToggleRoomItem,
  onDoTrick,
}) => {
  const [activeTrick, setActiveTrick] = useState<PetTrickId | null>(null);
  const effectiveLevel = Math.max(pet.level, userLevel, 1);
  const stage: PetEvolutionStage = pet.evolutionStage ?? getEvolutionStage(effectiveLevel);
  const evoMeta = getEvolutionMeta(stage);
  const placed = new Set<PetRoomItemId>(pet.placedRoomItems ?? ['rug']);
  const meta = getPetSpeciesMeta(pet.species);

  const playTrick = (trickId: PetTrickId) => {
    setActiveTrick(trickId);
    onDoTrick?.(trickId);
    window.setTimeout(() => {
      setActiveTrick((cur) => (cur === trickId ? null : cur));
    }, 1400);
  };

  return (
    <div className="space-y-4">
      {/* Evolution Banner */}
      <div className="neo-card-sm bg-white p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 inline-flex items-center gap-1">
              <Emoji emoji={evoMeta.emoji} size={14} />
              <span>stage: {evoMeta.label}</span>
            </span>
            <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
              level {effectiveLevel}
            </span>
          </div>
          {achievementBadges.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {achievementBadges.map((badge) => (
                <span
                  key={badge}
                  className="neo-pill bg-[#CAD183] text-[#3F292B] px-2.5 py-0.5 text-[0.7rem]"
                >
                  ★ {badge}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {PET_EVOLUTIONS.map((ev) => {
            const reached = effectiveLevel >= ev.minLevel;
            const current = stage === ev.stage;
            return (
              <div
                key={ev.stage}
                className={`rounded-[14px] border-2 border-[#3F292B] px-2.5 py-2 text-center ${
                  current
                    ? 'bg-[#CDBDFF] shadow-[2px_2px_0_#3F292B]'
                    : reached
                    ? 'bg-[#FFFDD0]'
                    : 'bg-white/60 opacity-60'
                }`}
              >
                <p className="font-bold text-[0.8125rem] text-[#3F292B]">
                  {ev.emoji} {ev.label}
                </p>
                <p className="font-mono-label text-[0.6875rem] text-[#3F292B]/75">
                  lvl {ev.minLevel}{ev.maxLevel ? `–${ev.maxLevel}` : '+'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive SVG Pet Room Scene */}
      <div
        className="neo-card-sm overflow-hidden p-3 sm:p-4 space-y-3"
        style={{ backgroundColor: meta.cardBgHex }}
      >
        <div className="relative w-full rounded-[20px] border-2 border-[#3F292B] bg-[#FFFDF2] overflow-hidden shadow-[3px_3px_0_#3F292B]">
          <svg
            viewBox="0 0 420 220"
            className="w-full h-auto block"
            role="img"
            aria-label={`${pet.name}'s study room`}
          >
            {/* Wall & Window */}
            <rect x="0" y="0" width="420" height="156" fill="#FFF8E8" />
            <rect x="0" y="156" width="420" height="64" fill="#E8C89B" />
            <line x1="0" y1="156" x2="420" y2="156" stroke={INK} strokeWidth="2.6" />

            {/* Cozy study window */}
            <rect x="160" y="22" width="100" height="72" rx="10" fill="#CFE8FF" stroke={INK} strokeWidth="2.5" />
            <line x1="210" y1="22" x2="210" y2="94" stroke={INK} strokeWidth="2.2" />
            <line x1="160" y1="58" x2="260" y2="58" stroke={INK} strokeWidth="2.2" />
            <circle cx="235" cy="40" r="10" fill="#FEFFAF" opacity={0.95} />

            {/* Pinboard Posters */}
            {placed.has('posters') && (
              <g>
                <rect x="34" y="26" width="88" height="60" rx="8" fill="#E8B87D" stroke={INK} strokeWidth="2.4" />
                <rect x="44" y="36" width="28" height="22" rx="3" fill="#FFBDC5" stroke={INK} strokeWidth="1.8" />
                <rect x="78" y="34" width="32" height="26" rx="3" fill="#CDBDFF" stroke={INK} strokeWidth="1.8" />
                <rect x="54" y="62" width="42" height="16" rx="3" fill="#FEFFAF" stroke={INK} strokeWidth="1.8" />
              </g>
            )}

            {/* Checker Rug */}
            {placed.has('rug') && (
              <g>
                <ellipse cx="210" cy="186" rx="115" ry="22" fill="#FFBDC5" stroke={INK} strokeWidth="2.5" />
                <ellipse cx="210" cy="186" rx="80" ry="13" fill="#FFFDD0" stroke={INK} strokeWidth="2" />
              </g>
            )}

            {/* Cloud Beanbag */}
            {placed.has('beanbag') && (
              <g transform="translate(290, 128)">
                <path
                  d="M 10 40 C 4 14, 24 2, 48 6 C 72 2, 92 14, 86 40 C 86 52, 10 52, 10 40 Z"
                  fill="#9ABCD7"
                  stroke={INK}
                  strokeWidth="2.5"
                />
                <ellipse cx="48" cy="24" rx="22" ry="8" fill="#CFE8FF" opacity={0.65} />
              </g>
            )}

            {/* Tiny Oak Desk */}
            {placed.has('desk') && (
              <g transform="translate(36, 114)">
                <rect x="0" y="14" width="96" height="10" rx="4" fill="#C69262" stroke={INK} strokeWidth="2.4" />
                <rect x="10" y="24" width="10" height="34" rx="2" fill="#9E6F44" stroke={INK} strokeWidth="2.2" />
                <rect x="76" y="24" width="10" height="34" rx="2" fill="#9E6F44" stroke={INK} strokeWidth="2.2" />
                <rect x="26" y="-2" width="42" height="16" rx="3" fill="#FFFDD0" stroke={INK} strokeWidth="2" />
              </g>
            )}

            {/* Mushroom Lamp */}
            {placed.has('lamp') && (
              <g transform="translate(120, 74)">
                <rect x="14" y="24" width="10" height="36" rx="4" fill="#FFFDD0" stroke={INK} strokeWidth="2.2" />
                <path d="M 0 26 C 0 4, 38 4, 38 26 Z" fill="#670626" stroke={INK} strokeWidth="2.4" />
                <circle cx="12" cy="17" r="3.5" fill="#FEFFAF" />
                <circle cx="25" cy="14" r="2.8" fill="#FEFFAF" />
              </g>
            )}

            {/* Sunny Pothos Plant */}
            {placed.has('plant') && (
              <g transform="translate(342, 106)">
                <path d="M 8 34 L 38 34 L 33 58 L 13 58 Z" fill="#D8633A" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
                <ellipse cx="14" cy="22" rx="9" ry="14" transform="rotate(-24 14 22)" fill="#CAD183" stroke={INK} strokeWidth="2.2" />
                <ellipse cx="32" cy="22" rx="9" ry="14" transform="rotate(24 32 22)" fill="#93B85A" stroke={INK} strokeWidth="2.2" />
                <ellipse cx="23" cy="14" rx="8" ry="14" fill="#CAD183" stroke={INK} strokeWidth="2.2" />
              </g>
            )}
          </svg>

          {/* Animated pet standing right inside its room */}
          <div className="pointer-events-none absolute left-1/2 bottom-3 -translate-x-1/2">
            <PetSvg
              species={pet.species}
              accessory={pet.activeAccessory}
              evolution={stage}
              mood={activeTrick ? 'happy' : 'cozy'}
              pose={activeTrick ?? 'idle'}
              animate={animationsEnabled}
              size={104}
            />
          </div>
        </div>

        {/* Room Item Toggles */}
        <div className="space-y-1.5">
          <p className="font-mono-label text-[0.75rem] text-[#3F292B]/80">
            decorate {pet.name}&apos;s room (saved automatically)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PET_ROOM_ITEMS.map((item) => {
              const unlocked = unlockedRoomItems.includes(item.id);
              const isPlaced = placed.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => void onToggleRoomItem(pet.id, item.id)}
                  className={`min-h-[44px] px-2.5 py-2 rounded-[14px] border-2 border-[#3F292B] text-left flex items-center gap-2 text-[0.8125rem] font-bold transition-all ${
                    unlocked
                      ? isPlaced
                        ? 'shadow-[2px_2px_0_#3F292B] cursor-pointer'
                        : 'bg-white/80 hover:bg-white cursor-pointer'
                      : 'bg-white/45 opacity-60 cursor-not-allowed'
                  }`}
                  style={unlocked && isPlaced ? { backgroundColor: item.bgHex } : undefined}
                >
                  <Emoji emoji={unlocked ? item.emoji : '🔒'} size={18} />
                  <span className="min-w-0 flex-1 truncate">
                    {item.label}
                    <span className="block font-mono-label text-[0.65rem] text-[#3F292B]/75 truncate">
                      {unlocked ? (isPlaced ? 'placed ✓' : 'tap to place') : item.unlockHint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tricks Stage */}
      <div className="neo-card-sm bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-mono-label text-[0.875rem] text-[#3F292B] inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#670626]" />
            <span>do a trick</span>
          </h3>
          <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
            unlocks with level
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PET_TRICKS.map((tr) => {
            const unlocked = unlockedTricks.includes(tr.id);
            const active = activeTrick === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                disabled={!unlocked}
                onClick={() => playTrick(tr.id)}
                className={`min-h-[46px] px-3 py-2 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center gap-1.5 text-[0.8125rem] font-bold transition-all ${
                  unlocked
                    ? active
                      ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#670626] -translate-y-0.5 cursor-pointer'
                      : 'bg-[#FFFDD0]/70 hover:bg-[#FEFFAF] shadow-[2px_2px_0_#3F292B] cursor-pointer'
                    : 'bg-white/50 opacity-55 cursor-not-allowed'
                }`}
              >
                <Emoji emoji={unlocked ? tr.emoji : '🔒'} size={17} />
                <span>{tr.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const PetDailyJournalPanel: React.FC<{
  pet: PetCompanion;
  journalEntry: PetDailyJournalEntry | null;
}> = ({ pet, journalEntry }) => {
  if (!journalEntry) return null;
  const meta = getPetSpeciesMeta(pet.species);

  return (
    <div
      className="neo-card-sm p-5 space-y-3"
      style={{ backgroundColor: meta.cardBgHex }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
            {journalEntry.dateLabel} · {pet.name}&apos;s diary
          </p>
          <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B]">
            {journalEntry.headline}
          </h3>
        </div>
        <div className="w-12 h-12 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
          <PetSvg species={pet.species} accessory={pet.activeAccessory} mood="cozy" size={44} />
        </div>
      </div>

      <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDF5] p-4 space-y-2.5 shadow-[3px_3px_0_#3F292B]">
        <p className="text-[0.9375rem] font-semibold text-[#3F292B] leading-relaxed">
          {journalEntry.opener}
        </p>
        <ul className="space-y-1.5 text-[0.875rem] font-medium text-[#3F292B]/90">
          {journalEntry.notes.map((note, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span aria-hidden="true">•</span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
        <p className="font-hand text-[1.125rem] font-bold text-[#670626] pt-1">
          {journalEntry.signOff}
        </p>
      </div>
    </div>
  );
};
