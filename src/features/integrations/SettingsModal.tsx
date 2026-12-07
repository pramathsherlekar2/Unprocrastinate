import React from 'react';
import { RefreshCw, Unplug, X } from 'lucide-react';
import type { GmailInboxItem, GoogleIntegrationState } from '../../types';
import { GmailReviewPanel } from './GmailReviewPanel';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string;
  timezone: string;
  integration: GoogleIntegrationState | null;
  needsReconnect: boolean;
  connecting: boolean;
  syncing: boolean;
  disconnecting: boolean;
  syncError: string | null;
  pendingGmailItems: GmailInboxItem[];
  inboxLoading: boolean;
  onConnect: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  onSyncNow: () => Promise<string | null>;
  onAcceptAsTask: (item: GmailInboxItem) => Promise<void>;
  onAcceptAsEvent: (item: GmailInboxItem) => Promise<void>;
  onDismissGmail: (item: GmailInboxItem) => Promise<void>;
}

function formatLastSynced(integration: GoogleIntegrationState | null): string {
  if (!integration?.lastSyncedAt) return 'never synced yet';
  return integration.lastSyncedAt
    .toDate()
    .toLocaleString('en-US', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    })
    .toLowerCase();
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  userName,
  userEmail,
  timezone,
  integration,
  needsReconnect,
  connecting,
  syncing,
  disconnecting,
  syncError,
  pendingGmailItems,
  inboxLoading,
  onConnect,
  onDisconnect,
  onSyncNow,
  onAcceptAsTask,
  onAcceptAsEvent,
  onDismissGmail,
}) => {
  if (!isOpen) return null;

  const isConnected = Boolean(integration?.connected);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/65 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="settings"
    >
      <div
        className="neo-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 bg-[#FFFDD0]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-label text-[11px] font-bold text-[#3F292B]/70">
              account &amp; connected apps
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#3F292B]">
              ⚙️ settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close settings"
            className="w-11 h-11 rounded-xl border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Summary */}
        <div className="neo-card-sm bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-extrabold text-[#3F292B]">{userName}</p>
            <p className="font-mono-label text-[11px] text-[#3F292B]/75">{userEmail}</p>
          </div>
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1">
            🌍 {timezone}
          </span>
        </div>

        {/* Connect Google Classroom & Gmail Card */}
        <div className="neo-card-sm bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-[#3F292B]">
                🎓 Connect Google Classroom &amp; Gmail
              </h3>
              <p className="text-xs font-semibold text-[#3F292B]/80 mt-1 leading-relaxed">
                read-only sync: pulls active Classroom coursework with due dates, auto-completes
                turned-in work, and scans recent emails for deadlines, Unstop quizzes, competitions,
                exam notices &amp; event invites.
              </p>
            </div>

            <span
              className={`neo-pill px-3 py-1 shrink-0 ${
                isConnected && !needsReconnect
                  ? 'bg-[#CAD183] text-[#3F292B]'
                  : isConnected && needsReconnect
                  ? 'bg-[#FEFFAF] text-[#3F292B]'
                  : 'bg-[#FFBDC5] text-[#3F292B]'
              }`}
            >
              {isConnected && !needsReconnect
                ? '✓ connected'
                : isConnected && needsReconnect
                ? '⚠️ reconnect needed'
                : 'not connected'}
            </span>
          </div>

          {isConnected && (
            <div className="rounded-2xl border-2 border-[#3F292B] bg-[#FFFDD0] p-3.5 space-y-1.5">
              {integration?.email && (
                <p className="font-mono-label text-[11px] font-bold text-[#3F292B]">
                  account: {integration.email}
                </p>
              )}
              <p className="font-mono-label text-[11px] font-bold text-[#3F292B]/80">
                last synced: {formatLastSynced(integration)}
              </p>
              {integration?.lastSyncSummary && (
                <p className="font-mono-label text-[11px] font-bold text-[#004F49]">
                  {integration.lastSyncSummary}
                </p>
              )}
            </div>
          )}

          {syncError && (
            <div className="rounded-xl border-2 border-[#670626] bg-[#FFBDC5] px-3.5 py-2.5 text-xs font-extrabold text-[#670626]">
              {syncError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {(!isConnected || needsReconnect) && (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void onConnect().catch(() => undefined)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span className="w-5 h-5 rounded-full bg-white text-[#3F292B] font-extrabold text-xs inline-flex items-center justify-center">
                  G
                </span>
                <span>
                  {connecting
                    ? 'connecting...'
                    : needsReconnect
                    ? 'reconnect Classroom & Gmail'
                    : 'Connect Google Classroom & Gmail'}
                </span>
              </button>
            )}

            {isConnected && !needsReconnect && (
              <button
                type="button"
                disabled={syncing}
                onClick={() => void onSyncNow()}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'syncing...' : 'sync now'}</span>
              </button>
            )}

            {isConnected && (
              <button
                type="button"
                disabled={disconnecting}
                onClick={() => void onDisconnect()}
                className="neo-btn bg-[#FFBDC5] text-[#3F292B] px-4 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Unplug className="w-4 h-4" />
                <span>{disconnecting ? 'disconnecting...' : 'disconnect'}</span>
              </button>
            )}
          </div>

          <p className="font-mono-label text-[10px] text-[#3F292B]/65">
            🔒 read-only permissions · tokens are encrypted &amp; stored on the server · disconnect
            revokes access anytime.
          </p>
        </div>

        {/* Embedded Gmail Review List inside Settings for convenience */}
        {isConnected && (
          <GmailReviewPanel
            items={pendingGmailItems}
            loading={inboxLoading}
            connected={isConnected}
            needsReconnect={needsReconnect}
            syncing={syncing}
            onAcceptAsTask={onAcceptAsTask}
            onAcceptAsEvent={onAcceptAsEvent}
            onDismiss={onDismissGmail}
            onSyncNow={onSyncNow}
            onOpenSettings={() => undefined}
          />
        )}
      </div>
    </div>
  );
};
