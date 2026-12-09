import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  PetAccessoryId,
  PetCompanion,
  PetEvolutionStage,
  PetPose,
  PetProp,
  PetRoomItemId,
  PetSettings,
  PetTrickId,
  SleepQuietWindow,
} from '../../types';
import type { FocusPhase } from '../focus/useFocus';
import { getNowInTimezone } from '../habits/habitUtils';
import {
  DEFAULT_PET_SETTINGS,
  generatePetJournalEntry,
  getEvolutionStage,
  PET_TRICKS,
  type PetDailyJournalEntry,
} from './petCatalog';
import { usePets } from './usePets';

export type PetTransientEventKind =
  | 'courier_add'
  | 'courier_done'
  | 'water'
  | 'celebrate'
  | 'trick'
  | 'petted'
  | 'jump';

export interface PetTransientEvent {
  id: number;
  kind: PetTransientEventKind;
  pose: PetPose;
  prop: PetProp;
  bubble: string;
  showFireworks?: boolean;
  expiresAt: number;
}

export interface PetContextValue {
  pets: PetCompanion[];
  activePet: PetCompanion | null;
  loading: boolean;
  pendingPetUnlocks: number;
  unlockedAccessories: PetAccessoryId[];
  unlockedTricks: PetTrickId[];
  unlockedRoomItems: PetRoomItemId[];
  achievementBadges: string[];
  settings: PetSettings;
  animationsEnabled: boolean;
  focusPhase: FocusPhase;
  elapsedFocusSeconds: number;
  breakNudgeVisible: boolean;
  bedtimeWalkVisible: boolean;
  lowMoodComfortVisible: boolean;
  transientEvent: PetTransientEvent | null;
  journalEntry: PetDailyJournalEntry | null;
  activeEvolution: PetEvolutionStage;
  timePoseAndProp: { pose: PetPose; prop: PetProp; bubble?: string };
  adoptPet: ReturnType<typeof usePets>['adoptPet'];
  setActivePet: ReturnType<typeof usePets>['setActivePet'];
  renamePet: ReturnType<typeof usePets>['renamePet'];
  equipAccessory: ReturnType<typeof usePets>['equipAccessory'];
  toggleRoomItem: ReturnType<typeof usePets>['toggleRoomItem'];
  updateSettings: (next: Partial<PetSettings>) => Promise<void>;
  triggerTaskAdded: (title?: string) => void;
  triggerTaskCompleted: (title?: string) => void;
  triggerHabitWatered: (habitName?: string) => void;
  triggerCelebrate: (reason?: string) => void;
  triggerTrick: (trickId: PetTrickId) => void;
  triggerPetted: () => void;
  triggerDoubleTapJump: () => void;
  snoozeBreakNudge: () => void;
  dismissBreakNudge: () => void;
  dismissBedtimePrompt: () => void;
  onStartBreak?: (minutes: number) => void;
  onDimScreen?: () => void;
  onOpenCalmCorner?: () => void;
}

const PetContext = createContext<PetContextValue | null>(null);

interface PetProviderProps {
  children: React.ReactNode;
  petsApi: ReturnType<typeof usePets>;
  actionsRef?: React.MutableRefObject<Pick<
    PetContextValue,
    'triggerTaskAdded' | 'triggerTaskCompleted' | 'triggerCelebrate'
  > | null>;
  userLevel: number;
  streak: number;
  timezone: string;
  settingsFromProfile?: PetSettings | null;
  onSaveSettings: (settings: PetSettings) => Promise<void>;
  focusPhase: FocusPhase;
  elapsedFocusSeconds: number;
  focusMinutesToday: number;
  focusSessionsToday: number;
  tasksCompletedToday: number;
  openTasksCount: number;
  habitsDoneToday: number;
  habitsDueToday: number;
  lowMoodActive: boolean;
  calmInterface: boolean;
  gentleActive: boolean;
  sleepQuietWindow?: SleepQuietWindow | null;
  windDownActive?: boolean;
  onStartBreak?: (minutes: number) => void;
  onDimScreen?: () => void;
  onOpenCalmCorner?: () => void;
}

