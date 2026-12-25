import { useState, type CSSProperties, type ReactNode } from 'react';
import { useLocale } from '../../i18n/locale';
import { updatePassword } from '../auth/authApi';
import { PasswordInput } from '../../components/ui/PasswordInput';

/**
 * Essential settings hub (batch 188): six top categories only —
 * profile, notifications, display, language, support, app info.
 * Existing panels are passed in as slots and reused as-is; payment,
 * social login and biometrics stay out until the owner reopens them.
 * Inline styles keep the entry CSS bundle under its ceiling.
 */
const box: CSSProperties = { display: 'grid', gap: 10, marginTop: 14 };
const cat: CSSProperties = {
  border: '1px solid var(--border)', borderRadius: 'var(--radius-card)',
  background: 'var(--surface)', padding: '4px 16px',
};
const summary: CSSProperties = {
  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  minHeight: 52, fontWeight: 700, fontSize: 15, cursor: 'pointer',
  listStyle: 'none',
};
const body: CSSProperties = { padding: '4px 0 16px', display: 'grid', gap: 12 };

function Category({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details style={cat}>
      <summary style={summary}>
        <span>{title}</span>
        <span aria-hidden="true">›</span>
      </summary>
      <div style={body}>{children}</div>
    </details>
  );
}

function PasswordChange() {
  const { locale } = useLocale();
  const ko = locale === 'ko';
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function submit() {
    if (busy) return;
    setNote(null); setFailed(false);
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setFailed(true);
      setNote(ko ? '영문과 숫자를 섞어 8자 이상으로 적어 주세요.' : 'Use 8+ characters with letters and numbers.');
      return;
    }
    setBusy(true);
    const result = await updatePassword(password);
    setBusy(false);
    if (result.error) {
      setFailed(true);
      setNote(ko ? '비밀번호를 바꾸지 못했어요. 다시 시도해 주세요.' : 'Could not change the password. Try again.');
    } else {
      setPassword('');
      setNote(ko ? '비밀번호를 바꿨어요.' : 'Password changed.');
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }} style={{ display: 'grid', gap: 8 }}>
      <strong style={{ fontSize: 14.5 }}>{ko ? '비밀번호 변경' : 'Change password'}</strong>
      <PasswordInput
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoComplete="new-password"
        placeholder={ko ? '새 비밀번호 (영문+숫자 8자 이상)' : 'New password (letters + numbers, 8+)'}
        aria-label={ko ? '새 비밀번호' : 'New password'}
      />
      <button type="submit" className="feed-chip is-on" disabled={busy} style={{ justifySelf: 'start' }}>
        {busy ? (ko ? '바꾸는 중…' : 'Changing…') : (ko ? '비밀번호 바꾸기' : 'Change password')}
      </button>
      {note && (
        <p className={failed ? 'feed-compose-error' : 'profile-saved'}
          role={failed ? 'alert' : 'status'}>{note}</p>
      )}
    </form>
  );
}

export function SettingsHub({
  onEditProfile, onOpenNotifications, onLogout,
  safety, display, support, dataRights, deleteAccount,
}: {
  onEditProfile: () => void;
  onOpenNotifications?: () => void;
  onLogout?: () => void;
  safety: ReactNode;
  display: ReactNode;
  support: ReactNode;
  dataRights: ReactNode;
  deleteAccount: ReactNode;
}) {
  const { copy, locale, toggleLocale } = useLocale();
  const ko = locale === 'ko';
  const base = import.meta.env.BASE_URL;
  const row = (title: string, hint: string, onClick?: () => void) => (
    <button type="button" className="my-settings-row" onClick={onClick}>
      <span><strong>{title}</strong><small>{hint}</small></span>
      <span aria-hidden="true">›</span>
    </button>
  );

  return (
    <div style={box}>
      <Category title={ko ? '내 프로필' : 'My profile'}>
        {row(copy.myTools.settingsEditProfile, copy.myTools.settingsEditHint, onEditProfile)}
        <PasswordChange />
        {safety}
      </Category>

      <Category title={ko ? '알림' : 'Notifications'}>
        {onOpenNotifications
          ? row(
            ko ? '전체·푸시 알림' : 'All & push notifications',
            copy.myTools.settingsNotificationsHint,
            onOpenNotifications,
          )
          : <p className="feed-empty">{ko ? '준비 중이에요.' : 'Preparing.'}</p>}
      </Category>

      <Category title={ko ? '화면' : 'Display'}>
        {display}
      </Category>

      <Category title={ko ? '언어' : 'Language'}>
        <div className="feed-visibility" role="group" aria-label={ko ? '언어 설정' : 'Language'}>
          {(['ko', 'en'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={locale === value}
              className={locale === value ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => { if (locale !== value) toggleLocale(); }}>
              {value === 'ko' ? '한국어' : 'English'}
            </button>
          ))}
        </div>
      </Category>

      <Category title={ko ? '고객지원' : 'Support'}>
        <p className="feed-sample-note">
          {ko ? '1:1 문의와 오류 신고는 아래 문의하기로 보내 주세요.' : 'Send 1:1 questions and bug reports with the form below.'}
        </p>
        {support}
      </Category>

      <Category title={ko ? '앱 정보' : 'App info'}>
        <p className="feed-sample-note">MOAFANS {ko ? '버전' : 'version'} 0.1.0</p>
        <p className="profile-policy-links">
          <a href={`${base}terms.html`} target="_blank" rel="noreferrer">{copy.profile.policyTerms}</a>
          {' · '}
          <a href={`${base}privacy.html`} target="_blank" rel="noreferrer">{copy.profile.policyPrivacy}</a>
          {' · '}
          <a href={`${base}community-policy.html`} target="_blank" rel="noreferrer">{copy.profile.policyCommunity}</a>
        </p>
        {dataRights}
        {onLogout && (
          <button type="button" className="profile-logout" onClick={onLogout}>
            {copy.header.logout}
          </button>
        )}
        {deleteAccount}
      </Category>
    </div>
  );
}
