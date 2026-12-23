import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-cream px-4 text-espresso">
          <div className="max-w-md rounded-xl border border-border-warm bg-white p-6 text-center">
            <h1 className="font-display text-2xl font-semibold text-espresso">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-umber">
              Please reload the page to continue with your Dravidam Café pre-order.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-lg bg-roast px-4 py-2.5 text-sm font-semibold text-white hover:bg-roast-dark"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
