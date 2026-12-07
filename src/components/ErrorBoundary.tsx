import React from 'react';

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
    return { hasError: true, message: display };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFDD0] text-[#3F292B] flex items-center justify-center p-6">
          <div className="neo-card max-w-md w-full p-7 text-center space-y-4">
            <div className="text-4xl">🫠</div>
            <h1 className="text-2xl font-extrabold">whoops, small hiccup</h1>
            <p className="text-sm text-[#3F292B]/80 break-words font-mono-label">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="neo-btn bg-[#670626] text-[#FFFDD0] px-6 py-3 font-bold text-sm cursor-pointer w-full"
            >
              reload app 🔄
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
