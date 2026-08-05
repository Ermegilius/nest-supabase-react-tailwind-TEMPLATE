import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  /**
   * Change this to reset the boundary — pass the current pathname and a crashing page
   * recovers as soon as the user navigates away, instead of leaving the app stuck.
   */
  resetKey?: string;
  fallback?: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Catches render errors in the subtree below it.
 *
 * Without one, any error thrown during render unmounts the whole React tree and leaves a
 * blank white page with nothing in the UI to explain it. Class component by necessity: there
 * is still no hook equivalent of componentDidCatch.
 *
 * Note what it does NOT catch — event handlers, async code, and errors thrown during SSR.
 * Those still need their own try/catch; a boundary is not a global error handler.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prevProps: Props): void {
    // Reset on navigation so the error does not outlive the route that caused it.
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Render error caught by ErrorBoundary:", error, info);
  }

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div
        role="alert"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8 text-center"
      >
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="max-w-prose opacity-80">
          This part of the page failed to render. Navigating elsewhere usually
          clears it.
        </p>
        <button
          type="button"
          className="rounded-md border px-4 py-2"
          onClick={() => this.setState({ error: null })}
        >
          Try again
        </button>
        {import.meta.env.DEV && (
          <pre className="max-w-full overflow-x-auto rounded bg-black/10 p-4 text-left text-xs">
            {error.stack ?? error.message}
          </pre>
        )}
      </div>
    );
  }
}
