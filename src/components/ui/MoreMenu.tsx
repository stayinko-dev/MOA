import { useRef, type CSSProperties } from 'react';

/* Batch 187: the ☰ menu. Signed out it holds login / sign up,
   signed in my info / settings / log out — nothing else.
   Inline styles keep it out of the entry CSS bundle, whose
   ceiling the shared kit stylesheet would push over. */

export type MoreMenuItem = { label: string; onSelect: () => void };

const summaryStyle: CSSProperties = {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  width: 44, minHeight: 44, padding: 0, border: '1px solid var(--border)',
  borderRadius: 999, cursor: 'pointer', listStyle: 'none',
  fontSize: 20, lineHeight: 1, background: 'var(--surface)', color: 'var(--text)',
};

const menuStyle: CSSProperties = {
  position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 40,
  minWidth: 180, padding: 6, border: '1px solid var(--border)',
  borderRadius: 14, background: 'var(--surface)',
  boxShadow: '0 14px 36px rgba(61,47,35,.14)',
};

const itemStyle: CSSProperties = {
  display: 'block', width: '100%', minHeight: 44, padding: '10px 12px',
  border: 0, borderRadius: 9, background: 'none', textAlign: 'left',
  font: 'inherit', color: 'var(--text)', cursor: 'pointer',
};

export function MoreMenu({ label, items }: { label: string; items: MoreMenuItem[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={ref} style={{ position: 'relative' }}>
      <summary aria-haspopup="menu" aria-label={label} style={summaryStyle}>
        <span aria-hidden="true">☰</span>
      </summary>
      <div role="menu" style={menuStyle}>
        {items.map((item) => (
          <button key={item.label} type="button" role="menuitem" style={itemStyle}
            onClick={() => { ref.current?.removeAttribute('open'); item.onSelect(); }}>
            {item.label}
          </button>
        ))}
      </div>
    </details>
  );
}
