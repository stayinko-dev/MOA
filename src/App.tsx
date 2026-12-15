import { Suspense, lazy, useEffect, useState } from 'react';
import { captureInviteFromUrl } from './features/social/socialApi';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { InstallPrompt } from './components/InstallPrompt';
import { OfflineBanner } from './components/OfflineBanner';
import { ErrorBoundary } from './features/ops/ErrorBoundary';

// Code splitting: signed-out visitors only download the auth screen.
// The member app (feed, meetups, messages…) and the admin dashboard
// load as separate chunks after sign-in, which keeps the first
// screen light on slow connections.
const FeedScreen = lazy(() =>
  import('./features/feed/FeedScreen').then((module) => ({ default: module.FeedScreen })));
const AdminScreen = lazy(() =>
  import('./features/admin/AdminScreen').then((module) => ({ default: module.AdminScreen })));

function ScreenSkeleton() {
  const { copy } = useLocale();
  return (
    <main className="screen-skeleton" role="status" aria-label={copy.performance.loadingScreen}>
      <div className="feed-skeleton-card" aria-hidden="true">
        <div className="feed-skeleton-line short" />
        <div className="feed-skeleton-photo" />
        <div className="feed-skeleton-line" />
        <div className="feed-skeleton-line" />
      </div>
    </main>
  );
}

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
        <Suspense fallback={<ScreenSkeleton />}>
          <AdminScreen email={session?.user.email ?? ''} onLogout={() => void handleLogout()} />
        </Suspense>
      </>
    );
  }

  return (
    <>
      {logoutError && <Toast>{logoutError}</Toast>}
      <Suspense fallback={<ScreenSkeleton />}>
        <FeedScreen onLogout={() => void handleLogout()} />
      </Suspense>
    </>
  );
}

export function AppContent() {
  const { status, session, recoveryMode, emailConfirmed } = useAuth();
  const { copy } = useLocale();
  const skipLink = <a className="skip-link" href="#main-content">{copy.accessibility.skipToContent}</a>;
  if (status === 'loading') return <>{skipLink}<main id="main-content" tabIndex={-1} className="auth-layout"><p role="status">{copy.auth.loading}</p></main></>;
  // A password-recovery link creates a real session, so without this gate
  // the user would land in the feed and never see the new-password form.
  if (recoveryMode) return <>{skipLink}<AuthScreen /></>;
  // Same gate for a signup confirmation link: show the confirmed popup
  // first; its confirm button leads to the feed (session) or sign-in.
  if (emailConfirmed) return <>{skipLink}<AuthScreen /></>;
  if (status !== 'signedIn' || !session) return <>{skipLink}<AuthScreen /></>;
  if (!supabaseConfig.configured) return <>{skipLink}<AuthScreen /></>;
  return <>{skipLink}<AuthenticatedPreview /></>;
}

export default function App() {
  // Save ?invite=CODE[&community=ID] before auth flows replace the URL;
  // it is claimed after sign-in (see FeedScreen).
  useEffect(() => { captureInviteFromUrl(); }, []);
  return <ErrorBoundary><LocaleProvider><AuthProvider><AppContent /><OfflineBanner /><InstallPrompt /></AuthProvider></LocaleProvider></ErrorBoundary>;
}

