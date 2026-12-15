import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

vi.mock('./errorReporting', () => ({ reportClientError: vi.fn() }));

let shouldThrow = true;
function Boom() {
  if (shouldThrow) throw new Error('boom');
  return <p>Recovered screen</p>;
}

describe('ErrorBoundary', () => {
  afterEach(() => { shouldThrow = true; vi.restoreAllMocks(); });

  it('shows a focused recovery screen and try-again remounts', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    const heading = screen.getByRole('heading', { name: /something went wrong|문제가 생겼어요/i });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: /try again|다시 시도/i }));
    expect(screen.getByText('Recovered screen')).toBeInTheDocument();
  });

  it('renders children untouched when nothing crashes', () => {
    shouldThrow = false;
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByText('Recovered screen')).toBeInTheDocument();
  });
});
