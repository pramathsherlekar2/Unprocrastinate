import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, Plus, RefreshCw, Settings, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { Logo } from '../../components/Logo';
import { ReadingRuler } from '../../components/ReadingRuler';
import { SkeletonCard } from '../../components/Skeleton';
import { getDeviceTimezone } from '../../lib/date';
import {
  DESKTOP_NAV_ITEMS,
  type ExtraTimePercent,
  type NavSection,
  type PetAccessoryId,
  type Quadrant,
  type TaskItem,
} from '../../types';
import { useAuth } from '../auth/AuthContext';
import { useEvents } from '../calendar/useEvents';
import { useExamPlans } from '../examPlanner/useExamPlans';
import { FocusFullscreenModal } from '../focus/FocusFullscreenModal';
import { useFocus } from '../focus/useFocus';
import { formatReminderTime, getNowInTimezone } from '../habits/habitUtils';
import { useHabitReminders } from '../habits/useHabitReminders';
import { usePushScheduler } from '../notifications/usePushScheduler';
import { useHabits } from '../habits/useHabits';
import { HomeView } from '../home/HomeView';
import { computeDeadlineRisk } from '../home/deadlineRisk';
import { useDailyPlan } from '../home/useDailyPlan';
import { useHypeWall } from '../hypeWall/useHypeWall';
import { SettingsModal } from '../integrations/SettingsModal';
import { useWorkspaceSync } from '../integrations/useWorkspaceSync';
import { useManifest } from '../manifest/useManifest';
import { NotificationBanner, NotificationSettingsPanel } from '../notifications/NotificationUI';
import { useSmartNotifications } from '../notifications/useSmartNotifications';
import { PetCollectionModal } from '../pets/PetCollectionModal';
import { PetCompanionCard } from '../pets/PetCompanionCard';
import { PetProvider, type PetContextValue } from '../pets/PetContext';
import { PetRoamingLayer } from '../pets/PetRoamingLayer';
import { DEFAULT_PET_SETTINGS } from '../pets/petCatalog';
import { PetUnlockModal } from '../pets/PetUnlockModal';
import { usePets } from '../pets/usePets';
import { ProfileModal } from '../profile/ProfileModal';
import { LevelUpCelebrationModal } from '../rewards/LevelUpCelebrationModal';
import { getLevelProgress, resolveThemeById } from '../rewards/levelSystem';
import { computeDailyStreak } from '../rewards/progression';
import { RewardsModal } from '../rewards/RewardsModal';
import { HomeSubscriptionsCard } from '../subscriptions/HomeSubscriptionsCard';
import { useSubscriptions } from '../subscriptions/useSubscriptions';
import { useSidekick } from '../sidekick/useSidekick';
import { SnoozeModal } from '../snooze/SnoozeModal';
import { useFutureNotes } from '../snooze/useFutureNotes';
import { useStudyLab } from '../studyLab/useStudyLab';
import { useTimetable } from '../timetable/useTimetable';
import { TodoPageView } from '../todos/TodoPageView';
import { TaskModal } from '../todos/TaskModal';
import { useTasks, type TaskInput } from '../todos/useTasks';
import { ambientAudio } from '../focus/AmbientAudioEngine';
import { GentleModeProvider } from '../../lib/gentleMode';
import { SaveErrorToast } from '../../components/SaveErrorToast';
import { DEFAULT_DAY_WINDOW, type DayWindow } from '../../lib/freeTime';
import { PlaceBanner, PlacesBar } from '../places/PlacesBar';
import { usePlaces } from '../places/usePlaces';
import { useSemesterMap } from '../semesterMap/useSemesterMap';
import { FreshStartModal, overdueTasks } from '../todos/FreshStartModal';
import { DeadlineWeatherCard } from '../weather/DeadlineWeatherCard';
import { EffortReceiptsModal, type EffortSources } from '../wellbeing/EffortReceiptsModal';
import { GrowthPanel, ResultsShieldPanel } from '../wellbeing/GrowthPanel';
import { LowMoodPanel } from '../wellbeing/LowMoodPanel';
import { ResultsDayHomeCard } from '../wellbeing/ResultsDayHomeCard';
import { useGrowth, useResultsDays } from '../wellbeing/useGrowth';
import { useLowMood } from '../wellbeing/useLowMood';
import { FocusSupportPanel } from '../wellbeing/FocusSupportPanel';
import { HelpNowSheet } from '../wellbeing/HelpNowSheet';
import { QuickCaptureDrawer } from '../wellbeing/QuickCaptureDrawer';
import { RewardOfferModal } from '../wellbeing/RewardOfferModal';
import { TinyStepStarterModal } from '../wellbeing/TinyStepStarterModal';
import { isHardTask, useFocusSupport } from '../wellbeing/useFocusSupport';
import { useSocialSupport } from '../wellbeing/useSocialSupport';
import { useToughTimeSupport } from '../wellbeing/useToughTimeSupport';
import { SupportOnboardingModal } from '../wellbeing/SupportOnboardingModal';
import { WindDownOverlay } from '../wellbeing/WindDownOverlay';
import { useAccessibility } from '../wellbeing/useAccessibility';
import { useSleepSupport } from '../wellbeing/useSleepSupport';
import { useWellbeing } from '../wellbeing/useWellbeing';

const HabitTrackerView = lazy(() =>
  import('../habits/HabitTrackerView').then((m) => ({ default: m.HabitTrackerView }))
);
const EventCalendarView = lazy(() =>
  import('../calendar/EventCalendarView').then((m) => ({ default: m.EventCalendarView }))
);
const StudyLabView = lazy(() =>
  import('../studyLab/StudyLabView').then((m) => ({ default: m.StudyLabView }))
);
const SidekickView = lazy(() =>
  import('../sidekick/SidekickView').then((m) => ({ default: m.SidekickView }))
);
const ManifestView = lazy(() =>
  import('../manifest/ManifestView').then((m) => ({ default: m.ManifestView }))
);
const HypeWallView = lazy(() =>
  import('../hypeWall/HypeWallView').then((m) => ({ default: m.HypeWallView }))
);
const LoreDropView = lazy(() =>
  import('../loreDrop/LoreDropView').then((m) => ({ default: m.LoreDropView }))
);
const SemesterMapView = lazy(() =>
  import('../semesterMap/SemesterMapView').then((m) => ({ default: m.SemesterMapView }))
);
const WellbeingView = lazy(() =>
  import('../wellbeing/WellbeingView').then((m) => ({ default: m.WellbeingView }))
);
const SubscriptionsView = lazy(() =>
  import('../subscriptions/SubscriptionsView').then((m) => ({ default: m.SubscriptionsView }))
);

const LazyViewFallback: React.FC = () => (
  <div className="space-y-4">
    <SkeletonCard heightClass="h-24" className="bg-white/80" />
    <SkeletonCard heightClass="h-64" className="bg-white/80" />
  </div>
);

const MOBILE_TABS: { id: NavSection; emoji: string; label: string }[] = [
  { id: 'home', emoji: '🏠', label: 'home' },
  { id: 'todo', emoji: '✅', label: 'to-do' },
  { id: 'habits', emoji: '🔥', label: 'habits' },
  { id: 'calendar', emoji: '📅', label: 'calendar' },
  { id: 'sidekick', emoji: '🤖', label: 'sidekick' },
];

const MORE_MENU_ITEMS: { id: NavSection; emoji: string; label: string }[] = [
  { id: 'subscriptions', emoji: '💳', label: 'Subscriptions' },
  { id: 'wellbeing', emoji: '🌱', label: 'Wellbeing' },
  { id: 'study', emoji: '🧪', label: 'Study Lab' },
  { id: 'map', emoji: '🗺️', label: 'Semester Map' },
  { id: 'manifest', emoji: '✨', label: 'Manifest mode' },
  { id: 'hype', emoji: '💬', label: 'Hype wall' },
  { id: 'lore', emoji: '📜', label: 'Lore Drop' },
];

