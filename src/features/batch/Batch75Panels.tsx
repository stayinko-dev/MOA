import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import { getMyFollowingIds } from '../follow/followApi';
import type {
  CommunityMember, EventReview, Meetup,
} from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  summarizeCheckinTextTrend, summarizeMeetupCategoryTrend,
  summarizeMemberFollowSummary, summarizeMyPostMonth,
  summarizeReviewAuthorRank, summarizeTopicAuthorRank,
} from './batch75Tools';

/**
 * Batch unit 75 panels, six units, no migration:
 * 1. Feed topic author ranking under author activity.
 * 2. Explore meetup category trend under challenge regions.
 * 3. Meetup review author ranking under review regions.
 * 4. Group member follow summary under member follow picks.
 * 5. Challenge check-in text trend under photo trend.
 * 6. My post month under my meetup week.
 */

function directionLabel(
  text: { trendUp: string; trendDown: string; trendFlat: string;
    trendNew: string },
  direction: 'up' | 'down' | 'flat' | 'new',
): string {
  return direction === 'up' ? text.trendUp
    : direction === 'down' ? text.trendDown
      : direction === 'new' ? text.trendNew : text.trendFlat;
}

function weekLabel(
  text: { weekThis: string; weekAgo1: string; weekAgo2: string;
    weekAgo3: string },
  label: string,
): string {
  return label === 'thisWeek' ? text.weekThis
    : label === 'weeksAgo1' ? text.weekAgo1
      : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
}