function isNearBedtime(hhmm: string, bedtime: string): boolean {
  const [h1, m1] = hhmm.split(':').map(Number);
  const [h2, m2] = bedtime.split(':').map(Number);
  if (Number.isNaN(h1) || Number.isNaN(h2)) return false;
  const nowMin = h1 * 60 + m1;
  const bedMin = h2 * 60 + m2;
  let diff = nowMin - bedMin;
  if (diff < -720) diff += 1440;
  if (diff > 720) diff -= 1440;
  return diff >= -30 && diff <= 120;
}

export const PetProvider: React.FC<PetProviderProps> = ({
  children,
  petsApi,
  actionsRef,
  userLevel,
  streak,
  timezone,
  settingsFromProfile,
  onSaveSettings,
  focusPhase,
  elapsedFocusSeconds,
  focusMinutesToday,
  focusSessionsToday,
  tasksCompletedToday,
  openTasksCount,
  habitsDoneToday,
  habitsDueToday,
  lowMoodActive,
  calmInterface,
  gentleActive,
  sleepQuietWindow,
  windDownActive = false,
  onStartBreak,
  onDimScreen,
  onOpenCalmCorner,
}) => {

  const [transientEvent, setTransientEvent] = useState<PetTransientEvent | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [tabHidden, setTabHidden] = useState(
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [breakSnoozedUntil, setBreakSnoozedUntil] = useState(0);
  const [breakDismissedSession, setBreakDismissedSession] = useState(false);
  const [bedtimeDismissedDate, setBedtimeDismissedDate] = useState<string | null>(null);
  const nextEventIdRef = useRef(1);

  const settings = useMemo<PetSettings>(
    () => ({
      enabled: settingsFromProfile?.enabled ?? DEFAULT_PET_SETTINGS.enabled,
      size: settingsFromProfile?.size ?? DEFAULT_PET_SETTINGS.size,
      stayStill: settingsFromProfile?.stayStill ?? DEFAULT_PET_SETTINGS.stayStill,
      hideDuringFocus:
        settingsFromProfile?.hideDuringFocus ?? DEFAULT_PET_SETTINGS.hideDuringFocus,
    }),
    [settingsFromProfile]
  );

  // Sync reduced motion + document.visibilityState to pause CPU work when tab is hidden
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onMq);

    const onVisibility = () => {
      const hidden = document.hidden;
      setTabHidden(hidden);
      document.documentElement.setAttribute('data-tab-hidden', hidden ? 'true' : 'false');
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      mq.removeEventListener?.('change', onMq);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Reset break nudge dismiss when focus finishes/resets
  useEffect(() => {
    if (focusPhase === 'idle') {
      setBreakDismissedSession(false);
      setBreakSnoozedUntil(0);
    }
  }, [focusPhase]);

  // Auto-clear expired transient animations
  useEffect(() => {
    if (!transientEvent) return;
    const msLeft = Math.max(50, transientEvent.expiresAt - Date.now());
    const t = window.setTimeout(() => setTransientEvent(null), msLeft);
    return () => window.clearTimeout(t);
  }, [transientEvent]);

  const animationsEnabled =
    !prefersReducedMotion && !calmInterface && !gentleActive && !tabHidden;

  const pushTransient = useCallback(
    (
      kind: PetTransientEventKind,
      pose: PetPose,
      prop: PetProp,
      bubble: string,
      durationMs = 3400,
      showFireworks = false
    ) => {
      const id = nextEventIdRef.current++;
      setTransientEvent({
        id,
        kind,
        pose,
        prop,
        bubble,
        showFireworks: showFireworks && animationsEnabled,
        expiresAt: Date.now() + durationMs,
      });
    },
    [animationsEnabled]
  );

  const triggerTaskAdded = useCallback(
    (title?: string) => {
      if (!petsApi.activePet || !settings.enabled) return;
      const snippet = title ? ` "${title.slice(0, 22)}"` : '';
      pushTransient(
        'courier_add',
        'walk',
        'envelope',
        `tucked${snippet} safely in my satchel!`,
        3200
      );
    },
    [petsApi.activePet, settings.enabled, pushTransient]
  );

  const triggerTaskCompleted = useCallback(
    (title?: string) => {
      if (!petsApi.activePet || !settings.enabled) return;
      const snippet = title ? `"${title.slice(0, 18)}" ` : '';
      pushTransient(
        'courier_done',
        'dance',
        'done_basket',
        `done ✅ ${snippet}into the win basket!`,
        3600
      );
    },
    [petsApi.activePet, settings.enabled, pushTransient]
  );

  const triggerHabitWatered = useCallback(
    (habitName?: string) => {
      if (!petsApi.activePet || !settings.enabled) return;
      const label = habitName ? habitName.slice(0, 18) : 'sprout';
      pushTransient(
        'water',
        'wave',
        'watering_can',
        `watered ${label} — growing steady! 🌱`,
        3000
      );
    },
    [petsApi.activePet, settings.enabled, pushTransient]
  );

  const triggerCelebrate = useCallback(
    (reason?: string) => {
      if (!petsApi.activePet || !settings.enabled) return;
      pushTransient(
        'celebrate',
        'dance',
        'none',
        reason || 'yay! victory lap time! ✨',
        4500,
        true
      );
    },
    [petsApi.activePet, settings.enabled, pushTransient]
  );

  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = {
      triggerTaskAdded,
      triggerTaskCompleted,
      triggerCelebrate,
    };
    return () => {
      actionsRef.current = null;
    };
  }, [actionsRef, triggerTaskAdded, triggerTaskCompleted, triggerCelebrate]);

  const triggerTrick = useCallback(
    (trickId: PetTrickId) => {
      if (!petsApi.activePet) return;
      const meta = PET_TRICKS.find((t) => t.id === trickId);
      pushTransient(
        'trick',
        trickId,
        'none',
        meta?.caption ?? 'ta-da!',
        2200
      );
    },
    [petsApi.activePet, pushTransient]
  );

  const triggerPetted = useCallback(() => {
    if (!petsApi.activePet) return;
    const lines = [
      `purrs softly beside you ✨`,
      `here whenever you want a tiny pause`,
      `we're taking this one step at a time`,
      `sending cozy study vibes 💛`,
    ];
    const line = lines[Math.floor(Date.now() / 1000) % lines.length];
    pushTransient('petted', 'wiggle', 'none', line, 2800);
  }, [petsApi.activePet, pushTransient]);

  const triggerDoubleTapJump = useCallback(() => {
    if (!petsApi.activePet) return;
    pushTransient('jump', 'jump', 'none', 'boing!! happy hop! 🎉', 2200);
  }, [petsApi.activePet, pushTransient]);

  const updateSettings = useCallback(
    async (patch: Partial<PetSettings>) => {
      const merged: PetSettings = { ...settings, ...patch };
      await onSaveSettings(merged);
    },
    [settings, onSaveSettings]
  );

  const zoned = getNowInTimezone(timezone);
  const zonedHour = Number(zoned.hhmm.slice(0, 2));

  const timePoseAndProp = useMemo<{ pose: PetPose; prop: PetProp; bubble?: string }>(() => {
    if (lowMoodActive) {
      return { pose: 'sit', prop: 'heart' };
    }
    if (zonedHour >= 22 || zonedHour < 6 || windDownActive) {
      return { pose: 'sleep', prop: 'lamp_bed' };
    }
    if (zonedHour >= 6 && zonedHour < 10) {
      return { pose: 'stretch', prop: 'none' };
    }
    if (zonedHour >= 10 && zonedHour < 18) {
      return { pose: 'idle', prop: 'coffee' };
    }
    return { pose: 'idle', prop: 'none' };
  }, [lowMoodActive, zonedHour, windDownActive]);

  const breakNudgeVisible =
    settings.enabled &&
    Boolean(petsApi.activePet) &&
    (focusPhase === 'running' || focusPhase === 'paused') &&
    elapsedFocusSeconds >= 3000 &&
    !breakDismissedSession &&
    Date.now() > breakSnoozedUntil;

  const bedtimeWalkVisible =
    settings.enabled &&
    Boolean(petsApi.activePet) &&
    !windDownActive &&
    bedtimeDismissedDate !== zoned.dateKey &&
    ((sleepQuietWindow && isNearBedtime(zoned.hhmm, sleepQuietWindow.bedtime)) ||
      zonedHour >= 22);

  const lowMoodComfortVisible =
    settings.enabled && Boolean(petsApi.activePet) && lowMoodActive && !breakNudgeVisible;

  const activeEvolution = useMemo<PetEvolutionStage>(() => {
    if (!petsApi.activePet) return 'baby';
    return (
      petsApi.activePet.evolutionStage ??
      getEvolutionStage(Math.max(petsApi.activePet.level, userLevel, 1))
    );
  }, [petsApi.activePet, userLevel]);

  const journalEntry = useMemo(() => {
    if (!petsApi.activePet) return null;
    return generatePetJournalEntry({
      petName: petsApi.activePet.name,
      species: petsApi.activePet.species,
      evolutionStage: activeEvolution,
      tasksCompletedToday,
      openTasksCount,
      focusMinutesToday,
      focusSessionsToday,
      habitsDoneToday,
      habitsDueToday,
      streak,
      lowMoodActive,
      timezone,
    });
  }, [
    petsApi.activePet,
    activeEvolution,
    tasksCompletedToday,
    openTasksCount,
    focusMinutesToday,
    focusSessionsToday,
    habitsDoneToday,
    habitsDueToday,
    streak,
    lowMoodActive,
    timezone,
  ]);

  const snoozeBreakNudge = useCallback(() => {
    setBreakSnoozedUntil(Date.now() + 15 * 60 * 1000);
  }, []);

  const dismissBreakNudge = useCallback(() => {
    setBreakDismissedSession(true);
  }, []);

  const dismissBedtimePrompt = useCallback(() => {
    setBedtimeDismissedDate(zoned.dateKey);
  }, [zoned.dateKey]);

  const value: PetContextValue = {
    pets: petsApi.pets,
    activePet: petsApi.activePet,
    loading: petsApi.loading,
    pendingPetUnlocks: petsApi.pendingPetUnlocks,
    unlockedAccessories: petsApi.unlockedAccessories,
    unlockedTricks: petsApi.unlockedTricks,
    unlockedRoomItems: petsApi.unlockedRoomItems,
    achievementBadges: petsApi.achievementBadges,
    settings,
    animationsEnabled,
    focusPhase,
    elapsedFocusSeconds,
    breakNudgeVisible,
    bedtimeWalkVisible,
    lowMoodComfortVisible,
    transientEvent,
    journalEntry,
    activeEvolution,
    timePoseAndProp,
    adoptPet: petsApi.adoptPet,
    setActivePet: petsApi.setActivePet,
    renamePet: petsApi.renamePet,
    equipAccessory: petsApi.equipAccessory,
    toggleRoomItem: petsApi.toggleRoomItem,
    updateSettings,
    triggerTaskAdded,
    triggerTaskCompleted,
    triggerHabitWatered,
    triggerCelebrate,
    triggerTrick,
    triggerPetted,
    triggerDoubleTapJump,
    snoozeBreakNudge,
    dismissBreakNudge,
    dismissBedtimePrompt,
    onStartBreak,
    onDimScreen,
    onOpenCalmCorner,
  };

  return <PetContext.Provider value={value}>{children}</PetContext.Provider>;
};

export function usePetContext(): PetContextValue | null {
  return useContext(PetContext);
}
