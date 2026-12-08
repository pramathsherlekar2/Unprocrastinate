import React, { useEffect, useRef, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { SocialMessageTemplate, SocialPracticeScenario } from '../../types';
import { QUIET_ROOM_PRESETS, type PracticeMessage, type useSocialSupport } from './useSocialSupport';

interface SocialSupportPanelProps {
  social: ReturnType<typeof useSocialSupport>;
  supportToggleActive: boolean;
}

const SCENARIOS: Array<{ id: SocialPracticeScenario; emoji: string; label: string; opener: string }> = [
  { id: 'teacher_doubt', emoji: '🙋', label: 'ask a teacher a doubt', opener: 'Start by saying hi and asking your question.' },
  { id: 'project_group', emoji: '👥', label: 'talk to my project group', opener: 'Start by introducing yourself or suggesting how to split work.' },
  { id: 'class_present', emoji: '🎤', label: 'open a class presentation', opener: 'Start with your first line, like you would in class.' },
  { id: 'ask_notes', emoji: '📝', label: 'ask a classmate for notes', opener: 'Start however feels natural — there’s no wrong way.' },
];

const TEMPLATES: SocialMessageTemplate[] = [
  {
    id: 'extension',
    label: 'ask for an extension',
    emoji: '⏳',
    body:
      'Hi Professor [name], I’m [your name] from [course/section]. I’m having trouble finishing [assignment] by [date] because [short reason]. Would it be possible to have until [new date]? I’ve already finished [what’s done]. Thank you for considering it.',
  },
  {
    id: 'missed-class',
    label: 'I missed class',
    emoji: '🗓️',
    body:
      'Hi Professor [name], I missed class on [date] and want to make sure I keep up. Is there anything beyond the posted slides I should review? Thank you!',
  },
  {
    id: 'ask-notes',
    label: 'ask for notes',
    emoji: '📒',
    body: 'hey! I missed [subject] on [day] — would you be okay sharing your notes? happy to send you mine whenever you need them 🙂',
  },
  {
    id: 'join-group',
    label: 'join a project group',
    emoji: '🤝',
    body: 'hi! I’m [name] from [class]. I don’t have a group for [project] yet — do you have space for one more? I’m good at [skill].',
  },
  {
    id: 'split-work',
    label: 'split group work',
    emoji: '🧩',
    body:
      'hey team! to keep things simple, how about: [name] — research, [name] — slides, [name] — writing, me — [part]. we could check in on [day]. does that work for everyone?',
  },
  {
    id: 'decline',
    label: 'say no kindly',
    emoji: '🌙',
    body: 'thank you so much for inviting me! I can’t make it this time, but I’d love to join next time 💛',
  },
];

const STEP_IDEAS = [
  'say hi to one person before class starts',
  'ask one question in class or office hours',
  'sit with a classmate at lunch once',
  'reply to the group chat with one idea',
  'join one club meeting, even for 10 minutes',
  'message an old friend just to check in',
];

export const SocialSupportPanel: React.FC<SocialSupportPanelProps> = ({ social, supportToggleActive }) => {
  const [scenario, setScenario] = useState<SocialPracticeScenario | null>(null);
  const [customContext, setCustomContext] = useState('');
  const [messages, setMessages] = useState<PracticeMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [stepText, setStepText] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setStepText(social.weekStep?.text ?? '');
  }, [social.weekStep?.text]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, feedback]);

  if (!social.socialEnabled) {
    return (
      <section className="neo-card bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="hug" size={24} />
            <span>social support</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
            Practise tricky conversations with Sidekick, ready-made messages, quiet study rooms, and one tiny
            social step a week.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void social.saveConfig(true)}
          className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2.5 shrink-0 cursor-pointer"
        >
          turn on social support
        </button>
      </section>
    );
  }

  const resetPractice = () => {
    setScenario(null);
    setMessages([]);
    setDraft('');
    setFeedback(null);
    setPracticeError(null);
    setCustomContext('');
  };

  const sendTurn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scenario || !draft.trim() || thinking) return;
    const next: PracticeMessage[] = [...messages, { role: 'user', text: draft.trim().slice(0, 2000) }];
    setMessages(next);
    setDraft('');
    setThinking(true);
    setPracticeError(null);
    try {
      const reply = await social.callPractice(scenario, 'turn', next, customContext);
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
    } catch (err) {
      setPracticeError(err instanceof Error ? err.message : 'Practice partner is busy right now.');
    } finally {
      setThinking(false);
    }
  };

  const askFeedback = async () => {
    if (!scenario || thinking) return;
    setThinking(true);
    setPracticeError(null);
    try {
      setFeedback(await social.callPractice(scenario, 'feedback', messages, customContext));
    } catch (err) {
      setPracticeError(err instanceof Error ? err.message : 'Could not get feedback right now.');
    } finally {
      setThinking(false);
    }
  };

  const copyTemplate = async (t: SocialMessageTemplate) => {
    try {
      await navigator.clipboard.writeText(t.body);
      setCopiedId(t.id);
      window.setTimeout(() => setCopiedId(null), 1400);
    } catch {
      setCopiedId(null);
    }
  };

  const activeScenario = SCENARIOS.find((s) => s.id === scenario);

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="hug" size={24} />
            <span>social support</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-1">
            low-pressure practice, at your pace. nothing here is shared with anyone.
          </p>
        </div>
        {!supportToggleActive && social.config.manualEnabled && (
          <button
            type="button"
            onClick={() => void social.saveConfig(false)}
            className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
          >
            turn off
          </button>
        )}
      </div>

      {/* Practice conversations */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
            <Emoji name="speech" size={18} />
            <span>practice a conversation</span>
          </h3>
          {scenario && (
            <button
              type="button"
              onClick={resetPractice}
              className="text-[0.8125rem] font-bold underline text-[#3F292B] cursor-pointer"
            >
              start over
            </button>
          )}
        </div>

        {!scenario ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScenario(s.id)}
                  className="neo-card-sm bg-white px-3 py-2.5 text-left font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-2 cursor-pointer hover:bg-[#CDBDFF]"
                >
                  <Emoji emoji={s.emoji} size={22} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
            <input
              type="text"
              value={customContext}
              onChange={(e) => setCustomContext(e.target.value.slice(0, 400))}
              placeholder="optional: add details, e.g. “it’s about the chemistry lab report”"
              className="neo-input w-full min-h-[44px] px-3 bg-white text-[0.9375rem]"
            />
          </>
        ) : (
          <div className="space-y-2.5">
            <p className="text-[0.875rem] font-bold text-[#3F292B]">
              {activeScenario?.emoji} {activeScenario?.label} — {activeScenario?.opener}
            </p>
            <div className="max-h-[320px] overflow-y-auto space-y-2 pr-1" aria-live="polite">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] rounded-[14px] border-2 border-[#3F292B] px-3 py-2 text-[0.9375rem] whitespace-pre-wrap ${
                    m.role === 'user' ? 'ml-auto bg-[#CDBDFF]' : 'bg-white'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {thinking && <p className="text-[0.8125rem] font-bold text-[#3F292B]/70">thinking…</p>}
              {feedback && (
                <div className="rounded-[14px] border-2 border-[#3F292B] bg-[#CAD183]/60 px-3 py-2.5 text-[0.9375rem] whitespace-pre-wrap">
                  <p className="font-mono-label text-[0.75rem] font-semibold mb-1">how it went</p>
                  {feedback}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
            {practiceError && (
              <p className="text-[0.875rem] font-bold text-[#670626]">{practiceError}</p>
            )}
            <form onSubmit={sendTurn} className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="type what you'd say…"
                maxLength={2000}
                className="neo-input flex-1 min-h-[44px] px-3 bg-white text-[0.9375rem]"
              />
              <button
                type="submit"
                disabled={thinking || !draft.trim()}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60"
              >
                send
              </button>
            </form>
            {messages.some((m) => m.role === 'user') && !feedback && (
              <button
                type="button"
                onClick={() => void askFeedback()}
                disabled={thinking}
                className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-60"
              >
                I’m done — how did I do?
              </button>
            )}
          </div>
        )}
      </div>

      {/* Ready-made messages */}
      <div className="space-y-2.5">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="envelope" size={18} />
          <span>ready-made messages</span>
        </h3>
        <p className="text-[0.8125rem] text-[#3F292B]/70 font-medium">copy, fill in the [brackets], send from your own app.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TEMPLATES.map((t) => (
            <div key={t.id} className="neo-card-sm bg-[#FFFDD0] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-1.5">
                  <Emoji emoji={t.emoji} size={18} />
                  {t.label}
                </span>
                <button
                  type="button"
                  onClick={() => void copyTemplate(t)}
                  className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
                >
                  {copiedId === t.id ? 'copied ✓' : 'copy'}
                </button>
              </div>
              <p className="text-[0.8125rem] text-[#3F292B]/80 leading-snug">{t.body}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Quiet study rooms */}
      <div className="space-y-2.5" id="quiet-rooms">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="books" size={18} />
          <span>quiet study rooms</span>
        </h3>
        <p className="text-[0.8125rem] text-[#3F292B]/70 font-medium">
          study alongside others — no chat, no cameras, no names. only a rough count of who’s in the room.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {QUIET_ROOM_PRESETS.map((preset) => {
            const live = social.rooms[preset.id];
            const joined = social.joinedRoom === preset.id;
            const count = live?.activeCount ?? 0;
            return (
              <div
                key={preset.id}
                className={`neo-card-sm p-3 space-y-2 ${joined ? 'bg-[#CAD183]' : 'bg-white'}`}
              >
                <p className="font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-1.5">
                  <Emoji emoji={preset.emoji} size={20} />
                  {preset.label}
                </p>
                <p className="text-[0.75rem] text-[#3F292B]/70 font-medium">{preset.vibe}</p>
                <p className="text-[0.8125rem] font-bold text-[#004F49] inline-flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#004F49]" />
                  {count === 0 ? 'empty — be the first' : `about ${count} studying`}
                </p>
                <button
                  type="button"
                  disabled={social.roomBusy}
                  onClick={() => void (joined ? social.leaveRoom() : social.joinRoom(preset.id))}
                  className={`neo-btn w-full px-3 py-2 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-60 ${
                    joined ? 'bg-white text-[#3F292B]' : 'bg-[#3F292B] text-[#FFFDD0]'
                  }`}
                >
                  {joined ? 'leave room' : 'join quietly'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weekly social step */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#9ABCD7]/40 p-4 space-y-3">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="seedling" size={18} />
          <span>one small step this week</span>
        </h3>
        {social.weekStep?.status === 'done' ? (
          <p className="text-[0.9375rem] font-bold text-[#3F292B]">
            you did it: “{social.weekStep.text}” 🌱 that counts.
          </p>
        ) : social.weekStep?.status === 'skipped' ? (
          <p className="text-[0.9375rem] font-medium text-[#3F292B]">
            skipped this week — totally fine. a new week starts Monday.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {STEP_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setStepText(idea)}
                  className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
                >
                  {idea}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={stepText}
                onChange={(e) => setStepText(e.target.value.slice(0, 180))}
                placeholder="or write your own tiny step"
                className="neo-input flex-1 min-h-[44px] px-3 bg-white text-[0.9375rem]"
              />
              <button
                type="button"
                disabled={!stepText.trim()}
                onClick={() => void social.saveWeekStep(stepText, 'active')}
                className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] font-bold cursor-pointer disabled:opacity-60"
              >
                {social.weekStep ? 'update' : 'set step'}
              </button>
            </div>
            {social.weekStep && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void social.saveWeekStep(social.weekStep!.text, 'done')}
                  className="neo-pill bg-[#CAD183] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
                >
                  I did it ✓
                </button>
                <button
                  type="button"
                  onClick={() => void social.saveWeekStep(social.weekStep!.text, 'skipped')}
                  className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
                >
                  not this week
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <p className="text-[0.8125rem] text-[#3F292B]/70 font-medium inline-flex items-start gap-1.5">
        <Emoji name="bulb" size={16} />
        <span>
          group project? open the task and add roles (who does what) so nobody has to chase anyone in the
          group chat.
        </span>
      </p>
    </section>
  );
};
