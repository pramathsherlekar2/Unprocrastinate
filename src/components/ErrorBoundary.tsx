import React from 'react';
import { isQuotaExceededError, QUOTA_EXCEEDED_MESSAGE } from '../lib/firebase';
import { Emoji } from './Emoji';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'something went sideways.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        display = parsed.error;
      }
    } catch {
      // keep raw message
    }
    if (isQuotaExceededError(display) || isQuotaExceededError(error)) {
      display = QUOTA_EXCEEDED_MESSAGE;
    }
    return { hasError: true, message: display };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFDD0] bg-cream-dots text-[#3F292B] flex items-center justify-center p-6">
          <div className="neo-card max-w-md w-full p-7 text-center space-y-4">
            <div className="flex justify-center">
              <Emoji name="melting-face" size={64} />
            </div>
            <h1 className="font-display text-[1.5rem] font-extrabold">whoops, small hiccup</h1>
            <p className="text-[0.875rem] text-[#3F292B]/80 break-words font-mono-label">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-3 font-extrabold text-[0.9375rem] cursor-pointer w-full inline-flex items-center justify-center gap-2"
            >
              <span>reload app</span>
              <Emoji name="refresh" size={18} />
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
