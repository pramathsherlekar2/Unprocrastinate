import React from 'react';
import { RefreshCw } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { SkeletonCard } from '../../components/Skeleton';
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
      className="neo-card p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2 truncate">
            <Emoji name="spiral-calendar" size={24} />
            <span className="hidden sm:inline">sidekick&apos;s plan for today</span>
            <span className="sm:hidden">today&apos;s plan</span>
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1">
            <span className="hidden sm:inline">AI daily plan</span>
            <span className="sm:hidden">by sidekick</span>
          </span>
          {hasSourceData && (
            <button
              type="button"
              disabled={generating}
              onClick={() => void onReplan()}
              aria-label="regenerate daily plan"
              className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#CDBDFF] disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`}
              />
              <span>{generating ? 'planning…' : 'replan'}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3 shadow-[4px_4px_0_#3F292B] flex flex-wrap items-center justify-between gap-2 text-[0.875rem] font-bold text-[#3F292B]"
        >
          <span className="inline-flex items-center gap-2">
            {error.startsWith('🤖') && <Emoji name="robot" size={18} />}
            <span>{error.replace(/^🤖\s*/, '')}</span>
          </span>
          {hasSourceData && (
            <button
              type="button"
              disabled={generating}
              onClick={() => void onReplan()}
              className="neo-pill bg-[#670626] text-[#FFFDD0] px-3.5 py-1 cursor-pointer disabled:opacity-50"
            >
              retry
            </button>
          )}
        </div>
      )}

      {loading || (generating && blocks.length === 0) ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} heightClass="h-14" className="bg-[#FEFFAF]/60" />
          ))}
        </div>
      ) : !hasSourceData || blocks.length === 0 ? (
        <EmptyState
          emoji="spiral-calendar"
          emojiSize={56}
          title="no daily plan yet"
          description="every morning, sidekick turns your real open tasks, habits, and class free hours into a realistic plan."
          ctaLabel="+ add your first task"
          onCta={onAddFirstTask}
        />
      ) : (
        <div className="space-y-3">
          {plan?.summary && (
            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75 px-1">
              {plan.summary}
            </p>
          )}
          <ul className="space-y-2.5">
            {blocks.map((block, idx) => {
              const badge = CATEGORY_BADGE[block.category] ?? CATEGORY_BADGE.important;
              return (
                <li
                  key={`${block.time}-${block.title}-${idx}`}
                  className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF]/75 px-4 py-3 flex items-center justify-between gap-3 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/80 shrink-0 tabular-nums w-20 sm:w-24">
                      {block.time}
                    </span>
                    <span className="text-[1rem] font-bold text-[#3F292B] inline-flex items-center gap-2 min-w-0 truncate">
                      <Emoji emoji={block.emoji} size={20} />
                      <span className="truncate">{block.title}</span>
                    </span>
                  </div>
                  <span
                    className="rounded-full border-2 border-[#3F292B] px-3 py-0.5 font-mono-label text-[0.8125rem] font-medium shrink-0 tabular-nums"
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
