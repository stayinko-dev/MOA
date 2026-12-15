import { useLocale } from '../../i18n/locale';
import type { OpsStatus } from '../ops/opsApi';
import type { LastSmokeCheck } from '../ops/smokeChecks';
import { evaluateOpsChecklist } from './batch24Tools';

/**
 * Batch unit 24 admin panel, no migration: the operations checklist
 * auto-evaluated from the same live counts the ops tab already
 * loads, plus this device's smoke / accessibility / performance
 * records. Attention items list first; pending is never shown as a
 * fake zero and device-only checks stay manual until done.
 */
export function OpsAutoCheckPanel({
  status,
  smoke,
  accessibilityDone,
  accessibilityTotal,
  performanceMeasured,
}: {
  status: OpsStatus;
  smoke: LastSmokeCheck | null;
  accessibilityDone: number;
  accessibilityTotal: number;
  performanceMeasured: boolean;
}) {
  const { copy } = useLocale();
  const text = copy.batch24Tools;
  const result = evaluateOpsChecklist({
    status, smoke, accessibilityDone, accessibilityTotal, performanceMeasured,
  });
  const itemLabels = text.items as Record<string, string>;
  const stateLabels = text.states as Record<string, string>;

  return (
    <>
      <h4 className="home-section-title">{text.title}</h4>
      <p className="feed-sample-note">{text.body}</p>
      <div className="admin-stats seed-stats">
        <div className="admin-stat">
          <strong>{result.autoPercent}%</strong>
          <span>{text.autoPercent}</span>
        </div>
        <div className="admin-stat">
          <strong>{result.ok}</strong>
          <span>{text.ok}</span>
        </div>
        <div className="admin-stat">
          <strong>{result.attention}</strong>
          <span>{text.attention}</span>
        </div>
        <div className="admin-stat">
          <strong>{result.pending}</strong>
          <span>{text.pending}</span>
        </div>
        <div className="admin-stat">
          <strong>{result.manual}</strong>
          <span>{text.manual}</span>
        </div>
      </div>
      {result.nextActions.length === 0 ? (
        <p className="feed-sample-note" role="status">{text.allClear}</p>
      ) : (
        <ul className="admin-report-list">
          {result.nextActions.map((check) => (
            <li key={check.id} className="admin-report">
              <div className="admin-report-head">
                <span className="admin-report-type">
                  {stateLabels[check.state] ?? check.state}
                </span>
                <span className="admin-report-reason">
                  {itemLabels[check.id] ?? check.id}
                  {check.value !== null ? ` · ${check.value}` : ''}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="feed-sample-note">{text.note}</p>
    </>
  );
}
