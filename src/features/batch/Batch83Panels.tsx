import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { CheerComment } from '../challenges/challengeDetail';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, Meetup,
} from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  summarizeAttendeeInterestRankTrend,
  summarizeCategoryRegionTrend, summarizeCheerRank,
  summarizeMemberFollowTrend, summarizeMyPostWeeklyTrend,
  summarizeTopicCommentRank, type MyPostWeekLabel,
  type RankMovement, type TrendDirection,
} from './batch83Tools';

/**
 * Batch unit 83 panels, six units, no migration:
 * 1. Feed topic comment ranking under comment topics.
 * 2. Explore meetup category x region trend under group
 *    topic x region ranking.
 * 3. Meetup attendee interest rank trend under interest
 *    trend.
 * 4. Group member follow trend under member follow summary.
 * 5. Challenge cheer ranking under cheer trend.
 * 6. My post weekly trend under my post month.
 */

function directionLabel(
  text: { trendUp: string; trendDown: string; trendFlat: string;
    trendNew: string },
  direction: TrendDirection,
): string {
  return direction === 'up' ? text.trendUp
    : direction === 'down' ? text.trendDown
      : direction === 'new' ? text.trendNew : text.trendFlat;
}

function movementLabel(
  text: { rankUp: string; rankDown: string; rankSame: string;
    rankNew: string },
  movement: RankMovement,
  rank: number,
  priorRank: number | null,
): string {
  if (movement === 'new' || priorRank === null) return text.rankNew;
  if (movement === 'same') return text.rankSame;
  const diff = String(Math.abs(priorRank - rank));
  return movement === 'up'
    ? text.rankUp.replace('{count}', diff)
    : text.rankDown.replace('{count}', diff);
}

