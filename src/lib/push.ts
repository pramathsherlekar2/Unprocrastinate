import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { registerNotificationWorker } from './notify';

/**
 * "Notifications when the app is closed" (Web Push).
 * This device subscribes with the browser's push service and saves the
 * address in pushDevices/{uid}_{hash}. The server (pushServer.ts) sends the
 * reminders queued in pushQueue when they're due.
 */

export type PushState = 'unsupported' | 'not-configured' | 'off' | 'on' | 'blocked';

const flagKey = (uid: string) => `unp_push_on_${uid}`;

export function isPushOnThisDevice(uid: string | null | undefined): boolean {
  if (!uid) return false;
  try {
    return window.localStorage.getItem(flagKey(uid)) === '1';
  } catch {
    return false;
  }
}

export function pushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

let configCache: Promise<{ enabled: boolean; publicKey: string | null }> | null = null;
export function getPushConfig(): Promise<{ enabled: boolean; publicKey: string | null }> {
  if (!configCache) {
    configCache = fetch('/api/push/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { enabled: false, publicKey: null }))
      .catch(() => ({ enabled: false, publicKey: null }));
  }
  return configCache;
}

function b64urlToBytes(s: string): Uint8Array {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function bytesToB64url(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  const bytes = new Uint8Array(buf);
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function deviceIdFor(uid: string, endpoint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${uid}_${hex.slice(0, 24)}`;
}

export async function getPushState(uid: string | null | undefined): Promise<PushState> {
  if (!uid || !pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const cfg = await getPushConfig();
  if (!cfg.enabled || !cfg.publicKey) return 'not-configured';
  if (!isPushOnThisDevice(uid)) return 'off';
  try {
    const reg = await registerNotificationWorker();
    const sub = await reg?.pushManager.getSubscription();
    return sub ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

export async function enablePush(uid: string): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const cfg = await getPushConfig();
  if (!cfg.enabled || !cfg.publicKey) return 'not-configured';
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';
  const reg = await registerNotificationWorker();
  if (!reg) return 'unsupported';
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64urlToBytes(cfg.publicKey) as BufferSource,
    });
  }
  const id = await deviceIdFor(uid, sub.endpoint);
  await setDoc(doc(db, 'pushDevices', id), {
    uid,
    endpoint: sub.endpoint,
    p256dh: bytesToB64url(sub.getKey('p256dh')),
    auth: bytesToB64url(sub.getKey('auth')),
    updatedAt: serverTimestamp(),
  });
  try {
    window.localStorage.setItem(flagKey(uid), '1');
  } catch {
    // ignore
  }
  return 'on';
}

export async function disablePush(uid: string): Promise<PushState> {
  try {
    window.localStorage.removeItem(flagKey(uid));
  } catch {
    // ignore
  }
  try {
    const reg = await registerNotificationWorker();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      const id = await deviceIdFor(uid, sub.endpoint);
      await deleteDoc(doc(db, 'pushDevices', id)).catch(() => undefined);
      await sub.unsubscribe().catch(() => undefined);
    }
  } catch {
    // ignore
  }
  return 'off';
}
