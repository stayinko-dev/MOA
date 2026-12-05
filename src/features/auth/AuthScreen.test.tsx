import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { LocaleProvider } from '../../i18n/locale';
import { DEMO_CREDENTIALS } from '../demo/demoState';

function renderAuth() {
  return render(<LocaleProvider><AuthProvider client={null}><AuthScreen onStartDemo={vi.fn()} /></AuthProvider></LocaleProvider>);
}

describe('authentication screen', () => {
  it('shows setup guidance and disables sign-in when Supabase is missing', () => {
    renderAuth();
    expect(screen.getByRole('alert')).toHaveTextContent(/connect supabase/i);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in/i })).toBeDisabled();
  });

  it('shows local demo credentials and starts the demo without backend auth', () => {
    const startDemo = vi.fn();
    render(<LocaleProvider><AuthProvider client={null}><AuthScreen onStartDemo={startDemo} /></AuthProvider></LocaleProvider>);
    expect(screen.getByText(DEMO_CREDENTIALS.email)).toBeInTheDocument();
    expect(screen.getByText(DEMO_CREDENTIALS.password)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /start demo/i }));
    expect(startDemo).toHaveBeenCalledWith(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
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


