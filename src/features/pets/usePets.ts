import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import type {
  PetAccessoryId,
  PetCompanion,
  PetEvolutionStage,
  PetRoomItemId,
  PetSpeciesId,
  PetTrickId,
} from '../../types';
import { useAuth } from '../auth/AuthContext';
import {
  computePetUnlocks,
  getEvolutionStage,
  getPetSpeciesMeta,
  isHeroSpecies,
  PET_CATALOG,
  type PetUnlocksInput,
} from './petCatalog';

const VALID_TRICKS = new Set<PetTrickId>(['wave', 'spin', 'moonwalk', 'backflip']);
const VALID_ROOM_ITEMS = new Set<PetRoomItemId>(['desk', 'plant', 'posters', 'beanbag', 'lamp', 'rug']);

export function usePets(unlockInputs?: Omit<PetUnlocksInput, 'userLevel'>) {
  const { user, profile, authReady, isEmailVerified } = useAuth();
  const [pets, setPets] = useState<PetCompanion[]>([]);
  const [loading, setLoading] = useState(true);

  const uid = user?.uid ?? null;
  const isAdult = profile?.ageBand === '18+';

  useEffect(() => {
    if (!authReady || !uid || !isEmailVerified || !isAdult) {
      setPets([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = `users/${uid}/pets`;
    const q = query(collection(db, path), orderBy('unlockedAt', 'asc'), limit(30));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: PetCompanion[] = snap.docs.map((d) => {
          const data = d.data();
          const species = (data.species as PetSpeciesId) || 'study_cat';
          const level = typeof data.level === 'number' ? data.level : 1;
          const rawStage = data.evolutionStage as PetEvolutionStage | undefined;
          const evolutionStage: PetEvolutionStage =
            rawStage === 'baby' || rawStage === 'teen' || rawStage === 'grown_up'
              ? rawStage
              : getEvolutionStage(level);

          const unlockedTricks = Array.isArray(data.unlockedTricks)
            ? (data.unlockedTricks.filter((t) => VALID_TRICKS.has(t as PetTrickId)) as PetTrickId[])
            : undefined;
          const roomItems = Array.isArray(data.roomItems)
            ? (data.roomItems.filter((r) => VALID_ROOM_ITEMS.has(r as PetRoomItemId)) as PetRoomItemId[])
            : undefined;
          const placedRoomItems = Array.isArray(data.placedRoomItems)
            ? (data.placedRoomItems.filter((r) => VALID_ROOM_ITEMS.has(r as PetRoomItemId)) as PetRoomItemId[])
            : undefined;

          return {
            id: d.id,
            species,
            name:
              typeof data.name === 'string' && data.name.trim()
                ? data.name
                : getPetSpeciesMeta(species).defaultName,
            level,
            evolutionStage,
            accessories: Array.isArray(data.accessories) ? (data.accessories as PetAccessoryId[]) : [],
            activeAccessory: (data.activeAccessory as PetAccessoryId) || 'none',
            unlockedTricks,
            roomItems,
            placedRoomItems,
            unlockedAt: data.unlockedAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setPets(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        reportListenerError(error, OperationType.LIST, path);
      }
    );

    return unsubscribe;
  }, [authReady, uid, isEmailVerified, isAdult]);

  const activePet = useMemo(() => {
    if (pets.length === 0) return null;
    if (profile?.activePetId) {
      const found = pets.find((p) => p.id === profile.activePetId);
      if (found) return found;
    }
    return pets[0];
  }, [pets, profile?.activePetId]);

  const userLevel = profile?.level ?? 0;
  const maxUnlockablePets = Math.min(PET_CATALOG.length, Math.max(0, userLevel));
  // Everyone gets one free study hero on top of their level unlocks, so the
  // first hero they own doesn't use up a level unlock.
  const ownsHero = pets.some((p) => isHeroSpecies(p.species));
  const pendingPetUnlocks = Math.max(0, maxUnlockablePets - (pets.length - (ownsHero ? 1 : 0)));
  const canRecruitStarterHero = !loading && Boolean(uid) && isAdult && !ownsHero;

  const unlocks = useMemo(
    () =>
      computePetUnlocks({
        userLevel,
        streak: unlockInputs?.streak ?? profile?.currentStreak ?? 0,
        totalFocusSeconds: unlockInputs?.totalFocusSeconds ?? 0,
        bossesDefeated: unlockInputs?.bossesDefeated ?? 0,
        completedTasksCount: unlockInputs?.completedTasksCount ?? 0,
        totalHabitLogsCount: unlockInputs?.totalHabitLogsCount ?? 0,
        focusSessionsCount: unlockInputs?.focusSessionsCount ?? 0,
      }),
    [
      userLevel,
      profile?.currentStreak,
      unlockInputs?.streak,
      unlockInputs?.totalFocusSeconds,
      unlockInputs?.bossesDefeated,
      unlockInputs?.completedTasksCount,
      unlockInputs?.totalHabitLogsCount,
      unlockInputs?.focusSessionsCount,
    ]
  );

  const unlockedAccessories = unlocks.accessories;

  // Sync earned evolution stage, accessories, tricks & room items only when genuinely newly earned
  useEffect(() => {
    if (!uid || !activePet) return;
    const effectiveLevel = Math.max(activePet.level, userLevel, 1);
    const targetStage = getEvolutionStage(effectiveLevel);

    const sameArray = <T extends string>(a: T[] | undefined, b: T[]) => {
      const sa = new Set(a ?? []);
      if (sa.size !== b.length) return false;
      return b.every((x) => sa.has(x));
    };

    const needsSync =
      activePet.level < effectiveLevel ||
      activePet.evolutionStage !== targetStage ||
      !sameArray(activePet.accessories, unlocks.accessories) ||
      !sameArray(activePet.unlockedTricks, unlocks.tricks) ||
      !sameArray(activePet.roomItems, unlocks.roomItems);

    if (!needsSync) return;

    const timer = window.setTimeout(() => {
      const mergedAccessories = Array.from(new Set([...(activePet.accessories ?? []), ...unlocks.accessories]));
      const mergedTricks = Array.from(new Set([...(activePet.unlockedTricks ?? []), ...unlocks.tricks]));
      const mergedRoomItems = Array.from(new Set([...(activePet.roomItems ?? []), ...unlocks.roomItems]));
      const currentPlaced = activePet.placedRoomItems ?? ['rug'];

      updateDoc(doc(db, `users/${uid}/pets/${activePet.id}`), {
        level: effectiveLevel,
        evolutionStage: targetStage,
        accessories: mergedAccessories,
        unlockedTricks: mergedTricks,
        roomItems: mergedRoomItems,
        placedRoomItems: currentPlaced,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        reportListenerError(err, OperationType.UPDATE, `users/${uid}/pets/${activePet.id}`);
      });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [uid, activePet, userLevel, unlocks]);

  const adoptPet = useCallback(
    async (species: PetSpeciesId, customName?: string) => {
      if (!uid) return null;
      const meta = getPetSpeciesMeta(species);
      const name = (customName ?? meta.defaultName).trim().slice(0, 32) || meta.defaultName;
      const petRef = doc(collection(db, `users/${uid}/pets`));
      const userRef = doc(db, 'users', uid);
      const effectiveLevel = Math.max(1, userLevel);

      try {
        await runTransaction(db, async (tx) => {
          tx.set(petRef, {
            species,
            name,
            level: effectiveLevel,
            evolutionStage: getEvolutionStage(effectiveLevel),
            accessories: unlocks.accessories,
            activeAccessory: unlocks.accessories[unlocks.accessories.length - 1] ?? 'none',
            unlockedTricks: unlocks.tricks,
            roomItems: unlocks.roomItems,
            placedRoomItems: unlocks.roomItems.slice(0, 2),
            unlockedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tx.update(userRef, {
            activePetId: petRef.id,
          });
        });
        return petRef.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/pets/${petRef.id}`);
        return null;
      }
    },
    [uid, userLevel, unlocks]
  );

  const setActivePet = useCallback(
    async (petId: string) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid), { activePetId: petId });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [uid]
  );

  const renamePet = useCallback(
    async (petId: string, nextName: string) => {
      if (!uid) return;
      const trimmed = nextName.trim().slice(0, 32);
      if (!trimmed) throw new Error('Pick a name for your pet.');
      const path = `users/${uid}/pets/${petId}`;
      try {
        await updateDoc(doc(db, path), {
          name: trimmed,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const equipAccessory = useCallback(
    async (petId: string, accessory: PetAccessoryId) => {
      if (!uid) return;
      const path = `users/${uid}/pets/${petId}`;
      try {
        await updateDoc(doc(db, path), {
          accessories: unlocks.accessories,
          activeAccessory: accessory,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, unlocks.accessories]
  );

  const toggleRoomItem = useCallback(
    async (petId: string, itemId: PetRoomItemId) => {
      if (!uid) return;
      const pet = pets.find((p) => p.id === petId);
      if (!pet) return;
      const currentPlaced = new Set<PetRoomItemId>(pet.placedRoomItems ?? ['rug']);
      if (currentPlaced.has(itemId)) {
        currentPlaced.delete(itemId);
      } else {
        currentPlaced.add(itemId);
      }
      const path = `users/${uid}/pets/${petId}`;
      try {
        await updateDoc(doc(db, path), {
          roomItems: Array.from(new Set([...(pet.roomItems ?? []), ...unlocks.roomItems])),
          placedRoomItems: Array.from(currentPlaced),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, pets, unlocks.roomItems]
  );

  return {
    pets,
    activePet,
    loading,
    pendingPetUnlocks,
    canRecruitStarterHero,
    unlockedAccessories,
    unlockedTricks: unlocks.tricks,
    unlockedRoomItems: unlocks.roomItems,
    achievementBadges: unlocks.achievementBadges,
    adoptPet,
    setActivePet,
    renamePet,
    equipAccessory,
    toggleRoomItem,
  };
}
