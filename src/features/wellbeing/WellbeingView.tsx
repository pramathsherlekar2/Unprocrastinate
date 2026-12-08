import React, { useEffect, useState } from 'react';
import { Emoji, type EmojiName } from '../../components/Emoji';
import {
  SUPPORT_OPTIONS,
  WELLBEING_DISCLAIMER,
  type WellbeingPreferences,
  type WellbeingSupportKey,
  type WellbeingSupportProfile,
} from '../../types';
import { AccessibilitySettingsPanel } from './AccessibilitySettingsPanel';
import { SleepSupportPanel } from './SleepSupportPanel';
import type { useAccessibility } from './useAccessibility';
import type { useSleepSupport } from './useSleepSupport';

interface WellbeingViewProps {
  supportProfile: WellbeingSupportProfile;
  preferences: WellbeingPreferences;
  sleepSupport: ReturnType<typeof useSleepSupport>;
  accessibility: ReturnType<typeof useAccessibility>;
  onToggleSupport: (key: WellbeingSupportKey) => Promise<void>;
  onSaveCampusCounselling: (input: { name: string; contact: string; hours: string }) => Promise<void>;
  onOpenHelpNow: () => void;
  onOpenWindDown: () => void;
}

const UPCOMING_TOOLS: Array<{ emoji: EmojiName; title: string; subtitle: string; phase: string }> = [
  {
    emoji: 'target',
    title: 'low-friction task starter',
    subtitle: 'break overwhelming tasks into tiny 2-minute first steps',
    phase: 'coming next',
  },
  {
    emoji: 'dove',
    title: 'calm corner & mood check-ins',
    subtitle: 'breathing tools, grounding prompts, and private reflection (zero XP or streaks)',
    phase: 'coming next',
  },
];

