import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InstallPrompt } from './InstallPrompt';
import { AuthProvider } from '../features/auth/AuthProvider';
import { LocaleProvider } from '../i18n/locale';

function clientWithSession(session: unknown) {
  return { auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
    onAuthStateChange: vi.fn((listener: (event: string, s: unknown) => void) => {
      listener('INITIAL_SESSION', session);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
  } } as never;
}

function renderPrompt(session: unknown) {
  // Pretend to be iOS Safari, where the hint would otherwise show at once.
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)');
  return render(
    <LocaleProvider>
      <AuthProvider client={clientWithSession(session)}>
        <InstallPrompt />
      </AuthProvider>
    </LocaleProvider>,
  );
}

describe('install prompt', () => {
  it('stays hidden before sign-in so it cannot cover the auth form', async () => {
    renderPrompt(null);
    // Give the auth provider a tick to settle into signedOut.
    await act(async () => {});
    expect(screen.queryByRole('dialog', { name: /install moa/i })).not.toBeInTheDocument();
  });

  it('appears after sign-in', async () => {
    renderPrompt({ user: { id: 'user-1' }, access_token: 'token-1' });
    expect(await screen.findByRole('dialog', { name: /install moa/i })).toBeInTheDocument();
  });
});
