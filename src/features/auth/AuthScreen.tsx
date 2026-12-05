import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { Toast } from '../../components/ui/Toast';
import { useLocale } from '../../i18n/locale';
import { useAuth } from './AuthProvider';
import { DEMO_CREDENTIALS } from '../demo/demoState';
import { sendPasswordReset, signInWithEmail, signInWithProvider, signUpWithEmail, updatePassword, type SupportedOAuthProvider } from './authApi';

type ScreenMode = 'login' | 'signup' | 'reset';
const consentVersions = { termsVersion: '2026-11-27', privacyVersion: '2026-11-27' };

export function AuthScreen({ onStartDemo }: { onStartDemo?: (email: string, password: string) => boolean }) {
  const { copy, locale } = useLocale();
  const { status, recoveryMode, error: sessionError, clearRecoveryMode } = useAuth();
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

  useEffect(() => {
    if (recoveryMode) setMode('reset');
  }, [recoveryMode]);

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
        else setSuccessMessage(result.data?.session ? text.accountReady : text.checkEmail);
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
        else setSuccessMessage(text.resetSent);
      }
    } catch (requestError) {
      setErrorMessage(requestError instanceof Error ? requestError.message : text.unavailable);
    } finally {
      setBusy(false);
    }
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
        <div className="auth-story-mark" aria-hidden="true">M<span>●</span></div>
      </div>

      <div className="auth-card">
        <span className="eyebrow">{locale === 'en' ? 'WELCOME BACK' : '다시 만나 반가워요'}</span>
        <h2 id="auth-title">{title}</h2>
        <p className="auth-subtitle">{text.subtitle}</p>

        {mode === 'login' && (
          <section className="demo-access" aria-label="Local demo access">
            <div className="demo-access-heading"><div><span className="eyebrow">BROWSER-ONLY TEST ACCOUNT</span><h3>Explore MOA in demo mode</h3></div><span className="demo-pill">DEMO</span></div>
            <dl className="demo-credentials">
              <div><dt>Demo ID</dt><dd>{DEMO_CREDENTIALS.email}</dd></div>
              <div><dt>Password</dt><dd>{DEMO_CREDENTIALS.password}</dd></div>
            </dl>
            <p>Sample activity stays in this browser. No Supabase account or server data is used.</p>
            <Button className="demo-start" type="button" onClick={() => {
              const started = onStartDemo?.(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password) ?? false;
              if (!started) setErrorMessage('Demo mode could not start. Please try again.');
            }}>Start demo <span aria-hidden="true">↗</span></Button>
          </section>
        )}

        {status === 'unavailable' && <Toast>{text.configNotice}</Toast>}
        {status === 'loading' && <Toast kind="success">{text.loading}</Toast>}
        {sessionError && <Toast>{sessionError}</Toast>}
        {errorMessage && <Toast>{errorMessage}</Toast>}
        {successMessage && <Toast kind="success">{successMessage}</Toast>}

        {mode !== 'reset' && (
          <div className="oauth-list" aria-label={text.continueWith}>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('google')}><span className="provider-mark provider-mark--google" aria-hidden="true">G</span>{text.continueWith} {text.google}</Button>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('apple')}><span className="provider-mark" aria-hidden="true">●</span>{text.continueWith} {text.apple}</Button>
            <Button variant="secondary" type="button" disabled={!authReady || busy} onClick={() => void startOAuth('kakao')}><span className="provider-mark provider-mark--kakao" aria-hidden="true">K</span>{text.continueWith} {text.kakao}</Button>
          </div>
        )}

        {mode !== 'reset' && <div className="auth-divider"><span>{locale === 'en' ? 'or with email' : '또는 이메일로'}</span></div>}

        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <TextField id="auth-email" label={text.email} type="email" value={email} autoComplete="email" required onChange={(event) => setEmail(event.target.value)} />
          {(mode === 'login' || mode === 'signup' || recoveryMode) && <TextField id="auth-password" label={recoveryMode ? text.resetTitle : text.password} type="password" value={password} minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required onChange={(event) => setPassword(event.target.value)} />}
          {(mode === 'signup' || recoveryMode) && <TextField id="auth-confirm-password" label={text.confirmPassword} type="password" value={confirmPassword} minLength={8} autoComplete="new-password" required onChange={(event) => setConfirmPassword(event.target.value)} />}

          {mode === 'signup' && (
            <fieldset className="consent-list">
              <legend>{locale === 'en' ? 'Required agreements' : '필수 동의'}</legend>
              <label><input type="checkbox" required checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} /> <span>{text.terms} <small>v{consentVersions.termsVersion}</small></span></label>
              <label><input type="checkbox" required checked={acceptedPrivacy} onChange={(event) => setAcceptedPrivacy(event.target.checked)} /> <span>{text.privacy} <small>v{consentVersions.privacyVersion}</small></span></label>
              <p>{text.policyDraft}</p>
            </fieldset>
          )}

          <Button className="auth-submit" type="submit" disabled={!authReady || busy}>
            {busy ? text.sending : mode === 'login' ? text.login : mode === 'signup' ? text.signup : recoveryMode ? text.savePassword : text.forgotPassword}
            {!busy && <span aria-hidden="true">↗</span>}
          </Button>
        </form>

        {mode === 'login' && <Button variant="text" type="button" className="forgot-link" onClick={() => { setMode('reset'); setErrorMessage(null); setSuccessMessage(null); }}>{text.forgotPassword}</Button>}
        <div className="auth-switch">
          {mode === 'login' ? <><span>{text.noAccount}</span><Button variant="text" type="button" onClick={() => { setMode('signup'); setErrorMessage(null); }}>{text.signup}</Button></> : <><span>{text.hasAccount}</span><Button variant="text" type="button" onClick={() => { setMode('login'); setErrorMessage(null); }}>{text.backToLogin}</Button></>}
        </div>
      </div>
    </section>
  );
}

