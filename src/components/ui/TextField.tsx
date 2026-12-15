import type { InputHTMLAttributes } from 'react';
import { PasswordInput } from './PasswordInput';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; id: string; error?: string; hint?: string };
export function TextField({ label, id, error, hint, type, ...props }: TextFieldProps) {
  const fieldProps = {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined,
    ...props,
  };
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {type === 'password'
        ? <PasswordInput {...fieldProps} />
        : <input type={type} {...fieldProps} />}
      {hint && <span id={`${id}-hint`} className="field-hint">{hint}</span>}
      {error && <span id={`${id}-error`} className="field-error" role="alert">{error}</span>}
    </div>
  );
}
