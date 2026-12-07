import React, { useState } from 'react';
import { CalendarPlus, CheckSquare, ExternalLink, RefreshCw, X } from 'lucide-react';
import type { GmailInboxItem, GmailItemType } from '../../types';

interface GmailReviewPanelProps {
  items: GmailInboxItem[];
  loading: boolean;
  connected: boolean;
  needsReconnect: boolean;
  syncing: boolean;
  onAcceptAsTask: (item: GmailInboxItem) => Promise<void>;
  onAcceptAsEvent: (item: GmailInboxItem) => Promise<void>;
  onDismiss: (item: GmailInboxItem) => Promise<void>;
  onSyncNow: () => Promise<string | null>;
  onOpenSettings: () => void;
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
  onAcceptAsTask,
  onAcceptAsEvent,
  onDismiss,
  onSyncNow,
  onOpenSettings,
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
    <section aria-label="new from gmail review list" className="neo-card p-5 sm:p-6 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-extrabold text-[#3F292B]">📥 new from gmail</h2>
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
              className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#FEFFAF] disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'syncing...' : 'sync now'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenSettings}
              className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1.5 cursor-pointer hover:bg-[#F4A2D0]"
            >
              {needsReconnect ? 'reconnect' : 'connect'}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-24 rounded-2xl border-2 border-[#3F292B]/25 bg-[#FFFDD0]/60 animate-pulse" />
      ) : !connected && items.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/45 bg-[#FFFDD0] p-4 text-center space-y-2.5">
          <div className="text-2xl">📬</div>
          <p className="text-xs font-extrabold text-[#3F292B]">
            gmail &amp; classroom not connected yet ✨
          </p>
          <p className="text-[11px] text-[#3F292B]/75 leading-relaxed">
            connect read-only access in Settings to pull Classroom assignments and spot Unstop
            quizzes, deadlines, and exam notices from Gmail.
          </p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1.5 cursor-pointer hover:bg-[#CDBDFF]"
          >
            connect in settings →
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-[#3F292B]/40 bg-[#FFFDD0] p-4 text-center space-y-1.5">
          <p className="text-xs font-extrabold text-[#3F292B]">
            inbox zero ✨ nothing waiting for review
          </p>
          <p className="font-mono-label text-[10px] text-[#3F292B]/70">
            new deadlines, Unstop quizzes &amp; invites appear here when detected.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => {
            const meta = ITEM_TYPE_STYLES[item.itemType] ?? ITEM_TYPE_STYLES.deadline;
            const isBusy = busyId === item.id;

            return (
              <li
                key={item.id}
                className="rounded-2xl border-[2.5px] border-[#3F292B] bg-white p-3.5 space-y-2.5 shadow-[3px_3px_0_#3F292B]"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono-label text-[10px] font-bold border border-[#3F292B]"
                    style={{ backgroundColor: meta.bgHex, color: meta.textHex }}
                  >
                    <span>{meta.emoji}</span>
                    <span>{meta.label}</span>
                  </span>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onDismiss(item))}
                    aria-label={`dismiss "${item.title}"`}
                    title="dismiss"
                    className="w-7 h-7 rounded-lg border border-[#3F292B]/40 bg-[#FFFDD0] hover:bg-[#FFBDC5] flex items-center justify-center cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <p className="text-sm font-extrabold text-[#3F292B] leading-snug break-words">
                    {item.title}
                  </p>
                  {item.subject && (
                    <p className="font-mono-label text-[10px] text-[#3F292B]/65 truncate mt-0.5">
                      📧 {item.subject}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-label text-[10px] font-bold">
                  {item.regDeadline && (
                    <span className="text-[#670626]">
                      ⏳ reg closes: {formatShortTimestamp(item.regDeadline.toDate())}
                    </span>
                  )}
                  {item.eventDate && (
                    <span className="text-[#004F49]">
                      📅 date: {formatShortTimestamp(item.eventDate.toDate())}
                    </span>
                  )}
                </div>

                {item.notes && (
                  <p className="text-xs font-semibold text-[#3F292B]/80 leading-snug">
                    {item.notes}
                  </p>
                )}

                {isSafeHttpUrl(item.link) && (
                  <a
                    href={item.link!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono-label text-[10px] font-bold text-[#004F49] underline break-all"
                  >
                    <span>open link</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onAcceptAsTask(item))}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border-2 border-[#3F292B] font-mono-label text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      item.suggestedTarget === 'task'
                        ? 'bg-[#670626] text-[#FFFDD0]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>+ add as task</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onAcceptAsEvent(item))}
                    className={`min-h-[38px] px-3 py-1.5 rounded-xl border-2 border-[#3F292B] font-mono-label text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                      item.suggestedTarget === 'event'
                        ? 'bg-[#004F49] text-[#FFFDD0]'
                        : 'bg-white text-[#3F292B] hover:bg-[#FEFFAF]'
                    }`}
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    <span>+ add as event</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(item.id, () => onDismiss(item))}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-xl border-2 border-[#3F292B]/50 bg-[#FFFDD0] text-[#3F292B] font-mono-label text-[11px] font-bold cursor-pointer hover:bg-[#FFBDC5] disabled:opacity-50"
                  >
                    dismiss
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
