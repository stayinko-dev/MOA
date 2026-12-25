import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type PropsWithChildren,
} from 'react';
import type { en } from './en';

export type Locale = 'en' | 'ko';
export type Copy = typeof en;
type LocaleContextValue = { locale: Locale; copy: Copy; toggleLocale: () => void };
const LocaleContext = createContext<LocaleContextValue | null>(null);

// Only the selected dictionary is downloaded. Both files used to sit in
// the entry chunk (~250 KB together); now each is its own lazy chunk
// and the other language loads on first toggle. Loaded dictionaries
// are cached for the session so toggling back is instant.
const loaded = new Map<Locale, Copy>();
const pending = new Map<Locale, Promise<Copy>>();

export function loadDictionary(locale: Locale): Promise<Copy> {
  const cached = loaded.get(locale);
  if (cached) return Promise.resolve(cached);
  let request = pending.get(locale);
  if (!request) {
    request = (locale === 'ko' ? import('./ko') : import('./en'))
      .then((module) => {
        const copy = (locale === 'ko'
          ? (module as typeof import('./ko')).ko
          : (module as typeof import('./en')).en) as Copy;
        loaded.set(locale, copy);
        pending.delete(locale);
        return copy;
      })
      .catch((error: unknown) => {
        pending.delete(locale);
        throw error;
      });
    pending.set(locale, request);
  }
  return request;
}

function initialLocale(): Locale {
  // A manual choice always wins; otherwise follow the browser language,
  // the same order Instagram/Facebook use on first visit.
  try {
    const saved = window.localStorage.getItem('moa-locale');
    if (saved === 'ko' || saved === 'en') return saved;
  } catch { /* fall through to browser language */ }
  const languages = window.navigator.languages?.length
    ? window.navigator.languages
    : [window.navigator.language];
  return languages.some((language) => language?.toLowerCase().startsWith('ko')) ? 'ko' : 'en';
}

export function LocaleProvider({ children }: PropsWithChildren) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [copy, setCopy] = useState<Copy | null>(() => loaded.get(locale) ?? null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const copyLocale = useRef<Locale | null>(copy ? locale : null);

  useEffect(() => { document.documentElement.lang = locale; }, [locale]);

  useEffect(() => {
    if (copyLocale.current === locale && copy) return;
    let cancelled = false;
    setFailed(false);
    loadDictionary(locale)
      .then((dictionary) => {
        if (cancelled) return;
        copyLocale.current = locale;
        setCopy(dictionary);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
    // `copy` is read only to skip a reload of the dictionary already shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, attempt]);

  const toggleLocale = useCallback(() => {
    setLocale((current) => {
      const next = current === 'en' ? 'ko' : 'en';
      try { window.localStorage.setItem('moa-locale', next); } catch { /* Preference remains available for this session. */ }
      document.documentElement.lang = next;
      return next;
    });
  }, []);

  // While the other dictionary downloads, keep reporting the locale
  // whose copy is actually on screen so dates and labels never mix.
  const value = useMemo<LocaleContextValue | null>(() => (
    copy ? { locale: copyLocale.current ?? locale, copy, toggleLocale } : null
  ), [locale, copy, toggleLocale]);

  if (!value) {
    // No dictionary yet: a quiet skeleton instead of wrong-language
    // copy. While toggling, the previous dictionary stays on screen
    // (copy is non-null), so this only shows on first load.
    return (
      <main className="screen-skeleton" role="status" aria-label="MOAFANS">
        <div className="feed-skeleton-card">
          <div className="feed-skeleton-line short" />
          <div className="feed-skeleton-photo" />
          <div className="feed-skeleton-line" />
          <div className="feed-skeleton-line" />
        </div>
        {failed && (
          <button type="button" className="feed-chip"
            onClick={() => setAttempt((count) => count + 1)}>
            다시 시도 / Retry
          </button>
        )}
      </main>
    );
  }
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used inside LocaleProvider');
  return context;
}
