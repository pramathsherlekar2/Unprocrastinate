/**
 * Shows a system notification in a way that works on phones too.
 *
 * Android Chrome and installed apps (PWA) do not allow `new Notification()`;
 * they only show notifications through a service worker. Desktop browsers
 * accept both, so we try the service worker first and fall back.
 */

let registrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function registerNotificationWorker(): Promise<ServiceWorkerRegistration | null> {
  if (registrationPromise) return registrationPromise;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    registrationPromise = Promise.resolve(null);
    return registrationPromise;
  }
  registrationPromise = navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
  return registrationPromise;
}

function closedAppPushActive(): boolean {
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('unp_push_on_') && window.localStorage.getItem(k) === '1') return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function notificationsAllowed(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
}

export function showAppNotification(
  title: string,
  options: NotificationOptions & { requireInteraction?: boolean; scheduled?: boolean } = {}
): void {
  if (!notificationsAllowed()) return;
  const { scheduled, ...rest } = options;
  // Reminders that are also queued for closed-app push are delivered by the
  // server on this device, so don't show them twice.
  if (scheduled && closedAppPushActive()) return;
  const opts: NotificationOptions = {
    icon: '/icon-192.png',
    badge: '/favicon-32.png',
    ...rest,
    data: { url: '/', ...(rest.data as object | undefined) },
  };
  const fallback = () => {
    try {
      const n = new Notification(title, opts);
      n.onclick = () => {
        window.focus();
        n.close();
      };
    } catch {
      // Some browsers (e.g. iOS outside an installed app) block page notifications.
    }
  };
  void registerNotificationWorker().then((reg) => {
    if (reg && typeof reg.showNotification === 'function') {
      reg.showNotification(title, opts).catch(fallback);
    } else {
      fallback();
    }
  });
}