export const AppShell: React.FC = () => {
  const {
    user,
    profile,
    firstName,
    levelUpEvent,
    dismissLevelUp,
    signOutUser,
    syncStreak,
    equipRewards,
    updatePetSettings,
    calendarAccessToken,
    connectGoogleCalendar,
    clearCalendarToken,
    setMemoryEnabled,
  } = useAuth();
  const {
    tasks,
    loading,
    hasMoreTasks,
    loadMoreTasks,
    addTask,
    rescheduleTask,
    setTaskPlace,
    updateTaskSubtasksAndRoles,
    toggleTask,
    updateTask,
    snoozeTask,
    deleteTask,
    reorderPair,
    syncClassroomTasks,
  } = useTasks();
  const {
    habits,
    logs,
    loading: habitsLoading,
    hasMoreLogs,
    loadMoreLogs,
    addHabit,
    updateHabit,
    toggleArchiveHabit,
    deleteHabit,
    toggleHabitLog,
  } = useHabits();
  const wellbeing = useWellbeing();
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  // Friends study room invite link: /?room=CODE opens Study Lab → study with friends.
  const [inviteRoomCode] = useState<string | null>(() => {
    try {
      const code = new URLSearchParams(window.location.search).get('room');
      return code ? code.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || null : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!inviteRoomCode) return;
    setActiveSection('study');
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch {
      /* ignore */
    }
  }, [inviteRoomCode]);
  const [windDownModalOpen, setWindDownModalOpen] = useState(false);
  const [snoozingTask, setSnoozingTask] = useState<TaskItem | null>(null);
  const [helpNowOpen, setHelpNowOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileNavOpen]);
  const [rewardOfferTitle, setRewardOfferTitle] = useState<string | null>(null);
  const [effortOpen, setEffortOpen] = useState(false);
  const [extraTimePercent, setExtraTimePercent] = useState<ExtraTimePercent>(0);
  const [dismissedCurfew, setDismissedCurfew] = useState<{ caffeine: boolean; screen: boolean }>({
    caffeine: false,
    screen: false,
  });
  const [morningWorriesDismissed, setMorningWorriesDismissed] = useState(false);

  const focus = useFocus(extraTimePercent);
  const sleepSupport = useSleepSupport(
    wellbeing.supportProfile.sleep,
    focus.sessions,
    activeSection === 'wellbeing' ||
      activeSection === 'home' ||
      activeSection === 'lore' ||
      windDownModalOpen
  );
  const accessibility = useAccessibility(
    wellbeing.supportProfile.learning,
    sleepSupport.windDownActive
  );

  useEffect(() => {
    setExtraTimePercent(accessibility.settings.extraTimePercent);
  }, [accessibility.settings.extraTimePercent]);

  const {
    notes: futureNotes,
    loading: notesLoading,
    addFutureNote,
    deleteFutureNote,
  } = useFutureNotes(activeSection === 'home' || snoozingTask !== null);
  const {
    events,
    loading: eventsLoading,
    hasMoreEvents,
    loadMoreEvents,
    addEvent,
    updateEvent,
    deleteEvent,
    saveOutcome,
    linkGoogleEventId,
    importFromGoogleCalendar,
  } = useEvents();
  const {
    slots: timetableSlots,
    loading: timetableLoading,
    addSlot: addTimetableSlot,
    updateSlot: updateTimetableSlot,
    deleteSlot: deleteTimetableSlot,
  } = useTimetable();
  const {
    plans: examPlans,
    loading: examPlansLoading,
    savePlan: saveExamPlan,
    markSessionsAdded,
    deletePlan: deleteExamPlan,
  } = useExamPlans(activeSection === 'calendar');

  const userTimezone = profile?.timezone || getDeviceTimezone();
  const {
    zonedNow,
    activeReminders,
    dismissReminder,
    notificationPermission,
    requestNotificationPermission,
  } = useHabitReminders(habits, logs, userTimezone, sleepSupport.sleepQuietWindow);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultQuadrant, setDefaultQuadrant] = useState<Quadrant>('q1');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [petUnlockOpen, setPetUnlockOpen] = useState(false);
  const [starterHeroOpen, setStarterHeroOpen] = useState(false);
  const [petCollectionOpen, setPetCollectionOpen] = useState(false);
  const [petCollectionTab, setPetCollectionTab] = useState<'companions' | 'room' | 'journal'>(
    'companions'
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const petActionsRef = useRef<Pick<
    PetContextValue,
    'triggerTaskAdded' | 'triggerTaskCompleted' | 'triggerCelebrate'
  > | null>(null);

  const subscriptionsApi = useSubscriptions(
    activeSection === 'subscriptions' || activeSection === 'home'
  );

  const workspaceSync = useWorkspaceSync({
    tasks,
    tasksLoading: loading,
    events,
    eventsLoading,
    addTask,
    syncClassroomTasks,
    addEvent,
  });

  const sidekick = useSidekick({
    enabled: activeSection === 'sidekick',
    firstName,
    profile,
    timezone: userTimezone,
    tasks,
    events,
    habits,
    habitLogs: logs,
    timetableSlots,
    addTask,
    toggleTask,
    deleteTask,
    addEvent,
    deleteEvent,
    addHabit,
    deleteHabit,
    launchFocus: ({ mode, minutes, taskId }) => {
      focus.setMode(mode);
      if (mode === 'timer') focus.setFocusMinutes(minutes);
      focus.setLinkedTaskId(taskId);
      focus.startFocus(true);
    },
    stopFocus: focus.stopAndSaveFocus,
  });

  const dailyPlan = useDailyPlan({
    enabled: activeSection === 'home',
    timezone: userTimezone,
    tasks,
    tasksLoading: loading,
    habits,
    habitLogs: logs,
    habitsLoading,
    events,
    eventsLoading,
    timetableSlots,
    timetableLoading,
    sleepQuietWindow: sleepSupport.sleepQuietWindow,
  });

  const focusSupport = useFocusSupport({
    supportFocusEnabled: wellbeing.supportProfile.focus,
    timetableSlots,
    events,
    sleepQuietWindow: sleepSupport.sleepQuietWindow,
    focusElapsedSeconds: focus.elapsedFocusSeconds,
    isFocusRunning: focus.phase === 'running',
    needRewards:
      activeSection === 'wellbeing' ||
      activeSection === 'home' ||
      activeSection === 'todo' ||
      rewardOfferTitle !== null,
    needCaptures: activeSection === 'wellbeing' || quickCaptureOpen,
  });
  const socialSupport = useSocialSupport(
    wellbeing.supportProfile.social,
    activeSection === 'wellbeing'
  );
  const toughTimeSupport = useToughTimeSupport(wellbeing.supportProfile.toughTime, {
    needJournal: activeSection === 'wellbeing',
    needContacts: activeSection === 'wellbeing' || activeSection === 'home' || helpNowOpen,
  });
  const calmInterface = toughTimeSupport.toughTimeEnabled && toughTimeSupport.config.calmInterface;
  const [tinyStarterTask, setTinyStarterTask] = useState<TaskItem | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('calm-ui', calmInterface);
    return () => document.documentElement.classList.remove('calm-ui');
  }, [calmInterface]);

  // Study-with-me ambient sound only plays while a focus block is running.
  const ambientPreset =
    focusSupport.focusEnabled && focusSupport.config.bodyDoublingEnabled && focus.phase === 'running'
      ? focusSupport.config.ambientSound
      : 'off';
  useEffect(() => {
    if (ambientPreset === 'off') ambientAudio.stop();
    else ambientAudio.start(ambientPreset);
  }, [ambientPreset]);
  useEffect(() => () => ambientAudio.stop(), []);

  const addTaskWithPet = useCallback(
    async (input: TaskInput) => {
      const id = await addTask(input);
      if (id) petActionsRef.current?.triggerTaskAdded(input.title);
      return id;
    },
    [addTask]
  );

  const handleToggleTask = async (task: TaskItem) => {
    await toggleTask(task);
    if (!task.completed) {
      petActionsRef.current?.triggerTaskCompleted(task.title);
    }
    if (
      !task.completed &&
      focusSupport.focusEnabled &&
      focusSupport.rewards.length > 0 &&
      isHardTask(task)
    ) {
      setRewardOfferTitle(task.title);
    }
  };

  const openQuietRooms = () => {
    setActiveSection('wellbeing');
    window.setTimeout(() => {
      document.getElementById('quiet-rooms')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 350);
  };

  const focusCardExtras = focusSupport.focusEnabled
    ? {
        focusSupportEnabled: true,
        bedtimeHhmm: sleepSupport.sleepEnabled ? sleepSupport.derived.bedtime : null,
        bodyDoublingEnabled: focusSupport.config.bodyDoublingEnabled,
        ambientSound: focusSupport.config.ambientSound,
        onToggleBodyDoubling: () =>
          void focusSupport.saveFocusConfig({
            bodyDoublingEnabled: !focusSupport.config.bodyDoublingEnabled,
          }),
        onChangeAmbientSound: (sound: 'off' | 'rain' | 'brown' | 'hum') =>
          void focusSupport.saveFocusConfig({ ambientSound: sound }),
        onOpenQuietRooms: socialSupport.socialEnabled ? openQuietRooms : undefined,
      }
    : undefined;

  const studyLab = useStudyLab(
    activeSection === 'study' || activeSection === 'map' || effortOpen
  );

  // ---- Part 4: mood, gentle mode, growth, results day ----
  const lowMood = useLowMood(wellbeing.supportProfile.lowMood, {
    needCheckIns: activeSection === 'wellbeing',
    includeLoreWhenOpen: activeSection === 'lore',
    needTools: activeSection === 'wellbeing',
  });
  const growth = useGrowth(
    activeSection === 'wellbeing' ||
      effortOpen ||
      (activeSection === 'lore' && lowMood.config.includeWellbeingInLore)
  );
  const resultsDays = useResultsDays(
    events,
    activeSection === 'wellbeing' || activeSection === 'home'
  );
  const autoGentleToday = Boolean(
    resultsDays.todayRecord && lowMood.config.resultsGentleOffKey !== resultsDays.today
  );
  const gentleActive = lowMood.config.gentleMode || autoGentleToday;
  const [freshStartOpen, setFreshStartOpen] = useState(false);
  const effortSources: EffortSources = useMemo(
    () => ({
      tasks,
      focusSessions: focus.sessions,
      habitLogs: logs,
      flashcards: studyLab.flashcards,
      quizzes: studyLab.quizzes,
    }),
    [tasks, focus.sessions, logs, studyLab.flashcards, studyLab.quizzes]
  );
  const overdueCount = useMemo(() => overdueTasks(tasks).length, [tasks]);
  useEffect(() => {
    document.documentElement.classList.toggle('gentle-ui', gentleActive);
    return () => document.documentElement.classList.remove('gentle-ui');
  }, [gentleActive]);

  // ---- Part 5: places, semester map, day window ----
  const placesApi = usePlaces();
  const semesterMap = useSemesterMap(activeSection === 'map' || activeSection === 'lore');
  const dayWindow: DayWindow = sleepSupport.sleepEnabled
    ? { wake: sleepSupport.derived.wakeTime, bedtime: sleepSupport.derived.bedtime }
    : DEFAULT_DAY_WINDOW;

  const petUnlockMetrics = useMemo(() => {
    const totalFocusSeconds = focus.sessions.reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0);
    const bossesDefeated = semesterMap.bosses.filter((b) => b.defeated).length;
    const completedTasksCount = tasks.filter((t) => t.completed).length;
    return {
      streak: profile?.currentStreak ?? 0,
      totalFocusSeconds,
      bossesDefeated,
      completedTasksCount,
      totalHabitLogsCount: logs.length,
      focusSessionsCount: focus.sessions.length,
    };
  }, [focus.sessions, semesterMap.bosses, tasks, profile?.currentStreak, logs.length]);

  const petsApi = usePets(petUnlockMetrics);
  const listTasks = useMemo(
    () => (placesApi.activePlaceId ? tasks.filter((t) => t.placeId === placesApi.activePlaceId) : tasks),
    [tasks, placesApi.activePlaceId]
  );

  const dueFlashcards = useMemo(() => {
    const now = Date.now();
    return studyLab.flashcards.filter((c) => c.dueAtMs <= now).length;
  }, [studyLab.flashcards]);

  const smartNotifications = useSmartNotifications({
    tasks,
    events,
    subscriptions: subscriptionsApi.subscriptions,
    timetableSlots,
    habitLogs: logs,
    dueFlashcards,
    streak: profile?.currentStreak ?? 0,
    timezone: userTimezone,
    permission: notificationPermission,
    ready: !loading && !eventsLoading && !habitsLoading && !subscriptionsApi.loading && Boolean(profile),
    sleepQuietWindow: sleepSupport.sleepQuietWindow,
    gentle: gentleActive,
  });

  const handleAlertDone = (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (task && !task.completed) void toggleTask(task);
  };
  const handleAlertSnooze = (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (task) setSnoozingTask(task);
  };
  const handleAlertFocus = (taskId: string) => {
    focus.setLinkedTaskId(taskId);
    focus.startFocus(true);
  };

  const renderSmartBanner = () => (
    <NotificationBanner
      alerts={smartNotifications.alerts}
      onDismiss={smartNotifications.dismissAlert}
      onDone={handleAlertDone}
      onSnooze={handleAlertSnooze}
      onFocus={handleAlertFocus}
      onOpenSection={(section) => setActiveSection(section)}
    />
  );

  const renderWellbeingBanners = (compact = false) => (
    <>
      {sleepSupport.shouldShowWindDownBanner && (
        <div
          className={`${compact ? 'mb-4 p-3.5 rounded-[20px]' : 'mb-6 px-5 py-3.5 rounded-[24px]'} border-2 border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] flex flex-wrap items-center justify-between gap-2.5`}
        >
          <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="sleep" size={20} />
            <span>
              wind-down started ({sleepSupport.derived.windDownStart}) — dim the screen, park tomorrow&apos;s worries &amp; breathe?
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sleepSupport.setWindDownActive(true);
                setWindDownModalOpen(true);
              }}
              className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
            >
              enter wind-down
            </button>
            <button
              type="button"
              onClick={sleepSupport.dismissWindDownBanner}
              className="neo-pill bg-white text-[#3F292B] px-3.5 py-1.5 cursor-pointer"
            >
              not tonight
            </button>
          </div>
        </div>
      )}

      {sleepSupport.windDownActive && !windDownModalOpen && (
        <div
          className={`${compact ? 'mb-4 p-3 rounded-[20px]' : 'mb-5 px-5 py-3 rounded-[24px]'} border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] flex flex-wrap items-center justify-between gap-2`}
        >
          <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="sleep" size={18} />
            <span>dim warm wind-down theme is active</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWindDownModalOpen(true)}
              className="neo-pill bg-[#670626] text-[#FFFDD0] px-3 py-1 cursor-pointer"
            >
              open wind-down
            </button>
            <button
              type="button"
              onClick={() => sleepSupport.setWindDownActive(false)}
              className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
            >
              turn off dim theme
            </button>
          </div>
        </div>
      )}

      {sleepSupport.inCaffeineCurfew && !dismissedCurfew.caffeine && (
        <div
          className={`${compact ? 'mb-4 p-3 rounded-[20px]' : 'mb-5 px-5 py-3 rounded-[24px]'} border-2 border-[#3F292B] bg-[#FFFDD0] shadow-[3px_3px_0_#3F292B] flex flex-wrap items-center justify-between gap-2`}
        >
          <span className="text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="coffee" size={18} />
            <span>
              gentle caffeine curfew ({sleepSupport.derived.caffeineCurfewTime}) — skipping caffeine now keeps sleep deeper tonight.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setDismissedCurfew((p) => ({ ...p, caffeine: true }))}
            className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
          >
            got it
          </button>
        </div>
      )}

      {sleepSupport.inScreenCurfew && !dismissedCurfew.screen && !sleepSupport.windDownActive && (
        <div
          className={`${compact ? 'mb-4 p-3 rounded-[20px]' : 'mb-5 px-5 py-3 rounded-[24px]'} border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] flex flex-wrap items-center justify-between gap-2`}
        >
          <span className="text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="phone" size={18} />
            <span>
              screen curfew ({sleepSupport.derived.screenCurfewTime}) — good time to lower brightness or wrap up tonight.
            </span>
          </span>
          <button
            type="button"
            onClick={() => setDismissedCurfew((p) => ({ ...p, screen: true }))}
            className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
          >
            got it
          </button>
        </div>
      )}

      {!sleepSupport.inWindDownWindow &&
        sleepSupport.morningWorries.length > 0 &&
        !morningWorriesDismissed &&
        activeSection !== 'wellbeing' && (
          <div
            className={`${compact ? 'mb-4 p-3 rounded-[20px]' : 'mb-5 px-5 py-3 rounded-[24px]'} border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] flex flex-wrap items-center justify-between gap-2`}
          >
            <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
              <Emoji name="sunrise" size={18} />
              <span>
                you parked {sleepSupport.morningWorries.length} note
                {sleepSupport.morningWorries.length === 1 ? '' : 's'} for this morning
              </span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('wellbeing')}
                className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1 cursor-pointer"
              >
                view in wellbeing →
              </button>
              <button
                type="button"
                onClick={() => setMorningWorriesDismissed(true)}
                className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
              >
                dismiss
              </button>
            </div>
          </div>
        )}
    </>
  );

  const manifest = useManifest({
    timezone: userTimezone,
    tasks,
    habits,
    habitLogs: logs,
    focusSessions: focus.sessions,
    manifestOpen: activeSection === 'manifest',
    goalsEnabled:
      activeSection === 'manifest' || activeSection === 'hype' || activeSection === 'home',
    homeSummaryEnabled: activeSection === 'manifest' || activeSection === 'home',
  });

  const hypeWall = useHypeWall({
    timezone: userTimezone,
    events,
    streak: profile?.currentStreak ?? 0,
    firstName,
    goals: manifest.goals,
    sleepQuietWindow: sleepSupport.sleepQuietWindow,
    quotesEnabled:
      activeSection === 'hype' ||
      activeSection === 'home' ||
      activeSection === 'manifest' ||
      focus.fullscreenOpen ||
      snoozingTask !== null,
  });

  const pushScheduler = usePushScheduler({
    uid: user?.uid,
    ready: !loading && !eventsLoading && !habitsLoading && !subscriptionsApi.loading && Boolean(profile),
    timezone: userTimezone,
    gentle: gentleActive,
    settings: smartNotifications.settings,
    upcoming: smartNotifications.upcoming,
    habits,
    habitLogs: logs,
    tasks,
    streak: profile?.currentStreak ?? 0,
    dueFlashcards,
    subscriptions: subscriptionsApi.subscriptions,
    sleepQuietWindow: sleepSupport.sleepQuietWindow,
    windDown: {
      enabled: Boolean(sleepSupport.sleepEnabled && sleepSupport.settings.windDownNotify),
      startHhmm: sleepSupport.derived.windDownStart || null,
    },
    hype: {
      enabled: Boolean(hypeWall.settings?.notificationsEnabled),
      times: hypeWall.settings?.reminderTimes ?? [],
    },
  });
  void pushScheduler;


  const deadlineRisk = useMemo(
    () =>
      computeDeadlineRisk({
        tasks,
        events,
        timetableSlots,
        timezone: userTimezone,
      }),
    [tasks, events, timetableSlots, userTimezone]
  );

  const handleReplanWithSidekick = (prompt: string) => {
    setActiveSection('sidekick');
    void sidekick.sendMessage({
      text: prompt,
      modeOverride: 'study',
      forceNewChat: true,
    });
  };

  const handleAskSidekickFromStudy = (prompt: string) => {
    setActiveSection('sidekick');
    void sidekick.sendMessage({
      text: prompt,
      modeOverride: 'study',
      forceNewChat: true,
    });
  };

  const hasProfile = Boolean(profile);
  const profileStreak = profile?.currentStreak ?? 0;

  useEffect(() => {
    if (loading || habitsLoading || !hasProfile) return;
    const computed = computeDailyStreak(tasks, logs, userTimezone);
    if (computed !== profileStreak) {
      void syncStreak(computed);
    }
  }, [tasks, logs, userTimezone, loading, habitsLoading, hasProfile, profileStreak, syncStreak]);

  const activeThemeDef = useMemo(
    () => resolveThemeById(profile?.activeTheme, profile?.level ?? 0),
    [profile?.activeTheme, profile?.level]
  );
  const themeBg = activeThemeDef.bgHex;
  const isDarkTheme = Boolean(
    activeThemeDef.isDark &&
      !sleepSupport.windDownActive &&
      accessibility.settings.tint === 'default'
  );

  const levelProgress = useMemo(
    () => getLevelProgress(profile?.xp ?? 0, profile?.level ?? 0),
    [profile?.xp, profile?.level]
  );

  const todayStatsForPet = useMemo(() => {
    const todayNow = getNowInTimezone(userTimezone);
    const todayKey = todayNow.dateKey;
    const tasksCompletedToday = tasks.filter((t) => {
      if (!t.completed || !t.completedAt?.toDate) return false;
      return getNowInTimezone(userTimezone, t.completedAt.toDate()).dateKey === todayKey;
    }).length;
    const openTasksCount = tasks.filter((t) => !t.completed).length;
    const todayFocusSessions = focus.sessions.filter((s) => {
      const dt = (s.endedAt ?? s.startedAt)?.toDate?.();
      return dt ? getNowInTimezone(userTimezone, dt).dateKey === todayKey : false;
    });
    const focusSecondsToday = todayFocusSessions.reduce(
      (sum, s) => sum + (s.durationSeconds ?? 0),
      0
    );
    const dueHabitsToday = habits.filter(
      (h) => !h.archived && h.days.includes(todayNow.weekday)
    );
    const doneHabitIdsToday = new Set(
      logs.filter((l) => l.done && l.date === todayKey).map((l) => l.habitId)
    );
    const habitsDoneToday = dueHabitsToday.filter((h) => doneHabitIdsToday.has(h.id)).length;
    return {
      tasksCompletedToday,
      openTasksCount,
      focusMinutesToday: Math.round(focusSecondsToday / 60),
      focusSessionsToday: todayFocusSessions.length,
      habitsDoneToday,
      habitsDueToday: dueHabitsToday.length,
    };
  }, [tasks, focus.sessions, habits, logs, userTimezone]);

  useEffect(() => {
    if (levelUpEvent?.id) {
      petActionsRef.current?.triggerCelebrate(`level ${levelUpEvent.toLevel}! victory lap! 🎉`);
    }
  }, [levelUpEvent?.id, levelUpEvent?.toLevel]);

  const openPetCollection = useCallback((tab: 'companions' | 'room' | 'journal' = 'companions') => {
    setPetCollectionTab(tab);
    setPetCollectionOpen(true);
  }, []);

  const homePetCard = (
    <PetCompanionCard
      pet={petsApi.activePet}
      userLevel={levelProgress.level}
      pendingUnlocks={petsApi.pendingPetUnlocks}
      xpRemainingToLevel1={levelProgress.level === 0 ? levelProgress.xpRemaining : 0}
      tasksCompletedToday={todayStatsForPet.tasksCompletedToday}
      focusMinutesToday={todayStatsForPet.focusMinutesToday}
      streak={profile?.currentStreak ?? 0}
      lowMoodActive={lowMood.lowMoodEnabled && gentleActive}
      timezone={userTimezone}
      sleepQuietWindow={sleepSupport.sleepQuietWindow}
      onOpenCollection={openPetCollection}
      onOpenUnlock={() => setPetUnlockOpen(true)}
    />
  );

  const homeSubscriptionsCard = (
    <HomeSubscriptionsCard
      subscriptions={subscriptionsApi.subscriptions}
      onOpenSubscriptions={() => setActiveSection('subscriptions')}
      onMarkPaid={subscriptionsApi.markPaid}
    />
  );

  const linkedFocusTask = useMemo(
    () => tasks.find((t) => t.id === focus.linkedTaskId) ?? null,
    [tasks, focus.linkedTaskId]
  );

  const avatarPhoto = profile?.photoURL || user?.photoURL || null;
  const avatarInitial = (profile?.name || user?.displayName || user?.email || 'U')
    .trim()
    .charAt(0)
    .toUpperCase();

  const openNewTaskModal = (quadrant: Quadrant = 'q1') => {
    setEditingTask(null);
    setDefaultQuadrant(quadrant);
    setModalOpen(true);
  };

  const openEditTaskModal = (task: TaskItem) => {
    setEditingTask(task);
    setDefaultQuadrant(task.quadrant);
    setModalOpen(true);
  };

  const handleSaveModal = async (input: TaskInput) => {
    if (editingTask) {
      await updateTask(editingTask.id, input);
    } else {
      await addTaskWithPet(input);
    }
  };

  const createMultipleTasks = async (items: TaskInput[]) => {
    for (const item of items) {
      await addTaskWithPet(item);
    }
  };

  const desktopSection: NavSection = activeSection;
  const openTaskCount = tasks.filter((t) => !t.completed).length;

  const renderSettingsButton = () => {
    const pendingCount = workspaceSync.pendingGmailItems.length;
    return (
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="open settings and connected apps"
        className="h-11 px-3.5 rounded-full border-2 border-[#3F292B] bg-white shadow-[4px_4px_0_#3F292B] inline-flex items-center gap-2 font-mono-label text-[0.8125rem] font-medium text-[#3F292B] cursor-pointer hover:bg-[#FEFFAF] transition-all duration-150 hover:-translate-y-0.5 shrink-0"
      >
        <Settings className="w-4 h-4" />
        <span className="hidden sm:inline">settings</span>
        {pendingCount > 0 && (
          <span className="rounded-full bg-[#670626] text-[#FFFDD0] px-2 py-0.5 text-[0.8125rem] leading-none tabular-nums">
            {pendingCount}
          </span>
        )}
      </button>
    );
  };

  const renderAvatarButton = () => (
    <button
      type="button"
      onClick={() => setProfileMenuOpen((v) => !v)}
      aria-label="open profile and more menu"
      aria-expanded={profileMenuOpen}
      className="w-11 h-11 rounded-full border-2 border-[#3F292B] bg-[#FFBDC5] shadow-[4px_4px_0_#3F292B] overflow-hidden flex items-center justify-center font-extrabold text-[0.875rem] text-[#3F292B] cursor-pointer transition-all duration-150 hover:-translate-y-0.5 shrink-0"
    >
      {avatarPhoto ? (
        <img
          src={avatarPhoto}
          alt={profile?.name || 'profile'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{avatarInitial}</span>
      )}
    </button>
  );

  const wellbeingLore = lowMood.lowMoodEnabled && lowMood.config.includeWellbeingInLore
    ? {
        checkIns: lowMood.checkIns.map((c) => ({ dateKey: c.dateKey, mood: c.mood })),
        toolkit: growth.logs.map((l) => ({ skill: l.skill, createdAt: l.createdAt })),
      }
    : null;

  const homeTopSlot = (
    <div className="space-y-4">
      {gentleActive && (
        <div className="neo-card-sm bg-[#CAD183]/60 px-4 py-3 text-[0.9375rem] font-bold text-[#3F292B] flex flex-wrap items-center justify-between gap-2">
          <span>🌿 gentle mode is on — one small thing at a time is plenty today.</span>
          {lowMood.config.gentleMode && (
            <button
              type="button"
              onClick={() => void lowMood.saveConfig({ gentleMode: false })}
              className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
            >
              turn off
            </button>
          )}
        </div>
      )}
      <PlaceBanner placesApi={placesApi} tasks={tasks} onOpenTodo={() => setActiveSection('todo')} />
      <ResultsDayHomeCard
        results={resultsDays}
        effortSources={effortSources}
        contacts={toughTimeSupport.contacts}
        autoGentleActive={autoGentleToday}
        onTurnOffGentleToday={() => void lowMood.saveConfig({ resultsGentleOffKey: resultsDays.today })}
        onOpenHelpNow={() => setHelpNowOpen(true)}
      />
      {overdueCount >= 5 && (
        <button
          type="button"
          onClick={() => setFreshStartOpen(true)}
          className="w-full text-left neo-card-sm bg-[#FFFDD0] px-4 py-3 font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-2 cursor-pointer"
        >
          🌱 {overdueCount} things piled up. want a fresh start? one tap, no guilt.
        </button>
      )}
      <DeadlineWeatherCard tasks={tasks} events={events} slots={timetableSlots} dayWindow={dayWindow} onReschedule={rescheduleTask} />
    </div>
  );

  const todoHeaderSlot = (
    <PlacesBar
      placesApi={placesApi}
      tasks={tasks}
      freshStart={{ overdueCount, onOpen: () => setFreshStartOpen(true) }}
    />
  );

  const part4Panels = (
    <>
      <LowMoodPanel
        lowMood={lowMood}
        supportToggleActive={wellbeing.supportProfile.lowMood}
        onOpenHelpNow={() => setHelpNowOpen(true)}
        onAddGoodThingAsTask={async (title) => {
          await addTask({ title, quadrant: 'q2', font: 'Bricolage Grotesque', color: '#355E3B', dueAt: null });
        }}
        onGoodThingDone={() => void growth.logSkill('good_thing')}
        onOpenEffortReceipts={() => setEffortOpen(true)}
      />
      <GrowthPanel growth={growth} onOpenEffortReceipts={() => setEffortOpen(true)} />
      <ResultsShieldPanel results={resultsDays} events={events} />
    </>
  );

  const openTasksForFocus = tasks.filter((t) => !t.completed);
  const moveCaptureToTask = async (capture: { id: string; text: string }) => {
    await addTask({
      title: capture.text.slice(0, 200),
      quadrant: 'q2',
      font: 'Bricolage Grotesque',
      color: '#3F292B',
      dueAt: null,
    });
    await focusSupport.deleteCapture(capture.id);
  };
  const moveCaptureToNote = async (capture: { id: string; text: string }) => {
    await addFutureNote(capture.text.slice(0, 280));
    await focusSupport.deleteCapture(capture.id);
  };
  const focusPanel = (
    <FocusSupportPanel
      focusEnabled={focusSupport.focusEnabled}
      supportToggleActive={wellbeing.supportProfile.focus}
      config={focusSupport.config}
      rewards={focusSupport.rewards}
      captures={focusSupport.captures}
      onSaveConfig={focusSupport.saveFocusConfig}
      onAddReward={focusSupport.addReward}
      onDeleteReward={focusSupport.deleteReward}
      onOpenQuickCapture={() => setQuickCaptureOpen(true)}
      onMoveCaptureToTask={moveCaptureToTask}
      onMoveCaptureToNote={moveCaptureToNote}
      onDeleteCapture={focusSupport.deleteCapture}
      onOpenNowHome={() => setActiveSection('home')}
      openTasks={openTasksForFocus}
      onOpenTinyStarter={setTinyStarterTask}
    />
  );

  return (
    <GentleModeProvider value={gentleActive}>
    <PetProvider
      petsApi={petsApi}
      actionsRef={petActionsRef}
      userLevel={levelProgress.level}
      streak={profile?.currentStreak ?? 0}
      timezone={userTimezone}
      settingsFromProfile={profile?.petSettings ?? null}
      onSaveSettings={updatePetSettings}
      focusPhase={focus.phase}
      elapsedFocusSeconds={focus.elapsedFocusSeconds}
      focusMinutesToday={todayStatsForPet.focusMinutesToday}
      focusSessionsToday={todayStatsForPet.focusSessionsToday}
      tasksCompletedToday={todayStatsForPet.tasksCompletedToday}
      openTasksCount={todayStatsForPet.openTasksCount}
      habitsDoneToday={todayStatsForPet.habitsDoneToday}
      habitsDueToday={todayStatsForPet.habitsDueToday}
      lowMoodActive={lowMood.lowMoodEnabled && gentleActive}
      calmInterface={calmInterface}
      gentleActive={gentleActive}
      sleepQuietWindow={sleepSupport.sleepQuietWindow}
      windDownActive={sleepSupport.windDownActive}
      onStartBreak={(mins) => {
        focus.setBreakMinutes(mins);
        focus.startBreak();
      }}
      onDimScreen={() => {
        sleepSupport.setWindDownActive(true);
      }}
      onOpenCalmCorner={() => setActiveSection('wellbeing')}
    >
    <div
      data-dark-theme={isDarkTheme ? 'true' : undefined}
      className="min-h-screen overflow-x-clip bg-cream-dots text-[#3F292B] transition-colors duration-300"
      style={
        !sleepSupport.windDownActive && accessibility.settings.tint === 'default'
          ? { backgroundColor: themeBg }
          : undefined
      }
    >
      {/* ================= DESKTOP SHELL (>=768px) ================= */}
      <div className="hidden md:flex min-h-screen">
        {/* Sticky Full-Height Pink Sidebar with Mocha Scroll + Pinned Bottom Add Task */}
        <aside className="w-[296px] lg:w-[320px] shrink-0 bg-[#FFBDC5] border-r-2 border-[#3F292B] h-screen sticky top-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-4 pt-4 pb-3 space-y-4">
            <div className="px-1">
              <Logo size="sm" />
            </div>

            {/* Primary Nav */}
            <nav aria-label="main navigation" className="space-y-1">
              {DESKTOP_NAV_ITEMS.map((item) => {
                const active = desktopSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full px-3 py-2 rounded-[14px] text-left flex items-center gap-3 text-[0.9375rem] font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#3F292B] text-[#FFFDD0] shadow-[3px_3px_0_#670626]'
                        : 'text-[#3F292B] hover:bg-[#3F292B]/10'
                    }`}
                  >
                    <Emoji emoji={item.emoji} size={24} />
                    <span className="truncate flex-1">{item.label}</span>
                    {item.id === 'todo' && openTaskCount > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[0.75rem] font-extrabold tabular-nums leading-none ${
                          active ? 'bg-[#FFFDD0] text-[#3F292B]' : 'bg-[#670626] text-[#FFFDD0]'
                        }`}
                      >
                        {openTaskCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setHelpNowOpen(true)}
              className="w-full min-h-[44px] px-3 py-2 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] hover:bg-[#FEFFAF] shadow-[3px_3px_0_#3F292B] text-left flex items-center gap-3 text-[0.9375rem] font-extrabold text-[#670626] transition-colors cursor-pointer"
            >
              <Emoji name="sos" size={22} />
              <span>help now</span>
            </button>

            <PetCompanionCard
              compact
              pet={petsApi.activePet}
              userLevel={levelProgress.level}
              pendingUnlocks={petsApi.pendingPetUnlocks}
              xpRemainingToLevel1={levelProgress.level === 0 ? levelProgress.xpRemaining : 0}
              tasksCompletedToday={todayStatsForPet.tasksCompletedToday}
              focusMinutesToday={todayStatsForPet.focusMinutesToday}
              streak={profile?.currentStreak ?? 0}
              lowMoodActive={lowMood.lowMoodEnabled && gentleActive}
              timezone={userTimezone}
              sleepQuietWindow={sleepSupport.sleepQuietWindow}
              onOpenCollection={openPetCollection}
              onOpenUnlock={() => setPetUnlockOpen(true)}
            />

          </div>

          {/* Quick new task (the full list lives on the To-do list page) */}
          <div className="shrink-0 px-4 pb-4 pt-2.5 bg-[#FFBDC5] border-t-2 border-dashed border-[#3F292B]/30">
            <button
              type="button"
              onClick={() => openNewTaskModal('q1')}
              className="neo-btn w-full bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold text-[0.9375rem] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.75} /> new task
            </button>
          </div>
        </aside>

        {/* Desktop Main Area */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Compact Top-Right Account Bar */}
          <div className="px-6 lg:px-10 pt-5 flex items-center justify-end gap-3">
            {workspaceSync.integration?.connected && !workspaceSync.needsReconnect && (
              <button
                type="button"
                disabled={workspaceSync.syncing}
                onClick={() => void workspaceSync.syncNow()}
                title="sync Google Classroom & Gmail now"
                className="h-11 px-3.5 rounded-full border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] inline-flex items-center gap-2 font-mono-label text-[0.8125rem] font-medium text-[#3F292B] cursor-pointer hover:bg-[#CDBDFF] disabled:opacity-60 transition-all duration-150 hover:-translate-y-0.5"
              >
                <RefreshCw
                  className={`w-4 h-4 ${workspaceSync.syncing ? 'animate-spin' : ''}`}
                />
                <span>{workspaceSync.syncing ? 'syncing...' : 'sync'}</span>
              </button>
            )}
            {renderSettingsButton()}
            {renderAvatarButton()}
          </div>

          <main className="flex-1 px-6 lg:px-10 pb-12 pt-2 max-w-[1200px] w-full">
            {renderSmartBanner()}
            {renderWellbeingBanners(false)}
            {(workspaceSync.importNotice || workspaceSync.needsReconnect) && (
              <div className="mb-6 rounded-[24px] border-2 border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <p className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  {workspaceSync.needsReconnect ? (
                    <>
                      <Emoji name="refresh" size={20} />
                      <span>Classroom & Gmail session expired — reconnect in Settings to keep syncing.</span>
                    </>
                  ) : (
                    <span>{workspaceSync.importNotice}</span>
                  )}
                </p>
                <div className="flex items-center gap-2">
                  {workspaceSync.needsReconnect ? (
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
                    >
                      reconnect
                    </button>
                  ) : (
                    <>
                      {workspaceSync.pendingGmailItems.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSettingsOpen(true)}
                          className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer"
                        >
                          review {workspaceSync.pendingGmailItems.length} from gmail
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={workspaceSync.dismissImportNotice}
                        className="neo-pill bg-white text-[#3F292B] px-3.5 py-1.5 cursor-pointer"
                      >
                        dismiss
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
            {desktopSection !== 'habits' && activeReminders.length > 0 && (
              <div className="mb-6 rounded-[24px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="bell" size={20} />
                  <span>habit reminder:</span>
                  <Emoji emoji={activeReminders[0].emoji} size={20} />
                  <span>{activeReminders[0].name}</span>
                  <span className="font-mono-label font-normal">
                    ({formatReminderTime(activeReminders[0].reminderTime)})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void toggleHabitLog(activeReminders[0].id, zonedNow.dateKey)
                    }
                    className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
                  >
                    ✓ mark done
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissReminder(activeReminders[0].id)}
                    className="neo-pill bg-white text-[#3F292B] px-3.5 py-1.5 cursor-pointer"
                  >
                    dismiss
                  </button>
                </div>
              </div>
            )}
            {desktopSection !== 'manifest' && manifest.newlyUnlockedLetters.length > 0 && (
              <div className="mb-6 rounded-[24px] border-2 border-[#3F292B] bg-[#FFBDC5] shadow-[4px_4px_0_#3F292B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="love-letter" size={20} />
                  <span>
                    your future-self letter &ldquo;{manifest.newlyUnlockedLetters[0].title}&rdquo; just unlocked!
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSection('manifest')}
                  className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
                >
                  open letter →
                </button>
              </div>
            )}
            {hypeWall.activeHypeBanner && (
              <div className="mb-6 rounded-[24px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] shadow-[4px_4px_0_#3F292B] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-[0.875rem] font-bold inline-flex items-center gap-2">
                  <Emoji name="speech" size={20} />
                  <span>hype boost: &ldquo;{hypeWall.activeHypeBanner.text}&rdquo;</span>
                </span>
                <button
                  type="button"
                  onClick={hypeWall.dismissHypeBanner}
                  className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer inline-flex items-center gap-1"
                >
                  <span>got it</span>
                  <Emoji name="sparkles" size={16} />
                </button>
              </div>
            )}

            {desktopSection === 'todo' ? (
              <TodoPageView
                tasks={listTasks}
                headerSlot={todoHeaderSlot}
                loading={loading}
                ttsRate={accessibility.settings.ttsRate}
                onAdd={addTaskWithPet}
                onToggle={handleToggleTask}
                onEdit={openEditTaskModal}
                onOpenNewModal={openNewTaskModal}
                onDelete={deleteTask}
                onSnooze={setSnoozingTask}
                onReorderPair={reorderPair}
                hasMoreTasks={hasMoreTasks}
                onLoadMoreTasks={loadMoreTasks}
              />
            ) : desktopSection === 'home' ? (
              <HomeView
                firstName={firstName}
                profile={profile}
                tasks={tasks}
                loading={loading}
                onToggleTask={handleToggleTask}
                onEditTask={openEditTaskModal}
                onSnoozeTask={setSnoozingTask}
                onAddTaskInQuadrant={openNewTaskModal}
                onNavigate={setActiveSection}
                onOpenRewards={() => setRewardsOpen(true)}
                focus={focus}
                focusCardExtras={focusCardExtras}
                nowNextOnly={gentleActive || (focusSupport.focusEnabled && focusSupport.config.nowNextOnly)}
                topSlot={homeTopSlot}
                petSlot={homePetCard}
                subscriptionsSlot={homeSubscriptionsCard}
                onOpenTinyStarter={focusSupport.focusEnabled ? setTinyStarterTask : undefined}
                futureNotes={futureNotes}
                notesLoading={notesLoading}
                onAddFutureNote={(msg) => addFutureNote(msg)}
                onDeleteFutureNote={deleteFutureNote}
                events={events}
                eventsLoading={eventsLoading}
                workspaceSync={workspaceSync}
                onOpenSettings={() => setSettingsOpen(true)}
                dailyPlan={dailyPlan}
                deadlineRisk={deadlineRisk}
                onReplanWithSidekick={handleReplanWithSidekick}
                hypeWall={hypeWall}
                manifest={manifest}
                extraTimePercent={accessibility.settings.extraTimePercent}
                ttsRate={accessibility.settings.ttsRate}
              />
            ) : (
              <Suspense fallback={<LazyViewFallback />}>
                {desktopSection === 'habits' ? (
                  <HabitTrackerView
                    habits={habits}
                    logs={logs}
                    loading={habitsLoading}
                    timezone={userTimezone}
                    zonedNow={zonedNow}
                    activeReminders={activeReminders}
                    notificationPermission={notificationPermission}
                    onRequestNotifications={requestNotificationPermission}
                    onDismissReminder={dismissReminder}
                    onAddHabit={addHabit}
                    onUpdateHabit={updateHabit}
                    onToggleArchiveHabit={toggleArchiveHabit}
                    onDeleteHabit={deleteHabit}
                    onToggleHabitLog={toggleHabitLog}
                    hasMoreLogs={hasMoreLogs}
                    onLoadMoreLogs={loadMoreLogs}
                  />
                ) : desktopSection === 'calendar' ? (
                  <EventCalendarView
                    events={events}
                    eventsLoading={eventsLoading}
                    timetableSlots={timetableSlots}
                    timetableLoading={timetableLoading}
                    examPlans={examPlans}
                    examPlansLoading={examPlansLoading}
                    timezone={userTimezone}
                    sleepQuietWindow={sleepSupport.sleepQuietWindow}
                    ttsRate={accessibility.settings.ttsRate}
                    calendarAccessToken={calendarAccessToken}
                    onConnectGoogle={connectGoogleCalendar}
                    onClearGoogleToken={clearCalendarToken}
                    onAddEvent={addEvent}
                    onUpdateEvent={updateEvent}
                    onDeleteEvent={deleteEvent}
                    onSaveOutcome={saveOutcome}
                    onImportGoogleEvents={importFromGoogleCalendar}
                    onLinkGoogleEventId={linkGoogleEventId}
                    onAddTimetableSlot={addTimetableSlot}
                    onUpdateTimetableSlot={updateTimetableSlot}
                    onDeleteTimetableSlot={deleteTimetableSlot}
                    onSaveExamPlan={saveExamPlan}
                    onMarkPlanSessionsAdded={markSessionsAdded}
                    onDeleteExamPlan={deleteExamPlan}
                    onCreateTasks={createMultipleTasks}
                    hasMoreEvents={hasMoreEvents}
                    onLoadMoreEvents={loadMoreEvents}
                  />
                ) : desktopSection === 'map' ? (
                  <SemesterMapView
                    subjects={studyLab.subjects}
                    flashcards={studyLab.flashcards}
                    quizzes={studyLab.quizzes}
                    tasks={tasks}
                    events={events}
                    map={semesterMap}
                    onAddTask={addTask}
                    onNavigate={setActiveSection}
                  />
                ) : desktopSection === 'study' ? (
                  <StudyLabView
                    studyLab={studyLab}
                    events={events}
                    extraTimePercent={accessibility.settings.extraTimePercent}
                    ttsRate={accessibility.settings.ttsRate}
                    audioFlashcardsAutoPlay={accessibility.settings.audioFlashcardsAutoPlay}
                    readingRuler={accessibility.settings.readingRuler}
                    onToggleReadingRuler={() =>
                      void accessibility.saveAccessibility({
                        readingRuler: !accessibility.settings.readingRuler,
                      })
                    }
                    onAddTask={addTask}
                    onAskSidekick={handleAskSidekickFromStudy}
                    inviteRoomCode={inviteRoomCode}
                    onOpenQuietRooms={() => setActiveSection('wellbeing')}
                  />
                ) : desktopSection === 'sidekick' ? (
                  <SidekickView
                    sidekick={sidekick}
                    onToggleMemoryEnabled={setMemoryEnabled}
                    onOpenHelpNow={() => setHelpNowOpen(true)}
                    ttsRate={accessibility.settings.ttsRate}
                    readingRuler={accessibility.settings.readingRuler}
                    onToggleReadingRuler={() =>
                      void accessibility.saveAccessibility({
                        readingRuler: !accessibility.settings.readingRuler,
                      })
                    }
                    campusCounselling={{
                      name: wellbeing.preferences.campusCounsellingName,
                      contact: wellbeing.preferences.campusCounsellingContact,
                      hours: wellbeing.preferences.campusCounsellingHours,
                    }}
                  />
                ) : desktopSection === 'manifest' ? (
                  <ManifestView
                    manifest={manifest}
                    tasks={tasks}
                    habits={habits}
                    habitLogs={logs}
                    hypeQuotes={hypeWall.quotes}
                    userName={firstName}
                    themeBgHex={themeBg}
                  />
                ) : desktopSection === 'hype' ? (
                  <HypeWallView
                    hypeWall={hypeWall}
                    notificationPermission={notificationPermission}
                    onRequestNotifications={requestNotificationPermission}
                    onPinToVisionBoard={manifest.addVisionItem}
                  />
                ) : desktopSection === 'wellbeing' ? (
                  <WellbeingView
                    supportProfile={wellbeing.supportProfile}
                    preferences={wellbeing.preferences}
                    sleepSupport={sleepSupport}
                    accessibility={accessibility}
                    social={socialSupport}
                    toughTime={toughTimeSupport}
                    focusPanel={focusPanel}
                    extraPanels={part4Panels}
                    onUsedSkill={(skill) => void growth.logSkill(skill)}
                    onToggleSupport={wellbeing.toggleSupportKey}
                    onSaveCampusCounselling={wellbeing.saveCampusCounselling}
                    onOpenHelpNow={() => setHelpNowOpen(true)}
                    onOpenWindDown={() => {
                    void growth.logSkill('wind_down');
                      sleepSupport.setWindDownActive(true);
                      setWindDownModalOpen(true);
                    }}
                  />
                ) : desktopSection === 'subscriptions' ? (
                  <SubscriptionsView
                    subscriptions={subscriptionsApi.subscriptions}
                    loading={subscriptionsApi.loading}
                    onAdd={subscriptionsApi.addSubscription}
                    onUpdate={subscriptionsApi.updateSubscription}
                    onMarkPaid={subscriptionsApi.markPaid}
                    onSetStatus={subscriptionsApi.setSubscriptionStatus}
                    onDelete={subscriptionsApi.deleteSubscription}
                  />
                ) : (
                  <LoreDropView
                    tasks={tasks}
                    bedtimeHhmm={sleepSupport.sleepEnabled ? sleepSupport.derived.bedtime : null}
                    wellbeingLore={wellbeingLore}
                    includeWellbeingInLore={Boolean(wellbeingLore)}
                    mapBosses={semesterMap.bosses}
                    habits={habits}
                    habitLogs={logs}
                    events={events}
                    timezone={userTimezone}
                    displayName={profile?.name || user?.displayName || firstName}
                    loading={loading || habitsLoading || eventsLoading}
                    activeLoreFrameId={profile?.activeLoreFrame ?? null}
                    userLevel={levelProgress.level}
                    activeBadge={profile?.activeBadge ?? null}
                  />
                )}
              </Suspense>
            )}
          </main>
        </div>
      </div>

      {/* ================= MOBILE SHELL (<768px) ================= */}
      <div className="md:hidden min-h-screen flex flex-col">
        {/* Mobile Top Bar */}
        <header className="px-4 pt-4 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="open all features"
              aria-expanded={mobileNavOpen}
              className="w-10 h-10 shrink-0 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] shadow-[2px_2px_0_#3F292B] flex flex-col items-center justify-center gap-[4px] cursor-pointer"
            >
              <span className="block w-4 h-[2.5px] rounded-full bg-[#3F292B]" />
              <span className="block w-4 h-[2.5px] rounded-full bg-[#3F292B]" />
              <span className="block w-4 h-[2.5px] rounded-full bg-[#3F292B]" />
            </button>
            <Logo size="sm" />
          </div>
          <div className="flex items-center gap-2">
            {renderSettingsButton()}
            {renderAvatarButton()}
          </div>
        </header>

        {/* Mobile Main View (extra bottom padding clears fixed bottom tab bar & FAB) */}
        <main className="flex-1 px-4 pt-2 pb-28">
          {renderSmartBanner()}
          {renderWellbeingBanners(true)}
          {(workspaceSync.importNotice || workspaceSync.needsReconnect) && (
            <div className="mb-4 rounded-[20px] border-2 border-[#3F292B] bg-[#CDBDFF] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                {workspaceSync.needsReconnect ? (
                  <>
                    <Emoji name="refresh" size={18} />
                    <span>Classroom & Gmail reconnect needed</span>
                  </>
                ) : (
                  <span>{workspaceSync.importNotice}</span>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                {workspaceSync.needsReconnect ? (
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="neo-pill bg-[#670626] text-[#FFFDD0] px-3 py-1 cursor-pointer"
                  >
                    reconnect
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={workspaceSync.dismissImportNotice}
                    className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
                  >
                    ok
                  </button>
                )}
              </div>
            </div>
          )}
          {activeSection !== 'habits' && activeReminders.length > 0 && (
            <div className="mb-4 rounded-[20px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="bell" size={18} />
                <Emoji emoji={activeReminders[0].emoji} size={18} />
                <span>{activeReminders[0].name}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void toggleHabitLog(activeReminders[0].id, zonedNow.dateKey)
                  }
                  className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1 cursor-pointer"
                >
                  ✓ done
                </button>
                <button
                  type="button"
                  onClick={() => dismissReminder(activeReminders[0].id)}
                  className="neo-pill bg-white text-[#3F292B] px-3 py-1 cursor-pointer"
                >
                  dismiss
                </button>
              </div>
            </div>
          )}

          {activeSection !== 'manifest' && manifest.newlyUnlockedLetters.length > 0 && (
            <div className="mb-4 rounded-[20px] border-2 border-[#3F292B] bg-[#FFBDC5] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
                <Emoji name="love-letter" size={18} />
                <span>future letter &ldquo;{manifest.newlyUnlockedLetters[0].title}&rdquo; unlocked!</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveSection('manifest')}
                className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1 cursor-pointer"
              >
                open →
              </button>
            </div>
          )}
          {hypeWall.activeHypeBanner && (
            <div className="mb-4 rounded-[20px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[0.875rem] font-bold inline-flex items-center gap-1.5">
                <Emoji name="speech" size={18} />
                <span>&ldquo;{hypeWall.activeHypeBanner.text}&rdquo;</span>
              </span>
              <button
                type="button"
                onClick={hypeWall.dismissHypeBanner}
                className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 cursor-pointer inline-flex items-center gap-1"
              >
                <span>ok</span>
                <Emoji name="sparkles" size={14} />
              </button>
            </div>
          )}

          {activeSection === 'home' && (
            <HomeView
              firstName={firstName}
              profile={profile}
              tasks={tasks}
              loading={loading}
              onToggleTask={handleToggleTask}
              onEditTask={openEditTaskModal}
              onSnoozeTask={setSnoozingTask}
              onAddTaskInQuadrant={openNewTaskModal}
              onNavigate={setActiveSection}
              onOpenRewards={() => setRewardsOpen(true)}
              focus={focus}
              focusCardExtras={focusCardExtras}
                nowNextOnly={gentleActive || (focusSupport.focusEnabled && focusSupport.config.nowNextOnly)}
                topSlot={homeTopSlot}
                petSlot={homePetCard}
                subscriptionsSlot={homeSubscriptionsCard}
                onOpenTinyStarter={focusSupport.focusEnabled ? setTinyStarterTask : undefined}
              futureNotes={futureNotes}
              notesLoading={notesLoading}
              onAddFutureNote={(msg) => addFutureNote(msg)}
              onDeleteFutureNote={deleteFutureNote}
              events={events}
              eventsLoading={eventsLoading}
              workspaceSync={workspaceSync}
              onOpenSettings={() => setSettingsOpen(true)}
              dailyPlan={dailyPlan}
              deadlineRisk={deadlineRisk}
              onReplanWithSidekick={handleReplanWithSidekick}
              hypeWall={hypeWall}
              manifest={manifest}
              extraTimePercent={accessibility.settings.extraTimePercent}
              ttsRate={accessibility.settings.ttsRate}
            />
          )}

          {activeSection === 'todo' && (
            <TodoPageView
              tasks={listTasks}
              headerSlot={todoHeaderSlot}
              loading={loading}
              ttsRate={accessibility.settings.ttsRate}
              onAdd={addTaskWithPet}
              onToggle={handleToggleTask}
              onEdit={openEditTaskModal}
              onOpenNewModal={openNewTaskModal}
              onDelete={deleteTask}
              onSnooze={setSnoozingTask}
              onReorderPair={reorderPair}
              hasMoreTasks={hasMoreTasks}
              onLoadMoreTasks={loadMoreTasks}
            />
          )}

          <Suspense fallback={<LazyViewFallback />}>
            {activeSection === 'habits' && (
              <HabitTrackerView
                habits={habits}
                logs={logs}
                loading={habitsLoading}
                timezone={userTimezone}
                zonedNow={zonedNow}
                activeReminders={activeReminders}
                notificationPermission={notificationPermission}
                onRequestNotifications={requestNotificationPermission}
                onDismissReminder={dismissReminder}
                onAddHabit={addHabit}
                onUpdateHabit={updateHabit}
                onToggleArchiveHabit={toggleArchiveHabit}
                onDeleteHabit={deleteHabit}
                onToggleHabitLog={toggleHabitLog}
                hasMoreLogs={hasMoreLogs}
                onLoadMoreLogs={loadMoreLogs}
              />
            )}

            {activeSection === 'calendar' && (
              <EventCalendarView
                events={events}
                eventsLoading={eventsLoading}
                timetableSlots={timetableSlots}
                timetableLoading={timetableLoading}
                examPlans={examPlans}
                examPlansLoading={examPlansLoading}
                timezone={userTimezone}
                sleepQuietWindow={sleepSupport.sleepQuietWindow}
                ttsRate={accessibility.settings.ttsRate}
                calendarAccessToken={calendarAccessToken}
                onConnectGoogle={connectGoogleCalendar}
                onClearGoogleToken={clearCalendarToken}
                onAddEvent={addEvent}
                onUpdateEvent={updateEvent}
                onDeleteEvent={deleteEvent}
                onSaveOutcome={saveOutcome}
                onImportGoogleEvents={importFromGoogleCalendar}
                onLinkGoogleEventId={linkGoogleEventId}
                onAddTimetableSlot={addTimetableSlot}
                onUpdateTimetableSlot={updateTimetableSlot}
                onDeleteTimetableSlot={deleteTimetableSlot}
                onSaveExamPlan={saveExamPlan}
                onMarkPlanSessionsAdded={markSessionsAdded}
                onDeleteExamPlan={deleteExamPlan}
                onCreateTasks={createMultipleTasks}
                hasMoreEvents={hasMoreEvents}
                onLoadMoreEvents={loadMoreEvents}
              />
            )}

            {activeSection === 'map' && (
              <SemesterMapView
                subjects={studyLab.subjects}
                flashcards={studyLab.flashcards}
                quizzes={studyLab.quizzes}
                tasks={tasks}
                events={events}
                map={semesterMap}
                onAddTask={addTask}
                onNavigate={setActiveSection}
              />
            )}

            {activeSection === 'study' && (
              <StudyLabView
                studyLab={studyLab}
                events={events}
                extraTimePercent={accessibility.settings.extraTimePercent}
                ttsRate={accessibility.settings.ttsRate}
                audioFlashcardsAutoPlay={accessibility.settings.audioFlashcardsAutoPlay}
                readingRuler={accessibility.settings.readingRuler}
                onToggleReadingRuler={() =>
                  void accessibility.saveAccessibility({
                    readingRuler: !accessibility.settings.readingRuler,
                  })
                }
                onAddTask={addTask}
                onAskSidekick={handleAskSidekickFromStudy}
                inviteRoomCode={inviteRoomCode}
                onOpenQuietRooms={() => setActiveSection('wellbeing')}
              />
            )}

            {activeSection === 'sidekick' && (
              <SidekickView
                sidekick={sidekick}
                onToggleMemoryEnabled={setMemoryEnabled}
                onOpenHelpNow={() => setHelpNowOpen(true)}
                ttsRate={accessibility.settings.ttsRate}
                readingRuler={accessibility.settings.readingRuler}
                onToggleReadingRuler={() =>
                  void accessibility.saveAccessibility({
                    readingRuler: !accessibility.settings.readingRuler,
                  })
                }
                campusCounselling={{
                  name: wellbeing.preferences.campusCounsellingName,
                  contact: wellbeing.preferences.campusCounsellingContact,
                  hours: wellbeing.preferences.campusCounsellingHours,
                }}
              />
            )}

            {activeSection === 'manifest' && (
              <ManifestView
                manifest={manifest}
                tasks={tasks}
                habits={habits}
                habitLogs={logs}
                hypeQuotes={hypeWall.quotes}
                userName={firstName}
                themeBgHex={themeBg}
              />
            )}

            {activeSection === 'hype' && (
              <HypeWallView
                hypeWall={hypeWall}
                notificationPermission={notificationPermission}
                onRequestNotifications={requestNotificationPermission}
                onPinToVisionBoard={manifest.addVisionItem}
              />
            )}

            {activeSection === 'wellbeing' && (
              <WellbeingView
                supportProfile={wellbeing.supportProfile}
                preferences={wellbeing.preferences}
                sleepSupport={sleepSupport}
                accessibility={accessibility}
                social={socialSupport}
                toughTime={toughTimeSupport}
                focusPanel={focusPanel}
                extraPanels={part4Panels}
                onUsedSkill={(skill) => void growth.logSkill(skill)}
                onToggleSupport={wellbeing.toggleSupportKey}
                onSaveCampusCounselling={wellbeing.saveCampusCounselling}
                onOpenHelpNow={() => setHelpNowOpen(true)}
                onOpenWindDown={() => {
                    void growth.logSkill('wind_down');
                  sleepSupport.setWindDownActive(true);
                  setWindDownModalOpen(true);
                }}
              />
            )}

            {activeSection === 'subscriptions' && (
              <SubscriptionsView
                subscriptions={subscriptionsApi.subscriptions}
                loading={subscriptionsApi.loading}
                onAdd={subscriptionsApi.addSubscription}
                onUpdate={subscriptionsApi.updateSubscription}
                onMarkPaid={subscriptionsApi.markPaid}
                onSetStatus={subscriptionsApi.setSubscriptionStatus}
                onDelete={subscriptionsApi.deleteSubscription}
              />
            )}

            {activeSection === 'lore' && (
              <LoreDropView
                tasks={tasks}
                bedtimeHhmm={sleepSupport.sleepEnabled ? sleepSupport.derived.bedtime : null}
                wellbeingLore={wellbeingLore}
                includeWellbeingInLore={Boolean(wellbeingLore)}
                mapBosses={semesterMap.bosses}
                habits={habits}
                habitLogs={logs}
                events={events}
                timezone={userTimezone}
                displayName={profile?.name || user?.displayName || firstName}
                loading={loading || habitsLoading || eventsLoading}
                activeLoreFrameId={profile?.activeLoreFrame ?? null}
                userLevel={levelProgress.level}
                activeBadge={profile?.activeBadge ?? null}
              />
            )}
          </Suspense>
        </main>

        {/* Floating Pink "+" Add Button (hidden on To-do and Sidekick tabs) */}
        {activeSection !== 'todo' && activeSection !== 'sidekick' && (
          <button
            type="button"
            onClick={() => openNewTaskModal('q1')}
            aria-label="add a new task"
            className="fixed right-4 bottom-[96px] z-30 w-14 h-14 rounded-[18px] border-2 border-[#3F292B] bg-[#F4A2D0] text-[#3F292B] shadow-[4px_4px_0_#3F292B] flex items-center justify-center cursor-pointer active:translate-y-0.5 transition-transform"
          >
            <Plus className="w-7 h-7" strokeWidth={2.75} />
          </button>
        )}

        {/* Floating Dark Mocha Bottom Tab Bar */}
        <nav
          aria-label="mobile navigation"
          className="fixed bottom-3 left-3 right-3 z-30 bg-[#3F292B] text-[#FFFDD0] rounded-[24px] p-1.5 border-2 border-[#3F292B] shadow-[0_6px_0_#241617]"
        >
          <div className="grid grid-cols-5 gap-1">
            {MOBILE_TABS.map((tab) => {
              const active = activeSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[54px] rounded-[18px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#CDBDFF] text-[#3F292B]'
                      : 'text-[#FFFDD0] hover:bg-white/10'
                  }`}
                >
                  <Emoji emoji={tab.emoji} size={24} />
                  <span className="font-mono-label text-[0.8125rem] font-medium leading-none">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* ================= PROFILE & "MORE" DRAWER / POPOVER ================= */}
      {profileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/40 flex items-start justify-end p-3 pt-14 sm:p-4 sm:pt-16"
          onClick={() => setProfileMenuOpen(false)}
        >
          <div
            className="neo-card w-full max-w-xs p-5 space-y-4 max-h-[calc(100dvh-4.5rem)] sm:max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="account and navigation menu"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[1rem] font-extrabold text-[#3F292B] truncate">
                  {profile?.name || user?.displayName || firstName}
                </p>
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 truncate">
                  {profile?.email || user?.email}
                </p>
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 mt-1 inline-flex items-center gap-1.5">
                  <Emoji name="globe" size={16} />
                  <span>{profile?.timezone || 'local timezone'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileMenuOpen(false)}
                aria-label="close menu"
                className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                setProfileOpen(true);
              }}
              className="neo-btn w-full bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold text-[0.875rem] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Emoji name="id" size={18} />
              <span>edit profile &amp; account</span>
            </button>

            <div className="border-t-2 border-dashed border-[#3F292B]/25 pt-3 space-y-2">
              <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/80">
                more spaces
              </p>
              {MORE_MENU_ITEMS.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setProfileMenuOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 rounded-[14px] border-2 border-[#3F292B] flex items-center gap-2.5 text-[0.875rem] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#CDBDFF] text-[#3F292B]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <Emoji emoji={item.emoji} size={22} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setHelpNowOpen(true);
                }}
                className="w-full min-h-[44px] px-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] hover:bg-[#FEFFAF] text-[#670626] flex items-center gap-2.5 text-[0.875rem] font-extrabold cursor-pointer transition-colors"
              >
                <Emoji name="sos" size={20} />
                <span>Help Now</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                setSettingsOpen(true);
              }}
              className="neo-btn w-full bg-[#FEFFAF] text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Emoji name="gear" size={18} />
              <span>settings · Classroom &amp; Gmail</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const current = profile?.petSettings ?? DEFAULT_PET_SETTINGS;
                void updatePetSettings({ ...current, enabled: current.enabled === false });
              }}
              aria-pressed={profile?.petSettings?.enabled !== false}
              className="neo-btn w-full bg-white text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Emoji emoji="🐾" size={18} />
              <span>
                study pet: {profile?.petSettings?.enabled === false ? 'off · tap to turn on' : 'on · tap to turn off'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                setRewardsOpen(true);
              }}
              className="neo-btn w-full bg-[#CDBDFF] text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Emoji name="gift" size={18} />
              <span>themes &amp; rewards (lvl {profile?.level ?? 0})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                void signOutUser();
              }}
              className="neo-btn w-full bg-[#FFBDC5] text-[#3F292B] px-4 py-2.5 font-bold text-[0.875rem] flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>sign out</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= PROFILE & ACCOUNT ================= */}
      <ProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        supportProfile={wellbeing.supportProfile}
        wellbeingPreferences={wellbeing.preferences}
        accessibilitySettings={accessibility.settings}
        onToggleSupport={wellbeing.toggleSupportKey}
        onSaveCampusCounselling={wellbeing.saveCampusCounselling}
        onSaveAccessibility={accessibility.saveAccessibility}
        extraSection={
          <NotificationSettingsPanel
            settings={smartNotifications.settings}
            permission={notificationPermission}
            onChange={smartNotifications.updateSettings}
            onRequestPermission={requestNotificationPermission}
            onTest={smartNotifications.sendTestNotification}
            uid={user?.uid ?? null}
          />
        }
      />

      {/* ================= ADD / EDIT TASK MODAL ================= */}
      <TaskModal
        isOpen={modalOpen}
        initialTask={editingTask}
        defaultQuadrant={defaultQuadrant}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveModal}
        onDelete={deleteTask}
        onSnooze={setSnoozingTask}
        places={placesApi.places}
        defaultPlaceId={placesApi.activePlaceId}
      />

      {/* ================= FULL-SCREEN FOCUS & DISTRACTION LOCK ================= */}
      <FocusFullscreenModal
        isOpen={focus.fullscreenOpen}
        mode={focus.mode}
        focusMinutes={focus.focusMinutes}
        breakMinutes={focus.breakMinutes}
        phase={focus.phase}
        displaySeconds={focus.displaySeconds}
        linkedTask={linkedFocusTask}
        distractions={focus.distractions}
        breakQuote={hypeWall.breakQuotePick}
        onCloseMinimize={() => focus.setFullscreenOpen(false)}
        onStartFocus={() => focus.startFocus(true)}
        onPauseFocus={focus.pauseFocus}
        onResumeFocus={focus.resumeFocus}
        onStopAndSave={focus.stopAndSaveFocus}
        onStartBreak={focus.startBreak}
        onSkipBreak={focus.skipBreak}
        onAddDistraction={focus.addDistraction}
        onDeleteDistraction={focus.deleteDistraction}
      />

      {/* ================= SNOOZE & FUTURE-YOU PROMISE MODAL ================= */}
      <SnoozeModal
        task={snoozingTask}
        generalNotes={futureNotes}
        hypeQuote={hypeWall.snoozeQuotePick}
        onClose={() => setSnoozingTask(null)}
        onConfirmSnooze={snoozeTask}
      />

      {/* ================= XP, LEVELS & UNLOCKED REWARDS MODAL ================= */}
      <RewardsModal
        isOpen={rewardsOpen}
        profile={profile}
        onClose={() => setRewardsOpen(false)}
        onEquipRewards={equipRewards}
      />

      <LevelUpCelebrationModal
        event={levelUpEvent}
        gentleMode={gentleActive}
        calmInterface={calmInterface}
        pendingPetUnlocks={profile?.petSettings?.enabled === false ? 0 : petsApi.pendingPetUnlocks}
        onClose={dismissLevelUp}
        onEquipRewards={equipRewards}
        onOpenPetUnlock={() => setPetUnlockOpen(true)}
        onEquipPetAccessory={
          petsApi.activePet
            ? (accId) => petsApi.equipAccessory(petsApi.activePet!.id, accId as PetAccessoryId)
            : undefined
        }
      />

      <PetUnlockModal
        isOpen={petUnlockOpen || starterHeroOpen}
        starterHero={starterHeroOpen}
        userLevel={levelProgress.level}
        ownedSpecies={petsApi.pets.map((p) => p.species)}
        onClose={() => {
          setPetUnlockOpen(false);
          setStarterHeroOpen(false);
        }}
        onAdopt={async (species, name) => {
          await petsApi.adoptPet(species, name);
        }}
      />

      <PetCollectionModal
        isOpen={petCollectionOpen}
        initialTab={petCollectionTab}
        pets={petsApi.pets}
        activePetId={petsApi.activePet?.id ?? null}
        userLevel={levelProgress.level}
        pendingUnlocks={petsApi.pendingPetUnlocks}
        unlockedAccessories={petsApi.unlockedAccessories}
        onClose={() => setPetCollectionOpen(false)}
        onSelectActive={petsApi.setActivePet}
        onRename={petsApi.renamePet}
        onEquipAccessory={petsApi.equipAccessory}
        onOpenUnlock={() => setPetUnlockOpen(true)}
        canRecruitStarterHero={petsApi.canRecruitStarterHero}
        onRecruitStarterHero={() => setStarterHeroOpen(true)}
      />

      {/* ================= SETTINGS: CLASSROOM & GMAIL SYNC ================= */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        userName={profile?.name || user?.displayName || firstName}
        userEmail={profile?.email || user?.email || ''}
        timezone={userTimezone}
        usesPasswordOnly={Boolean(
          user &&
            user.providerData.some((p) => p.providerId === 'password') &&
            !user.providerData.some((p) => p.providerId === 'google.com')
        )}
        integration={workspaceSync.integration}
        needsReconnect={workspaceSync.needsReconnect}
        connecting={workspaceSync.connecting}
        syncing={workspaceSync.syncing}
        disconnecting={workspaceSync.disconnecting}
        syncError={workspaceSync.syncError}
        pendingGmailItems={workspaceSync.pendingGmailItems}
        inboxLoading={workspaceSync.inboxLoading}
        onConnect={workspaceSync.connect}
        onDisconnect={workspaceSync.disconnect}
        onSyncNow={workspaceSync.syncNow}
        onAcceptAsTask={workspaceSync.acceptGmailItemAsTask}
        onAcceptAsEvent={workspaceSync.acceptGmailItemAsEvent}
        onDismissGmail={workspaceSync.dismissGmailItem}
        hasMoreInbox={workspaceSync.hasMoreInbox}
        onLoadMoreInbox={workspaceSync.loadMoreInbox}
      />

      {/* ================= HELP NOW & SUPPORT ONBOARDING ================= */}
      <HelpNowSheet
        open={helpNowOpen}
        onClose={() => setHelpNowOpen(false)}
        preferences={wellbeing.preferences}
        onSaveCampusCounselling={wellbeing.saveCampusCounselling}
      />

      <SaveErrorToast />

      {/* ================= MOBILE SIDEBAR (all features) ================= */}
      {mobileNavOpen && (
        <div className="md:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="all features">
          <button
            type="button"
            aria-label="close menu"
            onClick={() => setMobileNavOpen(false)}
            className="absolute inset-0 bg-[#3F292B]/45 cursor-default"
          />
          <nav className="absolute left-0 top-0 bottom-0 w-[82vw] max-w-[320px] bg-[#FFBDC5] border-r-[3px] border-[#3F292B] shadow-[6px_0_0_#3F292B] flex flex-col motion-safe:animate-[slideInLeft_0.2s_ease-out]">
            <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3 border-b-2 border-dashed border-[#3F292B]/30">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="close menu"
                className="w-9 h-9 rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center font-extrabold cursor-pointer"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-1.5">
              {DESKTOP_NAV_ITEMS.map((item) => {
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileNavOpen(false);
                      window.scrollTo({ top: 0 });
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[48px] px-3 rounded-[14px] flex items-center gap-3 text-left text-[1rem] font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#3F292B] text-[#FFFDD0] shadow-[3px_3px_0_#670626]'
                        : 'text-[#3F292B] hover:bg-[#FFFDD0]/70'
                    }`}
                  >
                    <Emoji emoji={item.emoji} size={24} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="px-3 pb-5 pt-2 border-t-2 border-dashed border-[#3F292B]/30">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setHelpNowOpen(true);
                }}
                className="w-full min-h-[48px] px-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0] shadow-[3px_3px_0_#3F292B] flex items-center gap-3 text-[1rem] font-extrabold text-[#670626] cursor-pointer"
              >
                <Emoji name="sos" size={22} />
                <span>help now</span>
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* ================= PART 4 MODALS ================= */}
      <EffortReceiptsModal open={effortOpen} onClose={() => setEffortOpen(false)} sources={effortSources} />
      <FreshStartModal
        open={freshStartOpen}
        onClose={() => setFreshStartOpen(false)}
        tasks={tasks}
        slots={timetableSlots}
        events={events}
        dayWindow={dayWindow}
        onReschedule={rescheduleTask}
        onSetSubtasks={(taskId, subtasks) => updateTaskSubtasksAndRoles(taskId, subtasks)}
        onDelete={deleteTask}
        onBreakdown={focusSupport.breakdownTask}
        onUsedSkill={() => void growth.logSkill('task_breakdown')}
      />

      {/* ================= FOCUS SUPPORT OVERLAYS ================= */}
      {focusSupport.focusEnabled && (
        <button
          type="button"
          onClick={() => setQuickCaptureOpen(true)}
          aria-label="quick capture a stray thought"
          className="fixed z-40 right-4 bottom-24 md:bottom-6 neo-btn bg-[#FEFFAF] text-[#3F292B] w-12 h-12 flex items-center justify-center cursor-pointer"
        >
          <Emoji name="thought" size={22} />
        </button>
      )}
      <QuickCaptureDrawer
        open={quickCaptureOpen}
        captures={focusSupport.captures}
        onClose={() => setQuickCaptureOpen(false)}
        onAddCapture={focusSupport.addCapture}
        onDeleteCapture={focusSupport.deleteCapture}
        onMoveToTask={moveCaptureToTask}
        onMoveToNote={moveCaptureToNote}
      />
      <TinyStepStarterModal
        task={tinyStarterTask}
        onClose={() => setTinyStarterTask(null)}
        onSuggestTinyStep={focusSupport.suggestTinyFirstStep}
        onSwitchToFullFocus={(task) => {
          setTinyStarterTask(null);
          focus.setLinkedTaskId(task.id);
          focus.startFocus(true);
        }}
      />
      <RewardOfferModal
        open={rewardOfferTitle !== null}
        reasonTitle={rewardOfferTitle ?? ''}
        rewards={focusSupport.rewards}
        onClose={() => setRewardOfferTitle(null)}
        onClaimReward={focusSupport.claimReward}
      />
      {focusSupport.hyperfocusAlertVisible && (
        <div role="status" className="fixed z-50 left-1/2 -translate-x-1/2 top-4 w-[min(92vw,460px)] neo-card bg-[#FEFFAF] p-4 space-y-2">
          <p className="font-bold text-[0.9375rem] text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="droplet" size={20} />
            90 minutes deep — amazing focus. water, stretch, or a short walk?
          </p>
          <button
            type="button"
            onClick={focusSupport.dismissHyperfocusAlert}
            className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
          >
            got it
          </button>
        </div>
      )}
      {focusSupport.transitionWarnings.length > 0 && !focusSupport.hyperfocusAlertVisible && (
        <div role="status" className="fixed z-50 left-1/2 -translate-x-1/2 top-4 w-[min(92vw,460px)] space-y-2">
          {focusSupport.transitionWarnings.slice(0, 2).map((w) => (
            <div key={w.id} className="neo-card bg-[#9ABCD7] p-3.5 flex items-start justify-between gap-3">
              <p className="text-[0.875rem] font-bold text-[#3F292B]">
                {w.kind === 'class' ? '🏫' : '📅'} {w.title} starts in {w.minutesUntil} min ({w.startsAtLabel})
                {w.venueOrLink ? ` · ${w.venueOrLink}` : ''} — time to start wrapping up.
              </p>
              <button
                type="button"
                onClick={() => focusSupport.dismissTransitionWarning(w.id)}
                aria-label="dismiss"
                className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer shrink-0"
              >
                ok
              </button>
            </div>
          ))}
        </div>
      )}

      <SupportOnboardingModal
        open={wellbeing.shouldShowOnboarding}
        initialProfile={wellbeing.supportProfile}
        onSave={wellbeing.saveSupportProfile}
        onSkip={wellbeing.markOnboardingSeen}
      />

      {/* ================= READING RULER & SLEEP WIND-DOWN ================= */}
      <ReadingRuler
        enabled={accessibility.settings.readingRuler}
        onClose={() => void accessibility.saveAccessibility({ readingRuler: false })}
      />

      <WindDownOverlay
        isOpen={windDownModalOpen}
        bedtime={sleepSupport.derived.bedtime}
        tasks={tasks}
        events={events}
        worries={sleepSupport.worries}
        onParkWorry={sleepSupport.parkWorry}
        onDeleteWorry={sleepSupport.deleteWorry}
        onClose={(keepDim = true) => {
          setWindDownModalOpen(false);
          sleepSupport.setWindDownActive(Boolean(keepDim));
        }}
      />
      <PetRoamingLayer uid={user?.uid} />
    </div>
    </PetProvider>
    </GentleModeProvider>
  );
};
