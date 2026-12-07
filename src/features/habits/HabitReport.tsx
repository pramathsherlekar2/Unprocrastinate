import React from 'react';
import type { HabitReportData, ReportPeriod } from './habitUtils';

interface HabitReportProps {
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  report: HabitReportData;
  hasActiveHabits: boolean;
}

const PERIOD_TABS: { id: ReportPeriod; label: string }[] = [
  { id: 'daily', label: 'daily' },
  { id: 'weekly', label: 'weekly' },
  { id: 'monthly', label: 'monthly' },
];

export const HabitReport: React.FC<HabitReportProps> = ({
  period,
  onPeriodChange,
  report,
  hasActiveHabits,
}) => {
  const dailyPct =
    report.todayScheduled > 0
      ? Math.round((report.todayDone / report.todayScheduled) * 100)
      : 0;
  const ringRadius = 58;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - dailyPct / 100);

  return (
    <section aria-label="habit report" className="space-y-4">
      {/* Header + Segmented Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#3F292B]">
          📊 your report
        </h2>

        <div
          role="tablist"
          aria-label="report timeframe"
          className="bg-white border-[2.5px] border-[#3F292B] rounded-2xl p-1 inline-flex items-center gap-1 shadow-[3px_3px_0_#3F292B]"
        >
          {PERIOD_TABS.map((t) => {
            const active = period === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onPeriodChange(t.id)}
                className={`min-h-[36px] px-3.5 rounded-xl font-mono-label text-xs font-bold cursor-pointer transition-colors ${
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
      </div>

      {/* 4 Stat Tiles (matches mockup 03, mocha text on pastel surfaces) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Completion % */}
        <div className="bg-[#CDBDFF] text-[#3F292B] border-[2.5px] border-[#3F292B] rounded-[20px] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-col justify-between min-h-[104px]">
          <span className="font-mono-label text-[11px] font-bold">✅ completion</span>
          <div className="text-3xl font-extrabold tabular-nums mt-2">
            {report.completionPct}%
          </div>
        </div>

        {/* Best Streak */}
        <div className="bg-[#FEFFAF] text-[#3F292B] border-[2.5px] border-[#3F292B] rounded-[20px] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-col justify-between min-h-[104px]">
          <span className="font-mono-label text-[11px] font-bold">🥇 best streak</span>
          <div className="text-2xl sm:text-3xl font-extrabold tabular-nums mt-2">
            {report.bestStreak} {report.bestStreak === 1 ? 'day' : 'days'}
          </div>
        </div>

        {/* Most Consistent */}
        <div className="bg-[#9ABCD7] text-[#3F292B] border-[2.5px] border-[#3F292B] rounded-[20px] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-col justify-between min-h-[104px]">
          <span className="font-mono-label text-[11px] font-bold">💪 most consistent</span>
          {report.mostConsistent ? (
            <div className="mt-2">
              <p className="text-sm sm:text-base font-extrabold leading-tight line-clamp-2">
                {report.mostConsistent.habit.emoji} {report.mostConsistent.habit.name}
              </p>
              <p className="font-mono-label text-[10px] font-bold mt-1 tabular-nums">
                {Math.round(report.mostConsistent.rate * 100)}% ({report.mostConsistent.doneCount}/
                {report.mostConsistent.scheduledCount})
              </p>
            </div>
          ) : (
            <p className="text-sm font-extrabold mt-2 opacity-75">none yet</p>
          )}
        </div>

        {/* Needs Love */}
        <div className="bg-[#FFBDC5] text-[#3F292B] border-[2.5px] border-[#3F292B] rounded-[20px] shadow-[4px_4px_0_#3F292B] p-3.5 flex flex-col justify-between min-h-[104px]">
          <span className="font-mono-label text-[11px] font-bold">🫶 needs love</span>
          {report.needsLove ? (
            <div className="mt-2">
              <p className="text-sm sm:text-base font-extrabold leading-tight line-clamp-2">
                {report.needsLove.habit.emoji} {report.needsLove.habit.name}
              </p>
              <p className="font-mono-label text-[10px] font-bold mt-1 tabular-nums">
                {Math.round(report.needsLove.rate * 100)}% ({report.needsLove.doneCount}/
                {report.needsLove.scheduledCount})
              </p>
            </div>
          ) : (
            <p className="text-sm font-extrabold mt-2 opacity-75">
              {hasActiveHabits ? 'all locked in ✨' : 'none yet'}
            </p>
          )}
        </div>
      </div>

      {/* Period Chart Card */}
      <div className="neo-card p-5 sm:p-6">
        {period === 'daily' && (
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#3F292B] mb-4">
              🎯 today&apos;s completion ring
            </h3>
            {report.todayScheduled === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-bold text-[#3F292B]/70">
                  no habits scheduled for today yet ✨
                </p>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
                <div className="relative w-40 h-40 flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 144 144" className="w-full h-full -rotate-90">
                    <circle
                      cx="72"
                      cy="72"
                      r={ringRadius}
                      fill="none"
                      stroke="#FFFDD0"
                      strokeWidth="16"
                    />
                    <circle
                      cx="72"
                      cy="72"
                      r={ringRadius}
                      fill="none"
                      stroke="#3F292B"
                      strokeWidth="19"
                    />
                    <circle
                      cx="72"
                      cy="72"
                      r={ringRadius}
                      fill="none"
                      stroke="#004F49"
                      strokeWidth="14"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-extrabold text-[#3F292B] tabular-nums">
                      {dailyPct}%
                    </span>
                    <span className="font-mono-label text-[11px] font-bold text-[#3F292B]/75 tabular-nums">
                      {report.todayDone}/{report.todayScheduled} done
                    </span>
                  </div>
                </div>

                <div className="space-y-2 text-center sm:text-left max-w-xs">
                  <p className="text-lg font-extrabold text-[#3F292B]">
                    {dailyPct === 100
                      ? 'today’s loop is 100% locked in! 🔥'
                      : report.todayDone > 0
                      ? `${report.todayScheduled - report.todayDone} left to complete today’s loop`
                      : 'ready to start today’s loop?'}
                  </p>
                  <p className="text-xs font-semibold text-[#3F292B]/75">
                    every check-in updates your streaks and completion stats in real time.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {period === 'weekly' && (
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#3F292B] mb-5">
              📈 habits completed per day · this week
            </h3>

            {!hasActiveHabits ? (
              <div className="py-8 text-center">
                <p className="text-sm font-bold text-[#3F292B]/70">
                  add a habit to see your weekly bar chart 📊
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-52 pt-6">
                {report.weeklyBars.map((bar) => {
                  const pct =
                    bar.scheduled > 0 ? Math.round((bar.done / bar.scheduled) * 100) : 0;
                  const barHeightPct = bar.scheduled > 0 ? Math.max(pct, bar.done > 0 ? 16 : 6) : 6;
                  const barBg =
                    bar.scheduled === 0 || bar.isFuture
                      ? '#FFFDD0'
                      : pct >= 80
                      ? '#004F49'
                      : pct >= 50
                      ? '#CAD183'
                      : '#FFBDC5';

                  return (
                    <div
                      key={bar.dateKey}
                      className="flex flex-col items-center justify-end h-full gap-1.5"
                    >
                      <span className="font-mono-label text-[10px] sm:text-[11px] font-bold text-[#3F292B] tabular-nums">
                        {bar.done}/{bar.scheduled}
                      </span>
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          title={`${bar.label} (${bar.dateKey}): ${bar.done}/${bar.scheduled}`}
                          className="w-full max-w-[44px] rounded-xl border-2 border-[#3F292B] transition-all duration-300"
                          style={{
                            height: `${barHeightPct}%`,
                            backgroundColor: barBg,
                            opacity: bar.isFuture ? 0.45 : 1,
                          }}
                        />
                      </div>
                      <span
                        className={`font-mono-label text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                          bar.isToday ? 'bg-[#CDBDFF] text-[#3F292B]' : 'text-[#3F292B]/80'
                        }`}
                      >
                        {bar.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {period === 'monthly' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-base sm:text-lg font-extrabold text-[#3F292B]">
                🗓️ {report.monthLabel} heatmap
              </h3>
              <div className="flex items-center gap-1.5 font-mono-label text-[10px] font-bold text-[#3F292B]">
                <span>less</span>
                <span className="w-3.5 h-3.5 rounded border border-[#3F292B] bg-white" />
                <span className="w-3.5 h-3.5 rounded border border-[#3F292B] bg-[#FEFFAF]" />
                <span className="w-3.5 h-3.5 rounded border border-[#3F292B] bg-[#CAD183]" />
                <span className="w-3.5 h-3.5 rounded border border-[#3F292B] bg-[#9ABCD7]" />
                <span className="w-3.5 h-3.5 rounded border border-[#3F292B] bg-[#004F49]" />
                <span>100%</span>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 mb-1.5">
              {['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => (
                <div
                  key={d}
                  className="text-center font-mono-label text-[10px] font-bold text-[#3F292B]/70"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: report.monthFirstWeekdayOffset }).map((_, idx) => (
                <div key={`pad-${idx}`} className="aspect-square" />
              ))}

              {report.monthlyCells.map((cell) => {
                let bg = '#ffffff';
                let text = '#3F292B';
                if (!cell.isFuture && cell.scheduled > 0 && cell.done > 0) {
                  if (cell.pct === 100) {
                    bg = '#004F49';
                    text = '#FFFDD0';
                  } else if (cell.pct >= 75) {
                    bg = '#9ABCD7';
                  } else if (cell.pct >= 40) {
                    bg = '#CAD183';
                  } else {
                    bg = '#FEFFAF';
                  }
                }

                return (
                  <div
                    key={cell.dateKey}
                    title={`${cell.dateKey}: ${cell.done}/${cell.scheduled} (${cell.pct}%)`}
                    className={`aspect-square rounded-lg border-2 border-[#3F292B] flex flex-col items-center justify-center font-mono-label text-[11px] font-bold tabular-nums ${
                      cell.isFuture ? 'opacity-40' : ''
                    } ${cell.isToday ? 'ring-2 ring-[#670626] ring-offset-1' : ''}`}
                    style={{ backgroundColor: bg, color: text }}
                  >
                    <span>{cell.dayNumber}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
