import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { LazyImage } from '../../components/LazyImage';
import type { Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import { EXPLORE_CATEGORIES } from '../explore/exploreApi';
import {
  categoryPopulars, todayMeetupPicks, weeklyBest,
  type TodayPickReason,
} from './batch36Tools';

/**
 * Batch unit 36 panels, no migration:
 * 1. Home today meetup picks: ranked real meetups starting
 *    today (tomorrow fills in, labeled), each with the real
 *    reasons behind its rank and its seats-left state.
 * 2. Explore category populars: the most active group and
 *    most-joined upcoming meetup per category, from the rows
 *    explore home already loaded.
 * 3. Community weekly best on the overview: this week's
 *    most reacted posts plus the most-joined meetup and
 *    challenge, ranked from loaded rows only.
 */

export function TodayMeetupPicksPanel({
  meetups, interests, city, activityWeights, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  interests: string[] | null;
  city: string;
  activityWeights: Map<string, number>;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch36Tools;
  const result = useMemo(() => todayMeetupPicks({
    meetups: meetups ?? [],
    interests: interests ?? [],
    city,
    activityWeights,
  }), [meetups, interests, city, activityWeights]);
  if (meetups === null) return null;

  const reasonLabel = (reason: TodayPickReason, meetup: Meetup): string => {
    switch (reason) {
      case 'interest':
        return text.reasonInterest.replace(
          '{topic}', topicLabel(meetup.topic));
      case 'activity':
        return text.reasonActivity.replace(
          '{topic}', topicLabel(meetup.topic));
      case 'sameArea':
        return text.reasonSameArea.replace('{city}', city);
      case 'today': return text.reasonToday;
      case 'tomorrow': return text.reasonTomorrow;
      case 'soon': return text.reasonSoon;
      case 'free': return text.reasonFree;
      case 'popular':
        return text.reasonPopular.replace(
          '{count}', String(meetup.goingCount));
      case 'seatsLeft':
        return text.reasonSeatsLeft;
      case 'almostFull':
        return text.reasonAlmostFull;
      case 'full':
        return text.reasonFull;
    }
  };

  return (
    <section className="home-section" aria-label={text.todayTitle}>
      <h2 className="home-section-title">{text.todayTitle}</h2>
      {result.quiet ? (
        <p className="feed-empty">{text.todayQuiet}</p>
      ) : (
        <>
          <p className="batch36-note">
            {text.todaySummary
              .replace('{today}', String(result.todayCount))
              .replace('{tomorrow}', String(result.tomorrowCount))}
          </p>
          <div className="home-card-list">
            {result.picks.map((pick, index) => (
              <button key={pick.meetup.id} type="button"
                className="home-card"
                onClick={() => onOpenMeetup(pick.meetup.id)}>
                {pick.meetup.coverUrl && (
                  <LazyImage className="home-card-cover"
                    src={pick.meetup.coverUrl} alt="" />
                )}
                <span className="home-card-main">
                  <span className="home-card-kicker">
                    {text.todayRank.replace(
                      '{rank}', String(index + 1))}
                    {' · '}
                    {pick.when === 'today'
                      ? text.reasonToday : text.reasonTomorrow}
                  </span>
                  <strong>{pick.meetup.title}</strong>
                  <span>
                    {formatDateTime(
                      pick.meetup.startsAt, locale,
                      pick.meetup.timezone)}
                    {pick.meetup.location
                      ? ` · ${pick.meetup.location}` : ''}
                  </span>
                  <span>
                    {topicLabel(pick.meetup.topic)}
                    {pick.meetup.goingCount > 0
                      ? ` · ${text.todayGoing.replace(
                        '{count}', String(pick.meetup.goingCount))}`
                      : ''}
                    {pick.seatsLeft !== null && pick.seatsLeft > 0
                      ? ` · ${text.todaySeats.replace(
                        '{count}', String(pick.seatsLeft))}`
                      : ''}
                  </span>
                  <span className="home-card-reason">
                    {pick.reasons
                      .filter((reason) => reason !== 'today'
                        && reason !== 'tomorrow')
                      .map((reason) => reasonLabel(reason, pick.meetup))
                      .join(' · ')}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <p className="feed-sample-note">{text.todayNote}</p>
        </>
      )}
    </section>
  );
}

export function CategoryPopularsPanel({
  groups, meetups, categoryLabel, topicLabel,
  onOpenGroup, onOpenMeetup, onOpenCategory,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  categoryLabel: (categoryId: string) => string;
  topicLabel: (topic: string) => string;
  onOpenGroup?: (group: Group) => void;
  onOpenMeetup: (meetup: Meetup) => void;
  onOpenCategory: (categoryId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch36Tools;
  const rows = useMemo(() => categoryPopulars({
    categories: EXPLORE_CATEGORIES,
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || rows.length === 0) {
    return null;
  }
  return (
    <>
      <h3>{text.categoryTitle}</h3>
      <p className="explore-browse-hint">{text.categoryHint}</p>
      <ul className="batch36-categories">
        {rows.map((row) => (
          <li key={row.categoryId} className="batch36-category">
            <div className="batch36-category-head">
              <button type="button" className="batch36-category-name"
                onClick={() => onOpenCategory(row.categoryId)}>
                {categoryLabel(row.categoryId)}
              </button>
              <span className="batch36-category-counts">
                {text.categoryCounts
                  .replace('{groups}', String(row.groupCount))
                  .replace('{meetups}', String(row.meetupCount))}
              </span>
            </div>
            {row.group && (
              <button type="button" className="batch36-category-row"
                onClick={() => onOpenGroup?.(row.group as Group)}>
                <span className="batch36-category-kicker">
                  {text.categoryGroup}
                </span>
                <strong>{row.group.name}</strong>
                <span>
                  {topicLabel(row.group.topic)}
                  {row.group.upcomingCount > 0
                    ? ` · ${text.categoryUpcoming.replace(
                      '{count}', String(row.group.upcomingCount))}`
                    : ''}
                  {row.group.memberCount !== null
                    && row.group.memberCount > 0
                    ? ` · ${text.categoryMembers.replace(
                      '{count}', String(row.group.memberCount))}`
                    : ''}
                </span>
              </button>
            )}
            {row.meetup && (
              <button type="button" className="batch36-category-row"
                onClick={() => onOpenMeetup(row.meetup as Meetup)}>
                <span className="batch36-category-kicker">
                  {text.categoryMeetup}
                </span>
                <strong>{row.meetup.title}</strong>
                <span>
                  {formatDateTime(
                    row.meetup.startsAt, locale, row.meetup.timezone)}
                  {row.meetup.goingCount > 0
                    ? ` · ${text.todayGoing.replace(
                      '{count}', String(row.meetup.goingCount))}`
                    : ''}
                </span>
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="explore-browse-hint">{text.categoryNote}</p>
    </>
  );
}

export function WeeklyBestPanel({
  posts, meetups, challenges, onOpenPost, onOpenMeetup,
  onOpenChallenge,
}: {
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  onOpenPost: (post: FeedPost) => void;
  onOpenMeetup: (meetupId: string) => void;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch36Tools;
  const best = useMemo(() => weeklyBest({
    posts: posts ?? [],
    meetups: meetups ?? [],
    challenges: challenges ?? [],
  }), [posts, meetups, challenges]);
  if (posts === null || meetups === null || challenges === null) {
    return null;
  }
  return (
    <section className="home-section" aria-label={text.weeklyTitle}>
      <h2 className="home-section-title">{text.weeklyTitle}</h2>
      {best.quiet ? (
        <p className="feed-empty">{text.weeklyQuiet}</p>
      ) : (
        <>
          {best.posts.length > 0 && (
            <>
              <p className="batch36-note">
                {text.weeklySummary.replace(
                  '{count}', String(best.totalReactions))}
              </p>
              <div className="home-card-list">
                {best.posts.map(({ post, rank }) => (
                  <button key={post.id} type="button"
                    className="home-card"
                    onClick={() => onOpenPost(post)}>
                    {post.imageUrls[0] && (
                      <LazyImage className="home-card-cover"
                        src={post.imageUrls[0]} alt="" />
                    )}
                    <span className="home-card-main">
                      <span className="home-card-kicker">
                        {text.weeklyRank.replace(
                          '{rank}', String(rank))}
                      </span>
                      <strong>{post.body}</strong>
                      <span>{post.displayName}</span>
                      <span className="home-card-reason">
                        {text.weeklyReactions
                          .replace('{likes}', String(post.likeCount))
                          .replace(
                            '{comments}', String(post.commentCount))}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {(best.meetup || best.challenge) && (
            <div className="home-card-list batch36-weekly-highlights">
              {best.meetup && (
                <button type="button" className="home-card"
                  onClick={() => onOpenMeetup(
                    (best.meetup as Meetup).id)}>
                  {best.meetup.coverUrl && (
                    <LazyImage className="home-card-cover"
                      src={best.meetup.coverUrl} alt="" />
                  )}
                  <span className="home-card-main">
                    <span className="home-card-kicker">
                      {text.weeklyMeetup}
                    </span>
                    <strong>{best.meetup.title}</strong>
                    <span>
                      {formatDateTime(
                        best.meetup.startsAt, locale,
                        best.meetup.timezone)}
                      {' · '}
                      {text.todayGoing.replace(
                        '{count}', String(best.meetup.goingCount))}
                    </span>
                  </span>
                </button>
              )}
              {best.challenge && (
                <button type="button" className="home-card"
                  onClick={() => onOpenChallenge(
                    (best.challenge as Challenge).id)}>
                  {best.challenge.coverUrl && (
                    <LazyImage className="home-card-cover"
                      src={best.challenge.coverUrl} alt="" />
                  )}
                  <span className="home-card-main">
                    <span className="home-card-kicker">
                      {text.weeklyChallenge}
                    </span>
                    <strong>{best.challenge.title}</strong>
                    <span>
                      {text.weeklyParticipants.replace(
                        '{count}',
                        String(best.challenge.participantCount))}
                    </span>
                  </span>
                </button>
              )}
            </div>
          )}
          <p className="feed-sample-note">{text.weeklyNote}</p>
        </>
      )}
    </section>
  );
}
