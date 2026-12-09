import React, { useEffect, useState } from 'react';
import { Emoji } from '../../components/Emoji';
import type { CopingSkill, TrustedContactChannel, WellbeingJournalEntry } from '../../types';
import { useAuth } from '../auth/AuthContext';
import { CalmCorner } from './CalmCorner';
import { buildContactLink, MAX_TRUSTED_CONTACTS, type useToughTimeSupport } from './useToughTimeSupport';

interface ToughTimeSupportPanelProps {
  toughTime: ReturnType<typeof useToughTimeSupport>;
  supportToggleActive: boolean;
  onOpenHelpNow: () => void;
  onUsedSkill?: (skill: CopingSkill) => void;
}

const PROMPTS = [
  'what’s weighing on you most right now?',
  'what would you say to a friend feeling this way?',
  'one thing that got you through today, even a small one',
  'what do you need right now — rest, company, or space?',
  'something you’re allowed to let go of this week',
];

const MOODS = ['😔', '😟', '😐', '🙂', '😌', '😤', '😢'];

const REACH_OUT_MESSAGES = [
  'hey, I’m having a rough day. could you call me when you’re free?',
  'could we hang out or talk for a bit soon? I could use some company.',
  'not urgent, just wanted to hear a friendly voice. text me back when you can 💛',
];

const lockKey = (uid: string) => `unp_journal_lock_${uid}`;

