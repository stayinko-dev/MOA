import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import type { FeedPost } from '../feed/feedApi';
import type { Challenge } from '../challenges/challengesApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  buildContributionBadges, buildInterestSpotlight,
  suggestComposeTopics,
} from './batch47Tools';

/**
 * Batch unit 47 panels, no migration:
 * 1. Home interest spotlight: liveliest declared interest
 *    this week with its next meetup, ranked rows, and a
 *    quiet-interest nudge to write the first post.
 * 2. Compose topic suggestions with reasons (draft keyword,
 *    declared interest, recently used); tap to add, never
 *    auto-applied.
 * 3. Contribution badges on MY, derived from my loaded
 *    posts, with the closest next badge's progress.
 */

export function InterestSpotlightPanel({
  interests, posts, meetups, challenges, groups, topicLabel,
  onPickInterest, onOpenMeetup, onWrite,
}: {
  interests: string[] | null;
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onPickInterest: (interest: string) => void;
  onOpenMeetup: (meetupId: string) => void;
  onWrite: () => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch47Tools;
  const spotlight = useMemo(() => buildInterestSpotlight({
    interests: interests ?? [],
    posts,
    meetups,
    challenges,
    groups,
  }), [interests, posts, meetups, challenges, groups]);
  if (!interests || interests.length === 0) return null;
  if (posts === null || meetups === null
    || challenges === null || groups === null) return null;
  const top = spotlight.spotlight;
  return (
    <section className="home-section" aria-label={text.spotlightTitle}>
      <h2 className="home-section-title">{text.spotlightTitle}</h2>
      {top ? (
        <div className="batch47-spotlight">
          <button type="button" className="batch47-spotlight-main"
            onClick={() => onPickInterest(top.interest)}>
            <span className="batch47-spotlight-badge">
              {top.level === 'hot' ? text.spotlightHot : text.spotlightActive}
            </span>
            <strong>{topicLabel(top.interest)}</strong>
            <span className="batch47-note">
              {text.spotlightSummary
                .replace('{posts}', String(top.newPosts))
                .replace('{meetups}', String(top.upcomingMeetups))
                .replace('{challenges}', String(top.activeChallenges))}
            </span>
          </button>
          {top.nextMeetup && (
            <button type="button" className="home-inline-link"
              onClick={() => onOpenMeetup(top.nextMeetup!.id)}>
              {text.spotlightNextMeetup
                .replace('{title}', top.nextMeetup.title)
                .replace(
                  '{when}', formatDateTime(top.nextMeetup.startsAt, locale))}
            </button>
          )}
        </div>
      ) : (
        <p className="batch47-note">{text.spotlightQuiet}</p>
      )}
      <div className="feed-chips" role="group"
        aria-label={text.spotlightTitle}>
        {spotlight.rows.map((row) => (
          <button key={row.interest} type="button" className="feed-chip"
            onClick={() => onPickInterest(row.interest)}>
            {topicLabel(row.interest)}
            {row.level === 'quiet'
              ? ` · ${text.spotlightQuietChip}`
              : ` · ${row.score}`}
          </button>
        ))}
      </div>
      {spotlight.quietInterests.length > 0 && (
        <p className="batch47-note">
          {text.spotlightWake
            .replace(
              '{topics}',
              spotlight.quietInterests.map(topicLabel).join(', '))}{' '}
          <button type="button" className="home-inline-link"
            onClick={onWrite}>
            {text.spotlightWrite}
          </button>
        </p>
      )}
      <p className="batch47-note">{text.spotlightNote}</p>
    </section>
  );
}

export function ComposeTopicSuggestions({
  body, interests, recentTopics, selected, topics, topicLabel, onAdd,
}: {
  body: string;
  interests: string[];
  recentTopics: string[];
  selected: string[];
  topics: readonly string[];
  topicLabel: (topic: string) => string;
  onAdd: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch47Tools;
  const suggestions = useMemo(() => suggestComposeTopics({
    body, interests, recentTopics, selected, topics,
  }), [body, interests, recentTopics, selected, topics]);
  if (suggestions.length === 0) return null;
  const full = selected.length >= 3;
  const reasonLabel = (suggestion: (typeof suggestions)[number]) => {
    const parts: string[] = [];
    if (suggestion.reasons.includes('keyword')) {
      parts.push(text.suggestReasonKeyword.replace(
        '{keyword}', suggestion.matchedKeywords[0] ?? ''));
    }
    if (suggestion.reasons.includes('interest')) {
      parts.push(text.suggestReasonInterest);
    }
    if (suggestion.reasons.includes('recent')) {
      parts.push(text.suggestReasonRecent);
    }
    return parts.join(' · ');
  };
  return (
    <div className="batch47-suggest">
      <p className="feed-field-label">{text.suggestTitle}</p>
      <div className="feed-chips" role="group" aria-label={text.suggestTitle}>
        {suggestions.map((suggestion) => (
          <button key={suggestion.topic} type="button"
            className="feed-chip" disabled={full}
            aria-label={`${topicLabel(suggestion.topic)} — ${reasonLabel(suggestion)}`}
            onClick={() => onAdd(suggestion.topic)}>
            + {topicLabel(suggestion.topic)}
            <span className="batch47-suggest-reason">
              {reasonLabel(suggestion)}
            </span>
          </button>
        ))}
      </div>
      <p className="batch47-note">
        {full ? text.suggestFull : text.suggestNote}
      </p>
    </div>
  );
}

export function ContributionBadgesPanel({ posts }: {
  posts: MyPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch47Tools;
  const result = useMemo(
    () => (posts ? buildContributionBadges(posts) : null),
    [posts]);
  if (!result || posts === null || posts.length === 0) return null;
  return (
    <section className="ops-panel" aria-label={text.badgeTitle}>
      <h3>{text.badgeTitle}</h3>
      <p className="ops-panel-note">
        {text.badgeSummary
          .replace('{earned}', String(result.earnedCount))
          .replace('{total}', String(result.badges.length))}
      </p>
      <ul className="batch47-badges">
        {result.badges.map((badge) => (
          <li key={badge.id}
            className={badge.earned
              ? 'batch47-badge is-earned' : 'batch47-badge'}>
            <strong>{text.badgeNames[badge.id]}</strong>
            <span>
              {badge.earned
                ? text.badgeEarned
                : text.badgeProgress
                  .replace('{current}', String(badge.current))
                  .replace('{target}', String(badge.target))}
            </span>
            <span className="batch47-badge-desc">
              {text.badgeDescriptions[badge.id]}
            </span>
          </li>
        ))}
      </ul>
      {result.next ? (
        <div className="batch47-badge-next">
          <p className="ops-panel-note">
            {text.badgeNext
              .replace('{name}', text.badgeNames[result.next.id])
              .replace(
                '{remaining}',
                String(result.next.target - result.next.current))}
          </p>
          <div className="batch47-progress" role="progressbar"
            aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={result.next.progressPercent}
            aria-label={text.badgeNames[result.next.id]}>
            <span style={{ width: `${result.next.progressPercent}%` }} />
          </div>
        </div>
      ) : (
        <p className="ops-panel-note">{text.badgeAllEarned}</p>
      )}
      <p className="ops-panel-note">{text.badgeNote}</p>
    </section>
  );
}
