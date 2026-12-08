import { useState } from 'react';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const { copy, locale } = useLocale();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  async function handleLogout() {
    const error = await logout();
    setLogoutError(error?.message ?? null);
  }

  return (
    <div className="cloud-preview">
      <header className="cloud-session-bar">
        <div><strong>{session?.user.email}</strong><span>{locale === 'en' ? 'Supabase account' : 'Supabase 계정'}</span></div>
        <p>{locale === 'en' ? 'Preview activity stays in this browser for now.' : '미리보기 활동은 현재 이 브라우저에만 저장됩니다.'}</p>
        <button type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
      </header>
      {logoutError && <Toast>{logoutError}</Toast>}
      <iframe className="moa-prototype-frame" title="MOA interactive prototype" src={`${import.meta.env.BASE_URL}moa-prototype.html?v=12`} />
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
