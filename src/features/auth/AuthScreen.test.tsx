import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthProvider';
import { AuthScreen } from './AuthScreen';
import { LocaleProvider } from '../../i18n/locale';
import { resendConfirmationEmail, sendPasswordReset, signUpWithEmail } from './authApi';

vi.mock('./authApi', () => ({
  resendConfirmationEmail: vi.fn(),
  sendPasswordReset: vi.fn(),
  signInWithEmail: vi.fn(),
  signInWithProvider: vi.fn(),
  signUpWithEmail: vi.fn(),
  updatePassword: vi.fn(),
}));

function renderAuth() {
  return render(<LocaleProvider><AuthProvider client={null}><AuthScreen /></AuthProvider></LocaleProvider>);
}

function signedOutClient() {
  return { auth: {
    getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
      listener('INITIAL_SESSION', null);
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    }),
  } } as never;
}

function renderSignedOut() {
  return render(<LocaleProvider><AuthProvider client={signedOutClient()}><AuthScreen /></AuthProvider></LocaleProvider>);
}

describe('authentication screen', () => {
  it('shows setup guidance and disables sign-in when Supabase is missing', () => {
    renderAuth();
    expect(screen.getByRole('alert')).toHaveTextContent(/supabase is not configured/i);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in/i })).toBeDisabled();
  });

  it('toggles password visibility with the eye button', () => {
    renderAuth();
    const field = screen.getByLabelText(/^password$/i);
    expect(field).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: /show password/i }));
    expect(field).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /hide password/i }));
    expect(field).toHaveAttribute('type', 'password');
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

  it('shows the check-your-email popup after signup and returns to sign-in on OK', async () => {
    vi.mocked(signUpWithEmail).mockResolvedValue({ data: { user: { id: 'user-1' }, session: null } as never, error: null });
    vi.mocked(resendConfirmationEmail).mockResolvedValue({ data: {}, error: null });
    renderSignedOut();
    fireEvent.click(await screen.findByRole('button', { name: /create account/i }));
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'mina@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: 'StrongPass!9' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'StrongPass!9' } });
    fireEvent.click(screen.getByLabelText(/terms of service/i));
    fireEvent.click(screen.getByLabelText(/privacy policy/i));
    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form')!);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/check your email/i);
    expect(dialog).toHaveTextContent('mina@example.com');
    expect(dialog).toHaveTextContent(/spam folder/i);
    // Resend is cooling down right after the first email.
    expect(screen.getByRole('button', { name: /resend in 30s/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /^ok$/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /log in/i })).toBeInTheDocument();
  });

  it('reuses the popup after a password-reset request', async () => {
    vi.mocked(sendPasswordReset).mockResolvedValue({ data: {}, error: null });
    renderSignedOut();
    fireEvent.click(await screen.findByRole('button', { name: /forgot password/i }));
    expect(screen.getByText(/send you a link to set a new password/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^password$/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'mina@example.com' } });
    fireEvent.submit(screen.getByRole('button', { name: /send reset link/i }).closest('form')!);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/password reset link/i);
    expect(dialog).toHaveTextContent('mina@example.com');
    fireEvent.click(screen.getByRole('button', { name: /^ok$/i }));
    expect(await screen.findByRole('button', { name: /log in/i })).toBeInTheDocument();
  });

  it('shows the confirmed popup when returning from the email link', async () => {
    window.history.replaceState(null, '', '/#access_token=token-9&type=signup');
    try {
      const session = { user: { id: 'user-9', email: 'mina@example.com' }, access_token: 'token-9' };
      const client = { auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
        onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
          listener('SIGNED_IN', session);
          return { data: { subscription: { unsubscribe: vi.fn() } } };
        }),
      } } as never;
      render(<LocaleProvider><AuthProvider client={client}><AuthScreen /></AuthProvider></LocaleProvider>);
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent(/email confirmed/i);
      fireEvent.click(screen.getByRole('button', { name: /^ok$/i }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
