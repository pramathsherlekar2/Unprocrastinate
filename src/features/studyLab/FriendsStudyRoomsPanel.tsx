import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Copy, LogOut, Pause, Play, Send, SkipForward, Square, UserMinus } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import {
  AWAY_AFTER_MS,
  MAX_ROOM_MEMBERS,
  normalizeCode,
  useFriendsStudyRooms,
  useStudyRoomLive,
  type StudyRoom,
} from './useFriendsStudyRooms';

const ROOM_EMOJIS = ['📚', '🎯', '☕', '🔥', '🧠', '🌙', '🎧', '💻'];
const QUICK_CHEERS = ['👍', '🔥', '💪', 'you got this!', 'break time ☕'];

function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function inviteLink(code: string): string {
  return `${window.location.origin}/?room=${code}`;
}

function inviteText(room: StudyRoom): string {
  return `join my study room "${room.name}" on Unprocrastinate 📚 code ${room.code}\n${inviteLink(room.code)}`;
}

interface FriendsStudyRoomsPanelProps {
  /** Code from an invite link (?room=CODE), if the app was opened from one. */
  initialCode?: string | null;
  onOpenQuietRooms?: () => void;
}

export const FriendsStudyRoomsPanel: React.FC<FriendsStudyRoomsPanelProps> = ({ initialCode, onOpenQuietRooms }) => {
  const api = useFriendsStudyRooms(true);
  const [openRoomId, setOpenRoomId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState(initialCode ? normalizeCode(initialCode) : '');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('📚');
  const [focusMin, setFocusMin] = useState<25 | 50>(25);
  const [breakMin, setBreakMin] = useState<5 | 10>(5);
  const [anyoneControls, setAnyoneControls] = useState(false);

  useEffect(() => {
    if (initialCode) setJoinCode(normalizeCode(initialCode));
  }, [initialCode]);

  if (openRoomId) {
    return <RoomView roomId={openRoomId} api={api} onBack={() => setOpenRoomId(null)} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[1.375rem] font-extrabold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji emoji="👥" size={26} /> study with friends
          </h2>
          <p className="text-[0.9375rem] font-medium text-[#3F292B]/75">
            one shared focus timer, see who&apos;s grinding, cheer each other on at breaks. up to {MAX_ROOM_MEMBERS} friends.
          </p>
        </div>
        {onOpenQuietRooms && (
          <button
            type="button"
            onClick={onOpenQuietRooms}
            className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer hover:bg-[#FEFFAF] self-start"
          >
            🤫 study with strangers (anonymous)
          </button>
        )}
      </div>

      {api.error && (
        <div role="alert" className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 flex items-center justify-between gap-2 text-[0.875rem] font-bold text-[#3F292B]">
          <span>{api.error}</span>
          <button type="button" onClick={() => api.setError(null)} className="neo-pill bg-white px-3 py-1 cursor-pointer shrink-0">
            ok
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Join */}
        <form
          className="neo-card-sm bg-[#CDBDFF] p-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const id = await api.joinByCode(joinCode);
            if (id) setOpenRoomId(id);
          }}
        >
          <p className="font-display text-[1.0625rem] font-bold text-[#3F292B]">join with a code</p>
          <div className="flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeCode(e.target.value))}
              placeholder="K7P2QX"
              aria-label="room code"
              autoCapitalize="characters"
              className="neo-input flex-1 min-w-0 bg-white px-3 py-2.5 font-mono-label text-[1.125rem] tracking-[0.2em] uppercase text-[#3F292B]"
            />
            <button
              type="submit"
              disabled={api.busy || joinCode.length !== 6}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold cursor-pointer disabled:opacity-40"
            >
              join
            </button>
          </div>
        </form>

        {/* Create */}
        <div className="neo-card-sm bg-[#FEFFAF] p-4 space-y-3">
          {!creating ? (
            <>
              <p className="font-display text-[1.0625rem] font-bold text-[#3F292B]">start a room</p>
              <p className="text-[0.875rem] font-medium text-[#3F292B]/80">you&apos;ll get a code + link to send on WhatsApp.</p>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold cursor-pointer"
              >
                + create study room
              </button>
            </>
          ) : (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const id = await api.createRoom({ name, emoji, focusMin, breakMin, anyoneControls });
                if (id) {
                  setCreating(false);
                  setName('');
                  setOpenRoomId(id);
                }
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 40))}
                placeholder="room name, e.g. DSA grind"
                aria-label="room name"
                className="neo-input w-full bg-white px-3 py-2.5 text-[0.9375rem] text-[#3F292B]"
              />
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="room emoji">
                {ROOM_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    role="radio"
                    aria-checked={emoji === em}
                    onClick={() => setEmoji(em)}
                    className={`w-10 h-10 rounded-[12px] border-2 border-[#3F292B] text-[1.125rem] cursor-pointer ${emoji === em ? 'bg-[#670626]' : 'bg-white'}`}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 text-[0.8125rem] font-bold text-[#3F292B]">
                {([25, 50] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setFocusMin(m)} className={`neo-pill px-3 py-1 cursor-pointer ${focusMin === m ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}>
                    focus {m}m
                  </button>
                ))}
                {([5, 10] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setBreakMin(m)} className={`neo-pill px-3 py-1 cursor-pointer ${breakMin === m ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'}`}>
                    break {m}m
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-[0.875rem] font-semibold text-[#3F292B] cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-[#670626]" checked={anyoneControls} onChange={(e) => setAnyoneControls(e.target.checked)} />
                anyone can start / pause the timer
              </label>
              <div className="flex gap-2">
                <button type="submit" disabled={api.busy} className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 py-2.5 font-bold cursor-pointer disabled:opacity-40">
                  {api.busy ? 'creating…' : 'create'}
                </button>
                <button type="button" onClick={() => setCreating(false)} className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 font-bold cursor-pointer">
                  cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <div className="space-y-2.5">
        <p className="font-mono-label text-[0.75rem] uppercase tracking-wider text-[#3F292B]/70">your rooms</p>
        {api.roomsLoading ? (
          <p className="text-[0.875rem] font-medium text-[#3F292B]/70">loading…</p>
        ) : api.rooms.length === 0 ? (
          <p className="rounded-[16px] border-2 border-dashed border-[#3F292B]/40 bg-white p-4 text-[0.9375rem] font-medium text-[#3F292B]/75">
            no rooms yet — create one and send the code to your friends.
          </p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {api.rooms.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setOpenRoomId(r.id)}
                  className="w-full neo-card-sm bg-white p-3.5 text-left cursor-pointer hover:bg-[#FEFFAF] flex items-center gap-3 min-w-0"
                >
                  <span className="text-[1.75rem] shrink-0">{r.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-[1rem] text-[#3F292B] truncate">{r.name}</span>
                    <span className="block font-mono-label text-[0.75rem] text-[#3F292B]/70">
                      {r.memberUids.length}/{MAX_ROOM_MEMBERS} · {r.timer.phase === 'focus' ? '🎯 focusing now' : r.timer.phase === 'break' ? '☕ on break' : `${r.focusMin}/${r.breakMin} timer`}
                      {r.hostUid === api.uid ? ' · host' : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

const RoomView: React.FC<{
  roomId: string;
  api: ReturnType<typeof useFriendsStudyRooms>;
  onBack: () => void;
}> = ({ roomId, api, onBack }) => {
  const live = useStudyRoomLive(roomId, api);
  const [chatDraft, setChatDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const { room } = live;

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight });
  }, [live.messages.length]);

  const totals = useMemo(() => {
    const minutes = live.members.reduce((s, m) => s + m.focusMinutes, 0);
    return { minutes };
  }, [live.members]);

  useEffect(() => {
    if (live.gone) onBack();
  }, [live.gone, onBack]);

  if (!room) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={onBack} className="neo-pill bg-white px-3 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> rooms
        </button>
        <p className="text-[0.9375rem] font-medium text-[#3F292B]/70">opening room…</p>
      </div>
    );
  }

  const phase = room.timer.phase;
  const chatOpen = phase !== 'focus' || room.timer.paused;
  const share = async () => {
    const text = inviteText(room);
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'join my study room', text });
        return;
      }
    } catch {
      /* fall through to WhatsApp */
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="neo-pill bg-white px-3 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> rooms
        </button>
        <div className="flex flex-wrap gap-2">
          {live.isHost ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm('close this room for everyone?')) void api.closeRoom(room);
              }}
              className="neo-pill bg-[#FFBDC5] text-[#670626] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
            >
              close room
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await api.leaveRoom(room);
                onBack();
              }}
              className="neo-pill bg-white text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> leave
            </button>
          )}
        </div>
      </div>

      {api.error && (
        <div role="alert" className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] px-4 py-2.5 flex items-center justify-between gap-2 text-[0.875rem] font-bold text-[#3F292B]">
          <span>{api.error}</span>
          <button type="button" onClick={() => api.setError(null)} className="neo-pill bg-white px-3 py-1 cursor-pointer shrink-0">
            ok
          </button>
        </div>
      )}

      {/* Header + invite */}
      <div className="neo-card-sm bg-[#CDBDFF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-[1.25rem] font-extrabold text-[#3F292B] flex items-center gap-2 min-w-0">
            <span className="shrink-0">{room.emoji}</span>
            <span className="truncate">{room.name}</span>
          </p>
          <p className="font-mono-label text-[0.75rem] text-[#3F292B]/75">
            {room.memberUids.length}/{MAX_ROOM_MEMBERS} friends · {room.sessionsDone} session{room.sessionsDone === 1 ? '' : 's'} together · {totals.minutes} min focused
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="neo-pill bg-white px-3 py-1.5 font-mono-label text-[1rem] tracking-[0.2em] text-[#3F292B]">{room.code}</span>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(inviteText(room));
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              } catch {
                /* ignore */
              }
            }}
            className="neo-pill bg-white px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" /> {copied ? 'copied ✓' : 'copy invite'}
          </button>
          <button type="button" onClick={() => void share()} className="neo-pill bg-[#004F49] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer">
            invite on WhatsApp
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 items-start">
        {/* Timer */}
        <div className="lg:col-span-3 space-y-4">
          <div
            className={`neo-card p-5 text-center space-y-3 ${phase === 'focus' ? 'bg-[#670626] text-[#FFFDD0]' : phase === 'break' ? 'bg-[#CAD183] text-[#3F292B]' : 'bg-white text-[#3F292B]'}`}
          >
            <p className="font-mono-label text-[0.8125rem] uppercase tracking-wider opacity-85">
              {phase === 'focus' ? (room.timer.paused ? 'focus · paused' : '🎯 focus block — together') : phase === 'break' ? '☕ break time' : 'ready when you are'}
            </p>
            <p className="font-display text-[3.5rem] sm:text-[4.5rem] font-extrabold leading-none tabular-nums" aria-live="off">
              {phase === 'idle' ? fmt(room.focusMin * 60) : fmt(live.left)}
            </p>
            {live.canControl ? (
              <div className="flex flex-wrap justify-center gap-2">
                {phase === 'idle' ? (
                  <>
                    <button type="button" onClick={live.startFocus} className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <Play className="w-4 h-4" /> start {room.focusMin}m focus
                    </button>
                    <button type="button" onClick={live.startBreak} className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 font-bold cursor-pointer">
                      {room.breakMin}m break
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={live.togglePause} className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 font-bold cursor-pointer inline-flex items-center gap-1.5">
                      {room.timer.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      {room.timer.paused ? 'resume' : 'pause'}
                    </button>
                    <button type="button" onClick={() => void live.advance()} className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2.5 font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <SkipForward className="w-4 h-4" /> {phase === 'focus' ? 'skip to break' : 'end break'}
                    </button>
                    <button type="button" onClick={live.stopTimer} className="neo-btn bg-white text-[#3F292B] px-4 py-2.5 font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <Square className="w-4 h-4" /> stop
                    </button>
                  </>
                )}
              </div>
            ) : (
              <p className="text-[0.8125rem] font-semibold opacity-80">the host controls the timer — it moves for everyone.</p>
            )}
          </div>

          <form
            className="neo-card-sm bg-white p-3.5 flex flex-col sm:flex-row gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void live.saveWorkingOn(live.workingOn);
            }}
          >
            <input
              value={live.workingOn}
              onChange={(e) => live.setWorkingOnDraft(e.target.value.slice(0, 80))}
              placeholder="what I'm working on (optional)"
              aria-label="what I'm working on"
              className="neo-input flex-1 min-w-0 bg-white px-3 py-2 text-[0.9375rem] text-[#3F292B]"
            />
            <button type="submit" className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 py-2 font-bold cursor-pointer">
              save
            </button>
          </form>

          {/* Members */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {live.members.map((m) => {
              const away = m.status === 'away' || live.now - m.lastSeenMs > AWAY_AFTER_MS;
              const label = away ? '💤 away' : m.status === 'focusing' ? '🎯 focusing' : m.status === 'break' ? '☕ on break' : '👋 here';
              return (
                <li key={m.uid} className={`neo-card-sm bg-white p-3 flex items-center gap-2.5 min-w-0 ${away ? 'opacity-60' : ''}`}>
                  <span className="w-10 h-10 shrink-0 rounded-full border-2 border-[#3F292B] bg-[#FEFFAF] flex items-center justify-center font-extrabold text-[#3F292B]">
                    {m.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-[0.9375rem] text-[#3F292B] truncate">
                      {m.name}
                      {m.uid === api.uid ? ' (you)' : ''}
                      {m.uid === room.hostUid ? ' · host' : ''}
                    </span>
                    <span className="block text-[0.75rem] font-semibold text-[#3F292B]/75 truncate">
                      {label} · {m.focusMinutes} min{m.workingOn ? ` · ${m.workingOn}` : ''}
                    </span>
                  </span>
                  {live.isHost && m.uid !== api.uid && (
                    <button
                      type="button"
                      aria-label={`remove ${m.name}`}
                      onClick={() => {
                        if (window.confirm(`remove ${m.name} from the room?`)) void api.removeMember(room, m.uid);
                      }}
                      className="w-9 h-9 shrink-0 rounded-[10px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Chat */}
        <div className="lg:col-span-2 neo-card-sm bg-white p-3.5 flex flex-col h-[420px]">
          <p className="font-mono-label text-[0.75rem] uppercase tracking-wider text-[#3F292B]/70 mb-2">room chat</p>
          <div ref={chatRef} className="flex-1 overflow-y-auto space-y-2 pr-1">
            {live.messages.length === 0 ? (
              <p className="text-[0.875rem] font-medium text-[#3F292B]/60">say hi 👋 — chat opens during breaks so nobody gets distracted.</p>
            ) : (
              live.messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.uid === api.uid ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-[12px] border-2 border-[#3F292B] px-2.5 py-1.5 text-[0.875rem] break-words ${msg.uid === api.uid ? 'bg-[#CDBDFF]' : 'bg-[#FFFDD0]'}`}>
                    {msg.uid !== api.uid && <span className="block text-[0.6875rem] font-extrabold opacity-70">{msg.name}</span>}
                    {msg.text}
                  </div>
                </div>
              ))
            )}
          </div>
          {chatOpen ? (
            <>
              <div className="flex flex-wrap gap-1.5 my-2">
                {QUICK_CHEERS.map((c) => (
                  <button key={c} type="button" onClick={() => void live.sendMessage(c)} className="neo-pill bg-[#FEFFAF] px-2.5 py-0.5 text-[0.75rem] font-bold cursor-pointer">
                    {c}
                  </button>
                ))}
              </div>
              <form
                className="flex gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await live.sendMessage(chatDraft)) setChatDraft('');
                }}
              >
                <input
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value.slice(0, 200))}
                  placeholder="cheer your friends on…"
                  aria-label="chat message"
                  className="neo-input flex-1 min-w-0 bg-white px-3 py-2 text-[0.875rem] text-[#3F292B]"
                />
                <button type="submit" disabled={!chatDraft.trim()} aria-label="send" className="neo-btn w-10 h-10 shrink-0 bg-[#670626] text-[#FFFDD0] flex items-center justify-center cursor-pointer disabled:opacity-40">
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <p className="mt-2 rounded-[12px] border-2 border-dashed border-[#3F292B]/40 px-3 py-2 text-[0.8125rem] font-bold text-[#3F292B]/75 text-center">
              🔕 chat opens at the break — eyes on your work!
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
