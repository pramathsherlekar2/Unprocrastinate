import React, { useEffect, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { PetAccessoryId, PetCompanion } from '../../types';
import {
  getEvolutionMeta,
  getEvolutionStage,
  getPetSpeciesMeta,
  PET_ACCESSORIES,
  ANIMAL_PET_CATALOG,
  HERO_CATALOG,
  PET_CATALOG,
  PET_RARITY_META,
} from './petCatalog';
import { usePetContext } from './PetContext';
import { PetDailyJournalPanel, PetRoomPanel } from './PetRoomModal';
import { PetSvg } from './PetSvg';

interface PetCollectionModalProps {
  isOpen: boolean;
  initialTab?: 'companions' | 'room' | 'journal';
  pets: PetCompanion[];
  activePetId: string | null;
  userLevel: number;
  pendingUnlocks: number;
  unlockedAccessories: PetAccessoryId[];
  onClose: () => void;
  onSelectActive: (petId: string) => Promise<void>;
  onRename: (petId: string, name: string) => Promise<void>;
  onEquipAccessory: (petId: string, accessory: PetAccessoryId) => Promise<void>;
  onOpenUnlock: () => void;
  /** Free starter hero (everyone gets one). */
  canRecruitStarterHero?: boolean;
  onRecruitStarterHero?: () => void;
}

export const PetCollectionModal: React.FC<PetCollectionModalProps> = ({
  isOpen,
  initialTab = 'companions',
  pets,
  activePetId,
  userLevel,
  pendingUnlocks,
  unlockedAccessories,
  onClose,
  onSelectActive,
  onRename,
  onEquipAccessory,
  onOpenUnlock,
  canRecruitStarterHero = false,
  onRecruitStarterHero,
}) => {
  const petCtx = usePetContext();
  const activePet = pets.find((p) => p.id === activePetId) ?? pets[0] ?? null;
  const [tab, setTab] = useState<'companions' | 'room' | 'journal'>(initialTab);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    } else {
      setEditingId(null);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const ownedSpeciesSet = new Set(pets.map((p) => p.species));

  const submitRename = async (petId: string) => {
    if (!nameDraft.trim()) return;
    setBusy(true);
    try {
      await onRename(petId, nameDraft);
      setEditingId(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="your study pets, room, and journal"
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[28px] sm:rounded-[28px] shadow-[6px_6px_0_#3F292B] p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
              {pets.length}/{PET_CATALOG.length} companions adopted
            </p>
            <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji emoji="🐾" size={24} />
              <span>study companions</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close pets modal"
            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation tabs inside modal */}
        {activePet && (
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'companions', label: 'pets & outfits', emoji: '🎀' },
                { id: 'room', label: 'room & tricks', emoji: '🛋️' },
                { id: 'journal', label: 'daily journal', emoji: '📓' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`neo-pill px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  tab === item.id
                    ? 'bg-[#670626] text-[#FFFDD0]'
                    : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <Emoji emoji={item.emoji} size={15} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        )}

        {petCtx && (
          <div className="rounded-[20px] border-2 border-[#3F292B] bg-white p-3.5 flex flex-wrap items-center gap-x-4 gap-y-2.5 shadow-[3px_3px_0_#3F292B]">
            <span className="font-mono-label text-[0.6875rem] uppercase tracking-wider text-[#3F292B]/70">
              pet settings
            </span>
            <label className="inline-flex items-center gap-2 text-[0.875rem] font-bold text-[#3F292B] cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#670626]"
                checked={petCtx.settings.enabled}
                onChange={(e) => void petCtx.updateSettings({ enabled: e.target.checked })}
              />
              show my pet
            </label>
            <div className="inline-flex items-center gap-1.5" role="group" aria-label="pet size">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  disabled={!petCtx.settings.enabled}
                  onClick={() => void petCtx.updateSettings({ size: sz })}
                  className={`neo-pill px-2.5 py-1 cursor-pointer disabled:opacity-40 ${
                    petCtx.settings.size === sz ? 'bg-[#670626] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                  }`}
                >
                  {sz === 'sm' ? 'S' : sz === 'md' ? 'M' : 'L'}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-[0.875rem] font-semibold text-[#3F292B] cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#670626]"
                disabled={!petCtx.settings.enabled}
                checked={petCtx.settings.stayStill}
                onChange={(e) => void petCtx.updateSettings({ stayStill: e.target.checked })}
              />
              stay still
            </label>
            <label className="inline-flex items-center gap-2 text-[0.875rem] font-semibold text-[#3F292B] cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#670626]"
                disabled={!petCtx.settings.enabled}
                checked={petCtx.settings.hideDuringFocus}
                onChange={(e) => void petCtx.updateSettings({ hideDuringFocus: e.target.checked })}
              />
              hide during focus
            </label>
          </div>
        )}

        {canRecruitStarterHero && onRecruitStarterHero && (
          <div className="rounded-[20px] border-2 border-[#3F292B] bg-[#CDBDFF] p-4 flex flex-wrap items-center justify-between gap-3 shadow-[3px_3px_0_#3F292B]">
            <p className="font-bold text-[0.9375rem] text-[#3F292B]">
              🦸 new: study heroes! recruit your first one free — they level up just like pets.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRecruitStarterHero();
              }}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold text-[0.875rem] cursor-pointer"
            >
              recruit a hero
            </button>
          </div>
        )}

        {pendingUnlocks > 0 && (
          <div className="rounded-[20px] border-2 border-[#3F292B] bg-[#FEFFAF] p-4 flex flex-wrap items-center justify-between gap-3 shadow-[3px_3px_0_#3F292B]">
            <p className="font-bold text-[0.9375rem] text-[#3F292B]">
              🎁 you have {pendingUnlocks} companion unlock{pendingUnlocks === 1 ? '' : 's'} waiting!
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUnlock();
              }}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 font-bold text-[0.875rem] cursor-pointer"
            >
              choose pet or hero
            </button>
          </div>
        )}

        {tab === 'room' && activePet && petCtx && (
          <PetRoomPanel
            pet={activePet}
            userLevel={userLevel}
            unlockedTricks={petCtx.unlockedTricks}
            unlockedRoomItems={petCtx.unlockedRoomItems}
            achievementBadges={petCtx.achievementBadges}
            animationsEnabled={petCtx.animationsEnabled}
            onToggleRoomItem={petCtx.toggleRoomItem}
            onDoTrick={(tr) => petCtx.triggerTrick(tr)}
          />
        )}

        {tab === 'journal' && activePet && petCtx && (
          <PetDailyJournalPanel pet={activePet} journalEntry={petCtx.journalEntry} />
        )}

        {tab === 'companions' && (
          <>
            {/* Adopted Pets */}
            {pets.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-mono-label text-[0.875rem] text-[#3F292B]">
                  your adopted pets
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pets.map((p) => {
                    const meta = getPetSpeciesMeta(p.species);
                    const rarity = PET_RARITY_META[meta.rarity];
                    const isActive = activePet?.id === p.id;
                    const isEditing = editingId === p.id;
                    const stage =
                      p.evolutionStage ?? getEvolutionStage(Math.max(p.level, userLevel, 1));
                    const evoMeta = getEvolutionMeta(stage);
                    return (
                      <div
                        key={p.id}
                        className={`rounded-[20px] border-2 border-[#3F292B] p-3.5 space-y-3 transition-all ${
                          isActive
                            ? 'shadow-[4px_4px_0_#670626] ring-2 ring-[#670626]'
                            : 'bg-white shadow-[3px_3px_0_#3F292B]'
                        }`}
                        style={{ backgroundColor: isActive ? meta.cardBgHex : '#FFFFFF' }}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-16 rounded-[16px] border-2 border-[#3F292B] bg-white flex items-center justify-center shrink-0">
                            <PetSvg
                              species={p.species}
                              accessory={p.activeAccessory}
                              evolution={stage}
                              mood="cozy"
                              size={60}
                            />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            {isEditing ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={nameDraft}
                                  onChange={(e) => setNameDraft(e.target.value)}
                                  maxLength={32}
                                  aria-label="pet name"
                                  className="neo-input w-full bg-white px-2.5 py-1 text-[0.875rem] font-bold"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void submitRename(p.id)}
                                  aria-label="save pet name"
                                  className="w-9 h-9 rounded-[10px] border-2 border-[#3F292B] bg-[#004F49] text-[#FFFDD0] flex items-center justify-center cursor-pointer shrink-0"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <p className="font-display font-bold text-[1rem] text-[#3F292B] truncate">
                                  {p.name}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(p.id);
                                    setNameDraft(p.name);
                                  }}
                                  aria-label={`rename ${p.name}`}
                                  className="w-7 h-7 rounded-lg hover:bg-white/80 flex items-center justify-center cursor-pointer text-[#3F292B]/75"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="neo-pill px-2 py-0.5 text-[0.75rem]"
                                style={{ backgroundColor: rarity.bgHex, color: rarity.textHex }}
                              >
                                {meta.speciesLabel}
                              </span>
                              <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                                lvl {Math.max(p.level, userLevel)} · {evoMeta.label}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[0.8125rem] font-medium text-[#3F292B]/80 truncate">
                            {meta.personality}
                          </span>
                          {isActive ? (
                            <span className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-2.5 py-0.5 shrink-0">
                              active ✓
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void onSelectActive(p.id)}
                              className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 shrink-0 cursor-pointer"
                            >
                              equip
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Outfits & Achievement Accessories for active pet */}
            {activePet && (
              <div className="neo-card-sm bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono-label text-[0.875rem] text-[#3F292B]">
                    outfits &amp; gear for {activePet.name}
                  </h3>
                  <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                    levels &amp; milestones
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PET_ACCESSORIES.map((acc) => {
                    const unlocked =
                      acc.id === 'none' || unlockedAccessories.includes(acc.id);
                    const selected = activePet.activeAccessory === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => void onEquipAccessory(activePet.id, acc.id)}
                        className={`min-h-[46px] px-3 py-2 rounded-[14px] border-2 border-[#3F292B] text-left flex items-center gap-2 text-[0.8125rem] font-bold transition-all ${
                          unlocked
                            ? selected
                              ? 'bg-[#CDBDFF] text-[#3F292B] shadow-[3px_3px_0_#3F292B] cursor-pointer'
                              : 'bg-[#FFFDD0]/60 text-[#3F292B] hover:bg-[#FEFFAF] cursor-pointer'
                            : 'bg-white/50 text-[#3F292B]/55 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <Emoji emoji={unlocked ? acc.emoji : '🔒'} size={18} />
                        <span className="min-w-0 flex-1 truncate">
                          {acc.label}
                          {!unlocked && (
                            <span className="block font-mono-label text-[0.6875rem] truncate">
                              {acc.unlockHint}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Field guide: all pets and heroes */}
            {(
              [
                { title: `all ${ANIMAL_PET_CATALOG.length} study pets`, list: ANIMAL_PET_CATALOG },
                { title: `all ${HERO_CATALOG.length} study heroes`, list: HERO_CATALOG },
              ] as const
            ).map((section) => (
              <div key={section.title} className="space-y-2.5">
                <h3 className="font-mono-label text-[0.875rem] text-[#3F292B]">{section.title}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {section.list.map((spec) => {
                    const owned = ownedSpeciesSet.has(spec.species);
                    const rarity = PET_RARITY_META[spec.rarity];
                    return (
                      <div
                        key={spec.species}
                        title={spec.power ? `${spec.power} · helps with ${spec.helpsWith}` : spec.personality}
                        className={`rounded-[16px] border-2 border-[#3F292B] p-2.5 flex flex-col items-center text-center gap-1 ${
                          owned ? 'bg-white' : 'bg-white/60 opacity-75'
                        }`}
                      >
                        <PetSvg
                          species={spec.species}
                          mood={owned ? 'happy' : 'cozy'}
                          animate={false}
                          size={56}
                          className={owned ? '' : 'grayscale opacity-65'}
                        />
                        <p className="font-bold text-[0.8125rem] text-[#3F292B] leading-tight">{spec.speciesLabel}</p>
                        {spec.power && (
                          <p className="font-mono-label text-[0.625rem] text-[#670626] leading-tight">{spec.power}</p>
                        )}
                        <span
                          className="neo-pill px-2 py-0.5 text-[0.6875rem]"
                          style={{ backgroundColor: rarity.bgHex, color: rarity.textHex }}
                        >
                          {owned ? 'owned ✓' : rarity.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
};