export const WellbeingView: React.FC<WellbeingViewProps> = ({
  supportProfile,
  preferences,
  sleepSupport,
  accessibility,
  onToggleSupport,
  onSaveCampusCounselling,
  onOpenHelpNow,
  onOpenWindDown,
}) => {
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

  const activeCount = SUPPORT_OPTIONS.filter((opt) => supportProfile[opt.key]).length;

  const handleSaveCampus = async (e: React.FormEvent) => {
    e.preventDefault();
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
    <div className="space-y-6 pb-32 md:pb-10">
      {/* Header + Prominent Help Now */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight inline-flex items-center gap-2.5">
            <Emoji name="seedling" size={32} />
            <span>wellbeing</span>
          </h1>
          <p className="text-[1rem] text-[#3F292B]/80 font-medium mt-1">
            private support tools, zero streaks, zero XP, always in your control.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenHelpNow}
          className="neo-btn bg-[#FFBDC5] text-[#3F292B] font-extrabold text-[1rem] px-5 py-3 min-h-[48px] inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Emoji name="sos" size={20} />
          <span>help now</span>
        </button>
      </div>

      {/* Mandatory Wellbeing Disclaimer */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3.5 shadow-[3px_3px_0_#3F292B] flex items-start gap-3">
        <Emoji name="shield" size={22} className="mt-0.5" />
        <p className="text-[0.9375rem] text-[#3F292B] font-bold leading-relaxed">
          {WELLBEING_DISCLAIMER}
        </p>
      </div>

      {/* Top Quick Grid: Help Now & Campus Counselling */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="neo-card bg-white p-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <span className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
              <Emoji name="phone" size={16} />
              <span>24/7 human support</span>
            </span>
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B]">
              need someone to talk to right now?
            </h2>
            <p className="text-[0.9375rem] text-[#3F292B]/80 font-medium">
              reach Tele-MANAS (14416 / 1-800-891-4416), emergency services (112), or your campus
              counselling contact in one tap. calm corner grounding tools are coming in Part 3.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={onOpenHelpNow}
              className="neo-btn bg-[#670626] text-[#FFFDD0] font-extrabold text-[0.9375rem] px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2 cursor-pointer"
            >
              <Emoji name="sos" size={18} />
              <span>open help now</span>
            </button>
            <a
              href="tel:14416"
              className="neo-btn bg-[#004F49] text-[#FFFDD0] font-bold text-[0.9375rem] px-4 py-2.5 min-h-[44px] inline-flex items-center gap-2"
            >
              <Emoji name="phone" size={18} />
              <span>call 14416</span>
            </a>
          </div>
        </section>

        <section className="neo-card bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
              <Emoji name="school" size={16} />
              <span>campus counselling</span>
            </span>
            {!editingCampus && (
              <button
                type="button"
                onClick={() => setEditingCampus(true)}
                className="min-h-[40px] px-3.5 rounded-[12px] border-2 border-[#3F292B] bg-[#FFFDD0] text-[#3F292B] font-bold text-[0.875rem] cursor-pointer"
              >
                {preferences.campusCounsellingContact || preferences.campusCounsellingName
                  ? 'edit'
                  : 'add'}
              </button>
            )}
          </div>

          {editingCampus ? (
            <form onSubmit={handleSaveCampus} className="space-y-2.5">
              <input
                type="text"
                value={campusName}
                onChange={(e) => setCampusName(e.target.value)}
                placeholder="counselling centre name"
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
                placeholder="hours / location (optional)"
                maxLength={120}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] text-[0.9375rem] font-semibold"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingCampus}
                  className="neo-btn bg-[#004F49] text-[#FFFDD0] font-bold text-[0.875rem] px-4 py-2 min-h-[44px] cursor-pointer"
                >
                  {savingCampus ? 'saving...' : 'save'}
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
          ) : preferences.campusCounsellingContact || preferences.campusCounsellingName ? (
            <div className="space-y-1.5">
              <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B]">
                {preferences.campusCounsellingName || 'saved campus support'}
              </h2>
              {preferences.campusCounsellingContact && (
                <p className="font-mono-label text-[0.9375rem] font-semibold text-[#670626]">
                  {preferences.campusCounsellingContact}
                </p>
              )}
              {preferences.campusCounsellingHours && (
                <p className="text-[0.875rem] text-[#3F292B]/75 font-medium">
                  {preferences.campusCounsellingHours}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B]">
                save your campus counselling details
              </h2>
              <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
                add your school or college wellness centre once and it will appear inside Help Now
                whenever you need it.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Support Profile Toggles */}
      <section className="neo-card bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B]">
              what would make studying easier for you?
            </h2>
            <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-0.5">
              completely optional &amp; private ({activeCount} selected). stored only for your
              account — never shared or sent to analytics.
            </p>
          </div>
          <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-1">owner-only</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUPPORT_OPTIONS.map((opt) => {
            const active = supportProfile[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => void onToggleSupport(opt.key)}
                className={`text-left rounded-[16px] border-2 border-[#3F292B] p-4 min-h-[64px] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]' : 'bg-[#FFFDD0]/45 hover:bg-[#FFFDD0]'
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
      </section>

      {/* Live Tool 1: Sleep Support (😴) */}
      <SleepSupportPanel
        sleepEnabled={sleepSupport.sleepEnabled}
        supportToggleActive={supportProfile.sleep}
        settings={sleepSupport.settings}
        derived={sleepSupport.derived}
        logs={sleepSupport.logs}
        todayLog={sleepSupport.todayLog}
        morningWorries={sleepSupport.morningWorries}
        insights={sleepSupport.insights}
        windDownActive={sleepSupport.windDownActive}
        onSaveSettings={sleepSupport.saveSleepSettings}
        onLogSleepCheckIn={sleepSupport.logSleepCheckIn}
        onResolveWorry={sleepSupport.resolveWorry}
        onOpenWindDown={onOpenWindDown}
      />

      {/* Live Tool 2: Reading & Writing Support (📖) */}
      {!accessibility.readingToolsEnabled ? (
        <section className="neo-card bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="open-book" size={24} />
              <span>reading &amp; writing support</span>
            </h2>
            <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
              Lexend / OpenDyslexic fonts, text scale &amp; spacing, soft page tints, reading ruler,
              read-aloud with word highlighting, voice input, simplify, and extra focus/test time.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void accessibility.saveAccessibility({ manualEnabled: true })}
            className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2.5 shrink-0 cursor-pointer"
          >
            turn on reading &amp; writing tools
          </button>
        </section>
      ) : (
        <section className="neo-card bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                <Emoji name="open-book" size={24} />
                <span>reading &amp; writing support</span>
              </h2>
              <p className="text-[0.875rem] text-[#3F292B]/75 font-medium mt-0.5">
                also available anytime in Profile → Accessibility. applies across tasks, Study Lab, and Sidekick.
              </p>
            </div>
            {!supportProfile.learning && (
              <button
                type="button"
                onClick={() => void accessibility.saveAccessibility({ manualEnabled: false })}
                className="rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.8125rem] px-3 py-2 min-h-[44px] cursor-pointer"
              >
                hide tool
              </button>
            )}
          </div>

          <AccessibilitySettingsPanel
            settings={accessibility.settings}
            onSave={accessibility.saveAccessibility}
            compact
          />
        </section>
      )}

      {/* Upcoming Tools (No fake stats or demo data) */}
      <section className="neo-card bg-[#FFFDD0]/70 p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B]">
            upcoming wellbeing tools
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-0.5">
            we’re building these next — always optional, never streak-gated or diagnostic.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {UPCOMING_TOOLS.map((tool) => (
            <div
              key={tool.title}
              className="rounded-[16px] border-2 border-dashed border-[#3F292B] bg-white p-4 flex items-start gap-3"
            >
              <Emoji name={tool.emoji} size={24} className="mt-0.5" />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-extrabold text-[0.9375rem] text-[#3F292B]">{tool.title}</p>
                  <span className="neo-pill bg-[#EDE7FF] text-[#3F292B] px-2.5 py-0.5 text-[0.75rem]">
                    {tool.phase}
                  </span>
                </div>
                <p className="text-[0.875rem] text-[#3F292B]/75 font-medium">{tool.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

