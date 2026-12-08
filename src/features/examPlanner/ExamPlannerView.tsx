import React, { useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
import { VoiceMicButton } from '../../components/VoiceMicButton';
import { sanitizeAiErrorMessage } from '../../lib/aiErrors';
import type {
  CalendarEvent,
  ExamPlan,
  ExamPlanSession,
  ExamSubjectInput,
  SleepQuietWindow,
  TimetableSlot,
} from '../../types';
import { useAuth } from '../auth/AuthContext';
import { toLocalDateKey } from '../calendar/eventUtils';
import { getUpcomingFreeWindowsByDate } from '../timetable/timetableUtils';
import type { TaskInput } from '../todos/useTasks';

interface ExamPlannerViewProps {
  timetableSlots: TimetableSlot[];
  calendarEvents: CalendarEvent[];
  plans: ExamPlan[];
  plansLoading: boolean;
  timezone: string;
  onSavePlan: (
    title: string,
    subjects: ExamSubjectInput[],
    summary: string,
    sessions: ExamPlanSession[]
  ) => Promise<string | null>;
  onMarkSessionsAdded: (plan: ExamPlan, sessionIndices: number[]) => Promise<void>;
  onDeletePlan: (planId: string) => Promise<void>;
  onCreateTasks: (tasks: TaskInput[]) => Promise<void>;
  onOpenTimetable?: () => void;
  sleepQuietWindow?: SleepQuietWindow | null;
}

interface DraftSubjectRow {
  id: string;
  name: string;
  examDate: string;
  topicsText: string;
}

function buildSessionTimestamp(dateStr: string, timeStr: string): Timestamp {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(
    y || new Date().getFullYear(),
    (m || 1) - 1,
    d || 1,
    Number.isNaN(hh) ? 18 : hh,
    Number.isNaN(mm) ? 0 : mm,
    0,
    0
  );
  return Timestamp.fromDate(dt);
}

export const ExamPlannerView: React.FC<ExamPlannerViewProps> = ({
  timetableSlots,
  calendarEvents,
  plans,
  plansLoading,
  timezone,
  onSavePlan,
  onMarkSessionsAdded,
  onDeletePlan,
  onCreateTasks,
  onOpenTimetable,
  sleepQuietWindow,
}) => {
  const { user } = useAuth();
  const todayStr = toLocalDateKey(new Date());

  const [planTitle, setPlanTitle] = useState('');
  const [rows, setRows] = useState<DraftSubjectRow[]>([
    { id: 'row_1', name: '', examDate: '', topicsText: '' },
  ]);
  const [generating, setGenerating] = useState(false);
  const [draftResult, setDraftResult] = useState<{
    title: string;
    subjects: ExamSubjectInput[];
    summary: string;
    sessions: ExamPlanSession[];
  } | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [addingTasks, setAddingTasks] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const upcomingExamsFromCal = useMemo(() => {
    const nowMs = Date.now();
    return calendarEvents.filter(
      (ev) => ev.type === 'exam' && ev.startAt.toMillis() >= nowMs - 86400000
    );
  }, [calendarEvents]);

  const planningHorizonDays = useMemo(() => {
    const todayMs = new Date().setHours(0, 0, 0, 0);
    let maxDiff = 7;
    for (const r of rows) {
      if (r.examDate) {
        const [y, m, d] = r.examDate.split('-').map(Number);
        const dt = new Date(y, m - 1, d).getTime();
        const diff = Math.ceil((dt - todayMs) / 86400000) + 1;
        if (diff > maxDiff) maxDiff = diff;
      }
    }
    return Math.max(3, Math.min(30, maxDiff));
  }, [rows]);

  const upcomingFreeWindows = useMemo(
    () =>
      getUpcomingFreeWindowsByDate(
        timetableSlots,
        planningHorizonDays,
        new Date(),
        sleepQuietWindow
      ),
    [timetableSlots, planningHorizonDays, sleepQuietWindow]
  );

  const handlePullFromCalendar = () => {
    if (upcomingExamsFromCal.length === 0) return;
    setRows(
      upcomingExamsFromCal.map((ev, idx) => ({
        id: `cal_${ev.id}_${idx}`,
        name: ev.title,
        examDate: toLocalDateKey(ev.startAt.toDate()),
        topicsText: ev.notes || '',
      }))
    );
    if (!planTitle.trim()) {
      setPlanTitle('upcoming exams sprint');
    }
  };

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      { id: `row_${Date.now()}`, name: '', examDate: '', topicsText: '' },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const parsedSubjects: ExamSubjectInput[] = rows
      .map((r) => ({
        name: r.name.trim(),
        examDate: r.examDate,
        topics: r.topicsText
          .split(/[\n,]+/)
          .map((t) => t.trim())
          .filter(Boolean),
      }))
      .filter((s) => s.name && s.examDate && s.topics.length > 0);

    if (parsedSubjects.length === 0) {
      setErrorMsg('add at least one subject with an exam date and syllabus topics');
      return;
    }

    setGenerating(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/exam-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          subjects: parsedSubjects,
          freeSlotsByDay: upcomingFreeWindows,
          timezone,
          todayDate: todayStr,
          sleepQuietWindow: sleepQuietWindow ?? undefined,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        summary?: string;
        sessions?: ExamPlanSession[];
      };

      if (!res.ok || !data.sessions || data.sessions.length === 0) {
        throw new Error(data.error || 'Could not generate revision plan.');
      }

      const title =
        planTitle.trim() ||
        `${parsedSubjects.map((s) => s.name).slice(0, 2).join(' + ')} revision plan`;

      setDraftResult({
        title,
        subjects: parsedSubjects,
        summary: data.summary || '',
        sessions: data.sessions,
      });
    } catch (err) {
      setErrorMsg(sanitizeAiErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraftAndAddTasks = async (alsoAddTasks: boolean) => {
    if (!draftResult) return;
    setSavingPlan(true);
    setErrorMsg(null);
    try {
      const sessionsToSave = alsoAddTasks
        ? draftResult.sessions.map((s) => ({ ...s, addedToTasks: true }))
        : draftResult.sessions;

      const planId = await onSavePlan(
        draftResult.title,
        draftResult.subjects,
        draftResult.summary,
        sessionsToSave
      );

      if (alsoAddTasks) {
        const tasks: TaskInput[] = draftResult.sessions.map((s) => ({
          title: `📚 ${s.subject}: ${s.topic} (${s.startTime})`,
          quadrant: 'q2',
          font: 'Bricolage Grotesque',
          color: '#004F49',
          dueAt: buildSessionTimestamp(s.date, s.startTime),
          futureNote: s.notes || null,
          source: 'exam_planner',
          externalId: planId,
        }));
        await onCreateTasks(tasks);
      }

      setStatusMsg(
        alsoAddTasks
          ? `saved plan & added ${draftResult.sessions.length} daily revision tasks to your to-do list`
          : 'revision plan saved to your account'
      );
      setDraftResult(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'could not save plan');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleAddSavedPlanToTasks = async (plan: ExamPlan) => {
    const pendingIndices: number[] = [];
    const tasks: TaskInput[] = [];

    plan.sessions.forEach((s, idx) => {
      if (!s.addedToTasks) {
        pendingIndices.push(idx);
        tasks.push({
          title: `📚 ${s.subject}: ${s.topic} (${s.startTime})`,
          quadrant: 'q2',
          font: 'Bricolage Grotesque',
          color: '#004F49',
          dueAt: buildSessionTimestamp(s.date, s.startTime),
          futureNote: s.notes || null,
          source: 'exam_planner',
          externalId: plan.id,
        });
      }
    });

    if (tasks.length === 0) return;
    setAddingTasks(true);
    try {
      await onCreateTasks(tasks);
      await onMarkSessionsAdded(plan, pendingIndices);
      setStatusMsg(`added ${tasks.length} revision blocks to your to-do list`);
    } finally {
      setAddingTasks(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="neo-card bg-[#CDBDFF] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="books" size={24} />
            <span>AI exam revision planner</span>
          </h2>
          <p className="text-[0.875rem] font-medium text-[#3F292B]/85 mt-1.5">
            enter your subjects, syllabus topics, and exam dates. Gemini schedules revision blocks
            strictly inside your free hours from Timetable mode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {upcomingExamsFromCal.length > 0 && (
            <button
              type="button"
              onClick={handlePullFromCalendar}
              className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-3.5 py-2 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <Emoji name="inbox" size={18} />
              <span>pull {upcomingExamsFromCal.length} exam(s) from calendar</span>
            </button>
          )}
          {onOpenTimetable && (
            <button
              type="button"
              onClick={onOpenTimetable}
              className="neo-pill bg-white text-[#3F292B] px-3.5 py-2 cursor-pointer"
            >
              {timetableSlots.length} class slots loaded
            </button>
          )}
        </div>
      </div>

      {/* Input Form + Timetable Free Windows Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleGenerate}
          noValidate
          className="lg:col-span-8 neo-card p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[1.125rem] font-bold">1. subjects &amp; syllabus</h3>
            <button
              type="button"
              onClick={handleAddRow}
              className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>add subject</span>
            </button>
          </div>

          <div>
            <label htmlFor="plan-title" className="block font-mono-label text-[0.875rem] font-medium mb-1">
              plan name (optional)
            </label>
            <input
              id="plan-title"
              type="text"
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder="e.g. Fall Mid-Sems Sprint"
              maxLength={160}
              className="neo-input w-full min-h-[44px] px-3.5 bg-[#FFFDD0]/50 text-[0.875rem] sm:text-[1rem] font-bold"
            />
          </div>

          <div className="space-y-3">
            {rows.map((row, idx) => (
              <div
                key={row.id}
                className="bg-[#FFFDD0]/65 border-2 border-[#3F292B] rounded-[20px] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-label text-[0.8125rem] font-medium text-[#670626]">
                    subject #{idx + 1}
                  </span>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      aria-label="remove subject"
                      className="text-[0.875rem] font-bold text-[#670626] underline cursor-pointer"
                    >
                      remove
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r))
                        )
                      }
                      placeholder="subject name (e.g. DBMS)"
                      maxLength={100}
                      className="neo-input w-full min-h-[44px] px-3.5 bg-white text-[0.875rem] sm:text-[1rem] font-bold"
                    />
                  </div>
                  <div>
                    <input
                      type="date"
                      aria-label="exam date"
                      min={todayStr}
                      value={row.examDate}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id ? { ...r, examDate: e.target.value } : r
                          )
                        )
                      }
                      className="neo-input w-full min-h-[44px] px-3 bg-white font-mono-label text-[0.875rem] font-medium"
                    />
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <textarea
                    rows={2}
                    value={row.topicsText}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id ? { ...r, topicsText: e.target.value } : r
                        )
                      )
                    }
                    placeholder="syllabus topics separated by commas or new lines (e.g. ER Diagrams, Normalization 1NF-BCNF, B+ Trees, Transactions & ACID)"
                    className="neo-input flex-1 p-3 bg-white text-[0.875rem] font-medium"
                  />
                  <VoiceMicButton
                    compact
                    ariaLabel={`speak syllabus topics for subject #${idx + 1}`}
                    onTranscript={(spoken) =>
                      setRows((prev) =>
                        prev.map((r) =>
                          r.id === row.id
                            ? {
                                ...r,
                                topicsText: r.topicsText.trim()
                                  ? `${r.topicsText.trim()}, ${spoken}`
                                  : spoken,
                              }
                            : r
                        )
                      )
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] text-[0.875rem] font-bold text-[#3F292B]"
            >
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="p-3.5 rounded-[18px] border-2 border-[#3F292B] bg-[#CAD183] text-[0.875rem] font-bold inline-flex items-center gap-2 w-full">
              <Emoji name="check" size={18} />
              <span>{statusMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={generating}
            className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 px-5 text-[1rem] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {generating
                ? 'fitting revision blocks into your free hours...'
                : 'generate day-by-day plan with Gemini'}
            </span>
          </button>
        </form>

        {/* Timetable Free Windows Preview */}
        <aside className="lg:col-span-4 neo-card p-5 sm:p-6 space-y-3.5">
          <h3 className="font-display text-[1.125rem] font-bold inline-flex items-center gap-2">
            <Emoji name="alarm" size={20} />
            <span>detected free windows</span>
          </h3>
          <p className="text-[0.875rem] font-medium text-[#3F292B]/75">
            {timetableSlots.length === 0
              ? 'no classes saved yet — showing 8am–10pm open windows. add classes in Timetable mode for exact gaps.'
              : `calculated from your ${timetableSlots.length} saved class slots:`}
          </p>
          {sleepQuietWindow && (
            <div className="rounded-[12px] border-2 border-[#3F292B] bg-[#E8E2F4] px-3 py-2 font-mono-label text-[0.75rem] font-bold text-[#3F292B] inline-flex items-center gap-1.5">
              <Emoji name="sleep" size={14} />
              <span>
                sleep-safe: quiet {sleepQuietWindow.bedtime}–{sleepQuietWindow.wakeTime}
              </span>
            </div>
          )}
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {upcomingFreeWindows.slice(0, 7).map((d) => (
              <div
                key={d.date}
                className="bg-[#FFFDD0]/70 border-2 border-[#3F292B] rounded-[14px] px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between font-mono-label text-[0.8125rem] font-medium">
                  <span>
                    {d.weekday} · {d.date.slice(5)}
                  </span>
                  <span className="text-[#004F49]">{(d.freeMinutes / 60).toFixed(1)}h free</span>
                </div>
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 mt-0.5 truncate">
                  {d.windows.join(', ') || 'fully booked'}
                </p>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Draft AI Plan Preview */}
      {draftResult && (
        <div className="neo-card bg-[#FEFFAF] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1 inline-flex items-center gap-1.5">
                <Emoji name="sparkles" size={14} />
                <span>Gemini revision draft</span>
              </span>
              <h3 className="font-display text-[1.25rem] font-bold text-[#3F292B] mt-2">
                {draftResult.title}
              </h3>
              <p className="text-[0.875rem] font-medium text-[#3F292B]/85 mt-0.5">
                {draftResult.summary}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleSaveDraftAndAddTasks(false)}
                className="neo-btn bg-white text-[#3F292B] px-4 py-2 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Emoji name="save" size={18} />
                <span>save only</span>
              </button>
              <button
                type="button"
                disabled={savingPlan}
                onClick={() => void handleSaveDraftAndAddTasks(true)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <Emoji name="check" size={18} />
                <span>{savingPlan ? 'saving...' : 'save & add all to to-do list'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {draftResult.sessions.map((s, idx) => (
              <div
                key={idx}
                className="bg-white border-2 border-[#3F292B] rounded-[20px] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 font-mono-label text-[0.8125rem] font-medium">
                  <span className="bg-[#CDBDFF] border border-[#3F292B] rounded-full px-2.5 py-0.5">
                    {s.date} · {s.startTime}–{s.endTime}
                  </span>
                  <span>{s.durationMinutes}m</span>
                </div>
                <p className="text-[1rem] font-bold text-[#3F292B]">
                  {s.subject}: {s.topic}
                </p>
                {s.notes && (
                  <p className="text-[0.875rem] text-[#3F292B]/75 leading-snug">{s.notes}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Exam Plans */}
      <div className="space-y-4">
        <h3 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji name="save" size={22} />
          <span>saved revision plans</span>
        </h3>
        {plansLoading ? (
          <SkeletonCard heightClass="h-24" />
        ) : plans.length === 0 ? (
          <EmptyState
            emoji="books"
            emojiSize={56}
            title="no saved exam plans yet"
            description="generate a revision plan above and save it here."
            className="bg-white neo-card"
          />
        ) : (
          <div className="space-y-4">
            {plans.map((plan) => {
              const pendingCount = plan.sessions.filter((s) => !s.addedToTasks).length;
              return (
                <div key={plan.id} className="neo-card p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-display text-[1.125rem] font-bold text-[#3F292B]">
                        {plan.title}
                      </h4>
                      <p className="text-[0.875rem] font-medium text-[#3F292B]/80 mt-0.5">
                        {plan.summary}
                      </p>
                      <div className="flex flex-wrap gap-2 mt-2.5">
                        {plan.subjects.map((sub, i) => (
                          <span
                            key={i}
                            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-0.5 inline-flex items-center gap-1.5"
                          >
                            <Emoji name="memo" size={14} />
                            <span>
                              {sub.name} ({sub.examDate})
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {pendingCount > 0 ? (
                        <button
                          type="button"
                          disabled={addingTasks}
                          onClick={() => void handleAddSavedPlanToTasks(plan)}
                          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
                        >
                          + add {pendingCount} items to to-do
                        </button>
                      ) : (
                        <span className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>all added to to-do</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeletePlan(plan.id)}
                        aria-label={`delete ${plan.title}`}
                        className="w-10 h-10 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[#670626] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {plan.sessions.map((s, idx) => (
                      <div
                        key={idx}
                        className={`rounded-[14px] border-2 border-[#3F292B] p-3 space-y-1 ${
                          s.addedToTasks ? 'bg-[#FFFDD0]/60' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between font-mono-label text-[0.8125rem] font-medium">
                          <span>
                            {s.date} · {s.startTime}–{s.endTime}
                          </span>
                          {s.addedToTasks && <span className="text-[#004F49]">✓ in to-do</span>}
                        </div>
                        <p className="text-[0.875rem] font-bold text-[#3F292B]">
                          {s.subject}: {s.topic}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
