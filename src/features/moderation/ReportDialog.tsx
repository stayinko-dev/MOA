import { useState, type FormEvent } from 'react';
import { useDialogAccessibility } from '../../components/useDialogAccessibility';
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
  const dialogRef = useDialogAccessibility<HTMLElement>(onClose, busy);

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
