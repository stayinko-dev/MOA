import { Component, type ReactNode } from 'react';
import { reportClientError } from './errorReporting';

/**
 * Screen-level error boundary: a render crash shows a calm recovery
 * screen (reload) instead of a blank page, and the error is reported
 * through the same scrubbed pipeline as global errors. Copy is inline
 * EN/KO because the boundary must work even if locale loading is what
 * crashed.
 */
type Props = { children: ReactNode };
type State = { crashed: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  componentDidCatch(error: Error): void {
    reportClientError('render', error);
  }

  render(): ReactNode {
    if (!this.state.crashed) return this.props.children;
    const korean = typeof navigator !== 'undefined'
      && navigator.language.toLowerCase().startsWith('ko');
    return (
      <main className="auth-layout">
        <section className="seed-card" role="alert">
          <h2>{korean ? '문제가 생겼어요' : 'Something went wrong'}</h2>
          <p>
            {korean
              ? '화면을 불러오지 못했어요. 새로고침하면 대부분 해결돼요. 오류는 자동으로 기록됐어요.'
              : 'This screen could not load. Reloading usually fixes it, and the error was recorded automatically.'}
          </p>
          <button
            type="button"
            className="seed-card-button"
            onClick={() => window.location.reload()}
          >
            {korean ? '새로고침' : 'Reload'}
          </button>
        </section>
      </main>
    );
  }
}
