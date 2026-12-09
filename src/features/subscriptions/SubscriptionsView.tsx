import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, List, Pause, Play, Plus, Sparkles, XCircle } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { SkeletonCard } from '../../components/Skeleton';
import type {
  SubscriptionCategory,
  SubscriptionCurrency,
  SubscriptionInput,
  SubscriptionItem,
  SubscriptionStatus,
} from '../../types';
import { SubscriptionModal } from './SubscriptionModal';
import {
  billingCycleLabel,
  daysUntilDate,
  formatMoney,
  formatRelativeDays,
  getUpcomingSubscriptions,
  monthlyEquivalent,
  projectChargesInMonth,
  SUBSCRIPTION_CATEGORIES,
  toLocalDateKey,
  yearlyEquivalent,
} from './subscriptionUtils';

interface SubscriptionsViewProps {
  subscriptions: SubscriptionItem[];
  loading: boolean;
  onAdd: (input: SubscriptionInput) => Promise<void>;
  onUpdate: (id: string, input: SubscriptionInput) => Promise<void>;
  onMarkPaid: (sub: SubscriptionItem) => Promise<void>;
  onSetStatus: (id: string, status: SubscriptionStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

type SubViewTab = 'calendar' | 'upcoming' | 'list';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  subscriptions,
  loading,
  onAdd,
  onUpdate,
  onMarkPaid,
  onSetStatus,
  onDelete,
}) => {
  const [viewTab, setViewTab] = useState<SubViewTab>('calendar');
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SubscriptionItem | null>(null);

  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toLocalDateKey(now));

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'active'),
    [subscriptions]
  );
  const cancelledSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'cancelled'),
    [subscriptions]
  );

  const upcoming30 = useMemo(
    () => getUpcomingSubscriptions(subscriptions, 30),
    [subscriptions]
  );

  const autopayIn2Days = useMemo(
    () => upcoming30.filter((u) => !u.isTrialEnd && u.sub.autopay && u.daysUntil <= 2),
    [upcoming30]
  );

  // Sum totals per currency cleanly (defaults to INR when single currency)
  const monthlyByCurrency = useMemo(() => {
    const map = new Map<SubscriptionCurrency, number>();
    for (const s of activeSubs) {
      map.set(s.currency, (map.get(s.currency) ?? 0) + monthlyEquivalent(s));
    }
    return Array.from(map.entries());
  }, [activeSubs]);

  const yearlyByCurrency = useMemo(() => {
    const map = new Map<SubscriptionCurrency, number>();
    for (const s of activeSubs) {
      map.set(s.currency, (map.get(s.currency) ?? 0) + yearlyEquivalent(s));
    }
    return Array.from(map.entries());
  }, [activeSubs]);

  const cancelledSavingsByCurrency = useMemo(() => {
    const map = new Map<SubscriptionCurrency, number>();
    for (const s of cancelledSubs) {
      map.set(s.currency, (map.get(s.currency) ?? 0) + monthlyEquivalent(s));
    }
    return Array.from(map.entries());
  }, [cancelledSubs]);

  // By category breakdown (using monthly equivalent across active subs)
  const categoryBreakdown = useMemo(() => {
    const counts = new Map<SubscriptionCategory, { total: number; currency: SubscriptionCurrency }>();
    let grandTotal = 0;
    for (const s of activeSubs) {
      const m = monthlyEquivalent(s);
      grandTotal += m;
      const cur = counts.get(s.category);
      counts.set(s.category, {
        total: (cur?.total ?? 0) + m,
        currency: cur?.currency ?? s.currency,
      });
    }
    return SUBSCRIPTION_CATEGORIES.map((c) => {
      const entry = counts.get(c.id);
      const val = entry?.total ?? 0;
      return {
        ...c,
        total: val,
        currency: entry?.currency ?? ('INR' as SubscriptionCurrency),
        pct: grandTotal > 0 ? Math.round((val / grandTotal) * 100) : 0,
      };
    }).filter((c) => c.total > 0);
  }, [activeSubs]);

  const projectedMonth = useMemo(
    () => projectChargesInMonth(subscriptions, calYear, calMonth),
    [subscriptions, calYear, calMonth]
  );

  const monthDaysGrid = useMemo(() => {
    const first = new Date(calYear, calMonth, 1);
    const startWeekday = first.getDay();
    const totalDays = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ dayNum: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ dayNum: null, dateKey: null });
    for (let d = 1; d <= totalDays; d++) {
      const dt = new Date(calYear, calMonth, d);
      cells.push({ dayNum: d, dateKey: toLocalDateKey(dt) });
    }
    return cells;
  }, [calYear, calMonth]);

  const monthTitle = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const dt = new Date(calYear, calMonth + delta, 1);
    setCalYear(dt.getFullYear());
    setCalMonth(dt.getMonth());
  };

  const selectedDayCharges = projectedMonth[selectedDayKey] ?? [];

  const filteredList = useMemo(() => {
    if (statusFilter === 'all') return subscriptions;
    return subscriptions.filter((s) => s.status === statusFilter);
  }, [subscriptions, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (sub: SubscriptionItem) => {
    setEditing(sub);
    setModalOpen(true);
  };

  const formatTotalsSummary = (pairs: Array<[SubscriptionCurrency, number]>) => {
    if (pairs.length === 0) return formatMoney(0, 'INR');
    return pairs.map(([cur, amt]) => formatMoney(amt, cur)).join(' + ');
  };

  return (
    <div className="space-y-6 pb-32 md:pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
            recurring charges &amp; free trials
          </p>
          <h1 className="font-display text-[1.75rem] md:text-[2.25rem] font-bold inline-flex items-center gap-3">
            <Emoji emoji="💳" size={34} />
            <span>Subscriptions</span>
          </h1>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>add subscription</span>
        </button>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonCard heightClass="h-32" />
          <SkeletonCard heightClass="h-32" />
        </div>
      ) : subscriptions.length === 0 ? (
        <div className="neo-card p-8 sm:p-10 text-center flex flex-col items-center gap-4">
          <Emoji emoji="💳" size={56} />
          <p className="font-display text-[1.25rem] font-bold text-[#3F292B] max-w-md">
            no subscriptions yet — add the ones that auto-renew so they never surprise you
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>add your first subscription</span>
          </button>
        </div>
      ) : (
        <>
          {/* Autopay in 2 days highlight banner */}
          {autopayIn2Days.length > 0 && (
            <div className="rounded-[24px] border-2 border-[#3F292B] bg-[#FEFFAF] shadow-[4px_4px_0_#3F292B] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Emoji emoji="⚡" size={22} />
                <div>
                  <p className="font-bold text-[1rem] text-[#3F292B]">
                    autopay in 2 days ({autopayIn2Days.length})
                  </p>
                  <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                    {autopayIn2Days
                      .map(
                        (u) =>
                          `${u.sub.name} ${formatMoney(u.sub.amount, u.sub.currency)} (${formatRelativeDays(
                            u.daysUntil
                          )})`
                      )
                      .join(' · ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onMarkPaid(autopayIn2Days[0].sub)}
                className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3.5 py-1.5 cursor-pointer"
              >
                mark {autopayIn2Days[0].sub.name} paid
              </button>
            </div>
          )}

          {/* Summary totals + category bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="neo-card p-5 bg-[#CDBDFF]">
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">this month (est.)</p>
              <p className="font-display text-[1.75rem] font-bold text-[#3F292B] mt-1 tabular-nums">
                {formatTotalsSummary(monthlyByCurrency)}
              </p>
              <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75 mt-1">
                across {activeSubs.length} active subscription{activeSubs.length === 1 ? '' : 's'}
              </p>
            </div>

            <div className="neo-card p-5 bg-[#9ABCD7]">
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">yearly estimate</p>
              <p className="font-display text-[1.75rem] font-bold text-[#3F292B] mt-1 tabular-nums">
                {formatTotalsSummary(yearlyByCurrency)}
              </p>
              {cancelledSavingsByCurrency.length > 0 && (
                <p className="font-mono-label text-[0.75rem] text-[#004F49] font-bold mt-1">
                  saving {formatTotalsSummary(cancelledSavingsByCurrency)}/month from cancelled
                </p>
              )}
            </div>

            <div className="neo-card p-5 bg-white space-y-2.5">
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">by category</p>
              {categoryBreakdown.length === 0 ? (
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/65">no active charges</p>
              ) : (
                <div className="space-y-2">
                  {categoryBreakdown.slice(0, 4).map((cat) => (
                    <div key={cat.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[0.75rem] font-bold">
                        <span>
                          {cat.emoji} {cat.label}
                        </span>
                        <span className="font-mono-label tabular-nums">{cat.pct}%</span>
                      </div>
                      <div className="h-2.5 rounded-full border border-[#3F292B] bg-[#FFFDD0] overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${cat.pct}%`, backgroundColor: cat.defaultColor }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="subscription views">
              {(
                [
                  { id: 'calendar', label: 'month calendar', icon: <CalendarDays className="w-4 h-4" /> },
                  { id: 'upcoming', label: `upcoming 30 days (${upcoming30.length})`, icon: <Sparkles className="w-4 h-4" /> },
                  { id: 'list', label: `all list (${subscriptions.length})`, icon: <List className="w-4 h-4" /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={viewTab === t.id}
                  onClick={() => setViewTab(t.id)}
                  className={`neo-pill px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer ${
                    viewTab === t.id ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* VIEW 1: MONTH CALENDAR */}
          {viewTab === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 neo-card p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    aria-label="previous month"
                    className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h2 className="font-display text-[1.125rem] font-bold">{monthTitle}</h2>
                  <button
                    type="button"
                    onClick={() => shiftMonth(1)}
                    aria-label="next month"
                    className="w-10 h-10 rounded-[12px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1.5 text-center font-mono-label text-[0.75rem] text-[#3F292B]/75">
                  {WEEKDAYS.map((w) => (
                    <div key={w}>{w}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {monthDaysGrid.map((cell, idx) => {
                    if (!cell.dayNum || !cell.dateKey) {
                      return <div key={`empty-${idx}`} className="min-h-[68px] rounded-[12px]" />;
                    }
                    const charges = projectedMonth[cell.dateKey] ?? [];
                    const isSelected = selectedDayKey === cell.dateKey;
                    const isToday = toLocalDateKey(now) === cell.dateKey;
                    return (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onClick={() => setSelectedDayKey(cell.dateKey!)}
                        className={`min-h-[72px] p-1.5 rounded-[14px] border-2 text-left flex flex-col gap-1 cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-[#670626] bg-[#FEFFAF]'
                            : isToday
                            ? 'border-[#3F292B] bg-[#FFFDD0]'
                            : 'border-[#3F292B]/30 bg-white hover:border-[#3F292B]'
                        }`}
                      >
                        <span className="font-mono-label text-[0.75rem] font-bold leading-none">
                          {cell.dayNum}
                        </span>
                        <div className="space-y-0.5 overflow-hidden">
                          {charges.slice(0, 2).map((ch, i) => (
                            <span
                              key={`${ch.sub.id}-${i}`}
                              className="block truncate rounded-[6px] border border-[#3F292B] px-1 py-0.5 text-[0.65rem] font-bold leading-tight text-[#3F292B]"
                              style={{ backgroundColor: ch.sub.color || '#FFBDC5' }}
                            >
                              {ch.sub.emoji} {ch.isTrialEnd ? 'trial' : ch.sub.name}
                            </span>
                          ))}
                          {charges.length > 2 && (
                            <span className="block font-mono-label text-[0.65rem] text-[#670626]">
                              +{charges.length - 2} more
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 neo-card p-5 space-y-3">
                <h3 className="font-display text-[1rem] font-bold">
                  charges on {selectedDayKey}
                </h3>
                {selectedDayCharges.length === 0 ? (
                  <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/70">
                    no charges scheduled on this date. tap any day with coloured chips to inspect.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {selectedDayCharges.map((ch, i) => (
                      <li
                        key={`${ch.sub.id}-${i}`}
                        className="rounded-[16px] border-2 border-[#3F292B] p-3 space-y-2"
                        style={{ backgroundColor: ch.sub.color || '#FFFDD0' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[0.9375rem] inline-flex items-center gap-1.5">
                            <Emoji emoji={ch.sub.emoji} size={18} />
                            <span>{ch.sub.name}</span>
                          </span>
                          <span className="font-mono-label font-bold text-[0.875rem]">
                            {ch.isTrialEnd ? 'trial ends' : formatMoney(ch.sub.amount, ch.sub.currency)}
                          </span>
                        </div>
                        <p className="font-mono-label text-[0.75rem] text-[#3F292B]/80">
                          {ch.sub.autopay ? 'autopay on' : 'manual pay'}
                          {ch.sub.paymentLabel ? ` · ${ch.sub.paymentLabel}` : ''}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {!ch.isTrialEnd && (
                            <button
                              type="button"
                              onClick={() => void onMarkPaid(ch.sub)}
                              className="neo-pill bg-[#004F49] text-[#FFFDD0] px-2.5 py-1 text-[0.75rem] cursor-pointer"
                            >
                              mark paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(ch.sub)}
                            className="neo-pill bg-white text-[#3F292B] px-2.5 py-1 text-[0.75rem] cursor-pointer"
                          >
                            edit
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* VIEW 2: UPCOMING 30 DAYS */}
          {viewTab === 'upcoming' && (
            <div className="neo-card p-5 space-y-3">
              <h2 className="font-display text-[1.125rem] font-bold">upcoming 30 days</h2>
              {upcoming30.length === 0 ? (
                <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75">
                  nothing charging in the next 30 days.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {upcoming30.map(({ sub, date, daysUntil, isTrialEnd }) => {
                    const highlightTwoDays = sub.autopay && daysUntil <= 2 && !isTrialEnd;
                    return (
                      <li
                        key={`${sub.id}-${isTrialEnd ? 'trial' : 'charge'}`}
                        className={`rounded-[18px] border-2 border-[#3F292B] p-4 flex flex-wrap items-center justify-between gap-3 ${
                          highlightTwoDays ? 'bg-[#FEFFAF]' : 'bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] flex items-center justify-center shrink-0"
                            style={{ backgroundColor: sub.color || '#FFBDC5' }}
                          >
                            <Emoji emoji={sub.emoji || '💳'} size={22} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-bold text-[1rem] text-[#3F292B] truncate">
                                {sub.name}
                              </p>
                              {highlightTwoDays && (
                                <span className="neo-pill bg-[#670626] text-[#FFFDD0] px-2 py-0.5 text-[0.7rem]">
                                  autopay in 2 days
                                </span>
                              )}
                              {isTrialEnd && (
                                <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-2 py-0.5 text-[0.7rem]">
                                  free trial ends
                                </span>
                              )}
                            </div>
                            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                              {date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} ({formatRelativeDays(daysUntil)}) ·{' '}
                              {billingCycleLabel(sub)}
                              {sub.paymentLabel ? ` · ${sub.paymentLabel}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-display text-[1.125rem] font-bold tabular-nums">
                            {formatMoney(sub.amount, sub.currency)}
                          </span>
                          {!isTrialEnd && (
                            <button
                              type="button"
                              onClick={() => void onMarkPaid(sub)}
                              className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 text-[0.75rem] cursor-pointer"
                            >
                              mark paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEdit(sub)}
                            className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1.5 text-[0.75rem] cursor-pointer"
                          >
                            edit
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {/* VIEW 3: ALL LIST WITH ACTIONS */}
          {viewTab === 'list' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(['all', 'active', 'paused', 'cancelled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`neo-pill px-3.5 py-1.5 text-[0.8125rem] cursor-pointer ${
                      statusFilter === st ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white text-[#3F292B]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredList.map((sub) => {
                  const days = daysUntilDate(sub.nextChargeAt.toDate());
                  const isTwoDayAutopay = sub.status === 'active' && sub.autopay && days >= 0 && days <= 2;
                  const savedMonthly = monthlyEquivalent(sub);
                  return (
                    <article
                      key={sub.id}
                      className={`neo-card p-5 flex flex-col justify-between gap-4 ${
                        sub.status === 'cancelled' ? 'opacity-85 bg-white/80' : 'bg-white'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-12 h-12 rounded-[16px] border-2 border-[#3F292B] flex items-center justify-center shrink-0"
                              style={{ backgroundColor: sub.color || '#FFBDC5' }}
                            >
                              <Emoji emoji={sub.emoji || '💳'} size={24} />
                            </span>
                            <div className="min-w-0">
                              <h3 className="font-display text-[1.0625rem] font-bold text-[#3F292B] truncate">
                                {sub.name}
                              </h3>
                              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">
                                {billingCycleLabel(sub)}
                                {sub.paymentLabel ? ` · ${sub.paymentLabel}` : ''}
                                {sub.autopay ? ' · autopay' : ' · manual'}
                              </p>
                            </div>
                          </div>
                          <span className="font-display text-[1.25rem] font-bold text-[#3F292B] tabular-nums shrink-0">
                            {formatMoney(sub.amount, sub.currency)}
                          </span>
                        </div>

                        {sub.status === 'cancelled' ? (
                          <p className="rounded-[12px] border-2 border-[#004F49] bg-[#E7F6E7] px-3 py-2 font-bold text-[0.875rem] text-[#004F49]">
                            cancelled — you&apos;re saving {formatMoney(savedMonthly, sub.currency)}/month
                          </p>
                        ) : sub.status === 'paused' ? (
                          <p className="rounded-[12px] border-2 border-[#3F292B] bg-[#FEFFAF] px-3 py-1.5 font-mono-label text-[0.8125rem]">
                            paused · resume anytime
                          </p>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`neo-pill px-2.5 py-0.5 text-[0.75rem] ${
                                isTwoDayAutopay ? 'bg-[#FEFFAF]' : 'bg-[#FFFDD0]'
                              }`}
                            >
                              next: {sub.nextChargeAt.toDate().toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} ({formatRelativeDays(days)})
                            </span>
                            {isTwoDayAutopay && (
                              <span className="neo-pill bg-[#670626] text-[#FFFDD0] px-2.5 py-0.5 text-[0.75rem]">
                                autopay in 2 days
                              </span>
                            )}
                            {sub.freeTrialEndsAt && (
                              <span className="neo-pill bg-[#CDBDFF] px-2.5 py-0.5 text-[0.75rem]">
                                trial ends {sub.freeTrialEndsAt.toDate().toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}
                              </span>
                            )}
                          </div>
                        )}

                        {sub.notes && (
                          <p className="text-[0.875rem] text-[#3F292B]/80">{sub.notes}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t-2 border-dashed border-[#3F292B]/20">
                        {sub.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => void onMarkPaid(sub)}
                            className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 text-[0.75rem] cursor-pointer"
                          >
                            mark paid
                          </button>
                        )}
                        {sub.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => void onSetStatus(sub.id, 'paused')}
                            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pause className="w-3.5 h-3.5" /> pause
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void onSetStatus(sub.id, 'active')}
                            className="neo-pill bg-[#CAD183] text-[#3F292B] px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" /> resume
                          </button>
                        )}
                        {sub.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => void onSetStatus(sub.id, 'cancelled')}
                            className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3 py-1.5 text-[0.75rem] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(sub)}
                          className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.75rem] cursor-pointer"
                        >
                          edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDelete(sub.id)}
                          className="neo-pill bg-white text-[#670626] px-3 py-1.5 text-[0.75rem] cursor-pointer ml-auto"
                        >
                          delete
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      <SubscriptionModal
        isOpen={modalOpen}
        initialItem={editing}
        onClose={() => setModalOpen(false)}
        onSave={async (input) => {
          if (editing) await onUpdate(editing.id, input);
          else await onAdd(input);
        }}
        onDelete={onDelete}
      />
    </div>
  );
};
