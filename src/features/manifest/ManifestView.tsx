import React, { useState } from 'react';
import type { Habit, HabitLog, HypeQuote, TaskItem } from '../../types';
import { Emoji } from '../../components/Emoji';
import { SkeletonCard } from '../../components/Skeleton';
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
    <div className="space-y-6 pb-32 md:pb-10">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
            vision boards, goal progress, time-locked letters &amp; rituals
          </p>
          <h1 className="font-display text-[1.75rem] sm:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight mt-1 flex items-center gap-2.5">
            <span>manifest mode</span>
            <Emoji name="sparkles" size={28} />
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] inline-flex items-center gap-1.5">
            <Emoji name="target" size={16} />
            <span>
              {manifest.goals.length} {manifest.goals.length === 1 ? 'goal' : 'goals'}
            </span>
          </span>
          <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-1.5 text-[0.8125rem] inline-flex items-center gap-1.5">
            <Emoji name="pushpin" size={16} />
            <span>{manifest.visionItems.length} stickers</span>
          </span>
        </div>
      </header>

      {/* 1st-of-month prompt if current month reset not completed yet */}
      {manifest.isFirstOfMonth && !manifest.currentMonthReset && activeTab !== 'reset' && (
        <div className="neo-card bg-[#FEFFAF] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.875rem] sm:text-[1rem] font-extrabold text-[#3F292B] flex items-center gap-2">
            <Emoji name="spiral-calendar" size={20} />
            <span>
              happy 1st of the month! ready to do your monthly reset &amp; set 3 intentions?
            </span>
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('reset')}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
          >
            start monthly reset →
          </button>
        </div>
      )}

      {/* Unlocked letter alert */}
      {manifest.newlyUnlockedLetters.length > 0 && activeTab !== 'letters' && (
        <div className="neo-card bg-[#FFBDC5] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.875rem] sm:text-[1rem] font-extrabold text-[#3F292B] flex items-center gap-2">
            <Emoji name="love-letter" size={20} />
            <span>
              {manifest.newlyUnlockedLetters.length} future-self{' '}
              {manifest.newlyUnlockedLetters.length === 1 ? 'letter' : 'letters'} unlocked today!
            </span>
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('letters')}
            className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.8125rem] cursor-pointer"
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
              className={`neo-pill px-4 py-2 text-[0.8125rem] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#3F292B] text-[#FFFDD0]'
                  : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
              }`}
            >
              <Emoji emoji={tab.emoji} size={18} />
              <span>{tab.label}</span>
              {tab.id === 'letters' && manifest.newlyUnlockedLetters.length > 0 && (
                <span className="rounded-full bg-[#670626] text-[#FFFDD0] px-2 py-0.5 text-[0.8125rem] leading-none">
                  {manifest.newlyUnlockedLetters.length}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {manifest.error && (
        <div className="rounded-[18px] border-2 border-[#670626] bg-[#FFBDC5] px-4 py-3 flex items-center justify-between gap-2 text-[0.875rem] font-bold text-[#670626]">
          <span className="inline-flex items-center gap-2">
            <Emoji name="warning" size={18} />
            <span>{manifest.error}</span>
          </span>
          <button
            type="button"
            onClick={() => manifest.setError(null)}
            className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
          >
            ok
          </button>
        </div>
      )}

      {manifest.loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <SkeletonCard lines={4} />
          <SkeletonCard lines={4} />
        </div>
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
              hasMoreVision={manifest.hasMoreVision}
              onLoadMoreVision={manifest.loadMoreVision}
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
              onSetGoalAchieved={manifest.setGoalAchieved}
              onSetGoalSteps={manifest.setGoalSteps}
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
              hasMoreScripts={manifest.hasMoreScripts}
              onLoadMoreScripts={manifest.loadMoreScripts}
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
