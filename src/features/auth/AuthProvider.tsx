import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabase/client';
import { clearPendingOAuthConsent, persistOAuthConsent, readPendingOAuthConsent, signInWithProvider, signOut as signOutRequest, type AuthClient, type ConsentVersions, type SupportedOAuthProvider } from './authApi';

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn' | 'unavailable' | 'consentRequired';
type AuthContextValue = { session: Session | null; status: AuthStatus; error: string | null; recoveryMode: boolean; clearRecoveryMode: () => void; logout: () => Promise<Error | null>; startOAuth: (provider: SupportedOAuthProvider, consent: ConsentVersions) => ReturnType<typeof signInWithProvider>; completePendingConsent: () => Promise<Error | null> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children, client }: PropsWithChildren<{ client?: AuthClient | null }>) {
  const activeClient = useMemo(() => client === undefined ? getSupabaseClient() : client, [client]);
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [pendingConsent, setPendingConsent] = useState<ConsentVersions | null>(null);
  const consentWriteInFlight = useRef(false);

  useEffect(() => {
    if (!activeClient) {
      setSession(null);
      setStatus('unavailable');
      setPendingConsent(null);
      return;
    }

    let mounted = true;
    let authEventSeen = false;
    setStatus('loading');
    const { data: { subscription } } = activeClient.auth.onAuthStateChange((event, nextSession) => {
      authEventSeen = true;
      if (!mounted) return;
      const consent = nextSession ? readPendingOAuthConsent() : null;
      setSession(nextSession);
      setPendingConsent(consent);
      setStatus(nextSession ? consent ? 'loading' : 'signedIn' : 'signedOut');
      setRecoveryMode(event === 'PASSWORD_RECOVERY');
      setError(null);
    });
    void activeClient.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted || authEventSeen) return;
      const consent = data.session ? readPendingOAuthConsent() : null;
      setSession(data.session);
      setPendingConsent(consent);
      setStatus(data.session ? consent ? 'loading' : 'signedIn' : 'signedOut');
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

  async function completePendingConsent(): Promise<Error | null> {
    if (!activeClient || !session || !pendingConsent) return new Error('There is no pending social-login agreement to record.');
    if (consentWriteInFlight.current) return null;
    // Keep a failed callback in consentRequired while retrying; switching back to
    // loading would trigger the automatic callback effect a second time.
    setStatus((current) => current === 'consentRequired' ? current : 'loading');
    setError(null);
    let result: Awaited<ReturnType<typeof persistOAuthConsent>>;
    consentWriteInFlight.current = true;
    try { result = await persistOAuthConsent(pendingConsent, activeClient); }
    catch (cause) { result = { data: null, error: cause instanceof Error ? cause : new Error('Unable to record your signup agreement.') }; }
    finally { consentWriteInFlight.current = false; }
    if (result.error) {
      setStatus('consentRequired');
      setError(result.error.message);
      return result.error;
    }
    const user = (result.data as { user?: Session['user'] } | null)?.user;
    if (user) setSession((current) => current ? { ...current, user } : current);
    clearPendingOAuthConsent();
    setPendingConsent(null);
    setStatus('signedIn');
    return null;
  }

  useEffect(() => {
    if (session && pendingConsent && status === 'loading') void completePendingConsent();
  }, [session, pendingConsent, status]);

  const logout = async () => {
    const result = await signOutRequest(activeClient);
    return result.error;
  };
  const startOAuth = (provider: SupportedOAuthProvider, consent: ConsentVersions) => signInWithProvider(provider, activeClient, consent);
  const value = useMemo<AuthContextValue>(() => ({ session, status, error, recoveryMode, clearRecoveryMode: () => setRecoveryMode(false), logout, startOAuth, completePendingConsent }), [session, status, error, recoveryMode, activeClient, pendingConsent]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

