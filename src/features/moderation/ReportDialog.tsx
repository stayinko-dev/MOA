import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { submitReport, type ReportTargetType } from './reportApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; targetType: ReportTargetType; targetId: string; onClose: () => void; onSubmitted: () => void };
const reasons = ['Spam', 'Harassment or bullying', 'Hate or discrimination', 'Sexual content', 'Violence or threats', 'Scam or misleading content', 'Other'];

export function ReportDialog({ client, targetType, targetId, onClose, onSubmitted }: Props) {
  const [category, setCategory] = useState(reasons[0]);
  const [details, setDetails] = useState('');
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  closeRef.current = onClose;
  busyRef.current = busy;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const firstField = dialog?.querySelector<HTMLElement>('select, input, textarea') ?? dialog?.querySelector<HTMLElement>('button:not(:disabled)');
    (firstField ?? dialog)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!busyRef.current) closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'))
        .filter((element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, []);

  function updateReportField(update: () => void) {
    update();
    setRequestId(crypto.randomUUID());
    setError('');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      await submitReport(client, targetType, targetId, `${category}${details.trim() ? `\n\n${details.trim()}` : ''}`, requestId);
      onSubmitted();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Your report could not be sent.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="home-feed-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section ref={dialogRef} className="home-feed-composer report-dialog" role="dialog" aria-modal="true" aria-labelledby="report-dialog-title" tabIndex={-1}>
        <header><div><span className="home-feed-eyebrow">HELP KEEP MOA SAFE</span><h2 id="report-dialog-title">Report this {targetType.replace('_', ' ')}</h2></div><button type="button" aria-label="Close report form" disabled={busy} onClick={onClose}>×</button></header>
        <p className="report-dialog-note">Our moderation team will review the original content and your reason.</p>
        <form onSubmit={(event) => void submit(event)}>
          <label>Reason<select value={category} onChange={(event) => updateReportField(() => setCategory(event.target.value))}>{reasons.map((reason) => <option key={reason}>{reason}</option>)}</select></label>
          <label>Details (optional)<textarea value={details} onChange={(event) => updateReportField(() => setDetails(event.target.value))} maxLength={900} rows={4} placeholder="Add context that can help us review this report." /></label>
          {error && <p role="alert" className="report-dialog-error">{error}</p>}
          <footer><span>Your report is private.</span><button type="submit" disabled={busy}>{busy ? 'Sending…' : error ? 'Retry report' : 'Send report'}</button></footer>
        </form>
      </section>
    </div>
  );
}
