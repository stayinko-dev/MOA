import { Component, createRef, type ReactNode } from 'react';
import { reportClientError } from './errorReporting';

/**
 * Screen-level error boundary: a render crash shows a calm recovery
 * screen instead of a blank page, and the error is reported through
 * the same scrubbed pipeline as global errors. Copy is inline EN/KO
 * because the boundary must work even if locale loading is what
 * crashed. "Try again" remounts the screen without a reload (the
 * Instagram/Facebook pattern); reload stays as the stronger reset.
 * Focus moves to the heading so keyboard and screen-reader users
 * land on the explanation, not on a dead control behind it.
 */
type Props = { children: ReactNode };
type State = { crashed: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };
  private headingRef = createRef<HTMLHeadingElement>();

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  componentDidCatch(error: Error): void {
    reportClientError('render', error);
  }

  componentDidMount(): void {
    // A crash on first render lands here, not in componentDidUpdate.
    if (this.state.crashed) this.headingRef.current?.focus();
  }

  componentDidUpdate(_prevProps: Props, prevState: State): void {
    if (this.state.crashed && !prevState.crashed) {
      this.headingRef.current?.focus();
    }
  }

  render(): ReactNode {
    if (!this.state.crashed) return this.props.children;
    const korean = typeof navigator !== 'undefined'
      && navigator.language.toLowerCase().startsWith('ko');
    return (
      <main id="main-content" tabIndex={-1} className="auth-layout">
        <section className="seed-card" role="alert">
          <h2 ref={this.headingRef} tabIndex={-1}>
            {korean ? '문제가 생겼어요' : 'Something went wrong'}
          </h2>
          <p>
            {korean
              ? '화면을 불러오지 못했어요. 다시 시도하면 대부분 해결돼요. 오류는 자동으로 기록됐어요.'
              : 'This screen could not load. Trying again usually fixes it, and the error was recorded automatically.'}
          </p>
          <button
            type="button"
            className="seed-card-button"
            onClick={() => this.setState({ crashed: false })}
          >
            {korean ? '다시 시도' : 'Try again'}
          </button>
          <button
            type="button"
            className="error-boundary-reload"
            onClick={() => window.location.reload()}
          >
            {korean ? '새로고침' : 'Reload the page'}
          </button>
        </section>
      </main>
    );
  }
}
