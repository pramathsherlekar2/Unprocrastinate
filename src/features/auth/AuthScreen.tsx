import React, { useEffect, useMemo, useState } from 'react';
import { Emoji, type EmojiName } from '../../components/Emoji';
import { Logo } from '../../components/Logo';
import {
  computeAgeBandFromMonthYear,
  getBirthYearOptions,
  MONTH_OPTIONS,
  UNDER_18_FRIENDLY_MESSAGE,
} from '../../lib/ageGate';
import { validatePasswordPolicy } from '../../lib/passwordPolicy';
import { navigate } from '../../lib/router';
import { useAuth } from './AuthContext';

type AuthMode = 'signin' | 'signup' | 'reset';

const ADULT_CONFIRM_KEY = 'unp_adult_confirmed';

interface AuthMessage {
  text: string;
  emoji: EmojiName;
}

const LOGIN_GUARD_STORAGE_KEY = 'unprocrastinate_login_guard_v1';
const VERIFY_RESEND_COOLDOWN_SEC = 60;

interface LoginGuardState {
  failures: number;
  lockedUntilMs: number;
}

function readLoginGuard(): LoginGuardState {
  try {
    const raw = window.localStorage.getItem(LOGIN_GUARD_STORAGE_KEY);
    if (!raw) return { failures: 0, lockedUntilMs: 0 };
    const parsed = JSON.parse(raw) as Partial<LoginGuardState>;
    return {
      failures: typeof parsed.failures === 'number' ? parsed.failures : 0,
      lockedUntilMs: typeof parsed.lockedUntilMs === 'number' ? parsed.lockedUntilMs : 0,
    };
  } catch {
    return { failures: 0, lockedUntilMs: 0 };
  }
}

function writeLoginGuard(state: LoginGuardState): void {
  try {
    window.localStorage.setItem(LOGIN_GUARD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function clearLoginGuard(): void {
  try {
    window.localStorage.removeItem(LOGIN_GUARD_STORAGE_KEY);
  } catch {
    // ignore
  }
}

async function reportAuthAttempt(
  event: 'signin_failed' | 'signup_attempt',
  honeypot = ''
): Promise<{ rateLimited: boolean; message?: string }> {
  try {
    const res = await fetch('/api/auth/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, honeypot }),
    });
    if (res.status === 429) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      return { rateLimited: true, message: data.error };
    }
    return { rateLimited: false };
  } catch {
    return { rateLimited: false };
  }
}

function mapAuthError(err: unknown): AuthMessage {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { text: 'wrong email or password — check and try again', emoji: 'sweat-smile' };
    case 'auth/email-already-in-use':
      return { text: 'that email already has an account. try signing in instead!', emoji: 'sparkles' };
    case 'auth/weak-password':
      return {
        text: 'password needs 8+ characters with at least one letter and one number.',
        emoji: 'key',
      };
    case 'auth/invalid-email':
      return { text: 'that email does not look valid.', emoji: 'email' };
    case 'auth/popup-closed-by-user':
      return { text: 'google sign-in popup was closed before finishing.', emoji: 'sweat-smile' };
    case 'auth/operation-not-allowed':
      return {
        text: 'email/password sign-in needs to be enabled in your Firebase Console (Authentication → Sign-in method). Google sign-in is ready!',
        emoji: 'key',
      };
    case 'auth/too-many-requests':
      return { text: 'too many tries! wait a moment and try again.', emoji: 'warning' };
    default:
      return {
        text: err instanceof Error ? err.message : 'could not sign you in right now.',
        emoji: 'sweat-smile',
      };
  }
}

