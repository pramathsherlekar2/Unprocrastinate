import React, { useEffect, useMemo, useState } from 'react';
import { Bell, Check, Coffee, Moon, Smartphone } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { toDateKey } from '../../lib/date';
import {
  SLEEP_QUALITY_OPTIONS,
  formatHhmm12h,
  type DerivedSleepSchedule,
  type RealSleepInsight,
} from '../../lib/sleepUtils';
import type {
  SleepLogEntry,
  SleepQualityScore,
  SleepSettings,
  WorryNote,
} from '../../types';

interface SleepSupportPanelProps {
  sleepEnabled: boolean;
  supportToggleActive: boolean;
  settings: SleepSettings;
  derived: DerivedSleepSchedule;
  logs: SleepLogEntry[];
  todayLog: SleepLogEntry | null;
  morningWorries: WorryNote[];
  insights: RealSleepInsight[];
  windDownActive: boolean;
  onSaveSettings: (partial: Partial<Omit<SleepSettings, 'updatedAt'>>) => Promise<void>;
  onLogSleepCheckIn: (input: {
    dateKey?: string;
    quality: SleepQualityScore;
    hoursSlept?: number | null;
    note?: string | null;
  }) => Promise<void>;
  onResolveWorry: (id: string, resolved?: boolean) => Promise<void>;
  onOpenWindDown: () => void;
}

