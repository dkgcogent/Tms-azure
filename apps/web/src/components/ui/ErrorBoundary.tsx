import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props { children: ReactNode; label?: string }
interface State { error: Error | null }

/** Keeps one broken module from taking down the whole shell. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="s-page">
        <div className="s-state s-state--error" role="alert">
          <h2>{this.props.label ?? 'This page'} hit a problem</h2>
          <p>Reload the page. If it keeps happening, tell your administrator what you were doing.</p>
          <button type="button" className="s-btn s-btn--primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      </div>
    );
  }
}
