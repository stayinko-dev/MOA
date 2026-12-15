import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import {
  SUPPORT_STATUSES, type SupportCategory, type SupportStatus,
} from '../profile/myUnit';
import {
  listSupportQueue, updateSupportRequest, type SupportRequest,
} from '../profile/supportApi';
import { recordAudit } from './adminApi';

/**
 * Admin support queue: oldest open requests first, reply + status in
 * place. The reply is what the member sees in MY help & contact.
 * Every change writes an audit summary (ids and status only, never
 * the reply body). Before the MY migration is applied this reads as
 * preparing, not as an empty queue.
 */
export function AdminSupportPanel({ onChanged }: { onChanged?: () => void }) {
  const { copy, locale } = useLocale();
  const text = copy.myTools;
  const [rows, setRows] = useState<SupportRequest[] | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRows(null); setPreparing(false); setFailed(false);
    try {
      const queue = await listSupportQueue();
      setRows(queue);
      setDrafts(Object.fromEntries(
        queue.map((row) => [row.id, row.adminReply ?? '']),
      ));
    } catch (loadError) {
      setRows([]);
      if (loadError instanceof Error
        && loadError.message === 'support-unavailable') {
        setPreparing(true);
      } else {
        setFailed(true);
      }
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function apply(row: SupportRequest, status: SupportStatus) {
    if (busyId) return;
    setBusyId(row.id); setError(null); setNotice(null);
    try {
      const reply = drafts[row.id] ?? '';
      await updateSupportRequest(row.id, {
        status,
        adminReply: reply.trim() ? reply : null,
      });
      await recordAudit('support.update', 'support_request', row.id, { status });
      setRows((prev) => (prev ?? []).map((item) => (
        item.id === row.id
          ? { ...item, status, adminReply: reply.trim() ? reply.trim() : null }
          : item
      )));
      setNotice(text.adminSupportDone);
      onChanged?.();
    } catch (applyError) {
      setError(applyError instanceof Error
        && applyError.message === 'support-unavailable'
        ? text.adminQueuePreparing
        : copy.admin.actionError);
    } finally {
      setBusyId(null);
    }
  }

  if (rows === null) {
    return (
      <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
        {[0, 1].map((i) => (
          <div key={i} className="feed-skeleton-card">
            <div className="feed-skeleton-line short" />
            <div className="feed-skeleton-line" />
          </div>
        ))}
      </div>
    );
  }
  if (preparing) return <p className="feed-empty">{text.adminQueuePreparing}</p>;
  if (failed) {
    return (
      <section className="feed-error" role="alert">
        <p>{copy.admin.loadError}</p>
        <button type="button" onClick={() => void load()}>{copy.admin.retry}</button>
      </section>
    );
  }

  return (
    <section aria-label={text.adminQueueTitle}>
      <h3 className="home-section-title">{text.adminQueueTitle}</h3>
      <p className="feed-sample-note">{text.adminQueueNote}</p>
      {error && <p className="feed-compose-error" role="alert">{error}</p>}
      {notice && <p className="report-done" role="status">{notice}</p>}
      {rows.length === 0 ? (
        <p className="feed-empty">{text.adminQueueEmpty}</p>
      ) : rows.map((row) => (
        <article key={row.id} className="admin-support-card">
          <div className="my-request-head">
            <strong>{row.subject}</strong>
            <span className="my-request-status">{text.status[row.status]}</span>
          </div>
          <small>
            {text.categories[row.category as SupportCategory] ?? row.category}
            {' · '}{formatDateTime(row.createdAt, locale)}
            {' · '}{row.userId}
          </small>
          <p className="my-request-body">{row.body}</p>
          <textarea
            className="admin-support-reply"
            rows={3}
            value={drafts[row.id] ?? ''}
            placeholder={text.adminReplyPlaceholder}
            aria-label={text.adminReplyPlaceholder}
            onChange={(event) => setDrafts((prev) => ({
              ...prev, [row.id]: event.target.value,
            }))}
          />
          <div className="admin-actions">
            <button
              type="button"
              className="feed-chip is-on"
              disabled={busyId === row.id || !(drafts[row.id] ?? '').trim()}
              onClick={() => void apply(row, 'answered')}
            >
              {text.adminSaveReply}
            </button>
            {SUPPORT_STATUSES.filter((status) => status !== row.status)
              .map((status) => (
                <button
                  key={status}
                  type="button"
                  className="feed-chip"
                  disabled={busyId === row.id}
                  onClick={() => void apply(row, status)}
                >
                  {text.adminMarkStatus.replace('{status}', text.status[status])}
                </button>
              ))}
          </div>
        </article>
      ))}
    </section>
  );
}
