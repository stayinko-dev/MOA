import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { localDateString } from '../challenges/challengesApi';
import type { CommunityMember, CommunityPost } from '../meetups/meetupsApi';
import { getGroupMeetupGoing } from './batch12Api';
import { buildStreakCalendar, rankGroupMembers } from './batch12Tools';

/**
 * Batch unit 12 panels, no migration:
 * 1. Group member activity ranking inside the group detail:
 *    board posts (30 days, already loaded) plus going RSVPs
 *    on past group meetups (90 days). Top 5, ties share a
 *    rank, my own rank is called out when I am ranked.
 * 2. Challenge streak calendar inside the challenge detail:
 *    my counted check-in days over the challenge period.
 * The waitlist queue position lives on the meetup detail
 * itself (MeetupsScreen), from RSVP rows already loaded.
 */

const RANKING_LIMIT = 5;

export function GroupMemberRankingPanel({ groupId, members, posts, onOpenMember }: {
  groupId: string;
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch12Tools;
  const [goingByUser, setGoingByUser] = useState<
    Record<string, number> | null | 'loading'
  >('loading');

  useEffect(() => {
    let cancelled = false;
    setGoingByUser('loading');
    getGroupMeetupGoing(groupId)
      .then((result) => { if (!cancelled) setGoingByUser(result); })
      .catch(() => { if (!cancelled) setGoingByUser(null); });
    return () => { cancelled = true; };
  }, [groupId]);

  if (members === null || posts === null || goingByUser === 'loading') {
    return (
      <section className="meetup-section">
        <h3>{text.rankingTitle}</h3>
        <p className="feed-empty" role="status">{text.rankingLoading}</p>
      </section>
    );
  }

  const ranked = rankGroupMembers({
    members,
    posts: posts.map((post) => ({
      userId: post.userId, createdAt: post.createdAt,
    })),
    meetupGoingByUser: goingByUser,
  });
  const top = ranked.slice(0, RANKING_LIMIT);
  const mine = ranked.find((row) => row.mine);

  return (
    <section className="meetup-section">
      <h3>{text.rankingTitle}</h3>
      <p className="explore-browse-hint">
        {goingByUser === null ? text.rankingNotePostsOnly : text.rankingNote}
      </p>
      {top.length === 0 ? (
        <p className="feed-empty">{text.rankingEmpty}</p>
      ) : (
        <>
          <ol className="group-ranking-list">
            {top.map((row) => (
              <li key={row.userId}>
                <button type="button"
                  className={`group-ranking-row${row.mine ? ' is-me' : ''}`}
                  onClick={() => onOpenMember?.(row.userId)}>
                  <span className="explore-rank">{row.rank}</span>
                  <span className="group-ranking-main">
                    <strong>
                      {row.displayName || row.username}
                      {row.mine && <> · {text.rankingMe}</>}
                    </strong>
                    <span>
                      {text.rankingPosts.replace('{count}', String(row.posts30d))}
                      {row.meetups90d !== null && (
                        <> · {text.rankingMeetups.replace(
                          '{count}', String(row.meetups90d))}</>
                      )}
                    </span>
                  </span>
                  <span className="group-ranking-total">
                    {text.rankingTotal.replace('{count}', String(row.total))}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {mine && mine.rank > RANKING_LIMIT && (
            <p className="meetup-meta">
              {text.rankingMyRank.replace('{rank}', String(mine.rank))}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function StreakCalendarPanel({ startsOn, endsOn, checkedDates, failed }: {
  startsOn: string;
  endsOn: string;
  /** My counted check-in dates; null while loading. */
  checkedDates: string[] | null;
  failed: boolean;
}) {
  const { copy } = useLocale();
  const text = copy.batch12Tools;

  if (checkedDates === null) {
    return (
      <section className="streak-calendar" aria-label={text.calendarTitle}>
        <h3>{text.calendarTitle}</h3>
        <p className="feed-empty" role="status">{text.calendarLoading}</p>
      </section>
    );
  }
  if (failed) {
    return (
      <section className="streak-calendar" aria-label={text.calendarTitle}>
        <h3>{text.calendarTitle}</h3>
        <p className="feed-empty">{text.calendarError}</p>
      </section>
    );
  }

  const calendar = buildStreakCalendar({
    startsOn, endsOn, checkedDates, today: localDateString(),
  });

  return (
    <section className="streak-calendar" aria-label={text.calendarTitle}>
      <h3>{text.calendarTitle}</h3>
      <p className="explore-browse-hint">
        {text.calendarSummary
          .replace('{checked}', String(calendar.checkedDays))
          .replace('{current}', String(calendar.currentStreak))
          .replace('{longest}', String(calendar.longestStreak))}
        {calendar.missedDays > 0 && (
          <> · {text.calendarMissed.replace(
            '{count}', String(calendar.missedDays))}</>
        )}
      </p>
      {calendar.trimmed && (
        <p className="explore-browse-hint">{text.calendarTrimmed}</p>
      )}
      <div className="streak-calendar-grid" role="table"
        aria-label={text.calendarTitle}>
        <div className="streak-calendar-week is-head" role="row">
          {text.weekdays.map((label) => (
            <span key={label} role="columnheader">{label}</span>
          ))}
        </div>
        {calendar.weeks.map((week) => (
          <div key={week[0].date ?? ''} className="streak-calendar-week" role="row">
            {week.map((day) => (
              <span key={day.date ?? ''}
                role="cell"
                aria-label={day.date ? `${day.date} ${
                  !day.inPeriod ? ''
                    : day.checked ? text.calendarChecked
                      : day.future ? text.calendarFuture
                        : day.isToday ? text.calendarToday
                          : text.calendarMissedDay}` : undefined}
                className={[
                  'streak-day',
                  day.inPeriod ? '' : 'is-outside',
                  day.checked ? 'is-checked' : '',
                  day.isToday ? 'is-today' : '',
                  day.future && day.inPeriod ? 'is-future' : '',
                ].join(' ').trim()}>
                {day.dayOfMonth}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="streak-calendar-legend">
        <span className="streak-day is-checked" aria-hidden="true" />
        {text.calendarChecked}
        <span className="streak-day is-today" aria-hidden="true" />
        {text.calendarToday}
      </p>
    </section>
  );
}
