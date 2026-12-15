import { useEffect, useState } from 'react';
import { captureInviteFromUrl } from './features/social/socialApi';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { InstallPrompt } from './components/InstallPrompt';
import { FeedScreen } from './features/feed/FeedScreen';
import { AdminScreen } from './features/admin/AdminScreen';
import { ErrorBoundary } from './features/ops/ErrorBoundary';

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const isAdmin = session?.user.app_metadata?.role === 'admin';

  async function handleLogout() {
    const error = await logout();
    setLogoutError(error?.message ?? null);
  }

  // Admins get the real dashboard (reports + stats from Supabase).
  // The old admin-demo.html sample iframe is no longer used; the file
  // stays in public/ for reference.
  if (isAdmin) {
    return (
      <>
        {logoutError && <Toast>{logoutError}</Toast>}
        <AdminScreen email={session?.user.email ?? ''} onLogout={() => void handleLogout()} />
      </>
    );
  }

  return (
    <>
      {logoutError && <Toast>{logoutError}</Toast>}
      <FeedScreen onLogout={() => void handleLogout()} />
    </>
  );
}

export function AppContent() {
  const { status, session, recoveryMode, emailConfirmed } = useAuth();
  const { copy } = useLocale();
  if (status === 'loading') return <main className="auth-layout"><p role="status">{copy.auth.loading}</p></main>;
  // A password-recovery link creates a real session, so without this gate
  // the user would land in the feed and never see the new-password form.
  if (recoveryMode) return <AuthScreen />;
  // Same gate for a signup confirmation link: show the confirmed popup
  // first; its confirm button leads to the feed (session) or sign-in.
  if (emailConfirmed) return <AuthScreen />;
  if (status !== 'signedIn' || !session) return <AuthScreen />;
  if (!supabaseConfig.configured) return <AuthScreen />;
  return <AuthenticatedPreview />;
}

export default function App() {
  // Save ?invite=CODE[&community=ID] before auth flows replace the URL;
  // it is claimed after sign-in (see FeedScreen).
  useEffect(() => { captureInviteFromUrl(); }, []);
  return <ErrorBoundary><LocaleProvider><AuthProvider><AppContent /><InstallPrompt /></AuthProvider></LocaleProvider></ErrorBoundary>;
}

