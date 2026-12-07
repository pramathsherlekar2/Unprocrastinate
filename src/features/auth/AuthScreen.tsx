import React, { useState } from 'react';
import { Emoji, type EmojiName } from '../../components/Emoji';
import { Logo } from '../../components/Logo';
import { useAuth } from './AuthContext';

type AuthMode = 'signin' | 'signup' | 'reset';

interface AuthMessage {
  text: string;
  emoji: EmojiName;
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
      return { text: 'password needs at least 6 characters.', emoji: 'key' };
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

export const AuthScreen: React.FC = () => {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendResetEmail } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<AuthMessage | null>(null);
  const [infoMsg, setInfoMsg] = useState<AuthMessage | null>(null);
  const [legalModal, setLegalModal] = useState<'terms' | 'privacy' | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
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

    if (!email.trim()) {
      setErrorMsg({ text: 'drop your email first', emoji: 'email' });
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendResetEmail(email);
        setInfoMsg({
          text: 'password reset email sent! check your inbox (and spam)',
          emoji: 'envelope',
        });
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'signup' && !name.trim()) {
      setErrorMsg({ text: 'tell us your name so we can hype you up properly', emoji: 'wave' });
      return;
    }

    if (password.length < 6) {
      setErrorMsg({ text: 'password needs at least 6 characters', emoji: 'key' });
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(name, email, password);
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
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

      {mode !== 'reset' && (
        <>
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="neo-btn w-full bg-white text-[#3F292B] font-bold text-[1rem] px-4 py-3 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
          >
            <span className="w-7 h-7 rounded-full bg-[#FEFFAF] border-2 border-[#3F292B] flex items-center justify-center font-extrabold text-[0.875rem]">
              G
            </span>
            <span>continue with Google</span>
          </button>

          <div className="flex items-center gap-3 my-5">
            <div className="h-[2px] bg-[#3F292B]/15 flex-1" />
            <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/70">or use email</span>
            <div className="h-[2px] bg-[#3F292B]/15 flex-1" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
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
              className="neo-input w-full min-h-[48px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold placeholder:text-[#3F292B]/45"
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
            className="neo-input w-full min-h-[48px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold placeholder:text-[#3F292B]/45"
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
              className="neo-input w-full min-h-[48px] px-4 bg-white text-[#3F292B] text-[1rem] font-semibold placeholder:text-[#3F292B]/45"
            />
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
          disabled={loading}
          className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-extrabold text-[1rem] py-3 px-5 cursor-pointer disabled:opacity-60 mt-1 inline-flex items-center justify-center gap-2"
        >
          <span>
            {loading
              ? 'loading...'
              : mode === 'signin'
              ? 'sign in'
              : mode === 'signup'
              ? 'create account'
              : 'send reset link'}
          </span>
          {!loading && <Emoji name={mode === 'reset' ? 'envelope' : 'rocket'} size={20} />}
        </button>
      </form>

      <p className="text-[0.875rem] text-center text-[#3F292B]/75 mt-5">
        by continuing you agree to the{' '}
        <button
          type="button"
          onClick={() => setLegalModal('terms')}
          className="underline font-bold text-[#670626] cursor-pointer"
        >
          terms
        </button>{' '}
        and{' '}
        <button
          type="button"
          onClick={() => setLegalModal('privacy')}
          className="underline font-bold text-[#670626] cursor-pointer"
        >
          privacy policy
        </button>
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

      {/* Terms / Privacy Info Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-[#3F292B]/50 flex items-center justify-center p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="neo-card max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[1.25rem] font-bold inline-flex items-center gap-2">
                <span>{legalModal === 'terms' ? 'terms of use' : 'privacy policy'}</span>
                <Emoji name={legalModal === 'terms' ? 'scroll' : 'lock'} size={22} />
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-[14px] border-2 border-[#3F292B] bg-[#FEFFAF] font-bold cursor-pointer"
                aria-label="close modal"
              >
                ✕
              </button>
            </div>
            <p className="text-[1rem] text-[#3F292B]/85 leading-relaxed">
              {legalModal === 'terms'
                ? 'Unprocrastinate stores your personal tasks and study records privately under your authenticated account. Be kind, keep your account credentials safe, and crush your deadlines.'
                : 'Your tasks, profile, and timestamps live privately inside your own Firebase Firestore path (users/{uid}/...) protected by strict uid-only security rules. Nobody else can read or modify your data.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-bold text-[1rem] py-2.5 cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <span>got it</span>
              <Emoji name="sparkles" size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
