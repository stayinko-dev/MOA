import { useLocale } from '../../i18n/locale';
import { summarizeBatch23 } from './batch23Tools';

/**
 * Batch unit 23 admin panel, no migration: CSS split, accessibility
 * and error/empty-state recheck summary for the ops tab. Device-only
 * checks (keyboard, screen reader, 200% text) are listed as manual
 * remaining work; nothing is marked done on hope.
 */
export function CssA11yRecheckPanel() {
  const { copy } = useLocale();
  const text = copy.batch23Tools;
  const summary = summarizeBatch23();
  const itemLabels = text.items as Record<string, string>;

  return (
    <>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>
      <div className="admin-stats seed-stats">
        <div className="admin-stat">
          <strong>{summary.cssSplits}</strong>
          <span>{text.cssSplits}</span>
        </div>
        <div className="admin-stat">
          <strong>{summary.done}</strong>
          <span>{text.done}</span>
        </div>
        <div className="admin-stat">
          <strong>{summary.manual}</strong>
          <span>{text.manual}</span>
        </div>
        <div className="admin-stat">
          <strong>{summary.donePercent}%</strong>
          <span>{text.donePercent}</span>
        </div>
      </div>
      <ul className="admin-report-list">
        {summary.remaining.map((item) => (
          <li key={item.id} className="admin-report">
            <div className="admin-report-head">
              <span className="admin-report-type">{text.manualBadge}</span>
              <span className="admin-report-reason">
                {itemLabels[item.id] ?? item.id}
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="feed-sample-note">{text.note}</p>
    </>
  );
}
