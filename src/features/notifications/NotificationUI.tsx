import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { disablePush, enablePush, getPushState, type PushState } from '../../lib/push';
import { Emoji } from '../../components/Emoji';
import { usePetContext } from '../pets/PetContext';
import { PetSvg } from '../pets/PetSvg';
import type { NotificationSettings, NotificationTone, SmartAlert } from './useSmartNotifications';

/* ---------------- In-app sticker banner with quick actions ---------------- */

interface NotificationBannerProps {
  alerts: SmartAlert[];
  onDismiss: (id: string) => void;
  onDone: (taskId: string) => void;
  onSnooze: (taskId: string) => void;
  onFocus: (taskId: string) => void;
  onOpenSection: (section: 'calendar' | 'study' | 'lore' | 'home' | 'subscriptions') => void;
}

const BANNER_BG: Record<SmartAlert['kind'], string> = {
  task: '#FEFFAF',
  event: '#9ABCD7',
  deadline: '#FFBDC5',
  subscription: '#FFE8EE',
  streak: '#F4A2D0',
  study: '#CAD183',
  lore: '#CDBDFF',
  class: '#9ABCD7',
  test: '#CDBDFF',
};

export const NotificationBanner: React.FC<NotificationBannerProps> = ({
  alerts,
  onDismiss,
  onDone,
  onSnooze,
  onFocus,
  onOpenSection,
}) => {
  const petCtx = usePetContext();
  if (!alerts.length) return null;
  const alert = alerts[0];
  const pill = 'neo-pill px-3.5 py-1.5 cursor-pointer inline-flex items-center gap-1.5 min-h-[36px]';

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-5 rounded-[24px] border-2 border-[#3F292B] shadow-[4px_4px_0_#3F292B] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
      style={{ background: alert.urgent ? '#670626' : BANNER_BG[alert.kind], color: alert.urgent ? '#FFFDD0' : '#3F292B' }}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        {petCtx?.activePet && petCtx.settings.enabled ? (
          <div className="w-12 h-12 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] flex items-center justify-center shrink-0">
            <PetSvg
              species={petCtx.activePet.species}
              accessory={petCtx.activePet.activeAccessory}
              evolution={petCtx.activeEvolution}
              pose="wave"
              prop="sign"
              signText={alert.kind}
              animate={petCtx.animationsEnabled}
              size={46}
            />
          </div>
        ) : (
          <Emoji emoji={alert.emoji} size={24} />
        )}
        <div className="min-w-0">
          <p className="font-bold text-[0.9375rem] leading-snug break-words">{alert.title}</p>
          <p className="text-[0.875rem] opacity-85">{alert.body}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {alert.taskId && (
          <>
            <button type="button" className={`${pill} bg-[#004F49] text-[#FFFDD0]`} onClick={() => { onDone(alert.taskId!); onDismiss(alert.id); }}>
              <Emoji emoji="✅" size={16} /> done
            </button>
            <button type="button" className={`${pill} bg-white text-[#3F292B]`} onClick={() => { onSnooze(alert.taskId!); onDismiss(alert.id); }}>
              <Emoji emoji="⏰" size={16} /> snooze
            </button>
            <button type="button" className={`${pill} bg-[#CDBDFF] text-[#3F292B]`} onClick={() => { onFocus(alert.taskId!); onDismiss(alert.id); }}>
              <Emoji emoji="🎯" size={16} /> start focus
            </button>
          </>
        )}
        {(alert.kind === 'event' || alert.kind === 'deadline') && (
          <button type="button" className={`${pill} bg-white text-[#3F292B]`} onClick={() => { onOpenSection('calendar'); onDismiss(alert.id); }}>
            <Emoji emoji="📅" size={16} /> open calendar
          </button>
        )}
        {alert.kind === 'subscription' && (
          <button type="button" className={`${pill} bg-white text-[#3F292B]`} onClick={() => { onOpenSection('subscriptions'); onDismiss(alert.id); }}>
            <Emoji emoji="💳" size={16} /> open subscriptions
          </button>
        )}
        {alert.kind === 'study' && (
          <button type="button" className={`${pill} bg-white text-[#3F292B]`} onClick={() => { onOpenSection('study'); onDismiss(alert.id); }}>
            <Emoji emoji="🃏" size={16} /> review now
          </button>
        )}
        {alert.kind === 'lore' && (
          <button type="button" className={`${pill} bg-white text-[#3F292B]`} onClick={() => { onOpenSection('lore'); onDismiss(alert.id); }}>
            <Emoji emoji="📜" size={16} /> open lore drop
          </button>
        )}
        {alert.kind === 'streak' && (
          <button type="button" className={`${pill} bg-white text-[#3F292B]`} onClick={() => { onOpenSection('home'); onDismiss(alert.id); }}>
            <Emoji emoji="🔥" size={16} /> save it
          </button>
        )}
        <button
          type="button"
          aria-label="dismiss reminder"
          onClick={() => onDismiss(alert.id)}
          className="w-9 h-9 rounded-full border-2 border-[#3F292B] bg-white text-[#3F292B] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        {alerts.length > 1 && (
          <span className="font-mono-label text-[0.8125rem] opacity-80">+{alerts.length - 1} more</span>
        )}
      </div>
    </div>
  );
};

