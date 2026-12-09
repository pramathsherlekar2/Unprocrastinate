import React, { useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Emoji } from '../../components/Emoji';
import type { DayWindow } from '../../lib/freeTime';
import { useGentleMode } from '../../lib/gentleMode';
import type { CalendarEvent, TaskItem, TimetableSlot } from '../../types';
import { usePetContext } from '../pets/PetContext';
import { PetSvg } from '../pets/PetSvg';
import { computeForecast, planStormSpread, WEATHER_META, type WeatherDay } from './deadlineWeather';

interface DeadlineWeatherCardProps {
  tasks: TaskItem[];
  events: CalendarEvent[];
  slots: TimetableSlot[];
  dayWindow: DayWindow;
  onReschedule: (taskId: string, dueAt: Timestamp | null) => Promise<void>;
}

const dayName = (d: WeatherDay) =>
  d.index === 0 ? 'today' : d.index === 1 ? 'tmrw' : d.date.toLocaleDateString(undefined, { weekday: 'short' }).toLowerCase();

export const DeadlineWeatherCard: React.FC<DeadlineWeatherCardProps> = ({ tasks, events, slots, dayWindow, onReschedule }) => {
  const gentle = useGentleMode();
  const petCtx = usePetContext();
  const forecast = useMemo(() => computeForecast({ tasks, events, slots, dayWindow }), [tasks, events, slots, dayWindow]);
  const storm = useMemo(() => (gentle ? null : planStormSpread(forecast, tasks, dayWindow)), [forecast, tasks, dayWindow, gentle]);
  const firstHeavyDay = useMemo(
    () => forecast.find((d) => d.weather === 'storm' || d.weather === 'rainy') ?? null,
    [forecast]
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [selectedMoves, setSelectedMoves] = useState<Record<string, boolean>>({});
  const [spreading, setSpreading] = useState(false);
  const [spreadDone, setSpreadDone] = useState<string | null>(null);

  const day = selected !== null ? forecast[selected] : null;

  const spread = async () => {
    if (!storm) return;
    setSpreading(true);
    const chosen = storm.moves.filter((m) => selectedMoves[m.taskId] !== false);
    await Promise.all(chosen.map((m) => onReschedule(m.taskId, Timestamp.fromDate(m.to))));
    setSpreading(false);
    setSpreadDone(`moved ${chosen.length} task${chosen.length === 1 ? '' : 's'} onto lighter days ☀️`);
    window.setTimeout(() => setSpreadDone(null), 4000);
  };

  return (
    <section aria-label="deadline weather forecast" className="neo-card p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji emoji="⛅" size={22} />
          deadline weather
        </h2>
        <span className="font-mono-label text-[0.75rem] text-[#3F292B]/60">next 14 days</span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1" role="list">
        {forecast.map((d) => {
          const meta = WEATHER_META[d.weather];
          const active = selected === d.index;
          return (
            <button
              key={d.key}
              type="button"
              role="listitem"
              onClick={() => setSelected(active ? null : d.index)}
              aria-label={`${dayName(d)}: ${gentle ? meta.gentleLabel : meta.label}`}
              aria-pressed={active}
              className={`shrink-0 w-[52px] rounded-[12px] border-2 border-[#3F292B] py-1.5 flex flex-col items-center gap-0.5 cursor-pointer ${
                active ? 'shadow-[2px_2px_0_#3F292B] -translate-y-0.5' : ''
              }`}
              style={{ background: meta.bg }}
            >
              <span className="font-mono-label text-[0.625rem] font-semibold text-[#3F292B]">{dayName(d)}</span>
              <span className="text-[1.375rem] leading-none">{meta.emoji}</span>
              <span className="font-mono-label text-[0.625rem] text-[#3F292B]/70">{d.date.getDate()}</span>
            </button>
          );
        })}
      </div>

      {day && (
        <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3 space-y-1.5">
          <p className="font-bold text-[0.9375rem] text-[#3F292B]">
            {WEATHER_META[day.weather].emoji} {day.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })} —{' '}
            {gentle ? WEATHER_META[day.weather].gentleLabel : WEATHER_META[day.weather].label}
          </p>
          {day.causes.length === 0 ? (
            <p className="text-[0.875rem] font-medium text-[#3F292B]/75">nothing due. clear skies ☀️</p>
          ) : (
            <ul className="text-[0.8125rem] text-[#3F292B] space-y-0.5">
              {day.causes.map((c, i) => (
                <li key={i}>
                  {c.kind === 'task' ? '📝' : c.kind === 'event' ? '📅' : c.kind === 'deadline' ? '⏳' : '🏫'} {c.label}
                  {c.minutes ? <span className="text-[#3F292B]/55"> · ~{c.minutes} min</span> : null}
                </li>
              ))}
            </ul>
          )}
          <p className="font-mono-label text-[0.6875rem] text-[#3F292B]/60">
            ~{Math.round(day.freeMinutes / 6) / 10} h free after classes, events &amp; rest
          </p>
        </div>
      )}

      {firstHeavyDay && petCtx?.activePet && petCtx.settings.enabled && (
        <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#EDE7FF] px-3 py-2 flex items-center gap-2.5">
          <PetSvg
            species={petCtx.activePet.species}
            accessory={petCtx.activePet.activeAccessory}
            evolution={petCtx.activeEvolution}
            pose="wave"
            prop="umbrella"
            animate={petCtx.animationsEnabled}
            size={52}
            className="shrink-0"
          />
          <p className="text-[0.8125rem] font-bold text-[#3F292B] leading-snug">
            {petCtx.activePet.name} spotted a {gentle ? 'full' : firstHeavyDay.weather} day on{' '}
            <button
              type="button"
              onClick={() => setSelected(firstHeavyDay.index)}
              className="underline cursor-pointer"
            >
              {dayName(firstHeavyDay)} ({firstHeavyDay.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })})
            </button>{' '}
            — brought an umbrella just in case!
          </p>
        </div>
      )}

      {storm && (
        <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#CDBDFF]/40 p-3 space-y-2">
          <p className="font-bold text-[0.875rem] text-[#3F292B]">
            ⛈️ {storm.stormDay.date.toLocaleDateString(undefined, { weekday: 'long' })} looks stormy. move some work to sunnier days?
          </p>
          <ul className="space-y-1">
            {storm.moves.map((m) => (
              <li key={m.taskId}>
                <label className="flex items-center gap-2 text-[0.8125rem] text-[#3F292B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedMoves[m.taskId] !== false}
                    onChange={(e) => setSelectedMoves((p) => ({ ...p, [m.taskId]: e.target.checked }))}
                    className="w-4 h-4 accent-[#3F292B]"
                  />
                  <span>
                    {m.title} → <b>{m.to.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</b>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="text-[0.75rem] text-[#3F292B]/70 font-medium">one light day each week stays free for recovery.</p>
          <button
            type="button"
            disabled={spreading}
            onClick={() => void spread()}
            className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3.5 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-60"
          >
            {spreading ? 'moving…' : 'spread it out'}
          </button>
        </div>
      )}
      {spreadDone && <p className="text-[0.875rem] font-bold text-[#004F49]">{spreadDone}</p>}
    </section>
  );
};