export const SleepSupportPanel: React.FC<SleepSupportPanelProps> = ({
  sleepEnabled,
  supportToggleActive,
  settings,
  derived,
  logs,
  todayLog,
  morningWorries,
  insights,
  windDownActive,
  onSaveSettings,
  onLogSleepCheckIn,
  onResolveWorry,
  onOpenWindDown,
}) => {
  const [selectedQuality, setSelectedQuality] = useState<SleepQualityScore>(
    todayLog?.quality ?? 3
  );
  const [hoursInput, setHoursInput] = useState<string>(
    todayLog?.hoursSlept != null ? String(todayLog.hoursSlept) : ''
  );
  const [noteInput, setNoteInput] = useState<string>(todayLog?.note ?? '');
  const [savingCheckIn, setSavingCheckIn] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (todayLog) {
      setSelectedQuality(todayLog.quality);
      setHoursInput(todayLog.hoursSlept != null ? String(todayLog.hoursSlept) : '');
      setNoteInput(todayLog.note ?? '');
    }
  }, [todayLog]);

  const last7Days = useMemo(() => {
    const out: Array<{ dateKey: string; label: string; log: SleepLogEntry | undefined }> = [];
    const byKey = new Map(logs.map((l) => [l.dateKey, l]));
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - offset);
      const key = toDateKey(d);
      out.push({
        dateKey: key,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase(),
        log: byKey.get(key),
      });
    }
    return out;
  }, [logs]);

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCheckIn(true);
    try {
      const parsedHours = hoursInput.trim() === '' ? null : Number(hoursInput);
      await onLogSleepCheckIn({
        quality: selectedQuality,
        hoursSlept:
          parsedHours !== null && !Number.isNaN(parsedHours) ? parsedHours : null,
        note: noteInput,
      });
      setSavedToast(true);
      window.setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSavingCheckIn(false);
    }
  };

  if (!sleepEnabled) {
    return (
      <section className="neo-card bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="sleep" size={24} />
            <span>sleep support</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
            set a gentle wake-up schedule, keep late night hours out of study plans, unwind at night,
            and check in privately each morning (no streaks or guilt).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onSaveSettings({ manualEnabled: true })}
          className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2.5 shrink-0 cursor-pointer"
        >
          turn on sleep support
        </button>
      </section>
    );
  }

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="sleep" size={24} />
              <span>sleep support</span>
            </h2>
            <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-0.5 text-[0.75rem]">
              quiet hours active
            </span>
          </div>
          <p className="text-[0.875rem] text-[#3F292B]/75 font-medium mt-1">
            private to you — zero streaks, zero XP, zero clinical labels. missed nights are never penalized.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenWindDown}
            className="neo-btn bg-[#670626] text-[#FFFDD0] font-extrabold text-[0.875rem] px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Moon className="w-4 h-4" />
            <span>{windDownActive ? 'wind-down open' : 'open wind-down mode'}</span>
          </button>

          {!supportToggleActive && (
            <button
              type="button"
              onClick={() => void onSaveSettings({ manualEnabled: false })}
              className="rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.8125rem] px-3 py-2 min-h-[44px] cursor-pointer"
            >
              hide tool
            </button>
          )}
        </div>
      </div>

      {/* Morning Parked Worries (only if unresolved worries have arrived) */}
      {morningWorries.length > 0 && (
        <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-[0.9375rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
              <Emoji name="sunrise" size={18} />
              <span>notes you parked for this morning</span>
            </p>
            <span className="font-mono-label text-[0.75rem] font-bold text-[#3F292B]/75">
              {morningWorries.length} waiting
            </span>
          </div>
          <div className="space-y-2">
            {morningWorries.map((w) => (
              <div
                key={w.id}
                className="rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2 flex items-center justify-between gap-3"
              >
                <p className="text-[0.875rem] font-semibold text-[#3F292B] break-words">{w.text}</p>
                <button
                  type="button"
                  onClick={() => void onResolveWorry(w.id, true)}
                  className="rounded-[10px] border-2 border-[#3F292B] bg-[#E7F6E7] text-[#3F292B] font-extrabold text-[0.75rem] px-3 py-1.5 min-h-[36px] shrink-0 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>clear</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Schedule + Wind-Down + Curfews */}
        <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/55 p-4 space-y-4">
          <h3 className="font-display text-[1.0625rem] font-bold text-[#3F292B]">
            1. schedule &amp; quiet hours
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]">
                wake-up time
              </span>
              <input
                type="time"
                value={settings.wakeTime}
                onChange={(e) => {
                  if (e.target.value) void onSaveSettings({ wakeTime: e.target.value });
                }}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] font-bold"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-mono-label text-[0.8125rem] font-bold text-[#3F292B]">
                target sleep (7–9h suggested)
              </span>
              <select
                value={settings.targetHours}
                onChange={(e) => void onSaveSettings({ targetHours: Number(e.target.value) })}
                className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] font-bold"
              >
                {[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((h) => (
                  <option key={h} value={h}>
                    {h} hours {h >= 7 && h <= 9 ? '· suggested' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3">
              <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">wind-down starts</p>
              <p className="font-display text-[1.0625rem] font-extrabold text-[#670626]">
                {formatHhmm12h(derived.windDownStart)}
              </p>
            </div>
            <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3">
              <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70">derived bedtime</p>
              <p className="font-display text-[1.0625rem] font-extrabold text-[#004F49]">
                {formatHhmm12h(derived.bedtime)}
              </p>
            </div>
          </div>

          <p className="text-[0.8125rem] font-semibold text-[#3F292B]/80">
            AI daily plan, exam planner, and notification nudges automatically pause between{' '}
            <span className="font-mono-label font-bold">{formatHhmm12h(derived.bedtime)}</span> and{' '}
            <span className="font-mono-label font-bold">{formatHhmm12h(derived.wakeTime)}</span>.
          </p>

          {/* Optional Wind-Down & Curfew Toggles */}
          <div className="space-y-2 pt-2 border-t border-[#3F292B]/20">
            <label className="flex items-center justify-between gap-3 rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2.5 min-h-[48px] cursor-pointer">
              <span className="inline-flex items-center gap-2 text-[0.875rem] font-bold text-[#3F292B]">
                <Bell className="w-4 h-4 shrink-0" />
                <span>wind-down banner &amp; reminder at {formatHhmm12h(derived.windDownStart)}</span>
              </span>
              <input
                type="checkbox"
                checked={settings.windDownEnabled && settings.windDownNotify}
                onChange={(e) =>
                  void onSaveSettings({
                    windDownEnabled: e.target.checked,
                    windDownNotify: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-[#004F49]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2.5 min-h-[48px]">
              <label className="inline-flex items-center gap-2 text-[0.875rem] font-bold text-[#3F292B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.caffeineCurfewEnabled}
                  onChange={(e) =>
                    void onSaveSettings({ caffeineCurfewEnabled: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#004F49]"
                />
                <Coffee className="w-4 h-4 shrink-0" />
                <span>
                  caffeine curfew ({formatHhmm12h(derived.caffeineCurfewTime)})
                </span>
              </label>
              <select
                aria-label="caffeine curfew hours before bedtime"
                value={settings.caffeineHoursBefore}
                onChange={(e) =>
                  void onSaveSettings({ caffeineHoursBefore: Number(e.target.value) })
                }
                className="rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] px-2 py-1 font-mono-label text-[0.75rem] font-bold text-[#3F292B]"
              >
                {[6, 8, 10, 12].map((hrs) => (
                  <option key={hrs} value={hrs}>
                    {hrs}h before bed
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2.5 min-h-[48px]">
              <label className="inline-flex items-center gap-2 text-[0.875rem] font-bold text-[#3F292B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.screenCurfewEnabled}
                  onChange={(e) =>
                    void onSaveSettings({ screenCurfewEnabled: e.target.checked })
                  }
                  className="w-5 h-5 accent-[#004F49]"
                />
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>
                  screen curfew ({formatHhmm12h(derived.screenCurfewTime)})
                </span>
              </label>
              <select
                aria-label="screen curfew minutes before bedtime"
                value={settings.screenMinsBefore}
                onChange={(e) =>
                  void onSaveSettings({ screenMinsBefore: Number(e.target.value) })
                }
                className="rounded-[10px] border-2 border-[#3F292B] bg-[#FFFDD0] px-2 py-1 font-mono-label text-[0.75rem] font-bold text-[#3F292B]"
              >
                {[15, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m}m before bed
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 10s Morning Check-in + Real Weekly Pattern & Insights */}
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleSaveCheckIn(e)}
            className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/55 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[1.0625rem] font-bold text-[#3F292B]">
                2. 10-second morning check-in
              </h3>
              {todayLog && (
                <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-2.5 py-0.5 text-[0.75rem]">
                  logged today
                </span>
              )}
            </div>

            <p className="text-[0.875rem] font-semibold text-[#3F292B]/80">
              how did you sleep last night?
            </p>

            <div className="grid grid-cols-4 gap-2">
              {SLEEP_QUALITY_OPTIONS.map((opt) => {
                const active = selectedQuality === opt.score;
                return (
                  <button
                    key={opt.score}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedQuality(opt.score)}
                    className={`rounded-[14px] border-2 border-[#3F292B] p-2.5 min-h-[64px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform ${
                      active
                        ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] -translate-y-0.5'
                        : 'bg-white hover:bg-[#FFFDD0]'
                    }`}
                  >
                    <Emoji name={opt.emoji} size={24} />
                    <span className="font-mono-label text-[0.75rem] font-bold text-[#3F292B]">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                  hours (optional)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="20"
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                  placeholder="e.g. 7.5"
                  className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] font-bold"
                />
              </label>

              <div className="sm:col-span-2 space-y-1">
                <span className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
                  quick note (optional)
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    maxLength={400}
                    placeholder="dream, groggy, or feeling clear…"
                    className="neo-input w-full min-h-[44px] px-3 bg-white text-[#3F292B] text-[0.875rem] font-medium"
                  />
                  <VoiceMicButton
                    ariaLabel="dictate morning sleep note"
                    onTranscript={(txt) =>
                      setNoteInput((prev) => (prev.trim() ? `${prev.trim()} ${txt}` : txt))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={savingCheckIn}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] font-extrabold text-[0.875rem] px-4 py-2 cursor-pointer"
              >
                {savingCheckIn ? 'saving…' : todayLog ? 'update check-in' : 'save check-in'}
              </button>
              {savedToast && (
                <span className="inline-flex items-center gap-1 text-[0.8125rem] font-bold text-[#004F49]">
                  <Check className="w-4 h-4" />
                  <span>saved privately</span>
                </span>
              )}
            </div>
          </form>

          {/* Private 7-Day Real Pattern */}
          <div className="rounded-[18px] border-2 border-[#3F292B] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-[1rem] font-bold text-[#3F292B]">
                3. this week’s pattern (private)
              </h3>
              <span className="font-mono-label text-[0.75rem] text-[#3F292B]/70">
                real logs only
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {last7Days.map((day) => {
                const opt = day.log
                  ? SLEEP_QUALITY_OPTIONS.find((o) => o.score === day.log?.quality)
                  : undefined;
                return (
                  <div
                    key={day.dateKey}
                    className={`rounded-[12px] border-2 p-2 text-center flex flex-col items-center justify-between min-h-[76px] ${
                      day.log
                        ? 'border-[#3F292B] bg-[#FFFDD0]'
                        : 'border-dashed border-[#3F292B]/30 bg-white'
                    }`}
                  >
                    <span className="font-mono-label text-[0.6875rem] font-bold text-[#3F292B]/80">
                      {day.label}
                    </span>
                    {opt ? (
                      <Emoji name={opt.emoji} size={20} />
                    ) : (
                      <span className="font-mono-label text-[0.75rem] text-[#3F292B]/35">—</span>
                    )}
                    <span className="font-mono-label text-[0.6875rem] font-bold text-[#3F292B]">
                      {day.log?.hoursSlept != null ? `${day.log.hoursSlept}h` : ' '}
                    </span>
                  </div>
                );
              })}
            </div>

            {insights.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                {insights.map((ins) => (
                  <p
                    key={ins.id}
                    className="rounded-[12px] border border-[#3F292B]/25 bg-[#E7F6E7]/70 px-3 py-2 text-[0.8125rem] font-semibold text-[#3F292B]"
                  >
                    💡 {ins.message}
                  </p>
                ))}
              </div>
            ) : (
              <p className="text-[0.8125rem] text-[#3F292B]/70 font-medium">
                log a few real mornings to spot your own sleep &amp; late-study patterns — we never show
                fake numbers.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
