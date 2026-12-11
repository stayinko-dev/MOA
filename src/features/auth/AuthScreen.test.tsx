import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { LocaleProvider } from '../../i18n/locale';
import { clearPendingOAuthConsent, readPendingOAuthConsent } from './authApi';

function renderAuth() {
  return render(<LocaleProvider><AuthProvider client={null}><AuthScreen /></AuthProvider></LocaleProvider>);
}

describe('authentication screen', () => {
  it('requires agreement before starting social signup and carries versions through OAuth', async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({ data: { provider: 'google', url: 'https://auth.example.test' }, error: null });
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signInWithOAuth,
    } } as never;
    render(<LocaleProvider><AuthProvider client={client}><AuthScreen /></AuthProvider></LocaleProvider>);
    const google = await screen.findByRole('button', { name: /continue with google/i });
    fireEvent.click(google);
    expect(signInWithOAuth).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/terms of service/i)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/accept both the terms/i);

    fireEvent.click(screen.getByLabelText(/terms of service/i));
    fireEvent.click(screen.getByLabelText(/privacy policy/i));
    fireEvent.click(google);
    await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledOnce());
    expect(readPendingOAuthConsent()).toEqual({ termsVersion: '2026-11-27', privacyVersion: '2026-11-27' });
    clearPendingOAuthConsent();
  });

  it('shows setup guidance and disables sign-in when Supabase is missing', () => {
    renderAuth();
    expect(screen.getByRole('alert')).toHaveTextContent(/connect supabase/i);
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
    expect(screen.getByRole('button', { name: /save new password/i })).toBeInTheDocument();
  });
});


