import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { MoreMenu } from '../../components/ui/MoreMenu';
import { TextField } from '../../components/ui/TextField';
import { Toast } from '../../components/ui/Toast';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import { useLocale } from '../../i18n/locale';
import { preferredScrollBehavior } from '../../lib/display';
import { useAuth } from './AuthProvider';
import { GuestNeighborhoodCards } from '../direction/DirectionPanels';
import { resendConfirmationEmail, sendPasswordReset, signInWithEmail, signInWithProvider, signUpWithEmail, updatePassword, type SupportedOAuthProvider } from './authApi';

type ScreenMode = 'login' | 'signup' | 'reset';
const consentVersions = { termsVersion: '2026-12-15', privacyVersion: '2026-12-15', communityPolicyVersion: '2026-12-15' };

type AuthCopy = ReturnType<typeof useLocale>['copy']['auth'];

// Supabase returns English server messages; never show them raw. Map the
// known auth failures to localized copy (Instagram/Facebook pattern) and
// fall back to a generic localized message for anything unknown.
export function localizeAuthError(message: string | null | undefined, text: AuthCopy): string {
  const raw = (message ?? '').toLowerCase();
  if (raw.includes('invalid login credentials') || raw.includes('invalid_credentials')) return text.errorInvalidCredentials;
  if (raw.includes('email not confirmed') || raw.includes('not confirmed')) return text.errorEmailNotConfirmed;
  if (raw.includes('already registered') || raw.includes('already exists') || raw.includes('account may already exist') || raw.includes('user_already_exists')) return text.errorAlreadyRegistered;
  if (raw.includes('password should be') || raw.includes('weak password') || raw.includes('at least 8') || raw.includes('at least 6')) return text.errorWeakPassword;
  if (raw.includes('invalid email') || raw.includes('unable to validate email') || raw.includes('email address') && raw.includes('invalid')) return text.errorInvalidEmail;
  if (raw.includes('rate limit') || raw.includes('too many') || raw.includes('over_email_send_rate_limit') || raw.includes('over_request_rate_limit')) return text.errorRateLimit;
  if (raw.includes('load failed') || raw.includes('failed to fetch') || raw.includes('network') || raw.includes('fetch')) return text.errorNetwork;
  if (raw.includes('provider is not enabled') || raw.includes('unsupported provider') || raw.includes('provider not enabled') || raw.includes('validation_failed')) return text.errorProviderUnavailable;
  if (raw.includes('otp_expired') || raw.includes('expired') || raw.includes('access_denied')) return text.errorLinkExpired;
  if (raw.includes('supabase') || raw.includes('not configured') || raw.includes('connect supabase')) return text.unavailable;
  return text.errorGeneric;
}



export function isWeakPasswordMix(password: string): boolean {
  return password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password);
}
export function loginCooldownSeconds(failures: number): number {
  return failures >= 5 ? 30 : 0;
}

function GoogleMark() {
  return (<svg className="provider-mark" width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>);
}
function AppleMark() {
  return (<svg className="provider-mark" width="18" height="18" viewBox="0 0 384 512" aria-hidden="true"><path fill="currentColor" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>);
}
function KakaoMark() {
  return (<svg className="provider-mark" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="6" fill="#FEE500"/><path fill="#3C1E1E" d="M12 5.2c-3.9 0-7 2.5-7 5.6 0 2 1.3 3.8 3.3 4.8-.1.5-.5 2-.6 2.3 0 .1 0 .2.1.3.1.1.2 0 .3 0 .4-.3 2.4-1.6 2.7-1.8.4.1.8.1 1.2.1 3.9 0 7-2.5 7-5.7s-3.1-5.6-7-5.6z"/></svg>);
}

