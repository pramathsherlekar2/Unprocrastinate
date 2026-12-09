/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogoIcon } from './components/Logo';
import { CookieConsentBanner } from './features/analytics/CookieConsentBanner';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { trackEvent } from './lib/analytics';
import { applyRouteMeta, usePathname } from './lib/router';

const AuthScreen = lazy(() =>
  import('./features/auth/AuthScreen').then((m) => ({ default: m.AuthScreen }))
);
const VerifyEmailScreen = lazy(() =>
  import('./features/auth/AuthScreen').then((m) => ({ default: m.VerifyEmailScreen }))
);
const GoogleAgeGateScreen = lazy(() =>
  import('./features/auth/AuthScreen').then((m) => ({ default: m.GoogleAgeGateScreen }))
);
const Under18BlockedScreen = lazy(() =>
  import('./features/auth/AuthScreen').then((m) => ({ default: m.Under18BlockedScreen }))
);
import { UpdateWatcher } from './components/UpdateWatcher';
const AppShell = lazy(() =>
  import('./features/shell/AppShell').then((m) => ({ default: m.AppShell }))
);
const PrivacyPolicyView = lazy(() => import('./features/legal/PrivacyPolicyView'));
const TermsView = lazy(() => import('./features/legal/TermsView'));
const NotFoundView = lazy(() => import('./features/legal/NotFoundView'));

function FullscreenLoader({ label = 'loading your workspace...' }: { label?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), 15_000);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots flex flex-col items-center justify-center gap-3 p-6 text-center">
      <LogoIcon className="w-14 h-14 animate-bounce" />
      <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
        {label}
      </p>
      {slow && (
        <div className="space-y-2 max-w-sm">
          <p className="text-[0.875rem] font-medium text-[#3F292B]/80">
            this is taking longer than usual. check your connection, or refresh to try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="neo-btn bg-[#3F292B] text-[#FFFDD0] px-4 py-2 text-[0.875rem] font-bold cursor-pointer"
          >
            refresh
          </button>
        </div>
      )}
    </div>
  );
}

function ProfileLoadErrorScreen({
  message,
  onRetry,
  onSignOut,
}: {
  message: string;
  onRetry: () => void;
  onSignOut: () => Promise<void>;
}) {
  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] flex items-center justify-center p-6">
      <div className="neo-card max-w-md w-full p-7 text-center space-y-4">
        <LogoIcon className="w-12 h-12 mx-auto" />
        <h1 className="font-display text-[1.375rem] font-extrabold">
          couldn&apos;t open your workspace
        </h1>
        <p className="text-[0.9375rem] font-medium text-[#3F292B]/85 break-words">{message}</p>
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="neo-btn bg-[#670626] text-[#FFFDD0] px-5 py-2.5 font-extrabold text-[0.875rem] cursor-pointer flex-1"
          >
            try again
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="neo-btn bg-white text-[#3F292B] px-5 py-2.5 font-extrabold text-[0.875rem] cursor-pointer"
          >
            sign out
          </button>
        </div>
      </div>
    </div>
  );
}

function RootRouter() {
  const {
    user,
    profile,
    profileLoaded,
    profileError,
    retryProfileLoad,
    authReady,
    isEmailVerified,
    needsAgeGate,
    isBlockedUnder18Account,
    signOutUser,
  } = useAuth();
  const pathname = usePathname();
  const meta = applyRouteMeta(pathname);

  useEffect(() => {
    void trackEvent('page_view');
  }, [pathname]);

  if (meta.route === 'privacy') {
    return (
      <Suspense fallback={<FullscreenLoader label="loading privacy policy..." />}>
        <PrivacyPolicyView />
      </Suspense>
    );
  }

  if (meta.route === 'terms') {
    return (
      <Suspense fallback={<FullscreenLoader label="loading terms..." />}>
        <TermsView />
      </Suspense>
    );
  }

  if (meta.route === 'not-found') {
    return (
      <Suspense fallback={<FullscreenLoader label="loading page..." />}>
        <NotFoundView />
      </Suspense>
    );
  }

  if (!authReady) {
    return <FullscreenLoader />;
  }

  return (
    <Suspense fallback={<FullscreenLoader />}>
      {!user ? (
        <AuthScreen />
      ) : !isEmailVerified ? (
        <VerifyEmailScreen />
      ) : !profileLoaded ? (
        <FullscreenLoader />
      ) : profileError && !profile ? (
        <ProfileLoadErrorScreen
          message={profileError}
          onRetry={retryProfileLoad}
          onSignOut={signOutUser}
        />
      ) : isBlockedUnder18Account ? (
        <Under18BlockedScreen />
      ) : needsAgeGate || (profile !== null && profile.ageBand !== '18+') ? (
        <GoogleAgeGateScreen />
      ) : (
        <AppShell />
      )}
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RootRouter />
        <CookieConsentBanner />
        <UpdateWatcher />
      </AuthProvider>
    </ErrorBoundary>
  );
}
