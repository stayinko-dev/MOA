import { useEffect, useState } from 'react';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { FeedScreen } from './features/feed/FeedScreen';

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const { copy, locale } = useLocale();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [adminPreviewReady, setAdminPreviewReady] = useState(false);
  const isAdmin = session?.user.app_metadata?.role === 'admin';

  useEffect(() => {
    try {
      if (isAdmin) window.sessionStorage.setItem('moa-admin-demo-session', '1');
      else window.sessionStorage.removeItem('moa-admin-demo-session');
    } catch { /* The parent session still controls access to the preview. */ }
    setAdminPreviewReady(true);
  }, [isAdmin]);

  async function handleLogout() {
    try { window.sessionStorage.removeItem('moa-admin-demo-session'); } catch { /* Ignore unavailable browser storage. */ }
    const error = await logout();
    setLogoutError(error?.message ?? null);
  }

  if (!isAdmin) {
    return (
      <>
        {logoutError && <Toast>{logoutError}</Toast>}
        <FeedScreen onLogout={() => void handleLogout()} />
      </>
    );
  }

  return (
    <div className="cloud-preview">
      <header className="cloud-session-bar">
        <div><strong>{session?.user.email}</strong><span>{locale === 'en' ? 'Supabase admin account' : 'Supabase 관리자 계정'}</span></div>
        <p>{locale === 'en' ? 'Admin preview uses sample data.' : '관리자 미리보기에는 샘플 데이터가 표시됩니다.'}</p>
        <button type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
      </header>
      {logoutError && <Toast>{logoutError}</Toast>}
      {adminPreviewReady && <iframe className="moa-prototype-frame" title="MOA admin dashboard preview" src={`${import.meta.env.BASE_URL}admin-demo.html?source=supabase`} />}
    </div>
  );
}

function AppContent() {
  const { status, session } = useAuth();
  const { copy } = useLocale();
  if (status === 'loading') return <main className="auth-layout"><p role="status">{copy.auth.loading}</p></main>;
  if (status !== 'signedIn' || !session) return <AuthScreen />;
  if (!supabaseConfig.configured) return <AuthScreen />;
  return <AuthenticatedPreview />;
}

export default function App() {
  return <LocaleProvider><AuthProvider><AppContent /></AuthProvider></LocaleProvider>;
}

