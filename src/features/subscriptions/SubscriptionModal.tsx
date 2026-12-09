import React, { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type {
  SubscriptionBillingCycle,
  SubscriptionCategory,
  SubscriptionCurrency,
  SubscriptionInput,
  SubscriptionItem,
  SubscriptionReminderDays,
  SubscriptionStatus,
} from '../../types';
import {
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_COLORS,
  SUBSCRIPTION_CURRENCIES,
  SUBSCRIPTION_CYCLES,
  SUBSCRIPTION_EMOJIS,
  SUBSCRIPTION_REMINDERS,
  timestampToDateInput,
  toLocalDateKey,
  validatePaymentLabel,
} from './subscriptionUtils';

interface SubscriptionModalProps {
  isOpen: boolean;
  initialItem: SubscriptionItem | null;
  onClose: () => void;
  onSave: (input: SubscriptionInput) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  initialItem,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('💳');
  const [amountStr, setAmountStr] = useState('');
  const [currency, setCurrency] = useState<SubscriptionCurrency>('INR');
  const [billingCycle, setBillingCycle] = useState<SubscriptionBillingCycle>('monthly');
  const [customDaysStr, setCustomDaysStr] = useState('30');
  const [nextChargeDate, setNextChargeDate] = useState(() => toLocalDateKey(new Date()));
  const [autopay, setAutopay] = useState(true);
  const [paymentLabel, setPaymentLabel] = useState('');
  const [reminderDays, setReminderDays] = useState<SubscriptionReminderDays>(1);
  const [category, setCategory] = useState<SubscriptionCategory>('entertainment');
  const [color, setColor] = useState('#FFBDC5');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [hasFreeTrial, setHasFreeTrial] = useState(false);
  const [freeTrialDate, setFreeTrialDate] = useState(() => toLocalDateKey(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (initialItem) {
      setName(initialItem.name);
      setEmoji(initialItem.emoji || '💳');
      setAmountStr(String(initialItem.amount));
      setCurrency(initialItem.currency);
      setBillingCycle(initialItem.billingCycle);
      setCustomDaysStr(String(initialItem.customIntervalDays || 30));
      setNextChargeDate(timestampToDateInput(initialItem.nextChargeAt));
      setAutopay(initialItem.autopay);
      setPaymentLabel(initialItem.paymentLabel || '');
      setReminderDays(initialItem.reminderDays);
      setCategory(initialItem.category);
      setColor(initialItem.color || '#FFBDC5');
      setNotes(initialItem.notes || '');
      setStatus(initialItem.status);
      setHasFreeTrial(Boolean(initialItem.freeTrialEndsAt));
      setFreeTrialDate(
        initialItem.freeTrialEndsAt
          ? timestampToDateInput(initialItem.freeTrialEndsAt)
          : toLocalDateKey(new Date())
      );
    } else {
      setName('');
      setEmoji('🎬');
      setAmountStr('');
      setCurrency('INR');
      setBillingCycle('monthly');
      setCustomDaysStr('30');
      setNextChargeDate(toLocalDateKey(new Date()));
      setAutopay(true);
      setPaymentLabel('');
      setReminderDays(1);
      setCategory('entertainment');
      setColor('#FFBDC5');
      setNotes('');
      setStatus('active');
      setHasFreeTrial(false);
      setFreeTrialDate(toLocalDateKey(new Date()));
    }
    setError(null);
  }, [isOpen, initialItem]);

  if (!isOpen) return null;

  const paymentLabelError = validatePaymentLabel(paymentLabel);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('give this subscription a name.');
      return;
    }
    const amt = Number(amountStr);
    if (!Number.isFinite(amt) || amt < 0 || amt > 10_000_000) {
      setError('amount must be between 0 and 10,000,000.');
      return;
    }
    if (paymentLabelError) {
      setError(paymentLabelError);
      return;
    }
    if (!nextChargeDate) {
      setError('pick the next charge date.');
      return;
    }
    const customIntervalDays =
      billingCycle === 'custom'
        ? Math.max(1, Math.min(365, Math.round(Number(customDaysStr) || 30)))
        : null;

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        emoji,
        amount: amt,
        currency,
        billingCycle,
        customIntervalDays,
        nextChargeDateKey: nextChargeDate,
        autopay,
        paymentLabel: paymentLabel.trim() || null,
        reminderDays,
        category,
        color,
        notes: notes.trim() || null,
        status,
        freeTrialEndsDateKey: hasFreeTrial && freeTrialDate ? freeTrialDate : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'could not save subscription.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'neo-input w-full bg-white px-3.5 min-h-[44px] text-[0.9375rem] text-[#3F292B] placeholder:text-[#3F292B]/60';
  const labelCls = 'block text-[0.875rem] font-bold text-[#3F292B] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={initialItem ? 'edit subscription' : 'add subscription'}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[6px_6px_0_#3F292B] p-5 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji emoji={emoji} size={24} />
            <span>{initialItem ? 'edit subscription' : 'new subscription'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close modal"
            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Emoji */}
          <div>
            <span className={labelCls}>icon</span>
            <div className="flex flex-wrap gap-1.5">
              {SUBSCRIPTION_EMOJIS.map((eChar) => (
                <button
                  key={eChar}
                  type="button"
                  onClick={() => setEmoji(eChar)}
                  className={`w-10 h-10 rounded-[12px] border-2 border-[#3F292B] flex items-center justify-center cursor-pointer ${
                    emoji === eChar ? 'bg-[#FEFFAF] shadow-[2px_2px_0_#3F292B]' : 'bg-white'
                  }`}
                >
                  <Emoji emoji={eChar} size={20} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sub-name" className={labelCls}>name</label>
              <input
                id="sub-name"
                type="text"
                maxLength={100}
                placeholder="e.g. Netflix, Spotify, ChatGPT"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputCls}
                required
              />
            </div>

            <div>
              <label htmlFor="sub-cat" className={labelCls}>category</label>
              <select
                id="sub-cat"
                value={category}
                onChange={(e) => {
                  const val = e.target.value as SubscriptionCategory;
                  setCategory(val);
                  const found = SUBSCRIPTION_CATEGORIES.find((c) => c.id === val);
                  if (found && !initialItem) setColor(found.defaultColor);
                }}
                className={inputCls}
              >
                {SUBSCRIPTION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label htmlFor="sub-amount" className={labelCls}>amount</label>
              <input
                id="sub-amount"
                type="number"
                min={0}
                max={10000000}
                step="0.01"
                placeholder="199"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className={inputCls}
                required
              />
            </div>
            <div>
              <label htmlFor="sub-currency" className={labelCls}>currency</label>
              <select
                id="sub-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as SubscriptionCurrency)}
                className={inputCls}
              >
                {SUBSCRIPTION_CURRENCIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sub-cycle" className={labelCls}>billing cycle</label>
              <select
                id="sub-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as SubscriptionBillingCycle)}
                className={inputCls}
              >
                {SUBSCRIPTION_CYCLES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
            {billingCycle === 'custom' ? (
              <div>
                <label htmlFor="sub-custom-days" className={labelCls}>every N days</label>
                <input
                  id="sub-custom-days"
                  type="number"
                  min={1}
                  max={365}
                  value={customDaysStr}
                  onChange={(e) => setCustomDaysStr(e.target.value)}
                  className={inputCls}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="sub-next-date" className={labelCls}>next charge date</label>
                <input
                  id="sub-next-date"
                  type="date"
                  value={nextChargeDate}
                  onChange={(e) => setNextChargeDate(e.target.value)}
                  className={inputCls}
                  required
                />
              </div>
            )}
          </div>

          {billingCycle === 'custom' && (
            <div>
              <label htmlFor="sub-next-date-c" className={labelCls}>next charge date</label>
              <input
                id="sub-next-date-c"
                type="date"
                value={nextChargeDate}
                onChange={(e) => setNextChargeDate(e.target.value)}
                className={inputCls}
                required
              />
            </div>
          )}

          {/* Autopay + Payment label */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label htmlFor="sub-method" className={labelCls}>payment method label</label>
              <input
                id="sub-method"
                type="text"
                maxLength={30}
                placeholder='e.g. "UPI" or "HDFC card"'
                value={paymentLabel}
                onChange={(e) => setPaymentLabel(e.target.value)}
                className={inputCls}
              />
              <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75 mt-1 inline-flex items-start gap-1">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#670626]" />
                <span>label only — never enter card numbers, UPI IDs, or bank details.</span>
              </p>
              {paymentLabelError && (
                <p role="alert" className="text-[0.8125rem] font-bold text-[#670626] mt-1">
                  {paymentLabelError}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <label htmlFor="sub-reminder" className={labelCls}>reminder</label>
              <select
                id="sub-reminder"
                value={reminderDays}
                onChange={(e) => setReminderDays(Number(e.target.value) as SubscriptionReminderDays)}
                className={inputCls}
              >
                {SUBSCRIPTION_REMINDERS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <label className="flex items-center gap-2.5 min-h-[40px] cursor-pointer font-bold text-[0.875rem]">
                <input
                  type="checkbox"
                  checked={autopay}
                  onChange={(e) => setAutopay(e.target.checked)}
                  className="w-5 h-5 accent-[#670626]"
                />
                <span>autopay enabled (auto-renews)</span>
              </label>
            </div>
          </div>

          {/* Free trial flag */}
          <div className="rounded-[16px] border-2 border-[#3F292B] bg-white p-3.5 space-y-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer font-bold text-[0.875rem] text-[#3F292B]">
              <input
                type="checkbox"
                checked={hasFreeTrial}
                onChange={(e) => setHasFreeTrial(e.target.checked)}
                className="w-5 h-5 accent-[#670626]"
              />
              <span>currently on a free trial (reminds 2 days before it ends)</span>
            </label>
            {hasFreeTrial && (
              <div>
                <label htmlFor="sub-trial-end" className={labelCls}>free trial ends on</label>
                <input
                  id="sub-trial-end"
                  type="date"
                  value={freeTrialDate}
                  onChange={(e) => setFreeTrialDate(e.target.value)}
                  className={inputCls}
                />
              </div>
            )}
          </div>

          {/* Colour swatches */}
          <div>
            <span className={labelCls}>sticker colour</span>
            <div className="flex flex-wrap gap-2">
              {SUBSCRIPTION_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  aria-label={c.name}
                  title={c.name}
                  onClick={() => setColor(c.hex)}
                  className={`w-9 h-9 rounded-full border-2 border-[#3F292B] cursor-pointer transition-transform ${
                    color === c.hex ? 'scale-110 ring-2 ring-[#670626]' : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="sub-status" className={labelCls}>status</label>
              <select
                id="sub-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                className={inputCls}
              >
                <option value="active">active</option>
                <option value="paused">paused</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>
            <div>
              <label htmlFor="sub-notes" className={labelCls}>notes (optional)</label>
              <input
                id="sub-notes"
                type="text"
                maxLength={400}
                placeholder="student discount, shared plan..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-[0.875rem] font-bold text-[#670626]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {initialItem && onDelete && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setSaving(true);
                  void onDelete(initialItem.id)
                    .then(() => onClose())
                    .finally(() => setSaving(false));
                }}
                className="neo-btn bg-white text-[#670626] px-4 font-bold cursor-pointer disabled:opacity-50"
              >
                delete
              </button>
            )}
            <div className="flex gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="neo-btn bg-white text-[#3F292B] px-4 font-bold cursor-pointer"
              >
                cancel
              </button>
              <button
                type="submit"
                disabled={saving || Boolean(paymentLabelError)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'saving…' : initialItem ? 'save changes' : 'add subscription'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
