import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { localDateKey, shiftMonth } from '../explore/exploreBrowse';
import type { Meetup } from '../meetups/meetupsApi';
import { getMyDiscoveryProfile } from './batch7Api';
import { getInterestTrendRows, getMyActivityEntries } from './batch9Api';
import {
  activityOnDate, buildActivityCalendar, rankInterestTrends,
  recommendMeetupsBoosted, summarizeActivityCalendar,
  type ActivityEntry, type MeetupBoostReason, type TopicTrendRow,
} from './batch9Tools';

/**
 * Batch unit 9 panels, no migration:
 * 1. My activity calendar on MY: posts, challenge check-ins,
 *    and my meetups in one month grid with a day detail list.
 * 2. Interest trends on explore: topics rising over the last
 *    30 days versus the 30 before, from real post_topics rows.
 * 3. Stronger meetup picks on explore: interest/area first,
 *    then honest row signals, each labeled with its reason.
 */

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

export function ActivityCalendarPanel() {
  const { copy, locale } = useLocale();
  const text = copy.batch9Tools;
  const [entries, setEntries] = useState<ActivityEntry[] | null | 'failed'>(null);
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));

  useEffect(() => {
    let cancelled = false;
    getMyActivityEntries()
      .then((result) => { if (!cancelled) setEntries(result ?? 'failed'); })
      .catch(() => { if (!cancelled) setEntries('failed'); });
    return () => { cancelled = true; };
  }, []);

  const kindLabel = (kind: ActivityEntry['kind']) => (
    kind === 'post' ? text.calendarKindPost
      : kind === 'checkin' ? text.calendarKindCheckin
        : text.calendarKindMeetup
  );

  if (entries === null) {
    return (
      <>
        <h3 className="profile-posts-title">{text.calendarTitle}</h3>
        <p className="feed-empty" role="status">{text.calendarLoading}</p>
      </>
    );
  }
  if (entries === 'failed') {
    return (
      <>
        <h3 className="profile-posts-title">{text.calendarTitle}</h3>
        <p className="feed-empty">{text.calendarError}</p>
      </>
    );
  }

  const cells = buildActivityCalendar(cursor.year, cursor.month, entries);
  const summary = summarizeActivityCalendar(cursor.year, cursor.month, entries);
  const dayEntries = activityOnDate(entries, selectedDate);
  const monthLabel = new Date(cursor.year, cursor.month, 1)
    .toLocaleDateString(locale === 'ko' ? 'ko-KR' : 'en-US', {
      year: 'numeric', month: 'long',
    });

  return (
    <>
      <h3 className="profile-posts-title">{text.calendarTitle}</h3>
      <p className="feed-sample-note">{text.calendarNote}</p>
      {entries.length === 0 ? (
        <p className="feed-empty">{text.calendarEmpty}</p>
      ) : (
        <>
          <p className="my-media-count">
            {text.calendarSummary
              .replace('{days}', String(summary.activeDays))
              .replace('{streak}', String(summary.streak))}
          </p>
          <div className="explore-calendar">
            <div className="explore-calendar-head">
              <button type="button" className="feed-chip"
                aria-label={text.calendarPrev}
                onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))}>
                ‹
              </button>
              <strong>{monthLabel}</strong>
              <button type="button" className="feed-chip"
                aria-label={text.calendarNext}
                onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))}>
                ›
              </button>
            </div>
            <div className="explore-calendar-weekdays" aria-hidden="true">
              {(locale === 'ko' ? WEEKDAYS_KO : WEEKDAYS_EN)
                .map((day) => <span key={day}>{day}</span>)}
            </div>
            <div className="explore-calendar-grid">
              {cells.map((cell, index) => (cell.dateKey === null ? (
                <span key={`blank-${index}`} className="explore-calendar-blank" />
              ) : (
                <button key={cell.dateKey} type="button"
                  aria-pressed={selectedDate === cell.dateKey}
                  aria-label={text.calendarDayLabel
                    .replace('{date}', cell.dateKey)
                    .replace('{count}', String(cell.total))}
                  className={`explore-calendar-day${cell.isToday ? ' is-today' : ''}${selectedDate === cell.dateKey ? ' is-on' : ''}`}
                  onClick={() => setSelectedDate(cell.dateKey as string)}>
                  {cell.day}
                  {cell.total > 0 && (
                    <span className="explore-calendar-count">{cell.total}</span>
                  )}
                </button>
              )))}
            </div>
          </div>
          {dayEntries.length === 0 ? (
            <p className="feed-empty">{text.calendarSelectedEmpty}</p>
          ) : (
            <ul className="activity-calendar-day-list">
              {dayEntries.map((entry, index) => (
                <li key={`${entry.kind}-${index}`}>
                  <span className="activity-calendar-kind">
                    {kindLabel(entry.kind)}
                  </span>
                  <span>{entry.label || kindLabel(entry.kind)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

export function InterestTrendsPanel({ onPickTopic }: {
  onPickTopic: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch9Tools;
  const [rows, setRows] = useState<TopicTrendRow[] | null>(null);
  const [myInterests, setMyInterests] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getInterestTrendRows().catch(() => [] as TopicTrendRow[]),
      getMyDiscoveryProfile().catch(() => null),
    ]).then(([trendRows, profile]) => {
      if (cancelled) return;
      setRows(trendRows);
      setMyInterests(profile?.interests ?? []);
    });
    return () => { cancelled = true; };
  }, []);

  const topicLabel = (topic: string) => copy.feed.topicLabels[
    topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const trends = rows === null ? [] : rankInterestTrends(rows, myInterests);

  return (
    <div className="explore-home">
      <h3>{text.trendTitle}</h3>
      <p className="explore-browse-hint">{text.trendNote}</p>
      {rows === null ? (
        <p className="explore-home-empty" role="status">{text.trendLoading}</p>
      ) : trends.length === 0 ? (
        <p className="explore-home-empty">{text.trendEmpty}</p>
      ) : (
        <ul className="interest-trend-list">
          {trends.map((trend, index) => (
            <li key={trend.topic}>
              <button type="button" className="interest-trend-row"
                aria-label={text.trendPick.replace('{topic}', topicLabel(trend.topic))}
                onClick={() => onPickTopic(trend.topic)}>
                <span className="explore-rank">{index + 1}</span>
                <span className="interest-trend-topic">
                  {topicLabel(trend.topic)}
                  {trend.mine && (
                    <span className="interest-trend-mine">{text.trendMine}</span>
                  )}
                </span>
                <span className="interest-trend-meta">
                  {text.trendRecent.replace('{count}', String(trend.recent))}
                  {' · '}
                  {trend.delta > 0
                    ? text.trendDeltaUp.replace('{count}', String(trend.delta))
                    : trend.delta < 0
                      ? text.trendDeltaDown.replace(
                        '{count}', String(Math.abs(trend.delta)))
                      : text.trendDeltaFlat}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MeetupRecommendPanel({ meetups, sample, onOpenMeetup }: {
  meetups: Meetup[];
  sample: boolean;
  onOpenMeetup: (meetup: Meetup) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch9Tools;
  const [profile, setProfile] = useState<
    { interests: string[]; city: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyDiscoveryProfile()
      .then((result) => {
        if (!cancelled) {
          setProfile(result ?? { interests: [], city: '' });
        }
      })
      .catch(() => { if (!cancelled) setProfile({ interests: [], city: '' }); });
    return () => { cancelled = true; };
  }, []);

  const topicLabel = (topic: string) => copy.feed.topicLabels[
    topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const reasonLabel = (reason: MeetupBoostReason): string => {
    switch (reason.kind) {
      case 'interest':
        return text.reasonInterest.replace('{topic}', topicLabel(reason.topic));
      case 'same-area':
        return text.reasonArea.replace('{city}', reason.city);
      case 'filling':
        return text.reasonFilling.replace('{count}', String(reason.seatsLeft));
      case 'soon':
        return reason.days === 0
          ? text.reasonSoonToday
          : text.reasonSoon.replace('{days}', String(reason.days));
      case 'free': return text.reasonFree;
      case 'member': return text.reasonMember;
      case 'open': return text.reasonOpen;
      default: return '';
    }
  };

  const picks = profile === null || sample
    ? []
    : recommendMeetupsBoosted(meetups, profile.interests, profile.city);

  return (
    <div className="explore-home">
      <h3>{text.recommendTitle}</h3>
      <p className="explore-browse-hint">{text.recommendNote}</p>
      {profile === null ? (
        <p className="explore-home-empty" role="status">{text.recommendLoading}</p>
      ) : picks.length === 0 ? (
        <p className="explore-home-empty">{text.recommendEmpty}</p>
      ) : (
        <ul className="meetup-recommend-list">
          {picks.map(({ meetup, reasons }) => (
            <li key={meetup.id}>
              <button type="button" className="meetup-recommend-row"
                onClick={() => onOpenMeetup(meetup)}>
                <span className="meetup-recommend-main">
                  <strong>{meetup.title}</strong>
                  <span>
                    {topicLabel(meetup.topic)}
                    {' · '}
                    {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
                    {meetup.location ? ` · ${meetup.location}` : ''}
                    {' · '}
                    {text.recommendGoing.replace(
                      '{count}', String(meetup.goingCount))}
                  </span>
                </span>
                <span className="meetup-recommend-reasons">
                  {reasons.map((reason, index) => (
                    <span key={index} className="meetup-recommend-reason">
                      {reasonLabel(reason)}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
