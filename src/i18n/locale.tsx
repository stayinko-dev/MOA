import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';
import { en } from './en';
import { ko } from './ko';

export type Locale = 'en' | 'ko';
const dictionaries = { en, ko };
type LocaleContextValue = { locale: Locale; copy: typeof en; toggleLocale: () => void };
const LocaleContext = createContext<LocaleContextValue | null>(null);

function initialLocale(): Locale {
  try {
    return window.localStorage.getItem('moa-locale') === 'ko' ? 'ko' : 'en';
  } catch {
    return 'en';
  }
}

export function LocaleProvider({ children }: PropsWithChildren) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const value = useMemo<LocaleContextValue>(() => ({
    locale,
    copy: dictionaries[locale],
    toggleLocale: () => setLocale((current) => {
      const next = current === 'en' ? 'ko' : 'en';
      try { window.localStorage.setItem('moa-locale', next); } catch { /* Preference remains available for this session. */ }
      document.documentElement.lang = next;
      return next;
    }),
  }), [locale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error('useLocale must be used inside LocaleProvider');
  return context;
}
