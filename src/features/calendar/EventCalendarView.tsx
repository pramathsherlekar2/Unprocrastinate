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
import {
  EVENT_TYPES,
  type CalendarEvent,
  type CalendarEventType,
  type EventOutcome,
  type ExamPlan,
  type ExamPlanSession,
  type ExamSubjectInput,
  type TimetableSlot,
} from '../../types';
import type { TaskInput } from '../todos/useTasks';
import { ExamPlannerView } from '../examPlanner/ExamPlannerView';
import { TimetableView } from '../timetable/TimetableView';
import type { TimetableSlotInput } from '../timetable/useTimetable';
import { EventModal, type EventPrefill } from './EventModal';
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
        className="neo-card-sm p-4 bg-white space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-label text-[10px] font-bold border border-[#3F292B]"
            style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
          >
            <span>{meta.emoji}</span>
            <span>{typeLabel}</span>
          </span>
          <span className="font-mono-label text-[10px] text-[#3F292B]/65">
            {ev.source === 'google_calendar' || ev.googleEventId
              ? '🔄 Google Calendar'
              : ev.source === 'gmail'
              ? '📧 via gmail'
              : ev.source === 'poster_scan'
              ? '📸 poster scan'
              : 'added by you'}
          </span>
        </div>

        <div>
          <button
            type="button"
            onClick={() => openEditEvent(ev)}
            className="text-left text-base font-extrabold text-[#3F292B] hover:text-[#670626] cursor-pointer leading-snug break-words"
          >
            {ev.title}
          </button>
          <p className="font-mono-label text-[11px] font-bold text-[#3F292B]/80 mt-1">
            event: {dateBadge}, {formatEventTimeRange(startD, endD)}
          </p>
          {ev.regDeadline && (
            <p className="font-mono-label text-[11px] font-bold text-[#670626] mt-0.5">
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
            <p className="font-mono-label text-[11px] text-[#3F292B]/80 mt-1 break-all">
              📍{' '}
              {isSafeHttpUrl(ev.venueOrLink) ? (
                <a
                  href={ev.venueOrLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline text-[#004F49] font-bold inline-flex items-center gap-1"
                >
                  <span>{ev.venueOrLink}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                ev.venueOrLink
              )}
            </p>
          )}
          {ev.notes && (
            <p className="text-xs font-semibold text-[#3F292B]/75 mt-1.5 leading-snug">
              {ev.notes}
            </p>
          )}
        </div>

        {ev.outcome !== 'none' && (
          <div className="bg-[#CAD183]/60 border border-[#3F292B] rounded-xl px-2.5 py-1.5 space-y-1">
            <p className="font-mono-label text-[10px] font-bold text-[#3F292B]">
              {ev.outcome === 'won'
                ? '🏆 won / placed'
                : ev.outcome === 'certificate'
                ? '📜 certificate earned'
                : '🙌 attended'}
              {ev.outcomeNotes ? ` · ${ev.outcomeNotes}` : ''}
            </p>
            {ev.certificateUrl && (
              <a
                href={ev.certificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono-label text-[10px] font-bold underline text-[#004F49] inline-flex items-center gap-1"
              >
                <span>📎 {ev.certificateName || 'view certificate'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setOutcomeEvent(ev)}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-1 inline-flex items-center gap-1 cursor-pointer hover:bg-[#CAD183]"
          >
            <Award className="w-3 h-3" />
            <span>{ev.outcome === 'none' ? 'log outcome' : 'update outcome'}</span>
          </button>
          <button
            type="button"
            onClick={() => openEditEvent(ev)}
            className="neo-pill bg-white text-[#3F292B] px-2.5 py-1 cursor-pointer hover:bg-[#CDBDFF]"
          >
            edit
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-24 md:pb-8">
      {/* Top Header matching mockup 04 */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-xs font-bold text-[#3F292B]/75">
            {calendarAccessToken
              ? '🔄 connected to Google Calendar · two-way sync ready'
              : 'exams, hackathons, timetable & AI exam planner'}
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-0.5">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#3F292B] leading-tight">
              {workspaceTab === 'events'
                ? `${monthHeading} 🗓️`
                : workspaceTab === 'timetable'
                ? 'timetable mode 🏫'
                : 'exam planner 📚'}
            </h1>
            {workspaceTab === 'events' && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftPeriod(-1)}
                  aria-label="previous period"
                  className="w-9 h-9 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setAnchorDate(new Date())}
                  className="h-9 px-2.5 rounded-xl border-2 border-[#3F292B] bg-white font-mono-label text-[11px] font-bold cursor-pointer hover:bg-[#FEFFAF]"
                >
                  today
                </button>
                <button
                  type="button"
                  onClick={() => shiftPeriod(1)}
                  aria-label="next period"
                  className="w-9 h-9 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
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
            className="neo-btn bg-white text-[#3F292B] px-3.5 py-2 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Google sync</span>
          </button>
          <button
            type="button"
            onClick={() => setPosterModalOpen(true)}
            className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>scan a poster</span>
          </button>
          <button
            type="button"
            onClick={() => openNewEvent()}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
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
          className="bg-white border-[2.5px] border-[#3F292B] rounded-2xl p-1 inline-flex flex-wrap gap-1 shadow-[3px_3px_0_#3F292B]"
        >
          {(
            [
              { id: 'events', label: '📅 event calendar' },
              { id: 'timetable', label: '🏫 timetable mode' },
              { id: 'planner', label: '📚 exam planner' },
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
                className={`min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#3F292B] text-[#FFFDD0]'
                    : 'text-[#3F292B] hover:bg-[#FEFFAF]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Countdown to next big event */}
        {nextBigEvent && (
          <button
            type="button"
            onClick={() => openEditEvent(nextBigEvent)}
            className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-2 inline-flex items-center gap-2 cursor-pointer hover:bg-[#F4A2D0]"
          >
            <span>⏳ next up:</span>
            <span className="font-extrabold truncate max-w-[180px]">
              {nextBigEvent.title}
            </span>
            <span className="bg-[#3F292B] text-[#FFFDD0] rounded-full px-2 py-0.5 tabular-nums">
              in {formatCountdown(nextBigEvent.startAt.toMillis(), nowMs)}
            </span>
          </button>
        )}
      </div>

      {/* ================= TAB 1: EVENT CALENDAR ================= */}
      {workspaceTab === 'events' && (
        <div className="space-y-4">
          {/* Type Filter Chips + Month / Week / Upcoming Toggle */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className={`min-h-[36px] px-3 py-1 rounded-full border-2 border-[#3F292B] font-mono-label text-[11px] font-bold cursor-pointer ${
                  typeFilter === 'all' ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                }`}
              >
                🗂️ all ({events.length})
              </button>
              {TYPE_KEYS.map((tKey) => {
                const meta = EVENT_TYPES[tKey];
                const active = typeFilter === tKey;
                return (
                  <button
                    key={tKey}
                    type="button"
                    onClick={() => setTypeFilter(tKey)}
                    className={`min-h-[36px] px-3 py-1 rounded-full border-2 border-[#3F292B] font-mono-label text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                      active ? 'shadow-[2px_2px_0_#3F292B]' : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: meta.bgHex, color: meta.textHex }
                        : undefined
                    }
                  >
                    <span>{meta.emoji}</span>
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
                  { id: 'upcoming', label: '⏳ upcoming' },
                ] as const
              ).map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => setViewMode(vm.id)}
                  className={`min-h-[34px] px-3 rounded-full font-mono-label text-[11px] font-bold cursor-pointer ${
                    viewMode === vm.id
                      ? 'bg-[#3F292B] text-[#FFFDD0]'
                      : 'text-[#3F292B] hover:bg-[#FEFFAF]'
                  }`}
                >
                  {vm.label}
                </button>
              ))}
            </div>
          </div>

          {/* Main Grid: Calendar Canvas + Clash Alert & Upcoming Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-4">
              {eventsLoading ? (
                <div className="neo-card h-80 animate-pulse bg-white/70" />
              ) : viewMode === 'month' ? (
                <div className="neo-card p-3 sm:p-5 bg-white">
                  <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 text-center">
                    {WEEKDAY_HEADERS.map((w) => (
                      <div
                        key={w}
                        className="font-mono-label text-[10px] sm:text-xs font-bold text-[#3F292B]/70"
                      >
                        {w}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1 sm:gap-2">
                    {monthCells.map((cellDate, idx) => {
                      if (!cellDate) {
                        return <div key={`blank_${idx}`} className="min-h-[64px] sm:min-h-[96px]" />;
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
                          className={`min-h-[64px] sm:min-h-[96px] rounded-xl sm:rounded-2xl border-2 border-[#3F292B] p-1 sm:p-1.5 flex flex-col justify-between cursor-pointer transition-colors ${
                            isToday
                              ? 'bg-[#CDBDFF] shadow-[2px_2px_0_#3F292B]'
                              : 'bg-[#FFFDD0]/45 hover:bg-[#FEFFAF]/60'
                          }`}
                        >
                          <span className="font-mono-label text-[10px] sm:text-[11px] font-bold text-[#3F292B]">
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
                                  className="w-full text-left rounded-lg px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold border border-[#3F292B] truncate cursor-pointer block"
                                  style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                                  title={ev.title}
                                >
                                  <span className="hidden sm:inline">{meta.emoji} </span>
                                  {ev.title}
                                </button>
                              );
                            })}
                            {dayEvents.length > 2 && (
                              <span className="block font-mono-label text-[9px] font-bold text-[#3F292B]/75 px-1">
                                +{dayEvents.length - 2} more
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : viewMode === 'week' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-2.5">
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
                        className={`neo-card-sm p-3 min-h-[180px] flex flex-col justify-between ${
                          isToday ? 'bg-[#CDBDFF]' : 'bg-white'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between border-b border-[#3F292B]/20 pb-1.5">
                            <span className="font-mono-label text-xs font-bold">
                              {weekday} {d.getDate()}
                            </span>
                            <button
                              type="button"
                              onClick={() => openNewEvent(key)}
                              className="w-6 h-6 rounded-lg border border-[#3F292B] bg-[#FEFFAF] text-xs font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>

                          {dayEvents.length === 0 ? (
                            <p className="font-mono-label text-[10px] text-[#3F292B]/55 py-4 text-center">
                              no events
                            </p>
                          ) : (
                            <div className="space-y-1.5">
                              {dayEvents.map((ev) => {
                                const meta = EVENT_TYPES[ev.type] ?? EVENT_TYPES.custom;
                                return (
                                  <button
                                    key={ev.id}
                                    type="button"
                                    onClick={() => openEditEvent(ev)}
                                    className="w-full text-left rounded-xl border border-[#3F292B] p-2 text-[11px] font-bold cursor-pointer"
                                    style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                                  >
                                    <p className="leading-tight break-words">
                                      {meta.emoji} {ev.title}
                                    </p>
                                    <p className="font-mono-label text-[9px] opacity-90 mt-1">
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
                /* "⏳ upcoming" full list view */
                <div className="space-y-4">
                  {upcomingEvents.length === 0 && pastEvents.length === 0 ? (
                    <div className="neo-card p-8 text-center space-y-3">
                      <div className="text-4xl">🗓️</div>
                      <h3 className="text-lg font-extrabold">
                        no events yet ✨ add your first one
                      </h3>
                      <p className="text-xs text-[#3F292B]/75">
                        add exams, hackathons, quizzes, or scan a campus poster.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPosterModalOpen(true)}
                          className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2 text-xs font-extrabold cursor-pointer"
                        >
                          📸 scan poster
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewEvent()}
                          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-extrabold cursor-pointer"
                        >
                          + add event
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {upcomingEvents.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {upcomingEvents.map(renderEventCard)}
                        </div>
                      )}
                      {pastEvents.length > 0 && (
                        <div className="space-y-2.5 pt-2">
                          <h3 className="font-mono-label text-xs font-bold text-[#3F292B]/75">
                            past events · log outcomes & certificates
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {pastEvents.map(renderEventCard)}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right Sidebar: Clash Alert + Upcoming Cards (matching mockup 04) */}
            <aside className="lg:col-span-4 space-y-4">
              {clashes.length > 0 && (
                <div className="neo-card bg-[#FFBDC5] p-4 space-y-2">
                  <h2 className="font-mono-label text-xs font-extrabold text-[#670626]">
                    ⚠️ clash alert ({clashes.length})
                  </h2>
                  <ul className="space-y-1.5">
                    {clashes.slice(0, 4).map((c) => (
                      <li key={c.id} className="text-xs font-extrabold text-[#3F292B] leading-snug">
                        {c.first.title} overlaps {c.second.title} on {c.dateLabel}.
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-xl font-extrabold text-[#3F292B]">⏳ upcoming</h2>
                {eventsLoading ? (
                  <div className="h-28 rounded-2xl border-2 border-[#3F292B]/25 bg-white animate-pulse" />
                ) : upcomingEvents.length === 0 ? (
                  <div className="neo-card p-5 text-center space-y-2.5">
                    <div className="text-3xl">📅</div>
                    <p className="text-sm font-extrabold">no upcoming events yet ✨</p>
                    <p className="text-xs text-[#3F292B]/75">
                      add an exam, hackathon, or scan a flyer to get started.
                    </p>
                    <button
                      type="button"
                      onClick={() => openNewEvent()}
                      className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-xs font-extrabold cursor-pointer"
                    >
                      + add your first event
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {upcomingEvents.slice(0, 6).map(renderEventCard)}
                  </div>
                )}

                {pastEvents.length > 0 && viewMode !== 'upcoming' && (
                  <div className="pt-2 space-y-2">
                    <h3 className="font-mono-label text-xs font-bold text-[#3F292B]/75">
                      recent past · log outcome
                    </h3>
                    {pastEvents.slice(0, 2).map(renderEventCard)}
                  </div>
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
            className="neo-card max-w-sm w-full p-5 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-extrabold text-[#3F292B]">
              delete from Google Calendar too?
            </h3>
            <p className="text-xs font-semibold text-[#3F292B]/80">
              &ldquo;{pendingGoogleDelete.title}&rdquo; is synced with your Google Calendar.
            </p>
            <div className="space-y-2">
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
                className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-2.5 text-xs font-extrabold cursor-pointer"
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
                className="neo-btn w-full bg-[#FEFFAF] text-[#3F292B] py-2.5 text-xs font-bold cursor-pointer"
              >
                delete locally only
              </button>
              <button
                type="button"
                onClick={() => setPendingGoogleDelete(null)}
                className="neo-btn w-full bg-white text-[#3F292B] py-2 text-xs font-bold cursor-pointer"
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
