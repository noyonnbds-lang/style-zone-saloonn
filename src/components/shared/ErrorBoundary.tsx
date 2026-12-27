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
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#061C5C] p-6 text-white">
          <div className="max-w-md border-2 border-[#F5C518] bg-white p-6 text-[#0D0D0F] shadow-xl">
            <h1 className="font-display text-2xl font-semibold text-[#061C5C]">
              Something went wrong
            </h1>
            <p className="mt-2 break-words text-xs leading-relaxed text-black/70">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 bg-[#061C5C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#F5C518] hover:text-[#061C5C]"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