export function AuthScreen() {
  const { copy, locale, toggleLocale } = useLocale();
  const { status, recoveryMode, error: sessionError, clearRecoveryMode, emailConfirmed, clearEmailConfirmed, session } = useAuth();
  const text = copy.auth;
  const [mode, setMode] = useState<ScreenMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; confirmPassword?: string; consent?: string }>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  // "Check your email" popup after signup / password-reset request.
  const [emailNotice, setEmailNotice] = useState<{ kind: 'signup' | 'reset'; email: string } | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendBusy, setResendBusy] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [loginFailures, setLoginFailures] = useState(0);
  const [loginCooldown, setLoginCooldown] = useState(0);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const confirmedRef = useRef<HTMLDivElement>(null);
  useFocusTrap(noticeRef, Boolean(emailNotice), () => setEmailNotice(null));
  useFocusTrap(confirmedRef, Boolean(emailConfirmed && !emailNotice));
  const firstModeRender = useRef(true);

  useEffect(() => {
    if (recoveryMode) setMode('reset');
  }, [recoveryMode]);

  // On mobile the story panel sits above the card, so switching mode
  // (e.g. tapping "Forgot password?") shrinks the card below the fold
  // and looks like nothing happened. Bring the card into view and put
  // focus on its first field so the change is unmistakable.
  useEffect(() => {
    if (firstModeRender.current) { firstModeRender.current = false; return; }
    cardRef.current?.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'start' });
    const field = cardRef.current?.querySelector<HTMLInputElement>('input[type="email"], #auth-password');
    field?.focus({ preventScroll: true });
  }, [mode]);

  useEffect(() => {
    if (loginCooldown <= 0) return;
    const timer = window.setInterval(() => setLoginCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [loginCooldown > 0]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown > 0]);

  const authReady = status === 'signedOut' || status === 'signedIn';

  function switchMode(next: ScreenMode) {
    setMode(next);
    setErrorMessage(null);
    setSuccessMessage(null);
    setFieldErrors({});
  }
  function goToSignup() { switchMode('signup'); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Inline validation under each field instead of browser bubbles.
    const errors: typeof fieldErrors = {};
    if (!recoveryMode) {
      if (!email.trim()) errors.email = text.emailRequired;
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = text.emailInvalid;
    }
    if (mode === 'login' || mode === 'signup' || recoveryMode) {
      if (!password) errors.password = text.passwordRequired;
      else if ((mode === 'signup' || recoveryMode) && isWeakPasswordMix(password)) errors.password = text.passwordWeakMix;
    }
    if (mode === 'signup' || recoveryMode) {
      if (!confirmPassword) errors.confirmPassword = text.confirmRequired;
      else if (password && password !== confirmPassword) errors.confirmPassword = text.passwordMismatch;
    }
    if (mode === 'signup' && (!acceptedTerms || !acceptedPrivacy)) errors.consent = text.consentRequired;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      if (errors.consent) cardRef.current?.querySelector<HTMLInputElement>('.consent-all input')?.focus();
      return;
    }
    if (mode === 'login' && loginCooldown > 0) return;

    setBusy(true);
    try {
      if (mode === 'login') {
        const result = await signInWithEmail(email, password);
        if (result.error) {
          setErrorMessage(localizeAuthError(result.error.message, text));
          setNeedsConfirmation(/not confirmed/i.test(result.error.message ?? ''));
          if (/invalid login credentials|invalid_credentials/i.test(result.error.message ?? '')) {
            const next = loginFailures + 1;
            setLoginFailures(next);
            setLoginCooldown(loginCooldownSeconds(next));
          }
        } else { setLoginFailures(0); setNeedsConfirmation(false); }
      } else if (mode === 'signup') {
        const result = await signUpWithEmail(email, password, consentVersions);
        if (result.error) setErrorMessage(localizeAuthError(result.error.message, text));
        else if (result.data?.session) setSuccessMessage(text.accountReady);
        else {
          setEmailNotice({ kind: 'signup', email: email.trim() });
          setResendCooldown(30);
          setNoticeMessage(null);
          setNoticeError(null);
        }
      } else if (recoveryMode) {
        const result = await updatePassword(password);
        if (result.error) setErrorMessage(localizeAuthError(result.error.message, text));
        else {
          setSuccessMessage(text.passwordUpdated);
          clearRecoveryMode();
          setMode('login');
          setPassword('');
        }
      } else {
        const result = await sendPasswordReset(email);
        if (result.error) setErrorMessage(localizeAuthError(result.error.message, text));
        else {
          setEmailNotice({ kind: 'reset', email: email.trim() });
          setResendCooldown(30);
          setNoticeMessage(null);
          setNoticeError(null);
        }
      }
    } catch (requestError) {
      setErrorMessage(requestError instanceof Error ? localizeAuthError(requestError.message, text) : text.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  function closeEmailNotice() {
    setEmailNotice(null);
    setNoticeMessage(null);
    setNoticeError(null);
    setPassword('');
    setConfirmPassword('');
    setMode('login');
  }

  async function resendNoticeEmail() {
    if (!emailNotice || resendBusy || resendCooldown > 0) return;
    setResendBusy(true);
    setNoticeError(null);
    try {
      const result = emailNotice.kind === 'signup'
        ? await resendConfirmationEmail(emailNotice.email)
        : await sendPasswordReset(emailNotice.email);
      if (result.error) setNoticeError(localizeAuthError(result.error.message, text));
      else {
        setNoticeMessage(text.emailResent);
        setResendCooldown(30);
      }
    } catch (requestError) {
      setNoticeError(requestError instanceof Error ? localizeAuthError(requestError.message, text) : text.errorGeneric);
    } finally {
      setResendBusy(false);
    }
  }

  async function resendFromLogin() {
    if (!email.trim() || resendBusy || resendCooldown > 0) {
      if (!email.trim()) setFieldErrors((c) => ({ ...c, email: text.emailRequired }));
      return;
    }
    setResendBusy(true);
    try {
      const result = await resendConfirmationEmail(email.trim());
      if (result.error) setErrorMessage(localizeAuthError(result.error.message, text));
      else { setSuccessMessage(text.emailResent); setResendCooldown(30); }
    } finally { setResendBusy(false); }
  }

  function confirmEmailConfirmed() {
    clearEmailConfirmed();
    // With a session AppContent now shows the feed; without one the
    // sign-in form below is the next step.
    if (!session) setMode('login');
  }

  async function startOAuth(provider: SupportedOAuthProvider) {
    setErrorMessage(null);
    // Social signup records the same consent as email signup: both
    // agreements must be accepted before leaving for the provider.
    if (mode === 'signup' && (!acceptedTerms || !acceptedPrivacy)) {
      setFieldErrors((current) => ({ ...current, consent: text.consentRequired }));
      cardRef.current?.querySelector<HTMLInputElement>('.consent-all input')?.focus();
      return;
    }
    setBusy(true);
    try {
      const result = await signInWithProvider(provider);
      if (result.error) setErrorMessage(localizeAuthError(result.error.message, text));
    } catch (requestError) {
      setErrorMessage(requestError instanceof Error ? localizeAuthError(requestError.message, text) : text.errorGeneric);
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'reset' ? (recoveryMode ? text.resetTitle : text.forgotPassword) : mode === 'signup' ? text.signupTitle : text.title;
  const subtitle = mode === 'reset' && !recoveryMode ? text.resetSubtitle : mode === 'signup' ? text.signupSubtitle : text.subtitle;
  const socialLabel = (provider: string) => text.continueWith.replace('{provider}', provider);

  return (
    <main id="main-content" tabIndex={-1} className="auth-layout" aria-labelledby="auth-title">
      <div className="auth-intro">
        <div className="auth-intro-top">
          <button type="button" className="auth-brand" aria-label="MOAFANS" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>MOA<span className="brand-fans">FANS</span></button>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <button type="button" className="auth-language" aria-label={copy.header.language} onClick={toggleLocale}>{text.languageToggle}</button>
            <MoreMenu
              label={copy.direction172.more}
              items={[
                { label: text.login, onSelect: () => { switchMode('login'); cardRef.current?.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'start' }); } },
                { label: text.signup, onSelect: () => { goToSignup(); cardRef.current?.scrollIntoView?.({ behavior: preferredScrollBehavior(), block: 'start' }); } },
              ]} />
          </span>
        </div>
        <h2>{text.introTitle}</h2>
        <p>{text.introBody}</p>
        <div className="auth-intro-actions">
          <Button type="button" onClick={goToSignup}>{text.start}</Button>
          <Button variant="secondary" type="button" onClick={() => switchMode('login')}>{text.login}</Button>
        </div>
      </div>

      <div className="auth-card" ref={cardRef}>
        <h2 id="auth-title">{title}</h2>
        <p className="auth-subtitle">{subtitle}</p>

        {status === 'unavailable' && <Toast>{text.configNotice}</Toast>}
        {status === 'loading' && <Toast kind="success">{text.loading}</Toast>}
        {sessionError && <Toast>{localizeAuthError(sessionError, text)}</Toast>}
        {sessionError && <p className="auth-link-hint">{text.expiredLinkHint}</p>}
        {successMessage && <Toast kind="success">{successMessage}</Toast>}

        {mode !== 'reset' && (
          <div className="oauth-list">
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('google')}><GoogleMark />{socialLabel(text.google)}</Button>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('apple')}><AppleMark />{socialLabel(text.apple)}</Button>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('kakao')}><KakaoMark />{socialLabel(text.kakao)}</Button>
          </div>
        )}

        {mode !== 'reset' && <div className="auth-divider"><span>{locale === 'en' ? 'or with email' : '또는 이메일로'}</span></div>}

        <form className="auth-form" noValidate onSubmit={(event) => void submit(event)}>
          {!recoveryMode && <TextField id="auth-email" label={text.email} type="email" value={email} autoComplete="email" error={fieldErrors.email} onChange={(event) => { setEmail(event.target.value); setFieldErrors((c) => ({ ...c, email: undefined })); }} />}
          {(mode === 'login' || mode === 'signup' || recoveryMode) && <TextField id="auth-password" label={recoveryMode ? text.resetTitle : text.password} type="password" value={password} hint={mode === 'signup' || recoveryMode ? text.passwordHint : undefined} error={fieldErrors.password} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onChange={(event) => { setPassword(event.target.value); setFieldErrors((c) => ({ ...c, password: undefined })); }} />}
          {(mode === 'signup' || recoveryMode) && <TextField id="auth-confirm-password" label={text.confirmPassword} type="password" value={confirmPassword} error={fieldErrors.confirmPassword} autoComplete="new-password" onChange={(event) => { setConfirmPassword(event.target.value); setFieldErrors((c) => ({ ...c, confirmPassword: undefined })); }} />}

          {mode === 'signup' && (
            <fieldset className="consent-list">
              <legend>{locale === 'en' ? 'Required agreements' : '필수 동의'}</legend>
              <label className="consent-all"><input type="checkbox" checked={acceptedTerms && acceptedPrivacy} onChange={(event) => { setAcceptedTerms(event.target.checked); setAcceptedPrivacy(event.target.checked); if (event.target.checked) setFieldErrors((c) => ({ ...c, consent: undefined })); }} /> <span><strong>{text.agreeAll}</strong></span></label>
              <label><input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /> <span>{text.terms}</span></label>
              <label><input type="checkbox" checked={acceptedPrivacy} onChange={(event) => setAcceptedPrivacy(event.target.checked)} /> <span>{text.privacy}</span></label>
              <p><a href={`${import.meta.env.BASE_URL}terms.html`} target="_blank" rel="noreferrer">{text.viewTerms}</a> · <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">{text.viewPrivacy}</a> · <a href={`${import.meta.env.BASE_URL}community-policy.html`} target="_blank" rel="noreferrer">{text.viewCommunityPolicy}</a></p>
              {fieldErrors.consent && <span className="field-error" role="alert">{fieldErrors.consent}</span>}
            </fieldset>
          )}

          {errorMessage && <Toast>{errorMessage}</Toast>}
          {mode === 'login' && loginFailures >= 3 && loginCooldown <= 0 && <p className="auth-link-hint">{text.loginFailHint}</p>}
          {mode === 'login' && loginCooldown > 0 && <p className="auth-link-hint" role="alert">{text.loginCooldown.replace('{seconds}', String(loginCooldown))}</p>}
          {(needsConfirmation || sessionError) && mode === 'login' && (
            <Button variant="secondary" type="button" disabled={resendBusy || resendCooldown > 0} onClick={() => void resendFromLogin()}>
              {resendCooldown > 0 ? text.resendCooldown.replace('{seconds}', String(resendCooldown)) : text.resendConfirmation}
            </Button>
          )}
          <Button className="auth-submit" type="submit" disabled={!authReady || busy || (mode === 'login' && loginCooldown > 0)}>
            {busy ? text.sending : mode === 'login' ? text.login : mode === 'signup' ? text.signup : recoveryMode ? text.savePassword : text.sendResetLink}
          </Button>
        </form>

        {mode === 'login' && <Button variant="text" type="button" className="forgot-link" onClick={() => switchMode('reset')}>{text.forgotPassword}</Button>}
        {!recoveryMode && (mode === 'reset'
          ? <div className="auth-switch"><Button variant="text" type="button" onClick={() => switchMode('login')}>{text.backToLogin}</Button></div>
          : <div className="auth-switch">
              {mode === 'login' ? <><span>{text.noAccount}</span><Button variant="text" type="button" onClick={goToSignup}>{text.signup}</Button></> : <><span>{text.hasAccount}</span><Button variant="text" type="button" onClick={() => switchMode('login')}>{text.backToLogin}</Button></>}
            </div>)}
      </div>

      <div className="guest-preview guest-luxury">
        <GuestNeighborhoodCards onJoin={goToSignup} />
      </div>

      {emailNotice && (
        <div className="auth-modal-backdrop">
          <div className="auth-modal" ref={noticeRef} role="dialog" aria-modal="true" aria-labelledby="auth-notice-title" tabIndex={-1}>
            <span className="auth-modal-mark" aria-hidden="true">✉</span>
            <h3 id="auth-notice-title">{emailNotice.kind === 'signup' ? text.confirmSentTitle : text.resetSentTitle}</h3>
            <p>{emailNotice.kind === 'signup' ? text.confirmSentBody : text.resetSentBody} <strong>{emailNotice.email}</strong></p>
            <p className="auth-modal-hint">{emailNotice.kind === 'signup' ? text.confirmSentHint : text.resetSentHint}</p>
            {emailNotice.kind === 'reset' && <p className="auth-modal-hint">{text.resetOldLinkHint}</p>}
            {noticeError && <Toast>{noticeError}</Toast>}
            {noticeMessage && <Toast kind="success">{noticeMessage}</Toast>}
            <div className="auth-modal-actions">
              <Button variant="secondary" type="button" disabled={resendBusy || resendCooldown > 0} onClick={() => void resendNoticeEmail()}>
                {resendCooldown > 0 ? text.resendCooldown.replace('{seconds}', String(resendCooldown)) : text.resendEmail}
              </Button>
              <Button type="button" onClick={closeEmailNotice}>{text.confirmButton}</Button>
            </div>
          </div>
        </div>
      )}

      {emailConfirmed && !emailNotice && (
        <div className="auth-modal-backdrop">
          <div className="auth-modal" ref={confirmedRef} role="dialog" aria-modal="true" aria-labelledby="auth-confirmed-title" tabIndex={-1}>
            <span className="auth-modal-mark" aria-hidden="true">✓</span>
            <h3 id="auth-confirmed-title">{text.confirmedTitle}</h3>
            <p>{session ? text.confirmedBody : text.confirmedSignInBody}</p>
            <div className="auth-modal-actions">
              <Button type="button" onClick={confirmEmailConfirmed}>{session ? text.confirmedStart : text.confirmedLogin}</Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}


