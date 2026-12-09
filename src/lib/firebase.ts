import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

function createFirestoreInstance() {
  // Memory cache only. The persistent multi-tab cache in Firestore 13.x can hit an internal
  // SDK bug ("INTERNAL ASSERTION FAILED: Unexpected state (ID: b815) … isCorePipeline") when
  // listeners start/stop quickly or several windows are open, which breaks every save until
  // the page reloads. Memory cache avoids that code path entirely.
  try {
    const settings = { localCache: memoryLocalCache() };
    return databaseId
      ? initializeFirestore(app, settings, databaseId)
      : initializeFirestore(app, settings);
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();
// Keep users signed in reliably. localStorage persistence first: it syncs between tabs
// and the installed app window with 'storage' events instead of polling IndexedDB, which
// can read an empty record when a window is in the background and wrongly sign users out.
// IndexedDB stays as a fallback if localStorage is unavailable.
function createAuthInstance(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [browserLocalPersistence, indexedDBLocalPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createAuthInstance();
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function maskEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const at = email.indexOf('@');
  if (at <= 0) return '***';
  return `${email.charAt(0)}***${email.slice(at)}`;
}

export const FIRESTORE_WRITE_ERROR_EVENT = 'unp-firestore-write-error';
export const QUOTA_EXCEEDED_MESSAGE =
  "we've hit today's free database limit — it resets at 1:30 PM IST";

export function isQuotaExceededError(error: unknown): boolean {
  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? `${(error as { code?: unknown }).code ?? ''} ${error.message}`
        : typeof error === 'object' && error !== null
          ? JSON.stringify(error)
          : String(error ?? '');
  return /resource-exhausted|quota exceeded|exceeded.*quota|free daily .* quota|\b429\b/i.test(raw);
}

/** Tells the UI a save was skipped because the account can't use this feature yet. */
export function notifySaveBlocked(path: string, reason: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(FIRESTORE_WRITE_ERROR_EVENT, {
      detail: { path, operationType: OperationType.WRITE, message: `blocked: ${reason}` },
    })
  );
}

function buildErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: maskEmail(auth.currentUser?.email),
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: maskEmail(provider.email),
        })) ?? [],
    },
    operationType,
    path,
  };
}

function dispatchFirestoreUiError(
  errInfo: FirestoreErrorInfo,
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const isQuota = isQuotaExceededError(error) || isQuotaExceededError(errInfo.error);
  const isDenied = /permission|insufficient/i.test(errInfo.error);
  if (
    typeof window !== 'undefined' &&
    (isQuota || isDenied || (operationType !== OperationType.GET && operationType !== OperationType.LIST))
  ) {
    try {
      window.dispatchEvent(
        new CustomEvent(FIRESTORE_WRITE_ERROR_EVENT, {
          detail: {
            path,
            operationType,
            message: isQuota ? QUOTA_EXCEEDED_MESSAGE : errInfo.error,
          },
        })
      );
    } catch {
      // ignore
    }
  }
}

export function reportListenerError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): void {
  const errInfo = buildErrorInfo(error, operationType, path);
  console.warn('Firestore Listener Error:', JSON.stringify(errInfo));
  dispatchFirestoreUiError(errInfo, error, operationType, path);
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildErrorInfo(error, operationType, path);
  console.error('Firestore Error:', JSON.stringify(errInfo));
  if (typeof window !== 'undefined' && /INTERNAL ASSERTION FAILED/i.test(errInfo.error)) {
    window.dispatchEvent(new ErrorEvent('error', { message: errInfo.error }));
  }
  dispatchFirestoreUiError(errInfo, error, operationType, path);
  throw new Error(
    isQuotaExceededError(error) ? QUOTA_EXCEEDED_MESSAGE : JSON.stringify(errInfo)
  );
}

/**
 * If the Firestore SDK ever reaches a broken internal state, nothing can be saved until a
 * reload. Reload once automatically (at most every 5 minutes) instead of showing raw errors.
 */
if (typeof window !== 'undefined') {
  const RELOAD_KEY = 'unp_firestore_recover_at';
  const maybeRecover = (message: string) => {
    if (!/INTERNAL ASSERTION FAILED/i.test(message)) return;
    try {
      const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
      if (Date.now() - last < 5 * 60_000) return;
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch {
      return;
    }
    console.warn('[firestore] internal SDK error — reloading once to recover');
    window.setTimeout(() => window.location.reload(), 300);
  };
  window.addEventListener('error', (e) => maybeRecover(String(e.message || e.error?.message || '')));
  window.addEventListener('unhandledrejection', (e) =>
    maybeRecover(String((e.reason as { message?: string } | undefined)?.message ?? e.reason ?? ''))
  );
}
