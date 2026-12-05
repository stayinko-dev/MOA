type ToastProps = { children: string; kind?: 'error' | 'success' };
export function Toast({ children, kind = 'error' }: ToastProps) {
  return <p className={`toast toast--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</p>;
}
