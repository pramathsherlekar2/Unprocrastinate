import React, { useState } from 'react';
import { Check, Pin, Plus, Shuffle, Trash2 } from 'lucide-react';
import type {
  AffirmationPackId,
  DailyAffirmation,
  ManifestGoal,
  ScriptingEntry,
} from '../../types';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { VoiceMicButton } from '../../components/VoiceMicButton';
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
      <div className="neo-card p-6 bg-[#FEFFAF] text-[#3F292B] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="neo-pill bg-white text-[#3F292B] px-3.5 py-1 text-[0.8125rem] inline-flex items-center gap-1.5">
            <Emoji name="sunrise" size={16} />
            <span>morning affirmation card</span>
          </span>
          {affirmations.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setManualIndex((prev) => ((prev ?? 0) + 1) % affirmations.length)
              }
              className="neo-pill bg-white text-[#3F292B] border-[#3F292B] px-3.5 py-1 text-[0.8125rem] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#CDBDFF]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>next</span>
            </button>
          )}
        </div>

        {displayedMorning ? (
          <>
            <p className="font-hand text-[2rem] sm:text-[2.375rem] font-bold leading-snug text-[#3F292B]">
              “{displayedMorning.text}”
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="font-mono-label text-[0.875rem] text-[#3F292B]/75">
                pack: {displayedMorning.pack}
              </span>
              <button
                type="button"
                onClick={() => void onCheckInToday(displayedMorning)}
                className={`neo-pill px-4 py-2 text-[0.8125rem] font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  isCheckedToday
                    ? 'bg-[#CAD183] text-[#3F292B]'
                    : 'bg-[#670626] text-[#FFFDD0] hover:bg-[#3F292B]'
                }`}
              >
                <Check className="w-4 h-4" />
                <span>{isCheckedToday ? 'claimed today ✓' : 'claim for today'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2 py-2">
            <p className="font-display text-[1.125rem] font-bold text-[#3F292B] flex items-center gap-2">
              <Emoji name="sparkles" size={22} />
              <span>no affirmations saved yet — write one below or pick a pack</span>
            </p>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/75">
              your morning card updates automatically from the affirmations you save here.
            </p>
          </div>
        )}
      </div>

      {/* Write Your Own */}
      <form onSubmit={handleAddCustom} className="neo-card p-5 sm:p-6 space-y-3.5 bg-white">
        <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] flex items-center gap-1.5">
          <Emoji name="writing" size={18} />
          <span>write your own affirmation</span>
        </label>
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
          <div className="flex flex-1 items-center gap-2">
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              maxLength={300}
              placeholder="e.g. i lock in calmly and finish what i start today."
              className="neo-input flex-1 min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
            />
            <VoiceMicButton
              compact
              ariaLabel="speak affirmation"
              onTranscript={(spoken) =>
                setCustomText((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <button
            type="submit"
            disabled={saving || !customText.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>save</span>
          </button>
        </div>
      </form>

      {/* Themed Affirmation Packs */}
      <div className="neo-card p-5 sm:p-6 space-y-4 bg-[#FFFDD0]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] flex items-center gap-2">
              <Emoji name="package" size={20} />
              <span>themed affirmation packs</span>
            </h3>
            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 mt-1">
              built-in starter packs you can save to your personal morning deck
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {AFFIRMATION_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => setActivePackTab(pack.id)}
                className={`neo-pill px-3.5 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  activePackTab === pack.id
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <Emoji emoji={pack.emoji} size={16} />
                <span>{pack.label}</span>
              </button>
            ))}
          </div>
        </div>

        <ul className="space-y-2.5">
          {selectedPack.items.map((line) => {
            const alreadySaved = savedSet.has(line.toLowerCase());
            return (
              <li
                key={line}
                className="rounded-[18px] border-2 border-[#3F292B] bg-white px-4 py-3 flex items-center justify-between gap-3"
              >
                <span className="text-[0.9375rem] font-bold text-[#3F292B] leading-snug">
                  {line}
                </span>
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
                  className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] shrink-0 ${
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
        <div className="neo-card p-5 sm:p-6 space-y-3.5 bg-white">
          <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] flex items-center gap-2">
            <Emoji name="sunrise" size={20} />
            <span>your saved deck ({affirmations.length})</span>
          </h3>
          <ul className="space-y-2.5">
            {affirmations.map((aff) => (
              <li
                key={aff.id}
                className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0]/60 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-[0.9375rem] font-bold text-[#3F292B] break-words">
                    {aff.text}
                  </p>
                  <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 mt-1 inline-flex items-center gap-1.5">
                    <span>{aff.pack}</span>
                    {aff.pinned && (
                      <>
                        <span>·</span>
                        <Emoji name="pushpin" size={14} />
                        <span>pinned for morning card</span>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onTogglePinned(aff)}
                    title={aff.pinned ? 'unpin' : 'pin for morning card'}
                    className={`w-9 h-9 rounded-[12px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer ${
                      aff.pinned ? 'bg-[#FEFFAF]' : 'bg-white'
                    }`}
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteAffirmation(aff.id)}
                    aria-label="delete affirmation"
                    className="w-9 h-9 rounded-[12px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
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
  hasMoreScripts?: boolean;
  onLoadMoreScripts?: () => void;
}

export const ScriptingJournalPanel: React.FC<ScriptingJournalPanelProps> = ({
  scripts,
  goals,
  onAddScript,
  onDeleteScript,
  hasMoreScripts,
  onLoadMoreScripts,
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
    <div className="space-y-6">
      <div className="neo-card p-5 sm:p-6 bg-[#9ABCD7]/55">
        <h2 className="font-display text-[1.25rem] sm:text-[1.375rem] font-bold text-[#3F292B] flex items-center gap-2">
          <Emoji name="writing" size={24} />
          <span>scripting journal</span>
        </h2>
        <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80 mt-1">
          write about your goal in the present or past tense — as if it already happened
        </p>
      </div>

      {/* Prompt Picker + Editor */}
      <form onSubmit={handleSubmit} className="neo-card p-5 sm:p-6 space-y-4 bg-white">
        <div className="space-y-2.5">
          <span className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block">
            pick a guided prompt
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SCRIPTING_PROMPTS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPromptIdx(idx)}
                className={`text-left rounded-[18px] border-2 border-[#3F292B] p-3.5 text-[0.875rem] font-bold cursor-pointer transition-colors flex items-start gap-2.5 ${
                  selectedPromptIdx === idx
                    ? 'bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B]'
                    : 'bg-[#FFFDD0]/50 hover:bg-[#FEFFAF]/60'
                }`}
              >
                <Emoji emoji={p.emoji} size={20} className="mt-0.5" />
                <span className="leading-snug">{p.prompt}</span>
              </button>
            ))}
          </div>
        </div>

        {goals.length > 0 && (
          <div>
            <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] block mb-1.5">
              connect to a goal (optional)
            </label>
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.9375rem] font-bold text-[#3F292B]"
            >
              <option value="">-- general future reality --</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="font-mono-label text-[0.875rem] font-bold text-[#3F292B] flex items-center gap-1.5">
              <span>write as if it already happened</span>
              <Emoji name="sparkles" size={16} />
            </label>
            <VoiceMicButton
              compact
              ariaLabel="speak scripting journal entry"
              onTranscript={(spoken) =>
                setBody((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
              }
            />
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
            rows={5}
            maxLength={6000}
            placeholder="i still can't believe it actually happened today..."
            className="neo-input w-full p-4 bg-[#FFFDD0]/40 text-[1rem] font-medium text-[#3F292B] leading-relaxed"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !body.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Emoji name="writing" size={18} />
            <span>{saving ? 'saving...' : 'save scripting entry'}</span>
          </button>
        </div>
      </form>

      {/* Past Entries */}
      {scripts.length === 0 ? (
        <EmptyState
          emoji="open-book"
          emojiSize={56}
          title="no scripting entries yet — write your first scene above"
        />
      ) : (
        <div className="space-y-4">
          {scripts.map((entry) => (
            <article key={entry.id} className="neo-card p-5 sm:p-6 space-y-3 bg-[#FFFDD0]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1.5">
                    <Emoji emoji={entry.emoji} size={14} />
                    <span>{entry.dateKey}</span>
                  </span>
                  {entry.goalTitle && (
                    <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-[0.8125rem] inline-flex items-center gap-1.5">
                      <Emoji name="target" size={14} />
                      <span>{entry.goalTitle}</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onDeleteScript(entry.id)}
                  aria-label="delete entry"
                  className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="font-mono-label text-[0.875rem] font-bold text-[#670626]">
                prompt: {entry.prompt}
              </p>
              <p className="text-[1rem] font-medium text-[#3F292B] whitespace-pre-wrap leading-relaxed">
                {entry.body}
              </p>
            </article>
          ))}
          {hasMoreScripts && onLoadMoreScripts && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={onLoadMoreScripts}
                className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-5 py-2 font-mono-label text-[0.8125rem] font-bold cursor-pointer"
              >
                load older entries
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
