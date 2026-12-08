import React, { useState } from 'react';
import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  trackEvent,
} from '../../lib/analytics';

interface CookieConsentBannerProps {
  onAccepted?: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  onAccepted,
}) => {
  const [visible, setVisible] = useState<boolean>(() => getAnalyticsConsent() === null);

  if (!visible) return null;

  const handleOk = () => {
    setAnalyticsConsent('ok');
    setVisible(false);
    void trackEvent('page_view');
    onAccepted?.();
  };

  const handleDecline = () => {
    setAnalyticsConsent('declined');
    setVisible(false);
  };

  return (
    <aside
      aria-label="cookie and analytics consent"
      className="fixed left-3 right-3 sm:left-auto sm:right-5 bottom-[96px] md:bottom-5 z-40 sm:max-w-md"
    >
      <div className="rounded-[20px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] shadow-[4px_4px_0_#3F292B] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[0.875rem] font-bold leading-snug">
          we use privacy-friendly analytics to improve the app
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOk}
            className="min-h-[44px] px-4 rounded-[12px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] font-bold text-[0.875rem] cursor-pointer hover:opacity-95"
          >
            ok
          </button>
          <button
            type="button"
            onClick={handleDecline}
            className="min-h-[44px] px-3.5 rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.875rem] cursor-pointer hover:bg-[#FFFDD0]"
          >
            no thanks
          </button>
        </div>
      </div>
    </aside>
  );
};