/* ---------------- Settings panel (shown inside the profile modal) ---------------- */

interface NotificationSettingsPanelProps {
  settings: NotificationSettings;
  permission: NotificationPermission | 'unsupported';
  onChange: (patch: Partial<NotificationSettings>) => void;
  onRequestPermission: () => Promise<void> | void;
  onTest: () => void;
  uid?: string | null;
}

const TOGGLES: { key: keyof Pick<NotificationSettings, 'tasks' | 'events' | 'classes' | 'subscriptions' | 'streak' | 'study' | 'loreDrop'>; emoji: string; label: string }[] = [
  { key: 'tasks', emoji: '⏰', label: 'task due reminders' },
  { key: 'events', emoji: '📅', label: 'events & registration deadlines' },
  { key: 'classes', emoji: '🏫', label: 'classes from my timetable (10 min before)' },
  { key: 'subscriptions', emoji: '💳', label: 'subscription autopay & trial alerts' },
  { key: 'streak', emoji: '🔥', label: '“your streak ends tonight”' },
  { key: 'study', emoji: '🧠', label: 'Study Lab cards due' },
  { key: 'loreDrop', emoji: '📜', label: 'Lore Drop is ready' },
];

const TONES: { id: NotificationTone; emoji: string; label: string; sample: string }[] = [
  { id: 'chill', emoji: '😌', label: 'chill', sample: 'no pressure — you’ve got this ✨' },
  { id: 'normal', emoji: '🔔', label: 'normal', sample: '⏰ DBMS assignment — due in 1 h' },
  { id: 'savage', emoji: '💀', label: 'savage', sample: 'the assignment isn’t going to submit itself 💀' },
];

