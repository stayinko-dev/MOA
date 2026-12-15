import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { ActivityEntry } from './batch9Tools';
import { getMyActivityEntries } from './batch9Api';
import {
  annualReportYears, buildAnnualReport, buildPendingGuide,
  meetupCheckinState, readCheckinMarks, writeCheckinMark,
} from './batch35Tools';

/**
 * Batch unit 35 panels, no migration:
 * 1. My annual activity report on MY, from the same activity
 *    entries the calendar loads, with a shareable summary.
 * 2. Meetup self check-in on the meetup detail for
 *    participants: a device-only "I arrived" mark inside the
 *    check-in window, never the official attendance record.
 * 3. Group join-approval waiting guide on the group detail
 *    while my membership is pending.
 */

export function AnnualReportPanel() {
  const { copy, locale } = useLocale();
  const text = copy.batch35Tools;
  const [entries, setEntries] = useState<ActivityEntry[] | null | 'failed'>(
    null);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyActivityEntries()
      .then((result) => { if (!cancelled) setEntries(result ?? 'failed'); })
      .catch(() => { if (!cancelled) setEntries('failed'); });
    return () => { cancelled = true; };
  }, []);

  const years = useMemo(
    () => (Array.isArray(entries) ? annualReportYears(entries) : [year]),
    [entries, year]);
  const report = useMemo(
    () => (Array.isArray(entries) ? buildAnnualReport(entries, year) : null),
    [entries, year]);

  if (entries === null) {
    return (
      <>
        <h3 className="profile-posts-title">{text.annualTitle}</h3>
        <p className="feed-empty" role="status">{text.annualLoading}</p>
      </>
    );
  }
  if (entries === 'failed' || !report) {
    return (
      <>
        <h3 className="profile-posts-title">{text.annualTitle}</h3>
        <p className="feed-empty">{text.annualError}</p>
      </>
    );
  }

  const monthName = (monthIndex: number) => new Intl.DateTimeFormat(
    locale === 'ko' ? 'ko-KR' : 'en-US', { month: 'long' },
  ).format(new Date(report.year, monthIndex, 1));
  const summary = text.annualSummary
    .replace('{year}', String(report.year))
    .replace('{total}', String(report.total))
    .replace('{days}', String(report.activeDays))
    .replace('{posts}', String(report.posts))
    .replace('{checkins}', String(report.checkins))
    .replace('{meetups}', String(report.meetups));

  async function handleShare() {
    setNote(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: text.annualTitle, text: summary });
        setNote(text.annualShared);
        return;
      }
      await navigator.clipboard.writeText(summary);
      setNote(text.annualCopied);
    } catch {
      try {
        await navigator.clipboard.writeText(summary);
        setNote(text.annualCopied);
      } catch {
        setNote(text.annualShareFailed);
      }
    }
  }

  const rows: { label: string; value: string }[] = [
    { label: text.annualPosts, value: String(report.posts) },
    { label: text.annualCheckins, value: String(report.checkins) },
    { label: text.annualMeetups, value: String(report.meetups) },
    { label: text.annualActiveDays, value: String(report.activeDays) },
    { label: text.annualStreak, value: String(report.longestStreak) },
    ...(report.busiestMonth !== null ? [{
      label: text.annualBusiest,
      value: `${monthName(report.busiestMonth)} · ${report.busiestCount}`,
    }] : []),
  ];

  return (
    <>
      <h3 className="profile-posts-title">{text.annualTitle}</h3>
      {years.length > 1 && (
        <div className="feed-chips" role="group" aria-label={text.annualTitle}>
          {years.map((option) => (
            <button key={option} type="button"
              aria-pressed={year === option}
              className={year === option ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setYear(option)}>
              {option}
            </button>
          ))}
        </div>
      )}
      {report.quiet ? (
        <p className="feed-empty">
          {text.annualQuiet.replace('{year}', String(report.year))}
        </p>
      ) : (
        <>
          <p className="batch34-note">{summary}</p>
          <ul className="batch34-recap">
            {rows.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <strong>{row.value}</strong>
              </li>
            ))}
          </ul>
          <div className="batch35-months" aria-hidden="true">
            {report.monthly.map((count, month) => (
              <span key={month} className="batch35-month">
                <span
                  className="batch35-month-bar"
                  style={{
                    height: `${report.busiestCount > 0
                      ? Math.max(8, Math.round(
                        (count / report.busiestCount) * 100)) : 8}%`,
                  }}
                />
                <small>{month + 1}</small>
              </span>
            ))}
          </div>
          <div className="growth-actions">
            <button type="button" className="feed-chip"
              onClick={() => void handleShare()}>
              {text.annualShare}
            </button>
          </div>
          {note && <p className="meetup-join-note" role="status">{note}</p>}
        </>
      )}
      <p className="feed-sample-note">{text.annualNote}</p>
    </>
  );
}

