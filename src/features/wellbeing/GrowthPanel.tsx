import React, { useState } from 'react';
import { Emoji } from '../../components/Emoji';
import { tsToMs } from '../../lib/dateKeys';
import type { CalendarEvent } from '../../types';
import { SKILL_META, type GrowthApi, type ResultsDaysApi } from './useGrowth';
import { dateKeyOf } from '../../lib/dateKeys';

interface GrowthPanelProps {
  growth: GrowthApi;
  onOpenEffortReceipts: () => void;
}

export const GrowthPanel: React.FC<GrowthPanelProps> = ({ growth, onOpenEffortReceipts }) => {
  const [kind, setKind] = useState<'went_well' | 'learned'>('went_well');
  const [text, setText] = useState('');
  const unrated = growth.unratedLog;

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-6">
      <div>
        <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="seedling" size={24} />
          <span>growth</span>
        </h2>
        <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-1">
          what works for you, what went well, and proof of your effort.
        </p>
      </div>

      {unrated && (
        <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] p-3.5 flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold text-[0.9375rem] text-[#3F292B]">
            {SKILL_META[unrated.skill].emoji} did {SKILL_META[unrated.skill].label} help?
          </p>
          <span className="flex gap-1.5">
            <button type="button" onClick={() => void growth.rateSkill(unrated.id, true)} className="neo-pill bg-[#CAD183] px-3 py-1 text-[0.8125rem] font-bold cursor-pointer">
              yes
            </button>
            <button type="button" onClick={() => void growth.rateSkill(unrated.id, false)} className="neo-pill bg-white px-3 py-1 text-[0.8125rem] font-bold cursor-pointer">
              not really
            </button>
          </span>
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="tools" size={18} />
          <span>my toolkit</span>
        </h3>
        {growth.toolkit.length === 0 ? (
          <p className="text-[0.875rem] font-medium text-[#3F292B]/70">
            use the calm corner, wind-down, task breakdown or reach-out tools and they’ll collect here with how often they
            helped.
          </p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {growth.toolkit.map((t) => (
              <li key={t.skill} className="neo-card-sm bg-[#FFFDD0] p-3">
                <p className="font-bold text-[0.9375rem] text-[#3F292B]">
                  {t.emoji} {t.label}
                </p>
                <p className="text-[0.8125rem] font-medium text-[#3F292B]/75">
                  used {t.uses}×{t.helpedPct !== null ? ` · helped ${t.helpedPct}% of the times you rated it` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
        {growth.hasMoreLogs && (
          <div className="pt-1">
            <button
              type="button"
              onClick={growth.loadMoreLogs}
              className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-4 py-1.5 font-mono-label text-[0.75rem] font-bold cursor-pointer"
            >
              load more toolkit activity
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="star" size={18} />
          <span>strengths journal</span>
        </h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void growth.addStrength(kind, text);
            setText('');
          }}
          className="space-y-2"
        >
          <div className="flex gap-1.5">
            {(
              [
                ['went_well', 'what went well'],
                ['learned', 'what I learned'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`neo-pill px-3 py-1 text-[0.8125rem] font-bold cursor-pointer ${kind === k ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 300))}
              placeholder={kind === 'went_well' ? 'e.g. finally asked my doubt in class' : 'e.g. starting at night doesn’t work for me'}
              className="neo-input flex-1 min-h-[44px] px-3 bg-white text-[0.875rem]"
            />
            <button type="submit" className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3.5 py-2 text-[0.8125rem] font-bold cursor-pointer">
              add
            </button>
          </div>
        </form>
        {growth.monthHighlights.length > 0 && (
          <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#CDBDFF]/30 p-3 space-y-1.5">
            <p className="font-mono-label text-[0.75rem] font-semibold text-[#3F292B]">this month’s highlights</p>
            <ul className="space-y-1">
              {growth.monthHighlights.slice(0, 8).map((s) => (
                <li key={s.id} className="flex items-start justify-between gap-2 text-[0.875rem] text-[#3F292B]">
                  <span>
                    {s.kind === 'went_well' ? '🌟' : '💡'} {s.text}
                  </span>
                  <button
                    type="button"
                    aria-label="delete note"
                    onClick={() => void growth.deleteStrength(s.id)}
                    className="text-[0.75rem] font-bold text-[#3F292B]/60 cursor-pointer"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            {growth.hasMoreStrengths && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={growth.loadMoreStrengths}
                  className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1 font-mono-label text-[0.75rem] font-bold cursor-pointer"
                >
                  load more highlights
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenEffortReceipts}
        className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
      >
        <Emoji name="scroll" size={18} />
        show my effort receipts
      </button>
    </section>
  );
};

interface ResultsShieldPanelProps {
  results: ResultsDaysApi;
  events: CalendarEvent[];
}

/** Lets the user mark upcoming events as results days. */
export const ResultsShieldPanel: React.FC<ResultsShieldPanelProps> = ({ results, events }) => {
  const [picking, setPicking] = useState(false);
  const nowMs = Date.now();
  const upcomingEvents = events
    .filter((e) => (tsToMs(e.startAt) ?? 0) >= nowMs - 86_400_000)
    .filter((e) => !results.records.some((r) => r.id === e.id))
    .slice(0, 12);

  const mark = (e: CalendarEvent) => {
    const ms = tsToMs(e.startAt) ?? Date.now();
    void results.saveRecord({ id: e.id, title: e.title, dateKey: dateKeyOf(new Date(ms)) }, {});
  };

  const future = results.records.filter((r) => results.daysUntil(r.dateKey) >= -7);

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="shield" size={24} />
          <span>results-day shield</span>
        </h2>
        <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-1">
          mark a results day and the app prepares you 3 days before, goes gentle on the day, and checks in after — no
          pressure to share marks.
        </p>
      </div>

      {results.suggestions.length > 0 && (
        <div className="space-y-1.5">
          {results.suggestions.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-dashed border-[#3F292B] bg-[#FFFDD0] px-3 py-2">
              <span className="text-[0.875rem] font-bold text-[#3F292B]">“{e.title}” looks like a results day</span>
              <button type="button" onClick={() => mark(e)} className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1 text-[0.75rem] font-bold cursor-pointer">
                shield it
              </button>
            </div>
          ))}
        </div>
      )}

      {future.length > 0 && (
        <ul className="space-y-1.5">
          {future.map((r) => {
            const d = results.daysUntil(r.dateKey);
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[#3F292B] bg-[#CAD183]/40 px-3 py-2">
                <span className="text-[0.875rem] font-bold text-[#3F292B]">
                  🛡️ {r.eventTitle} · {d === 0 ? 'today' : d > 0 ? `in ${d} day${d === 1 ? '' : 's'}` : 'done'}
                </span>
                <button
                  type="button"
                  onClick={() => void results.removeRecord(r.id)}
                  className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
                >
                  remove
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {!picking ? (
        <button type="button" onClick={() => setPicking(true)} className="neo-btn bg-[#CDBDFF] text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer">
          mark an event as results day
        </button>
      ) : upcomingEvents.length === 0 ? (
        <p className="text-[0.875rem] font-medium text-[#3F292B]/70">add the results date to your Event calendar first, then mark it here.</p>
      ) : (
        <ul className="space-y-1.5">
          {upcomingEvents.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => {
                  mark(e);
                  setPicking(false);
                }}
                className="w-full text-left rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2 text-[0.875rem] font-bold text-[#3F292B] cursor-pointer hover:bg-[#FFFDD0]"
              >
                {e.title}{' '}
                <span className="font-mono-label text-[0.6875rem] text-[#3F292B]/60">
                  {new Date(tsToMs(e.startAt) ?? 0).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
