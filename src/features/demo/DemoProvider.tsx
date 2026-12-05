import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type Dispatch, type PropsWithChildren } from 'react';
import { DEMO_CREDENTIALS, demoReducer, readDemoState, writeDemoState, type DemoAction, type DemoState } from './demoState';

type DemoContextValue = {
  state: DemoState;
  isDemo: boolean;
  startDemo: (email: string, password: string) => boolean;
  logoutDemo: () => void;
  resetDemo: () => void;
  dispatchDemo: Dispatch<DemoAction>;
};

const DemoContext = createContext<DemoContextValue | null>(null);

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try { return window.localStorage; } catch { return null; }
}

export function DemoProvider({ children }: PropsWithChildren) {
  const [state, dispatchDemo] = useReducer(demoReducer, undefined, () => readDemoState(browserStorage()));

  useEffect(() => {
    writeDemoState(browserStorage(), state);
  }, [state]);

  const startDemo = useCallback((email: string, password: string) => {
    const validEmail = email.trim().toLowerCase() === DEMO_CREDENTIALS.email;
    if (!validEmail || password !== DEMO_CREDENTIALS.password) return false;
    dispatchDemo({ type: 'session/start' });
    return true;
  }, []);
  const logoutDemo = useCallback(() => dispatchDemo({ type: 'session/end' }), []);
  const resetDemo = useCallback(() => dispatchDemo({ type: 'demo/reset' }), []);

  const value = useMemo(() => ({ state, isDemo: state.isDemo, startDemo, logoutDemo, resetDemo, dispatchDemo }), [state, startDemo, logoutDemo, resetDemo]);
  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>;
}

export function useDemo(): DemoContextValue {
  const context = useContext(DemoContext);
  if (!context) throw new Error('useDemo must be used inside DemoProvider');
  return context;
}
