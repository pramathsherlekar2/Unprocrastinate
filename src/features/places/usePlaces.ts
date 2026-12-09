import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import { newDocId } from '../../lib/dateKeys';
import type { Place } from '../../types';
import { useAuth } from '../auth/AuthContext';

const LOCATION_KEY = 'unp_places_location_on';
const CHECK_EVERY_MS = 5 * 60 * 1000;

/** ~100 m precision: 3 decimal places. */
const round3 = (n: number) => Math.round(n * 1000) / 1000;

function distanceM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6_371_000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function getPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('location isn’t available on this device'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: round3(pos.coords.latitude), lng: round3(pos.coords.longitude) }),
      (err) => reject(new Error(err.code === 1 ? 'location permission was denied' : 'couldn’t get your location')),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 }
    );
  });
}

export function usePlaces() {
  const { user, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [places, setPlaces] = useState<Place[]>([]);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [detectedPlaceId, setDetectedPlaceId] = useState<string | null>(null);
  const [locationOn, setLocationOn] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(LOCATION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid) {
      setPlaces([]);
      return;
    }
    return onSnapshot(
      query(collection(db, 'users', uid, 'places'), orderBy('createdAt', 'asc'), limit(20)),
      (snap) =>
        setPlaces(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? ''),
              emoji: String(data.emoji ?? '📍'),
              lat: typeof data.lat === 'number' ? data.lat : null,
              lng: typeof data.lng === 'number' ? data.lng : null,
              radiusM: typeof data.radiusM === 'number' ? data.radiusM : 150,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        ),
      (err) => reportListenerError(err, OperationType.LIST, `users/${uid}/places`)
    );
  }, [authReady, uid]);

  const addPlace = useCallback(
    async (name: string, emoji: string, withLocation: boolean): Promise<string | null> => {
      if (!uid) return 'please sign in first';
      const clean = name.trim().slice(0, 40);
      if (!clean) return 'give the place a name';
      let coords: { lat: number; lng: number } | null = null;
      if (withLocation) {
        try {
          coords = await getPosition();
        } catch (e) {
          return e instanceof Error ? e.message : 'couldn’t get your location';
        }
      }
      const id = newDocId();
      try {
        await setDoc(doc(db, 'users', uid, 'places', id), {
          name: clean,
          emoji: (emoji || '📍').slice(0, 16),
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          radiusM: 150,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return null;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/places/${id}`);
        return 'couldn’t save the place';
      }
    },
    [uid]
  );

  const deletePlace = useCallback(
    async (id: string) => {
      if (!uid) return;
      if (activePlaceId === id) setActivePlaceId(null);
      try {
        await deleteDoc(doc(db, 'users', uid, 'places', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/places/${id}`);
      }
    },
    [uid, activePlaceId]
  );

  const setLocationEnabled = useCallback((on: boolean) => {
    setLocationOn(on);
    setLocationError(null);
    if (!on) setDetectedPlaceId(null);
    try {
      window.localStorage.setItem(LOCATION_KEY, on ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  // Foreground-only location check: on open, every 5 minutes while visible. No background tracking.
  const locatedPlaces = useMemo(() => places.filter((p) => p.lat !== null && p.lng !== null), [places]);
  useEffect(() => {
    if (!locationOn || locatedPlaces.length === 0) return;
    let cancelled = false;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const pos = await getPosition();
        if (cancelled) return;
        setLocationError(null);
        const match = locatedPlaces
          .map((p) => ({ p, d: distanceM(pos.lat, pos.lng, p.lat!, p.lng!) }))
          .filter((x) => x.d <= x.p.radiusM + 120)
          .sort((a, b) => a.d - b.d)[0];
        const nextId = match?.p.id ?? null;
        setDetectedPlaceId((prev) => {
          if (nextId && nextId !== prev) setActivePlaceId(nextId);
          return nextId;
        });
      } catch (e) {
        if (!cancelled) setLocationError(e instanceof Error ? e.message : 'location unavailable');
      }
    };
    void check();
    const id = window.setInterval(() => void check(), CHECK_EVERY_MS);
    const onVis = () => void check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [locationOn, locatedPlaces]);

  return {
    places,
    activePlaceId,
    setActivePlaceId,
    detectedPlaceId,
    locationOn,
    setLocationEnabled,
    locationError,
    addPlace,
    deletePlace,
  };
}

export type PlacesApi = ReturnType<typeof usePlaces>;
