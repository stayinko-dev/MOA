import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App, { AppContent } from './App';
import { AuthProvider } from './features/auth/AuthProvider';
import { LocaleProvider } from './i18n/locale';

describe('MOAFANS app entry', () => {
  beforeEach(() => localStorage.clear());

  it('shows the sign-in screen to signed-out visitors', async () => {
    render(<App />);
    expect(await screen.findByRole('button', { name: /get started/i })).toBeInTheDocument();
    expect(screen.queryByTitle('MOAFANS interactive prototype')).not.toBeInTheDocument();
  });

  it('shows the new-password form, not the feed, after a recovery link', async () => {
    let authListener: ((event: string, session: unknown) => void) | undefined;
    const session = { user: { id: 'user-9', email: 'mina@example.com' }, access_token: 'token-9' };
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
        authListener = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    } } as never;
    render(<LocaleProvider><AuthProvider client={client}><AppContent /></AuthProvider></LocaleProvider>);
    await waitFor(() => expect(authListener).toBeDefined());
    act(() => authListener?.('PASSWORD_RECOVERY', session));
    expect(await screen.findByRole('button', { name: /save new password/i })).toBeInTheDocument();
  });
});
