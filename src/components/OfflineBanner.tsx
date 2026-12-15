import { useEffect, useState } from 'react';
import { useLocale } from '../i18n/locale';
import {
  nextConnectionBanner, type ConnectionBanner,
} from '../features/batch/batch25Tools';

/**
 * Connection notice (batch unit 25): while offline a persistent,
 * non-blocking banner explains that live data pauses; when the
 * connection returns it confirms briefly and disappears. It never
 * covers controls (pointer-events: none in CSS) and announces via
 * aria-live instead of stealing focus.
 */
export function OfflineBanner() {
  const { copy } = useLocale();
  const [state, setState] = useState<ConnectionBanner>(() => (
    typeof navigator !== 'undefined' && navigator.onLine === false
      ? 'offline'
      : 'hidden'
  ));

  useEffect(() => {
    const onOffline = () => setState((s) => nextConnectionBanner(s, false));
    const onOnline = () => setState((s) => nextConnectionBanner(s, true));
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    if (state !== 'back-online') return;
    const timer = window.setTimeout(() => setState('hidden'), 4000);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (state === 'hidden') return null;
  const offline = state === 'offline';
  return (
    <div
      className={`offline-banner${offline ? '' : ' is-back'}`}
      role="status"
      aria-live="polite"
    >
      <strong>{offline ? copy.pwa.offlineTitle : copy.pwa.backOnlineTitle}</strong>
      <span>{offline ? copy.pwa.offlineBody : copy.pwa.backOnlineBody}</span>
    </div>
  );
}
