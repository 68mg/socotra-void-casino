import { Component, ReactNode } from 'react';
import { store } from '../services/store';

/** Catches render errors so one broken screen never blanks the whole site; logs them for staff. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    store.set((s) => ({ ...s, admin: { ...s.admin, errors: [{ ts: Date.now(), message: `Render: ${error.message}`.slice(0, 300) }, ...s.admin.errors].slice(0, 50) } }));
  }
  render() {
    if (this.state.error)
      return (
        <div className="panel p-8 text-center space-y-3">
          <h2 className="text-lg font-bold">Something went wrong on this screen.</h2>
          <p className="text-sm text-muted">Your Gold is safe — any open round was recorded. The error has been logged for staff.</p>
          <button className="btn-void" onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      );
    return this.props.children;
  }
}
