import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { AuthProvider, useAuth } from './AuthProvider';

function StatusProbe() {
  const { status, session, recoveryMode, emailConfirmed, error } = useAuth();
  return <p>{status}:{session?.user.id ?? 'none'}:{recoveryMode ? 'recovery' : 'normal'}:{emailConfirmed ? 'confirmed' : 'unconfirmed'}:{error ?? 'no-error'}</p>;
}

describe('authentication session state', () => {
  it('restores the existing session after app reload', async () => {
    const session = { access_token: 'persisted', user: { id: 'user-7' } } as Session;
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    render(<AuthProvider client={client}><StatusProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('signedIn:user-7:normal:unconfirmed:no-error')).toBeInTheDocument());
  });

  it('signs out the current user and updates the session state', async () => {
    const session = { access_token: 'active', user: { id: 'user-8' } } as Session;
    let authListener: ((event: string, session: unknown) => void) | undefined;
    const signOut = vi.fn().mockImplementation(async () => {
      authListener?.('SIGNED_OUT', null);
      return { error: null };
    });
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
        authListener = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signOut,
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    function Probe() {
      const auth = useAuth();
      return <><p>{auth.status}</p><button onClick={() => void auth.logout()}>Log out</button></>;
    }
    render(<AuthProvider client={client}><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('signedIn')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(screen.getByText('signedOut')).toBeInTheDocument());
    expect(signOut).toHaveBeenCalledOnce();
  });
  it('keeps recovery mode through token refresh until sign-out', async () => {
    const session = { access_token: 'recovery', user: { id: 'user-10' } } as Session;
    let authListener: ((event: string, session: unknown) => void) | undefined;
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn((listener: (event: string, session: unknown) => void) => {
        authListener = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    render(<AuthProvider client={client}><StatusProbe /></AuthProvider>);
    await waitFor(() => expect(authListener).toBeDefined());
    act(() => authListener?.('PASSWORD_RECOVERY', session));
    expect(screen.getByText(/recovery/)).toBeInTheDocument();
    act(() => authListener?.('TOKEN_REFRESHED', session));
    expect(screen.getByText(/recovery/)).toBeInTheDocument();
    act(() => authListener?.('SIGNED_OUT', null));
    expect(screen.getByText(/normal/)).toBeInTheDocument();
  });

  it('flags a signup confirmation landing until it is cleared', async () => {
    window.history.replaceState(null, '', '/#access_token=token-9&type=signup');
    try {
      const session = { user: { id: 'user-9' }, access_token: 'token-9' };
      const client = { auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      } } as unknown as Pick<SupabaseClient, 'auth'>;
      function Probe() {
        const auth = useAuth();
        return <><StatusProbe /><button onClick={auth.clearEmailConfirmed}>OK</button></>;
      }
      render(<AuthProvider client={client}><Probe /></AuthProvider>);
      expect(await screen.findByText(/signedIn:user-9:normal:confirmed/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'OK' }));
      expect(await screen.findByText(/unconfirmed/)).toBeInTheDocument();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('surfaces an expired email-link error from the landing URL', async () => {
    window.history.replaceState(null, '', '/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
    try {
      const client = { auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
        onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      } } as unknown as Pick<SupabaseClient, 'auth'>;
      render(<AuthProvider client={client}><StatusProbe /></AuthProvider>);
      expect(await screen.findByText(/Email link is invalid or has expired/)).toBeInTheDocument();
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
