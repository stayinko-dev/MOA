import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { LocaleProvider } from '../../i18n/locale';

function renderAuth() {
  return render(<LocaleProvider><AuthProvider client={null}><AuthScreen /></AuthProvider></LocaleProvider>);
}

describe('authentication screen', () => {
  it('shows setup guidance and disables sign-in when Supabase is missing', () => {
    renderAuth();
    expect(screen.getByRole('alert')).toHaveTextContent(/supabase is not configured/i);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in/i })).toBeDisabled();
  });

  it('requires both terms and privacy consent in signup mode', () => {
    renderAuth();
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByLabelText(/terms of service/i)).toBeRequired();
    expect(screen.getByLabelText(/privacy policy/i)).toBeRequired();
  });
  it('shows a confirmed password-reset form after a recovery event', async () => {
    let authListener: ((event: string, session: unknown) => void) | undefined;
    const session = { user: { id: 'user-9' }, access_token: 'token-9' };
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
        authListener = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    } } as never;
    render(<LocaleProvider><AuthProvider client={client}><AuthScreen /></AuthProvider></LocaleProvider>);
    await waitFor(() => expect(authListener).toBeDefined());
    act(() => authListener?.('PASSWORD_RECOVERY', session));
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save new password/i })).toBeInTheDocument();
  });
});


