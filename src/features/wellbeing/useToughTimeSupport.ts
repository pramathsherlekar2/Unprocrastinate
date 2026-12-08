import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { notifyBlocked } from './blockedNotice';
import type {
  ToughTimeSupportConfig,
  TrustedContact,
  TrustedContactChannel,
  WellbeingJournalEntry,
} from '../../types';
import { useAuth } from '../auth/AuthContext';

export const MAX_TRUSTED_CONTACTS = 3;

const DEFAULT_CONFIG: ToughTimeSupportConfig = { manualEnabled: false, calmInterface: false };

const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);

/** Returns a cleaned value or null when it isn't a usable phone number / email. */
export function normaliseContactValue(channel: TrustedContactChannel, raw: string): string | null {
  const value = raw.trim();
  if (channel === 'email') {
    return /^[^\s@]{1,64}@[^\s@]{1,120}\.[^\s@]{2,24}$/.test(value) ? value.slice(0, 160) : null;
  }
  const digits = value.replace(/[^\d+]/g, '');
  const plain = digits.replace(/\+/g, '');
  if (plain.length < 7 || plain.length > 15) return null;
  return (digits.startsWith('+') ? '+' : '') + plain;
}

/** Builds a link that opens the person's own app with a draft. Nothing is ever sent for them. */
export function buildContactLink(contact: TrustedContact, message: string): string {
  const text = encodeURIComponent(message);
  if (contact.channel === 'email') {
    return `mailto:${encodeURIComponent(contact.value)}?subject=${encodeURIComponent('checking in')}&body=${text}`;
  }
  if (contact.channel === 'whatsapp') {
    return `https://wa.me/${contact.value.replace(/\D/g, '')}?text=${text}`;
  }
  return `sms:${contact.value}?&body=${text}`;
}

