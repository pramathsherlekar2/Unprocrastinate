import React, { useState } from 'react';
import { RefreshCw, Unplug, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import type { GmailInboxItem, GoogleIntegrationState, PetSize } from '../../types';
import { usePetContext } from '../pets/PetContext';
import { GmailReviewPanel } from './GmailReviewPanel';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string;
  timezone: string;
  usesPasswordOnly?: boolean;
  integration: GoogleIntegrationState | null;
  needsReconnect: boolean;
  connecting: boolean;
  syncing: boolean;
  disconnecting: boolean;
  syncError: string | null;
  pendingGmailItems: GmailInboxItem[];
  inboxLoading: boolean;
  onConnect: () => Promise<void>;
  onDisconnect: (currentPassword?: string) => Promise<void>;
  onSyncNow: () => Promise<string | null>;
  onAcceptAsTask: (item: GmailInboxItem) => Promise<void>;
  onAcceptAsEvent: (item: GmailInboxItem) => Promise<void>;
  onDismissGmail: (item: GmailInboxItem) => Promise<void>;
  hasMoreInbox?: boolean;
  onLoadMoreInbox?: () => void;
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
  usesPasswordOnly = false,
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
  hasMoreInbox,
  onLoadMoreInbox,
}) => {
  const petCtx = usePetContext();
  const [confirmDisconnectOpen, setConfirmDisconnectOpen] = useState(false);
  const [disconnectPw, setDisconnectPw] = useState('');

  if (!isOpen) return null;

  const isConnected = Boolean(integration?.connected);

  const handleDisconnectClick = async () => {
    if (usesPasswordOnly && !confirmDisconnectOpen) {
      setConfirmDisconnectOpen(true);
      return;
    }
    try {
      await onDisconnect(usesPasswordOnly ? disconnectPw : undefined);
      setConfirmDisconnectOpen(false);
      setDisconnectPw('');
    } catch {
      // syncError displays message
    }
  };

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
            <p className="font-mono-label text-[0.8125rem] font-medium text-[#3F292B]/75">
              account &amp; connected apps
            </p>
            <h2 className="font-display text-[1.5rem] sm:text-[1.75rem] font-bold text-[#3F292B] inline-flex items-center gap-2 mt-0.5">
              <Emoji name="gear" size={26} />
              <span>settings</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close settings"
            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Account Summary */}
        <div className="neo-card-sm bg-white p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[1rem] font-bold text-[#3F292B]">{userName}</p>
            <p className="font-mono-label text-[0.875rem] text-[#3F292B]/75">{userEmail}</p>
          </div>
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3.5 py-1 inline-flex items-center gap-1.5">
            <Emoji name="globe" size={16} />
            <span>{timezone}</span>
          </span>
        </div>

        {/* Connect Google Classroom & Gmail Card */}
        <div className="neo-card-sm bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                <Emoji name="grad" size={22} />
                <span>Connect Google Classroom &amp; Gmail</span>
              </h3>
              <p className="text-[0.875rem] font-medium text-[#3F292B]/80 mt-1.5 leading-relaxed">
                read-only sync: pulls active Classroom coursework with due dates, auto-completes
                turned-in work, and scans recent emails for deadlines, Unstop quizzes, competitions,
                exam notices &amp; event invites.
              </p>
            </div>

            <span
              className={`neo-pill px-3 py-1 shrink-0 inline-flex items-center gap-1.5 ${
                isConnected && !needsReconnect
                  ? 'bg-[#CAD183] text-[#3F292B]'
                  : isConnected && needsReconnect
                  ? 'bg-[#FEFFAF] text-[#3F292B]'
                  : 'bg-[#FFBDC5] text-[#3F292B]'
              }`}
            >
              {isConnected && !needsReconnect ? (
                <span>✓ connected</span>
              ) : isConnected && needsReconnect ? (
                <>
                  <Emoji name="warning" size={15} />
                  <span>reconnect needed</span>
                </>
              ) : (
                <span>not connected</span>
              )}
            </span>
          </div>

          {isConnected && (
            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-4 space-y-1.5">
              {integration?.email && (
                <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
                  account: {integration.email}
                </p>
              )}
              <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]/80">
                last synced: {formatLastSynced(integration)}
              </p>
              {integration?.lastSyncSummary && (
                <p className="font-mono-label text-[0.875rem] font-medium text-[#004F49]">
                  {integration.lastSyncSummary}
                </p>
              )}
            </div>
          )}

          {syncError && (
            <div
              role="alert"
              className="rounded-[18px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-3 shadow-[4px_4px_0_#3F292B] text-[0.875rem] font-bold text-[#3F292B]"
            >
              {syncError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {(!isConnected || needsReconnect) && (
              <button
                type="button"
                disabled={connecting}
                onClick={() => void onConnect().catch(() => undefined)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] sm:text-[1rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span className="w-6 h-6 rounded-full bg-white text-[#3F292B] font-extrabold text-[0.875rem] inline-flex items-center justify-center">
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
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 text-[0.875rem] sm:text-[1rem] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'syncing...' : 'sync now'}</span>
              </button>
            )}

            {isConnected && !confirmDisconnectOpen && (
              <button
                type="button"
                disabled={disconnecting}
                onClick={() => void handleDisconnectClick()}
                className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 text-[0.875rem] sm:text-[1rem] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Unplug className="w-4 h-4" />
                <span>{disconnecting ? 'disconnecting...' : 'disconnect'}</span>
              </button>
            )}
          </div>

          {isConnected && confirmDisconnectOpen && usesPasswordOnly && (
            <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFFDD0] p-4 space-y-3">
              <p className="text-[0.875rem] font-bold text-[#3F292B]">
                confirm your password to disconnect Google Classroom &amp; Gmail:
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  autoComplete="current-password"
                  value={disconnectPw}
                  onChange={(e) => setDisconnectPw(e.target.value)}
                  placeholder="current password"
                  className="neo-input flex-1 min-w-[180px] bg-white px-3.5 py-2 text-[0.875rem] text-[#3F292B]"
                />
                <button
                  type="button"
                  disabled={disconnecting || !disconnectPw}
                  onClick={() => void handleDisconnectClick()}
                  className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer disabled:opacity-60"
                >
                  {disconnecting ? 'confirming...' : 'confirm disconnect'}
                </button>
                <button
                  type="button"
                  disabled={disconnecting}
                  onClick={() => {
                    setConfirmDisconnectOpen(false);
                    setDisconnectPw('');
                  }}
                  className="neo-btn bg-white text-[#3F292B] px-3 py-2 text-[0.875rem] font-bold cursor-pointer"
                >
                  cancel
                </button>
              </div>
            </div>
          )}

          <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 inline-flex items-center gap-1.5">
            <Emoji name="lock" size={16} />
            <span>
              read-only permissions · tokens are encrypted &amp; stored on the server · disconnect
              revokes access anytime.
            </span>
          </p>
        </div>

        {petCtx && (
          <div className="neo-card-sm bg-white p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[1.125rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
                  <Emoji emoji="🐾" size={21} />
                  <span>study pet companion</span>
                </h3>
                <p className="text-[0.8125rem] font-medium text-[#3F292B]/75 mt-0.5">
                  pauses automatically in calm interface, gentle mode &amp; reduced motion.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 font-bold text-[0.875rem] text-[#3F292B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={petCtx.settings.enabled}
                  onChange={(e) => void petCtx.updateSettings({ enabled: e.target.checked })}
                  className="w-5 h-5 accent-[#670626]"
                />
                <span>{petCtx.settings.enabled ? 'on' : 'off'}</span>
              </label>
            </div>

            {petCtx.settings.enabled && (
              <>
                <div className="space-y-1.5">
                  <p className="font-mono-label text-[0.75rem] text-[#3F292B]/80">companion size</p>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'sm', label: 'small (S)' },
                        { id: 'md', label: 'medium (M)' },
                        { id: 'lg', label: 'large (L)' },
                      ] as { id: PetSize; label: string }[]
                    ).map((opt) => {
                      const active = petCtx.settings.size === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void petCtx.updateSettings({ size: opt.id })}
                          className={`min-h-[42px] rounded-[12px] border-2 border-[#3F292B] font-bold text-[0.8125rem] cursor-pointer ${
                            active
                              ? 'bg-[#3F292B] text-[#FFFDD0]'
                              : 'bg-[#FFFDD0]/70 text-[#3F292B] hover:bg-[#FEFFAF]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center justify-between gap-3 min-h-[44px] px-3 rounded-[14px] border-2 border-[#3F292B] cursor-pointer hover:bg-[#FFFDD0]">
                    <span className="font-bold text-[0.875rem] text-[#3F292B]">
                      stay still (no autonomous roaming)
                    </span>
                    <input
                      type="checkbox"
                      checked={petCtx.settings.stayStill}
                      onChange={(e) => void petCtx.updateSettings({ stayStill: e.target.checked })}
                      className="w-5 h-5 accent-[#670626]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 min-h-[44px] px-3 rounded-[14px] border-2 border-[#3F292B] cursor-pointer hover:bg-[#FFFDD0]">
                    <span className="font-bold text-[0.875rem] text-[#3F292B]">
                      hide pet during focus timer
                    </span>
                    <input
                      type="checkbox"
                      checked={petCtx.settings.hideDuringFocus}
                      onChange={(e) =>
                        void petCtx.updateSettings({ hideDuringFocus: e.target.checked })
                      }
                      className="w-5 h-5 accent-[#670626]"
                    />
                  </label>
                </div>
              </>
            )}
          </div>
        )}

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
            hasMoreInbox={hasMoreInbox}
            onLoadMoreInbox={onLoadMoreInbox}
          />
        )}
      </div>
    </div>
  );
};
