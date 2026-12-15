import { useLocale } from '../../i18n/locale';
import { summarizeLaunchReadiness } from './batch21Tools';

/**
 * Batch unit 21 admin panel, no migration: launch-readiness
 * summary for the ops tab, mirroring docs/launch-checklist.md.
 * Implemented-but-unverified gates and owner-only decisions are
 * listed as remaining work; nothing is marked done on hope.
 */
export function LaunchReadinessPanel() {
  const { copy } = useLocale();
  const text = copy.batch21Tools;
  const summary = summarizeLaunchReadiness();
  const gateLabels = text.gates as Record<string, string>;

  return (
    <>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>
      <div className="admin-stats seed-stats">
        <div className="admin-stat">
          <strong>{summary.donePercent}%</strong>
          <span>{text.donePercent}</span>
        </div>
        <div className="admin-stat">
          <strong>{summary.done}</strong>
          <span>{text.done}</span>
        </div>
        <div className="admin-stat">
          <strong>{summary.pending}</strong>
          <span>{text.pending}</span>
        </div>
        <div className="admin-stat">
          <strong>{summary.owner}</strong>
          <span>{text.owner}</span>
        </div>
      </div>
      <ul className="admin-report-list">
        {summary.remaining.map((gate) => (
          <li key={gate.id} className="admin-report">
            <div className="admin-report-head">
              <span className="admin-report-type">
                {gate.state === 'owner' ? text.ownerBadge : text.pendingBadge}
              </span>
              <span className="admin-report-reason">
                {gateLabels[gate.id] ?? gate.id}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="feed-sample-note">{text.note}</p>
    </>
  );
}
