import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { ResultsOutcome, TrustedContact } from '../../types';
import { EffortReceiptsList, type EffortSources } from './EffortReceiptsModal';
import type { ResultsDaysApi } from './useGrowth';
import { buildContactLink } from './useToughTimeSupport';

interface ResultsDayHomeCardProps {
  results: ResultsDaysApi;
  effortSources: EffortSources;
  contacts: TrustedContact[];
  autoGentleActive: boolean;
  onTurnOffGentleToday: () => void;
  onOpenHelpNow: () => void;
}

const OUTCOME_REPLIES: Record<ResultsOutcome, string> = {
  good: 'that’s lovely — let yourself enjoy it. you worked for this. 🎉',
  mixed: 'mixed is normal. some parts went your way, and the rest is information, not a verdict. 🌤️',
  hard: 'that sounds really hard. it’s one result, not who you are. be gentle with yourself today — and talking to someone can help. 💛',
};

export const ResultsDayHomeCard: React.FC<ResultsDayHomeCardProps> = ({
  results,
  effortSources,
  contacts,
  autoGentleActive,
  onTurnOffGentleToday,
  onOpenHelpNow,
}) => {
  const prep = results.upcoming;
  const today = results.todayRecord;
  const after = results.awaitingOutcome;
  const [planB, setPlanB] = useState('');
  const [talkTo, setTalkTo] = useState('');
  const [futureNote, setFutureNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [reply, setReply] = useState<ResultsOutcome | null>(null);

  useEffect(() => {
    if (prep) {
      setPlanB(prep.planB ?? '');
      setTalkTo(prep.talkTo ?? '');
      setFutureNote(prep.futureNote ?? '');
    }
  }, [prep?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (today) {
    return (
      <section aria-label="results day" className="neo-card bg-[#CDBDFF]/40 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="shield" size={22} />
            results day: {today.eventTitle}
          </h2>
          {autoGentleActive && (
            <button type="button" onClick={onTurnOffGentleToday} className="neo-pill bg-white px-3 py-1 text-[0.75rem] font-bold cursor-pointer">
              turn off gentle mode today
            </button>
          )}
        </div>
        <p className="text-[0.9375rem] font-medium text-[#3F292B]">
          whatever happens today, you’re more than a number. gentle mode is on and reminders are quiet.
        </p>
        {today.futureNote && (
          <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] p-3 -rotate-1">
            <p className="font-mono-label text-[0.6875rem] font-semibold text-[#3F292B]/60">from past-you</p>
            <p className="font-hand text-[1.375rem] text-[#3F292B] leading-snug">{today.futureNote}</p>
          </div>
        )}
        {today.planB && (
          <div className="rounded-[14px] border-2 border-[#3F292B] bg-white p-3">
            <p className="font-mono-label text-[0.6875rem] font-semibold text-[#3F292B]/60">your plan B</p>
            <p className="text-[0.9375rem] text-[#3F292B]">{today.planB}</p>
          </div>
        )}
        <div className="space-y-2">
          <p className="font-mono-label text-[0.75rem] font-semibold text-[#3F292B]">the effort you put in (last 30 days)</p>
          <EffortReceiptsList sources={effortSources} days={30} />
        </div>
        {(contacts.length > 0 || today.talkTo) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[0.875rem] font-bold text-[#3F292B]">
              {today.talkTo ? `you said you’d talk to ${today.talkTo}.` : 'your people:'}
            </span>
            {contacts.map((c) => (
              <a
                key={c.id}
                href={buildContactLink(c, 'results came out today — could we talk for a bit?')}
                target={c.channel === 'whatsapp' ? '_blank' : undefined}
                rel="noopener noreferrer"
                className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1 text-[0.75rem] font-bold"
              >
                message {c.name}
              </a>
            ))}
          </div>
        )}
      </section>
    );
  }

  if (prep) {
    const d = results.daysUntil(prep.dateKey);
    return (
      <section aria-label="results day prep" className="neo-card bg-[#9ABCD7]/35 p-5 space-y-3">
        <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="shield" size={22} />
          {prep.eventTitle} in {d} day{d === 1 ? '' : 's'} — a little calm prep
        </h2>
        <label className="block space-y-1">
          <span className="text-[0.8125rem] font-bold text-[#3F292B]">if it doesn’t go as hoped, I will…</span>
          <textarea
            value={planB}
            onChange={(e) => setPlanB(e.target.value.slice(0, 600))}
            rows={2}
            placeholder="e.g. take the evening off, then look at re-attempt / improvement options with my mentor"
            className="neo-input w-full px-3 py-2 bg-white text-[0.875rem]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[0.8125rem] font-bold text-[#3F292B]">who I’ll talk to</span>
          <input
            value={talkTo}
            onChange={(e) => setTalkTo(e.target.value.slice(0, 80))}
            placeholder="e.g. my sister"
            className="neo-input w-full min-h-[40px] px-3 bg-white text-[0.875rem]"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[0.8125rem] font-bold text-[#3F292B]">a message to future-you on results day</span>
          <textarea
            value={futureNote}
            onChange={(e) => setFutureNote(e.target.value.slice(0, 600))}
            rows={2}
            placeholder="e.g. you studied through a fever. that counts no matter what."
            className="neo-input w-full px-3 py-2 bg-white text-[0.875rem]"
          />
        </label>
        <button
          type="button"
          onClick={async () => {
            await results.saveRecord(
              { id: prep.id, title: prep.eventTitle, dateKey: prep.dateKey },
              { planB, talkTo, futureNote }
            );
            setSaved(true);
            window.setTimeout(() => setSaved(false), 1500);
          }}
          className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.8125rem] font-bold cursor-pointer"
        >
          {saved ? 'saved privately ✓' : 'save'}
        </button>
      </section>
    );
  }

  if (after || reply) {
    return (
      <section aria-label="results check-in" className="neo-card bg-[#FFFDD0] p-5 space-y-3">
        <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="shield" size={22} />
          {reply ? 'thanks for telling me' : `how did ${after?.eventTitle ?? 'it'} go?`}
        </h2>
        <p className="text-[0.8125rem] font-medium text-[#3F292B]/70">no need to share marks. totally optional.</p>
        {reply ? (
          <div className="space-y-2">
            <p className="text-[0.9375rem] font-bold text-[#3F292B]">{OUTCOME_REPLIES[reply]}</p>
            {reply === 'hard' && (
              <button type="button" onClick={onOpenHelpNow} className="neo-btn bg-[#670626] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer">
                talk to someone
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['good', '🙂 went well'],
                ['mixed', '😐 mixed'],
                ['hard', '😔 hard'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setReply(k);
                  if (after) {
                    void results.saveRecord({ id: after.id, title: after.eventTitle, dateKey: after.dateKey }, { outcome: k });
                  }
                }}
                className="neo-pill bg-white px-3 py-1.5 text-[0.875rem] font-bold cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>
    );
  }

  return null;
};
