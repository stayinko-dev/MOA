import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import type { Meetup } from '../meetups/meetupsApi';
import {
  getGroupScheduleMeetups, getHallOfFame, getMyAttendance,
  type HallOfFamePerson, type MyAttendanceResult,
} from './batch10Api';
import {
  buildGroupSchedule, summarizeMyAttendance, type ScheduleBucket,
} from './batch10Tools';

/**
 * Batch unit 10 panels, no migration:
 * 1. Group schedule on the groups tab: upcoming meetups of my
 *    groups in one list, today / this week / later.
 * 2. Challenge hall of fame on the challenges tab: members who
 *    checked in every day of an ended challenge.
 * 3. My attendance on MY: past going meetups split by the host's
 *    attended / no-show mark, unmarked kept separate.
 */

export function GroupSchedulePanel({ onOpenMeetup }: {
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch10Tools;
  const [meetups, setMeetups] = useState<Meetup[] | null | 'failed'>(null);

  useEffect(() => {
    let cancelled = false;
    getGroupScheduleMeetups()
      .then((result) => { if (!cancelled) setMeetups(result); })
      .catch(() => { if (!cancelled) setMeetups('failed'); });
    return () => { cancelled = true; };
  }, []);

  const bucketLabel = (bucket: ScheduleBucket) => (
    bucket === 'today' ? text.scheduleToday
      : bucket === 'week' ? text.scheduleWeek
        : text.scheduleLater
  );

  if (meetups === null) {
    return (
      <div className="explore-home">
        <h3>{text.scheduleTitle}</h3>
        <p className="explore-home-empty" role="status">{text.scheduleLoading}</p>
      </div>
    );
  }
  if (meetups === 'failed') {
    return (
      <div className="explore-home">
        <h3>{text.scheduleTitle}</h3>
        <p className="explore-home-empty">{text.scheduleError}</p>
      </div>
    );
  }

  const schedule = buildGroupSchedule(meetups);
  return (
    <div className="explore-home">
      <h3>{text.scheduleTitle}</h3>
      <p className="explore-browse-hint">{text.scheduleNote}</p>
      {schedule.entries.length === 0 ? (
        <p className="explore-home-empty">{text.scheduleEmpty}</p>
      ) : (
        <>
          <p className="my-media-count">
            {text.scheduleSummary
              .replace('{groups}', String(schedule.groupCount))
              .replace('{week}', String(schedule.weekCount))}
          </p>
          <ul className="group-schedule-list">
            {schedule.entries.map(({ meetup, bucket, daysAway }) => (
              <li key={meetup.id}>
                <button type="button" className="group-schedule-row"
                  onClick={() => onOpenMeetup?.(meetup.id)}>
                  <span className="group-schedule-when">
                    {bucketLabel(bucket)}
                    {daysAway > 0 && (
                      <> · {text.scheduleInDays.replace('{days}', String(daysAway))}</>
                    )}
                  </span>
                  <span className="group-schedule-main">
                    <strong>{meetup.title}</strong>
                    <span>
                      {meetup.communityName}
                      {' · '}
                      {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
                      {meetup.location ? ` · ${meetup.location}` : ''}
                      {' · '}
                      {text.scheduleGoing.replace(
                        '{count}', String(meetup.goingCount))}
                      {meetup.rsvpedByMe ? ` · ${text.scheduleGoingMe}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export function HallOfFamePanel({ onOpenChallenge }: {
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch10Tools;
  const [entries, setEntries] = useState<HallOfFamePerson[] | null | 'failed'>(null);

  useEffect(() => {
    let cancelled = false;
    getHallOfFame()
      .then((result) => { if (!cancelled) setEntries(result ?? 'failed'); })
      .catch(() => { if (!cancelled) setEntries('failed'); });
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="explore-home">
      <h3>{text.hallTitle}</h3>
      <p className="explore-browse-hint">{text.hallNote}</p>
      {entries === null ? (
        <p className="explore-home-empty" role="status">{text.hallLoading}</p>
      ) : entries === 'failed' ? (
        <p className="explore-home-empty">{text.hallError}</p>
      ) : entries.length === 0 ? (
        <p className="explore-home-empty">{text.hallEmpty}</p>
      ) : (
        <ul className="hall-of-fame-list">
          {entries.map((entry, index) => (
            <li key={`${entry.challengeId}:${entry.userId}`}>
              <button type="button" className="hall-of-fame-row"
                aria-label={text.hallOpen.replace('{title}', entry.challengeTitle)}
                onClick={() => onOpenChallenge(entry.challengeId)}>
                <span className="explore-rank">{index + 1}</span>
                <span className="hall-of-fame-main">
                  <strong>{entry.displayName}</strong>
                  {entry.username && <span>@{entry.username}</span>}
                  <span>
                    {entry.challengeTitle}
                    {' · '}
                    {text.hallDays.replace('{days}', String(entry.totalDays))}
                    {' · '}
                    {text.hallEnded.replace('{date}', entry.endsOn)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MyAttendancePanel() {
  const { copy, locale } = useLocale();
  const text = copy.batch10Tools;
  const [result, setResult] = useState<MyAttendanceResult | null | 'failed'>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAttendance()
      .then((value) => { if (!cancelled) setResult(value ?? 'failed'); })
      .catch(() => { if (!cancelled) setResult('failed'); });
    return () => { cancelled = true; };
  }, []);

  if (result === null) {
    return (
      <>
        <h3 className="profile-posts-title">{text.attendanceTitle}</h3>
        <p className="feed-empty" role="status">{text.attendanceLoading}</p>
      </>
    );
  }
  if (result === 'failed') {
    return (
      <>
        <h3 className="profile-posts-title">{text.attendanceTitle}</h3>
        <p className="feed-empty">{text.attendanceError}</p>
      </>
    );
  }

  const summary = summarizeMyAttendance(result.rows);
  return (
    <>
      <h3 className="profile-posts-title">{text.attendanceTitle}</h3>
      <p className="feed-sample-note">{text.attendanceNote}</p>
      {!result.available ? (
        <p className="feed-empty">{text.attendanceUnavailable}</p>
      ) : summary.pastGoing === 0 ? (
        <p className="feed-empty">{text.attendanceEmpty}</p>
      ) : (
        <>
          <p className="my-media-count">
            {text.attendanceSummary
              .replace('{attended}', String(summary.attended))
              .replace('{past}', String(summary.pastGoing))}
            {summary.rate !== null && (
              <> · {text.attendanceRate.replace('{rate}', String(summary.rate))}</>
            )}
          </p>
          <p className="feed-sample-note">
            {text.attendanceDetail
              .replace('{noShow}', String(summary.noShow))
              .replace('{unmarked}', String(summary.unmarked))}
          </p>
          {summary.recentAttended.length > 0 && (
            <ul className="my-attendance-list">
              {summary.recentAttended.map((row) => (
                <li key={row.eventId}>
                  <span className="my-attendance-badge">{text.attendanceBadge}</span>
                  <span className="my-attendance-main">
                    <strong>{row.title}</strong>
                    <span>
                      {row.communityName}
                      {' · '}
                      {formatDateTime(row.startsAt, locale)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
