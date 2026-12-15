import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { relativeTime } from '../../lib/datetime';
import type { Challenge } from '../challenges/challengesApi';
import type { Group } from '../meetups/meetupsApi';
import { getMyReviewCollection, type ReviewCollectionResult } from './batch3Api';
import {
  closingSoonChallenges, groupsWithFreshPosts, rankActiveGroups,
  rankPopularChallenges, summarizeReviewCollection,
  type GroupActivitySignal, type ReviewCollectionItem,
} from './batch3Tools';
import {
  filterReviews, summarizeReviewInsights,
  type ReviewFilter, type ReviewSort,
} from './batch34Tools';

/**
 * Batch unit 3 panels: meetup review collection for MY, group
 * activity picks (busy groups / groups with fresh posts), and
 * challenge picks (most joined / closing soon). Every row comes
 * from real readable data; empty signals render nothing instead
 * of invented recommendations.
 */

function stars(rating: number): string {
  return '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
}

export function ReviewCollectionPanel({ onOpenMeetup }: {
  onOpenMeetup?: (eventId: string, title: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch3Tools;
  const [result, setResult] = useState<ReviewCollectionResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<'written' | 'received'>('written');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [sort, setSort] = useState<ReviewSort>('recent');

  useEffect(() => {
    let cancelled = false;
    getMyReviewCollection()
      .then((next) => { if (!cancelled) setResult(next); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const items: ReviewCollectionItem[] = result
    ? (tab === 'written' ? result.written : result.received)
    : [];
  const summary = useMemo(() => summarizeReviewCollection(items), [items]);
  const insights = useMemo(() => summarizeReviewInsights(items), [items]);
  const visibleItems = useMemo(
    () => filterReviews(items, { query, filter, sort }),
    [items, query, filter, sort]);

  return (
    <section aria-label={text.reviewsTitle}>
      <h3 className="profile-posts-title">{text.reviewsTitle}</h3>
      <p className="feed-sample-note">{text.reviewsNote}</p>
      <div className="feed-chips" role="tablist" aria-label={text.reviewsTitle}>
        {(['written', 'received'] as const).map((value) => (
          <button
            key={value} type="button" role="tab"
            aria-selected={tab === value}
            className={tab === value ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setTab(value)}
          >
            {value === 'written' ? text.reviewsWritten : text.reviewsReceived}
            {result && result.available && (
              <> · {value === 'written' ? result.written.length : result.received.length}</>
            )}
          </button>
        ))}
      </div>
      {failed ? (
        <p className="feed-empty">{copy.batchTools.loadError}</p>
      ) : result === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : !result.available ? (
        <p className="feed-empty">{text.reviewsUnavailable}</p>
      ) : items.length === 0 ? (
        <p className="feed-empty">
          {tab === 'written' ? text.reviewsEmptyWritten : text.reviewsEmptyReceived}
        </p>
      ) : (
        <>
          <p className="batch3-review-summary">
            {summary.average !== null && (
              <strong>
                {text.reviewsSummary
                  .replace('{count}', String(summary.count))
                  .replace('{average}', summary.average.toFixed(1))}
              </strong>
            )}
            <span>
              {text.reviewsMeetups.replace('{count}', String(summary.meetups))}
              {summary.fiveStar > 0 && (
                <> · {text.reviewsFiveStar.replace('{count}', String(summary.fiveStar))}</>
              )}
            </span>
          </p>
          {insights.positiveRate !== null && (
            <p className="batch34-note">
              {copy.batch34Tools.reviewInsights
                .replace('{rate}', String(insights.positiveRate))
                .replace('{text}', String(insights.withText))
                .replace('{month}', String(insights.thisMonth))}
              {insights.topMeetup && insights.topMeetup.count > 1 && (
                <> · {copy.batch34Tools.reviewTopMeetup
                  .replace('{title}', insights.topMeetup.title)
                  .replace('{count}', String(insights.topMeetup.count))}</>
              )}
            </p>
          )}
          <label className="profile-field">
            <span>{copy.batch34Tools.reviewSearch}</span>
            <input value={query} type="search"
              placeholder={copy.batch34Tools.reviewSearch}
              onChange={(e) => setQuery(e.target.value)} />
          </label>
          <div className="feed-chips" role="group"
            aria-label={copy.batch34Tools.reviewSearch}>
            {([
              ['all', copy.batch34Tools.reviewFilterAll],
              ['five', copy.batch34Tools.reviewFilterFive],
              ['positive', copy.batch34Tools.reviewFilterPositive],
              ['withText', copy.batch34Tools.reviewFilterWithText],
            ] as [ReviewFilter, string][]).map(([value, label]) => (
              <button key={value} type="button"
                aria-pressed={filter === value}
                className={filter === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setFilter(value)}>
                {label}
              </button>
            ))}
            {([
              ['recent', copy.batch34Tools.reviewSortRecent],
              ['highest', copy.batch34Tools.reviewSortHighest],
              ['lowest', copy.batch34Tools.reviewSortLowest],
            ] as [ReviewSort, string][]).map(([value, label]) => (
              <button key={value} type="button"
                aria-pressed={sort === value}
                className={sort === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setSort(value)}>
                {label}
              </button>
            ))}
          </div>
          {visibleItems.length === 0 ? (
            <p className="feed-empty">{copy.batch34Tools.reviewNoMatch}</p>
          ) : (
          <ul className="batch-list">
            {visibleItems.map((item) => (
              <li key={item.id} className="batch-row">
                <span className="batch-row-main">
                  <button
                    type="button" className="batch-row-name"
                    onClick={() => onOpenMeetup?.(item.eventId, item.eventTitle)}
                  >
                    <strong>{item.eventTitle || text.reviewsTitle}</strong>
                  </button>
                  <small>
                    <span aria-label={`${copy.meetups.rating} ${item.rating}`}>
                      {stars(item.rating)}
                    </span>
                    {tab === 'received' && item.authorName && (
                      <> · {text.reviewBy.replace('{name}', item.authorName)}</>
                    )}
                    {item.createdAt && (
                      <> · {relativeTime(item.createdAt, locale)}</>
                    )}
                  </small>
                  {item.body && <small>{item.body}</small>}
                </span>
              </li>
            ))}
          </ul>
          )}
        </>
      )}
    </section>
  );
}

export function GroupActivityPicks({ groups, signals, topicLabel, onOpenGroup }: {
  groups: Group[];
  signals: Record<string, GroupActivitySignal>;
  topicLabel: (topic: string) => string;
  onOpenGroup: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch3Tools;
  const active = useMemo(
    () => rankActiveGroups(groups, signals), [groups, signals],
  );
  const fresh = useMemo(
    () => groupsWithFreshPosts(groups, signals), [groups, signals],
  );
  if (active.length === 0 && fresh.length === 0) return null;

  const row = (
    group: Group, detail: string, badge: string | null,
  ) => (
    <li key={group.id} className="batch-row">
      <span className="batch-row-main">
        <button
          type="button" className="batch-row-name"
          onClick={() => onOpenGroup(group.id)}
        >
          <strong>{group.name}</strong>
          {badge && <span className="batch3-badge">{badge}</span>}
        </button>
        <small>{topicLabel(group.topic)} · {detail}</small>
      </span>
    </li>
  );

  return (
    <>
      {active.length > 0 && (
        <section aria-label={text.groupActiveTitle}>
          <h3 className="profile-posts-title">{text.groupActiveTitle}</h3>
          <ul className="batch-list">
            {active.map(({ group, posts7d }) => row(
              group,
              [
                group.upcomingCount > 0
                  ? copy.groups.upcomingCount
                    .replace('{count}', String(group.upcomingCount))
                  : null,
                posts7d > 0
                  ? text.groupFreshPosts.replace('{count}', String(posts7d))
                  : null,
                group.memberCount !== null && group.memberCount > 0
                  ? copy.groups.membersCount
                    .replace('{count}', String(group.memberCount))
                  : null,
              ].filter(Boolean).join(' · ') || copy.groups.noUpcoming,
              text.groupBusyBadge,
            ))}
          </ul>
        </section>
      )}
      {fresh.length > 0 && (
        <section aria-label={text.groupFreshTitle}>
          <h3 className="profile-posts-title">{text.groupFreshTitle}</h3>
          <ul className="batch-list">
            {fresh.map(({ group, posts7d }) => row(
              group,
              text.groupFreshPosts.replace('{count}', String(posts7d)),
              null,
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function ChallengeSignalPicks({
  challenges, today, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[];
  today: string;
  topicLabel: (topic: string) => string;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch3Tools;
  const popular = useMemo(
    () => rankPopularChallenges(challenges), [challenges],
  );
  const closing = useMemo(
    () => closingSoonChallenges(challenges, today), [challenges, today],
  );
  if (popular.length === 0 && closing.length === 0) return null;

  const closingBadge = (daysLeft: number) => (daysLeft === 0
    ? text.challengeClosingToday
    : text.challengeClosingBadge.replace('{count}', String(daysLeft)));

  return (
    <>
      {popular.length > 0 && (
        <section aria-label={text.challengePopularTitle}>
          <h3 className="profile-posts-title">{text.challengePopularTitle}</h3>
          <ul className="batch-list">
            {popular.map((challenge) => (
              <li key={challenge.id} className="batch-row">
                <span className="batch-row-main">
                  <button
                    type="button" className="batch-row-name"
                    onClick={() => onOpenChallenge(challenge.id)}
                  >
                    <strong>{challenge.title}</strong>
                  </button>
                  <small>
                    {topicLabel(challenge.topic)}
                    {' · '}
                    {copy.challenges.participants
                      .replace('{count}', String(challenge.participantCount))}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {closing.length > 0 && (
        <section aria-label={text.challengeClosingTitle}>
          <h3 className="profile-posts-title">{text.challengeClosingTitle}</h3>
          <ul className="batch-list">
            {closing.map(({ challenge, daysLeft }) => (
              <li key={challenge.id} className="batch-row">
                <span className="batch-row-main">
                  <button
                    type="button" className="batch-row-name"
                    onClick={() => onOpenChallenge(challenge.id)}
                  >
                    <strong>{challenge.title}</strong>
                    <span className="batch3-badge">{closingBadge(daysLeft)}</span>
                  </button>
                  <small>
                    {topicLabel(challenge.topic)}
                    {' · '}
                    {copy.challenges.participants
                      .replace('{count}', String(challenge.participantCount))}
                    {challenge.joined && <> · {copy.challenges.joinedBadge}</>}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
