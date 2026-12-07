import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { DailyPlan, DailyPlanCategory } from '../../types';

interface DailyPlanCardProps {
  plan: DailyPlan | null;
  loading: boolean;
  generating: boolean;
  error: string | null;
  hasSourceData: boolean;
  onReplan: () => Promise<void>;
  onAddFirstTask: () => void;
}

const CATEGORY_BADGE: Record<
  DailyPlanCategory,
  { bg: string; text: string }
> = {
  urgent: { bg: '#670626', text: '#FFFDD0' },
  habit: { bg: '#004F49', text: '#FFFDD0' },
  event: { bg: '#66023C', text: '#FFFDD0' },
  important: { bg: '#78A2D2', text: '#3F292B' },
  study: { bg: '#CAD183', text: '#3F292B' },
};

export const DailyPlanCard: React.FC<DailyPlanCardProps> = ({
  plan,
  loading,
  generating,
  error,
  hasSourceData,
  onReplan,
  onAddFirstTask,
}) => {
  const blocks = plan?.blocks ?? [];

  return (
    <section
      aria-label="sidekick daily plan"
      className="neo-card p-4 sm:p-6 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#3F292B] truncate">
            🗓️{' '}
            <span className="hidden sm:inline">sidekick&apos;s plan for today</span>
            <span className="sm:hidden">today&apos;s plan</span>
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 text-[11px] font-bold">
            <span className="hidden sm:inline">AI daily plan</span>
            <span className="sm:hidden">by sidekick</span>
          </span>
          {hasSourceData && (
            <button
              type="button"
              disabled={generating}
              onClick={() => void onReplan()}
              aria-label="regenerate daily plan"
              className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#CDBDFF] disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3 h-3 ${generating ? 'animate-spin' : ''}`}
              />
              <span>{generating ? 'planning…' : 'replan'}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border-2 border-[#670626] bg-[#FFBDC5] px-3 py-2 text-xs font-bold text-[#670626]">
          ⚠️ {error}
        </div>
      )}

      {loading || (generating && blocks.length === 0) ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-12 rounded-2xl border-2 border-[#3F292B]/25 bg-[#FEFFAF]/60 animate-pulse"
            />
          ))}
        </div>
      ) : !hasSourceData || blocks.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-4 sm:p-5 text-center space-y-2.5">
          <p className="text-sm font-extrabold text-[#3F292B]">
            no daily plan yet ✨ add tasks, habits, or events first
          </p>
          <p className="text-xs text-[#3F292B]/75 max-w-md mx-auto">
            every morning, sidekick turns your real open tasks, habits, and class
            free hours into a realistic plan.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onAddFirstTask}
              className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
            >
              + add your first task
            </button>
            {hasSourceData && (
              <button
                type="button"
                onClick={() => void onReplan()}
                className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer"
              >
                ✨ generate plan now
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {plan?.summary && (
            <p className="font-mono-label text-[11px] text-[#3F292B]/75 px-1">
              {plan.summary}
            </p>
          )}
          <ul className="space-y-2.5">
            {blocks.map((block, idx) => {
              const badge = CATEGORY_BADGE[block.category] ?? CATEGORY_BADGE.important;
              return (
                <li
                  key={`${block.time}-${block.title}-${idx}`}
                  className="rounded-full sm:rounded-2xl border-2 border-[#3F292B] bg-[#FEFFAF]/75 px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono-label text-xs font-bold text-[#3F292B]/80 shrink-0 tabular-nums w-16 sm:w-20">
                      {block.time}
                    </span>
                    <span className="text-sm font-extrabold text-[#3F292B] truncate">
                      <span aria-hidden="true" className="mr-1.5">
                        {block.emoji}
                      </span>
                      {block.title}
                    </span>
                  </div>
                  <span
                    className="rounded-full border border-[#3F292B] px-2.5 py-0.5 font-mono-label text-[11px] font-bold shrink-0 tabular-nums"
                    style={{ backgroundColor: badge.bg, color: badge.text }}
                  >
                    {block.durationMinutes} min
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};
