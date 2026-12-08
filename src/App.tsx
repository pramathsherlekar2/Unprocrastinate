/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect } from 'react';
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
const AppShell = lazy(() =>
  import('./features/shell/AppShell').then((m) => ({ default: m.AppShell }))
);
const PrivacyPolicyView = lazy(() => import('./features/legal/PrivacyPolicyView'));
const TermsView = lazy(() => import('./features/legal/TermsView'));
const NotFoundView = lazy(() => import('./features/legal/NotFoundView'));

function FullscreenLoader({ label = 'loading your workspace...' }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots flex flex-col items-center justify-center gap-3 p-6">
      <LogoIcon className="w-14 h-14 animate-bounce" />
      <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
        {label}
      </p>
    </div>
  );
}

function RootRouter() {
  const {
    user,
    profile,
    profileLoaded,
    authReady,
    isEmailVerified,
    needsAgeGate,
    isBlockedUnder18Account,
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
      ) : isBlockedUnder18Account ? (
        <Under18BlockedScreen />
      ) : needsAgeGate || profile?.ageBand !== '18+' ? (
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
      </AuthProvider>
    </ErrorBoundary>
  );
}
