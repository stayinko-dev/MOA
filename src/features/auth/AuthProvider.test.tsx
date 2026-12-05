import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { AuthProvider, useAuth } from './AuthProvider';

function StatusProbe() {
  const { status, session } = useAuth();
  return <p>{status}:{session?.user.id ?? 'none'}</p>;
}

describe('authentication session state', () => {
  it('restores the existing session after app reload', async () => {
    const session = { access_token: 'persisted', user: { id: 'user-7' } } as Session;
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    render(<AuthProvider client={client}><StatusProbe /></AuthProvider>);
    await waitFor(() => expect(screen.getByText('signedIn:user-7')).toBeInTheDocument());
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
});
