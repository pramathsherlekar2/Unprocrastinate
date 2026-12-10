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

export function notificationsAllowed(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted';
}

export function showAppNotification(
  title: string,
  options: NotificationOptions & { requireInteraction?: boolean } = {}
): void {
  if (!notificationsAllowed()) return;
  const opts: NotificationOptions = {
    icon: '/icon-192.png',
    badge: '/favicon-32.png',
    ...options,
    data: { url: '/', ...(options.data as object | undefined) },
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
