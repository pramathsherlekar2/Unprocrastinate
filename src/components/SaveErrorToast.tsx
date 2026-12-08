import React, { useEffect, useState } from 'react';
import { FIRESTORE_WRITE_ERROR_EVENT } from '../lib/firebase';

interface Detail {
  path: string | null;
  message: string;
}

/** Shows a visible message when a save is rejected, so buttons never fail silently. */
export const SaveErrorToast: React.FC = () => {
  const [detail, setDetail] = useState<Detail | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const onError = (e: Event) => {
      const d = (e as CustomEvent<Detail>).detail;
      if (!d) return;
      setDetail(d);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setDetail(null), 9000);
    };
    window.addEventListener(FIRESTORE_WRITE_ERROR_EVENT, onError);
    return () => {
      window.removeEventListener(FIRESTORE_WRITE_ERROR_EVENT, onError);
      window.clearTimeout(timer);
    };
  }, []);

  if (!detail) return null;
  const blocked = detail.message.startsWith('blocked: ') ? detail.message.slice(9) : null;
  const denied = /permission|insufficient/i.test(detail.message);
  const offline = /offline|unavailable|network/i.test(detail.message);

  return (
    <div
      role="alert"
      className="fixed z-[90] left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 w-[min(94vw,480px)] neo-card bg-[#FFBDC5] p-4 space-y-1.5"
    >
      <p className="font-bold text-[0.9375rem] text-[#3F292B]">couldn’t save that 😕</p>
      <p className="text-[0.8125rem] font-medium text-[#3F292B]">
        {blocked
          ? blocked
          : denied
          ? 'the database blocked it. this usually means the latest Firestore rules haven’t been published yet (Firebase console → Firestore → Rules → Publish), or your email isn’t verified.'
          : offline
            ? 'you seem to be offline. it will work once you’re back online.'
            : `something went wrong: ${detail.message.slice(0, 160)}`}
      </p>
      {detail.path && <p className="font-mono-label text-[0.6875rem] text-[#3F292B]/60 break-all">{detail.path}</p>}
      <button
        type="button"
        onClick={() => setDetail(null)}
        className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
      >
        ok
      </button>
    </div>
  );
};