export const VerifyEmailScreen: React.FC = () => {
  const { user, sendVerificationEmail, reloadVerificationStatus, signOutUser } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [statusMsg, setStatusMsg] = useState<AuthMessage | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSec((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSec]);

  const handleContinue = async () => {
    setChecking(true);
    setStatusMsg(null);
    try {
      const ok = await reloadVerificationStatus();
      if (!ok) {
        setStatusMsg({
          text: 'not verified yet — open the verification link in your inbox (or spam folder), then tap continue.',
          emoji: 'envelope',
        });
      }
    } catch {
      setStatusMsg({
        text: 'could not check verification status right now. try again in a second.',
        emoji: 'warning',
      });
    } finally {
      setChecking(false);
    }
  };

  const handleResend = async () => {
    if (cooldownSec > 0 || resending) return;
    setResending(true);
    setStatusMsg(null);
    try {
      await sendVerificationEmail();
      setCooldownSec(VERIFY_RESEND_COOLDOWN_SEC);
      setStatusMsg({
        text: `verification link sent to ${user?.email || 'your email'} — check inbox & spam.`,
        emoji: 'envelope',
      });
    } catch (err) {
      const mapped = mapAuthError(err);
      setCooldownSec(VERIFY_RESEND_COOLDOWN_SEC);
      setStatusMsg(mapped);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="mb-6">
        <Logo size="md" />
      </div>

      <div className="neo-card w-full max-w-[480px] p-6 sm:p-8 bg-white space-y-5">
        <div className="space-y-2">
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
            <Emoji name="envelope" size={16} />
            <span>verify your email</span>
          </span>
          <h1 className="font-display text-[1.5rem] sm:text-[1.75rem] font-extrabold text-[#3F292B] leading-tight">
            check your inbox to unlock Unprocrastinate
          </h1>
          <p className="text-[0.9375rem] text-[#3F292B]/80 font-medium leading-relaxed">
            we sent a verification link to{' '}
            <strong className="font-extrabold text-[#670626] break-all">
              {user?.email || 'your email'}
            </strong>
            . click the link inside to confirm your account before accessing your workspace.
          </p>
        </div>

        {statusMsg && (
          <div
            role="status"
            className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] text-[0.875rem] font-bold flex items-center gap-2"
          >
            <Emoji name={statusMsg.emoji} size={20} />
            <span>{statusMsg.text}</span>
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleContinue()}
            className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-extrabold text-[1rem] py-3 px-5 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            <span>{checking ? 'checking...' : "i've verified — continue"}</span>
            {!checking && <Emoji name="check" size={18} />}
          </button>

          <button
            type="button"
            disabled={resending || cooldownSec > 0}
            onClick={() => void handleResend()}
            className="neo-btn w-full bg-[#CDBDFF] text-[#3F292B] font-bold text-[0.9375rem] py-2.5 px-5 cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            <Emoji name="envelope" size={18} />
            <span>
              {resending
                ? 'sending...'
                : cooldownSec > 0
                ? `resend available in ${cooldownSec}s`
                : 'resend verification email'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full min-h-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] text-[#3F292B] font-bold text-[0.875rem] py-2 px-4 cursor-pointer transition-colors"
          >
            use a different account / sign out
          </button>
        </div>
      </div>
    </div>
  );
};

export const GoogleAgeGateScreen: React.FC = () => {
  const { profile, completeGoogleAgeGate, rejectUnder18AuthUser, signOutUser } = useAuth();
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [ageTermsConfirmed, setAgeTermsConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<AuthMessage | null>(null);

  const yearOptions = useMemo(() => getBirthYearOptions(), []);
  const computedAge = useMemo(() => {
    if (!birthMonth || !birthYear) return null;
    return computeAgeBandFromMonthYear(Number(birthMonth), Number(birthYear));
  }, [birthMonth, birthYear]);

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!computedAge) {
      setErrorMsg({ text: 'pick your birth month and year first.', emoji: 'calendar' });
      return;
    }

    if (computedAge === 'under_18') {
      setSubmitting(true);
      await rejectUnder18AuthUser().catch(() => undefined);
      setSubmitting(false);
      return;
    }

    if (!ageTermsConfirmed) {
      setErrorMsg({
        text: 'please confirm you are 18 or older and agree to the Terms and Privacy Policy.',
        emoji: 'shield',
      });
      return;
    }

    setSubmitting(true);
    try {
      await completeGoogleAgeGate();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="mb-6">
        <Logo size="md" />
      </div>

      <div className="neo-card w-full max-w-[480px] p-6 sm:p-8 bg-white space-y-5">
        <form onSubmit={handleContinue} className="space-y-4" noValidate>
          <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
            <Emoji name="sparkles" size={16} />
            <span>18+ age check</span>
          </span>
          <h1 className="font-display text-[1.5rem] sm:text-[1.75rem] font-extrabold text-[#3F292B] leading-tight">
            {profile
              ? 'confirm you’re 18+ once to continue'
              : 'one quick check before we set up your space'}
          </h1>
          <p className="text-[0.9375rem] text-[#3F292B]/80 font-medium leading-relaxed">
            Unprocrastinate is for students aged 18+. We only store &ldquo;18+&rdquo; and the date
            you confirmed — never your birth month or year.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="google-birth-month"
                className="block text-[0.875rem] font-bold text-[#3F292B] mb-1.5"
              >
                birth month
              </label>
              <select
                id="google-birth-month"
                value={birthMonth}
                onChange={(e) => {
                  setBirthMonth(e.target.value);
                  setErrorMsg(null);
                }}
                className="neo-input w-full min-h-[48px] px-3 bg-white text-[#3F292B] text-[1rem] font-semibold"
              >
                <option value="">month...</option>
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={String(m.value)}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="google-birth-year"
                className="block text-[0.875rem] font-bold text-[#3F292B] mb-1.5"
              >
                birth year
              </label>
              <select
                id="google-birth-year"
                value={birthYear}
                onChange={(e) => {
                  setBirthYear(e.target.value);
                  setErrorMsg(null);
                }}
                className="neo-input w-full min-h-[48px] px-3 bg-white text-[#3F292B] text-[1rem] font-semibold"
              >
                <option value="">year...</option>
                {yearOptions.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {computedAge === 'under_18' && (
            <div
              role="status"
              className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] text-[0.9375rem] font-bold flex items-start gap-2.5"
            >
              <Emoji name="yellow-heart" size={20} />
              <span>{UNDER_18_FRIENDLY_MESSAGE}</span>
            </div>
          )}

          {computedAge !== 'under_18' && (
            <label
              htmlFor="gate-age-terms"
              className="flex items-start gap-3 p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0]/65 cursor-pointer min-h-[44px]"
            >
              <input
                id="gate-age-terms"
                type="checkbox"
                checked={ageTermsConfirmed}
                onChange={(e) => {
                  setAgeTermsConfirmed(e.target.checked);
                  setErrorMsg(null);
                }}
                className="mt-0.5 w-5 h-5 accent-[#670626] shrink-0 cursor-pointer"
              />
              <span className="text-[0.875rem] font-bold text-[#3F292B] leading-snug">
                I confirm I am 18 or older and agree to the{' '}
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate('/terms');
                  }}
                  className="underline text-[#670626]"
                >
                  Terms
                </a>{' '}
                and{' '}
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate('/privacy');
                  }}
                  className="underline text-[#670626]"
                >
                  Privacy Policy
                </a>
              </span>
            </label>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[#3F292B] text-[0.875rem] font-bold flex items-center gap-2"
            >
              <Emoji name={errorMsg.emoji} size={20} />
              <span>{errorMsg.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-extrabold text-[1rem] py-3 px-5 cursor-pointer disabled:opacity-60"
          >
            {submitting
              ? 'continuing...'
              : computedAge === 'under_18'
              ? 'close & sign out'
              : 'continue'}
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full min-h-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FFBDC5] text-[#3F292B] font-bold text-[0.875rem] py-2 px-4 cursor-pointer transition-colors"
          >
            use a different account / sign out
          </button>
        </form>
      </div>
    </div>
  );
};

export const Under18BlockedScreen: React.FC = () => {
  const { user, signOutUser, deleteAccount } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<AuthMessage | null>(null);

  const usesPasswordOnly =
    Boolean(user?.providerData.some((p) => p.providerId === 'password')) &&
    !user?.providerData.some((p) => p.providerId === 'google.com');

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (usesPasswordOnly && !password) {
      setErrorMsg({ text: 'enter your password to confirm deleting your account.', emoji: 'key' });
      return;
    }
    setDeleting(true);
    try {
      await deleteAccount(usesPasswordOnly ? password : undefined);
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="mb-6">
        <Logo size="md" />
      </div>

      <div className="neo-card w-full max-w-[480px] p-6 sm:p-8 bg-white space-y-5">
        <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1.5">
          <Emoji name="yellow-heart" size={16} />
          <span>18+ only</span>
        </span>
        <h1 className="font-display text-[1.5rem] sm:text-[1.75rem] font-extrabold text-[#3F292B] leading-tight">
          {UNDER_18_FRIENDLY_MESSAGE}
        </h1>
        <p className="text-[1rem] text-[#3F292B]/80 font-medium leading-relaxed">
          you can sign out or permanently delete this account and all saved data below.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[#3F292B] text-[0.875rem] font-bold flex items-center gap-2"
          >
            <Emoji name={errorMsg.emoji} size={20} />
            <span>{errorMsg.text}</span>
          </div>
        )}

        {!confirmOpen ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="neo-btn w-full bg-[#FFBDC5] text-[#3F292B] font-extrabold text-[1rem] py-3 px-5 cursor-pointer"
            >
              delete my account
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full min-h-[44px] rounded-[14px] border-2 border-[#3F292B] bg-[#3F292B] text-[#FFFDD0] font-bold text-[0.9375rem] py-2.5 px-4 cursor-pointer"
            >
              sign out
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleDelete}
            className="p-4 rounded-[16px] border-2 border-[#3F292B] bg-[#FFE9EC] space-y-3"
            noValidate
          >
            <p className="text-[0.875rem] font-extrabold text-[#670626]">
              this permanently erases your account and all stored data.
            </p>
            {usesPasswordOnly && (
              <div>
                <label
                  htmlFor="blocked-delete-pw"
                  className="block text-[0.875rem] font-bold text-[#3F292B] mb-1"
                >
                  confirm with your password
                </label>
                <input
                  id="blocked-delete-pw"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="neo-input w-full min-h-[46px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold"
                />
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="submit"
                disabled={deleting}
                className="flex-1 min-h-[44px] rounded-[14px] border-2 border-[#3F292B] bg-[#670626] text-[#FFFDD0] font-extrabold text-[0.9375rem] px-4 py-2 cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'deleting...' : 'confirm delete my account'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setConfirmOpen(false);
                  setPassword('');
                  setErrorMsg(null);
                }}
                className="min-h-[44px] rounded-[14px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.875rem] px-4 py-2 cursor-pointer"
              >
                cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export const AuthScreen: React.FC = () => {
  const {
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendResetEmail,
    under18Notice,
    dismissUnder18Notice,
  } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [ageTermsConfirmed, setAgeTermsConfirmed] = useState(false);
  const [adultConfirmed, setAdultConfirmed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ADULT_CONFIRM_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [under18Blocked, setUnder18Blocked] = useState(false);
  // Hidden bot-trap honeypot field (never filled by human users)
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<AuthMessage | null>(null);
  const [infoMsg, setInfoMsg] = useState<AuthMessage | null>(null);
  const [lockSeconds, setLockSeconds] = useState(() => {
    const g = readLoginGuard();
    return Math.max(0, Math.ceil((g.lockedUntilMs - Date.now()) / 1000));
  });

  const yearOptions = useMemo(() => getBirthYearOptions(), []);
  const computedAgeBand = useMemo(() => {
    if (!birthMonth || !birthYear) return null;
    return computeAgeBandFromMonthYear(Number(birthMonth), Number(birthYear));
  }, [birthMonth, birthYear]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = window.setInterval(() => {
      const g = readLoginGuard();
      const rem = Math.max(0, Math.ceil((g.lockedUntilMs - Date.now()) / 1000));
      setLockSeconds(rem);
    }, 1000);
    return () => window.clearInterval(t);
  }, [lockSeconds]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setUnder18Blocked(false);
    dismissUnder18Notice();
  };

  const rememberAdult = (on: boolean) => {
    setAdultConfirmed(on);
    try {
      window.localStorage.setItem(ADULT_CONFIRM_KEY, on ? '1' : '0');
    } catch {
      // ignore
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    dismissUnder18Notice();
    if (!adultConfirmed) {
      setErrorMsg({ text: 'tick “I am 18 or older” first — Unprocrastinate is for students 18+.', emoji: 'shield' });
      return;
    }
    setLoading(true);
    try {
      await signInWithGoogle();
      clearLoginGuard();
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    dismissUnder18Notice();

    if (honeypot.trim()) {
      void reportAuthAttempt('signup_attempt', honeypot);
      setErrorMsg({ text: 'could not complete request.', emoji: 'warning' });
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg({ text: 'drop your email first', emoji: 'email' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg({ text: 'that email does not look valid', emoji: 'email' });
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendResetEmail(email);
      } catch {
        // Intentionally swallow user-lookup errors so attackers cannot enumerate accounts
      } finally {
        setLoading(false);
        setInfoMsg({
          text: 'if an account exists, we sent a link',
          emoji: 'envelope',
        });
      }
      return;
    }

    if (mode === 'signup') {
      if (!name.trim()) {
        setErrorMsg({ text: 'tell us your name so we can hype you up properly', emoji: 'wave' });
        return;
      }
      if (!computedAgeBand) {
        setErrorMsg({ text: 'select your birth month and year to continue', emoji: 'calendar' });
        return;
      }
      if (computedAgeBand === 'under_18') {
        setUnder18Blocked(true);
        setErrorMsg({
          text: UNDER_18_FRIENDLY_MESSAGE,
          emoji: 'yellow-heart',
        });
        return;
      }
      if (!ageTermsConfirmed) {
        setErrorMsg({
          text: 'please confirm you are 18 or older and agree to the Terms and Privacy Policy',
          emoji: 'shield',
        });
        return;
      }
      const pwError = validatePasswordPolicy(password);
      if (pwError) {
        setErrorMsg({ text: pwError, emoji: 'key' });
        return;
      }
      const attemptRes = await reportAuthAttempt('signup_attempt', honeypot);
      if (attemptRes.rateLimited) {
        setErrorMsg({
          text: attemptRes.message || 'too many sign-up attempts. wait a bit before trying again.',
          emoji: 'warning',
        });
        return;
      }
    } else {
      const guard = readLoginGuard();
      const remaining = Math.ceil((guard.lockedUntilMs - Date.now()) / 1000);
      if (remaining > 0) {
        setLockSeconds(remaining);
        setErrorMsg({
          text: `too many failed sign-in attempts — wait ${remaining}s and try again.`,
          emoji: 'warning',
        });
        return;
      }
      if (!password) {
        setErrorMsg({ text: 'enter your password', emoji: 'key' });
        return;
      }
    }

    if (mode === 'signin' && !adultConfirmed) {
      setErrorMsg({ text: 'tick “I am 18 or older” first — Unprocrastinate is for students 18+.', emoji: 'shield' });
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        if (computedAgeBand !== '18+') return;
        await signUpWithEmail(name, email, password, '18+');
      } else {
        await signInWithEmail(email, password);
        clearLoginGuard();
        setLockSeconds(0);
      }
    } catch (err) {
      if (mode === 'signin') {
        const prev = readLoginGuard();
        const failures = prev.failures + 1;
        let cooldown = 0;
        if (failures >= 7) cooldown = 300;
        else if (failures === 6) cooldown = 60;
        else if (failures >= 5) cooldown = 30;
        const lockedUntilMs = cooldown > 0 ? Date.now() + cooldown * 1000 : 0;
        writeLoginGuard({ failures, lockedUntilMs });
        if (cooldown > 0) {
          setLockSeconds(cooldown);
        }
        const serverCheck = await reportAuthAttempt('signin_failed');
        if (serverCheck.rateLimited) {
          setErrorMsg({
            text: serverCheck.message || 'too many tries! wait a moment and try again.',
            emoji: 'warning',
          });
        } else if (cooldown > 0) {
          setErrorMsg({
            text: `too many failed attempts — please wait ${cooldown}s before trying again.`,
            emoji: 'warning',
          });
        } else {
          setErrorMsg(mapAuthError(err));
        }
      } else {
        setErrorMsg(mapAuthError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const renderFormContent = (compact: boolean) => (
    <>
      {mode !== 'reset' ? (
        <div
          className="bg-[#FEFFAF] border-2 border-[#3F292B] rounded-[16px] p-1 grid grid-cols-2 gap-1 mb-6"
          role="tablist"
          aria-label="authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`min-h-[44px] rounded-[12px] font-bold text-[0.875rem] transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'signin'
                ? 'bg-[#3F292B] text-[#FFFDD0]'
                : 'text-[#3F292B] hover:bg-[#3F292B]/10'
            }`}
          >
            sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => switchMode('signup')}
            className={`min-h-[44px] rounded-[12px] font-bold text-[0.875rem] transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'signup'
                ? 'bg-[#3F292B] text-[#FFFDD0]'
                : 'text-[#3F292B] hover:bg-[#3F292B]/10'
            }`}
          >
            create account
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => switchMode('signin')}
          className="inline-flex items-center gap-1.5 text-[0.875rem] font-bold text-[#670626] hover:underline mb-4 cursor-pointer min-h-[44px]"
        >
          ← back to sign in
        </button>
      )}

      <div className="mb-6">
        <h2 className="font-display text-[1.5rem] md:text-[1.75rem] font-bold text-[#3F292B] leading-tight inline-flex items-center gap-2">
          <span>
            {mode === 'signin' && 'welcome back'}
            {mode === 'signup' && 'join the club'}
            {mode === 'reset' && 'forgot your password?'}
          </span>
          <Emoji
            name={mode === 'signin' ? 'wave' : mode === 'signup' ? 'rocket' : 'sweat-smile'}
            size={26}
          />
        </h2>
        <p className="text-[1rem] text-[#3F292B]/75 mt-1.5 font-medium">
          {mode === 'signin' && 'your tasks missed you. (they did not do themselves.)'}
          {mode === 'signup' && 'your future self will thank you. probably.'}
          {mode === 'reset' && 'no stress. drop your email and we will send a reset link.'}
        </p>
      </div>

      {under18Notice && (
        <div
          role="status"
          className="mb-5 p-4 rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] text-[0.9375rem] font-bold flex items-start gap-2.5"
        >
          <Emoji name="yellow-heart" size={20} />
          <span className="flex-1">{UNDER_18_FRIENDLY_MESSAGE}</span>
        </div>
      )}

      {mode !== 'reset' && (
        <>
          <label
            htmlFor={`adult-confirm-${compact ? 'm' : 'd'}`}
            className={`mb-3 flex items-start gap-2.5 p-3 rounded-[14px] border-2 border-[#3F292B] cursor-pointer ${
              adultConfirmed ? 'bg-[#CAD183]/50' : 'bg-[#FEFFAF]'
            }`}
          >
            <input
              id={`adult-confirm-${compact ? 'm' : 'd'}`}
              type="checkbox"
              checked={adultConfirmed}
              onChange={(e) => {
                rememberAdult(e.target.checked);
                if (errorMsg?.emoji === 'shield') setErrorMsg(null);
              }}
              className="mt-0.5 w-5 h-5 accent-[#670626] shrink-0 cursor-pointer"
            />
            <span className="text-[0.875rem] font-bold text-[#3F292B] leading-snug">
              I am 18 or older
              <span className="block text-[0.75rem] font-medium text-[#3F292B]/70">
                Unprocrastinate is for students aged 18+. new accounts also confirm with birth month &amp; year.
              </span>
            </span>
          </label>
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full min-h-[46px] rounded-[14px] border-2 border-[#3F292B] bg-white hover:bg-[#FEFFAF] text-[#3F292B] font-bold text-[0.9375rem] px-4 py-2.5 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <span className="w-7 h-7 rounded-full bg-[#FEFFAF] border-2 border-[#3F292B] flex items-center justify-center font-extrabold text-[0.875rem]">
              G
            </span>
            <span>continue with Google</span>
          </button>

          <div className="flex items-center gap-3 my-5">
            <div className="h-[2px] bg-[#3F292B]/20 flex-1" />
            <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">or use email</span>
            <div className="h-[2px] bg-[#3F292B]/20 flex-1" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {/* Offscreen honeypot trap for automated bot sign-ups */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
        >
          <label htmlFor={`hp-website-${compact ? 'm' : 'd'}`}>website</label>
          <input
            id={`hp-website-${compact ? 'm' : 'd'}`}
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {mode === 'signup' && (
          <div>
            {!compact && (
              <label
                htmlFor="auth-name"
                className="inline-flex items-center gap-1.5 text-[0.875rem] font-bold text-[#3F292B] mb-1.5"
              >
                <span>name</span>
                <Emoji name="id" size={18} />
              </label>
            )}
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="your first name"
              maxLength={120}
              className="neo-input w-full min-h-[48px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold placeholder:text-[#3F292B]/65"
            />
          </div>
        )}

        <div>
          {!compact && (
            <label
              htmlFor="auth-email"
              className="inline-flex items-center gap-1.5 text-[0.875rem] font-bold text-[#3F292B] mb-1.5"
            >
              <span>email</span>
              <Emoji name="email" size={18} />
            </label>
          )}
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            maxLength={254}
            className="neo-input w-full min-h-[48px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold placeholder:text-[#3F292B]/65"
          />
        </div>

        {mode !== 'reset' && (
          <div>
            {!compact && (
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="auth-password"
                  className="inline-flex items-center gap-1.5 text-[0.875rem] font-bold text-[#3F292B]"
                >
                  <span>password</span>
                  <Emoji name="key" size={18} />
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="inline-flex items-center gap-1 text-[0.875rem] font-bold text-[#670626] underline cursor-pointer"
                  >
                    <span>forgot it?</span>
                    <Emoji name="sweat-smile" size={16} />
                  </button>
                )}
              </div>
            )}
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={compact ? 'password' : '••••••••'}
              maxLength={128}
              className="neo-input w-full min-h-[48px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold placeholder:text-[#3F292B]/65"
            />
            {mode === 'signup' && (
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-1.5">
                at least 8 characters, with a letter and a number
              </p>
            )}
            {compact && mode === 'signin' && (
              <div className="flex justify-end mt-1.5">
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="inline-flex items-center gap-1 text-[0.875rem] font-bold text-[#670626] underline cursor-pointer min-h-[36px] px-1"
                >
                  <span>forgot it?</span>
                  <Emoji name="sweat-smile" size={16} />
                </button>
              </div>
            )}
          </div>
        )}

        {mode === 'signup' && (
          <div className="space-y-3 pt-1">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[0.875rem] font-bold text-[#3F292B] mb-1.5">
                <span>birth month &amp; year</span>
                <Emoji name="calendar" size={18} />
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  aria-label="birth month"
                  value={birthMonth}
                  onChange={(e) => {
                    setBirthMonth(e.target.value);
                    setUnder18Blocked(false);
                  }}
                  className="neo-input w-full min-h-[48px] px-3 bg-white text-[#3F292B] text-[0.9375rem] font-semibold"
                >
                  <option value="">month...</option>
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.value} value={String(m.value)}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="birth year"
                  value={birthYear}
                  onChange={(e) => {
                    setBirthYear(e.target.value);
                    setUnder18Blocked(false);
                  }}
                  className="neo-input w-full min-h-[48px] px-3 bg-white text-[#3F292B] text-[0.9375rem] font-semibold"
                >
                  <option value="">year...</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 mt-1">
                used once to check you’re 18+ — we only save &ldquo;18+&rdquo; and the date, never your birth date
              </p>
            </div>

            {(computedAgeBand === 'under_18' || under18Blocked) && (
              <div
                role="status"
                className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] text-[#3F292B] text-[0.875rem] font-bold flex items-start gap-2"
              >
                <Emoji name="yellow-heart" size={20} />
                <span>{UNDER_18_FRIENDLY_MESSAGE}</span>
              </div>
            )}

            <label
              htmlFor={`signup-age-terms-${compact ? 'm' : 'd'}`}
              className="flex items-start gap-3 p-3 rounded-[14px] border-2 border-[#3F292B] bg-[#FFFDD0]/65 cursor-pointer min-h-[44px]"
            >
              <input
                id={`signup-age-terms-${compact ? 'm' : 'd'}`}
                type="checkbox"
                checked={ageTermsConfirmed}
                onChange={(e) => {
                  setAgeTermsConfirmed(e.target.checked);
                  if (errorMsg?.emoji === 'shield') setErrorMsg(null);
                }}
                className="mt-0.5 w-5 h-5 accent-[#670626] shrink-0 cursor-pointer"
              />
              <span className="text-[0.875rem] font-bold text-[#3F292B] leading-snug">
                I confirm I am 18 or older and agree to the{' '}
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate('/terms');
                  }}
                  className="underline text-[#670626]"
                >
                  Terms
                </a>{' '}
                and{' '}
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate('/privacy');
                  }}
                  className="underline text-[#670626]"
                >
                  Privacy Policy
                </a>
              </span>
            </label>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#FFBDC5] text-[#3F292B] text-[0.875rem] font-bold flex items-center gap-2"
          >
            <Emoji name={errorMsg.emoji} size={20} />
            <span>{errorMsg.text}</span>
          </div>
        )}

        {infoMsg && (
          <div
            role="status"
            className="p-3.5 rounded-[14px] border-2 border-[#3F292B] bg-[#CAD183] text-[#3F292B] text-[0.875rem] font-bold flex items-center gap-2"
          >
            <Emoji name={infoMsg.emoji} size={20} />
            <span>{infoMsg.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || (mode === 'signin' && lockSeconds > 0)}
          className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-extrabold text-[1rem] py-3 px-5 cursor-pointer disabled:opacity-60 mt-1 inline-flex items-center justify-center gap-2"
        >
          <span>
            {loading
              ? 'loading...'
              : mode === 'signin' && lockSeconds > 0
              ? `try again in ${lockSeconds}s`
              : mode === 'signin'
              ? 'sign in'
              : mode === 'signup'
              ? 'create account'
              : 'send reset link'}
          </span>
          {!loading && !(mode === 'signin' && lockSeconds > 0) && (
            <Emoji name={mode === 'reset' ? 'envelope' : 'rocket'} size={20} />
          )}
        </button>
      </form>

      <p className="text-[0.875rem] text-center text-[#3F292B]/80 mt-5">
        by continuing you agree to the{' '}
        <a
          href="/terms"
          onClick={(e) => {
            e.preventDefault();
            navigate('/terms');
          }}
          className="underline font-bold text-[#670626] cursor-pointer"
        >
          terms
        </a>{' '}
        and{' '}
        <a
          href="/privacy"
          onClick={(e) => {
            e.preventDefault();
            navigate('/privacy');
          }}
          className="underline font-bold text-[#670626] cursor-pointer"
        >
          privacy policy
        </a>
      </p>

      <div className="mt-4 flex justify-center">
        <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-4 py-1.5 inline-flex items-center gap-1.5">
          <Emoji name="lock" size={16} />
          <span>secured by Firebase Authentication</span>
        </span>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B]">
      {/* Desktop Split Screen (>=768px) */}
      <div className="hidden md:grid md:grid-cols-2 min-h-screen">
        {/* Left Claret Hero */}
        <section className="bg-[#670626] text-[#FFFDD0] p-10 lg:p-14 flex flex-col justify-between border-r-2 border-[#3F292B]">
          <div>
            <Logo size="lg" wordmarkColor="#FFFDD0" />
            <div className="mt-10 max-w-lg">
              <h1 className="font-display text-[2.5rem] lg:text-[3.25rem] font-extrabold leading-[1.06] tracking-[-0.02em]">
                <span className="block text-[#FFFDD0]">stop scrolling.</span>
                <span className="inline-flex items-center gap-3 text-[#FFBDC5]">
                  <span>start doing.</span>
                  <Emoji name="sparkles" size={40} />
                </span>
              </h1>
              <p className="mt-5 text-[1.0625rem] text-[#FFFDD0]/90 font-medium leading-relaxed max-w-md inline-flex flex-wrap items-center gap-1.5">
                <span>
                  your to-dos, habits, exams, hackathons and an AI sidekick, all in one very
                  aesthetic place.
                </span>
                <Emoji name="books" size={20} />
                <Emoji name="fire" size={20} />
              </p>
            </div>

            {/* Tilted Sticker Cards */}
            <div className="mt-10 space-y-4 max-w-md">
              <div className="flex flex-wrap items-center gap-3.5">
                <div className="bg-[#CDBDFF] text-[#3F292B] border-2 border-[#3F292B] rounded-[18px] px-4 py-2.5 shadow-[4px_4px_0_#3F292B] font-bold text-[0.875rem] -rotate-2 inline-flex items-center gap-2">
                  <Emoji name="check" size={18} />
                  <span className="line-through">submit DBMS assignment</span>
                </div>
                <div className="bg-[#FFBDC5] text-[#3F292B] border-2 border-[#3F292B] rounded-[18px] px-4 py-2.5 shadow-[4px_4px_0_#3F292B] font-bold text-[0.875rem] rotate-2 inline-flex items-center gap-2">
                  <Emoji name="fire" size={18} />
                  <span>21-day streak</span>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 bg-[#FEFFAF] text-[#3F292B] border-2 border-[#3F292B] rounded-[18px] px-4 py-2.5 shadow-[4px_4px_0_#3F292B] font-bold text-[0.875rem] -rotate-1">
                <Emoji name="scroll" size={18} />
                <span>your monthly lore drop is here</span>
              </div>

              <div>
                <div className="inline-flex items-center gap-2 bg-[#9ABCD7] text-[#3F292B] border-2 border-[#3F292B] rounded-[18px] px-4 py-2.5 shadow-[4px_4px_0_#3F292B] font-bold text-[0.875rem] rotate-1">
                  <Emoji name="robot" size={18} />
                  <span>sidekick: you got this, bestie</span>
                </div>
              </div>

              <div>
                <div className="inline-flex items-center gap-2 bg-[#CAD183] text-[#3F292B] border-2 border-[#3F292B] rounded-[18px] px-4 py-2.5 shadow-[4px_4px_0_#3F292B] font-mono-label font-medium text-[0.875rem] -rotate-1">
                  <Emoji name="stopwatch" size={18} />
                  <span>25:00 · locked in</span>
                </div>
              </div>
            </div>
          </div>

          <p className="font-mono-label text-[0.875rem] text-[#FFFDD0]/85 mt-8 inline-flex items-center gap-1.5">
            <span>made for students who mean to start &quot;in 5 minutes&quot;</span>
            <Emoji name="skull" size={18} />
          </p>
        </section>

        {/* Right Cream Auth Card */}
        <section className="relative flex items-center justify-center p-8 lg:p-12 overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute top-10 right-12 select-none pointer-events-none"
          >
            <Emoji name="sparkles" size={36} />
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-10 left-12 select-none pointer-events-none"
          >
            <Emoji name="books" size={36} />
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-16 right-12 select-none pointer-events-none"
          >
            <Emoji name="target" size={36} />
          </span>

          <div className="neo-card w-full max-w-[460px] p-6 sm:p-8 relative z-10">
            {renderFormContent(false)}
          </div>
        </section>
      </div>

      {/* Mobile Compact Header + Form (<768px) */}
      <div className="md:hidden min-h-screen flex flex-col">
        <header className="bg-[#670626] text-[#FFFDD0] px-5 pt-6 pb-7 rounded-b-[24px] border-b-2 border-[#3F292B]">
          <Logo size="md" wordmarkColor="#FFFDD0" />
          <h1 className="font-display mt-5 text-[2rem] font-extrabold leading-[1.06] tracking-[-0.02em]">
            <span className="block text-[#FFFDD0]">stop scrolling.</span>
            <span className="inline-flex items-center gap-2 text-[#FFBDC5]">
              <span>start doing.</span>
              <Emoji name="sparkles" size={28} />
            </span>
          </h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1">
              <Emoji name="check" size={15} />
              <span>task done</span>
            </span>
            <span className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1">
              <Emoji name="fire" size={15} />
              <span>21-day streak</span>
            </span>
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1 inline-flex items-center gap-1">
              <Emoji name="scroll" size={15} />
              <span>lore drop</span>
            </span>
          </div>
        </header>

        <main className="flex-1 px-5 py-6 max-w-md w-full mx-auto">
          {renderFormContent(true)}
        </main>
      </div>
    </div>
  );
};

export default AuthScreen;
