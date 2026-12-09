import React, { useEffect, useMemo, useState } from 'react';
import { Moon, Search, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { SkeletonCard } from '../../components/Skeleton';
import { triggerTaskConfetti } from '../../lib/confetti';
import { formatDueTimestamp, formatHeaderDate, getTimeGreeting } from '../../lib/date';
import { ensureFontsLoaded } from '../../lib/fontLoader';
import { fuzzyMatch } from '../../lib/fuzzySearch';
import {
  EVENT_TYPES,
  QUADRANTS,
  TASK_FONTS,
  type CalendarEvent,
  type ExtraTimePercent,
  type FutureNote,
  type NavSection,
  type Quadrant,
  type TaskItem,
  type UserProfile,
} from '../../types';
import { findEventClashes } from '../calendar/eventUtils';
import { FocusCard, type FocusCardProps } from '../focus/FocusCard';
import { useGentleMode } from '../../lib/gentleMode';
import type { useFocus } from '../focus/useFocus';
import { HomeHypeCard } from '../hypeWall/HomeHypeCard';
import type { useHypeWall } from '../hypeWall/useHypeWall';
import { GmailReviewPanel } from '../integrations/GmailReviewPanel';
import type { useWorkspaceSync } from '../integrations/useWorkspaceSync';
import type { useManifest } from '../manifest/useManifest';
import { FutureNotesCard } from '../snooze/FutureNotesCard';
import { getLevelVisual } from '../rewards/levelSystem';
import { DailyPlanCard } from './DailyPlanCard';
import type { DeadlineRiskSummary } from './deadlineRisk';
import type { useDailyPlan } from './useDailyPlan';

interface HomeViewProps {
  firstName: string;
  profile: UserProfile | null;
  tasks: TaskItem[];
  loading: boolean;
  onToggleTask: (task: TaskItem) => Promise<void>;
  onEditTask: (task: TaskItem) => void;
  onSnoozeTask: (task: TaskItem) => void;
  onAddTaskInQuadrant: (quadrant: Quadrant) => void;
  onNavigate: (section: NavSection) => void;
  onOpenRewards: () => void;
  focus: ReturnType<typeof useFocus>;
  futureNotes: FutureNote[];
  notesLoading: boolean;
  onAddFutureNote: (message: string) => Promise<void>;
  onDeleteFutureNote: (noteId: string) => Promise<void>;
  events: CalendarEvent[];
  eventsLoading: boolean;
  workspaceSync: ReturnType<typeof useWorkspaceSync>;
  onOpenSettings: () => void;
  dailyPlan: ReturnType<typeof useDailyPlan>;
  deadlineRisk: DeadlineRiskSummary;
  onReplanWithSidekick: (prompt: string) => void;
  hypeWall: ReturnType<typeof useHypeWall>;
  manifest: ReturnType<typeof useManifest>;
  extraTimePercent?: ExtraTimePercent;
  ttsRate?: number;
  nowNextOnly?: boolean;
  /** Results-day card, fresh start prompt, deadline weather, place banner. */
  topSlot?: React.ReactNode;
  /** Floating study pet companion card. */
  petSlot?: React.ReactNode;
  /** Upcoming subscriptions / autopay reminder card. */
  subscriptionsSlot?: React.ReactNode;
  onOpenTinyStarter?: (task: TaskItem) => void;
  focusCardExtras?: Partial<
    Pick<
      FocusCardProps,
      | 'focusSupportEnabled'
      | 'bedtimeHhmm'
      | 'bodyDoublingEnabled'
      | 'ambientSound'
      | 'onToggleBodyDoubling'
      | 'onChangeAmbientSound'
      | 'onOpenQuietRooms'
    >
  >;
}

const QUADRANT_KEYS: Quadrant[] = ['q1', 'q2', 'q3', 'q4'];

export const HomeView: React.FC<HomeViewProps> = ({
  firstName,
  profile,
  tasks,
  loading,
  onToggleTask,
  onEditTask,
  onSnoozeTask,
  onAddTaskInQuadrant,
  onNavigate,
  onOpenRewards,
  focus,
  futureNotes,
  notesLoading,
  onAddFutureNote,
  onDeleteFutureNote,
  events,
  eventsLoading,
  workspaceSync,
  onOpenSettings,
  dailyPlan,
  deadlineRisk,
  onReplanWithSidekick,
  hypeWall,
  manifest,
  extraTimePercent = 0,
  ttsRate = 1,
  focusCardExtras,
  nowNextOnly = false,
  topSlot,
  petSlot,
  subscriptionsSlot,
  onOpenTinyStarter,
}) => {
  const [taskSearch, setTaskSearch] = useState('');
  const now = new Date();
  const greeting = getTimeGreeting(now);
  const dateLabel = formatHeaderDate(now);

  const streak = profile?.currentStreak ?? 0;
  const level = profile?.level ?? 0;
  const xp = profile?.xp ?? 0;
  const activeSticker = profile?.activeSticker || '⭐';
  const tierVisual = getLevelVisual(level);

  const openTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const [showAllTasks, setShowAllTasks] = useState(false);
  const gentle = useGentleMode();
  const nowNextTasks = useMemo(() => {
    const rank: Record<Quadrant, number> = { q1: 0, q2: 1, q3: 2, q4: 3 };
    return [...openTasks]
      .sort((a, b) => {
        const ad = a.dueAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
        const bd = b.dueAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
        if (rank[a.quadrant] !== rank[b.quadrant]) return rank[a.quadrant] - rank[b.quadrant];
        if (ad !== bd) return ad - bd;
        return (a.order ?? 0) - (b.order ?? 0);
      })
      .slice(0, 2);
  }, [openTasks]);

  const filteredOpenTasks = useMemo(
    () =>
      taskSearch.trim()
        ? openTasks.filter((t) => fuzzyMatch(taskSearch, t.title, t.futureNote))
        : openTasks,
    [openTasks, taskSearch]
  );

  const openTasksByQuadrant = useMemo(() => {
    const grouped: Record<Quadrant, TaskItem[]> = {
      q1: [],
      q2: [],
      q3: [],
      q4: [],
    };
    for (const task of filteredOpenTasks) {
      grouped[task.quadrant].push(task);
    }
    return grouped;
  }, [filteredOpenTasks]);

  const totalOpen = openTasks.length;
  const totalCompleted = tasks.length - totalOpen;

  const upcomingEvents = useMemo(() => {
    const cutoff = Date.now() - 3600000;
    return events.filter((ev) => ev.endAt.toMillis() >= cutoff).slice(0, 3);
  }, [events]);

  const clashes = useMemo(() => findEventClashes(events), [events]);

  useEffect(() => {
    if (tasks.length > 0) {
      ensureFontsLoaded(tasks.map((t) => t.font));
    }
  }, [tasks]);

  const isEmptyDashboard = !loading && !eventsLoading && tasks.length === 0 && events.length === 0;

  return (
    <div className="space-y-6 pb-32 md:pb-10">
      {/* Top Greeting Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/80">
            {dateLabel}
          </p>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold text-[#3F292B] leading-[1.15] mt-1 inline-flex flex-wrap items-center gap-2.5">
            <span>
              {greeting}, {firstName}
            </span>
            <Emoji name="wave" size={34} />
          </h1>
        </div>

        {/* Real Streak & Clickable Level/XP Pills from Firestore */}
        <div className="flex flex-wrap items-center gap-2.5" data-calm-hide>
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 min-h-[44px] inline-flex items-center gap-1.5 tabular-nums">
            <Emoji name="fire" size={18} />
            <span>{streak}-day streak</span>
          </span>
          <button
            type="button"
            onClick={onOpenRewards}
            title={`${tierVisual.displayLabel} — view level road & unlocked rewards`}
            aria-label="view level progress and unlocked rewards"
            className="neo-pill px-3.5 py-2 min-h-[44px] inline-flex items-center gap-1.5 tabular-nums cursor-pointer hover:-translate-y-0.5 transition-transform"
            style={{
              backgroundColor: tierVisual.bgHex,
              color: tierVisual.textHex,
              borderColor: tierVisual.borderHex,
            }}
          >
            <Emoji emoji={activeSticker} size={18} />
            <span>
              lvl {level} · {xp.toLocaleString()} xp
            </span>
          </button>
          {profile?.activeBadge && (
            <button
              type="button"
              onClick={onOpenRewards}
              className="neo-pill bg-white text-[#3F292B] px-3 py-2 min-h-[44px] inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{profile.activeBadge}</span>
            </button>
          )}
        </div>
      </header>

      {/* Claret Deadline Risk Alert Banner */}
      {deadlineRisk.atRisk && (
        <section
          aria-label="deadline risk alert"
          className="rounded-[24px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] shadow-[4px_4px_0_#3F292B] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-[1rem] font-bold leading-snug inline-flex items-center gap-2">
            <Emoji name="warning" size={22} />
            <span>{gentle ? 'a lot is due soon. let’s pick just one small piece to start with — the rest can wait.' : deadlineRisk.headline}</span>
          </p>
          <button
            type="button"
            onClick={() => onReplanWithSidekick(deadlineRisk.replanPrompt)}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-4 py-2 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:bg-[#CDBDFF]"
          >
            <Emoji name="robot" size={18} />
            <span className="hidden sm:inline">replan with sidekick</span>
            <span className="sm:hidden">replan</span>
          </button>
        </section>
      )}

      {/* 1st-of-month Monthly Reset Banner OR Morning Affirmation Strip */}
      {manifest.isFirstOfMonth && !manifest.currentMonthReset ? (
        <div className="rounded-[24px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.875rem] sm:text-[1rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="spiral-calendar" size={20} />
            <span>1st of the month! set your 3 intentions in Manifest mode</span>
            <Emoji name="sparkles" size={18} />
          </p>
          <button
            type="button"
            onClick={() => onNavigate('manifest')}
            className="neo-pill bg-[#670626] text-[#FFFDD0] px-4 py-1.5 cursor-pointer"
          >
            monthly reset →
          </button>
        </div>
      ) : manifest.morningAffirmation ? (
        <button
          type="button"
          onClick={() => onNavigate('manifest')}
          className="w-full text-left rounded-[24px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-[#CDBDFF]/60 transition-all duration-150 hover:-translate-y-0.5"
        >
          <span className="text-[0.875rem] sm:text-[1rem] font-bold text-[#3F292B] inline-flex items-center gap-2 truncate">
            <Emoji name="sunrise" size={20} />
            <span className="truncate">
              today&apos;s affirmation: &ldquo;{manifest.morningAffirmation.text}&rdquo;
            </span>
          </span>
          <span className="font-mono-label text-[0.8125rem] font-medium text-[#670626] shrink-0">
            manifest →
          </span>
        </button>
      ) : null}

      {topSlot}

      {petSlot}

      {/* Mobile Focus Card above Daily Plan */}
      <div className="lg:hidden">
        <FocusCard
          mode={focus.mode}
          onModeChange={focus.setMode}
          focusMinutes={focus.focusMinutes}
          onFocusMinutesChange={focus.setFocusMinutes}
          breakMinutes={focus.breakMinutes}
          onBreakMinutesChange={focus.setBreakMinutes}
          linkedTaskId={focus.linkedTaskId}
          onLinkedTaskChange={focus.setLinkedTaskId}
          openTasks={openTasks}
          phase={focus.phase}
          displaySeconds={focus.displaySeconds}
          extraTimePercent={extraTimePercent}
          effectiveFocusMinutes={focus.effectiveFocusMinutes}
          sessions={focus.sessions}
          distractions={focus.distractions}
          onStartFocus={focus.startFocus}
          onPauseFocus={focus.pauseFocus}
          onResumeFocus={focus.resumeFocus}
          onStopAndSave={focus.stopAndSaveFocus}
          onStartBreak={focus.startBreak}
          onSkipBreak={focus.skipBreak}
          onOpenFullscreen={() => focus.setFullscreenOpen(true)}
          {...focusCardExtras}
        />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-6">
          <DailyPlanCard
            plan={dailyPlan.plan}
            loading={dailyPlan.loading}
            generating={dailyPlan.generating}
            error={dailyPlan.error}
            hasSourceData={dailyPlan.hasSourceData}
            onReplan={dailyPlan.replan}
            onAddFirstTask={() => onAddTaskInQuadrant('q1')}
          />

          {nowNextOnly && !showAllTasks && (
            <section aria-label="now and next" className="neo-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="target" size={22} />
                  <span>now / next</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAllTasks(true)}
                  className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
                >
                  show all {openTasks.length} tasks
                </button>
              </div>
              {nowNextTasks.length === 0 ? (
                <p className="text-[0.9375rem] font-medium text-[#3F292B]/75">nothing open right now. enjoy the breather 🌿</p>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] p-4 space-y-3">
                    <p className="font-mono-label text-[0.75rem] font-semibold text-[#3F292B]/70">NOW</p>
                    <p className="font-display text-[1.25rem] font-bold text-[#3F292B] leading-snug break-normal [overflow-wrap:anywhere]">{nowNextTasks[0].title}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void onToggleTask(nowNextTasks[0])}
                        className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
                      >
                        done ✓
                      </button>
                      {onOpenTinyStarter && (
                        <button
                          type="button"
                          onClick={() => onOpenTinyStarter(nowNextTasks[0])}
                          className="neo-btn bg-[#CDBDFF] text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
                        >
                          start with 2 minutes
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSnoozeTask(nowNextTasks[0])}
                        className="neo-btn bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
                      >
                        not now
                      </button>
                    </div>
                  </div>
                  {nowNextTasks[1] && (
                    <div className="rounded-[14px] border-2 border-dashed border-[#3F292B] bg-white px-4 py-3">
                      <p className="font-mono-label text-[0.75rem] font-semibold text-[#3F292B]/60">NEXT</p>
                      <p className="font-bold text-[1rem] text-[#3F292B] break-normal [overflow-wrap:anywhere]">{nowNextTasks[1].title}</p>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {(!nowNextOnly || showAllTasks) && (
            <>
              {nowNextOnly && (
                <button
                  type="button"
                  onClick={() => setShowAllTasks(false)}
                  className="neo-pill bg-[#FEFFAF] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
                >
                  ← back to now / next
                </button>
              )}
          {/* 2x2 Priority Matrix */}
          <section
            aria-label="priority matrix"
            className="neo-card p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="puzzle" size={24} />
                  <span>priority matrix</span>
                </h2>
                <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80 mt-0.5 tabular-nums">
                  {totalOpen} open · {totalCompleted} completed
                </p>
              </div>
              {!isEmptyDashboard && (
                <div className="flex flex-wrap items-center gap-2">
                  {totalOpen > 0 && (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#3F292B]/65 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={taskSearch}
                        onChange={(e) => setTaskSearch(e.target.value)}
                        placeholder="search tasks (typos ok)..."
                        aria-label="search priority matrix tasks"
                        className="neo-input min-h-[40px] w-48 sm:w-56 pl-8 pr-7 bg-[#FFFDD0]/60 text-[0.8125rem] font-semibold text-[#3F292B]"
                      />
                      {taskSearch && (
                        <button
                          type="button"
                          onClick={() => setTaskSearch('')}
                          aria-label="clear task search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#3F292B]/70 hover:text-[#670626] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onAddTaskInQuadrant('q1')}
                    className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] sm:text-[1rem] font-bold cursor-pointer"
                  >
                    + new task
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {QUADRANT_KEYS.map((qKey) => (
                  <SkeletonCard key={qKey} heightClass="h-44" className="bg-[#FFFDD0]/70" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {QUADRANT_KEYS.map((qKey) => {
                  const qMeta = QUADRANTS[qKey];
                  const qTasks = openTasksByQuadrant[qKey];

                  return (
                    <div
                      key={qKey}
                      className="rounded-[24px] border-2 border-[#3F292B] bg-[#FFFDD0]/65 p-5 flex flex-col justify-between min-h-[180px]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3.5">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-label text-[0.8125rem] font-medium border-2 border-[#3F292B]"
                            style={{
                              backgroundColor: qMeta.bgHex,
                              color: qMeta.textHex,
                            }}
                          >
                            <Emoji emoji={qMeta.emoji} size={16} />
                            <span>{qMeta.label}</span>
                          </span>
                          <span className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75 tabular-nums">
                            {qTasks.length}
                          </span>
                        </div>

                        {qTasks.length === 0 ? (
                          <div className="py-4 text-center flex flex-col items-center gap-2.5">
                            <Emoji name="sparkles" size={44} />
                            <p className="text-[0.875rem] font-bold text-[#3F292B]/80">
                              no open tasks here yet
                            </p>
                            <button
                              type="button"
                              onClick={() => onAddTaskInQuadrant(qKey)}
                              className="neo-btn bg-white text-[#3F292B] px-3.5 py-1.5 min-h-[38px] text-[0.875rem] font-bold cursor-pointer hover:bg-[#FEFFAF]"
                            >
                              + add
                            </button>
                          </div>
                        ) : (
                          <ul className="space-y-2.5">
                            {qTasks.map((task) => {
                              const fontCss =
                                TASK_FONTS.find((f) => f.id === task.font)?.cssFamily ||
                                "'Plus Jakarta Sans', sans-serif";
                              return (
                                <li
                                  key={task.id}
                                  className="@container bg-white border-2 border-[#3F292B] rounded-[14px] px-3.5 py-2.5 transition-transform duration-150 hover:-translate-y-0.5"
                                >
                                  <div className="flex items-start gap-2.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        if (!task.completed) {
                                          triggerTaskConfetti(e.currentTarget);
                                        }
                                        void onToggleTask(task);
                                      }}
                                      aria-label={`complete "${task.title}"`}
                                      className="w-5 h-5 mt-0.5 rounded-md border-2 border-[#3F292B] bg-white hover:bg-[#CDBDFF] shrink-0 cursor-pointer transition-colors"
                                    />
                                    <div className="min-w-0 flex-1 flex flex-col @[260px]:flex-row @[260px]:items-start @[260px]:justify-between gap-1.5 @[260px]:gap-2">
                                      <button
                                        type="button"
                                        onClick={() => onEditTask(task)}
                                        className="text-left min-w-0 flex-1 cursor-pointer"
                                        style={{ fontFamily: fontCss, color: task.color }}
                                      >
                                        <span className="block text-[1rem] font-bold leading-snug break-normal [overflow-wrap:anywhere]">
                                          {task.title}
                                        </span>
                                        {(task.dueAt ||
                                          task.snoozeCount > 0 ||
                                          task.futureNote ||
                                          task.source === 'classroom' ||
                                          task.source === 'gmail') && (
                                          <span className="flex flex-wrap items-center gap-1.5 font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-1">
                                            {task.dueAt && <span>{formatDueTimestamp(task.dueAt)}</span>}
                                            {task.source === 'classroom' && (
                                              <span className="text-[#004F49] font-medium inline-flex items-center gap-1">
                                                <Emoji name="school" size={14} />
                                                <span>classroom</span>
                                              </span>
                                            )}
                                            {task.source === 'gmail' && (
                                              <span className="text-[#66023C] font-medium inline-flex items-center gap-1">
                                                <Emoji name="email" size={14} />
                                                <span>gmail</span>
                                              </span>
                                            )}
                                            {task.snoozeCount > 0 && (
                                              <span className="rounded-full bg-[#FEFFAF] border border-[#3F292B] px-2 text-[#3F292B] font-medium inline-flex items-center gap-1">
                                                <Emoji name="sleep" size={14} />
                                                <span>{task.snoozeCount}</span>
                                              </span>
                                            )}
                                            {task.futureNote && (
                                              <span aria-label="has note" className="inline-flex items-center">
                                                <Emoji name="love-letter" size={16} />
                                              </span>
                                            )}
                                          </span>
                                        )}
                                      </button>
                                      <div className="flex items-center gap-0.5 shrink-0">
                                        <ReadAloudButton
                                          compact
                                          showSpeedSelector={false}
                                          defaultRate={ttsRate}
                                          id={`home-task-${task.id}`}
                                          text={
                                            task.futureNote
                                              ? `${task.title}. note: ${task.futureNote}`
                                              : task.title
                                          }
                                        />
                                        <button
                                          type="button"
                                          onClick={() => onSnoozeTask(task)}
                                          aria-label={`snooze "${task.title}"`}
                                          title="snooze task"
                                          className="w-8 h-8 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B]/75 hover:text-[#3F292B] shrink-0 cursor-pointer transition-colors"
                                        >
                                          <Moon className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
            </>
          )}

          <GmailReviewPanel
            items={workspaceSync.pendingGmailItems}
            loading={workspaceSync.inboxLoading}
            connected={Boolean(workspaceSync.integration?.connected)}
            needsReconnect={workspaceSync.needsReconnect}
            syncing={workspaceSync.syncing}
            onAcceptAsTask={workspaceSync.acceptGmailItemAsTask}
            onAcceptAsEvent={workspaceSync.acceptGmailItemAsEvent}
            onDismiss={workspaceSync.dismissGmailItem}
            onSyncNow={workspaceSync.syncNow}
            onOpenSettings={onOpenSettings}
          />
        </div>

        {/* Right Column */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="hidden lg:block">
            <FocusCard
              mode={focus.mode}
              onModeChange={focus.setMode}
              focusMinutes={focus.focusMinutes}
              onFocusMinutesChange={focus.setFocusMinutes}
              breakMinutes={focus.breakMinutes}
              onBreakMinutesChange={focus.setBreakMinutes}
              linkedTaskId={focus.linkedTaskId}
              onLinkedTaskChange={focus.setLinkedTaskId}
              openTasks={openTasks}
              phase={focus.phase}
              displaySeconds={focus.displaySeconds}
              extraTimePercent={extraTimePercent}
              effectiveFocusMinutes={focus.effectiveFocusMinutes}
              sessions={focus.sessions}
              distractions={focus.distractions}
              onStartFocus={focus.startFocus}
              onPauseFocus={focus.pauseFocus}
              onResumeFocus={focus.resumeFocus}
              onStopAndSave={focus.stopAndSaveFocus}
              onStartBreak={focus.startBreak}
              onSkipBreak={focus.skipBreak}
              onOpenFullscreen={() => focus.setFullscreenOpen(true)}
          {...focusCardExtras}
            />
          </div>

          {subscriptionsSlot}

          <div className="neo-card p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                <Emoji name="calendar" size={22} />
                <span>coming up</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="font-mono-label text-[0.875rem] font-medium text-[#670626] underline cursor-pointer"
              >
                calendar
              </button>
            </div>

            {clashes.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="w-full text-left rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] px-3.5 py-2.5 font-mono-label text-[0.875rem] font-medium text-[#670626] cursor-pointer hover:bg-[#F4A2D0] inline-flex items-center gap-2"
              >
                <Emoji name="warning" size={18} />
                <span>
                  {clashes.length} schedule {clashes.length === 1 ? 'clash' : 'clashes'} detected →
                </span>
              </button>
            )}

            {eventsLoading ? (
              <div className="space-y-3">
                {[0, 1].map((i) => (
                  <SkeletonCard key={i} heightClass="h-16" className="bg-[#FFFDD0]/60" />
                ))}
              </div>
            ) : upcomingEvents.length === 0 ? (
              <EmptyState
                compact
                emoji="spiral-calendar"
                emojiSize={52}
                title="no upcoming events yet"
                description="track exams, hackathons, scan event posters, or sync with Google Calendar."
                secondaryLabel="+ add event"
                onSecondary={() => onNavigate('calendar')}
              />
            ) : (
              <ul className="space-y-2.5">
                {upcomingEvents.map((ev) => {
                  const meta = EVENT_TYPES[ev.type] ?? EVENT_TYPES.custom;
                  const typeLabel =
                    ev.type === 'custom' && ev.customTypeLabel ? ev.customTypeLabel : meta.label;
                  const startDate = ev.startAt.toDate();
                  const dayNum = startDate.getDate();
                  const monthShort = startDate
                    .toLocaleDateString('en-US', { month: 'short' })
                    .toUpperCase();

                  return (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate('calendar')}
                        className="w-full text-left rounded-[16px] border-2 border-[#3F292B] bg-white px-3.5 py-3 flex items-center gap-3 hover:bg-[#FEFFAF]/60 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
                      >
                        <span
                          className="rounded-[12px] border-2 border-[#3F292B] px-2.5 py-1.5 font-mono-label text-[0.8125rem] font-medium shrink-0 leading-none"
                          style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                        >
                          {dayNum} {monthShort}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[1rem] font-bold text-[#3F292B] truncate">
                            {ev.title}
                          </p>
                          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 truncate mt-0.5 inline-flex items-center gap-1.5">
                            <Emoji emoji={meta.emoji} size={14} />
                            <span>{typeLabel}</span>
                            {ev.source === 'google_calendar' || ev.googleEventId
                              ? ' · Google'
                              : ev.source === 'gmail'
                              ? ' · gmail'
                              : ev.regDeadline
                              ? ` · reg ${ev.regDeadline
                                  .toDate()
                                  .toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
                                  .toLowerCase()}`
                              : ''}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <HomeHypeCard
            pick={hypeWall.homeQuotePick}
            loading={hypeWall.loading}
            onShuffle={hypeWall.shuffleHomeQuote}
            onOpenHypeWall={() => onNavigate('hype')}
          />

          <FutureNotesCard
            notes={futureNotes}
            loading={notesLoading}
            ttsRate={ttsRate}
            onAddNote={(msg) => onAddFutureNote(msg)}
            onDeleteNote={onDeleteFutureNote}
          />
        </aside>
      </div>
    </div>
  );
};
