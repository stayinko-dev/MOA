import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Toast } from '../../components/ui/Toast';
import { useLocale } from '../../i18n/locale';
import { useAuth } from './AuthProvider';
import { resendConfirmationEmail, sendPasswordReset, signInWithEmail, signInWithProvider, signUpWithEmail, updatePassword, type SupportedOAuthProvider } from './authApi';

type ScreenMode = 'login' | 'signup' | 'reset';
const consentVersions = { termsVersion: '2026-12-13', privacyVersion: '2026-12-13' };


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
  const { copy, locale } = useLocale();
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
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  // "Check your email" popup after signup / password-reset request.
  const [emailNotice, setEmailNotice] = useState<{ kind: 'signup' | 'reset'; email: string } | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendBusy, setResendBusy] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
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
    cardRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    const field = cardRef.current?.querySelector<HTMLInputElement>('input[type="email"], input[type="password"]');
    field?.focus({ preventScroll: true });
  }, [mode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => setResendCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown > 0]);

  const authReady = status === 'signedOut' || status === 'signedIn';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (mode === 'signup' && (!acceptedTerms || !acceptedPrivacy)) {
      setErrorMessage(text.consentRequired);
      return;
    }
    if ((mode === 'signup' || recoveryMode) && password !== confirmPassword) {
      setErrorMessage(text.passwordMismatch);
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const result = await signInWithEmail(email, password);
        if (result.error) setErrorMessage(result.error.message);
      } else if (mode === 'signup') {
        const result = await signUpWithEmail(email, password, consentVersions);
        if (result.error) setErrorMessage(result.error.message);
        else if (result.data?.session) setSuccessMessage(text.accountReady);
        else {
          setEmailNotice({ kind: 'signup', email: email.trim() });
          setResendCooldown(30);
          setNoticeMessage(null);
          setNoticeError(null);
        }
      } else if (recoveryMode) {
        const result = await updatePassword(password);
        if (result.error) setErrorMessage(result.error.message);
        else {
          setSuccessMessage(text.passwordUpdated);
          clearRecoveryMode();
          setMode('login');
          setPassword('');
        }
      } else {
        const result = await sendPasswordReset(email);
        if (result.error) setErrorMessage(result.error.message);
        else {
          setEmailNotice({ kind: 'reset', email: email.trim() });
          setResendCooldown(30);
          setNoticeMessage(null);
          setNoticeError(null);
        }
      }
    } catch (requestError) {
      setErrorMessage(requestError instanceof Error ? requestError.message : text.unavailable);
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
      if (result.error) setNoticeError(result.error.message);
      else {
        setNoticeMessage(text.emailResent);
        setResendCooldown(30);
      }
    } catch (requestError) {
      setNoticeError(requestError instanceof Error ? requestError.message : text.unavailable);
    } finally {
      setResendBusy(false);
    }
  }

  function confirmEmailConfirmed() {
    clearEmailConfirmed();
    // With a session AppContent now shows the feed; without one the
    // sign-in form below is the next step.
    if (!session) setMode('login');
  }

  async function startOAuth(provider: SupportedOAuthProvider) {
    setErrorMessage(null);
    setBusy(true);
    try {
      const result = await signInWithProvider(provider);
      if (result.error) setErrorMessage(result.error.message);
    } catch (requestError) {
      setErrorMessage(requestError instanceof Error ? requestError.message : text.unavailable);
    } finally {
      setBusy(false);
    }
  }

  const title = mode === 'reset' ? (recoveryMode ? text.resetTitle : text.forgotPassword) : text.title;

  return (
    <section className="auth-layout" aria-labelledby="auth-title">
      <div className="auth-story">
        <span className="eyebrow">{locale === 'en' ? 'A PLACE TO BELONG' : '함께하는 공간'}</span>
        <h2>{locale === 'en' ? 'Good things happen when you find your people.' : '나와 맞는 사람을 만나면 좋은 일이 시작돼요.'}</h2>
        <p>{locale === 'en' ? 'Share what you love. Find a community that feels like yours.' : '좋아하는 것을 나누고, 나에게 맞는 커뮤니티를 찾아보세요.'}</p>
        <div className="guest-preview">
          <span className="guest-preview-label">{copy.guest.previewLabel}</span>
          <h3>{copy.guest.topicsTitle}</h3>
          <ul className="guest-topics">{copy.guest.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
          <h3>{copy.guest.meetupsTitle}</h3>
          <ul className="guest-meetups">{copy.guest.meetups.map((meetup) => <li key={meetup.title}><strong>{meetup.title}</strong><span>{meetup.meta}</span></li>)}</ul>
          <p className="guest-preview-note">{copy.guest.previewNote}</p>
        </div>
        <div className="auth-story-mark" aria-hidden="true">M<span>●</span></div>
      </div>

      <div className="auth-card" ref={cardRef}>
        <span className="eyebrow">{mode === 'login' ? text.eyebrowLogin : mode === 'signup' ? text.eyebrowSignup : text.eyebrowReset}</span>
        <h2 id="auth-title">{title}</h2>
        <p className="auth-subtitle">{mode === 'reset' && !recoveryMode ? text.resetSubtitle : text.subtitle}</p>

        {status === 'unavailable' && <Toast>{text.configNotice}</Toast>}
        {status === 'loading' && <Toast kind="success">{text.loading}</Toast>}
        {sessionError && <Toast>{sessionError}</Toast>}
        {sessionError && <p className="auth-link-hint">{text.expiredLinkHint}</p>}
        {errorMessage && <Toast>{errorMessage}</Toast>}
        {successMessage && <Toast kind="success">{successMessage}</Toast>}

        {mode !== 'reset' && (
          <div className="oauth-list" aria-label={text.continueWith}>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('google')}><GoogleMark />{text.continueWith} {text.google}</Button>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('apple')}><AppleMark />{text.continueWith} {text.apple}</Button>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('kakao')}><KakaoMark />{text.continueWith} {text.kakao}</Button>
          </div>
        )}

        {mode !== 'reset' && <div className="auth-divider"><span>{locale === 'en' ? 'or with email' : '또는 이메일로'}</span></div>}

        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          {!recoveryMode && <TextField id="auth-email" label={text.email} type="email" value={email} autoComplete="email" required onChange={(event) => setEmail(event.target.value)} />}
          {(mode === 'login' || mode === 'signup' || recoveryMode) && <TextField id="auth-password" label={recoveryMode ? text.resetTitle : text.password} type="password" value={password} minLength={mode === 'signup' || recoveryMode ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required onChange={(event) => setPassword(event.target.value)} />}
          {(mode === 'signup' || recoveryMode) && <TextField id="auth-confirm-password" label={text.confirmPassword} type="password" value={confirmPassword} minLength={8} autoComplete="new-password" required onChange={(event) => setConfirmPassword(event.target.value)} />}

          {mode === 'signup' && (
            <fieldset className="consent-list">
              <legend>{locale === 'en' ? 'Required agreements' : '필수 동의'}</legend>
              <label><input type="checkbox" required checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /> <span>{text.terms} <small>v{consentVersions.termsVersion}</small></span></label>
              <label><input type="checkbox" required checked={acceptedPrivacy} onChange={(event) => setAcceptedPrivacy(event.target.checked)} /> <span>{text.privacy} <small>v{consentVersions.privacyVersion}</small></span></label>
              <p><a href={`${import.meta.env.BASE_URL}terms.html`} target="_blank" rel="noreferrer">{text.viewTerms}</a> · <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">{text.viewPrivacy}</a></p>
            </fieldset>
          )}

          <Button className="auth-submit" type="submit" disabled={!authReady || busy}>
            {busy ? text.sending : mode === 'login' ? text.login : mode === 'signup' ? text.signup : recoveryMode ? text.savePassword : text.sendResetLink}
            {!busy && <span aria-hidden="true">↗</span>}
          </Button>
        </form>

        {mode === 'login' && <Button variant="text" type="button" className="forgot-link" onClick={() => { setMode('reset'); setErrorMessage(null); setSuccessMessage(null); }}>{text.forgotPassword}</Button>}
        {!recoveryMode && <div className="auth-switch">
          {mode === 'login' ? <><span>{text.noAccount}</span><Button variant="text" type="button" onClick={() => { setMode('signup'); setErrorMessage(null); }}>{text.signup}</Button></> : <><span>{text.hasAccount}</span><Button variant="text" type="button" onClick={() => { setMode('login'); setErrorMessage(null); }}>{text.backToLogin}</Button></>}
        </div>}
      </div>

      {emailNotice && (
        <div className="auth-modal-backdrop">
          <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-notice-title">
            <span className="auth-modal-mark" aria-hidden="true">✉</span>
            <h3 id="auth-notice-title">{emailNotice.kind === 'signup' ? text.confirmSentTitle : text.resetSentTitle}</h3>
            <p>{emailNotice.kind === 'signup' ? text.confirmSentBody : text.resetSentBody} <strong>{emailNotice.email}</strong></p>
            <p className="auth-modal-hint">{emailNotice.kind === 'signup' ? text.confirmSentHint : text.resetSentHint}</p>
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
          <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-confirmed-title">
            <span className="auth-modal-mark" aria-hidden="true">✓</span>
            <h3 id="auth-confirmed-title">{text.confirmedTitle}</h3>
            <p>{session ? text.confirmedBody : text.confirmedSignInBody}</p>
            <div className="auth-modal-actions">
              <Button type="button" onClick={confirmEmailConfirmed}>{text.confirmButton}</Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}


