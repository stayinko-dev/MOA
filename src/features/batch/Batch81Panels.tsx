import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, CommunityPost,
} from '../meetups/meetupsApi';
import type { AppNotification } from '../notifications/notificationsApi';
import {
  summarizeAttendeeFollowTrend, summarizeChallengeRegionTrend,
  summarizeCheckinWeeklyRank, summarizeHashtagAuthorRank,
  summarizeMemberRegionTrend, summarizeNotificationWeeklyTrend,
  type NotificationWeeklyKind, type TrendDirection,
} from './batch81Tools';

/**
 * Batch unit 81 panels, six units, no migration:
 * 1. Feed hashtag author ranking under hashtag authors.
 * 2. Explore challenge region trend under meetup topic trend.
 * 3. Meetup attendee follow trend under attendee follow summary.
 * 4. Group member region trend under member region ranking.
 * 5. Challenge check-in weekly ranking under check-in weekly trend.
 * 6. My notification weekly trend under notification month.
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

export function HashtagAuthorRankPanel({
  posts, onOpenMember, onPickHashtag,
}: {
  posts: FeedPost[] | null;
  onOpenMember?: (userId: string) => void;
  onPickHashtag?: (tag: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch81Tools;
  const summary = useMemo(() => summarizeHashtagAuthorRank({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch81-panel"
      aria-label={text.hashtagRankTitle}>
      <h4 className="batch81-title">{text.hashtagRankTitle}</h4>
      <p className="batch81-note">
        {text.hashtagRankSummary
          .replace('{pairs}', String(summary.pairs))
          .replace('{posts}', String(summary.taggedPosts))
          .replace('{authors}', String(summary.authors))
          .replace('{tags}', String(summary.tags))}
        {summary.myPairs > 0 && (
          <> · {text.hashtagRankMine.replace(
            '{count}', String(summary.myPairs))}</>
        )}
      </p>
      <ul className="batch81-rows">
        {summary.rows.map((row) => (
          <li key={`${row.tag}:${row.authorId}`}
            className="batch81-row-card">
            <strong>
              {row.rank}. #{row.tag}
              {' · '}{row.displayName || row.username}
              {row.mine && <> · {text.mineBadge}</>}
            </strong>
            <span>
              {text.hashtagRankRow
                .replace('{posts}', String(row.posts))
                .replace('{reactions}', String(row.reactions))
                .replace('{share}', String(row.sharePercent))}
              {row.recent7d > 0 && (
                <> · {text.hashtagRankRecent.replace(
                  '{count}', String(row.recent7d))}</>
              )}
            </span>
            <span className="batch81-actions">
              {onOpenMember && (
                <button type="button" className="batch81-action"
                  onClick={() => onOpenMember(row.authorId)}>
                  {row.displayName || row.username}
                </button>
              )}
              {onPickHashtag && (
                <button type="button" className="batch81-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch81-note">{text.hashtagRankNote}</p>
    </section>
  );
}

export function ChallengeRegionTrendPanel({
  challenges, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch81Tools;
  const [data, setData] = useState<{
    participants: {
      challengeId: string; userId: string; joinedAt: string;
    }[];
    cities: Record<string, string>;
    myCity: string;
  } | null>(null);
  const ids = useMemo(
    () => (challenges ?? [])
      .filter((challenge) => !challenge.seed)
      .map((challenge) => challenge.id),
    [challenges]);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const challengeIds = key ? key.split(',') : [];
      if (!supabase || challengeIds.length === 0) return;
      const participantRows = await supabase
        .from('challenge_participants')
        .select('challenge_id,user_id,joined_at')
        .in('challenge_id', challengeIds)
        .limit(10000);
      if (cancelled || participantRows.error) return;
      const participants = ((participantRows.data ?? []) as any[])
        .map((row) => ({
          challengeId: row.challenge_id as string,
          userId: row.user_id as string,
          joinedAt: (row.joined_at as string | null) ?? '',
        }));
      const userIds = [...new Set(
        participants.map((participant) => participant.userId))];
      const session = await supabase.auth.getSession();
      const myId = session.data.session?.user.id ?? null;
      const cities: Record<string, string> = {};
      let myCity = '';
      if (userIds.length > 0) {
        let query = await supabase.from('profiles')
          .select('id,city,visibility').in('id', userIds).limit(10000);
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,city').in('id', userIds).limit(10000) as typeof query;
        }
        if (cancelled || query.error) return;
        for (const row of (query.data ?? []) as any[]) {
          if (row.id === myId) myCity = (row.city as string) ?? '';
          if (row.visibility === 'private' && row.id !== myId) continue;
          cities[row.id as string] = (row.city as string | null) ?? '';
        }
      }
      if (!cancelled) setData({ participants, cities, myCity });
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(() => summarizeChallengeRegionTrend({
    challenges: challenges ?? [],
    participants: data?.participants ?? [],
    cities: data?.cities ?? {},
    myCity: data?.myCity ?? '',
  }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) return null;
  return (
    <section className="batch81-panel"
      aria-label={text.challengeRegionTrendTitle}>
      <h4 className="batch81-title">{text.challengeRegionTrendTitle}</h4>
      <p className="batch81-note">
        {text.challengeRegionTrendSummary
          .replace('{recent}', String(summary.joins28d))
          .replace('{prior}', String(summary.joinsPrior28d))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknownCity28d > 0 && (
          <> · {text.challengeRegionTrendUnknown.replace(
            '{count}', String(summary.unknownCity28d))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch81-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch81-row-card">
            <strong>
              {row.city}
              {' · '}{directionLabel(text, row.direction)}
              {row.myRegion && <> · {text.regionMine}</>}
            </strong>
            <span>
              {text.challengeRegionTrendRow
                .replace('{recent}', String(row.joins28d))
                .replace('{prior}', String(row.joinsPrior28d))
                .replace('{members}', String(row.members28d))
                .replace('{challenges}', String(row.challenges28d))
                .replace('{share}', String(row.sharePercent))}
            </span>
            {onOpenChallenge && row.topChallengeId && (
              <span className="batch81-actions">
                <button type="button" className="batch81-action"
                  onClick={() => onOpenChallenge(row.topChallengeId)}>
                  {row.topTitle || text.openChallenge}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch81-note">{text.challengeRegionTrendNote}</p>
    </section>
  );
}

export function AttendeeFollowTrendPanel({
  attendees, myUserId, myInterests, topicLabel, onOpenMember,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch81Tools;
  const [links, setLinks] = useState<{
    followerId: string; followedId: string;
    status: string; createdAt: string;
  }[] | null>(null);
  const attendeeKey = (attendees ?? [])
    .map((attendee) => attendee.userId).join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = attendeeKey ? attendeeKey.split(',') : [];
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
        // Follow links unreadable: show nothing rather than a
        // trend built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [attendeeKey, myUserId]);
  const summary = useMemo(() => summarizeAttendeeFollowTrend({
    attendees: attendees ?? [],
    myUserId,
    myInterests,
    links,
  }), [attendees, myUserId, myInterests, links]);
  if (attendees === null || links === null || summary.quiet) return null;
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.followMutual
      : relation === 'following' ? text.followFollowing
        : relation === 'follower' ? text.followFollower
          : text.followNone;
  const linkLabel = (newestLink: string) =>
    newestLink === 'recent' ? text.followLinkRecent
      : newestLink === 'prior' ? text.followLinkPrior
        : newestLink === 'older' ? text.followLinkOlder
          : newestLink === 'unknown' ? text.followLinkUnknown
            : text.followLinkNone;
  return (
    <section className="batch81-panel"
      aria-label={text.attendeeFollowTrendTitle}>
      <h4 className="batch81-title">{text.attendeeFollowTrendTitle}</h4>
      <p className="batch81-note">
        {text.attendeeFollowTrendSummary
          .replace('{recent}', String(summary.linksRecent))
          .replace('{prior}', String(summary.linksPrior))
          .replace('{share}', String(summary.connectedSharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.followingRecent > 0 && (
          <> · {text.attendeeFollowTrendFollowing.replace(
            '{count}', String(summary.followingRecent))}</>
        )}
        {summary.followerRecent > 0 && (
          <> · {text.attendeeFollowTrendFollower.replace(
            '{count}', String(summary.followerRecent))}</>
        )}
        {summary.mutualRecent > 0 && (
          <> · {text.attendeeFollowTrendMutual.replace(
            '{count}', String(summary.mutualRecent))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch81-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch81-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName || text.unknownName}
                {' · '}{relationLabel(row.relation)}
                {' · '}{linkLabel(row.newestLink)}
              </strong>
              {row.sharedInterests.length > 0 && (
                <span>
                  {text.attendeeFollowTrendShared.replace(
                    '{topics}',
                    row.sharedInterests.map(topicLabel).join(' · '))}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch81-note">{text.attendeeFollowTrendNote}</p>
    </section>
  );
}

export function MemberRegionTrendPanel({
  members, posts,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch81Tools;
  const summary = useMemo(() => summarizeMemberRegionTrend({
    members: members ?? [],
    posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) return null;
  return (
    <section className="batch81-panel"
      aria-label={text.memberRegionTrendTitle}>
      <h4 className="batch81-title">{text.memberRegionTrendTitle}</h4>
      <p className="batch81-note">
        {text.memberRegionTrendSummary
          .replace('{recent}', String(summary.joins28d))
          .replace('{prior}', String(summary.joinsPrior28d))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.memberRegionTrendUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch81-rows">
        {summary.rows.map((row) => (
          <li key={row.region} className="batch81-row-card">
            <strong>
              {row.region}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.regionMine}</>}
            </strong>
            <span>
              {text.memberRegionTrendRow
                .replace('{recent}', String(row.joins28d))
                .replace('{prior}', String(row.joinsPrior28d))
                .replace('{members}', String(row.members))
                .replace('{share}', String(row.sharePercent))}
              {row.boardPosts28d + row.boardPostsPrior28d > 0 && (
                <> · {text.memberRegionTrendPosts
                  .replace('{recent}', String(row.boardPosts28d))
                  .replace('{prior}', String(row.boardPostsPrior28d))
                  .replace('{authors}', String(row.activeAuthors28d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch81-note">{text.memberRegionTrendNote}</p>
    </section>
  );
}

export function CheckinWeeklyRankPanel({
  participants, checkins, onOpenMember,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch81Tools;
  const summary = useMemo(() => summarizeCheckinWeeklyRank({
    participants: participants ?? [],
    checkins: checkins ?? [],
  }), [participants, checkins]);
  if (participants === null || checkins === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch81-panel"
      aria-label={text.checkinWeeklyRankTitle}>
      <h4 className="batch81-title">{text.checkinWeeklyRankTitle}</h4>
      <p className="batch81-note">
        {text.checkinWeeklyRankSummary
          .replace('{recent}', String(summary.checkins7d))
          .replace('{prior}', String(summary.checkinsPrior7d))
          .replace('{members}', String(summary.members7d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.photo7d > 0 && (
          <> · {text.checkinWeeklyRankPhoto.replace(
            '{count}', String(summary.photo7d))}</>
        )}
        {summary.myRank !== null && (
          <> · {text.checkinWeeklyRankMine.replace(
            '{rank}', String(summary.myRank))}</>
        )}
      </p>
      <ul className="batch81-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch81-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.rank}. {row.displayName || text.unknownName}
                {row.mine && <> · {text.mineBadge}</>}
                {row.activeToday && <> · {text.checkinWeeklyRankToday}</>}
              </strong>
              <span>
                {text.checkinWeeklyRankRow
                  .replace('{recent}', String(row.checkins7d))
                  .replace('{prior}', String(row.checkinsPrior7d))
                  .replace('{progress}', String(row.progress))}
                {' · '}
                {row.priorRank === null
                  ? text.checkinWeeklyRankNew
                  : text.checkinWeeklyRankPrior.replace(
                    '{rank}', String(row.priorRank))}
                {row.photo7d > 0 && (
                  <> · {text.checkinWeeklyRankPhoto.replace(
                    '{count}', String(row.photo7d))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch81-note">{text.checkinWeeklyRankNote}</p>
    </section>
  );
}

export function NotificationWeeklyTrendPanel({
  items,
}: {
  items: AppNotification[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch81Tools;
  const summary = useMemo(() => summarizeNotificationWeeklyTrend({
    notifications: items ?? [],
  }), [items]);
  if (items === null || summary.quiet) return null;
  const kindLabel = (kind: NotificationWeeklyKind) =>
    kind === 'like' ? text.kindLike
      : kind === 'comment' ? text.kindComment
        : kind === 'follow' ? text.kindFollow
          : kind === 'meetup' ? text.kindMeetup
            : kind === 'challenge' ? text.kindChallenge
              : text.kindOther;
  const weekLabel = (weeksAgo: number) =>
    weeksAgo === 0 ? text.weekThis
      : text.weekAgo.replace('{count}', String(weeksAgo));
  return (
    <section className="batch81-panel"
      aria-label={text.notificationWeeklyTrendTitle}>
      <h4 className="batch81-title">
        {text.notificationWeeklyTrendTitle}
      </h4>
      <p className="batch81-note">
        {text.notificationWeeklyTrendSummary
          .replace('{recent}', String(summary.total28d))
          .replace('{prior}', String(summary.prior28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unread28d > 0 && (
          <> · {text.notificationWeeklyTrendUnread.replace(
            '{count}', String(summary.unread28d))}</>
        )}
        {summary.actors28d > 0 && (
          <> · {text.notificationWeeklyTrendActors.replace(
            '{count}', String(summary.actors28d))}</>
        )}
      </p>
      <ul className="batch81-lines">
        {summary.weeks.map((week) => (
          <li key={week.weeksAgo}>
            {text.notificationWeeklyTrendWeek
              .replace('{week}', weekLabel(week.weeksAgo))
              .replace('{count}', String(week.count))}
            {week.unread > 0 && (
              <> · {text.notificationWeeklyTrendUnread.replace(
                '{count}', String(week.unread))}</>
            )}
          </li>
        ))}
      </ul>
      <ul className="batch81-rows">
        {summary.rows.map((row) => (
          <li key={row.kind} className="batch81-row-card">
            <strong>
              {kindLabel(row.kind)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.notificationWeeklyTrendRow
                .replace('{recent}', String(row.count28d))
                .replace('{prior}', String(row.prior28d))}
              {row.unread28d > 0 && (
                <> · {text.notificationWeeklyTrendUnread.replace(
                  '{count}', String(row.unread28d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch81-note">{text.notificationWeeklyTrendNote}</p>
    </section>
  );
}