export function MeetupCheckinPanel({ meetupId, startsAt, timezone,
  sample, seed, iAmParticipant }: {
  meetupId: string;
  startsAt: string;
  timezone?: string;
  sample?: boolean;
  seed?: boolean;
  iAmParticipant: boolean;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch35Tools;
  const [marks, setMarks] = useState(() => readCheckinMarks());
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const checkin = meetupCheckinState({
    startsAt,
    sample,
    seed,
    iAmParticipant,
    checkedInAt: marks[meetupId] ?? null,
    now,
  });
  if (checkin.state === 'ineligible') return null;

  const when = (iso: string | null) => (iso
    ? formatDateTime(iso, locale, timezone ?? viewerTimeZone()) : '');

  return (
    <section className="meetup-section" aria-label={text.checkinTitle}>
      <h3>{text.checkinTitle}</h3>
      {checkin.state === 'tooEarly' && (
        <p className="batch34-note">
          {text.checkinTooEarly.replace('{time}', when(checkin.opensAt))}
        </p>
      )}
      {checkin.state === 'open' && (
        <>
          <p className="batch34-note">
            {text.checkinOpen.replace('{time}', when(checkin.closesAt))}
          </p>
          <button type="button" className="feed-publish"
            onClick={() => setMarks(
              writeCheckinMark(meetupId, new Date().toISOString()))}>
            {text.checkinButton}
          </button>
        </>
      )}
      {checkin.state === 'checkedIn' && (
        <>
          <p className="batch34-note" role="status">
            {text.checkinDone.replace('{time}', when(checkin.checkedInAt))}
          </p>
          <button type="button" className="feed-chip"
            onClick={() => setMarks(writeCheckinMark(meetupId, null))}>
            {text.checkinUndo}
          </button>
        </>
      )}
      {checkin.state === 'closed' && (
        <p className="batch34-note">{text.checkinClosed}</p>
      )}
      <p className="batch34-note">{text.checkinNote}</p>
    </section>
  );
}

export function GroupPendingGuidePanel({ groupName, requestedAt }: {
  groupName: string;
  requestedAt?: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch35Tools;
  const guide = buildPendingGuide({ requestedAt });
  return (
    <section className="meetup-section" aria-label={text.pendingTitle}>
      <h3>{text.pendingTitle}</h3>
      <p className="batch34-note" role="status">
        {text.pendingSummary.replace('{group}', groupName)}
        {guide.waitingDays !== null && (
          <> {guide.waitingDays === 0
            ? text.pendingToday
            : text.pendingWaiting.replace(
              '{days}', String(guide.waitingDays))}</>
        )}
      </p>
      <ol className="batch35-steps">
        <li>{text.pendingStep1}</li>
        <li>{text.pendingStep2}</li>
        <li>{text.pendingStep3}</li>
      </ol>
      <p className="batch34-note">{text.pendingMeanwhile}</p>
      {guide.longWait && (
        <p className="batch34-note">{text.pendingLongWait}</p>
      )}
      <p className="batch34-note">{text.pendingNote}</p>
    </section>
  );
}
