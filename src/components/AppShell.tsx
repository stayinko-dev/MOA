import { useState, type PropsWithChildren } from 'react';
import { Toast } from './ui/Toast';
import { useAuth } from '../features/auth/AuthProvider';
import { useLocale } from '../i18n/locale';

const BellIcon = () => (
  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
    <path d="M10 21h4" />
  </svg>
);

export function AppShell({ children }: PropsWithChildren) {
  const [active, setActive] = useState('Home');
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const { copy, toggleLocale } = useLocale();
  const { status, logout } = useAuth();
  const navigation = [
    { label: copy.nav.home, icon: '⌂', href: '#home' },
    { label: copy.nav.explore, icon: '⌕', href: '#explore' },
    { label: copy.nav.create, icon: '+', href: '#create' },
    { label: copy.nav.activities, icon: '◌', href: '#activities' },
    { label: copy.nav.profile, icon: '◉', href: '#profile' },
  ];

  async function handleLogout() {
    setLogoutError(null);
    const error = await logout();
    if (error) setLogoutError(error.message);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#home" aria-label="MOA home" onClick={() => setActive(copy.nav.home)}>MOA<span>FANS</span></a>
        <div className="topbar-actions">
          <button className="icon-button language-button" type="button" aria-label={copy.header.language} onClick={toggleLocale}>{copy.header.language === 'Change language' ? 'EN' : 'KO'}</button>
          <button className="icon-button notification-button" type="button" aria-label={copy.header.notifications}><BellIcon /></button>
          {status === 'signedIn' ? (
            <button className="sign-in-link" type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
          ) : (
            <a className="sign-in-link" href="#login">{copy.header.login} <span aria-hidden="true">↗</span></a>
          )}
        </div>
      </header>

      <aside className="desktop-rail" aria-label={copy.shell.sidebar}>
        <div className="rail-note">{copy.shell.tagline}</div>
        <p className="rail-caption">{copy.shell.sidebarCaption}</p>
      </aside>

      <main className="main-content">
        <div className="page-heading"><div><span className="eyebrow">{copy.shell.eyebrow}</span><h1>{copy.shell.heading}</h1></div><span className="online-indicator"><i /> {copy.shell.communityStatus}</span></div>
        {logoutError && <Toast>{logoutError}</Toast>}
        {children}
      </main>

      <nav className="bottom-nav" aria-label={copy.primaryNavigation}>
        {navigation.map((item, index) => (
          <a key={item.label} className={`nav-item${(active === 'Home' && index === 0) || active === item.label ? ' is-active' : ''}`} href={item.href} aria-current={(active === 'Home' && index === 0) || active === item.label ? 'page' : undefined} onClick={() => setActive(item.label)}>
            <span className="nav-icon" aria-hidden="true">{item.icon}</span><span>{item.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
