import React, { useState } from 'react';
import { CalendarPlus, CheckSquare, ExternalLink, RefreshCw, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { EmptyState } from '../../components/EmptyState';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { SimplifyButtonPanel } from '../../components/SimplifyDrawer';
import { SkeletonCard } from '../../components/Skeleton';
import type { GmailInboxItem, GmailItemType } from '../../types';

interface GmailReviewPanelProps {
  items: GmailInboxItem[];
  loading: boolean;
  connected: boolean;
  needsReconnect: boolean;
  syncing: boolean;
  ttsRate?: number;
  onAcceptAsTask: (item: GmailInboxItem) => Promise<void>;
  onAcceptAsEvent: (item: GmailInboxItem) => Promise<void>;
  onDismiss: (item: GmailInboxItem) => Promise<void>;
  onSyncNow: () => Promise<string | null>;
  onOpenSettings: () => void;
  hasMoreInbox?: boolean;
  onLoadMoreInbox?: () => void;
}

const ITEM_TYPE_STYLES: Record<
  GmailItemType,
  { emoji: string; label: string; bgHex: string; textHex: string }
> = {
  assignment: { emoji: '📚', label: 'assignment', bgHex: '#670626', textHex: '#FFFDD0' },
  deadline: { emoji: '⏰', label: 'deadline', bgHex: '#670626', textHex: '#FFFDD0' },
  exam: { emoji: '📝', label: 'exam notice', bgHex: '#670626', textHex: '#FFFDD0' },
  hackathon: { emoji: '💻', label: 'hackathon', bgHex: '#66023C', textHex: '#FFFDD0' },
  competition: { emoji: '🏆', label: 'competition', bgHex: '#66023C', textHex: '#FFFDD0' },
  quiz: { emoji: '🧠', label: 'quiz', bgHex: '#78A2D2', textHex: '#3F292B' },
  event: { emoji: '🎤', label: 'event invite', bgHex: '#004F49', textHex: '#FFFDD0' },
};

function isSafeHttpUrl(val: string | null): boolean {
  if (!val) return false;
  return val.startsWith('https://') || val.startsWith('http://');
}

function formatShortTimestamp(d: Date): string {
  return d
    .toLocaleString('en-US', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    })
    .toLowerCase();
}

export const GmailReviewPanel: React.FC<GmailReviewPanelProps> = ({
  items,
  loading,
  connected,
  needsReconnect,
  syncing,
  ttsRate = 1,
  onAcceptAsTask,
  onAcceptAsEvent,
  onDismiss,
  onSyncNow,
  onOpenSettings,
  hasMoreInbox,
  onLoadMoreInbox,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-label="new from gmail review list" className="neo-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="inbox" size={24} />
            <span>new from gmail</span>
          </h2>
          {items.length > 0 && (
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-2.5 py-0.5 tabular-nums">
              {items.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {connected && !needsReconnect ? (
            <button
              type="button"
              disabled={syncing}
              onClick={() => void onSyncNow()}
              className="neo-pill bg-white text-[#3F292B] px-3.5 py-1.5 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEFFAF] disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'syncing...' : 'sync now'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer hover:bg-[#F4A2D0]"
            >
              {needsReconnect ? 'reconnect' : 'connect'}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonCard heightClass="h-24" className="bg-[#FFFDD0]/60" />
      ) : !connected && items.length === 0 ? (
        <EmptyState
          emoji="mailbox"
          emojiSize={56}
          title="gmail & classroom not connected yet"
          description="connect read-only access in Settings to pull Classroom assignments and spot Unstop quizzes, deadlines, and exam notices from Gmail."
          ctaLabel="connect in settings →"
          onCta={onOpenSettings}
        />
      ) : items.length === 0 ? (
        <EmptyState
          compact
          emoji="sparkles"
          emojiSize={48}
          title="inbox zero. nothing waiting for review"
          description="new deadlines, Unstop quizzes & invites appear here when detected."
        />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const meta = ITEM_TYPE_STYLES[item.itemType] ?? ITEM_TYPE_STYLES.deadline;
            const isBusy = busyId === item.id;

            return (
              <li
                key={item.id}
                className="rounded-[20px] border-2 border-[#3F292B] bg-white p-4 space-y-2.5 shadow-[4px_4px_0_#3F292B]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 font-mono-label text-[0.8125rem] font-medium border border-[#3F292B]"
                    style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                  >
                    <Emoji emoji={meta.emoji} size={15} />
                    <span>{meta.label}</span>
                  </span>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onDismiss(item))}
                    aria-label={`dismiss "${item.title}"`}
                    title="dismiss"
                    className="w-8 h-8 rounded-lg border border-[#3F292B]/40 bg-[#FFFDD0] hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <p className="text-[1rem] font-bold text-[#3F292B] leading-snug break-words">
                    {item.title}
                  </p>
                  {item.subject && (
                    <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 truncate mt-1 inline-flex items-center gap-1.5 max-w-full">
                      <Emoji name="email" size={14} />
                      <span className="truncate">{item.subject}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono-label text-[0.8125rem] font-medium">
                  {item.regDeadline && (
                    <span className="text-[#670626] inline-flex items-center gap-1">
                      <Emoji name="hourglass" size={14} />
                      <span>reg closes: {formatShortTimestamp(item.regDeadline.toDate())}</span>
                    </span>
                  )}
                  {item.eventDate && (
                    <span className="text-[#004F49] inline-flex items-center gap-1">
                      <Emoji name="calendar" size={14} />
                      <span>date: {formatShortTimestamp(item.eventDate.toDate())}</span>
                    </span>
                  )}
                </div>

                {item.notes && (
                  <p className="text-[0.875rem] font-medium text-[#3F292B]/80 leading-snug">
                    {item.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <ReadAloudButton
                    compact
                    defaultRate={ttsRate}
                    id={`gmail-${item.id}`}
                    text={item.notes ? `${item.title}. ${item.notes}` : item.title}
                  />
                  <SimplifyButtonPanel
                    compact
                    defaultRate={ttsRate}
                    sourceText={
                      item.notes ? `${item.title}\n${item.notes}` : `${item.title}${item.subject ? `\nSubject: ${item.subject}` : ''}`
                    }
                    contextLabel="gmail assignment notice"
                  />
                </div>

                {isSafeHttpUrl(item.link) && (
                  <a
                    href={item.link!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono-label text-[0.8125rem] font-medium text-[#004F49] underline break-all"
                  >
                    <span>open link</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onAcceptAsTask(item))}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-[14px] border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      item.suggestedTarget === 'task'
                        ? 'bg-[#670626] text-[#FFFDD0]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <CheckSquare className="w-4 h-4" />
                    <span>+ add as task</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onAcceptAsEvent(item))}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-[14px] border-2 border-[#3F292B] font-mono-label text-[0.8125rem] font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      item.suggestedTarget === 'event'
                        ? 'bg-[#004F49] text-[#FFFDD0]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>+ add as event</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onDismiss(item))}
                    className="min-h-[40px] px-3 py-1.5 rounded-[14px] border-2 border-[#3F292B]/50 bg-[#FFFDD0] text-[#3F292B] font-mono-label text-[0.8125rem] font-medium cursor-pointer hover:bg-[#FFBDC5] disabled:opacity-50"
                  >
                    dismiss
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {hasMoreInbox && onLoadMoreInbox && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onLoadMoreInbox}
            className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-5 py-2 font-mono-label text-[0.8125rem] font-bold cursor-pointer"
          >
            load more gmail items
          </button>
        </div>
      )}
    </section>
  );
};
