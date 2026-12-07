import React, { useState } from 'react';
import { Check, Pin, Plus, Shuffle, Trash2 } from 'lucide-react';
import type {
  AffirmationPackId,
  DailyAffirmation,
  ManifestGoal,
  ScriptingEntry,
} from '../../types';
import { AFFIRMATION_PACKS, SCRIPTING_PROMPTS } from './manifestPacks';

interface DailyAffirmationsPanelProps {
  affirmations: DailyAffirmation[];
  morningAffirmation: DailyAffirmation | null;
  todayKey: string;
  onAddAffirmation: (input: {
    text: string;
    pack: AffirmationPackId;
    pinned?: boolean;
  }) => Promise<string | null>;
  onTogglePinned: (aff: DailyAffirmation) => Promise<void>;
  onCheckInToday: (aff: DailyAffirmation) => Promise<void>;
  onDeleteAffirmation: (id: string) => Promise<void>;
}

export const DailyAffirmationsPanel: React.FC<DailyAffirmationsPanelProps> = ({
  affirmations,
  morningAffirmation,
  todayKey,
  onAddAffirmation,
  onTogglePinned,
  onCheckInToday,
  onDeleteAffirmation,
}) => {
  const [customText, setCustomText] = useState('');
  const [activePackTab, setActivePackTab] = useState<'exams' | 'confidence' | 'career'>('exams');
  const [manualIndex, setManualIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const displayedMorning =
    manualIndex !== null && affirmations.length > 0
      ? affirmations[manualIndex % affirmations.length]
      : morningAffirmation;

  const isCheckedToday = displayedMorning?.lastCheckedDateKey === todayKey;

  const handleAddCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customText.trim()) return;
    setSaving(true);
    try {
      await onAddAffirmation({ text: customText.trim(), pack: 'custom', pinned: true });
      setCustomText('');
    } finally {
      setSaving(false);
    }
  };

  const selectedPack = AFFIRMATION_PACKS.find((p) => p.id === activePackTab) ?? AFFIRMATION_PACKS[0];
  const savedSet = new Set(affirmations.map((a) => a.text.toLowerCase()));

  return (
    <div className="space-y-6">
      {/* Morning Affirmation Hero Card */}
      <div className="neo-card p-6 bg-[#670626] text-[#FFFDD0] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-[11px]">
            🌅 morning affirmation card
          </span>
          {affirmations.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setManualIndex((prev) => ((prev ?? 0) + 1) % affirmations.length)
              }
              className="neo-pill bg-white/15 text-[#FFFDD0] border-[#FFFDD0]/50 px-3 py-1 inline-flex items-center gap-1 cursor-pointer hover:bg-white/25"
            >
              <Shuffle className="w-3 h-3" />
              <span>next</span>
            </button>
          )}
        </div>

        {displayedMorning ? (
          <>
            <p className="font-hand text-3xl sm:text-4xl font-bold leading-snug text-[#FFFDD0]">
              “{displayedMorning.text}”
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="font-mono-label text-[11px] text-[#FFBDC5]">
                pack: {displayedMorning.pack}
              </span>
              <button
                type="button"
                onClick={() => void onCheckInToday(displayedMorning)}
                className={`neo-pill px-4 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  isCheckedToday
                    ? 'bg-[#CAD183] text-[#3F292B]'
                    : 'bg-[#FFFDD0] text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isCheckedToday ? 'claimed today ✓' : 'claim for today'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2 py-2">
            <p className="text-lg font-extrabold text-[#FFFDD0]">
              no affirmations saved yet ✨ write one below or pick from a themed pack
            </p>
            <p className="text-xs text-[#FFBDC5]">
              your morning card updates automatically from the affirmations you save here.
            </p>
          </div>
        )}
      </div>

      {/* Write Your Own */}
      <form onSubmit={handleAddCustom} className="neo-card p-5 space-y-3 bg-white">
        <label className="font-mono-label text-xs font-bold text-[#3F292B] block">
          ✍️ write your own affirmation
        </label>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            maxLength={300}
            placeholder="e.g. i lock in calmly and finish what i start today."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
          />
          <button
            type="submit"
            disabled={saving || !customText.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>save</span>
          </button>
        </div>
      </form>

      {/* Themed Affirmation Packs */}
      <div className="neo-card p-5 space-y-4 bg-[#FFFDD0]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-extrabold text-[#3F292B]">📦 themed affirmation packs</h3>
            <p className="font-mono-label text-[11px] text-[#3F292B]/70">
              built-in starter packs you can save to your personal morning deck
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {AFFIRMATION_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => setActivePackTab(pack.id)}
                className={`neo-pill px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                  activePackTab === pack.id
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                {pack.emoji} {pack.label}
              </button>
            ))}
          </div>
        </div>

        <ul className="space-y-2">
          {selectedPack.items.map((line) => {
            const alreadySaved = savedSet.has(line.toLowerCase());
            return (
              <li
                key={line}
                className="rounded-2xl border-2 border-[#3F292B] bg-white px-4 py-3 flex items-center justify-between gap-3"
              >
                <span className="text-sm font-bold text-[#3F292B] leading-snug">{line}</span>
                <button
                  type="button"
                  disabled={alreadySaved}
                  onClick={() =>
                    void onAddAffirmation({
                      text: line,
                      pack: selectedPack.id,
                      pinned: true,
                    })
                  }
                  className={`neo-pill px-3 py-1 text-[11px] shrink-0 ${
                    alreadySaved
                      ? 'bg-[#CAD183] text-[#3F292B] cursor-default'
                      : 'bg-[#CDBDFF] text-[#3F292B] cursor-pointer hover:bg-[#FEFFAF]'
                  }`}
                >
                  {alreadySaved ? '✓ saved' : '+ add'}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Saved Affirmations List */}
      {affirmations.length > 0 && (
        <div className="neo-card p-5 space-y-3 bg-white">
          <h3 className="text-base font-extrabold text-[#3F292B]">
            🌅 your saved deck ({affirmations.length})
          </h3>
          <ul className="space-y-2">
            {affirmations.map((aff) => (
              <li
                key={aff.id}
                className="rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#3F292B] break-words">{aff.text}</p>
                  <p className="font-mono-label text-[10px] text-[#3F292B]/65 mt-0.5">
                    {aff.pack} {aff.pinned ? '· 📌 pinned for morning card' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onTogglePinned(aff)}
                    title={aff.pinned ? 'unpin' : 'pin for morning card'}
                    className={`w-8 h-8 rounded-lg border-2 border-[#3F292B] flex items-center justify-center cursor-pointer ${
                      aff.pinned ? 'bg-[#FEFFAF]' : 'bg-white'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteAffirmation(aff.id)}
                    aria-label="delete affirmation"
                    className="w-8 h-8 rounded-lg border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

interface ScriptingJournalPanelProps {
  scripts: ScriptingEntry[];
  goals: ManifestGoal[];
  onAddScript: (input: {
    prompt: string;
    body: string;
    goalId: string | null;
    goalTitle: string | null;
    emoji: string;
  }) => Promise<string | null>;
  onDeleteScript: (id: string) => Promise<void>;
}

export const ScriptingJournalPanel: React.FC<ScriptingJournalPanelProps> = ({
  scripts,
  goals,
  onAddScript,
  onDeleteScript,
}) => {
  const [selectedPromptIdx, setSelectedPromptIdx] = useState(0);
  const [goalId, setGoalId] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const activePrompt = SCRIPTING_PROMPTS[selectedPromptIdx] ?? SCRIPTING_PROMPTS[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const goal = goals.find((g) => g.id === goalId) ?? null;
    setSaving(true);
    try {
      await onAddScript({
        prompt: activePrompt.prompt,
        body: body.trim(),
        goalId: goal?.id ?? null,
        goalTitle: goal?.title ?? null,
        emoji: activePrompt.emoji,
      });
      setBody('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="neo-card p-4 sm:p-5 bg-[#9ABCD7]/55">
        <h2 className="text-xl font-extrabold text-[#3F292B]">✍️ scripting journal</h2>
        <p className="font-mono-label text-xs text-[#3F292B]/80 mt-0.5">
          write about your goal in the present or past tense — as if it already happened
        </p>
      </div>

      {/* Prompt Picker + Editor */}
      <form onSubmit={handleSubmit} className="neo-card p-5 space-y-4 bg-white">
        <div className="space-y-2">
          <span className="font-mono-label text-xs font-bold text-[#3F292B] block">
            pick a guided prompt
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SCRIPTING_PROMPTS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPromptIdx(idx)}
                className={`text-left rounded-2xl border-2 border-[#3F292B] p-3 text-xs font-bold cursor-pointer transition-colors ${
                  selectedPromptIdx === idx
                    ? 'bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B]'
                    : 'bg-[#FFFDD0]/50 hover:bg-[#FEFFAF]/60'
                }`}
              >
                <span className="mr-1.5">{p.emoji}</span>
                <span>{p.prompt}</span>
              </button>
            ))}
          </div>
        </div>

        {goals.length > 0 && (
          <div>
            <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
              connect to a goal (optional)
            </label>
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
            >
              <option value="">-- general future reality --</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
            write as if it already happened ✨
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            rows={5}
            maxLength={6000}
            placeholder="i still can't believe it actually happened today..."
            className="w-full p-3.5 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/40 text-sm font-medium text-[#3F292B] leading-relaxed"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !body.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-sm font-extrabold cursor-pointer disabled:opacity-50"
          >
            {saving ? 'saving...' : 'save scripting entry ✍️'}
          </button>
        </div>
      </form>

      {/* Past Entries */}
      {scripts.length === 0 ? (
        <div className="neo-card p-8 text-center space-y-2">
          <div className="text-4xl">📖</div>
          <p className="text-base font-extrabold text-[#3F292B]">
            no scripting entries yet ✨ write your first scene above
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {scripts.map((entry) => (
            <article key={entry.id} className="neo-card p-5 space-y-2.5 bg-[#FFFDD0]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-2.5 py-0.5 text-[10px]">
                    {entry.emoji} {entry.dateKey}
                  </span>
                  {entry.goalTitle && (
                    <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 text-[10px]">
                      🎯 {entry.goalTitle}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteScript(entry.id)}
                  aria-label="delete entry"
                  className="w-8 h-8 rounded-xl border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="font-mono-label text-[11px] font-bold text-[#670626]">
                prompt: {entry.prompt}
              </p>
              <p className="text-sm font-medium text-[#3F292B] whitespace-pre-wrap leading-relaxed">
                {entry.body}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
