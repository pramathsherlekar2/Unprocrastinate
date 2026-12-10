import React, { useEffect, useRef, useState } from 'react';
import { Send, X } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { Emoji } from '../../components/Emoji';
import type { StudyDifficulty, StudySubject } from '../../types';
import { getWeakTopicsForSubject, type useStudyLab } from './useStudyLab';

type MaterialKind = 'flashcards' | 'quiz' | 'practice' | 'notes' | 'mock_test';

interface BuildPlan {
  kind: MaterialKind;
  unitTitle: string;
  topicTitle: string;
  difficulty: StudyDifficulty;
  count: number;
  durationMinutes: number;
  customInstructions: string;
  summary: string;
}

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  plan?: BuildPlan | null;
}

interface StudyBuilderChatProps {
  isOpen: boolean;
  subject: StudySubject;
  studyLab: ReturnType<typeof useStudyLab>;
  onClose: () => void;
  /** Called after material is created so the view can open the right tab. */
  onCreated: (kind: MaterialKind) => void;
}

const KIND_LABEL: Record<MaterialKind, string> = {
  flashcards: 'flashcards',
  quiz: 'MCQ quiz',
  practice: '2/5/10-mark practice',
  notes: 'cheat sheet',
  mock_test: 'mock test',
};

const STARTERS = [
  '20 hard MCQs with explanations',
  'flashcards only for formulas',
  '1-page cheat sheet in simple English',
  '60-min mock test like our mid-sem paper',
];

