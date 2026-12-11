import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { AuthProvider, useAuth } from './AuthProvider';
import { clearPendingOAuthConsent } from './authApi';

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

  it('records OAuth signup agreement before allowing the authenticated app to open', async () => {
    const session = { access_token: 'oauth-token', user: { id: 'oauth-user' } } as Session;
    window.sessionStorage.setItem('moa.pending-oauth-consent', JSON.stringify({ termsVersion: '2026-11-27', privacyVersion: '2026-11-27' }));
    const updateUser = vi.fn().mockResolvedValue({ data: { user: { id: 'oauth-user', user_metadata: { terms_version: '2026-11-27', privacy_version: '2026-11-27' } } }, error: null });
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      updateUser,
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    function ConsentProbe() {
      const { status, session: activeSession } = useAuth();
      return <p>{status}:{activeSession?.user.id ?? 'none'}</p>;
    }
    try {
      render(<AuthProvider client={client}><ConsentProbe /></AuthProvider>);
      await waitFor(() => expect(screen.getByText('signedIn:oauth-user')).toBeInTheDocument());
      expect(updateUser).toHaveBeenCalledWith({ data: { terms_version: '2026-11-27', privacy_version: '2026-11-27' } });
      expect(window.sessionStorage.getItem('moa.pending-oauth-consent')).toBeNull();
    } finally {
      clearPendingOAuthConsent();
    }
  });

  it('does not duplicate consent writes when Supabase emits USER_UPDATED during persistence', async () => {
    const session = { access_token: 'oauth-token', user: { id: 'oauth-user' } } as Session;
    window.sessionStorage.setItem('moa.pending-oauth-consent', JSON.stringify({ termsVersion: '2026-11-27', privacyVersion: '2026-11-27' }));
    let authListener: ((event: string, session: Session | null) => void) | undefined;
    const updateUser = vi.fn().mockImplementation(async () => {
      authListener?.('USER_UPDATED', session);
      return { data: { user: { id: 'oauth-user', user_metadata: { terms_version: '2026-11-27', privacy_version: '2026-11-27' } } }, error: null };
    });
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn((listener: (event: string, session: Session | null) => void) => {
        authListener = listener;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      updateUser,
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    try {
      render(<AuthProvider client={client}><StatusProbe /></AuthProvider>);
      await waitFor(() => expect(screen.getByText('signedIn:oauth-user')).toBeInTheDocument());
      expect(updateUser).toHaveBeenCalledOnce();
    } finally {
      clearPendingOAuthConsent();
    }
  });

  it('keeps the OAuth session gated when consent persistence fails and allows an exact retry', async () => {
    const session = { access_token: 'oauth-token', user: { id: 'oauth-user' } } as Session;
    window.sessionStorage.setItem('moa.pending-oauth-consent', JSON.stringify({ termsVersion: '2026-11-27', privacyVersion: '2026-11-27' }));
    const updateUser = vi.fn()
      .mockResolvedValueOnce({ data: null, error: new Error('Temporary metadata write failure') })
      .mockResolvedValueOnce({ data: { user: { id: 'oauth-user' } }, error: null });
    const client = { auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
      updateUser,
    } } as unknown as Pick<SupabaseClient, 'auth'>;
    function ConsentProbe() {
      const { status, error, completePendingConsent } = useAuth();
      return <><p>{status}</p>{error && <p role="alert">{error}</p>}<button onClick={() => void completePendingConsent()}>Retry consent</button></>;
    }
    try {
      render(<AuthProvider client={client}><ConsentProbe /></AuthProvider>);
      await waitFor(() => expect(screen.getByText('consentRequired')).toBeInTheDocument());
      expect(screen.getByRole('alert')).toHaveTextContent('Temporary metadata write failure');
      expect(window.sessionStorage.getItem('moa.pending-oauth-consent')).not.toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Retry consent' }));
      await waitFor(() => expect(screen.getByText('signedIn')).toBeInTheDocument());
      expect(updateUser).toHaveBeenCalledTimes(2);
      expect(window.sessionStorage.getItem('moa.pending-oauth-consent')).toBeNull();
    } finally {
      clearPendingOAuthConsent();
    }
  });
});