export function TopicAuthorRankPanel({
  posts, topicLabel, onOpenMember, onPickTopic,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
  onPickTopic?: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch75Tools;
  const summary = useMemo(() => summarizeTopicAuthorRank({
    posts: (posts ?? []).map((post) => ({
      id: post.id, authorId: post.authorId,
      displayName: post.displayName, createdAt: post.createdAt,
      likeCount: post.likeCount, commentCount: post.commentCount,
      topics: post.topics, imageCount: post.imageUrls.length,
      mine: post.mine, sample: post.sample,
      scheduledAt: post.scheduledAt,
    })),
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch75-panel" aria-label={text.topicAuthorTitle}>
      <h4 className="batch75-title">{text.topicAuthorTitle}</h4>
      <p className="batch75-note">
        {text.topicAuthorSummary
          .replace('{tagged}', String(summary.taggedPosts30d))
          .replace('{posts}', String(summary.posts30d))
          .replace('{authors}', String(summary.authors30d))
          .replace('{topics}', String(summary.topics30d))}
        {summary.reactions30d > 0 && (
          <> · {text.topicAuthorReactions.replace(
            '{count}', String(summary.reactions30d))}</>
        )}
      </p>
      <ul className="batch75-rows">
        {summary.rows.map((row, index) => (
          <li key={`${row.topic}:${row.authorId}`}
            className="batch75-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{row.displayName || text.unknownName}
              {row.mine && <> · {text.mineBadge}</>}
            </strong>
            <span>
              {text.topicAuthorRow
                .replace('{posts}', String(row.posts))
                .replace('{share}', String(row.sharePercent))
                .replace('{reactions}', String(row.reactions))}
              {row.recent7d > 0 && (
                <> · {text.recent7d.replace(
                  '{count}', String(row.recent7d))}</>
              )}
              {row.photoPosts > 0 && (
                <> · {text.photoPosts.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
            </span>
            <span className="batch75-actions">
              {onPickTopic && (
                <button type="button" className="batch75-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenMember && !row.mine && row.authorId && (
                <button type="button" className="batch75-action"
                  onClick={() => onOpenMember(row.authorId)}>
                  {text.openProfile}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch75-note">{text.topicAuthorNote}</p>
    </section>
  );
}

export function MeetupCategoryTrendPanel({
  meetups, topicLabel, onPickTopic, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch75Tools;
  const summary = useMemo(() => summarizeMeetupCategoryTrend({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch75-panel"
      aria-label={text.categoryTrendTitle}>
      <h4 className="batch75-title">{text.categoryTrendTitle}</h4>
      <p className="batch75-note">
        {text.categoryTrendSummary
          .replace('{next}', String(summary.next28d))
          .replace('{following}', String(summary.following28d))
          .replace('{topics}', String(summary.topics))}
        {summary.going > 0 && (
          <> · {text.goingCount.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.free > 0 && (
          <> · {text.freeCount.replace(
            '{count}', String(summary.free))}</>
        )}
      </p>
      <ul className="batch75-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch75-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.categoryTrendRow
                .replace('{next}', String(row.next28d))
                .replace('{following}', String(row.following28d))
                .replace('{groups}', String(row.groups))}
              {row.going > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.going))}</>
              )}
              {row.free > 0 && (
                <> · {text.freeCount.replace(
                  '{count}', String(row.free))}</>
              )}
            </span>
            <span className="batch75-actions">
              {onPickTopic && (
                <button type="button" className="batch75-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenMeetup && row.nextMeetupId && (
                <button type="button" className="batch75-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch75-note">{text.categoryTrendNote}</p>
    </section>
  );
}

export function ReviewAuthorRankPanel({
  reviews, onOpenMember,
}: {
  reviews: EventReview[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch75Tools;
  const summary = useMemo(() => summarizeReviewAuthorRank({
    reviews: reviews ?? [],
  }), [reviews]);
  if (reviews === null || summary.quiet) return null;
  return (
    <section className="batch75-panel"
      aria-label={text.reviewAuthorTitle}>
      <h4 className="batch75-title">{text.reviewAuthorTitle}</h4>
      <p className="batch75-note">
        {text.reviewAuthorSummary
          .replace('{reviews}', String(summary.reviews))
          .replace('{authors}', String(summary.authors))
          .replace('{average}', summary.average.toFixed(1))}
        {summary.positive > 0 && (
          <> · {text.positiveCount.replace(
            '{count}', String(summary.positive))}</>
        )}
        {summary.withText > 0 && (
          <> · {text.withTextCount.replace(
            '{count}', String(summary.withText))}</>
        )}
      </p>
      <ul className="batch75-rows">
        {summary.rows.map((row, index) => (
          <li key={row.userId}>
            <button type="button" className="batch75-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {index + 1}. {row.displayName || text.unknownName}
                {row.mine && <> · {text.mineBadge}</>}
              </strong>
              <span>
                {text.reviewAuthorRow
                  .replace('{reviews}', String(row.reviews))
                  .replace('{average}', row.average.toFixed(1))
                  .replace('{share}', String(row.sharePercent))}
                {row.positive > 0 && (
                  <> · {text.positiveCount.replace(
                    '{count}', String(row.positive))}</>
                )}
                {row.withText > 0 && (
                  <> · {text.withTextCount.replace(
                    '{count}', String(row.withText))}</>
                )}
                {row.recent30d > 0 && (
                  <> · {text.recent30d.replace(
                    '{count}', String(row.recent30d))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch75-note">{text.reviewAuthorNote}</p>
    </section>
  );
}

export function MemberFollowSummaryPanel({
  members, onOpenMember,
}: {
  members: CommunityMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch75Tools;
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels]
    ?? topic;
  const mine = (members ?? []).find((member) => member.mine);
  const myUserId = mine?.userId ?? null;
  const [links, setLinks] = useState<{
    followingIds: string[]; followerIds: string[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!members || members.length === 0 || !myUserId) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const [followingIds, followerRows] = await Promise.all([
          getMyFollowingIds(),
          supabase.from('follows')
            .select('follower_id')
            .eq('followed_id', myUserId)
            .eq('status', 'active')
            .limit(10000),
        ]);
        if (cancelled || followerRows.error) return;
        setLinks({
          followingIds,
          followerIds: ((followerRows.data ?? []) as any[])
            .map((row) => row.follower_id as string),
        });
      } catch {
        // Follow state unreadable: show nothing rather than
        // a summary built on missing links.
      }
    })();
    return () => { cancelled = true; };
  }, [members, myUserId]);
  const summary = useMemo(() => summarizeMemberFollowSummary({
    members: members ?? [],
    myUserId,
    myInterests: mine?.interests ?? [],
    followingIds: links?.followingIds ?? [],
    followerIds: links?.followerIds ?? [],
  }), [members, myUserId, mine, links]);
  if (members === null || links === null || summary.quiet) return null;
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.followMutual
      : relation === 'following' ? text.followFollowing
        : relation === 'follower' ? text.followFollower
          : text.followNone;
  return (
    <section className="batch75-panel"
      aria-label={text.memberFollowTitle}>
      <h4 className="batch75-title">{text.memberFollowTitle}</h4>
      <p className="batch75-note">
        {text.memberFollowSummary
          .replace('{members}', String(summary.members))
          .replace('{share}', String(summary.connectedSharePercent))}
        {summary.following > 0 && (
          <> · {text.followFollowingCount.replace(
            '{count}', String(summary.following))}</>
        )}
        {summary.followers > 0 && (
          <> · {text.followFollowerCount.replace(
            '{count}', String(summary.followers))}</>
        )}
        {summary.mutual > 0 && (
          <> · {text.followMutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.notYet > 0 && (
          <> · {text.followNotYet.replace(
            '{count}', String(summary.notYet))}</>
        )}
      </p>
      <ul className="batch75-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch75-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName || text.unknownName}
                {' · '}{relationLabel(row.relation)}
              </strong>
              {row.sharedInterests.length > 0 && (
                <span>
                  {text.followShared.replace(
                    '{topics}',
                    row.sharedInterests.map(topicLabel).join(' · '))}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch75-note">{text.memberFollowNote}</p>
    </section>
  );
}

export function CheckinTextTrendPanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch75Tools;
  const summary = useMemo(() => summarizeCheckinTextTrend({
    checkins: checkins ?? [],
  }), [checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch75-panel"
      aria-label={text.checkinTextTitle}>
      <h4 className="batch75-title">{text.checkinTextTitle}</h4>
      <p className="batch75-note">
        {text.checkinTextSummary
          .replace('{withText}', String(summary.withText28d))
          .replace('{checkins}', String(summary.checkins28d))
          .replace('{share}', String(summary.withTextSharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.priorWithText28d > 0 && (
          <> · {text.checkinTextPrior.replace(
            '{count}', String(summary.priorWithText28d))}</>
        )}
        {summary.authors28d > 0 && (
          <> · {text.authorsCount.replace(
            '{count}', String(summary.authors28d))}</>
        )}
        {summary.averageLength28d > 0 && (
          <> · {text.averageLength.replace(
            '{count}', String(summary.averageLength28d))}</>
        )}
      </p>
      <ul className="batch75-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.checkinTextWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{withText}', String(week.withText))
              .replace('{checkins}', String(week.checkins))}
            {week.authors > 0 && (
              <> · {text.authorsCount.replace(
                '{count}', String(week.authors))}</>
            )}
            {week.averageLength > 0 && (
              <> · {text.averageLength.replace(
                '{count}', String(week.averageLength))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch75-note">{text.checkinTextNote}</p>
    </section>
  );
}

export function MyPostMonthPanel({
  posts, topicLabel,
}: {
  posts: MyPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch75Tools;
  const summary = useMemo(() => summarizeMyPostMonth({
    posts: (posts ?? []).map((post) => ({
      id: post.id, createdAt: post.createdAt,
      likeCount: post.likeCount, commentCount: post.commentCount,
      topics: post.topics, imageCount: post.imageUrls.length,
    })),
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch75-panel" aria-label={text.myMonthTitle}>
      <h4 className="batch75-title">{text.myMonthTitle}</h4>
      <p className="batch75-note">
        {text.myMonthSummary
          .replace('{posts}', String(summary.posts))
          .replace('{prior}', String(summary.priorPosts))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.reactions > 0 && (
          <> · {text.myMonthReactions.replace(
            '{count}', String(summary.reactions))}</>
        )}
        {summary.priorReactions > 0 && (
          <> · {text.myMonthPriorReactions.replace(
            '{count}', String(summary.priorReactions))}</>
        )}
      </p>
      <ul className="batch75-lines">
        <li>
          {text.myMonthDetail
            .replace('{likes}', String(summary.likes))
            .replace('{comments}', String(summary.comments))
            .replace('{days}', String(summary.activeDays))}
          {summary.photoPosts > 0 && (
            <> · {text.photoPosts.replace(
              '{count}', String(summary.photoPosts))}</>
          )}
          {summary.topics > 0 && (
            <> · {text.topicsCount.replace(
              '{count}', String(summary.topics))}</>
          )}
        </li>
        {summary.topTopic && (
          <li>{text.myMonthTopTopic.replace(
            '{topic}', topicLabel(summary.topTopic))}</li>
        )}
        {summary.topPostReactions > 0 && (
          <li>{text.myMonthTopPost.replace(
            '{count}', String(summary.topPostReactions))}</li>
        )}
      </ul>
      <p className="batch75-note">{text.myMonthNote}</p>
    </section>
  );
}
