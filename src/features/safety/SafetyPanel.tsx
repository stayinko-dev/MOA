import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate } from '../../lib/datetime';
import {
  listMyReports, type BlockedMember, type MyReport,
} from './safetyApi';
import {
  filterBlockedMembers, parseReportReason, summarizeMyReports,
  type BlockedSort,
} from './safetyTools';

/**
 * Safety & blocking section inside MY settings: searchable/sortable
 * blocked list with an unblock confirmation, my report history
 * (target kind + status only, never who it was about), and the safety
 * / privacy guides. All of it reads existing blocks/reports rows —
 * no migration needed.
 */
export function SafetyPanel({ blocked, blockedFailed, onUnblock }: {
  /** null while loading; empty array when nobody is blocked. */
  blocked: BlockedMember[] | null;
  blockedFailed: boolean;
  onUnblock: (member: BlockedMember) => Promise<void>;
}) {
  const { copy, locale } = useLocale();
  const text = copy.safetyTools;
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BlockedSort>('recent');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [unblockError, setUnblockError] = useState<string | null>(null);
  const [reports, setReports] = useState<MyReport[] | null>(null);
  const [reportsFailed, setReportsFailed] = useState(false);
  const [openGuide, setOpenGuide] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listMyReports()
      .then((rows) => { if (!cancelled) setReports(rows); })
      .catch(() => {
        if (cancelled) return;
        setReports([]);
        setReportsFailed(true);
      });
    return () => { cancelled = true; };
  }, []);

  async function handleUnblock(member: BlockedMember) {
    setUnblockError(null);
    try {
      await onUnblock(member);
      setConfirmId(null);
    } catch {
      setUnblockError(copy.safety.unblockError);
    }
  }

  const visibleBlocked = blocked === null
    ? []
    : filterBlockedMembers(blocked, query, sort);
  const summary = reports === null ? null : summarizeMyReports(reports);

  const guideSections = [
    { key: 'guide', title: text.guideTitle, items: text.guide },
    { key: 'privacy', title: text.privacyTitle, items: text.privacy },
  ];

  return (
    <>
      <h4 className="my-subsection-title">{copy.safety.blockedTitle}</h4>
      <p className="feed-sample-note">{copy.safety.blockedNote}</p>
      {unblockError && (
        <p className="feed-compose-error" role="alert">{unblockError}</p>
      )}
      {blocked === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : blockedFailed ? (
        <p className="feed-empty">{text.blockedLoadError}</p>
      ) : blocked.length === 0 ? (
        <p className="feed-empty">{copy.safety.blockedEmpty}</p>
      ) : (
        <>
          <div className="safety-blocked-tools">
            <input
              type="search"
              value={query}
              placeholder={text.blockedSearchPlaceholder}
              aria-label={text.blockedSearch}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="feed-visibility" role="group"
              aria-label={text.blockedSearch}>
              {(['recent', 'name'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={sort === value}
                  className={sort === value ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setSort(value)}
                >
                  {value === 'recent'
                    ? text.blockedSortRecent
                    : text.blockedSortName}
                </button>
              ))}
            </div>
          </div>
          {visibleBlocked.length === 0 ? (
            <p className="feed-empty">{text.blockedNoMatch}</p>
          ) : (
            <ul className="blocked-list">
              {visibleBlocked.map((member) => (
                <li key={member.id} className="blocked-row">
                  <span>
                    <strong>
                      {member.displayName || copy.safety.blockedMember}
                    </strong>
                    {member.username && <span> @{member.username}</span>}
                    <small className="safety-blocked-date">
                      {text.blockedOn.replace(
                        '{date}', formatDate(member.blockedAt, locale))}
                    </small>
                  </span>
                  {confirmId === member.id ? (
                    <span className="safety-unblock-confirm">
                      <span>{text.unblockConfirm}</span>
                      <button type="button" className="feed-chip"
                        onClick={() => void handleUnblock(member)}>
                        {text.unblockConfirmYes}
                      </button>
                      <button type="button" className="feed-chip"
                        onClick={() => setConfirmId(null)}>
                        {text.unblockCancel}
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="feed-chip"
                      onClick={() => setConfirmId(member.id)}>
                      {copy.safety.unblock}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <h4 className="my-subsection-title">{text.myReportsTitle}</h4>
      <p className="feed-sample-note">{text.myReportsNote}</p>
      {reports === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : reportsFailed ? (
        <p className="feed-empty">{text.myReportsError}</p>
      ) : reports.length === 0 ? (
        <p className="feed-empty">{text.myReportsEmpty}</p>
      ) : (
        <>
          {summary && (
            <p className="feed-sample-note">
              {text.myReportsSummary
                .replace('{total}', String(summary.total))
                .replace('{pending}', String(summary.pending))
                .replace('{closed}', String(summary.closed))}
            </p>
          )}
          <ul className="safety-report-list">
            {reports.map((report) => (
              <li key={report.id} className="safety-report-row">
                <span>
                  <strong>{text.reportTarget[report.targetType]}</strong>
                  <span>
                    {' · '}
                    {copy.safety.reasons[parseReportReason(report.reason)]}
                    {' · '}
                    {formatDate(report.createdAt, locale)}
                  </span>
                </span>
                <span className="safety-report-status">
                  {text.reportStatus[report.status]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {guideSections.map((section) => (
        <div key={section.key}>
          <h4 className="my-subsection-title">{section.title}</h4>
          <div className="my-faq-list">
            {section.items.map((item) => {
              const itemKey = `${section.key}:${item.q}`;
              const open = openGuide === itemKey;
              return (
                <div key={itemKey} className="my-faq-item">
                  <button
                    type="button"
                    className="my-faq-question"
                    aria-expanded={open}
                    onClick={() => setOpenGuide(open ? null : itemKey)}
                  >
                    <span>{item.q}</span>
                    <span aria-hidden="true">{open ? '−' : '+'}</span>
                  </button>
                  {open && <p className="my-faq-answer">{item.a}</p>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
