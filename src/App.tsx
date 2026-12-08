import { AppShell } from './components/AppShell';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';

function AppContent() {
  const { status } = useAuth();
  const { copy } = useLocale();
  if (status !== 'signedIn') return <iframe className="moa-prototype-frame" title="MOA interactive prototype" src={`${import.meta.env.BASE_URL}moa-prototype.html?v=10`} />;
  return (
    <AppShell>
      {status === 'signedIn' ? (
        <section className="welcome-card" aria-labelledby="welcome-title">
          <div className="eyebrow">{copy.shell.welcomeEyebrow}</div>
          <h2 id="welcome-title">{copy.shell.welcomeTitle}</h2>
          <p>{copy.shell.welcomeBody}</p>
          <a className="primary-action" href="#create">{copy.shell.createProfile} <span aria-hidden="true">↗</span></a>
        </section>
      ) : null}
    </AppShell>
  );
}

export default function App() {
  return <LocaleProvider><AuthProvider><AppContent /></AuthProvider></LocaleProvider>;
}

