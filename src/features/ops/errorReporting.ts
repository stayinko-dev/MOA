import { getSupabaseClient } from '../../lib/supabase/client';

/**
 * Client error collection (ops unit).
 *
 * Global `error` / `unhandledrejection` handlers and the React error
 * boundary funnel here. Messages and stacks are scrubbed of personal
 * data before anything leaves the browser, identical errors are
 * deduped per session, and reporting is capped so a render loop can
 * never flood the table. Rows land in `client_errors`
 * (20261215_ops_monitoring_unit.sql); until that migration is applied
 * the insert simply fails silently — error reporting must never become
 * a new error. Admins read the rows in the dashboard Operations tab.
 */

export const APP_VERSION: string =
  (import.meta.env.VITE_APP_VERSION as string | undefined)?.trim() || 'dev';

export type ClientErrorKind = 'error' | 'unhandledrejection' | 'render';

export type ClientErrorPayload = {
  kind: ClientErrorKind;
  message: string;
  stack: string | null;
  route: string;
  app_version: string;
  user_agent: string;
};

/** Remove emails, phone-like numbers, tokens and URL query strings. */
export function scrubPersonalData(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/https?:\/\/[^\s'")]+/g, (url) => url.split('?')[0].split('#')[0])
    .replace(/\b(?:sb_|eyJ)[A-Za-z0-9._-]{8,}\b/g, '[token]')
    .replace(/\b\d[\d\s-]{7,}\d\b/g, '[number]')
    .slice(0, 2000);
}

export function buildPayload(
  kind: ClientErrorKind,
  error: unknown,
  route: string,
  userAgent: string,
): ClientErrorPayload {
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'Unknown error');
  const rawStack = error instanceof Error && error.stack ? error.stack : null;
  return {
    kind,
    message: scrubPersonalData(rawMessage || 'Unknown error'),
    stack: rawStack ? scrubPersonalData(rawStack).slice(0, 4000) : null,
    // Path only: query strings can carry invite codes and auth tokens.
    route: route.split('?')[0].split('#')[0].slice(0, 200),
    app_version: APP_VERSION,
    user_agent: userAgent.slice(0, 300),
  };
}

const seen = new Set<string>();
const MAX_REPORTS_PER_SESSION = 20;
let reported = 0;

export function reportClientError(kind: ClientErrorKind, error: unknown): void {
  try {
    if (reported >= MAX_REPORTS_PER_SESSION) return;
    const payload = buildPayload(
      kind, error,
      typeof window !== 'undefined' ? window.location.pathname : '',
      typeof navigator !== 'undefined' ? navigator.userAgent : '',
    );
    const fingerprint = `${kind}:${payload.message}`;
    if (seen.has(fingerprint)) return;
    seen.add(fingerprint);
    reported += 1;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    void supabase.from('client_errors').insert(payload).then(
      () => undefined,
      () => undefined,
    );
  } catch {
    /* Reporting must never throw. */
  }
}

let installed = false;

export function installGlobalErrorHandlers(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('error', (event) => {
    reportClientError('error', event.error ?? event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportClientError('unhandledrejection', event.reason);
  });
}
