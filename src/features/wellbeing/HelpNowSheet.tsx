import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import { WELLBEING_DISCLAIMER, type WellbeingPreferences } from '../../types';

interface HelpNowSheetProps {
  open: boolean;
  onClose: () => void;
  preferences: WellbeingPreferences;
  onSaveCampusCounselling?: (input: { name: string; contact: string; hours: string }) => Promise<void>;
}

function buildCampusHref(contact: string): string | null {
  const trimmed = contact.trim();
  if (!trimmed) return null;
  if (trimmed.includes('@') && !trimmed.includes(' ')) {
    return `mailto:${trimmed}`;
  }
  const digits = trimmed.replace(/[^\d+]/g, '');
  if (digits.length >= 3) {
    return `tel:${digits}`;
  }
  return null;
}

export const HelpNowSheet: React.FC<HelpNowSheetProps> = ({
  open,
  onClose,
  preferences,
  onSaveCampusCounselling,
}) => {
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [editingCampus, setEditingCampus] = useState(false);
  const [campusName, setCampusName] = useState(preferences.campusCounsellingName || '');
  const [campusContact, setCampusContact] = useState(preferences.campusCounsellingContact || '');
  const [campusHours, setCampusHours] = useState(preferences.campusCounsellingHours || '');
  const [savingCampus, setSavingCampus] = useState(false);

  useEffect(() => {
    setCampusName(preferences.campusCounsellingName || '');
    setCampusContact(preferences.campusCounsellingContact || '');
    setCampusHours(preferences.campusCounsellingHours || '');
  }, [
    preferences.campusCounsellingName,
    preferences.campusCounsellingContact,
    preferences.campusCounsellingHours,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const copyValue = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      window.setTimeout(() => setCopiedLabel((prev) => (prev === label ? null : prev)), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const hasCampusInfo = Boolean(
    preferences.campusCounsellingName || preferences.campusCounsellingContact
  );
  const campusHref = preferences.campusCounsellingContact
    ? buildCampusHref(preferences.campusCounsellingContact)
    : null;

  const handleSaveCampus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveCampusCounselling) return;
    setSavingCampus(true);
    try {
      await onSaveCampusCounselling({
        name: campusName,
        contact: campusContact,
        hours: campusHours,
      });
      setEditingCampus(false);
    } finally {
      setSavingCampus(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-now-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="neo-card bg-[#FFFDD0] text-[#3F292B] w-full sm:max-w-[540px] max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] p-5 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
              <Emoji name="sos" size={16} />
              <span>help now</span>
            </span>
            <h2
              id="help-now-title"
              className="font-display text-[1.5rem] sm:text-[1.75rem] font-extrabold text-[#3F292B] leading-tight mt-2"
            >
              you don’t have to handle this alone
            </h2>
            <p className="text-[0.9375rem] text-[#3F292B]/80 font-medium mt-1">
              free, confidential human support is available right now. tap any number below to call.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close help now sheet"
            className="min-w-[44px] min-h-[44px] rounded-[12px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] text-[#3F292B] font-extrabold text-[1rem] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Tele-MANAS */}
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-white p-4 space-y-3 shadow-[3px_3px_0_#3F292B]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-extrabold text-[1.0625rem] text-[#670626] flex items-center gap-2">
                <Emoji name="phone" size={20} />
                <span>Tele-MANAS (India 24/7 free helpline)</span>
              </p>
              <p className="text-[0.875rem] text-[#3F292B]/80 font-medium mt-0.5">
                free, confidential support in 20+ languages, run by trained counsellors.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="tel:14416"
              className="neo-btn bg-[#004F49] text-[#FFFDD0] font-extrabold text-[0.9375rem] px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2"
            >
              <Emoji name="phone" size={18} />
              <span>call 14416</span>
            </a>
            <a
              href="tel:18008914416"
              className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-bold text-[0.9375rem] px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2"
            >
              <span>call 1-800-891-4416</span>
            </a>
            <button
              type="button"
              onClick={() => void copyValue('14416', 'telemanas')}
              className="min-h-[44px] px-3.5 rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] font-bold text-[0.875rem] cursor-pointer"
            >
              {copiedLabel === 'telemanas' ? 'copied 14416!' : 'copy'}
            </button>
          </div>
        </div>

        {/* Emergency 112 */}
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5] p-4 space-y-2.5 shadow-[3px_3px_0_#3F292B]">
          <p className="font-extrabold text-[1.0625rem] text-[#3F292B] flex items-center gap-2">
            <Emoji name="siren" size={20} />
            <span>Immediate physical danger or medical emergency</span>
          </p>
          <p className="text-[0.875rem] text-[#3F292B]/90 font-medium">
            if you or someone with you isn’t safe right now, call emergency services.
          </p>
          <a
            href="tel:112"
            className="neo-btn bg-[#670626] text-[#FFFDD0] font-extrabold text-[0.9375rem] px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2"
          >
            <Emoji name="phone" size={18} />
            <span>call 112 (emergency)</span>
          </a>
        </div>

        {/* Campus counselling contact */}
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-extrabold text-[1rem] text-[#3F292B] flex items-center gap-2">
              <Emoji name="school" size={20} />
              <span>campus counselling contact</span>
            </p>
            {onSaveCampusCounselling && !editingCampus && (
              <button
                type="button"
                onClick={() => setEditingCampus(true)}
                className="min-h-[38px] px-3 rounded-[10px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] font-bold text-[0.8125rem] cursor-pointer"
              >
                {hasCampusInfo ? 'edit' : 'add'}
              </button>
            )}
          </div>

          {editingCampus ? (
            <form onSubmit={handleSaveCampus} className="space-y-2.5">
              <input
                type="text"
                value={campusName}
                onChange={(e) => setCampusName(e.target.value)}
                placeholder="counselling centre name (optional)"
                maxLength={120}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] text-[0.9375rem] font-semibold"
              />
              <input
                type="text"
                value={campusContact}
                onChange={(e) => setCampusContact(e.target.value)}
                placeholder="phone number or email"
                maxLength={160}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] text-[0.9375rem] font-semibold"
              />
              <input
                type="text"
                value={campusHours}
                onChange={(e) => setCampusHours(e.target.value)}
                placeholder="hours or room location (optional)"
                maxLength={120}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] text-[0.9375rem] font-semibold"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingCampus}
                  className="neo-btn bg-[#004F49] text-[#FFFDD0] font-bold text-[0.875rem] px-4 py-2 min-h-[44px] cursor-pointer"
                >
                  {savingCampus ? 'saving...' : 'save contact'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCampus(false)}
                  className="min-h-[44px] px-4 rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.875rem] cursor-pointer"
                >
                  cancel
                </button>
              </div>
            </form>
          ) : hasCampusInfo ? (
            <div className="space-y-2">
              {preferences.campusCounsellingName && (
                <p className="font-bold text-[0.9375rem] text-[#3F292B]">
                  {preferences.campusCounsellingName}
                </p>
              )}
              {preferences.campusCounsellingHours && (
                <p className="text-[0.875rem] text-[#3F292B]/75 font-medium">
                  {preferences.campusCounsellingHours}
                </p>
              )}
              {preferences.campusCounsellingContact && (
                <div className="flex flex-wrap items-center gap-2">
                  {campusHref ? (
                    <a
                      href={campusHref}
                      className="neo-btn bg-[#FEFFAF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2 min-h-[44px] inline-flex items-center gap-2"
                    >
                      <Emoji name="phone" size={18} />
                      <span>{preferences.campusCounsellingContact}</span>
                    </a>
                  ) : (
                    <span className="font-mono-label text-[0.875rem] bg-[#FFFDD0] border-2 border-[#3F292B] rounded-[10px] px-3 py-2">
                      {preferences.campusCounsellingContact}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void copyValue(preferences.campusCounsellingContact || '', 'campus')
                    }
                    className="min-h-[44px] px-3 rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.8125rem] cursor-pointer"
                  >
                    {copiedLabel === 'campus' ? 'copied!' : 'copy'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[0.875rem] text-[#3F292B]/75 font-medium">
              not added yet — save your college or school counsellor’s number here or in Profile so
              it’s always one tap away.
            </p>
          )}
        </div>

        {/* Trusted contact placeholder */}
        <div className="rounded-[18px] border-2 border-dashed border-[#3F292B] bg-[#FEFFAF]/65 p-4 flex items-center gap-3">
          <Emoji name="hug" size={24} />
          <div>
            <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">
              message a trusted contact (coming in Part 3)
            </p>
            <p className="text-[0.875rem] text-[#3F292B]/75 font-medium">
              soon you’ll be able to keep a pre-written check-in message ready for a friend or family
              member.
            </p>
          </div>
        </div>

        <p className="text-[0.875rem] text-[#3F292B]/80 font-medium leading-relaxed border-t-2 border-[#3F292B]/15 pt-3">
          {WELLBEING_DISCLAIMER}
        </p>
      </div>
    </div>
  );
};
