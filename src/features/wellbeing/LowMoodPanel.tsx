import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import { MOOD_FACES, MOOD_TAGS, type MoodTag, type MoodValue } from '../../types';
import { WHO5_LOW_SCORE, WHO5_OPTIONS, WHO5_QUESTIONS, type useLowMood } from './useLowMood';

interface LowMoodPanelProps {
  lowMood: ReturnType<typeof useLowMood>;
  supportToggleActive: boolean;
  onOpenHelpNow: () => void;
  onAddGoodThingAsTask: (title: string) => Promise<void>;
  onGoodThingDone: () => void;
  onOpenEffortReceipts: () => void;
}

const GOOD_THING_IDEAS = ['🚶 short walk', '🎵 one favourite song', '📞 call a friend', '🍳 cook something', '🌇 sit outside', '🎨 doodle'];

export const LowMoodPanel: React.FC<LowMoodPanelProps> = ({
  lowMood,
  supportToggleActive,
  onOpenHelpNow,
  onAddGoodThingAsTask,
  onGoodThingDone,
  onOpenEffortReceipts,
}) => {
  const [mood, setMood] = useState<MoodValue | null>(null);
  const [note, setNote] = useState('');
  const [tags, setTags] = useState<MoodTag[]>([]);
  const [saving, setSaving] = useState(false);
  const [thingText, setThingText] = useState('');
  const [who5Open, setWho5Open] = useState(false);
  const [who5Answers, setWho5Answers] = useState<number[]>([]);
  const [who5Result, setWho5Result] = useState<number | null>(null);
  const [addedTask, setAddedTask] = useState<string | null>(null);

  useEffect(() => {
    if (lowMood.todayCheckIn) {
      setMood(lowMood.todayCheckIn.mood);
      setNote(lowMood.todayCheckIn.note ?? '');
      setTags(lowMood.todayCheckIn.tags);
    }
  }, [lowMood.todayCheckIn]);

  if (!lowMood.lowMoodEnabled) {
    return (
      <section className="neo-card bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="sun-cloud" size={24} />
            <span>low mood &amp; stress</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
            One-tap mood check-ins, gentle mode, small good things, and an optional wellbeing check.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void lowMood.saveConfig({ manualEnabled: true })}
          className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2.5 shrink-0 cursor-pointer"
        >
          turn on mood support
        </button>
      </section>
    );
  }

  const saveCheckIn = async () => {
    if (!mood) return;
    setSaving(true);
    try {
      await lowMood.saveCheckIn(mood, note, tags);
    } finally {
      setSaving(false);
    }
  };

  const submitWho5 = async () => {
    if (who5Answers.length !== 5 || who5Answers.some((a) => a === undefined)) return;
    const score = await lowMood.saveWho5(who5Answers);
    setWho5Result(score);
    setWho5Answers([]);
  };

  const isLowToday = (lowMood.todayCheckIn?.mood ?? 5) <= 2;
  const filledDays = lowMood.trend.filter((d) => d.mood !== null).length;

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="sun-cloud" size={24} />
            <span>low mood &amp; stress</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-1">private to you. no streaks, no scores to chase.</p>
        </div>
        {!supportToggleActive && lowMood.config.manualEnabled && (
          <button
            type="button"
            onClick={() => void lowMood.saveConfig({ manualEnabled: false })}
            className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
          >
            turn off
          </button>
        )}
      </div>

      {lowMood.suggestGentle && (
        <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FFBDC5]/50 p-4 space-y-2">
          <p className="font-bold text-[0.9375rem] text-[#3F292B]">
            the last few days have felt heavy. want to try gentle mode for a while?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void lowMood.saveConfig({ gentleMode: true })}
              className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3.5 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
            >
              yes, turn it on
            </button>
            <button
              type="button"
              onClick={lowMood.dismissGentleSuggestion}
              className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
            >
              not now
            </button>
          </div>
        </div>
      )}

      {/* Check-in */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-4 space-y-3">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B]">
          {lowMood.todayCheckIn ? 'today’s check-in (you can change it)' : 'how are you today?'}
        </h3>
        <div className="flex gap-2" role="group" aria-label="mood">
          {([1, 2, 3, 4, 5] as MoodValue[]).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mood === m}
              onClick={() => setMood(m)}
              className={`w-12 h-12 rounded-[14px] border-2 border-[#3F292B] text-[1.5rem] cursor-pointer ${
                mood === m ? 'bg-[#CDBDFF] shadow-[2px_2px_0_#3F292B]' : 'bg-white'
              }`}
            >
              {MOOD_FACES[m]}
            </button>
          ))}
        </div>
        {mood && (
          <>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tags.includes(t)}
                  onClick={() => setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))}
                  className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ${
                    tags.includes(t) ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, 280))}
                placeholder="optional note, just for you"
                className="neo-input flex-1 min-h-[44px] px-3 bg-white text-[0.9375rem]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveCheckIn()}
                className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'saving…' : 'save'}
              </button>
            </div>
          </>
        )}
        {isLowToday && (
          <p className="text-[0.875rem] font-medium text-[#3F292B]">
            sorry today’s rough. maybe one small good thing below? and{' '}
            <button type="button" onClick={onOpenHelpNow} className="underline font-bold cursor-pointer">
              help now
            </button>{' '}
            is always here.
          </p>
        )}
      </div>

      {/* Trend */}
      <div className="space-y-2">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B]">last 4 weeks</h3>
        {filledDays < 3 ? (
          <p className="text-[0.875rem] font-medium text-[#3F292B]/70">check in on a few days and your private trend shows up here.</p>
        ) : (
          <div className="flex items-end gap-[3px] h-24 border-b-2 border-[#3F292B] pb-0.5" aria-label="mood over the last 28 days">
            {lowMood.trend.map((d) => (
              <div
                key={d.key}
                title={d.mood ? `${d.key}: ${MOOD_FACES[d.mood as MoodValue]}` : `${d.key}: no check-in`}
                className="flex-1 rounded-t-[3px]"
                style={{
                  height: d.mood ? `${d.mood * 20}%` : '4%',
                  background: d.mood ? (d.mood <= 2 ? '#9ABCD7' : d.mood === 3 ? '#CAD183' : '#CDBDFF') : '#3F292B22',
                }}
              />
            ))}
          </div>
        )}
        {lowMood.tagInsight.length > 0 && (
          <p className="text-[0.875rem] font-medium text-[#3F292B]">
            <Emoji name="bulb" size={16} /> on your low days, the tags that show up most:{' '}
            <b>{lowMood.tagInsight.map((t) => `${t.tag} (${t.count})`).join(', ')}</b>. worth being extra gentle with those.
          </p>
        )}
        {lowMood.hasMoreCheckIns && (
          <div className="pt-1">
            <button
              type="button"
              onClick={lowMood.loadMoreCheckIns}
              className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 font-mono-label text-[0.75rem] font-bold cursor-pointer"
            >
              load older check-ins
            </button>
          </div>
        )}
      </div>

      {/* Gentle mode */}
      <label className="flex items-start justify-between gap-3 rounded-[16px] border-2 border-[#3F292B] bg-[#CAD183]/40 p-3.5 cursor-pointer">
        <span>
          <span className="block font-bold text-[0.9375rem] text-[#3F292B]">gentle mode</span>
          <span className="block text-[0.8125rem] text-[#3F292B]/70 font-medium">
            hides streaks &amp; XP, keeps only urgent reminders in a chill tone, shows one small step at a time, and swaps
            “overdue” wording for kinder words.
          </span>
        </span>
        <input
          type="checkbox"
          checked={lowMood.config.gentleMode}
          onChange={(e) => void lowMood.saveConfig({ gentleMode: e.target.checked })}
          className="w-5 h-5 mt-1 accent-[#3F292B] cursor-pointer"
        />
      </label>

      {/* Small good things */}
      <div className="space-y-2.5">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="seedling" size={18} />
          <span>small good things</span>
        </h3>
        <p className="text-[0.8125rem] text-[#3F292B]/70 font-medium">
          tiny things that lift you a little. on low days, pick one and make it a task.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {GOOD_THING_IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => void lowMood.addGoodThing(idea.slice(idea.indexOf(' ') + 1), idea.split(' ')[0])}
              className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
            >
              + {idea}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lowMood.addGoodThing(thingText, '🌼');
            setThingText('');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={thingText}
            onChange={(e) => setThingText(e.target.value.slice(0, 80))}
            placeholder="add your own"
            className="neo-input flex-1 min-h-[44px] px-3 bg-white text-[0.875rem]"
          />
          <button type="submit" className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3.5 py-2 text-[0.8125rem] font-bold cursor-pointer">
            add
          </button>
        </form>
        {lowMood.goodThings.length > 0 && (
          <ul className="space-y-1.5">
            {lowMood.goodThings.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[#3F292B] bg-white px-3 py-2">
                <span className="font-bold text-[0.9375rem] text-[#3F292B]">
                  {g.emoji} {g.title}
                  {g.timesDone > 0 && <span className="ml-1.5 font-mono-label text-[0.6875rem] text-[#3F292B]/60">done {g.timesDone}×</span>}
                </span>
                <span className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await onAddGoodThingAsTask(`${g.emoji} ${g.title}`);
                      setAddedTask(g.id);
                      window.setTimeout(() => setAddedTask(null), 1500);
                    }}
                    className="neo-pill bg-[#FEFFAF] px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
                  >
                    {addedTask === g.id ? 'added ✓' : 'make it a task'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void lowMood.markGoodThingDone(g);
                      onGoodThingDone();
                    }}
                    className="neo-pill bg-[#CAD183] px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
                  >
                    did it
                  </button>
                  <button
                    type="button"
                    aria-label={`remove ${g.title}`}
                    onClick={() => void lowMood.deleteGoodThing(g.id)}
                    className="neo-pill bg-white px-2 py-1 text-[0.75rem] font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* WHO-5 */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#9ABCD7]/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
            <Emoji name="memo" size={18} />
            <span>wellbeing check (WHO-5)</span>
          </h3>
          <span className="neo-pill bg-white px-2 py-0.5 text-[0.6875rem] font-bold">not a diagnosis</span>
        </div>
        {lowMood.who5LowTwice && (
          <div className="rounded-[12px] border-2 border-[#3F292B] bg-white p-3 space-y-2">
            <p className="text-[0.875rem] font-bold text-[#3F292B]">
              your last two checks were on the lower side. talking to someone can really help — a counsellor, a friend, or a
              helpline.
            </p>
            <button
              type="button"
              onClick={onOpenHelpNow}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
            >
              see support options
            </button>
          </div>
        )}
        {who5Result !== null && (
          <p className="text-[0.9375rem] font-bold text-[#3F292B]">
            saved privately. score {who5Result}/25.{' '}
            {who5Result <= WHO5_LOW_SCORE ? 'things seem hard lately — be kind to yourself, and reach out if you can.' : 'thanks for checking in with yourself.'}
          </p>
        )}
        {!who5Open ? (
          lowMood.who5Due ? (
            <button
              type="button"
              onClick={() => {
                setWho5Open(true);
                setWho5Result(null);
              }}
              className="neo-btn bg-white text-[#3F292B] px-3.5 py-2 text-[0.8125rem] font-bold cursor-pointer"
            >
              take the 1-minute check
            </button>
          ) : (
            <p className="text-[0.8125rem] font-medium text-[#3F292B]/70">next check opens 2 weeks after your last one.</p>
          )
        ) : (
          <div className="space-y-3">
            <p className="text-[0.8125rem] font-medium text-[#3F292B]/75">over the last two weeks…</p>
            {WHO5_QUESTIONS.map((q, qi) => (
              <fieldset key={q} className="space-y-1.5">
                <legend className="font-bold text-[0.875rem] text-[#3F292B]">{q}</legend>
                <div className="flex flex-wrap gap-1">
                  {WHO5_OPTIONS.map((o) => (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={who5Answers[qi] === o.value}
                      onClick={() =>
                        setWho5Answers((prev) => {
                          const next = [...prev];
                          next[qi] = o.value;
                          return next;
                        })
                      }
                      className={`neo-pill px-2 py-1 text-[0.6875rem] font-bold cursor-pointer ${
                        who5Answers[qi] === o.value ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={who5Answers.filter((a) => a !== undefined).length !== 5}
                onClick={async () => {
                  await submitWho5();
                  setWho5Open(false);
                }}
                className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-50"
              >
                save privately
              </button>
              <button
                type="button"
                onClick={() => setWho5Open(false)}
                className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
              >
                cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onOpenEffortReceipts}
          className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Emoji name="scroll" size={18} />I feel like I did nothing
        </button>
        <label className="inline-flex items-center gap-2 text-[0.8125rem] font-bold text-[#3F292B] cursor-pointer">
          <input
            type="checkbox"
            checked={lowMood.config.includeWellbeingInLore}
            onChange={(e) => void lowMood.saveConfig({ includeWellbeingInLore: e.target.checked })}
            className="w-4 h-4 accent-[#3F292B]"
          />
          include mood &amp; calm tools in my Lore Drop (off by default)
        </label>
      </div>
    </section>
  );
};
