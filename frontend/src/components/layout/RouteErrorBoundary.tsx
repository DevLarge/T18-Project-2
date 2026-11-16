import { Component, type ReactNode } from 'react';
import { ErrorNotice } from '../ui/ErrorNotice';

interface RouteErrorBoundaryProps {
  /** The boundary starts over when this changes, so a link to another page works again. */
  resetKey: string;
  children: ReactNode;
}

interface RouteErrorBoundaryState {
  error: unknown;
  resetKey: string;
}

/**
 * Catches a page that throws while it loads or renders. The pages are loaded on demand, so
 * without this a lost connection between two pages would leave a blank screen. The header
 * and footer stay, so the user can still get away.
 */
export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<RouteErrorBoundaryState> {
    return { error };
  }

  static getDerivedStateFromProps(
    props: RouteErrorBoundaryProps,
    state: RouteErrorBoundaryState,
  ): Partial<RouteErrorBoundaryState> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  render() {
    if (this.state.error === null) return this.props.children;

    // A failed import() is cached by the browser, so only a full reload fetches the page again.
    // A reload also picks up new file names after a deploy.
    return (
      <div className="container" style={{ paddingBlock: 'var(--space-7)' }}>
        <h1>Siden kunne ikke vises</h1>
        <ErrorNotice
          message="Vi fikk ikke lastet inn denne siden."
          error={this.state.error}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }
}
