/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ErrorBoundary } from './components/ErrorBoundary';
import { LogoIcon } from './components/Logo';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { AuthScreen } from './features/auth/AuthScreen';
import { AppShell } from './features/shell/AppShell';

function RootRouter() {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots flex flex-col items-center justify-center gap-3 p-6">
        <LogoIcon className="w-14 h-14 animate-bounce" />
        <p className="font-mono-label text-[0.875rem] font-medium text-[#3F292B]">
          loading your workspace...
        </p>
      </div>
    );
  }

  return user ? <AppShell /> : <AuthScreen />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RootRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