export function useToughTimeSupport(supportToughTimeEnabled: boolean) {
  const { user, isEmailVerified, profile } = useAuth();
  const canAccess = Boolean(user && isEmailVerified && profile?.ageBand === '18+');
  const uid = user?.uid ?? null;

  const [config, setConfig] = useState<ToughTimeSupportConfig>(DEFAULT_CONFIG);
  const [journal, setJournal] = useState<WellbeingJournalEntry[]>([]);
  const [contacts, setContacts] = useState<TrustedContact[]>([]);

  const toughTimeEnabled = canAccess && (supportToughTimeEnabled || config.manualEnabled);

  useEffect(() => {
    if (!uid || !canAccess) {
      setConfig(DEFAULT_CONFIG);
      setJournal([]);
      setContacts([]);
      return;
    }
    const cfgPath = `users/${uid}/wellbeing/toughTimeConfig`;
    const unsubCfg = onSnapshot(
      doc(db, 'users', uid, 'wellbeing', 'toughTimeConfig'),
      (snap) => {
        const d = snap.data();
        setConfig({
          manualEnabled: Boolean(d?.manualEnabled),
          calmInterface: Boolean(d?.calmInterface),
        });
      },
      (err) => handleFirestoreError(err, OperationType.GET, cfgPath)
    );

    const journalPath = `users/${uid}/wellbeing/toughTime/journal`;
    const unsubJournal = onSnapshot(
      query(
        collection(db, 'users', uid, 'wellbeing', 'toughTime', 'journal'),
        orderBy('createdAt', 'desc'),
        limit(60)
      ),
      (snap) => {
        setJournal(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              prompt: typeof data.prompt === 'string' ? data.prompt : null,
              body: String(data.body ?? ''),
              moodEmoji: typeof data.moodEmoji === 'string' ? data.moodEmoji : null,
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, journalPath)
    );

    const contactsPath = `users/${uid}/wellbeing/toughTime/contacts`;
    const unsubContacts = onSnapshot(
      query(
        collection(db, 'users', uid, 'wellbeing', 'toughTime', 'contacts'),
        orderBy('createdAt', 'asc'),
        limit(MAX_TRUSTED_CONTACTS)
      ),
      (snap) => {
        setContacts(
          snap.docs.map((d) => {
            const data = d.data();
            const channel: TrustedContactChannel =
              data.channel === 'whatsapp' || data.channel === 'email' ? data.channel : 'sms';
            return {
              id: d.id,
              name: String(data.name ?? ''),
              channel,
              value: String(data.value ?? ''),
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, contactsPath)
    );

    return () => {
      unsubCfg();
      unsubJournal();
      unsubContacts();
    };
  }, [uid, canAccess]);

  const saveConfig = useCallback(
    async (patch: Partial<Omit<ToughTimeSupportConfig, 'updatedAt'>>) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        returnNone;
      }
      const next = { ...config, ...patch };
      const path = `users/${uid}/wellbeing/toughTimeConfig`;
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'toughTimeConfig'), {
          manualEnabled: Boolean(next.manualEnabled),
          calmInterface: Boolean(next.calmInterface),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, canAccess, config]
  );

  const saveJournalEntry = useCallback(
    async (input: { id?: string; prompt: string | null; body: string; moodEmoji: string | null }) => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return null;
      }
      const body = input.body.trim().slice(0, 8000);
      if (!body) return null;
      const id = input.id || newId();
      const ref = doc(db, 'users', uid, 'wellbeing', 'toughTime', 'journal', id);
      const path = `users/${uid}/wellbeing/toughTime/journal/${id}`;
      try {
        let createdAt: unknown = serverTimestamp();
        if (input.id) {
          const existing = await getDoc(ref);
          if (existing.exists()) createdAt = existing.data().createdAt;
        }
        await setDoc(ref, {
          prompt: input.prompt ? input.prompt.slice(0, 240) : null,
          body,
          moodEmoji: input.moodEmoji ? input.moodEmoji.slice(0, 16) : null,
          createdAt,
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
        return null;
      }
    },
    [uid, canAccess]
  );

  const deleteJournalEntry = useCallback(
    async (id: string) => {
      if (!uid) return;
      const path = `users/${uid}/wellbeing/toughTime/journal/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'wellbeing', 'toughTime', 'journal', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const addContact = useCallback(
    async (name: string, channel: TrustedContactChannel, rawValue: string): Promise<string | null> => {
      if (!uid || !canAccess) {
        notifyBlocked(isEmailVerified, profile?.ageBand);
        return 'please sign in first';
      }
      if (contacts.length >= MAX_TRUSTED_CONTACTS) return `you can keep up to ${MAX_TRUSTED_CONTACTS} people here`;
      const cleanName = name.trim().slice(0, 80);
      if (!cleanName) return 'add a name';
      const value = normaliseContactValue(channel, rawValue);
      if (!value) return channel === 'email' ? 'that email doesn’t look right' : 'that number doesn’t look right — include the country code';
      const id = newId();
      const path = `users/${uid}/wellbeing/toughTime/contacts/${id}`;
      try {
        await setDoc(doc(db, 'users', uid, 'wellbeing', 'toughTime', 'contacts', id), {
          name: cleanName,
          channel,
          value,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return null;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
        return 'could not save right now';
      }
    },
    [uid, canAccess, contacts.length]
  );

  const deleteContact = useCallback(
    async (id: string) => {
      if (!uid) return;
      const path = `users/${uid}/wellbeing/toughTime/contacts/${id}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'wellbeing', 'toughTime', 'contacts', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const reflectOnEntry = useCallback(
    async (entry: { body: string; prompt: string | null; moodEmoji: string | null }) => {
      if (!user) throw new Error('Please sign in first.');
      const token = await user.getIdToken();
      const resp = await fetch('/api/wellbeing/journal-reflect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          entryBody: entry.body.trim().slice(0, 4000),
          prompt: entry.prompt ? entry.prompt.slice(0, 240) : null,
          moodEmoji: entry.moodEmoji ? entry.moodEmoji.slice(0, 16) : null,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        reflection?: string;
        suggestHelpNow?: boolean;
        error?: string;
      };
      if (!resp.ok || !data.reflection) {
        throw new Error(sanitizeAiErrorMessage(data.error, 'Sidekick could not reflect on this right now.'));
      }
      return { reflection: data.reflection, suggestHelpNow: Boolean(data.suggestHelpNow) };
    },
    [user]
  );

  return {
    toughTimeEnabled,
    config,
    saveConfig,
    journal,
    saveJournalEntry,
    deleteJournalEntry,
    contacts,
    addContact,
    deleteContact,
    reflectOnEntry,
  };
}