export const StudyBuilderChat: React.FC<StudyBuilderChatProps> = ({
  isOpen,
  subject,
  studyLab,
  onClose,
  onCreated,
}) => {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState('');
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastPlan, setLastPlan] = useState<BuildPlan | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Fresh chat per subject.
  useEffect(() => {
    setMessages([]);
    setLastPlan(null);
    setError(null);
  }, [subject.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinking]);

  if (!isOpen) return null;

  const generating = studyLab.busyAction !== null;

  const send = async (text: string) => {
    const clean = text.trim().slice(0, 1000);
    if (!clean || thinking) return;
    const next: ChatMsg[] = [...messages, { role: 'user', text: clean }];
    setMessages(next);
    setDraft('');
    setError(null);
    setThinking(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Please sign in again.');
      const idToken = await user.getIdToken();
      // Give the model the last plan so "make it easier" / "add 5 more" refine it.
      const history = next.map((m) => ({
        role: m.role,
        text: (m.plan ? `${m.text}\n[plan: ${m.plan.summary}; ${m.plan.customInstructions}]` : m.text).slice(0, 1000),
      }));
      const res = await fetch('/api/study-lab/curate-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          subjectName: subject.name.slice(0, 160),
          units: subject.units.slice(0, 20).map((u) => ({
            title: u.title.slice(0, 160),
            topics: u.topics.slice(0, 25).map((t) => t.title.slice(0, 160)),
          })),
          weakTopics: getWeakTopicsForSubject(subject)
            .map((w) => w.topicTitle.slice(0, 160))
            .slice(0, 15),
          messages: history.slice(-20),
        }),
      });
      const data = (await res.json()) as { ready?: boolean; reply?: string; plan?: BuildPlan | null; error?: string };
      if (!res.ok) throw new Error(data.error || 'The study builder is busy. Try again in a moment.');
      setMessages((m) => [...m, { role: 'assistant', text: data.reply || 'ok!', plan: data.ready ? data.plan ?? null : null }]);
      if (data.ready && data.plan) setLastPlan(data.plan);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setThinking(false);
    }
  };

  const generate = async (plan: BuildPlan) => {
    const unit = subject.units.find((u) => u.title === plan.unitTitle) ?? null;
    const topicUnit =
      unit ?? (plan.topicTitle ? subject.units.find((u) => u.topics.some((t) => t.title === plan.topicTitle)) ?? null : null);
    const topic = plan.topicTitle ? topicUnit?.topics.find((t) => t.title === plan.topicTitle) ?? null : null;
    const scopeUnit = topicUnit ?? subject.units[0];
    // Whole subject (no unit picked): mention it so the model covers the full syllabus.
    const wholeSubjectNote =
      !unit && !topic && plan.kind !== 'mock_test'
        ? ` Cover the whole subject: ${subject.units.map((u) => u.title).join(', ')}.`
        : '';
    const id = await studyLab.generateMaterial({
      kind: plan.kind,
      subject,
      unitId: scopeUnit?.id || '',
      topicId: topic?.id ?? null,
      difficulty: plan.difficulty,
      focusWeakTopics: plan.kind === 'mock_test',
      durationMinutes: plan.durationMinutes,
      count: plan.kind === 'notes' ? undefined : plan.count,
      customInstructions: `${plan.customInstructions}${wholeSubjectNote}`.slice(0, 1000),
    });
    if (id) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: `done ✓ your ${KIND_LABEL[plan.kind]} is saved in study lab. want changes? just say "make it easier", "add 5 more on …" or "explain in Hindi".`,
        },
      ]);
      onCreated(plan.kind);
    } else {
      setError(studyLab.error || "Couldn't generate that right now. Try again.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#3F292B]/50 flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="build study material with chat"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-[#FFFDD0] border-2 border-[#3F292B] w-full md:w-[440px] h-[86dvh] md:h-full rounded-t-[24px] md:rounded-none md:rounded-l-[24px] shadow-[-4px_0_0_#3F292B] flex flex-col">
        <div className="flex items-start justify-between gap-3 p-4 border-b-2 border-[#3F292B]">
          <div className="min-w-0">
            <h2 className="font-display text-[1.25rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji emoji="✨" size={22} /> build with chat
            </h2>
            <p className="font-mono-label text-[0.75rem] text-[#3F292B]/70 truncate">{subject.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close chat"
            className="w-11 h-11 shrink-0 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-[0.9375rem] font-semibold text-[#3F292B]">
                tell me exactly what you need — topics, how many, how hard, exam style, language. I&apos;ll make flashcards,
                a quiz, 2/5/10-mark practice, a cheat sheet or a mock test.
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => void send(s)}
                    className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer hover:bg-[#FEFFAF]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-[16px] border-2 border-[#3F292B] px-3.5 py-2.5 text-[0.9375rem] font-medium whitespace-pre-wrap break-words ${
                  m.role === 'user' ? 'bg-[#CDBDFF] text-[#3F292B]' : 'bg-white text-[#3F292B]'
                }`}
              >
                {m.text}
                {m.plan && (
                  <div className="mt-2.5 rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] p-3 space-y-2">
                    <p className="font-mono-label text-[0.6875rem] uppercase tracking-wider">I&apos;ll make</p>
                    <p className="font-bold text-[0.9375rem]">
                      {m.plan.summary || `${m.plan.count} ${KIND_LABEL[m.plan.kind]}`}
                    </p>
                    <p className="text-[0.75rem] font-semibold opacity-80">
                      {KIND_LABEL[m.plan.kind]} · {m.plan.difficulty}
                      {m.plan.kind !== 'notes' ? ` · ${m.plan.count} items` : ''}
                      {m.plan.kind === 'mock_test' ? ` · ${m.plan.durationMinutes} min` : ''}
                      {m.plan.topicTitle ? ` · ${m.plan.topicTitle}` : m.plan.unitTitle ? ` · ${m.plan.unitTitle}` : ' · whole subject'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => void generate(m.plan!)}
                        className="neo-btn bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {generating ? 'making it…' : 'generate'}
                      </button>
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => setDraft('change: ')}
                        className="neo-btn bg-white text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] font-bold cursor-pointer disabled:opacity-50"
                      >
                        change something
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {thinking && (
            <p className="text-[0.875rem] font-semibold text-[#3F292B]/70 motion-safe:animate-pulse">thinking…</p>
          )}
          {error && (
            <p role="alert" className="rounded-[12px] border-2 border-[#3F292B] bg-[#FFBDC5] px-3 py-2 text-[0.875rem] font-bold text-[#670626]">
              {error}
            </p>
          )}
        </div>

        <form
          className="p-3 border-t-2 border-[#3F292B] flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 1000))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            rows={2}
            placeholder={lastPlan ? 'e.g. make it easier · add 5 more on queues' : 'e.g. 15 MCQs on unit 2, GATE style'}
            aria-label="describe what to make"
            className="neo-input flex-1 resize-none bg-white px-3 py-2 text-[0.9375rem] text-[#3F292B]"
          />
          <button
            type="submit"
            disabled={!draft.trim() || thinking}
            aria-label="send"
            className="neo-btn w-12 h-12 shrink-0 bg-[#670626] text-[#FFFDD0] flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};
