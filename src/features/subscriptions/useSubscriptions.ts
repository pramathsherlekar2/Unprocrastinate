import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, reportListenerError } from '../../lib/firebase';
import type {
  SubscriptionInput,
  SubscriptionItem,
  SubscriptionStatus,
} from '../../types';
import { useAuth } from '../auth/AuthContext';
import {
  advanceChargeDate,
  parseDateInputToTimestamp,
  validatePaymentLabel,
} from './subscriptionUtils';

function sanitizeLabel(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().slice(0, 30);
  if (!trimmed) return null;
  const err = validatePaymentLabel(trimmed);
  if (err) throw new Error(err);
  return trimmed;
}

export function useSubscriptions(enabled = true) {
  const { user, profile, authReady } = useAuth();
  const uid = user?.uid ?? null;
  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const canRead = Boolean(authReady && uid && profile?.ageBand === '18+');

  useEffect(() => {
    if (!canRead || !uid) {
      setSubscriptions([]);
      setLoading(false);
      return;
    }
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const path = `users/${uid}/subscriptions`;
    const q = query(
      collection(db, path),
      orderBy('nextChargeAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setSubscriptions(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SubscriptionItem, 'id'>),
          }))
        );
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        reportListenerError(err, OperationType.LIST, path);
      }
    );
    return unsub;
  }, [canRead, uid, enabled]);

  const addSubscription = async (input: SubscriptionInput) => {
    if (!user) return;
    const name = input.name.trim().slice(0, 100);
    if (!name) throw new Error('Enter a subscription name.');
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
      throw new Error('Amount must be between 0 and 10,000,000.');
    }
    const paymentLabel = sanitizeLabel(input.paymentLabel);
    const customIntervalDays =
      input.billingCycle === 'custom'
        ? Math.max(1, Math.min(365, Math.round(input.customIntervalDays || 30)))
        : null;
    const notes = input.notes?.trim() ? input.notes.trim().slice(0, 400) : null;

    const path = `users/${user.uid}/subscriptions`;
    try {
      await addDoc(collection(db, path), {
        name,
        emoji: (input.emoji || '💳').slice(0, 16),
        amount,
        currency: input.currency || 'INR',
        billingCycle: input.billingCycle,
        customIntervalDays,
        nextChargeAt: parseDateInputToTimestamp(input.nextChargeDateKey),
        autopay: Boolean(input.autopay),
        paymentLabel,
        reminderDays: input.reminderDays,
        category: input.category,
        color: input.color,
        notes,
        status: input.status || 'active',
        freeTrialEndsAt: input.freeTrialEndsDateKey
          ? parseDateInputToTimestamp(input.freeTrialEndsDateKey)
          : null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateSubscription = async (id: string, input: SubscriptionInput) => {
    if (!user) return;
    const name = input.name.trim().slice(0, 100);
    if (!name) throw new Error('Enter a subscription name.');
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
      throw new Error('Amount must be between 0 and 10,000,000.');
    }
    const paymentLabel = sanitizeLabel(input.paymentLabel);
    const customIntervalDays =
      input.billingCycle === 'custom'
        ? Math.max(1, Math.min(365, Math.round(input.customIntervalDays || 30)))
        : null;
    const notes = input.notes?.trim() ? input.notes.trim().slice(0, 400) : null;

    const path = `users/${user.uid}/subscriptions/${id}`;
    try {
      await updateDoc(doc(db, path), {
        name,
        emoji: (input.emoji || '💳').slice(0, 16),
        amount,
        currency: input.currency || 'INR',
        billingCycle: input.billingCycle,
        customIntervalDays,
        nextChargeAt: parseDateInputToTimestamp(input.nextChargeDateKey),
        autopay: Boolean(input.autopay),
        paymentLabel,
        reminderDays: input.reminderDays,
        category: input.category,
        color: input.color,
        notes,
        status: input.status,
        freeTrialEndsAt: input.freeTrialEndsDateKey
          ? parseDateInputToTimestamp(input.freeTrialEndsDateKey)
          : null,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const markPaid = async (sub: SubscriptionItem) => {
    if (!user) return;
    const nextDate = advanceChargeDate(
      sub.nextChargeAt.toDate(),
      sub.billingCycle,
      sub.customIntervalDays
    );
    const path = `users/${user.uid}/subscriptions/${sub.id}`;
    try {
      await updateDoc(doc(db, path), {
        nextChargeAt: Timestamp.fromDate(nextDate),
        freeTrialEndsAt: null,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const setSubscriptionStatus = async (id: string, status: SubscriptionStatus) => {
    if (!user) return;
    const path = `users/${user.uid}/subscriptions/${id}`;
    try {
      await updateDoc(doc(db, path), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteSubscription = async (id: string) => {
    if (!user) return;
    const path = `users/${user.uid}/subscriptions/${id}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return {
    subscriptions,
    loading,
    addSubscription,
    updateSubscription,
    markPaid,
    setSubscriptionStatus,
    deleteSubscription,
  };
}