export function TopicCommentRankPanel({
  posts, topicLabel, onPickTopic, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch83Tools;
  const summary = useMemo(() => summarizeTopicCommentRank({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch83-panel"
      aria-label={text.topicCommentTitle}>
      <h4 className="batch83-title">{text.topicCommentTitle}</h4>
      <p className="batch83-note">
        {text.topicCommentSummary
          .replace('{comments}', String(summary.comments))
          .replace('{prior}', String(summary.priorComments))
          .replace('{posts}', String(summary.posts))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.untopicedComments > 0 && (
          <> · {text.topicCommentUntopiced.replace(
            '{count}', String(summary.untopicedComments))}</>
        )}
      </p>
      <ul className="batch83-rows">
        {summary.rows.map((row) => (
          <li key={row.topic} className="batch83-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.topic)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.topicCommentRow
                .replace('{comments}', String(row.comments))
                .replace('{prior}', String(row.priorComments))
                .replace('{posts}', String(row.posts))
                .replace('{authors}', String(row.authors))
                .replace('{share}', String(row.sharePercent))
                .replace('{average}', String(row.averagePerPost))}
            </span>
            <span className="batch83-actions">
              <button type="button" className="batch83-action"
                onClick={() => onPickTopic?.(row.topic)}>
                {topicLabel(row.topic)}
              </button>
              {row.representativePostId && (
                <button type="button" className="batch83-action"
                  onClick={() => onOpenPost?.(
                    row.representativePostId)}>
                  {text.topicCommentRepresentative}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch83-note">{text.topicCommentNote}</p>
    </section>
  );
}

export function CategoryRegionTrendPanel({
  meetups, topicLabel, onPickTopic, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch83Tools;
  const summary = useMemo(() => summarizeCategoryRegionTrend({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch83-panel"
      aria-label={text.categoryRegionTitle}>
      <h4 className="batch83-title">{text.categoryRegionTitle}</h4>
      <p className="batch83-note">
        {text.categoryRegionSummary
          .replace('{next}', String(summary.meetupsNext))
          .replace('{following}', String(summary.meetupsFollowing))
          .replace('{pairs}', String(summary.pairs))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.goingNext > 0 && (
          <> · {text.categoryRegionGoing.replace(
            '{count}', String(summary.goingNext))}</>
        )}
        {summary.unplaced > 0 && (
          <> · {text.categoryRegionUnplaced.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch83-rows">
        {summary.rows.map((row) => (
          <li key={`${row.category}-${row.region}`}
            className="batch83-row-card">
            <strong>
              {topicLabel(row.category)} · {row.region}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.categoryRegionRow
                .replace('{next}', String(row.next))
                .replace('{following}', String(row.following))
                .replace('{going}', String(row.goingNext))
                .replace('{share}', String(row.sharePercent))}
              {row.freeNext > 0 && (
                <> · {text.categoryRegionFree.replace(
                  '{count}', String(row.freeNext))}</>
              )}
            </span>
            <span className="batch83-actions">
              <button type="button" className="batch83-action"
                onClick={() => onPickTopic?.(row.category)}>
                {topicLabel(row.category)}
              </button>
              <button type="button" className="batch83-action"
                onClick={() => onPickRegion?.(row.region)}>
                {row.region}
              </button>
              {row.representativeMeetupId && (
                <button type="button" className="batch83-action"
                  onClick={() => onOpenMeetup?.(
                    row.representativeMeetupId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch83-note">{text.categoryRegionNote}</p>
    </section>
  );
}

export function AttendeeInterestRankTrendPanel({
  meetupId, attendees, myInterests, topicLabel,
}: {
  meetupId: string;
  attendees: Attendee[] | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch83Tools;
  const [rsvpDates, setRsvpDates] = useState<
    { userId: string; createdAt: string }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!meetupId || !attendees || attendees.length < 2) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const rows = await supabase.from('event_rsvps')
          .select('user_id,created_at')
          .eq('event_id', meetupId)
          .eq('status', 'going')
          .limit(10000);
        if (cancelled || rows.error) return;
        setRsvpDates(((rows.data ?? []) as any[]).map((row) => ({
          userId: row.user_id as string,
          createdAt: (row.created_at as string) ?? '',
        })));
      } catch {
        // RSVP dates unreadable: show nothing rather than
        // placing joiners in a cohort by guesswork.
      }
    })();
    return () => { cancelled = true; };
  }, [meetupId, attendees]);
  const summary = useMemo(
    () => summarizeAttendeeInterestRankTrend({
      attendees: attendees ?? [],
      rsvpDates: rsvpDates ?? [],
      myInterests,
    }), [attendees, rsvpDates, myInterests]);
  if (attendees === null || rsvpDates === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch83-panel"
      aria-label={text.attendeeRankTitle}>
      <h4 className="batch83-title">{text.attendeeRankTitle}</h4>
      <p className="batch83-note">
        {text.attendeeRankSummary
          .replace('{recent}', String(summary.recentAttendees))
          .replace('{earlier}', String(summary.earlierAttendees))
          .replace('{kinds}', String(summary.kinds))}
        {summary.withInterests > 0 && (
          <> · {text.attendeeRankWithInterests.replace(
            '{count}', String(summary.withInterests))}</>
        )}
        {summary.unknownDate > 0 && (
          <> · {text.attendeeRankUnknownDate.replace(
            '{count}', String(summary.unknownDate))}</>
        )}
      </p>
      <ul className="batch83-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch83-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.interest)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.attendeeRankMine}</>}
            </strong>
            <span>
              {text.attendeeRankRow
                .replace('{recent}', String(row.recent))
                .replace('{recentShare}',
                  String(row.recentSharePercent))
                .replace('{earlier}', String(row.earlier))
                .replace('{earlierShare}',
                  String(row.earlierSharePercent))
                .replace('{total}', String(row.total))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch83-note">{text.attendeeRankNote}</p>
    </section>
  );
}

export function MemberFollowTrendPanel({
  members, onOpenMember,
}: {
  members: CommunityMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch83Tools;
  const mine = (members ?? []).find((member) => member.mine);
  const myUserId = mine?.userId ?? null;
  const [links, setLinks] = useState<{
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null>(null);
  const memberKey = (members ?? [])
    .map((member) => member.userId).join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = memberKey ? memberKey.split(',') : [];
      if (ids.length === 0 || !myUserId) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const [outgoing, incoming] = await Promise.all([
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('follower_id', myUserId)
            .in('followed_id', ids)
            .limit(10000),
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('followed_id', myUserId)
            .in('follower_id', ids)
            .limit(10000),
        ]);
        if (cancelled || outgoing.error || incoming.error) return;
        setLinks([
          ...((outgoing.data ?? []) as any[]),
          ...((incoming.data ?? []) as any[]),
        ].map((row) => ({
          followerId: row.follower_id ?? '',
          followedId: row.followed_id ?? '',
          status: row.status ?? '',
          createdAt: row.created_at ?? '',
        })));
      } catch {
        // Follow links unreadable: show nothing rather than
        // a trend built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [memberKey, myUserId]);
  const summary = useMemo(() => summarizeMemberFollowTrend({
    members: members ?? [],
    myUserId,
    myInterests: mine?.interests ?? [],
    links,
  }), [members, myUserId, mine, links]);
  if (members === null || links === null || summary.quiet) {
    return null;
  }
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.memberFollowMutual
      : relation === 'following' ? text.memberFollowFollowing
        : relation === 'follower' ? text.memberFollowFollower
          : text.memberFollowNone;
  const linkLabel = (newestLink: string) =>
    newestLink === 'recent' ? text.memberFollowLinkRecent
      : newestLink === 'prior' ? text.memberFollowLinkPrior
        : newestLink === 'older' ? text.memberFollowLinkOlder
          : newestLink === 'unknown'
            ? text.memberFollowLinkUnknown
            : text.memberFollowLinkNone;
  return (
    <section className="batch83-panel"
      aria-label={text.memberFollowTitle}>
      <h4 className="batch83-title">{text.memberFollowTitle}</h4>
      <p className="batch83-note">
        {text.memberFollowSummary
          .replace('{members}', String(summary.members))
          .replace('{share}',
            String(summary.connectedSharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.linksRecent > 0 && (
          <> · {text.memberFollowRecent.replace(
            '{count}', String(summary.linksRecent))}</>
        )}
        {summary.linksPrior > 0 && (
          <> · {text.memberFollowPrior.replace(
            '{count}', String(summary.linksPrior))}</>
        )}
        {summary.followingRecent > 0 && (
          <> · {text.memberFollowFollowingRecent.replace(
            '{count}', String(summary.followingRecent))}</>
        )}
        {summary.followerRecent > 0 && (
          <> · {text.memberFollowFollowerRecent.replace(
            '{count}', String(summary.followerRecent))}</>
        )}
        {summary.mutualRecent > 0 && (
          <> · {text.memberFollowMutualRecent.replace(
            '{count}', String(summary.mutualRecent))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.memberFollowUnknownDates.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch83-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch83-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>{row.displayName}</strong>
              <span>
                {relationLabel(row.relation)}
                {' · '}{linkLabel(row.newestLink)}
                {row.sharedInterests > 0 && (
                  <> · {text.memberFollowShared.replace(
                    '{count}', String(row.sharedInterests))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch83-note">{text.memberFollowNote}</p>
    </section>
  );
}

export function CheerRankPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch83Tools;
  const flatCheers = useMemo(
    () => Object.values(cheers).flat(), [cheers]);
  const summary = useMemo(() => summarizeCheerRank({
    cheers: flatCheers,
    checkins: checkins ?? [],
  }), [flatCheers, checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch83-panel"
      aria-label={text.cheerRankTitle}>
      <h4 className="batch83-title">{text.cheerRankTitle}</h4>
      <p className="batch83-note">
        {text.cheerRankSummary
          .replace('{cheers}', String(summary.cheers))
          .replace('{prior}', String(summary.priorCheers))
          .replace('{authors}', String(summary.authors))
          .replace('{checkins}', String(summary.cheeredCheckins))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.mostCheeredCount > 0
          && summary.mostCheeredName && (
          <> · {text.cheerRankMostCheered
            .replace('{name}', summary.mostCheeredName)
            .replace('{count}', String(summary.mostCheeredCount))}</>
        )}
        {summary.myCheers > 0 && (
          <> · {text.cheerRankMine.replace(
            '{count}', String(summary.myCheers))}</>
        )}
        {summary.cheersForMe > 0 && (
          <> · {text.cheerRankForMe.replace(
            '{count}', String(summary.cheersForMe))}</>
        )}
      </p>
      <ul className="batch83-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch83-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.displayName}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.cheerRankMe}</>}
            </strong>
            <span>
              {text.cheerRankRow
                .replace('{cheers}', String(row.cheers))
                .replace('{prior}', String(row.priorCheers))
                .replace('{checkins}', String(row.cheeredCheckins))
                .replace('{members}', String(row.cheeredMembers))
                .replace('{share}', String(row.sharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch83-note">{text.cheerRankNote}</p>
    </section>
  );
}

export function MyPostWeeklyTrendPanel({
  posts, topicLabel,
}: {
  posts: MyPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch83Tools;
  const summary = useMemo(() => summarizeMyPostWeeklyTrend({
    posts: (posts ?? []).map((post) => ({
      id: post.id, createdAt: post.createdAt,
      likeCount: post.likeCount, commentCount: post.commentCount,
      topics: post.topics, imageCount: post.imageUrls.length,
    })),
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  const weekLabel = (label: MyPostWeekLabel) =>
    label === 'thisWeek' ? text.weekThis
      : label === 'weeksAgo1' ? text.weekAgo1
        : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
  return (
    <section className="batch83-panel"
      aria-label={text.myPostWeekTitle}>
      <h4 className="batch83-title">{text.myPostWeekTitle}</h4>
      <p className="batch83-note">
        {text.myPostWeekSummary
          .replace('{posts}', String(summary.posts28d))
          .replace('{prior}', String(summary.priorPosts28d))
          .replace('{reactions}', String(summary.reactions28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.priorReactions28d > 0 && (
          <> · {text.myPostWeekPriorReactions.replace(
            '{count}', String(summary.priorReactions28d))}</>
        )}
      </p>
      <ul className="batch83-lines">
        <li>
          {text.myPostWeekDetail
            .replace('{likes}', String(summary.likes28d))
            .replace('{comments}', String(summary.comments28d))
            .replace('{days}', String(summary.activeDays28d))}
          {summary.photoPosts28d > 0 && (
            <> · {text.myPostWeekPhoto.replace(
              '{count}', String(summary.photoPosts28d))}</>
          )}
          {summary.topTopic && (
            <> · {text.myPostWeekTopTopic.replace(
              '{topic}', topicLabel(summary.topTopic))}</>
          )}
          {summary.bestWeek && (
            <> · {text.myPostWeekBest.replace(
              '{week}', weekLabel(summary.bestWeek))}</>
          )}
        </li>
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {weekLabel(week.label)}
            {' · '}{text.myPostWeekRow
              .replace('{posts}', String(week.posts))
              .replace('{reactions}', String(week.reactions))
              .replace('{days}', String(week.activeDays))}
            {week.photoPosts > 0 && (
              <> · {text.myPostWeekRowPhoto.replace(
                '{count}', String(week.photoPosts))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch83-note">{text.myPostWeekNote}</p>
    </section>
  );
}
