import React, { useEffect, useState } from 'react';

const CHECK_EVERY_MS = 5 * 60_000;

function currentBundle(): string | null {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]');
  return el ? new URL(el.src, window.location.href).pathname : null;
}

/**
 * After every Publish the app's code changes. Old copies left open in other tabs/windows can
 * fight with the new one (e.g. over sign-in). This checks for a newer published version and
 * reloads background windows automatically, or offers a refresh button in the active one.
 */
export const UpdateWatcher: React.FC = () => {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const mine = currentBundle();
    if (!mine) return; // dev server: nothing to compare
    let stopped = false;

    const check = async () => {
      try {
        const res = await fetch('/', { cache: 'no-store', headers: { Accept: 'text/html' } });
        if (!res.ok) return;
        const html = await res.text();
        const match = html.match(/<script[^>]+type="module"[^>]+src="([^"]*\/assets\/[^"]+\.js)"/i);
        if (!match || stopped) return;
        const latest = new URL(match[1], window.location.href).pathname;
        if (latest !== mine) {
          if (document.visibilityState === 'hidden') {
            window.location.reload();
          } else {
            setUpdateReady(true);
          }
        }
      } catch {
        // offline — try again later
      }
    };

    const id = window.setInterval(() => void check(), CHECK_EVERY_MS);
    const onVis = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVis);
    void check();
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  if (!updateReady) return null;
  return (
    <div
      role="status"
      className="fixed z-[95] left-1/2 -translate-x-1/2 top-3 w-[min(94vw,440px)] neo-card bg-[#CDBDFF] px-4 py-3 flex items-center justify-between gap-3"
    >
      <span className="text-[0.875rem] font-bold text-[#3F292B]">✨ a new version of Unprocrastinate is ready</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
      >
        refresh
      </button>
    </div>
  );
};
