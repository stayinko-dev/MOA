import { useRef, useState } from 'react';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import { useLocale } from '../../i18n/locale';
import {
  REPORT_REASONS, submitReport,
  type ReportReason, type ReportTargetType,
} from './safetyApi';

export type ReportTarget = {
  targetType: ReportTargetType;
  targetId: string;
  snapshot: Record<string, unknown>;
};

/** Modal report form: reason category + optional detail. */
export function ReportDialog({ target, onClose }: {
  target: ReportTarget;
  onClose: () => void;
}) {
  const { copy } = useLocale();
  const [reason, setReason] = useState<ReportReason>('spam');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true, onClose);

  async function handleSubmit() {
    if (busy) return;
    setBusy(true); setFailed(false); setDuplicate(false);
    try {
      await submitReport({ ...target, reason, detail });
      setDone(true);
    } catch (error) {
      if (error instanceof Error && error.message === 'duplicate-report') setDuplicate(true);
      else setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="report-overlay">
      <div className="report-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-label={copy.safety.reportTitle} tabIndex={-1}>
        <h2>{copy.safety.reportTitle}</h2>
        {done ? (
          <>
            <p className="report-done" role="status">{copy.safety.reportDone}</p>
            <button type="button" className="feed-publish" onClick={onClose}>
              {copy.safety.close}
            </button>
          </>
        ) : (
          <>
            <p className="report-subtitle">{copy.safety.reportSubtitle}</p>
            <div className="report-reasons" role="radiogroup" aria-label={copy.safety.reportReason}>
              {REPORT_REASONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={reason === value}
                  className={reason === value ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setReason(value)}
                >
                  {copy.safety.reasons[value]}
                </button>
              ))}
            </div>
            <textarea
              className="feed-comment-editor"
              value={detail}
              maxLength={900}
              placeholder={copy.safety.reportDetailPlaceholder}
              aria-label={copy.safety.reportDetail}
              onChange={(event) => setDetail(event.target.value)}
            />
            {failed && <p className="feed-compose-error" role="alert">{copy.safety.reportError}</p>}
            {duplicate && <p className="report-done" role="status">{copy.safety.duplicateReport}</p>}
            <div className="report-actions">
              <button type="button" className="profile-cancel" disabled={busy} onClick={onClose}>
                {copy.safety.cancel}
              </button>
              <button type="button" className="feed-comment-submit" disabled={busy}
                onClick={() => void handleSubmit()}>
                {busy ? copy.safety.reportSending : copy.safety.reportSubmit}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
