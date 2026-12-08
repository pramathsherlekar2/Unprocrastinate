import React, { useState } from 'react';
import { Emoji } from '../../components/Emoji';
import {
  SUPPORT_OPTIONS,
  WELLBEING_DISCLAIMER,
  type WellbeingSupportKey,
  type WellbeingSupportProfile,
} from '../../types';

interface SupportOnboardingModalProps {
  open: boolean;
  initialProfile: WellbeingSupportProfile;
  onSave: (next: Pick<WellbeingSupportProfile, WellbeingSupportKey>) => Promise<void>;
  onSkip: () => Promise<void>;
}

export const SupportOnboardingModal: React.FC<SupportOnboardingModalProps> = ({
  open,
  initialProfile,
  onSave,
  onSkip,
}) => {
  const [selected, setSelected] = useState<Pick<WellbeingSupportProfile, WellbeingSupportKey>>({
    sleep: initialProfile.sleep,
    learning: initialProfile.learning,
    focus: initialProfile.focus,
    social: initialProfile.social,
    toughTime: initialProfile.toughTime,
    lowMood: initialProfile.lowMood,
  });
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const toggle = (key: WellbeingSupportKey) => {
    setSelected((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(selected);
      await onSkip();
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    try {
      await onSkip();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-onboarding-title"
    >
      <div className="neo-card bg-[#FFFDD0] text-[#3F292B] w-full sm:max-w-[560px] max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-7 space-y-5">
        <div className="space-y-2">
          <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
            <Emoji name="seedling" size={16} />
            <span>optional &amp; private</span>
          </span>
          <h2
            id="support-onboarding-title"
            className="font-display text-[1.5rem] sm:text-[1.75rem] font-extrabold text-[#3F292B] leading-tight"
          >
            what would make studying easier for you?
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/80 font-medium leading-relaxed">
            pick whatever fits right now — or skip this completely. only you can see these choices,
            and you can change or delete them anytime in Profile.
          </p>
        </div>

        <div className="space-y-2.5">
          {SUPPORT_OPTIONS.map((opt) => {
            const active = selected[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(opt.key)}
                className={`w-full text-left rounded-[16px] border-2 border-[#3F292B] p-3.5 min-h-[56px] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]' : 'bg-white hover:bg-[#FFFDD0]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Emoji emoji={opt.emoji} size={24} className="mt-0.5" />
                  <div>
                    <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">{opt.label}</p>
                    <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">{opt.helper}</p>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`w-7 h-7 rounded-[8px] border-2 border-[#3F292B] flex items-center justify-center font-extrabold text-[0.875rem] shrink-0 ${
                    active ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-transparent'
                  }`}
                >
                  ✓
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] font-extrabold text-[1rem] py-3 px-5 cursor-pointer disabled:opacity-60"
          >
            {saving ? 'saving...' : 'save my support preferences'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSkip()}
            className="min-h-[48px] px-5 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] text-[#3F292B] font-bold text-[0.9375rem] cursor-pointer"
          >
            skip for now
          </button>
        </div>

        <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium leading-relaxed">
          {WELLBEING_DISCLAIMER}
        </p>
      </div>
    </div>
  );
};
