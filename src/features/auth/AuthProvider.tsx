import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { signOut as signOutRequest, type AuthClient } from './authApi';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unavailable';
type AuthContextValue = { session: Session | null; status: AuthStatus; error: string | null; recoveryMode: boolean; clearRecoveryMode: () => void; logout: () => Promise<Error | null> };
const AuthContext = createContext<AuthContextValue | null>(null);

// An expired or reused email link returns to the app with
// #error=access_denied&error_code=otp_expired&error_description=... in the
// URL. supabase-js reports that only through getSession(), whose error was
// being swallowed once an auth event had been seen, so the user just saw a
// plain sign-in screen. Read it directly so it can be shown.
function readAuthRedirectError(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  return hash.get('error_description') ?? search.get('error_description')
    ?? hash.get('error') ?? search.get('error');
}

export function AuthProvider({ children, client }: PropsWithChildren<{ client?: AuthClient | null }>) {
  const activeClient = useMemo(() => client === undefined ? getSupabaseClient() : client, [client]);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<string | null>(() => readAuthRedirectError());
  const [recoveryMode, setRecoveryMode] = useState(false);

  useEffect(() => {
    if (!activeClient) {
      setSession(null);
      setStatus('unavailable');
      return;
    }

    let mounted = true;
    let authEventSeen = false;
    setStatus('loading');
    const { data: { subscription } } = activeClient.auth.onAuthStateChange((event, nextSession) => {
      authEventSeen = true;
      if (!mounted) return;
      setSession(nextSession);
      setStatus(nextSession ? 'signedIn' : 'signedOut');
      // Recovery stays on until the password is saved (clearRecoveryMode)
      // or the user signs out; TOKEN_REFRESHED / USER_UPDATED / SIGNED_IN
      // events must not dismiss the new-password form mid-flow.
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      if (event === 'SIGNED_OUT') setRecoveryMode(false);
      if (event === 'SIGNED_IN' || event === 'PASSWORD_RECOVERY') setError(null);
    });
    void activeClient.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      // A failed email-link landing surfaces here even after INITIAL_SESSION.
      if (sessionError) setError((current) => current ?? sessionError.message);
      if (authEventSeen) return;
      setSession(data.session);
      setStatus(data.session ? 'signedIn' : 'signedOut');
    }).catch((sessionError: unknown) => {
      if (!mounted || authEventSeen) return;
      setSession(null);
      setStatus('signedOut');
      setError(sessionError instanceof Error ? sessionError.message : 'Unable to restore your session.');
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [activeClient]);

  const logout = async () => {
    const result = await signOutRequest(activeClient);
    return result.error;
  };
  const value = useMemo<AuthContextValue>(() => ({ session, status, error, recoveryMode, clearRecoveryMode: () => setRecoveryMode(false), logout }), [session, status, error, recoveryMode, activeClient]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