async function hashPasscode(uid: string, code: string): Promise<string> {
  const data = new TextEncoder().encode(`${uid}:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function formatDay(entry: WellbeingJournalEntry): string {
  const date = entry.createdAt?.toDate?.();
  if (!date) return 'just now';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export const ToughTimeSupportPanel: React.FC<ToughTimeSupportPanelProps> = ({
  toughTime,
  supportToggleActive,
  onOpenHelpNow,
  onUsedSkill,
}) => {
  const { user, signOutUser } = useAuth();
  const uid = user?.uid ?? '';

  // Journal state
  const [prompt, setPrompt] = useState<string | null>(PROMPTS[0]);
  const [body, setBody] = useState('');
  const [mood, setMood] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);
  const [openEntryId, setOpenEntryId] = useState<string | null>(null);
  const [reflection, setReflection] = useState<{ id: string; text: string; suggestHelpNow: boolean } | null>(null);
  const [reflecting, setReflecting] = useState(false);
  const [reflectError, setReflectError] = useState<string | null>(null);

  // Lock state
  const [lockHash, setLockHash] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);
  const [settingLock, setSettingLock] = useState(false);

  // Contacts state
  const [contactName, setContactName] = useState('');
  const [contactChannel, setContactChannel] = useState<TrustedContactChannel>('whatsapp');
  const [contactValue, setContactValue] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [reachMessage, setReachMessage] = useState(REACH_OUT_MESSAGES[0]);

  useEffect(() => {
    if (!uid) return;
    try {
      const stored = window.localStorage.getItem(lockKey(uid));
      setLockHash(stored);
      setUnlocked(!stored);
    } catch {
      setLockHash(null);
      setUnlocked(true);
    }
  }, [uid]);

  if (!toughTime.toughTimeEnabled) {
    return (
      <section className="neo-card bg-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-[1.25rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="rain-cloud" size={24} />
            <span>tough-time support</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium">
            A calm corner, a private journal, a calmer look for the app, and your trusted people one tap away.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void toughTime.saveConfig({ manualEnabled: true })}
          className="neo-btn bg-[#CDBDFF] text-[#3F292B] font-extrabold text-[0.9375rem] px-4 py-2.5 shrink-0 cursor-pointer"
        >
          turn on tough-time support
        </button>
      </section>
    );
  }

  const saveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSavingEntry(true);
    try {
      const id = await toughTime.saveJournalEntry({ prompt, body, moodEmoji: mood });
      if (id) {
        onUsedSkill?.('journal');
        setBody('');
        setMood(null);
      }
    } finally {
      setSavingEntry(false);
    }
  };

  const reflect = async (entry: WellbeingJournalEntry) => {
    setReflecting(true);
    setReflectError(null);
    try {
      const r = await toughTime.reflectOnEntry(entry);
      setReflection({ id: entry.id, text: r.reflection, suggestHelpNow: r.suggestHelpNow });
    } catch (err) {
      setReflectError(err instanceof Error ? err.message : 'Sidekick could not reflect right now.');
    } finally {
      setReflecting(false);
    }
  };

  const tryUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || !lockHash) return;
    const h = await hashPasscode(uid, codeInput);
    if (h === lockHash) {
      setUnlocked(true);
      setCodeInput('');
      setLockError(null);
    } else {
      setLockError('that passcode didn’t match');
    }
  };

  const setLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    if (!/^\d{4,8}$/.test(codeInput)) {
      setLockError('use 4–8 digits');
      return;
    }
    const h = await hashPasscode(uid, codeInput);
    try {
      window.localStorage.setItem(lockKey(uid), h);
    } catch {
      setLockError('could not save the lock on this device');
      return;
    }
    setLockHash(h);
    setCodeInput('');
    setLockError(null);
    setSettingLock(false);
  };

  const removeLock = () => {
    if (!uid) return;
    try {
      window.localStorage.removeItem(lockKey(uid));
    } catch {
      // ignore
    }
    setLockHash(null);
    setUnlocked(true);
  };

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = await toughTime.addContact(contactName, contactChannel, contactValue);
    setContactError(err);
    if (!err) {
      setContactName('');
      setContactValue('');
    }
  };

  return (
    <section className="neo-card bg-white p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[1.375rem] font-bold text-[#3F292B] inline-flex items-center gap-2">
            <Emoji name="rain-cloud" size={24} />
            <span>tough-time support</span>
          </h2>
          <p className="text-[0.9375rem] text-[#3F292B]/75 font-medium mt-1">
            go gently. everything here is private to you.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenHelpNow}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-3.5 py-2 text-[0.8125rem] font-extrabold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Emoji name="sos" size={16} />
            help now
          </button>
          {!supportToggleActive && toughTime.config.manualEnabled && (
            <button
              type="button"
              onClick={() => void toughTime.saveConfig({ manualEnabled: false })}
              className="neo-pill bg-[#FFFDD0] text-[#3F292B] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
            >
              turn off
            </button>
          )}
        </div>
      </div>

      {/* Calm interface */}
      <label className="flex items-start justify-between gap-3 rounded-[16px] border-2 border-[#3F292B] bg-[#FFFDD0] p-3.5 cursor-pointer">
        <span>
          <span className="block font-bold text-[0.9375rem] text-[#3F292B]">calm interface</span>
          <span className="block text-[0.8125rem] text-[#3F292B]/70 font-medium">
            softer shadows, no animations or confetti, and streak/XP counters hidden.
          </span>
        </span>
        <input
          type="checkbox"
          checked={toughTime.config.calmInterface}
          onChange={(e) => void toughTime.saveConfig({ calmInterface: e.target.checked })}
          className="w-5 h-5 mt-1 accent-[#3F292B] cursor-pointer"
        />
      </label>

      <CalmCorner onUsedSkill={onUsedSkill} />

      {/* Journal */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#FFBDC5]/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
            <Emoji name="writing" size={18} />
            <span>private journal</span>
          </h3>
          {unlocked && (
            <div className="flex gap-2">
              {lockHash ? (
                <>
                  <button
                    type="button"
                    onClick={() => setUnlocked(false)}
                    className="text-[0.8125rem] font-bold underline text-[#3F292B] cursor-pointer"
                  >
                    lock now
                  </button>
                  <button
                    type="button"
                    onClick={removeLock}
                    className="text-[0.8125rem] font-bold underline text-[#3F292B] cursor-pointer"
                  >
                    remove passcode
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSettingLock((s) => !s)}
                  className="text-[0.8125rem] font-bold underline text-[#3F292B] cursor-pointer"
                >
                  add a passcode
                </button>
              )}
            </div>
          )}
        </div>

        {!unlocked ? (
          <form onSubmit={tryUnlock} className="space-y-2">
            <p className="text-[0.875rem] font-medium text-[#3F292B]">
              <Emoji name="lock" size={16} /> your journal is locked on this device.
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="passcode"
                className="neo-input w-40 min-h-[44px] px-3 bg-white"
              />
              <button type="submit" className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer">
                unlock
              </button>
            </div>
            {lockError && <p className="text-[0.8125rem] font-bold text-[#670626]">{lockError}</p>}
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Forgot your passcode? You’ll be signed out. Sign back in with your account and the journal opens without a passcode.'
                  )
                ) {
                  try {
                    window.localStorage.removeItem(lockKey(uid));
                  } catch {
                    // ignore
                  }
                  void signOutUser();
                }
              }}
              className="text-[0.75rem] font-bold underline text-[#3F292B]/70 cursor-pointer"
            >
              forgot passcode?
            </button>
          </form>
        ) : (
          <>
            {settingLock && !lockHash && (
              <form onSubmit={setLock} className="space-y-1.5 rounded-[12px] border border-[#3F292B] bg-white p-3">
                <p className="text-[0.8125rem] text-[#3F292B]/75 font-medium">
                  hides your journal on this device behind a 4–8 digit code. it’s a screen lock, not encryption.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="new passcode"
                    className="neo-input w-40 min-h-[40px] px-3 bg-white"
                  />
                  <button type="submit" className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-3 py-2 text-[0.8125rem] font-bold cursor-pointer">
                    save
                  </button>
                </div>
                {lockError && <p className="text-[0.8125rem] font-bold text-[#670626]">{lockError}</p>}
              </form>
            )}

            <form onSubmit={saveEntry} className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPrompt(prompt === p ? null : p)}
                    className={`neo-pill px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer ${
                      prompt === p ? 'bg-[#3F292B] text-[#FFFDD0]' : 'bg-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value.slice(0, 8000))}
                rows={4}
                placeholder={prompt ?? 'write anything. nobody else will see it.'}
                className="neo-input w-full px-3 py-2.5 bg-white text-[0.9375rem] leading-relaxed"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1" role="group" aria-label="how are you feeling">
                  {MOODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={mood === m}
                      onClick={() => setMood(mood === m ? null : m)}
                      className={`w-9 h-9 rounded-[10px] border-2 border-[#3F292B] text-[1.125rem] cursor-pointer ${
                        mood === m ? 'bg-[#CDBDFF]' : 'bg-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={savingEntry || !body.trim()}
                  className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingEntry ? 'saving…' : 'save entry'}
                </button>
              </div>
            </form>

            {toughTime.journal.length > 0 && (
              <ul className="space-y-2 pt-1">
                {toughTime.journal.map((entry) => {
                  const open = openEntryId === entry.id;
                  return (
                    <li key={entry.id} className="rounded-[12px] border-2 border-[#3F292B] bg-white p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setOpenEntryId(open ? null : entry.id)}
                        className="w-full text-left flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="text-[0.875rem] font-bold text-[#3F292B] truncate">
                          {entry.moodEmoji ? `${entry.moodEmoji} ` : ''}
                          {entry.body.slice(0, 70)}
                          {entry.body.length > 70 ? '…' : ''}
                        </span>
                        <span className="font-mono-label text-[0.6875rem] text-[#3F292B]/60 shrink-0">{formatDay(entry)}</span>
                      </button>
                      {open && (
                        <div className="space-y-2">
                          {entry.prompt && (
                            <p className="text-[0.75rem] font-bold text-[#3F292B]/60">{entry.prompt}</p>
                          )}
                          <p className="text-[0.9375rem] text-[#3F292B] whitespace-pre-wrap leading-relaxed">{entry.body}</p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={reflecting}
                              onClick={() => void reflect(entry)}
                              className="neo-pill bg-[#CDBDFF] px-3 py-1 text-[0.75rem] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {reflecting && reflection?.id !== entry.id ? 'thinking…' : 'ask Sidekick about this'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Delete this entry? This can’t be undone.')) {
                                  void toughTime.deleteJournalEntry(entry.id);
                                }
                              }}
                              className="neo-pill bg-white px-3 py-1 text-[0.75rem] font-bold cursor-pointer"
                            >
                              delete
                            </button>
                          </div>
                          {reflectError && openEntryId === entry.id && (
                            <p className="text-[0.8125rem] font-bold text-[#670626]">{reflectError}</p>
                          )}
                          {reflection?.id === entry.id && (
                            <div className="rounded-[12px] border border-[#3F292B] bg-[#FFFDD0] p-3 space-y-2">
                              <p className="text-[0.9375rem] text-[#3F292B] whitespace-pre-wrap">{reflection.text}</p>
                              {reflection.suggestHelpNow && (
                                <button
                                  type="button"
                                  onClick={onOpenHelpNow}
                                  className="neo-btn bg-[#670626] text-[#FFFDD0] px-3 py-1.5 text-[0.8125rem] font-bold cursor-pointer"
                                >
                                  talk to someone now
                                </button>
                              )}
                              <p className="text-[0.6875rem] text-[#3F292B]/60 font-medium">
                                Sidekick isn’t a therapist — it’s a gentle second look. the entry is sent only when you tap the button and isn’t stored by Sidekick.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {toughTime.hasMoreJournal && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={toughTime.loadMoreJournal}
                  className="neo-pill bg-white hover:bg-[#FEFFAF] text-[#3F292B] px-4 py-1.5 font-mono-label text-[0.75rem] font-bold cursor-pointer"
                >
                  load older journal entries
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Trusted contacts */}
      <div className="rounded-[18px] border-2 border-[#3F292B] bg-[#CAD183]/40 p-4 space-y-3">
        <h3 className="font-mono-label text-[0.875rem] font-semibold text-[#3F292B] inline-flex items-center gap-1.5">
          <Emoji name="heart-hands" size={18} />
          <span>my people</span>
        </h3>
        <p className="text-[0.8125rem] text-[#3F292B]/70 font-medium">
          up to {MAX_TRUSTED_CONTACTS} people you trust. tapping opens your own messaging app with a draft — nothing is
          ever sent for you.
        </p>

        {toughTime.contacts.length > 0 && (
          <>
            <select
              value={reachMessage}
              onChange={(e) => setReachMessage(e.target.value)}
              aria-label="message to send"
              className="neo-input w-full min-h-[44px] px-3 bg-white text-[0.875rem]"
            >
              {REACH_OUT_MESSAGES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <ul className="space-y-2">
              {toughTime.contacts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border-2 border-[#3F292B] bg-white p-2.5">
                  <span className="font-bold text-[0.9375rem] text-[#3F292B]">
                    {c.name}
                    <span className="ml-1.5 font-mono-label text-[0.6875rem] text-[#3F292B]/60">{c.channel}</span>
                  </span>
                  <span className="flex gap-1.5">
                    <a
                      href={buildContactLink(c, reachMessage)}
                      target={c.channel === 'whatsapp' ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      onClick={() => onUsedSkill?.('asking_help')}
                      className="neo-pill bg-[#3F292B] text-[#FFFDD0] px-3 py-1 text-[0.75rem] font-bold"
                    >
                      reach out
                    </a>
                    <button
                      type="button"
                      onClick={() => void toughTime.deleteContact(c.id)}
                      className="neo-pill bg-white px-2.5 py-1 text-[0.75rem] font-bold cursor-pointer"
                      aria-label={`remove ${c.name}`}
                    >
                      remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}

        {toughTime.contacts.length < MAX_TRUSTED_CONTACTS && (
          <form onSubmit={addContact} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr_auto] gap-2">
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value.slice(0, 80))}
              placeholder="name (e.g. Mom, Riya)"
              className="neo-input min-h-[44px] px-3 bg-white text-[0.875rem]"
            />
            <select
              value={contactChannel}
              onChange={(e) => setContactChannel(e.target.value as TrustedContactChannel)}
              aria-label="how to reach them"
              className="neo-input min-h-[44px] px-2 bg-white text-[0.875rem]"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
              <option value="email">email</option>
            </select>
            <input
              type={contactChannel === 'email' ? 'email' : 'tel'}
              value={contactValue}
              onChange={(e) => setContactValue(e.target.value.slice(0, 160))}
              placeholder={contactChannel === 'email' ? 'their email' : '+91 98765 43210'}
              className="neo-input min-h-[44px] px-3 bg-white text-[0.875rem]"
            />
            <button type="submit" className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer">
              add
            </button>
          </form>
        )}
        {contactError && <p className="text-[0.8125rem] font-bold text-[#670626]">{contactError}</p>}
      </div>
    </section>
  );
};
