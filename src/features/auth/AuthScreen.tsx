import React, { useState } from 'react';
import { Logo } from '../../components/Logo';
import { useAuth } from './AuthContext';

type AuthMode = 'signin' | 'signup' | 'reset';

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'wrong email or password — check and try again 😅';
    case 'auth/email-already-in-use':
      return 'that email already has an account. try signing in instead!';
    case 'auth/weak-password':
      return 'password needs at least 6 characters.';
    case 'auth/invalid-email':
      return 'that email does not look valid.';
    case 'auth/popup-closed-by-user':
      return 'google sign-in popup was closed before finishing.';
    case 'auth/operation-not-allowed':
      return 'email/password sign-in needs to be enabled in your Firebase Console (Authentication → Sign-in method). Google sign-in is ready!';
    case 'auth/too-many-requests':
      return 'too many tries! wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'could not sign you in right now.';
  }
}

export const AuthScreen: React.FC = () => {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendResetEmail } = useAuth();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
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
      setErrorMsg('drop your email first 📧');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await sendResetEmail(email);
        setInfoMsg('password reset email sent! check your inbox (and spam) ✉️');
      } catch (err) {
        setErrorMsg(mapAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'signup' && !name.trim()) {
      setErrorMsg('tell us your name so we can hype you up properly 👋');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('password needs at least 6 characters 🔑');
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
          className="bg-[#FEFFAF] border-[2.5px] border-[#3F292B] rounded-2xl p-1 grid grid-cols-2 gap-1 mb-5"
          role="tablist"
          aria-label="authentication mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => switchMode('signin')}
            className={`min-h-[44px] rounded-xl font-bold text-sm transition-colors cursor-pointer whitespace-nowrap ${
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
            className={`min-h-[44px] rounded-xl font-bold text-sm transition-colors cursor-pointer whitespace-nowrap ${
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
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#670626] hover:underline mb-4 cursor-pointer min-h-[44px]"
        >
          ← back to sign in
        </button>
      )}

      <div className="mb-5">
        <h2 className="text-2xl md:text-[28px] font-extrabold text-[#3F292B] leading-tight">
          {mode === 'signin' && 'welcome back 👋'}
          {mode === 'signup' && 'join the club 🚀'}
          {mode === 'reset' && 'forgot your password? 😅'}
        </h2>
        <p className="text-sm text-[#3F292B]/75 mt-1 font-semibold">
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
            className="neo-btn w-full bg-white text-[#3F292B] font-bold text-sm px-4 py-3 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
          >
            <span className="w-7 h-7 rounded-full bg-[#FEFFAF] border-2 border-[#3F292B] flex items-center justify-center font-extrabold text-sm">
              G
            </span>
            <span>continue with Google</span>
          </button>

          <div className="flex items-center gap-3 my-4">
            <div className="h-[1.5px] bg-[#3F292B]/20 flex-1" />
            <span className="font-mono-label text-[11px] text-[#3F292B]/70">or use email</span>
            <div className="h-[1.5px] bg-[#3F292B]/20 flex-1" />
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
        {mode === 'signup' && (
          <div>
            {!compact && (
              <label
                htmlFor="auth-name"
                className="block text-xs font-bold text-[#3F292B] mb-1.5"
              >
                name 🪪
              </label>
            )}
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={compact ? '🪪 your name' : 'your first name'}
              maxLength={120}
              className="w-full min-h-[46px] px-4 rounded-2xl border-[2.5px] border-[#3F292B] bg-white text-[#3F292B] text-sm font-semibold placeholder:text-[#3F292B]/45"
            />
          </div>
        )}

        <div>
          {!compact && (
            <label
              htmlFor="auth-email"
              className="block text-xs font-bold text-[#3F292B] mb-1.5"
            >
              email 📧
            </label>
          )}
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={compact ? '📧 you@college.edu' : 'you@college.edu'}
            className="w-full min-h-[46px] px-4 rounded-2xl border-[2.5px] border-[#3F292B] bg-white text-[#3F292B] text-sm font-semibold placeholder:text-[#3F292B]/45"
          />
        </div>

        {mode !== 'reset' && (
          <div>
            {!compact && (
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="auth-password" className="text-xs font-bold text-[#3F292B]">
                  password 🔑
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-xs font-bold text-[#670626] underline cursor-pointer"
                  >
                    forgot it? 😅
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
              placeholder={compact ? '🔑 password' : '••••••••'}
              className="w-full min-h-[46px] px-4 rounded-2xl border-[2.5px] border-[#3F292B] bg-white text-[#3F292B] text-sm font-semibold placeholder:text-[#3F292B]/45"
            />
            {compact && mode === 'signin' && (
              <div className="flex justify-end mt-1.5">
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-xs font-bold text-[#670626] underline cursor-pointer min-h-[36px] px-1"
                >
                  forgot it? 😅
                </button>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-2xl border-2 border-[#3F292B] bg-[#FFBDC5] text-[#3F292B] text-xs font-bold"
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div
            role="status"
            className="p-3 rounded-2xl border-2 border-[#3F292B] bg-[#CAD183] text-[#3F292B] text-xs font-bold"
          >
            {infoMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-extrabold text-base py-3 px-5 cursor-pointer disabled:opacity-60 mt-1"
        >
          {loading
            ? 'loading...'
            : mode === 'signin'
            ? 'sign in 🚀'
            : mode === 'signup'
            ? 'create account 🚀'
            : 'send reset link ✉️'}
        </button>
      </form>

      <p className="text-[11px] text-center text-[#3F292B]/70 mt-4">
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
          <span>🔒</span>
          <span>secured by Firebase Authentication</span>
        </span>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#FFFDD0] text-[#3F292B]">
      {/* Desktop Split Screen (>=768px) */}
      <div className="hidden md:grid md:grid-cols-2 min-h-screen">
        {/* Left Claret Hero */}
        <section className="bg-[#670626] text-[#FFFDD0] p-10 lg:p-14 flex flex-col justify-between border-r-[3px] border-[#3F292B]">
          <div>
            <Logo size="lg" wordmarkColor="#FFFDD0" />
            <div className="mt-10 max-w-lg">
              <h1 className="text-5xl lg:text-[56px] font-extrabold leading-[1.03] tracking-[-0.04em]">
                <span className="block text-[#FFFDD0]">stop scrolling.</span>
                <span className="block text-[#FFBDC5]">start doing. ✨</span>
              </h1>
              <p className="mt-4 text-base lg:text-lg text-[#FFFDD0]/90 font-semibold leading-snug max-w-md">
                your to-dos, habits, exams, hackathons and an AI sidekick, all in one very
                aesthetic place. 📚🔥
              </p>
            </div>

            {/* Tilted Sticker Cards matching mockup 01 */}
            <div className="mt-10 space-y-3.5 max-w-md">
              <div className="flex flex-wrap items-center gap-3.5">
                <div
                  className="bg-[#CDBDFF] text-[#3F292B] border-[3px] border-[#3F292B] rounded-2xl px-4 py-2.5 shadow-[5px_5px_0_#3F292B] font-bold text-sm -rotate-2"
                >
                  ✅ <span className="line-through">submit DBMS assignment</span>
                </div>
                <div
                  className="bg-[#FFBDC5] text-[#3F292B] border-[3px] border-[#3F292B] rounded-2xl px-4 py-2.5 shadow-[5px_5px_0_#3F292B] font-bold text-sm rotate-2"
                >
                  🔥 21-day streak
                </div>
              </div>

              <div
                className="inline-block bg-[#FEFFAF] text-[#3F292B] border-[3px] border-[#3F292B] rounded-2xl px-4 py-2.5 shadow-[5px_5px_0_#3F292B] font-bold text-sm -rotate-1"
              >
                📜 your monthly lore drop is here
              </div>

              <div>
                <div
                  className="inline-block bg-[#9ABCD7] text-[#3F292B] border-[3px] border-[#3F292B] rounded-2xl px-4 py-2.5 shadow-[5px_5px_0_#3F292B] font-bold text-sm rotate-1"
                >
                  🤖 sidekick: you got this, bestie
                </div>
              </div>

              <div>
                <div
                  className="inline-block bg-[#CAD183] text-[#3F292B] border-[3px] border-[#3F292B] rounded-2xl px-4 py-2.5 shadow-[5px_5px_0_#3F292B] font-mono-label font-bold text-sm -rotate-1"
                >
                  ⏱️ 25:00 · locked in
                </div>
              </div>
            </div>
          </div>

          <p className="font-mono-label text-xs text-[#FFFDD0]/80 mt-8">
            made for students who mean to start &quot;in 5 minutes&quot; 💀
          </p>
        </section>

        {/* Right Cream Auth Card */}
        <section className="relative bg-[#FFFDD0] flex items-center justify-center p-8 lg:p-12 overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute top-10 right-12 text-3xl select-none pointer-events-none"
          >
            ✨
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-10 left-12 text-3xl select-none pointer-events-none"
          >
            📚
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-16 right-12 text-3xl select-none pointer-events-none"
          >
            🎯
          </span>

          <div className="neo-card w-full max-w-[440px] p-8 relative z-10">
            {renderFormContent(false)}
          </div>
        </section>
      </div>

      {/* Mobile Compact Header + Form (<768px) */}
      <div className="md:hidden min-h-screen flex flex-col bg-[#FFFDD0]">
        <header className="bg-[#670626] text-[#FFFDD0] px-5 pt-6 pb-7 rounded-b-[28px] border-b-[3px] border-[#3F292B]">
          <Logo size="md" wordmarkColor="#FFFDD0" />
          <h1 className="mt-5 text-[34px] font-extrabold leading-[1.03] tracking-[-0.04em]">
            <span className="block text-[#FFFDD0]">stop scrolling.</span>
            <span className="block text-[#FFBDC5]">start doing. ✨</span>
          </h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-1">✅ task done</span>
            <span className="neo-pill bg-[#FFBDC5] text-[#3F292B] px-3 py-1">🔥 21-day streak</span>
            <span className="neo-pill bg-[#FEFFAF] text-[#3F292B] px-3 py-1">📜 lore drop</span>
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
            className="neo-card max-w-md w-full p-6 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold">
                {legalModal === 'terms' ? 'terms of use 📜' : 'privacy policy 🔒'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl border-2 border-[#3F292B] bg-[#FEFFAF] font-bold cursor-pointer"
                aria-label="close modal"
              >
                ✕
              </button>
            </div>
            <p className="text-sm text-[#3F292B]/85 leading-relaxed">
              {legalModal === 'terms'
                ? 'unprocrastinate stores your personal tasks and study records privately under your authenticated account. Be kind, keep your account credentials safe, and crush your deadlines.'
                : 'Your tasks, profile, and timestamps live privately inside your own Firebase Firestore path (users/{uid}/...) protected by strict uid-only security rules. Nobody else can read or modify your data.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="neo-btn w-full bg-[#670626] text-[#FFFDD0] font-bold text-sm py-2.5 cursor-pointer"
            >
              got it ✨
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