export const NotificationSettingsPanel: React.FC<NotificationSettingsPanelProps> = ({
  settings,
  permission,
  onChange,
  onRequestPermission,
  onTest,
  uid = null,
}) => {
  const tone = TONES.find((t) => t.id === settings.tone) ?? TONES[1];
  const [pushState, setPushState] = useState<PushState | 'loading'>('loading');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getPushState(uid).then((st) => !cancelled && setPushState(st));
    return () => {
      cancelled = true;
    };
  }, [uid, permission]);

  const togglePush = async () => {
    if (!uid) return;
    setPushBusy(true);
    setPushError(null);
    try {
      const next = pushState === 'on' ? await disablePush(uid) : await enablePush(uid);
      setPushState(next);
      window.dispatchEvent(new Event('unp-push-changed'));
      if (next === 'blocked') setPushError('notifications are blocked for this site — allow them in browser settings first.');
    } catch {
      setPushError("couldn't turn it on here. on iPhone, add the app to your Home Screen first.");
    } finally {
      setPushBusy(false);
    }
  };
  return (
    <div className="neo-card-sm bg-white p-5 space-y-4">
      <h3 className="font-display text-[1.125rem] font-bold inline-flex items-center gap-2">
        <Emoji emoji="🔔" size={20} />
        <span>notifications</span>
      </h3>

      <div className="flex flex-wrap items-center gap-2">
        {permission === 'granted' ? (
          <span className="neo-pill bg-[#CAD183] px-3 py-1">pop-ups allowed ✓</span>
        ) : permission === 'unsupported' ? (
          <span className="neo-pill bg-[#FFBDC5] px-3 py-1">this browser can’t show pop-ups — in-app banners only</span>
        ) : permission === 'denied' ? (
          <span className="neo-pill bg-[#FFBDC5] px-3 py-1">blocked — allow notifications in your browser settings</span>
        ) : (
          <button
            type="button"
            onClick={() => void onRequestPermission()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 font-bold text-[0.9375rem] cursor-pointer"
          >
            allow pop-up notifications
          </button>
        )}
        <button type="button" onClick={onTest} className="neo-pill bg-[#FEFFAF] px-3.5 py-1.5 cursor-pointer">
          send a test
        </button>
      </div>

      {pushState !== 'not-configured' && pushState !== 'loading' && (
        <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#CDBDFF] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-bold text-[0.9375rem] text-[#3F292B]">
              <Emoji emoji="📲" size={20} />
              notifications even when the app is closed
            </span>
            {pushState === 'unsupported' ? (
              <span className="neo-pill bg-white px-3 py-1 text-[0.75rem]">not supported in this browser</span>
            ) : (
              <button
                type="button"
                disabled={pushBusy || !uid}
                onClick={() => void togglePush()}
                className={`neo-btn px-4 py-1.5 font-bold text-[0.875rem] cursor-pointer disabled:opacity-50 ${
                  pushState === 'on' ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-[#670626] text-[#FFFDD0]'
                }`}
              >
                {pushBusy ? '…' : pushState === 'on' ? 'on ✓ · turn off' : 'turn on for this device'}
              </button>
            )}
          </div>
          <p className="text-[0.8125rem] font-medium text-[#3F292B]/80">
            tasks, events, habits, subscriptions, streak, wind-down & hype wall — delivered by our server at the right time.
            turn it on separately on each phone or laptop. on iPhone, add the app to your Home Screen first.
          </p>
          {pushError && <p className="text-[0.8125rem] font-bold text-[#670626]">{pushError}</p>}
        </div>
      )}

      <div className="space-y-2">
        {TOGGLES.map((t) => (
          <label key={t.key} className="flex items-center justify-between gap-3 min-h-[44px] px-3 rounded-[14px] border-2 border-[#3F292B] cursor-pointer hover:bg-[#FFFDD0]">
            <span className="inline-flex items-center gap-2 font-bold text-[0.9375rem]">
              <Emoji emoji={t.emoji} size={20} />
              {t.label}
            </span>
            <input
              type="checkbox"
              checked={settings[t.key]}
              onChange={(e) => onChange({ [t.key]: e.target.checked } as Partial<NotificationSettings>)}
              className="w-5 h-5 accent-[#670626]"
            />
          </label>
        ))}
      </div>

      <div>
        <p className="font-bold text-[0.9375rem] mb-2">notification tone</p>
        <div role="radiogroup" aria-label="notification tone" className="grid grid-cols-3 gap-2">
          {TONES.map((t) => {
            const active = t.id === settings.tone;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ tone: t.id })}
                className={`min-h-[44px] rounded-[14px] border-2 border-[#3F292B] font-bold text-[0.9375rem] inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  active ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <Emoji emoji={t.emoji} size={18} /> {t.label}
              </button>
            );
          })}
        </div>
        <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-2">e.g. “{tone.sample}”</p>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 font-bold text-[0.9375rem] cursor-pointer">
          <input
            type="checkbox"
            checked={settings.quietEnabled}
            onChange={(e) => onChange({ quietEnabled: e.target.checked })}
            className="w-5 h-5 accent-[#670626]"
          />
          <Emoji emoji="🌙" size={18} /> quiet hours (no pop-ups)
        </label>
        {settings.quietEnabled && (
          <div className="flex items-center gap-2 flex-wrap">
            <label className="sr-only" htmlFor="quiet-start">quiet hours start</label>
            <input
              id="quiet-start"
              type="time"
              value={settings.quietStart}
              onChange={(e) => e.target.value && onChange({ quietStart: e.target.value })}
              className="neo-input bg-white px-3 min-h-[44px]"
            />
            <span className="font-mono-label">to</span>
            <label className="sr-only" htmlFor="quiet-end">quiet hours end</label>
            <input
              id="quiet-end"
              type="time"
              value={settings.quietEnd}
              onChange={(e) => e.target.value && onChange({ quietEnd: e.target.value })}
              className="neo-input bg-white px-3 min-h-[44px]"
            />
          </div>
        )}
        <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
          reminders during quiet hours still wait for you as in-app banners. pop-ups work while the app is open in a tab;
          on iPhone, add the app to your home screen first.
        </p>
      </div>
    </div>
  );
};
