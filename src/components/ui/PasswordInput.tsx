import { useState, type InputHTMLAttributes } from 'react';
import { useLocale } from '../../i18n/locale';

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * Password field with the standard show/hide eye toggle (Instagram /
 * Facebook pattern): the eye sits inside the field on the right, tapping
 * it reveals the typed characters so members can check for typos, and
 * tapping again hides them. The toggle never submits the form and keeps
 * focus in the field.
 */
export function PasswordInput(props: PasswordInputProps) {
  const { copy } = useLocale();
  const [visible, setVisible] = useState(false);
  const label = visible ? copy.auth.hidePassword : copy.auth.showPassword;

  return (
    <span className="password-input">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-eye"
        aria-label={label}
        aria-pressed={visible}
        title={label}
        disabled={props.disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => { event.preventDefault(); setVisible((value) => !value); }}
      >
        {visible ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9.9 4.24A9.5 9.5 0 0 1 12 4c5 0 8.5 4.5 9.5 8a13.2 13.2 0 0 1-2.16 3.19M6.61 6.61A13.5 13.5 0 0 0 2.5 12c1 3.5 4.5 8 9.5 8 1.67 0 3.22-.5 4.58-1.35" />
            <path d="m2 2 20 20" />
            <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.5 12C3.5 8.5 7 4 12 4s8.5 4.5 9.5 8c-1 3.5-4.5 8-9.5 8s-8.5-4.5-9.5-8Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </span>
  );
}
