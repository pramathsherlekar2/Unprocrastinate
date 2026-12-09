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
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { PetAccessoryId, PetCompanion, PetSpeciesId } from '../../types';
import { useAuth } from '../auth/AuthContext';
import { getPetSpeciesMeta, getUnlockedAccessoriesForLevel, PET_CATALOG } from './petCatalog';

export function usePets() {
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
    const q = query(collection(db, path), orderBy('unlockedAt', 'asc'), limit(100));

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: PetCompanion[] = snap.docs.map((d) => {
          const data = d.data();
          const species = (data.species as PetSpeciesId) || 'study_cat';
          return {
            id: d.id,
            species,
            name: typeof data.name === 'string' && data.name.trim() ? data.name : getPetSpeciesMeta(species).defaultName,
            level: typeof data.level === 'number' ? data.level : 1,
            accessories: Array.isArray(data.accessories) ? (data.accessories as PetAccessoryId[]) : [],
            activeAccessory: (data.activeAccessory as PetAccessoryId) || 'none',
            unlockedAt: data.unlockedAt ?? null,
            updatedAt: data.updatedAt ?? null,
          };
        });
        setPets(list);
        setLoading(false);
      },
      (error) => {
        setLoading(false);
        handleFirestoreError(error, OperationType.LIST, path);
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
  const pendingPetUnlocks = Math.max(0, maxUnlockablePets - pets.length);

  const unlockedAccessories = useMemo(
    () => getUnlockedAccessoriesForLevel(userLevel),
    [userLevel]
  );

  const adoptPet = useCallback(
    async (species: PetSpeciesId, customName?: string) => {
      if (!uid) return null;
      const meta = getPetSpeciesMeta(species);
      const name = (customName ?? meta.defaultName).trim().slice(0, 32) || meta.defaultName;
      const petRef = doc(collection(db, `users/${uid}/pets`));
      const userRef = doc(db, 'users', uid);
      const accessories = getUnlockedAccessoriesForLevel(userLevel);

      try {
        await runTransaction(db, async (tx) => {
          tx.set(petRef, {
            species,
            name,
            level: Math.max(1, userLevel),
            accessories,
            activeAccessory: accessories[accessories.length - 1] ?? 'none',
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
    [uid, userLevel]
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
          accessories: unlockedAccessories,
          activeAccessory: accessory,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid, unlockedAccessories]
  );

  return {
    pets,
    activePet,
    loading,
    pendingPetUnlocks,
    unlockedAccessories,
    adoptPet,
    setActivePet,
    renamePet,
    equipAccessory,
  };
}
