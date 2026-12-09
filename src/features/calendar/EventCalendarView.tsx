import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { SimplifyButtonPanel } from '../../components/SimplifyDrawer';
import { SkeletonCard } from '../../components/Skeleton';
import {
  EVENT_TYPES,
  type CalendarEvent,
  type CalendarEventType,
  type EventOutcome,
  type ExamPlan,
  type ExamPlanSession,
  type ExamSubjectInput,
  type SleepQuietWindow,
  type TimetableSlot,
} from '../../types';
import type { TaskInput } from '../todos/useTasks';
import { ExamPlannerView } from '../examPlanner/ExamPlannerView';
import { TimetableView } from '../timetable/TimetableView';
import type { TimetableSlotInput } from '../timetable/useTimetable';
import { EventModal, type EventPrefill } from './EventModal';
import { CertificateLink } from './CertificateLink';
import { EventOutcomeModal } from './EventOutcomeModal';
import {
  buildMonthGrid,
  buildWeekDates,
  findEventClashes,
  formatCountdown,
  formatEventTimeRange,
  getNextBigEvent,
  toLocalDateKey,
} from './eventUtils';
import { deleteGoogleCalendarEvent } from './googleCalendarSync';
import { GoogleSyncModal } from './GoogleSyncModal';
import { PosterScanModal } from './PosterScanModal';
import type { CalendarEventInput } from './useEvents';

type CalendarWorkspaceTab = 'events' | 'timetable' | 'planner';
type EventViewMode = 'month' | 'week' | 'upcoming';
type EventTypeFilter = 'all' | CalendarEventType;

interface EventCalendarViewProps {
  events: CalendarEvent[];
  eventsLoading: boolean;
  timetableSlots: TimetableSlot[];
  timetableLoading: boolean;
  examPlans: ExamPlan[];
  examPlansLoading: boolean;
  timezone: string;
  calendarAccessToken: string | null;
  onConnectGoogle: () => Promise<string>;
  onClearGoogleToken: () => void;
  onAddEvent: (input: CalendarEventInput) => Promise<string | null>;
  onUpdateEvent: (eventId: string, input: CalendarEventInput) => Promise<void>;
  onDeleteEvent: (eventId: string) => Promise<void>;
  onSaveOutcome: (
    event: CalendarEvent,
    outcome: EventOutcome,
    outcomeNotes: string,
    certificateFile?: File | null
  ) => Promise<void>;
  onImportGoogleEvents: (
    pulled: Array<{
      googleEventId: string;
      title: string;
      type: CalendarEventType;
      startAt: Timestamp;
      endAt: Timestamp;
      venueOrLink: string | null;
      notes: string | null;
    }>
  ) => Promise<{ added: number; updated: number }>;
  onLinkGoogleEventId: (eventId: string, googleEventId: string) => Promise<void>;
  onAddTimetableSlot: (input: TimetableSlotInput) => Promise<void>;
  onUpdateTimetableSlot: (slotId: string, input: TimetableSlotInput) => Promise<void>;
  onDeleteTimetableSlot: (slotId: string) => Promise<void>;
  onSaveExamPlan: (
    title: string,
    subjects: ExamSubjectInput[],
    summary: string,
    sessions: ExamPlanSession[]
  ) => Promise<string | null>;
  onMarkPlanSessionsAdded: (plan: ExamPlan, sessionIndices: number[]) => Promise<void>;
  onDeleteExamPlan: (planId: string) => Promise<void>;
  onCreateTasks: (tasks: TaskInput[]) => Promise<void>;
  sleepQuietWindow?: SleepQuietWindow | null;
  ttsRate?: number;
  hasMoreEvents?: boolean;
  onLoadMoreEvents?: () => void;
}

const WEEKDAY_HEADERS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const TYPE_KEYS: CalendarEventType[] = [
  'exam',
  'hackathon',
  'quiz',
  'tech_event',
  'function',
  'custom',
];

function isSafeHttpUrl(val: string | null): boolean {
  if (!val) return false;
  return val.startsWith('https://') || val.startsWith('http://');
}

