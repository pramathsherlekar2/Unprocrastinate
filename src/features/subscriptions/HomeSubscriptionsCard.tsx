import React, { useMemo } from 'react';
import { Emoji } from '../../components/Emoji';
import type { SubscriptionItem } from '../../types';
import { formatMoney, formatRelativeDays, getUpcomingSubscriptions } from './subscriptionUtils';

interface HomeSubscriptionsCardProps {
  subscriptions: SubscriptionItem[];
  onOpenSubscriptions: () => void;
  onMarkPaid: (sub: SubscriptionItem) => Promise<void>;
}

export const HomeSubscriptionsCard: React.FC<HomeSubscriptionsCardProps> = ({
  subscriptions,
  onOpenSubscriptions,
  onMarkPaid,
}) => {
  const upcoming = useMemo(() => getUpcomingSubscriptions(subscriptions, 3), [subscriptions]);

  if (upcoming.length === 0) return null;

  return (
    <section
      aria-label="upcoming subscription charges"
      className="neo-card p-5 space-y-3 bg-[#FFFDD0]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
          <Emoji emoji="💳" size={20} />
          <span>charging soon</span>
        </h2>
        <button
          type="button"
          onClick={onOpenSubscriptions}
          className="font-mono-label text-[0.8125rem] font-medium text-[#670626] underline cursor-pointer"
        >
          all subs →
        </button>
      </div>

      <ul className="space-y-2">
        {upcoming.slice(0, 4).map(({ sub, daysUntil, isTrialEnd }) => {
          const highlightTwoDays = sub.autopay && daysUntil <= 2 && !isTrialEnd;
          return (
            <li
              key={`${sub.id}-${isTrialEnd ? 'trial' : 'charge'}`}
              className={`rounded-[16px] border-2 border-[#3F292B] px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                highlightTwoDays ? 'bg-[#FEFFAF]' : 'bg-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Emoji emoji={sub.emoji || '💳'} size={22} />
                <div className="min-w-0">
                  <p className="font-bold text-[0.9375rem] text-[#3F292B] truncate">
                    {sub.name}{' '}
                    {!isTrialEnd && (
                      <span className="font-mono-label text-[0.875rem]">
                        {formatMoney(sub.amount, sub.currency)}
                      </span>
                    )}
                  </p>
                  <p className="font-mono-label text-[0.75rem] text-[#3F292B]/80">
                    {isTrialEnd
                      ? `free trial ends ${formatRelativeDays(daysUntil)}`
                      : `${sub.autopay ? 'autopay ' : 'due '}${formatRelativeDays(daysUntil)}`}
                    {sub.paymentLabel ? ` · ${sub.paymentLabel}` : ''}
                  </p>
                </div>
              </div>
              {!isTrialEnd && (
                <button
                  type="button"
                  onClick={() => void onMarkPaid(sub)}
                  className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1 text-[0.75rem] cursor-pointer shrink-0"
                >
                  mark paid
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
