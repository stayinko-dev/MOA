import { useEffect, useState } from 'react';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { ProfileSettings } from './features/profile/ProfileSettings';

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const { copy, locale } = useLocale();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [adminPreviewReady, setAdminPreviewReady] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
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

  return (
    <div className="cloud-preview">
      <header className="cloud-session-bar">
        <div><strong>{session?.user.email}</strong><span>{isAdmin ? (locale === 'en' ? 'Supabase admin account' : 'Supabase 관리자 계정') : (locale === 'en' ? 'Supabase account' : 'Supabase 계정')}</span></div>
        <p>{isAdmin ? (locale === 'en' ? 'Admin preview uses sample data.' : '관리자 미리보기에는 샘플 데이터가 표시됩니다.') : (locale === 'en' ? 'Preview activity stays in this browser for now.' : '미리보기 활동은 현재 이 브라우저에만 저장됩니다.')}</p>
        <button className="cloud-profile-button" type="button" onClick={() => setProfileOpen((open) => !open)}>{profileOpen ? 'Back to MOA' : 'Edit profile'}</button>
        <button type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
      </header>
      {logoutError && <Toast>{logoutError}</Toast>}
      {profileOpen && session && <ProfileSettings userId={session.user.id} email={session.user.email} onBack={() => setProfileOpen(false)} />}
      {!profileOpen && (!isAdmin || adminPreviewReady) && <iframe className="moa-prototype-frame" title={isAdmin ? 'MOA admin dashboard preview' : 'MOA interactive prototype'} src={isAdmin ? `${import.meta.env.BASE_URL}admin-demo.html?source=supabase` : `${import.meta.env.BASE_URL}moa-prototype.html?v=12`} />}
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

