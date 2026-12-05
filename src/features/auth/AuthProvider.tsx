import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { signOut as signOutRequest, type AuthClient } from './authApi';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unavailable';
type AuthContextValue = { session: Session | null; status: AuthStatus; error: string | null; recoveryMode: boolean; clearRecoveryMode: () => void; logout: () => Promise<Error | null> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children, client }: PropsWithChildren<{ client?: AuthClient | null }>) {
  const activeClient = useMemo(() => client === undefined ? getSupabaseClient() : client, [client]);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<string | null>(null);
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
      setRecoveryMode(event === 'PASSWORD_RECOVERY');
      setError(null);
    });
    void activeClient.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted || authEventSeen) return;
      setSession(data.session);
      setStatus(data.session ? 'signedIn' : 'signedOut');
      setError(sessionError?.message ?? null);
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

