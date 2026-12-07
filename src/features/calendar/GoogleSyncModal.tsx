import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';
import { Emoji } from '../../components/Emoji';
import type { CalendarEvent, CalendarEventType } from '../../types';
import {
  patchGoogleCalendarEvent,
  pullGoogleCalendarEvents,
  pushEventToGoogleCalendar,
} from './googleCalendarSync';

interface GoogleSyncModalProps {
  isOpen: boolean;
  events: CalendarEvent[];
  timezone: string;
  calendarAccessToken: string | null;
  onConnectGoogle: () => Promise<string>;
  onClearToken: () => void;
  onImportPulled: (
    pulled: Array<{
      googleEventId: string;
      title: string;
      type: CalendarEventType;
      startAt: Timestamp;
      endAt: Timestamp;
      venueOrLink: string | null;
      notes: string | null;
    }>
  ) => Promise<{ added: number; updated: number }>;
  onLinkGoogleEventId: (eventId: string, googleEventId: string) => Promise<void>;
  onClose: () => void;
}

export const GoogleSyncModal: React.FC<GoogleSyncModalProps> = ({
  isOpen,
  events,
  timezone,
  calendarAccessToken,
  onConnectGoogle,
  onClearToken,
  onImportPulled,
  onLinkGoogleEventId,
  onClose,
}) => {
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmPushOpen, setConfirmPushOpen] = useState(false);

  if (!isOpen) return null;

  const ensureToken = async (): Promise<string> => {
    if (calendarAccessToken) return calendarAccessToken;
    return onConnectGoogle();
  };

  const handlePull = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      let token = await ensureToken();
      let pulled;
      try {
        pulled = await pullGoogleCalendarEvents(token);
      } catch (err) {
        if (err instanceof Error && err.message === 'GOOGLE_TOKEN_EXPIRED') {
          onClearToken();
          token = await onConnectGoogle();
          pulled = await pullGoogleCalendarEvents(token);
        } else {
          throw err;
        }
      }
      const { added, updated } = await onImportPulled(pulled);
      setStatusMsg(
        `pulled ${pulled.length} Google Calendar events (${added} new, ${updated} updated)`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'could not pull from Google Calendar');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmedPush = async () => {
    setConfirmPushOpen(false);
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      let token = await ensureToken();
      let created = 0;
      let updated = 0;

      for (const ev of events) {
        if (!ev.googleEventId) {
          let gid: string;
          try {
            gid = await pushEventToGoogleCalendar(token, ev, timezone);
          } catch (err) {
            if (err instanceof Error && err.message === 'GOOGLE_TOKEN_EXPIRED') {
              onClearToken();
              token = await onConnectGoogle();
              gid = await pushEventToGoogleCalendar(token, ev, timezone);
            } else {
              throw err;
            }
          }
          await onLinkGoogleEventId(ev.id, gid);
          created++;
        } else {
          await patchGoogleCalendarEvent(token, ev, timezone);
          updated++;
        }
      }

      setStatusMsg(
        `pushed ${created} new & updated ${updated} events in your Google Calendar`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'could not push to Google Calendar');
    } finally {
      setBusy(false);
    }
  };

  const newLocalEvents = events.filter((e) => !e.googleEventId);
  const syncedLocalEvents = events.filter((e) => Boolean(e.googleEventId));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Google Calendar two-way sync"
    >
      <div
        className="bg-[#FFFDD0] border-t-2 sm:border-2 border-[#3F292B] rounded-t-[24px] sm:rounded-[24px] shadow-[6px_6px_0_#3F292B] w-full max-w-md max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[1.25rem] md:text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="refresh" size={22} />
            <span>Google Calendar sync</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close Google sync modal"
            className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="bg-white border-2 border-[#3F292B] rounded-[18px] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
              permission status
            </span>
            <span
              className={`neo-pill px-3 py-1 ${
                calendarAccessToken
                  ? 'bg-[#CAD183] text-[#3F292B]'
                  : 'bg-[#FEFFAF] text-[#3F292B]'
              }`}
            >
              {calendarAccessToken ? 'connected ✓' : 'not connected yet'}
            </span>
          </div>

          {!calendarAccessToken && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setErrorMsg(null);
                try {
                  await onConnectGoogle();
                  setStatusMsg('Google Calendar connected! choose pull or push below');
                } catch (err) {
                  setErrorMsg(err instanceof Error ? err.message : 'Google authorization failed');
                } finally {
                  setBusy(false);
                }
              }}
              className="neo-btn w-full bg-white text-[#3F292B] py-2.5 px-4 text-[0.875rem] font-bold flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <span className="w-6 h-6 rounded-full bg-[#FEFFAF] border-2 border-[#3F292B] flex items-center justify-center font-extrabold text-[0.8125rem]">
                G
              </span>
              <span>connect Google Calendar</span>
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handlePull}
            className="neo-btn w-full bg-[#CDBDFF] text-[#3F292B] py-3 px-4 text-[0.9375rem] font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            <Emoji name="down-arrow" size={18} />
            <span>pull events from Google Calendar</span>
          </button>

          <button
            type="button"
            disabled={busy || events.length === 0}
            onClick={() => setConfirmPushOpen(true)}
            className="neo-btn w-full bg-[#670626] text-[#FFFDD0] py-3 px-4 text-[0.9375rem] font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Emoji name="up-arrow" size={18} />
            <span>push {events.length} events to Google Calendar</span>
          </button>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#CAD183] text-[0.875rem] font-bold text-[#3F292B] inline-flex items-center gap-2 w-full">
            <Emoji name="check" size={18} />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[0.875rem] font-bold text-[#3F292B]">
            {errorMsg}
          </div>
        )}

        {/* Mandatory Explicit Confirmation Dialog before modifying user Google Calendar */}
        {confirmPushOpen && (
          <div className="bg-[#FEFFAF] border-2 border-[#3F292B] rounded-[18px] p-4 space-y-3 shadow-[4px_4px_0_#3F292B]">
            <h3 className="font-display text-[1.125rem] font-extrabold text-[#3F292B]">
              confirm changes to your Google Calendar
            </h3>
            <p className="text-[0.875rem] font-medium text-[#3F292B]/85 leading-relaxed">
              this will create{' '}
              <span className="font-extrabold">{newLocalEvents.length} new event(s)</span> and
              update <span className="font-extrabold">{syncedLocalEvents.length} synced event(s)</span>{' '}
              on your primary Google Calendar.
            </p>
            {events.length > 0 && (
              <ul className="max-h-28 overflow-y-auto space-y-1 bg-white/80 border border-[#3F292B]/30 rounded-[14px] p-2.5">
                {events.map((ev) => (
                  <li key={ev.id} className="font-mono-label text-[0.8125rem] font-medium truncate">
                    {ev.googleEventId ? '↻ update:' : '+ create:'} {ev.title}
                  </li>
                ))}
              </ul>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmPushOpen(false)}
                className="neo-btn bg-white text-[#3F292B] py-2.5 text-[0.875rem] font-bold cursor-pointer"
              >
                cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmedPush}
                className="neo-btn bg-[#670626] text-[#FFFDD0] py-2.5 text-[0.875rem] font-extrabold cursor-pointer"
              >
                confirm sync ✓
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
