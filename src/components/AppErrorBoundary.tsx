import { Component, createRef, type ErrorInfo, type ReactNode } from 'react';

type AppErrorBoundaryProps = {
  children: ReactNode;
  onReload?: () => void;
};

type AppErrorBoundaryState = {
  failed: boolean;
};

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { failed: false };
  private fallbackRef = createRef<HTMLElement>();

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Keep the fallback private; runtime errors can include user-provided content.
    this.fallbackRef.current?.focus();
  }

  private reload = (): void => {
    if (this.props.onReload) this.props.onReload();
    else window.location.reload();
  };

  render() {
    if (this.state.failed) {
      return (
        <main ref={this.fallbackRef} className="app-error-screen" role="alert" aria-labelledby="app-error-title" lang="en" tabIndex={-1}>
          <section className="app-error-card">
            <span className="app-error-wordmark" aria-label="MOAFANS">MOA<span>FANS</span></span>
            <span className="app-error-eyebrow">A MOMENT TO RESET</span>
            <h1 id="app-error-title">We hit a snag</h1>
            <p>MOA couldn’t display this screen. If you just posted, saved, or changed something, check its status before submitting it again.</p>
            <button className="app-error-reload" type="button" onClick={this.reload}>Reload MOA</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
