import React, { useMemo } from 'react';
import { Moon } from 'lucide-react';
import {
  EVENT_TYPES,
  QUADRANTS,
  TASK_FONTS,
  type CalendarEvent,
  type FutureNote,
  type NavSection,
  type Quadrant,
  type TaskItem,
  type UserProfile,
} from '../../types';
import { formatDueTimestamp, formatHeaderDate, getTimeGreeting } from '../../lib/date';
import { findEventClashes } from '../calendar/eventUtils';
import { FocusCard } from '../focus/FocusCard';
import type { useFocus } from '../focus/useFocus';
import { HomeHypeCard } from '../hypeWall/HomeHypeCard';
import type { useHypeWall } from '../hypeWall/useHypeWall';
import { GmailReviewPanel } from '../integrations/GmailReviewPanel';
import type { useWorkspaceSync } from '../integrations/useWorkspaceSync';
import type { useManifest } from '../manifest/useManifest';
import { FutureNotesCard } from '../snooze/FutureNotesCard';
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
}) => {
  const now = new Date();
  const greeting = getTimeGreeting(now);
  const dateLabel = formatHeaderDate(now);

  const streak = profile?.currentStreak ?? 0;
  const level = profile?.level ?? 0;
  const xp = profile?.xp ?? 0;
  const activeSticker = profile?.activeSticker || '⭐';

  const openTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);

  const openTasksByQuadrant = useMemo(() => {
    const grouped: Record<Quadrant, TaskItem[]> = {
      q1: [],
      q2: [],
      q3: [],
      q4: [],
    };
    for (const task of openTasks) {
      grouped[task.quadrant].push(task);
    }
    return grouped;
  }, [openTasks]);

  const totalOpen = openTasks.length;
  const totalCompleted = tasks.length - totalOpen;

  const upcomingEvents = useMemo(() => {
    const cutoff = Date.now() - 3600000;
    return events.filter((ev) => ev.endAt.toMillis() >= cutoff).slice(0, 3);
  }, [events]);

  const clashes = useMemo(() => findEventClashes(events), [events]);

  return (
    <div className="space-y-6 pb-24 md:pb-8">
      {/* Top Greeting Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-xs font-bold text-[#3F292B]/75">{dateLabel}</p>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#3F292B] leading-tight mt-0.5">
            {greeting}, {firstName} 👋
          </h1>
        </div>

        {/* Real Streak & Clickable Level/XP Pills from Firestore */}
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 min-h-[44px] inline-flex items-center gap-1.5 tabular-nums">
            <span>🔥</span>
            <span>{streak}-day streak</span>
          </span>
          <button
            type="button"
            onClick={onOpenRewards}
            title="view level progress & unlocked themes"
            aria-label="view level progress and unlocked rewards"
            className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-2 min-h-[44px] inline-flex items-center gap-1.5 tabular-nums cursor-pointer hover:bg-[#F4A2D0] transition-colors"
          >
            <span>{activeSticker}</span>
            <span>
              lvl {level} · {xp.toLocaleString()} xp
            </span>
          </button>
        </div>
      </header>

      {/* Claret Deadline Risk Alert Banner (Real Tasks vs Tomorrow's Free Hours) */}
      {deadlineRisk.atRisk && (
        <section
          aria-label="deadline risk alert"
          className="rounded-[22px] border-[2.5px] border-[#3F292B] bg-[#670626] text-[#FFFDD0] shadow-[4px_4px_0_#3F292B] px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm sm:text-base font-extrabold leading-snug">
            <span aria-hidden="true" className="mr-1.5">
              ⚠️
            </span>
            {deadlineRisk.headline}
          </p>
          <button
            type="button"
            onClick={() => onReplanWithSidekick(deadlineRisk.replanPrompt)}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer hover:bg-[#CDBDFF] transition-colors"
          >
            <span>🤖</span>
            <span className="hidden sm:inline">replan with sidekick</span>
            <span className="sm:hidden">replan</span>
          </button>
        </section>
      )}

      {/* 1st-of-month Monthly Reset Banner OR Morning Affirmation Strip */}
      {manifest.isFirstOfMonth && !manifest.currentMonthReset ? (
        <div className="rounded-2xl border-[2.5px] border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs sm:text-sm font-extrabold text-[#3F292B]">
            🗓️ 1st of the month! set your 3 intentions in Manifest mode ✨
          </p>
          <button
            type="button"
            onClick={() => onNavigate('manifest')}
            className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
          >
            monthly reset →
          </button>
        </div>
      ) : manifest.morningAffirmation ? (
        <button
          type="button"
          onClick={() => onNavigate('manifest')}
          className="w-full text-left rounded-2xl border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-[#CDBDFF]/60 transition-colors"
        >
          <span className="text-xs sm:text-sm font-extrabold text-[#3F292B] truncate">
            🌅 today&apos;s affirmation: &ldquo;{manifest.morningAffirmation.text}&rdquo;
          </span>
          <span className="font-mono-label text-[10px] font-bold text-[#670626] shrink-0">
            manifest →
          </span>
        </button>
      ) : null}

      {/* Mobile Focus Card above Daily Plan (matches mobile mockup) */}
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
          sessions={focus.sessions}
          distractions={focus.distractions}
          onStartFocus={focus.startFocus}
          onPauseFocus={focus.pauseFocus}
          onResumeFocus={focus.resumeFocus}
          onStopAndSave={focus.stopAndSaveFocus}
          onStartBreak={focus.startBreak}
          onSkipBreak={focus.skipBreak}
          onOpenFullscreen={() => focus.setFullscreenOpen(true)}
        />
      </div>

      {/* Main Grid: Daily Plan + Priority Matrix + Gmail Review (left) & Focus Timer, Coming Up, Future Notes (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <DailyPlanCard
            plan={dailyPlan.plan}
            loading={dailyPlan.loading}
            generating={dailyPlan.generating}
            error={dailyPlan.error}
            hasSourceData={dailyPlan.hasSourceData}
            onReplan={dailyPlan.replan}
            onAddFirstTask={() => onAddTaskInQuadrant('q1')}
          />

          {/* 2x2 Priority Matrix */}
          <section
            aria-label="priority matrix"
            className="neo-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#3F292B]">
                  🧩 priority matrix
                </h2>
                <p className="font-mono-label text-xs text-[#3F292B]/70 mt-0.5 tabular-nums">
                  {totalOpen} open · {totalCompleted} completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => onAddTaskInQuadrant('q1')}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-bold cursor-pointer"
              >
                + new task
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {QUADRANT_KEYS.map((qKey) => (
                  <div
                    key={qKey}
                    className="h-36 rounded-2xl border-2 border-[#3F292B]/30 bg-[#FFFDD0]/60 animate-pulse"
                  />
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
                      className="rounded-[20px] border-[2.5px] border-[#3F292B] bg-[#FFFDD0]/55 p-4 flex flex-col justify-between min-h-[168px]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-label text-[11px] font-bold border-[1.5px] border-[#3F292B]"
                            style={{
                              backgroundColor: qMeta.bgHex,
                              color: qMeta.textHex,
                            }}
                          >
                            <span>{qMeta.emoji}</span>
                            <span>{qMeta.label}</span>
                          </span>
                          <span className="font-mono-label text-[11px] font-bold text-[#3F292B]/70 tabular-nums">
                            {qTasks.length}
                          </span>
                        </div>

                        {qTasks.length === 0 ? (
                          <div className="py-4 text-center space-y-2">
                            <p className="text-xs font-bold text-[#3F292B]/65">
                              no open tasks here yet ✨
                            </p>
                            <button
                              type="button"
                              onClick={() => onAddTaskInQuadrant(qKey)}
                              className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer hover:bg-[#FEFFAF]"
                            >
                              + add
                            </button>
                          </div>
                        ) : (
                          <ul className="space-y-2">
                            {qTasks.map((task) => {
                              const fontCss =
                                TASK_FONTS.find((f) => f.id === task.font)?.cssFamily ||
                                "'Bricolage Grotesque', sans-serif";
                              return (
                                <li
                                  key={task.id}
                                  className="flex items-start justify-between gap-2 bg-white border-2 border-[#3F292B] rounded-xl px-3 py-2"
                                >
                                  <div className="flex items-start gap-2 min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => void onToggleTask(task)}
                                      aria-label={`complete "${task.title}"`}
                                      className="w-5 h-5 mt-0.5 rounded border-2 border-[#3F292B] bg-white hover:bg-[#CDBDFF] shrink-0 cursor-pointer"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => onEditTask(task)}
                                      className="text-left min-w-0 flex-1 cursor-pointer"
                                      style={{ fontFamily: fontCss, color: task.color }}
                                    >
                                      <span className="block text-sm font-bold leading-snug break-words">
                                        {task.title}
                                      </span>
                                      {(task.dueAt ||
                                        task.snoozeCount > 0 ||
                                        task.futureNote ||
                                        task.source === 'classroom' ||
                                        task.source === 'gmail') && (
                                        <span className="flex flex-wrap items-center gap-1.5 font-mono-label text-[10px] text-[#3F292B]/70 mt-0.5">
                                          {task.dueAt && <span>{formatDueTimestamp(task.dueAt)}</span>}
                                          {task.source === 'classroom' && (
                                            <span className="text-[#004F49] font-bold">
                                              🏫 classroom
                                            </span>
                                          )}
                                          {task.source === 'gmail' && (
                                            <span className="text-[#66023C] font-bold">
                                              📧 gmail
                                            </span>
                                          )}
                                          {task.snoozeCount > 0 && (
                                            <span className="rounded-full bg-[#FEFFAF] border border-[#3F292B] px-1.5 text-[#3F292B] font-bold">
                                              😴 {task.snoozeCount}
                                            </span>
                                          )}
                                          {task.futureNote && <span aria-label="has note">💌</span>}
                                        </span>
                                      )}
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onSnoozeTask(task)}
                                    aria-label={`snooze "${task.title}"`}
                                    title="snooze task"
                                    className="w-7 h-7 rounded-lg hover:bg-[#FEFFAF] flex items-center justify-center text-[#3F292B]/75 hover:text-[#3F292B] shrink-0 cursor-pointer"
                                  >
                                    <Moon className="w-3.5 h-3.5" />
                                  </button>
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

          {/* 📥 New from Gmail Review List */}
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

        {/* Right Column: Focus Timer (desktop) + Coming Up + Future-You Notes */}
        <aside className="lg:col-span-4 space-y-5">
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
              sessions={focus.sessions}
              distractions={focus.distractions}
              onStartFocus={focus.startFocus}
              onPauseFocus={focus.pauseFocus}
              onResumeFocus={focus.resumeFocus}
              onStopAndSave={focus.stopAndSaveFocus}
              onStartBreak={focus.startBreak}
              onSkipBreak={focus.skipBreak}
              onOpenFullscreen={() => focus.setFullscreenOpen(true)}
            />
          </div>

          <div className="neo-card p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-[#3F292B]">📅 coming up</h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="font-mono-label text-xs font-bold text-[#670626] underline cursor-pointer"
              >
                calendar
              </button>
            </div>

            {clashes.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="w-full text-left rounded-xl border-2 border-[#3F292B] bg-[#FFBDC5] px-3 py-2 font-mono-label text-[11px] font-bold text-[#670626] cursor-pointer hover:bg-[#F4A2D0]"
              >
                ⚠️ {clashes.length} schedule {clashes.length === 1 ? 'clash' : 'clashes'} detected →
              </button>
            )}

            {eventsLoading ? (
              <div className="space-y-2.5">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="h-16 rounded-2xl border-2 border-[#3F292B]/25 bg-[#FFFDD0]/60 animate-pulse"
                  />
                ))}
              </div>
            ) : upcomingEvents.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-4 text-center space-y-2.5">
                <div className="text-2xl">🗓️</div>
                <p className="text-xs font-extrabold text-[#3F292B]">
                  no upcoming events yet ✨ add your first one
                </p>
                <p className="text-[11px] text-[#3F292B]/75 leading-relaxed">
                  track exams, hackathons, scan event posters, or sync with Google Calendar.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 cursor-pointer hover:bg-[#CDBDFF]"
                >
                  + add event →
                </button>
              </div>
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
                        className="w-full text-left rounded-2xl border-2 border-[#3F292B] bg-white px-3 py-2.5 flex items-center gap-3 hover:bg-[#FEFFAF]/60 transition-colors cursor-pointer"
                      >
                        <span
                          className="rounded-xl border border-[#3F292B] px-2.5 py-1.5 font-mono-label text-[10px] font-bold shrink-0 leading-none"
                          style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                        >
                          {dayNum} {monthShort}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-extrabold text-[#3F292B] truncate">
                            {ev.title}
                          </p>
                          <p className="font-mono-label text-[10px] text-[#3F292B]/70 truncate mt-0.5">
                            {meta.emoji} {typeLabel}
                            {ev.source === 'google_calendar' || ev.googleEventId
                              ? ' · 🔄 Google'
                              : ev.source === 'gmail'
                              ? ' · 📧 via gmail'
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
            onAddNote={(msg) => onAddFutureNote(msg)}
            onDeleteNote={onDeleteFutureNote}
          />
        </aside>
      </div>
    </div>
  );
};
