import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  parseBackupStamp, summarizeAccountSecurity, summarizeBackup,
  summarizeSession, type AccountSecuritySummary,
  type SessionSummary,
} from './batch30Tools';

/**
 * Batch unit 30 panels, no migration:
 * 1. Backup guide under the data-rights download: last
 *    backup stamp from this device only (written by
 *    DataRightsSection on a successful download), freshness
 *    guidance, and where to keep the file. Nothing is
 *    reported anywhere.
 * 2. Account security check + session/device guidance:
 *    facts from the auth user/session objects only, unknown
 *    stays unknown, and "sign out other devices" is the
 *    real Supabase action behind a confirm step — there is
 *    no fake device list.
 */

export const BACKUP_STAMP_KEY = 'moa-last-backup-at';

export function BackupGuidePanel() {
  const { copy } = useLocale();
  const text = copy.batch30Tools;
  const [stamp] = useState<string | null>(() => {
    try {
      return parseBackupStamp(localStorage.getItem(BACKUP_STAMP_KEY));
    } catch {
      return null;
    }
  });
  const summary = summarizeBackup(stamp);
  const statusText = summary.status === 'never' ? text.backupNever
    : summary.status === 'fresh'
      ? text.backupFresh.replace('{days}', String(summary.daysSince))
      : summary.status === 'due'
        ? text.backupDue.replace('{days}', String(summary.daysSince))
        : text.backupOverdue.replace(
          '{days}', String(summary.daysSince));
  return (
    <section className="seed-card batch30-card" aria-labelledby="batch30-backup-title">
      <h4 id="batch30-backup-title">{text.backupTitle}</h4>
      <p role="status">{statusText}</p>
      <ul className="data-rights-list">
        {text.backupGuide.map((item) => <li key={item}>{item}</li>)}
      </ul>
      <p className="data-rights-note">{text.backupDeviceNote}</p>
    </section>
  );
}

type SecurityState = {
  security: AccountSecuritySummary;
  session: SessionSummary;
  email: string | null;
};

export function AccountSecurityPanel({ visibility }: {
  visibility: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch30Tools;
  const [state, setState] = useState<SecurityState | null>(null);
  const [failed, setFailed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) { if (!cancelled) setFailed(true); return; }
      const [{ data: userData, error: userError },
        { data: sessionData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.auth.getSession(),
      ]);
      if (cancelled) return;
      const user = userData?.user;
      if (userError || !user) { setFailed(true); return; }
      const providers = (user.identities ?? [])
        .map((identity) => identity.provider)
        .filter((provider): provider is string => Boolean(provider));
      setState({
        email: user.email ?? null,
        security: summarizeAccountSecurity({
          emailConfirmedAt: user.email_confirmed_at ?? null,
          providers,
          createdAt: user.created_at ?? null,
          lastSignInAt: user.last_sign_in_at ?? null,
          visibility,
        }),
        session: summarizeSession({
          expiresAt: sessionData?.session?.expires_at ?? null,
          lastSignInAt: user.last_sign_in_at ?? null,
          userAgent: navigator.userAgent,
        }),
      });
    })().catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [visibility]);

  async function signOutOthers() {
    const supabase = getSupabaseClient();
    if (!supabase || busy) return;
    setBusy(true); setNote(null);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) throw error;
      setNote(text.sessionOthersDone);
      setConfirming(false);
    } catch {
      setNote(text.sessionOthersError);
    } finally {
      setBusy(false);
    }
  }

  const itemLabel = (key: string): string => {
    if (key === 'emailConfirmed') return text.securityEmail;
    if (key === 'signInMethod') return text.securityMethod;
    if (key === 'profileVisibility') return text.securityVisibility;
    return text.securityLastSignIn;
  };
  const statusLabel = (status: string): string => {
    if (status === 'ok') return text.securityOk;
    if (status === 'attention') return text.securityAttention;
    if (status === 'info') return text.securityInfo;
    return text.securityUnknown;
  };

  return (
    <section className="seed-card batch30-card" aria-labelledby="batch30-security-title">
      <h4 id="batch30-security-title">{text.securityTitle}</h4>
      {failed && <p role="alert">{text.securityError}</p>}
      {!failed && !state && <p role="status">{text.securityLoading}</p>}
      {state && (
        <>
          <p>
            {text.securitySummary
              .replace('{ok}', String(state.security.okCount))
              .replace('{attention}', String(state.security.attentionCount))
              .replace('{unknown}', String(state.security.unknownCount))}
          </p>
          <ul className="batch30-checklist">
            {state.security.items.map((item) => (
              <li key={item.key}>
                <span>{itemLabel(item.key)}</span>
                <strong data-status={item.status}>
                  {statusLabel(item.status)}
                  {item.detail ? ` · ${item.detail}` : ''}
                </strong>
              </li>
            ))}
          </ul>
          {state.security.accountAgeDays !== null && (
            <p>
              {text.securityAccountAge.replace(
                '{days}', String(state.security.accountAgeDays))}
            </p>
          )}
          <h4>{text.sessionTitle}</h4>
          <p>
            {text.sessionDevice
              .replace('{device}', text.deviceNames[state.session.device.device])
              .replace('{browser}', text.browserNames[state.session.device.browser])}
          </p>
          {state.session.expiresInMinutes !== null && (
            <p>
              {state.session.expiresSoon
                ? text.sessionExpiresSoon
                : text.sessionExpires.replace(
                  '{minutes}', String(state.session.expiresInMinutes))}
            </p>
          )}
          <p className="data-rights-note">{text.sessionNote}</p>
          {!confirming ? (
            <button
              type="button"
              className="seed-card-button"
              onClick={() => setConfirming(true)}
            >
              {text.sessionOthers}
            </button>
          ) : (
            <>
              <p role="alert">{text.sessionOthersConfirm}</p>
              <button
                type="button"
                className="seed-card-button"
                disabled={busy}
                onClick={() => void signOutOthers()}
              >
                {busy ? text.sessionOthersBusy : text.sessionOthersYes}
              </button>
              <button
                type="button"
                className="batch30-cancel"
                disabled={busy}
                onClick={() => setConfirming(false)}
              >
                {text.sessionOthersCancel}
              </button>
            </>
          )}
          {note && <p className="profile-saved" role="status">{note}</p>}
        </>
      )}
    </section>
  );
}
