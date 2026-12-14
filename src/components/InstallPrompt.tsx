import { useEffect, useState } from 'react';
import { useLocale } from '../i18n/locale';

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
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const standalone = (typeof window.matchMedia === 'function'
        && window.matchMedia('(display-mode: standalone)').matches)
      || (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) return;
    try {
      if (window.localStorage.getItem(DISMISS_KEY)) return;
    } catch { /* show once for this session */ }

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) {
      setVisible(true);
      return;
    }
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try { window.localStorage.setItem(DISMISS_KEY, '1'); } catch { /* session only */ }
  }

  async function install() {
    if (!deferred) { dismiss(); return; }
    await deferred.prompt();
    await deferred.userChoice;
    dismiss();
  }

  return (
    <div className="install-prompt" role="dialog" aria-label={copy.pwa.installTitle}>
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
