import { Component, type ReactNode } from 'react';
import { strings } from '../strings';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-app px-page pt-8">
        <p role="alert">{strings.errors.loadFailed}</p>
      </main>
    );
  }
}
