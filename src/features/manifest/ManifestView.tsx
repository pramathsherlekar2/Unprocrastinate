import React, { useState } from 'react';
import type { Habit, HabitLog, HypeQuote, TaskItem } from '../../types';
import { FutureLettersPanel } from './FutureLettersPanel';
import { GoalsProgressPanel } from './GoalsProgressPanel';
import { MonthlyResetPanel } from './MonthlyResetPanel';
import {
  DailyAffirmationsPanel,
  ScriptingJournalPanel,
} from './ScriptingAndAffirmationsPanel';
import type { useManifest } from './useManifest';
import { VisionBoardPanel } from './VisionBoardPanel';

export type ManifestSubTab =
  | 'affirmations'
  | 'vision'
  | 'goals'
  | 'letters'
  | 'scripting'
  | 'reset';

interface ManifestViewProps {
  manifest: ReturnType<typeof useManifest>;
  tasks: TaskItem[];
  habits: Habit[];
  habitLogs: HabitLog[];
  hypeQuotes: HypeQuote[];
  userName: string;
  themeBgHex: string;
  initialTab?: ManifestSubTab;
}

const MANIFEST_TABS: { id: ManifestSubTab; emoji: string; label: string }[] = [
  { id: 'affirmations', emoji: '🌅', label: 'affirmations' },
  { id: 'vision', emoji: '📌', label: 'vision board' },
  { id: 'goals', emoji: '🎯', label: 'goals' },
  { id: 'letters', emoji: '💌', label: 'future letters' },
  { id: 'scripting', emoji: '✍️', label: 'scripting' },
  { id: 'reset', emoji: '🗓️', label: 'monthly reset' },
];

export const ManifestView: React.FC<ManifestViewProps> = ({
  manifest,
  tasks,
  habits,
  habitLogs,
  hypeQuotes,
  userName,
  themeBgHex,
  initialTab = 'affirmations',
}) => {
  const [activeTab, setActiveTab] = useState<ManifestSubTab>(initialTab);

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-xs font-bold text-[#3F292B]/75">
            vision boards, goal progress, time-locked letters &amp; rituals
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#3F292B] leading-tight mt-0.5">
            manifest mode ✨
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 text-xs">
            🎯 {manifest.goals.length} {manifest.goals.length === 1 ? 'goal' : 'goals'}
          </span>
          <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1.5 text-xs">
            📌 {manifest.visionItems.length} stickers
          </span>
        </div>
      </header>

      {/* 1st-of-month prompt if current month reset not completed yet */}
      {manifest.isFirstOfMonth && !manifest.currentMonthReset && activeTab !== 'reset' && (
        <div className="rounded-2xl border-[2.5px] border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-extrabold text-[#3F292B]">
            🗓️ happy 1st of the month! ready to do your monthly reset &amp; set 3 intentions?
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('reset')}
            className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
          >
            start monthly reset →
          </button>
        </div>
      )}

      {/* Unlocked letter alert */}
      {manifest.newlyUnlockedLetters.length > 0 && activeTab !== 'letters' && (
        <div className="rounded-2xl border-[2.5px] border-[#3F292B] bg-[#FFBDC5] shadow-[4px_4px_0_#3F292B] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-extrabold text-[#3F292B]">
            💌 {manifest.newlyUnlockedLetters.length} future-self{' '}
            {manifest.newlyUnlockedLetters.length === 1 ? 'letter' : 'letters'} unlocked today!
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('letters')}
            className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
          >
            open letter →
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {MANIFEST_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`neo-pill px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#3F292B] text-[#FFFDD0]'
                  : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
              }`}
            >
              <span>{tab.emoji}</span>
              <span>{tab.label}</span>
              {tab.id === 'letters' && manifest.newlyUnlockedLetters.length > 0 && (
                <span className="rounded-full bg-[#670626] text-[#FFFDD0] px-1.5 py-0.5 text-[10px] leading-none">
                  {manifest.newlyUnlockedLetters.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {manifest.error && (
        <div className="rounded-2xl border-2 border-[#670626] bg-[#FFBDC5] px-4 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-[#670626]">
          <span>⚠️ {manifest.error}</span>
          <button
            type="button"
            onClick={() => manifest.setError(null)}
            className="neo-pill bg-white text-[#3F292B] px-2.5 py-0.5 cursor-pointer"
          >
            ok
          </button>
        </div>
      )}

      {manifest.loading ? (
        <div className="h-64 rounded-2xl border-2 border-[#3F292B]/25 bg-white/70 animate-pulse" />
      ) : (
        <>
          {activeTab === 'affirmations' && (
            <DailyAffirmationsPanel
              affirmations={manifest.affirmations}
              morningAffirmation={manifest.morningAffirmation}
              todayKey={manifest.todayKey}
              onAddAffirmation={manifest.addAffirmation}
              onTogglePinned={manifest.toggleAffirmationPinned}
              onCheckInToday={manifest.checkInAffirmationToday}
              onDeleteAffirmation={manifest.deleteAffirmation}
            />
          )}

          {activeTab === 'vision' && (
            <VisionBoardPanel
              items={manifest.visionItems}
              goals={manifest.goals}
              hypeQuotes={hypeQuotes}
              tasks={tasks}
              habits={habits}
              habitLogs={habitLogs}
              todayKey={manifest.todayKey}
              userName={userName}
              themeBgHex={themeBgHex}
              onAddItem={manifest.addVisionItem}
              onMoveItem={manifest.moveVisionItem}
              onDeleteItem={manifest.deleteVisionItem}
            />
          )}

          {activeTab === 'goals' && (
            <GoalsProgressPanel
              goals={manifest.goals}
              tasks={tasks}
              habits={habits}
              habitLogs={habitLogs}
              todayKey={manifest.todayKey}
              onAddGoal={manifest.addGoal}
              onUpdateGoal={manifest.updateGoal}
              onDeleteGoal={manifest.deleteGoal}
              onPinToVisionBoard={manifest.addVisionItem}
            />
          )}

          {activeTab === 'letters' && (
            <FutureLettersPanel
              letters={manifest.letters}
              todayKey={manifest.todayKey}
              onAddLetter={manifest.addFutureLetter}
              onMarkNotified={manifest.markLetterNotified}
              onDeleteLetter={manifest.deleteFutureLetter}
            />
          )}

          {activeTab === 'scripting' && (
            <ScriptingJournalPanel
              scripts={manifest.scripts}
              goals={manifest.goals}
              onAddScript={manifest.addScriptingEntry}
              onDeleteScript={manifest.deleteScriptingEntry}
            />
          )}

          {activeTab === 'reset' && (
            <MonthlyResetPanel
              currentMonthKey={manifest.currentMonthKey}
              isFirstOfMonth={manifest.isFirstOfMonth}
              currentReset={manifest.currentMonthReset}
              allResets={manifest.resets}
              realStats={manifest.realMonthlyStats}
              onSaveReset={manifest.saveMonthlyReset}
            />
          )}
        </>
      )}
    </div>
  );
};
