import { AppShell } from './components/AppShell';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { DemoProvider, useDemo } from './features/demo/DemoProvider';
import { DemoApp } from './features/demo/DemoApp';

function AppContent() {
  const { status } = useAuth();
  const { copy } = useLocale();
  const { isDemo, state, dispatchDemo, startDemo, logoutDemo, resetDemo } = useDemo();
  if (isDemo) return <DemoApp state={state} dispatchDemo={dispatchDemo} onLogout={logoutDemo} onReset={resetDemo} />;
  return (
    <AppShell>
      {status === 'signedIn' ? (
        <section className="welcome-card" aria-labelledby="welcome-title">
          <div className="eyebrow">{copy.shell.welcomeEyebrow}</div>
          <h2 id="welcome-title">{copy.shell.welcomeTitle}</h2>
          <p>{copy.shell.welcomeBody}</p>
          <a className="primary-action" href="#create">{copy.shell.createProfile} <span aria-hidden="true">↗</span></a>
        </section>
      ) : <AuthScreen onStartDemo={startDemo} />}
    </AppShell>
  );
}

export default function App() {
  return <LocaleProvider><AuthProvider><DemoProvider><AppContent /></DemoProvider></AuthProvider></LocaleProvider>;
}
