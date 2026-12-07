import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { MonthlyResetRecord } from '../../types';

interface MonthlyResetPanelProps {
  currentMonthKey: string;
  isFirstOfMonth: boolean;
  currentReset: MonthlyResetRecord | null;
  allResets: MonthlyResetRecord[];
  realStats: {
    completedTasks: number;
    habitCheckins: number;
    focusMinutes: number;
  };
  onSaveReset: (input: {
    monthKey?: string;
    oneWord: string;
    wins: string;
    lettingGo: string;
    intentions: string[];
  }) => Promise<void>;
}

function formatMonthHeading(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(Date.UTC(y, m - 1, 15));
  return d
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .toLowerCase();
}

export const MonthlyResetPanel: React.FC<MonthlyResetPanelProps> = ({
  currentMonthKey,
  isFirstOfMonth,
  currentReset,
  allResets,
  realStats,
  onSaveReset,
}) => {
  const [oneWord, setOneWord] = useState(currentReset?.oneWord ?? '');
  const [wins, setWins] = useState(currentReset?.wins ?? '');
  const [lettingGo, setLettingGo] = useState(currentReset?.lettingGo ?? '');
  const [intention1, setIntention1] = useState(currentReset?.intentions[0] ?? '');
  const [intention2, setIntention2] = useState(currentReset?.intentions[1] ?? '');
  const [intention3, setIntention3] = useState(currentReset?.intentions[2] ?? '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setOneWord(currentReset?.oneWord ?? '');
    setWins(currentReset?.wins ?? '');
    setLettingGo(currentReset?.lettingGo ?? '');
    setIntention1(currentReset?.intentions[0] ?? '');
    setIntention2(currentReset?.intentions[1] ?? '');
    setIntention3(currentReset?.intentions[2] ?? '');
  }, [currentReset]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oneWord.trim()) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveReset({
        monthKey: currentMonthKey,
        oneWord: oneWord.trim(),
        wins,
        lettingGo,
        intentions: [intention1, intention2, intention3],
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="neo-card p-5 bg-[#FEFFAF] flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="neo-pill bg-[#670626] text-[#FFFDD0] px-3 py-0.5 text-[10px]">
            {isFirstOfMonth ? '✨ 1st of the month ritual' : '🗓️ monthly reset ritual'}
          </span>
          <h2 className="text-2xl font-extrabold text-[#3F292B] mt-2">
            {formatMonthHeading(currentMonthKey)} reset
          </h2>
          <p className="font-mono-label text-xs text-[#3F292B]/75 mt-0.5">
            reflect on real progress, clear mental clutter, and lock in your 3 intentions
          </p>
        </div>

        {/* Real Activity Snapshot */}
        <div className="flex flex-wrap gap-2">
          <div className="rounded-xl border-2 border-[#3F292B] bg-white px-3 py-2 text-center">
            <p className="text-lg font-extrabold tabular-nums">{realStats.completedTasks}</p>
            <p className="font-mono-label text-[10px] text-[#3F292B]/70">tasks done</p>
          </div>
          <div className="rounded-xl border-2 border-[#3F292B] bg-white px-3 py-2 text-center">
            <p className="text-lg font-extrabold tabular-nums">{realStats.habitCheckins}</p>
            <p className="font-mono-label text-[10px] text-[#3F292B]/70">habit loops</p>
          </div>
          <div className="rounded-xl border-2 border-[#3F292B] bg-white px-3 py-2 text-center">
            <p className="text-lg font-extrabold tabular-nums">{realStats.focusMinutes}m</p>
            <p className="font-mono-label text-[10px] text-[#3F292B]/70">focus time</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="neo-card p-5 sm:p-6 space-y-4 bg-white">
        <div>
          <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
            1. one word to define {formatMonthHeading(currentMonthKey)}
          </label>
          <input
            type="text"
            value={oneWord}
            onChange={(e) => setOneWord(e.target.value)}
            required
            maxLength={40}
            placeholder="e.g. momentum, fearless, steady"
            className="w-full min-h-[44px] px-3.5 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/60 text-base font-extrabold text-[#3F292B]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
              2. wins &amp; things you&apos;re proud of from last month
            </label>
            <textarea
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="even small wins count..."
              className="w-full p-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/40 text-sm font-medium text-[#3F292B]"
            />
          </div>

          <div>
            <label className="font-mono-label text-xs font-bold text-[#3F292B] block mb-1">
              3. what drained you / what are you leaving behind?
            </label>
            <textarea
              value={lettingGo}
              onChange={(e) => setLettingGo(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="e.g. doomscrolling at 1am, saying yes to everything..."
              className="w-full p-3 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/40 text-sm font-medium text-[#3F292B]"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="font-mono-label text-xs font-bold text-[#3F292B] block">
            4. top 3 intentions for this month
          </label>
          {[
            { val: intention1, set: setIntention1, ph: 'intention #1 (e.g. finish DBMS + OS notes early)' },
            { val: intention2, set: setIntention2, ph: 'intention #2 (e.g. apply to 10 internships)' },
            { val: intention3, set: setIntention3, ph: 'intention #3 (e.g. sleep before 11:30 pm)' },
          ].map((item, idx) => (
            <input
              key={idx}
              type="text"
              value={item.val}
              onChange={(e) => item.set(e.target.value)}
              maxLength={140}
              placeholder={item.ph}
              className="w-full min-h-[42px] px-3.5 rounded-xl border-2 border-[#3F292B] bg-[#FFFDD0]/50 text-sm font-bold text-[#3F292B]"
            />
          ))}
        </div>

        {savedNotice && (
          <div className="rounded-xl border-2 border-[#004F49] bg-[#CAD183]/45 px-3.5 py-2 text-xs font-extrabold text-[#3F292B] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[#004F49]" />
            <span>monthly reset saved for {formatMonthHeading(currentMonthKey)}!</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !oneWord.trim()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-2.5 text-sm font-extrabold cursor-pointer disabled:opacity-50"
          >
            {saving
              ? 'saving...'
              : currentReset
              ? 'update monthly reset ✨'
              : 'complete monthly reset ✨'}
          </button>
        </div>
      </form>

      {/* Previous Resets Archive */}
      {allResets.filter((r) => r.monthKey !== currentMonthKey).length > 0 && (
        <div className="neo-card p-5 space-y-3 bg-[#FFFDD0]">
          <h3 className="text-base font-extrabold text-[#3F292B]">📚 past monthly resets</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allResets
              .filter((r) => r.monthKey !== currentMonthKey)
              .map((r) => (
                <div key={r.monthKey} className="rounded-2xl border-2 border-[#3F292B] bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-xs font-bold text-[#670626]">
                      {formatMonthHeading(r.monthKey)}
                    </span>
                    <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-2.5 py-0.5 text-[10px]">
                      {r.oneWord}
                    </span>
                  </div>
                  {r.intentions.length > 0 && (
                    <ul className="text-xs font-bold text-[#3F292B] list-disc pl-4 space-y-0.5">
                      {r.intentions.map((intent, i) => (
                        <li key={i}>{intent}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
