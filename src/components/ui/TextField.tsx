import type { InputHTMLAttributes } from 'react';
import { PasswordInput } from './PasswordInput';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; id: string; error?: string };
export function TextField({ label, id, error, type, ...props }: TextFieldProps) {
  const fieldProps = {
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined,
    ...props,
  };
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {type === 'password'
        ? <PasswordInput {...fieldProps} />
        : <input type={type} {...fieldProps} />}
      {error && <span id={`${id}-error`} className="field-error">{error}</span>}
    </div>
  );
}
