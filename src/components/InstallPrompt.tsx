import { useEffect, useState } from 'react';
import { useLocale } from '../i18n/locale';
import { useAuth } from '../features/auth/AuthProvider';
import { shouldShowInstall } from '../features/batch/batch25Tools';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const DISMISS_KEY = 'moa-install-dismissed';

/**
 * PWA install guidance, following the standard pattern: use the browser's
 * install prompt when offered (Android/Chrome), show the Share-sheet hint
 * on iOS Safari, stay hidden when already installed or dismissed.
 */
export function InstallPrompt() {
  const { copy } = useLocale();
  const { status } = useAuth();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Never cover the sign-in form (password field, log-in and
    // forgot-password buttons sit at the bottom of the auth card on
    // mobile). Offer installation only once the member is signed in.
    if (status !== 'signedIn') { setVisible(false); return; }
    const standalone = (typeof window.matchMedia === 'function'
        && window.matchMedia('(display-mode: standalone)').matches)
      || (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    try {
      // "Not now" silences the prompt for 30 days, then it may offer
      // once more (batch unit 25); it never nags inside the window.
      if (!shouldShowInstall(window.localStorage.getItem(DISMISS_KEY))) return;
    } catch { /* show once for this session */ }

    const onInstalled = () => setVisible(false);
    window.addEventListener('appinstalled', onInstalled);
    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) {
      setVisible(true);
      return () => window.removeEventListener('appinstalled', onInstalled);
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [status]);

  if (!visible || status !== 'signedIn') return null;

  function dismiss() {
    setVisible(false);
    try { window.localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* session only */ }
  }

  async function install() {
    if (!deferred) { dismiss(); return; }
    await deferred.prompt();
    await deferred.userChoice;
    dismiss();
  }

  return (
    <div className="install-prompt" role="region" aria-label={copy.pwa.installTitle}>
      <div className="install-prompt-text">
        <strong>{copy.pwa.installTitle}</strong>
        <span>{deferred ? copy.pwa.installBody : copy.pwa.iosHint}</span>
      </div>
      {deferred && (
        <button type="button" className="install-prompt-action" onClick={() => void install()}>
          {copy.pwa.install}
        </button>
      )}
      <button type="button" className="install-prompt-dismiss" onClick={dismiss}>
        {copy.pwa.dismiss}
      </button>
    </div>
  );
}
