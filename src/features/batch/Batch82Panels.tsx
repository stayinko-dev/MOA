import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import { getMyFollowingIds } from '../follow/followApi';
import type {
  CommunityPost, EventReview, Group, Meetup,
} from '../meetups/meetupsApi';
import type { ConversationSummary } from '../social/socialApi';
import {
  summarizeBoardCategoryRank, summarizeGroupTopicRegionRank,
  summarizeHomeGroupMonth, summarizeMyMessageMonth,
  summarizeParticipantRegionRankTrend,
  summarizeReviewFollowSummary, type TrendDirection,
} from './batch82Tools';

/**
 * Batch unit 82 panels, six units, no migration:
 * 1. Home my groups this month under my-group week activity.
 * 2. Explore group topic x region ranking under challenge
 *    region trend.
 * 3. Meetup review follow summary under review region trend.
 * 4. Group board category ranking under board category trend.
 * 5. Challenge participant region rank trend under region
 *    trend.
 * 6. My message monthly summary under message week.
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

export function HomeGroupMonthPanel({
  groups, meetups, topicLabel, onOpenMeetup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch82Tools;
  const summary = useMemo(() => summarizeHomeGroupMonth({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) return null;
  return (
    <section className="batch82-panel" aria-label={text.groupMonthTitle}>
      <h4 className="batch82-title">{text.groupMonthTitle}</h4>
      <p className="batch82-note">
        {text.groupMonthSummary
          .replace('{groups}', String(summary.myGroups))
          .replace('{active}', String(summary.activeGroups))
          .replace('{meetups}', String(summary.meetupsMonth))
          .replace('{prior}', String(summary.meetupsPrior))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.goingMonth > 0 && (
          <> · {text.groupMonthGoing.replace(
            '{count}', String(summary.goingMonth))}</>
        )}
        {summary.myGoingMonth > 0 && (
          <> · {text.groupMonthMine.replace(
            '{count}', String(summary.myGoingMonth))}</>
        )}
        {summary.upcomingMonth > 0 && (
          <> · {text.groupMonthUpcoming.replace(
            '{count}', String(summary.upcomingMonth))}</>
        )}
        {summary.heldMonth > 0 && (
          <> · {text.groupMonthHeld.replace(
            '{count}', String(summary.heldMonth))}</>
        )}
        {summary.quietGroups > 0 && (
          <> · {text.groupMonthQuiet.replace(
            '{count}', String(summary.quietGroups))}</>
        )}
      </p>
      <ul className="batch82-rows">
        {summary.rows.map((row) => (
          <li key={row.communityId} className="batch82-row-card">
            <strong>
              {row.communityName} · {topicLabel(row.topic)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.groupMonthRow
                .replace('{meetups}', String(row.meetupsMonth))
                .replace('{prior}', String(row.meetupsPrior))
                .replace('{going}', String(row.goingMonth))}
              {row.myGoingMonth > 0 && (
                <> · {text.groupMonthRowMine.replace(
                  '{count}', String(row.myGoingMonth))}</>
              )}
            </span>
            {row.nextMeetupId && (
              <span className="batch82-actions">
                <button type="button" className="batch82-action"
                  onClick={() => onOpenMeetup?.(row.nextMeetupId)}>
                  {row.nextTitle}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch82-note">{text.groupMonthNote}</p>
    </section>
  );
}

export function GroupTopicRegionRankPanel({
  groups, meetups, topicLabel, onPickTopic, onPickRegion, onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch82Tools;
  const summary = useMemo(() => summarizeGroupTopicRegionRank({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) return null;
  return (
    <section className="batch82-panel"
      aria-label={text.topicRegionTitle}>
      <h4 className="batch82-title">{text.topicRegionTitle}</h4>
      <p className="batch82-note">
        {text.topicRegionSummary
          .replace('{pairs}', String(summary.pairs))
          .replace('{placed}', String(summary.placed))
          .replace('{meetups}', String(summary.meetups))}
        {summary.going > 0 && (
          <> · {text.topicRegionGoing.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.unplaced > 0 && (
          <> · {text.topicRegionUnplaced.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch82-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}:${row.region}`}
            className="batch82-row-card">
            <strong>
              {row.rank}. {topicLabel(row.topic)} · {row.region}
            </strong>
            <span>
              {text.topicRegionRow
                .replace('{groups}', String(row.groups))
                .replace('{meetups}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{share}', String(row.sharePercent))}
              {row.openJoin > 0 && (
                <> · {text.topicRegionOpenJoin.replace(
                  '{count}', String(row.openJoin))}</>
              )}
              {row.myGroups > 0 && (
                <> · {text.topicRegionMyGroups.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span className="batch82-actions">
              <button type="button" className="batch82-action"
                onClick={() => onPickTopic?.(row.topic)}>
                {topicLabel(row.topic)}
              </button>
              <button type="button" className="batch82-action"
                onClick={() => onPickRegion?.(row.region)}>
                {row.region}
              </button>
              <button type="button" className="batch82-action"
                onClick={() => onOpenGroup?.(row.topGroupId)}>
                {row.topGroupName}
              </button>
            </span>
          </li>
        ))}
      </ul>
      <p className="batch82-note">{text.topicRegionNote}</p>
    </section>
  );
}

export function ReviewFollowSummaryPanel({
  reviews, myUserId, onOpenMember,
}: {
  reviews: EventReview[] | null;
  myUserId: string | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch82Tools;
  const [links, setLinks] = useState<{
    followingIds: string[]; followerIds: string[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!reviews || reviews.length === 0 || !myUserId) return;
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
        // Follow state unreadable: show nothing rather than a
        // summary built on missing links.
      }
    })();
    return () => { cancelled = true; };
  }, [reviews, myUserId]);
  const summary = useMemo(() => summarizeReviewFollowSummary({
    reviews: reviews ?? [],
    myUserId,
    followingIds: links?.followingIds ?? [],
    followerIds: links?.followerIds ?? [],
  }), [reviews, myUserId, links]);
  if (reviews === null || links === null || summary.quiet) return null;
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.reviewFollowMutual
      : relation === 'following' ? text.reviewFollowFollowing
        : relation === 'follower' ? text.reviewFollowFollower
          : text.reviewFollowNone;
  return (
    <section className="batch82-panel"
      aria-label={text.reviewFollowTitle}>
      <h4 className="batch82-title">{text.reviewFollowTitle}</h4>
      <p className="batch82-note">
        {text.reviewFollowSummary
          .replace('{authors}', String(summary.authors))
          .replace('{share}',
            String(summary.connectedSharePercent))}
        {summary.mutual > 0 && (
          <> · {text.reviewFollowMutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.following > 0 && (
          <> · {text.reviewFollowFollowingCount.replace(
            '{count}', String(summary.following))}</>
        )}
        {summary.followers > 0 && (
          <> · {text.reviewFollowFollowerCount.replace(
            '{count}', String(summary.followers))}</>
        )}
        {summary.unconnected > 0 && (
          <> · {text.reviewFollowUnconnected.replace(
            '{count}', String(summary.unconnected))}</>
        )}
        {summary.connectedAverage !== null && (
          <> · {text.reviewFollowConnectedAvg.replace(
            '{average}', summary.connectedAverage.toFixed(1))}</>
        )}
        {summary.unconnectedAverage !== null && (
          <> · {text.reviewFollowUnconnectedAvg.replace(
            '{average}', summary.unconnectedAverage.toFixed(1))}</>
        )}
        {summary.myReview && <> · {text.reviewFollowMyReview}</>}
      </p>
      <ul className="batch82-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch82-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName || row.username}
                {' · '}{relationLabel(row.relation)}
              </strong>
              <span>
                {text.reviewFollowRow
                  .replace('{reviews}', String(row.reviews))
                  .replace('{average}', row.average.toFixed(1))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch82-note">{text.reviewFollowNote}</p>
    </section>
  );
}

export function BoardCategoryRankPanel({
  posts, categoryLabel, onPickCategory, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onPickCategory?: (category: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch82Tools;
  const summary = useMemo(
    () => summarizeBoardCategoryRank({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch82-panel" aria-label={text.boardRankTitle}>
      <h4 className="batch82-title">{text.boardRankTitle}</h4>
      <p className="batch82-note">
        {text.boardRankSummary
          .replace('{posts}', String(summary.posts30d))
          .replace('{prior}', String(summary.postsPrior30d))
          .replace('{authors}', String(summary.authors30d))
          .replace('{kinds}', String(summary.kinds30d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.announcements30d > 0 && (
          <> · {text.boardRankAnnouncements.replace(
            '{count}', String(summary.announcements30d))}</>
        )}
      </p>
      <ul className="batch82-rows">
        {summary.rows.map((row) => (
          <li key={row.category} className="batch82-row-card">
            <strong>
              {row.rank}. {categoryLabel(row.category)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.boardRankRow
                .replace('{posts}', String(row.posts30d))
                .replace('{prior}', String(row.postsPrior30d))
                .replace('{authors}', String(row.authors30d))
                .replace('{share}', String(row.sharePercent))}
              {row.photo30d > 0 && (
                <> · {text.boardRankPhoto.replace(
                  '{count}', String(row.photo30d))}</>
              )}
              {row.myPosts30d > 0 && (
                <> · {text.boardRankMine.replace(
                  '{count}', String(row.myPosts30d))}</>
              )}
            </span>
            <span className="batch82-actions">
              <button type="button" className="batch82-action"
                onClick={() => onPickCategory?.(row.category)}>
                {categoryLabel(row.category)}
              </button>
              {row.latestPostId && (
                <button type="button" className="batch82-action"
                  onClick={() => onOpenPost?.(row.latestPostId)}>
                  {text.boardRankLatest}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch82-note">{text.boardRankNote}</p>
    </section>
  );
}

function useDeclaredCities(ids: string[], myId: string | null) {
  const [cities, setCities] = useState<Map<string, string> | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const unique = [...new Set(key ? key.split(',') : [])];
      if (!supabase || unique.length === 0) return;
      let query = await supabase.from('profiles')
        .select('id,city,visibility').in('id', unique).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', unique).limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map = new Map<string, string>();
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== myId) continue;
        map.set(row.id as string, (row.city as string | null) ?? '');
      }
      setCities(map);
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return cities;
}

export function ParticipantRegionRankTrendPanel({
  participants, checkins,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch82Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId ?? null;
  const cities = useDeclaredCities(
    (participants ?? []).map((p) => p.userId), myId);
  const summary = useMemo(
    () => summarizeParticipantRegionRankTrend({
      participants: participants ?? [],
      cities: cities ? Object.fromEntries(cities) : {},
      myCity: myId ? cities?.get(myId) ?? '' : '',
      checkins: checkins ?? [],
    }), [participants, cities, myId, checkins]);
  if (participants === null || checkins === null || cities === null
    || summary.quiet) return null;
  const movementLabel = (row: (typeof summary.rows)[number]) =>
    row.movement === null ? text.regionRankTrendNew
      : row.movement > 0 ? text.regionRankTrendUp.replace(
        '{count}', String(row.movement))
        : row.movement < 0 ? text.regionRankTrendDown.replace(
          '{count}', String(-row.movement))
          : text.regionRankTrendSame;
  return (
    <section className="batch82-panel"
      aria-label={text.regionRankTrendTitle}>
      <h4 className="batch82-title">{text.regionRankTrendTitle}</h4>
      <p className="batch82-note">
        {text.regionRankTrendSummary
          .replace('{recent}', String(summary.checkins28d))
          .replace('{prior}', String(summary.checkinsPrior28d))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown28d > 0 && (
          <> · {text.regionRankTrendUnknown.replace(
            '{count}', String(summary.unknown28d))}</>
        )}
      </p>
      <ul className="batch82-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch82-row-card">
            <strong>
              {row.rank}. {row.city} · {movementLabel(row)}
              {row.mine && <> · {text.regionRankTrendMine}</>}
            </strong>
            <span>
              {text.regionRankTrendRow
                .replace('{participants}', String(row.participants))
                .replace('{recent}', String(row.checkins28d))
                .replace('{prior}', String(row.checkinsPrior28d))
                .replace('{active}', String(row.active28d))
                .replace('{share}', String(row.sharePercent))
                .replace('{progress}', String(row.averageProgress))}
              {row.completed > 0 && (
                <> · {text.regionRankTrendCompleted.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch82-note">{text.regionRankTrendNote}</p>
    </section>
  );
}

export function MyMessageMonthPanel({
  conversations, onOpenConversation,
}: {
  conversations: ConversationSummary[] | null;
  onOpenConversation?: (conversationId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch82Tools;
  const summary = useMemo(() => summarizeMyMessageMonth({
    conversations: conversations ?? [],
  }), [conversations]);
  if (conversations === null || summary.quiet) return null;
  return (
    <section className="batch82-panel"
      aria-label={text.messageMonthTitle}>
      <h4 className="batch82-title">{text.messageMonthTitle}</h4>
      <p className="batch82-note">
        {text.messageMonthSummary
          .replace('{active}', String(summary.activeMonth))
          .replace('{prior}', String(summary.activePrior))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.directMonth > 0 && (
          <> · {text.messageMonthDirect.replace(
            '{count}', String(summary.directMonth))}</>
        )}
        {summary.groupMonth > 0 && (
          <> · {text.messageMonthGroup.replace(
            '{count}', String(summary.groupMonth))}</>
        )}
        {summary.unread > 0 && (
          <> · {text.messageMonthUnread
            .replace('{count}', String(summary.unread))
            .replace('{conversations}',
              String(summary.unreadConversations))}</>
        )}
        {summary.today > 0 && (
          <> · {text.messageMonthToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.mineLastMonth > 0 && (
          <> · {text.messageMonthMineLast.replace(
            '{count}', String(summary.mineLastMonth))}</>
        )}
        {summary.activeDaysMonth > 0 && (
          <> · {text.messageMonthActiveDays.replace(
            '{count}', String(summary.activeDaysMonth))}</>
        )}
      </p>
      <ul className="batch82-rows">
        {summary.rows.map((row) => (
          <li key={row.conversationId}>
            <button type="button" className="batch82-row-button"
              onClick={() => onOpenConversation?.(row.conversationId)}>
              <strong>{row.title}</strong>
              <span>
                {row.kind === 'community'
                  ? text.messageMonthGroupKind
                  : text.messageMonthDirectKind}
                {row.unreadCount > 0 && (
                  <> · {text.messageMonthRowUnread.replace(
                    '{count}', String(row.unreadCount))}</>
                )}
                {row.lastMessageMine && (
                  <> · {text.messageMonthRowMineLast}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch82-note">{text.messageMonthNote}</p>
    </section>
  );
}