export const EventCalendarView: React.FC<EventCalendarViewProps> = ({
  events,
  eventsLoading,
  timetableSlots,
  timetableLoading,
  examPlans,
  examPlansLoading,
  timezone,
  calendarAccessToken,
  onConnectGoogle,
  onClearGoogleToken,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onSaveOutcome,
  onImportGoogleEvents,
  onLinkGoogleEventId,
  onAddTimetableSlot,
  onUpdateTimetableSlot,
  onDeleteTimetableSlot,
  onSaveExamPlan,
  onMarkPlanSessionsAdded,
  onDeleteExamPlan,
  onCreateTasks,
  sleepQuietWindow,
  ttsRate = 1,
  hasMoreEvents = false,
  onLoadMoreEvents,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<CalendarWorkspaceTab>('events');
  const [viewMode, setViewMode] = useState<EventViewMode>('month');
  const [typeFilter, setTypeFilter] = useState<EventTypeFilter>('all');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Modals
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [prefillEvent, setPrefillEvent] = useState<EventPrefill | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string>('');
  const [posterModalOpen, setPosterModalOpen] = useState(false);
  const [outcomeEvent, setOutcomeEvent] = useState<CalendarEvent | null>(null);
  const [googleSyncOpen, setGoogleSyncOpen] = useState(false);
  const [pendingGoogleDelete, setPendingGoogleDelete] = useState<CalendarEvent | null>(null);

  // Refresh countdown clock every 30s
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const filteredEvents = useMemo(
    () =>
      typeFilter === 'all'
        ? events
        : events.filter((ev) => ev.type === typeFilter),
    [events, typeFilter]
  );

  const eventsByDateKey = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of filteredEvents) {
      const key = toLocalDateKey(ev.startAt.toDate());
      const existing = map.get(key) ?? [];
      existing.push(ev);
      map.set(key, existing);
    }
    return map;
  }, [filteredEvents]);

  const clashes = useMemo(() => findEventClashes(events), [events]);
  const nextBigEvent = useMemo(() => getNextBigEvent(events, nowMs), [events, nowMs]);

  const upcomingEvents = useMemo(() => {
    return filteredEvents.filter((ev) => ev.endAt.toMillis() >= nowMs - 6 * 3600000);
  }, [filteredEvents, nowMs]);

  const pastEvents = useMemo(() => {
    return [...filteredEvents]
      .filter((ev) => ev.endAt.toMillis() < nowMs - 6 * 3600000)
      .reverse();
  }, [filteredEvents, nowMs]);

  const monthCells = useMemo(
    () => buildMonthGrid(anchorDate.getFullYear(), anchorDate.getMonth()),
    [anchorDate]
  );
  const weekDates = useMemo(() => buildWeekDates(anchorDate), [anchorDate]);
  const todayKey = toLocalDateKey(new Date());

  const monthHeading = anchorDate
    .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
    .toLowerCase();

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(anchorDate);
    if (viewMode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setAnchorDate(next);
  };

  const openNewEvent = (dateKey?: string) => {
    setEditingEvent(null);
    setPrefillEvent(null);
    setDefaultModalDate(dateKey || toLocalDateKey(new Date()));
    setEventModalOpen(true);
  };

  const openEditEvent = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setPrefillEvent(null);
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (input: CalendarEventInput): Promise<string | null> => {
    if (editingEvent) {
      await onUpdateEvent(editingEvent.id, input);
      return editingEvent.id;
    }
    return onAddEvent(input);
  };

  const handleDeleteRequest = async (ev: CalendarEvent) => {
    if (ev.googleEventId && calendarAccessToken) {
      setPendingGoogleDelete(ev);
      return;
    }
    await onDeleteEvent(ev.id);
  };

  const renderEventCard = (ev: CalendarEvent) => {
    const meta = EVENT_TYPES[ev.type] ?? EVENT_TYPES.custom;
    const typeLabel =
      ev.type === 'custom' && ev.customTypeLabel ? ev.customTypeLabel : meta.label;
    const startD = ev.startAt.toDate();
    const endD = ev.endAt.toDate();
    const dateBadge = startD
      .toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
      .toLowerCase();

    return (
      <div
        key={ev.id}
        className="neo-card-sm p-5 bg-white space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-label text-[0.8125rem] font-medium border-2 border-[#3F292B]"
            style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
          >
            <Emoji emoji={meta.emoji} size={16} />
            <span>{typeLabel}</span>
          </span>
          <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 inline-flex items-center gap-1">
            {ev.source === 'google_calendar' || ev.googleEventId ? (
              <>
                <Emoji name="refresh" size={14} />
                <span>Google Calendar</span>
              </>
            ) : ev.source === 'gmail' ? (
              <>
                <Emoji name="email" size={14} />
                <span>via gmail</span>
              </>
            ) : ev.source === 'poster_scan' ? (
              <>
                <Emoji name="camera" size={14} />
                <span>poster scan</span>
              </>
            ) : (
              'added by you'
            )}
          </span>
        </div>

        <div>
          <button
            type="button"
            onClick={() => openEditEvent(ev)}
            className="text-left text-[1.125rem] font-extrabold text-[#3F292B] hover:text-[#670626] cursor-pointer leading-snug break-words"
          >
            {ev.title}
          </button>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/80 mt-1">
            event: {dateBadge}, {formatEventTimeRange(startD, endD)}
          </p>
          {ev.regDeadline && (
            <p className="font-mono-label text-[0.875rem] font-medium text-[#670626] mt-0.5">
              reg closes:{' '}
              {ev.regDeadline
                .toDate()
                .toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
                .toLowerCase()}
              ,{' '}
              {ev.regDeadline
                .toDate()
                .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
                .toLowerCase()}
            </p>
          )}
          {ev.venueOrLink && (
            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/80 mt-1 break-all inline-flex items-center gap-1.5 flex-wrap">
              <Emoji name="pin" size={16} />
              {isSafeHttpUrl(ev.venueOrLink) ? (
                <a
                  href={ev.venueOrLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#004F49] font-bold inline-flex items-center gap-1"
                >
                  <span>{ev.venueOrLink}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span>{ev.venueOrLink}</span>
              )}
            </p>
          )}
          {ev.notes && (
            <p className="text-[0.9375rem] font-medium text-[#3F292B]/80 mt-1.5 leading-relaxed">
              {ev.notes}
            </p>
          )}
        </div>

        {ev.outcome !== 'none' && (
          <div className="bg-[#CAD183]/60 border-2 border-[#3F292B] rounded-[14px] px-3 py-2 space-y-1">
            <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B] inline-flex items-center gap-1.5 flex-wrap">
              <Emoji
                name={
                  ev.outcome === 'won'
                    ? 'trophy'
                    : ev.outcome === 'certificate'
                    ? 'scroll'
                    : 'raising-hands'
                }
                size={16}
              />
              <span>
                {ev.outcome === 'won'
                  ? 'won / placed'
                  : ev.outcome === 'certificate'
                  ? 'certificate earned'
                  : 'attended'}
                {ev.outcomeNotes ? ` · ${ev.outcomeNotes}` : ''}
              </span>
            </p>
            {ev.certificateUrl && (
              <CertificateLink
                url={ev.certificateUrl}
                name={ev.certificateName || 'view certificate'}
                className="font-mono-label text-[0.8125rem] font-medium underline text-[#004F49] inline-flex items-center gap-1"
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setOutcomeEvent(ev)}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#CAD183]"
          >
            <Award className="w-3.5 h-3.5" />
            <span>{ev.outcome === 'none' ? 'log outcome' : 'update outcome'}</span>
          </button>
          <button
            type="button"
            onClick={() => openEditEvent(ev)}
            className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 cursor-pointer hover:bg-[#CDBDFF]"
          >
            edit
          </button>
          <ReadAloudButton
            compact
            id={`event-${ev.id}`}
            text={ev.notes ? `${ev.title}. ${ev.notes}` : ev.title}
            defaultRate={ttsRate}
          />
        </div>
        {ev.notes && (
          <SimplifyButtonPanel
            compact
            sourceText={`${ev.title}\n${ev.notes}`}
            contextLabel="event notes"
            defaultRate={ttsRate}
          />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-32 md:pb-10">
      {/* Top Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75 inline-flex items-center gap-1.5">
            {calendarAccessToken ? (
              <>
                <Emoji name="refresh" size={16} />
                <span>connected to Google Calendar · two-way sync ready</span>
              </>
            ) : (
              'exams, hackathons, timetable & AI exam planner'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-extrabold text-[#3F292B] leading-tight inline-flex items-center gap-2.5">
              <span>
                {workspaceTab === 'events'
                  ? monthHeading
                  : workspaceTab === 'timetable'
                  ? 'timetable mode'
                  : 'exam planner'}
              </span>
              <Emoji
                name={
                  workspaceTab === 'events'
                    ? 'spiral-calendar'
                    : workspaceTab === 'timetable'
                    ? 'school'
                    : 'books'
                }
                size={32}
              />
            </h1>
            {workspaceTab === 'events' && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftPeriod(-1)}
                  aria-label="previous period"
                  className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date())}
                  className="h-9 px-3 rounded-[14px] border-2 border-[#3F292B] bg-white font-mono-label text-[0.8125rem] font-medium cursor-pointer hover:bg-[#FEFFAF] transition-colors"
                >
                  today
                </button>
                <button
                  type="button"
                  onClick={() => shiftPeriod(1)}
                  aria-label="next period"
                  className="w-9 h-9 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setGoogleSyncOpen(true)}
            className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Google sync</span>
          </button>
          <button
            type="button"
            onClick={() => setPosterModalOpen(true)}
            className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEFFAF]"
          >
            <Camera className="w-4 h-4" />
            <span>scan a poster</span>
          </button>
          <button
            type="button"
            onClick={() => openNewEvent()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 text-[0.875rem] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>add event</span>
          </button>
        </div>
      </header>

      {/* Sub-mode Switcher: Event Calendar | Timetable | Exam Planner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="calendar sections"
          className="bg-white border-2 border-[#3F292B] rounded-[18px] p-1 inline-flex flex-wrap gap-1 shadow-[3px_3px_0_#3F292B]"
        >
          {(
            [
              { id: 'events', label: 'event calendar', emoji: 'calendar' as const },
              { id: 'timetable', label: 'timetable mode', emoji: 'school' as const },
              { id: 'planner', label: 'exam planner', emoji: 'books' as const },
            ] as const
          ).map((t) => {
            const active = workspaceTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setWorkspaceTab(t.id)}
                className={`min-h-[42px] px-4 rounded-[14px] text-[0.875rem] font-extrabold cursor-pointer transition-colors inline-flex items-center gap-2 ${
                  active
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                <Emoji name={t.emoji} size={18} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Countdown to next big event */}
        {nextBigEvent && (
          <button
            type="button"
            onClick={() => openEditEvent(nextBigEvent)}
            className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-2 inline-flex items-center gap-2 cursor-pointer hover:bg-[#F4A2D0] transition-colors"
          >
            <Emoji name="hourglass" size={16} />
            <span>next up:</span>
            <span className="font-extrabold truncate max-w-[180px]">
              {nextBigEvent.title}
            </span>
            <span className="bg-[#3F292B] text-[#FFFDD0] rounded-full px-2.5 py-0.5 tabular-nums">
              in {formatCountdown(nextBigEvent.startAt.toMillis(), nowMs)}
            </span>
          </button>
        )}
      </div>

      {/* ================= TAB 1: EVENT CALENDAR ================= */}
      {workspaceTab === 'events' && (
        <div className="space-y-5">
          {/* Type Filter Chips + Month / Week / Upcoming Toggle */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer inline-flex items-center gap-1.5 ${
                  typeFilter === 'all' ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                }`}
              >
                <Emoji name="dividers" size={16} />
                <span>all ({events.length})</span>
              </button>
              {TYPE_KEYS.map((tKey) => {
                const meta = EVENT_TYPES[tKey];
                const active = typeFilter === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => setTypeFilter(tKey)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-full border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-transform ${
                      active ? 'shadow-[2px_2px_0_#3F292B]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: meta.bgHex, color: meta.textHex }
                        : undefined
                    }
                  >
                    <Emoji emoji={meta.emoji} size={16} />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="bg-white border-2 border-[#3F292B] rounded-full p-1 inline-flex gap-1 self-start">
              {(
                [
                  { id: 'month', label: 'month' },
                  { id: 'week', label: 'week' },
                  { id: 'upcoming', label: 'upcoming' },
                ] as const
              ).map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => setViewMode(vm.id)}
                  className={`min-h-[36px] px-3.5 rounded-full font-mono-label text-[0.8125rem] font-medium cursor-pointer inline-flex items-center gap-1.5 ${
                    viewMode === vm.id
                      ? 'bg-[#3F292B] text-[#FFFDD0]'
                      : 'text-[#3F292B] hover:bg-[#FEFFAF]'
                  }`}
                >
                  {vm.id === 'upcoming' && <Emoji name="hourglass" size={14} />}
                  <span>{vm.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Main Grid: Calendar Canvas + Clash Alert & Upcoming Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-5">
              {eventsLoading ? (
                <div className="space-y-4">
                  <SkeletonCard lines={4} />
                  <SkeletonCard lines={3} />
                </div>
              ) : viewMode === 'month' ? (
                <div className="neo-card p-4 sm:p-6 bg-white">
                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2.5 text-center">
                    {WEEKDAY_HEADERS.map((w) => (
                      <div
                        key={w}
                        className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/75"
                      >
                        {w}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                    {monthCells.map((cellDate, idx) => {
                      if (!cellDate) {
                        return <div key={`blank_${idx}`} className="min-h-[68px] sm:min-h-[96px]" />;
                      }
                      const key = toLocalDateKey(cellDate);
                      const isToday = key === todayKey;
                      const dayEvents = eventsByDateKey.get(key) ?? [];

                      return (
                        <div
                          key={key}
                          onClick={() => openNewEvent(key)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openNewEvent(key);
                            }
                          }}
                          aria-label={`${cellDate.toDateString()}, ${dayEvents.length} events`}
                          className={`min-h-[68px] sm:min-h-[96px] rounded-[14px] border-2 border-[#3F292B] p-1.5 sm:p-2 flex flex-col justify-between cursor-pointer transition-colors ${
                            isToday
                              ? 'bg-[#CDBDFF] shadow-[2px_2px_0_#3F292B]'
                              : 'bg-[#FFFDD0]/45 hover:bg-[#FEFFAF]/60'
                          }`}
                        >
                          <span className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]">
                            {cellDate.getDate()}
                          </span>

                          <div className="space-y-1 mt-1">
                            {dayEvents.slice(0, 2).map((ev) => {
                              const meta = EVENT_TYPES[ev.type] ?? EVENT_TYPES.custom;
                              return (
                                <button
                                  key={ev.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditEvent(ev);
                                  }}
                                  className="w-full text-left rounded-lg px-1.5 py-0.5 text-[0.8125rem] font-bold border border-[#3F292B] truncate cursor-pointer flex items-center gap-1"
                                  style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                                  title={ev.title}
                                >
                                  <span className="hidden sm:inline-flex">
                                    <Emoji emoji={meta.emoji} size={13} />
                                  </span>
                                  <span className="truncate">{ev.title}</span>
                                </button>
                              );
                            })}
                            {dayEvents.length > 2 && (
                              <span className="block font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/75 px-1">
                                +{dayEvents.length - 2}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : viewMode === 'week' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-3">
                  {weekDates.map((d) => {
                    const key = toLocalDateKey(d);
                    const isToday = key === todayKey;
                    const dayEvents = eventsByDateKey.get(key) ?? [];
                    const weekday = d
                      .toLocaleDateString('en-US', { weekday: 'short' })
                      .toLowerCase();

                    return (
                      <div
                        key={key}
                        className={`neo-card-sm p-3.5 min-h-[190px] flex flex-col justify-between ${
                          isToday ? 'bg-[#CDBDFF]' : 'bg-white'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between border-b border-[#3F292B]/20 pb-1.5">
                            <span className="font-mono-label text-[0.875rem] font-medium">
                              {weekday} {d.getDate()}
                            </span>
                            <button
                              type="button"
                              onClick={() => openNewEvent(key)}
                              aria-label={`add event on ${key}`}
                              className="w-7 h-7 rounded-lg border-2 border-[#3F292B] bg-[#FEFFAF] text-[0.875rem] font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>

                          {dayEvents.length === 0 ? (
                            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 py-4 text-center">
                              no events
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {dayEvents.map((ev) => {
                                const meta = EVENT_TYPES[ev.type] ?? EVENT_TYPES.custom;
                                return (
                                  <button
                                    key={ev.id}
                                    type="button"
                                    onClick={() => openEditEvent(ev)}
                                    className="w-full text-left rounded-[14px] border-2 border-[#3F292B] p-2 text-[0.875rem] font-bold cursor-pointer"
                                    style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                                  >
                                    <p className="leading-tight break-words inline-flex items-start gap-1.5">
                                      <Emoji emoji={meta.emoji} size={15} className="mt-0.5" />
                                      <span>{ev.title}</span>
                                    </p>
                                    <p className="font-mono-label text-[0.8125rem] opacity-90 mt-1">
                                      {ev.startAt
                                        .toDate()
                                        .toLocaleTimeString('en-US', {
                                          hour: 'numeric',
                                          minute: '2-digit',
                                        })
                                        .toLowerCase()}
                                    </p>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* upcoming full list view */
                <div className="space-y-5">
                  {upcomingEvents.length === 0 && pastEvents.length === 0 ? (
                    <EmptyState
                      emoji="spiral-calendar"
                      title="no events yet — add your first one"
                      subtitle="add exams, hackathons, quizzes, or scan a campus poster."
                      actionLabel="+ add event"
                      onAction={() => openNewEvent()}
                      secondaryLabel="scan poster"
                      onSecondary={() => setPosterModalOpen(true)}
                    />
                  ) : (
                    <>
                      {upcomingEvents.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {upcomingEvents.map(renderEventCard)}
                        </div>
                      )}
                      {pastEvents.length > 0 && (
                        <div className="space-y-3 pt-2">
                          <h3 className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
                            past events · log outcomes & certificates
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {pastEvents.map(renderEventCard)}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right Sidebar: Clash Alert + Upcoming Cards */}
            <aside className="lg:col-span-4 space-y-5">
              {clashes.length > 0 && (
                <div className="neo-card bg-[#FFBDC5] p-5 space-y-2.5">
                  <h2 className="font-mono-label text-[0.875rem] font-medium text-[#670626] inline-flex items-center gap-1.5">
                    <Emoji name="warning" size={18} />
                    <span>clash alert ({clashes.length})</span>
                  </h2>
                  <ul className="space-y-2">
                    {clashes.slice(0, 4).map((c) => (
                      <li key={c.id} className="text-[0.875rem] font-bold text-[#3F292B] leading-snug">
                        {c.first.title} overlaps {c.second.title} on {c.dateLabel}.
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji name="hourglass" size={22} />
                  <span>upcoming</span>
                </h2>
                {eventsLoading ? (
                  <SkeletonCard lines={3} />
                ) : upcomingEvents.length === 0 ? (
                  <EmptyState
                    emoji="calendar"
                    emojiSize={48}
                    title="no upcoming events yet"
                    subtitle="add an exam, hackathon, or scan a flyer to get started."
                    actionLabel="+ add your first event"
                    onAction={() => openNewEvent()}
                  />
                ) : (
                  <div className="space-y-4">
                    {upcomingEvents.slice(0, 6).map(renderEventCard)}
                  </div>
                )}

                {pastEvents.length > 0 && viewMode !== 'upcoming' && (
                  <div className="pt-2 space-y-3">
                    <h3 className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/75">
                      recent past · log outcome
                    </h3>
                    <div className="space-y-4">{pastEvents.slice(0, 2).map(renderEventCard)}</div>
                  </div>
                )}

                {hasMoreEvents && onLoadMoreEvents && (
                  <button
                    type="button"
                    onClick={onLoadMoreEvents}
                    className="w-full py-2.5 rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] font-mono-label text-[0.8125rem] font-bold text-[#3F292B] cursor-pointer"
                  >
                    load more events
                  </button>
                )}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* ================= TAB 2: TIMETABLE MODE ================= */}
      {workspaceTab === 'timetable' && (
        <TimetableView
          slots={timetableSlots}
          loading={timetableLoading}
          onAddSlot={onAddTimetableSlot}
          onUpdateSlot={onUpdateTimetableSlot}
          onDeleteSlot={onDeleteTimetableSlot}
          onOpenExamPlanner={() => setWorkspaceTab('planner')}
        />
      )}

      {/* ================= TAB 3: EXAM PLANNER ================= */}
      {workspaceTab === 'planner' && (
        <ExamPlannerView
          timetableSlots={timetableSlots}
          calendarEvents={events}
          plans={examPlans}
          plansLoading={examPlansLoading}
          timezone={timezone}
          onSavePlan={onSaveExamPlan}
          onMarkSessionsAdded={onMarkPlanSessionsAdded}
          onDeletePlan={onDeleteExamPlan}
          onCreateTasks={onCreateTasks}
          onOpenTimetable={() => setWorkspaceTab('timetable')}
          sleepQuietWindow={sleepQuietWindow}
        />
      )}

      {/* ================= MODALS ================= */}
      <EventModal
        isOpen={eventModalOpen}
        initialEvent={editingEvent}
        prefill={prefillEvent}
        defaultDate={defaultModalDate}
        onClose={() => setEventModalOpen(false)}
        onSave={handleSaveEvent}
        onCreatePrepTasks={onCreateTasks}
        onDelete={handleDeleteRequest}
        onOpenPosterScan={() => {
          setEventModalOpen(false);
          setPosterModalOpen(true);
        }}
      />

      <PosterScanModal
        isOpen={posterModalOpen}
        timezone={timezone}
        onClose={() => setPosterModalOpen(false)}
        onExtracted={(prefill) => {
          setPosterModalOpen(false);
          setEditingEvent(null);
          setPrefillEvent(prefill);
          setEventModalOpen(true);
        }}
      />

      <EventOutcomeModal
        event={outcomeEvent}
        onClose={() => setOutcomeEvent(null)}
        onSaveOutcome={onSaveOutcome}
      />

      <GoogleSyncModal
        isOpen={googleSyncOpen}
        events={events}
        timezone={timezone}
        calendarAccessToken={calendarAccessToken}
        onConnectGoogle={onConnectGoogle}
        onClearToken={onClearGoogleToken}
        onImportPulled={onImportGoogleEvents}
        onLinkGoogleEventId={onLinkGoogleEventId}
        onClose={() => setGoogleSyncOpen(false)}
      />

      {/* Explicit Confirmation before deleting a Google-synced event */}
      {pendingGoogleDelete && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/65 flex items-center justify-center p-4"
          onClick={() => setPendingGoogleDelete(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="neo-card max-w-sm w-full p-6 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-[1.125rem] font-extrabold text-[#3F292B]">
              delete from Google Calendar too?
            </h3>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/80">
              &ldquo;{pendingGoogleDelete.title}&rdquo; is synced with your Google Calendar.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={async () => {
                  const target = pendingGoogleDelete;
                  setPendingGoogleDelete(null);
                  if (target.googleEventId && calendarAccessToken) {
                    try {
                      await deleteGoogleCalendarEvent(
                        calendarAccessToken,
                        target.googleEventId
                      );
                    } catch {
                      // Delete locally even if already removed upstream
                    }
                  }
                  await onDeleteEvent(target.id);
                }}
                className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-2.5 text-[0.875rem] font-extrabold cursor-pointer"
              >
                delete locally & from Google Calendar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = pendingGoogleDelete;
                  setPendingGoogleDelete(null);
                  await onDeleteEvent(target.id);
                }}
                className="neo-btn w-full bg-white text-[#3F292B] py-2.5 text-[0.875rem] font-bold cursor-pointer hover:bg-[#FEFFAF]"
              >
                delete locally only
              </button>
              <button
                type="button"
                onClick={() => setPendingGoogleDelete(null)}
                className="neo-btn w-full bg-white text-[#3F292B] py-2 text-[0.875rem] font-bold cursor-pointer"
              >
                cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
