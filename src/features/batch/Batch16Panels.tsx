import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { Challenge } from '../challenges/challengesApi';
import { EXPLORE_CATEGORIES } from '../explore/exploreApi';
import { regionOfLocation } from '../explore/exploreBrowse';
import type { FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  categoryIdsForTopic, exploreCombo, summarizeMyContribution,
  weeklyHighlights,
} from './batch16Tools';

/**
 * Batch unit 16 panels, no migration:
 * 1. Weekly highlights on home, from the posts/meetups/
 *    challenges already loaded there. Samples and seeds
 *    never headline; an empty slot is simply not shown.
 * 2. My contribution summary on MY, from my loaded posts
 *    and the likes/comments they received.
 * 3. Explore region x category combo over the upcoming
 *    meetups already loaded on explore home, with honest
 *    alternatives when a combo is empty.
 */

function StatGrid({ items }: {
  items: { label: string; value: string }[];
}) {
  return (
    <div className="group-stats ops-stats">
      {items.map((item) => (
        <div key={item.label} className="group-stat">
          <strong>{item.value}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function WeeklyHighlightsPanel({
  posts, meetups, challenges, topicLabel,
  onOpenPost, onOpenMeetup, onOpenChallenge,
}: {
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenPost: (postId: string) => void;
  onOpenMeetup: (meetupId: string) => void;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch16Tools;
  const highlights = useMemo(() => weeklyHighlights({
    posts: (posts ?? []).map((post) => ({
      id: post.id,
      body: post.body,
      authorName: post.displayName,
      createdAt: post.createdAt,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      sample: post.sample,
      scheduledAt: post.scheduledAt,
    })),
    meetups: meetups ?? [],
    challenges: challenges ?? [],
  }), [posts, meetups, challenges]);
  if (posts === null || meetups === null || challenges === null) {
    return null;
  }
  if (!highlights.hasAny) return null;
  return (
    <section className="home-section" aria-label={text.highlightsTitle}>
      <h2 className="home-section-title">{text.highlightsTitle}</h2>
      <div className="home-card-list">
        {highlights.topPost && (
          <button type="button" className="home-card"
            onClick={() => onOpenPost(highlights.topPost!.id)}>
            <span className="home-card-main">
              <span className="home-card-kicker">{text.highlightPost}</span>
              <strong>{highlights.topPost.body}</strong>
              <span>
                {highlights.topPost.authorName}
                {' · '}{text.highlightPostMeta
                  .replace('{likes}', String(highlights.topPost.likeCount))
                  .replace(
                    '{comments}', String(highlights.topPost.commentCount))}
              </span>
            </span>
          </button>
        )}
        {highlights.topMeetup && (
          <button type="button" className="home-card"
            onClick={() => onOpenMeetup(highlights.topMeetup!.id)}>
            <span className="home-card-main">
              <span className="home-card-kicker">{text.highlightMeetup}</span>
              <strong>{highlights.topMeetup.title}</strong>
              <span>
                {topicLabel(highlights.topMeetup.topic)}
                {' · '}{formatDateTime(
                  highlights.topMeetup.startsAt, locale, viewerTimeZone())}
                {' · '}{text.highlightMeetupMeta.replace(
                  '{count}', String(highlights.topMeetup.goingCount))}
              </span>
            </span>
          </button>
        )}
        {highlights.topChallenge && (
          <button type="button" className="home-card"
            onClick={() => onOpenChallenge(highlights.topChallenge!.id)}>
            <span className="home-card-main">
              <span className="home-card-kicker">
                {text.highlightChallenge}
              </span>
              <strong>{highlights.topChallenge.title}</strong>
              <span>
                {topicLabel(highlights.topChallenge.topic)}
                {' · '}{text.highlightChallengeMeta.replace(
                  '{count}',
                  String(highlights.topChallenge.participantCount))}
              </span>
            </span>
          </button>
        )}
      </div>
      <p className="ops-panel-note">
        {text.highlightsNote
          .replace('{posts}', String(highlights.posts7d))
          .replace('{reactions}', String(highlights.reactions7d))
          .replace('{meetups}', String(highlights.meetupsNext7d))
          .replace('{challenges}', String(highlights.activeChallenges))}
      </p>
    </section>
  );
}

export function MyContributionPanel({ posts, topicLabel }: {
  posts: MyPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch16Tools;
  const stats = useMemo(
    () => (posts ? summarizeMyContribution(posts) : null),
    [posts],
  );
  if (!stats || stats.totalPosts === 0) return null;
  return (
    <section className="ops-panel" aria-label={text.contributionTitle}>
      <h3>{text.contributionTitle}</h3>
      <StatGrid items={[
        { label: text.contributionPosts, value: String(stats.totalPosts) },
        { label: text.contributionLikes, value: String(stats.totalLikes) },
        {
          label: text.contributionComments,
          value: String(stats.totalComments),
        },
        {
          label: text.contributionReactions,
          value: String(stats.totalReactions),
        },
        {
          label: text.contributionAverageLikes,
          value: String(stats.averageLikes),
        },
        {
          label: text.contributionAverageComments,
          value: String(stats.averageComments),
        },
        {
          label: text.contributionReactedRate,
          value: stats.reactedRatePercent === null
            ? '—' : `${stats.reactedRatePercent}%`,
        },
        {
          label: text.contributionReactions30d,
          value: String(stats.reactionsOnPosts30d),
        },
      ]} />
      {stats.bestPost && (
        <p className="ops-panel-note">
          {text.contributionBest
            .replace('{title}', stats.bestPost.body)
            .replace('{likes}', String(stats.bestPost.likeCount))
            .replace('{comments}', String(stats.bestPost.commentCount))
            .replace('{share}', String(stats.bestPost.sharePercent))}
          {stats.topTopic && (
            <> · {text.contributionTopTopic
              .replace('{topic}', topicLabel(stats.topTopic.topic))
              .replace('{count}', String(stats.topTopic.reactions))}</>
          )}
        </p>
      )}
      <p className="ops-panel-note">{text.contributionNote}</p>
    </section>
  );
}

export function ExploreComboPanel({ meetups, onOpenMeetup }: {
  meetups: Meetup[] | null;
  onOpenMeetup: (meetup: Meetup) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch16Tools;
  const [region, setRegion] = useState('all');
  const [category, setCategory] = useState('all');
  const rows = useMemo(() => (meetups ?? [])
    .filter((meetup) => !meetup.past && !meetup.sample && !meetup.seed)
    .map((meetup) => ({
      meetup,
      id: meetup.id,
      region: regionOfLocation(meetup.location),
      categoryIds: categoryIdsForTopic(meetup.topic, EXPLORE_CATEGORIES),
    })), [meetups]);
  const combo = useMemo(
    () => exploreCombo(rows, region, category),
    [rows, region, category],
  );
  if (!meetups || combo.total === 0) return null;
  const categoryLabel = (categoryId: string) => (
    copy.explore.categories[
      categoryId as keyof typeof copy.explore.categories
    ] ?? categoryId
  );
  const comboMeetups = rows
    .filter((row) => combo.comboIds.includes(row.id))
    .map((row) => row.meetup)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return (
    <section className="ops-panel" aria-label={text.comboTitle}>
      <h3>{text.comboTitle}</h3>
      <p className="ops-panel-note">{text.comboNote}</p>
      <div className="feed-chips" role="group" aria-label={text.comboRegion}>
        <button type="button" aria-pressed={region === 'all'}
          className={region === 'all' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setRegion('all')}>
          {text.comboAllRegions} · {combo.total}
        </button>
        {combo.regions.map((entry) => (
          <button key={entry.key} type="button"
            aria-pressed={region === entry.key}
            className={region === entry.key ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setRegion(
              region === entry.key ? 'all' : entry.key)}>
            {entry.key} · {entry.count}
          </button>
        ))}
      </div>
      <div className="feed-chips" role="group" aria-label={text.comboCategory}>
        <button type="button" aria-pressed={category === 'all'}
          className={category === 'all' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setCategory('all')}>
          {text.comboAllCategories}
        </button>
        {combo.categories.map((entry) => (
          <button key={entry.key} type="button"
            aria-pressed={category === entry.key}
            className={
              category === entry.key ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setCategory(
              category === entry.key ? 'all' : entry.key)}>
            {categoryLabel(entry.key)} · {entry.count}
          </button>
        ))}
      </div>
      {combo.comboCount > 0 ? (
        <>
          <p className="ops-panel-note">
            {text.comboResult.replace('{count}', String(combo.comboCount))}
          </p>
          <div className="meetup-list">
            {comboMeetups.slice(0, 5).map((meetup) => (
              <article key={meetup.id} className="meetup-card"
                onClick={() => onOpenMeetup(meetup)}>
                <p className="meetup-label">
                  {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
                </p>
                <h3>{meetup.title}</h3>
                <p className="meetup-meta">
                  {meetup.communityName}
                  {meetup.location && <> · {meetup.location}</>}
                </p>
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="explore-home-empty">{text.comboEmpty}</p>
          {(combo.sameRegionAlternatives.length > 0
            || combo.sameCategoryAlternatives.length > 0) && (
            <div className="feed-chips" role="group"
              aria-label={text.comboAlternatives}>
              {combo.sameRegionAlternatives.map((entry) => (
                <button key={`cat-${entry.key}`} type="button"
                  className="feed-chip"
                  onClick={() => setCategory(entry.key)}>
                  {region} · {categoryLabel(entry.key)} · {entry.count}
                </button>
              ))}
              {combo.sameCategoryAlternatives.map((entry) => (
                <button key={`region-${entry.key}`} type="button"
                  className="feed-chip"
                  onClick={() => setRegion(entry.key)}>
                  {entry.key} · {categoryLabel(category)} · {entry.count}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
