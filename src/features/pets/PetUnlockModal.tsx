import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { PetSpeciesId } from '../../types';
import { PET_RARITY_META, pickThreePetChoices } from './petCatalog';
import { PetSvg } from './PetSvg';

interface PetUnlockModalProps {
  isOpen: boolean;
  userLevel: number;
  ownedSpecies: PetSpeciesId[];
  onClose: () => void;
  onAdopt: (species: PetSpeciesId, name: string) => Promise<void>;
}

export const PetUnlockModal: React.FC<PetUnlockModalProps> = ({
  isOpen,
  userLevel,
  ownedSpecies,
  onClose,
  onAdopt,
}) => {
  const [seed, setSeed] = useState(() => Date.now());
  const choices = useMemo(
    () => pickThreePetChoices(userLevel, ownedSpecies, seed),
    [userLevel, ownedSpecies, seed]
  );
  const [selectedSpecies, setSelectedSpecies] = useState<PetSpeciesId>(
    choices[0]?.species ?? 'study_cat'
  );
  const [petName, setPetName] = useState(choices[0]?.defaultName ?? 'Mochi');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const nextSeed = Date.now() + userLevel * 97 + ownedSpecies.length * 31;
    setSeed(nextSeed);
    const nextChoices = pickThreePetChoices(userLevel, ownedSpecies, nextSeed);
    if (nextChoices[0]) {
      setSelectedSpecies(nextChoices[0].species);
      setPetName(nextChoices[0].defaultName);
    }
  }, [isOpen, userLevel, ownedSpecies]);

  if (!isOpen) return null;

  const handleChoose = async () => {
    setSaving(true);
    try {
      await onAdopt(selectedSpecies, petName);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-[#3F292B]/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="unlock a study pet"
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[28px] sm:rounded-[28px] shadow-[6px_6px_0_#3F292B] p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-label text-[0.8125rem] text-[#670626]">
              level {userLevel} pet unlock!
            </p>
            <h2 className="font-display text-[1.375rem] sm:text-[1.625rem] font-bold text-[#3F292B] inline-flex items-center gap-2 mt-0.5">
              <Emoji emoji="🎁" size={26} />
              <span>pick 1 of 3 study companions</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close pet unlock modal"
            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {choices.map((c) => {
            const active = selectedSpecies === c.species;
            const rarity = PET_RARITY_META[c.rarity];
            return (
              <button
                key={c.species}
                type="button"
                onClick={() => {
                  setSelectedSpecies(c.species);
                  setPetName(c.defaultName);
                }}
                className={`rounded-[22px] border-2 border-[#3F292B] p-4 flex flex-col items-center text-center gap-2.5 cursor-pointer transition-all ${
                  active
                    ? 'shadow-[5px_5px_0_#670626] ring-2 ring-[#670626] -translate-y-0.5'
                    : 'bg-white shadow-[3px_3px_0_#3F292B] hover:-translate-y-0.5'
                }`}
                style={{ backgroundColor: active ? c.cardBgHex : '#FFFFFF' }}
              >
                <span
                  className="neo-pill px-2.5 py-0.5 text-[0.75rem]"
                  style={{ backgroundColor: rarity.bgHex, color: rarity.textHex }}
                >
                  {rarity.label}
                </span>
                <PetSvg species={c.species} mood="happy" pose={active ? 'wave' : 'idle'} size={94} />
                <div>
                  <p className="font-display text-[1.0625rem] font-bold text-[#3F292B]">
                    {c.speciesLabel}
                  </p>
                  <p className="text-[0.8125rem] font-medium text-[#3F292B]/80 mt-1 leading-snug">
                    {c.personality}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="neo-card-sm bg-white p-4 space-y-2">
          <label
            htmlFor="pet-adopt-name"
            className="block font-bold text-[0.875rem] text-[#3F292B]"
          >
            name your new companion
          </label>
          <input
            id="pet-adopt-name"
            type="text"
            value={petName}
            onChange={(e) => setPetName(e.target.value)}
            maxLength={32}
            placeholder="e.g. Mochi"
            className="neo-input w-full bg-[#FFFDD0]/60 px-3.5 min-h-[44px] text-[1rem] font-bold text-[#3F292B]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="neo-btn bg-white text-[#3F292B] px-5 font-bold cursor-pointer"
          >
            save for later
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleChoose()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'adopting…' : `adopt ${petName.trim() || 'pet'} ✨`}
          </button>
        </div>
      </div>
    </div>
  );
};
