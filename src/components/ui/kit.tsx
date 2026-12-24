import {
  useEffect, useRef, useState,
  type CSSProperties, type PropsWithChildren, type ReactNode,
} from 'react';
import './kit.css';

/* Batch 172 UI kit: one simple implementation per pattern, native
   elements first (details/summary, scroll-snap) so error handling
   stays trivial. Motion is CSS-only and reduced-motion safe. */

export function Reveal({ children, index = 0, className = '' }:
  PropsWithChildren<{ index?: number; className?: string }>) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined'
      || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setShown(true);
        observer.disconnect();
      }
    }, { threshold: 0.12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref}
      className={`ui-reveal${shown ? ' is-in' : ''} ${className}`.trim()}
      style={{ '--reveal-delay': `${Math.min(index, 6) * 70}ms` } as CSSProperties}>
      {children}
    </div>
  );
}

export type AccordionItem = { title: string; body: string };

export function Accordion({ items, label }: { items: AccordionItem[]; label: string }) {
  return (
    <div className="ui-accordion" aria-label={label}>
      {items.map((item) => (
        <details key={item.title} className="ui-accordion-item">
          <summary>{item.title}<span aria-hidden="true">⌄</span></summary>
          <p>{item.body}</p>
        </details>
      ))}
    </div>
  );
}

export type DropdownItem = { label: string; onSelect: () => void };

export function Dropdown({ label, items, className = '' }:
  { label: string; items: DropdownItem[]; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details ref={ref} className={`ui-dropdown ${className}`.trim()}>
      <summary aria-haspopup="menu">{label}<span aria-hidden="true">⌄</span></summary>
      <div className="ui-dropdown-menu" role="menu">
        {items.map((item) => (
          <button key={item.label} type="button" role="menuitem"
            onClick={() => { ref.current?.removeAttribute('open'); item.onSelect(); }}>
            {item.label}
          </button>
        ))}
      </div>
    </details>
  );
}

export function Tooltip({ label, children }: PropsWithChildren<{ label: string }>) {
  return (
    <span className="ui-tooltip" data-tooltip={label} tabIndex={0} aria-label={label}>
      {children}
    </span>
  );
}

export function Drawer({ open, label, closeLabel, onClose, children }:
  PropsWithChildren<{ open: boolean; label: string; closeLabel: string; onClose: () => void }>) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="ui-drawer-backdrop" role="presentation" onClick={onClose}>
      <aside className="ui-drawer" role="dialog" aria-modal="true" aria-label={label}
        onClick={(event) => event.stopPropagation()}>
        <div className="ui-drawer-head">
          <strong>{label}</strong>
          <button type="button" aria-label={closeLabel} onClick={onClose}>×</button>
        </div>
        {children}
      </aside>
    </div>
  );
}

export function Modal({ label, onClose, children }:
  PropsWithChildren<{ label: string; onClose: () => void }>) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="ui-modal-backdrop" role="presentation" onClick={onClose}>
      <section className="ui-modal" role="dialog" aria-modal="true" aria-label={label}
        tabIndex={-1} autoFocus onClick={(event) => event.stopPropagation()}>
        {children}
      </section>
    </div>
  );
}

export type TabItem = { id: string; label: string };

export function Tabs({ items, active, label, onSelect }:
  { items: TabItem[]; active: string; label: string; onSelect: (id: string) => void }) {
  return (
    <div className="ui-tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" role="tab"
          aria-selected={active === item.id}
          className={active === item.id ? 'is-on' : ''}
          onClick={() => onSelect(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function Carousel({ label, prevLabel, nextLabel, children }:
  PropsWithChildren<{ label: string; prevLabel: string; nextLabel: string }>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const step = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: reduced ? 'auto' : 'smooth' });
  };
  return (
    <div className="ui-carousel">
      <div className="ui-carousel-controls">
        <button type="button" aria-label={prevLabel} onClick={() => step(-1)}>‹</button>
        <button type="button" aria-label={nextLabel} onClick={() => step(1)}>›</button>
      </div>
      <div ref={trackRef} className="ui-carousel-track" role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}

export function SkeletonCard({ label }: { label: string }) {
  return (
    <div className="ui-skeleton-card" role="status" aria-label={label}>
      <span className="ui-skeleton ui-skeleton-photo" aria-hidden="true" />
      <span className="ui-skeleton ui-skeleton-line short" aria-hidden="true" />
      <span className="ui-skeleton ui-skeleton-line" aria-hidden="true" />
    </div>
  );
}

export type { ReactNode };
