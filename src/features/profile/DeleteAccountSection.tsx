import { useEffect, useState } from 'react';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { useLocale } from '../../i18n/locale';
import {
  deleteMyAccount, getAccountDeletionInfo, isDeletionConfirmed,
  type AccountDeletionInfo,
} from './deleteAccountApi';

/**
 * Danger zone at the bottom of the profile screen: explains exactly what
 * account deletion removes, requires typing the username (or DELETE) and,
 * for email/password accounts, re-entering the password. On success the
 * local session is cleared by deleteMyAccount, which returns the app to
 * the sign-in screen.
 */
export function DeleteAccountSection({ username }: { username: string }) {
  const { copy } = useLocale();
  const text = copy.accountDeletion;
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<AccountDeletionInfo | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open || info) return;
    let cancelled = false;
    getAccountDeletionInfo()
      .then((loaded) => { if (!cancelled) setInfo(loaded); })
      .catch(() => {
        // Without the identity we cannot tell whether to ask for a
        // password; assume email/password so deletion stays gated. The
        // API re-checks and skips the password for OAuth-only accounts.
        if (!cancelled) setInfo({ email: null, hasPassword: true });
      });
    return () => { cancelled = true; };
  }, [open, info]);

  const confirmed = isDeletionConfirmed(confirmText, username);
  const passwordReady = !info?.hasPassword || password.length > 0;
  const canDelete = confirmed && passwordReady && !busy;

  async function handleDelete() {
    if (!canDelete) return;
    setBusy(true);
    setErrorCode(null);
    try {
      await deleteMyAccount({ password: info?.hasPassword ? password : undefined });
      setDone(true);
    } catch (error) {
      setErrorCode(error instanceof Error ? error.message : 'failed');
    } finally {
      setBusy(false);
      setPassword('');
    }
  }

  function close() {
    setOpen(false);
    setConfirmText('');
    setPassword('');
    setErrorCode(null);
  }

  const errorMessage = errorCode === 'wrong-password' ? text.wrongPassword
    : errorCode === 'unavailable' ? text.unavailable
      : errorCode === 'session-expired' || errorCode === 'not-signed-in'
        ? text.sessionExpired
        : errorCode ? text.failed : null;

  return (
    <section className="account-delete" aria-labelledby="account-delete-title">
      <h3 id="account-delete-title" className="profile-posts-title">{text.title}</h3>
      <p className="account-delete-intro">{text.intro}</p>

      {done ? (
        <p className="profile-saved" role="status">{text.done}</p>
      ) : !open ? (
        <button
          type="button"
          className="account-delete-open"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          {text.open}
        </button>
      ) : (
        <div className="account-delete-panel">
          <p className="account-delete-scope-title">{text.scopeTitle}</p>
          <ul className="account-delete-scope">
            {text.scope.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="account-delete-irreversible">{text.irreversible}</p>

          <label className="profile-field">
            <span>{text.confirmLabel.replace('{username}', username)}</span>
            <input
              value={confirmText}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              placeholder={text.confirmPlaceholder}
              disabled={busy}
              onChange={(event) => setConfirmText(event.target.value)}
            />
          </label>

          {info?.hasPassword ? (
            <label className="profile-field">
              <span>{text.passwordLabel}</span>
              <PasswordInput
                value={password}
                autoComplete="current-password"
                disabled={busy}
                onChange={(event) => setPassword(event.target.value)}
              />
              <small>{text.passwordHint}</small>
            </label>
          ) : info ? (
            <p className="account-delete-oauth-note">{text.oauthNote}</p>
          ) : null}

          {errorMessage && (
            <p className="feed-compose-error" role="alert">
              {errorMessage}
              {errorCode === 'unavailable' && (
                <>
                  {' '}
                  <a
                    href={`${import.meta.env.BASE_URL}privacy.html`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {text.unavailableContact}
                  </a>
                </>
              )}
            </p>
          )}

          <div className="profile-form-actions">
            <button
              type="button"
              className="profile-cancel"
              disabled={busy}
              onClick={close}
            >
              {text.cancel}
            </button>
            <button
              type="button"
              className="account-delete-confirm"
              disabled={!canDelete}
              onClick={() => void handleDelete()}
            >
              {busy ? text.deleting : text.delete}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
