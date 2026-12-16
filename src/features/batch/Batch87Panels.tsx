import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, CommunityPost,
} from '../meetups/meetupsApi';
import {
  summarizeAfr, summarizeCh, summarizeCtr, summarizeMgw,
  summarizeMrr, type MgwWeekLabel, type RankMovement,
  type TrendDirection,
} from './batch87Tools';

/**
 * Batch unit 87 panels, no migration:
 * 2. Comment hashtags under photo hashtags in the feed.
 * 3. Challenge topic x region ranking under the meetup
 *    topic x region ranking in Explore.
 * 4. Attendee follow ranking under attendee follow trend.
 * 5. Member region rank trend under member interest
 *    rank trend in the group.
 * 6. My group weekly trend under my group month in MY.
 * (Unit 1, the i18n chunk split, has no panel.)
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

export function ChPanel({
  posts, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch87Tools;
  const summary = useMemo(
    () => summarizeCh({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch87-panel" aria-label={text.chT}>
      <h4 className="batch87-title">{text.chT}</h4>
      <p className="batch87-note">
        {text.chS
          .replace('{c}', String(summary.comments))
          .replace('{p}', String(summary.taggedPosts))
          .replace('{k}', String(summary.kinds))}
        {summary.untaggedPosts > 0 && (
          <> · {text.chU.replace(
            '{count}', String(summary.untaggedPosts))}</>
        )}
      </p>
      <ul className="batch87-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch87-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.chR
                .replace('{c}', String(row.comments))
                .replace('{p}', String(row.posts))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))
                .replace('{avg}', String(row.avgComments))}
              {row.recent7dComments > 0 && (
                <> · {text.chRecent.replace(
                  '{count}', String(row.recent7dComments))}</>
              )}
            </span>
            <span className="batch87-actions">
              {onPickHashtag && (
                <button type="button" className="batch87-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch87-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch87-note">{text.chN}</p>
    </section>
  );
}

export function CtrPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch87Tools;
  const [data, setData] = useState<{
    checkins: {
      challengeId: string; userId: string; createdAt: string;
      reviewStatus: string;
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
      try {
        const supabase = getSupabaseClient();
        const challengeIds = key ? key.split(',') : [];
        if (!supabase || challengeIds.length === 0) return;
        const since = new Date(
          Date.now() - 56 * 86_400_000).toISOString();
        let checkinRows = await supabase
          .from('challenge_checkins')
          .select('challenge_id,user_id,created_at,review_status')
          .in('challenge_id', challengeIds)
          .gte('created_at', since)
          .limit(10000);
        if (checkinRows.error) {
          checkinRows = await supabase
            .from('challenge_checkins')
            .select('challenge_id,user_id,created_at')
            .in('challenge_id', challengeIds)
            .gte('created_at', since)
            .limit(10000) as typeof checkinRows;
        }
        if (cancelled || checkinRows.error) return;
        const checkins = ((checkinRows.data ?? []) as any[])
          .map((row) => ({
            challengeId: row.challenge_id as string,
            userId: row.user_id as string,
            createdAt: (row.created_at as string | null) ?? '',
            reviewStatus: (row.review_status as string | null) ?? '',
          }));
        const userIds = [...new Set(
          checkins.map((checkin) => checkin.userId).filter(Boolean))];
        const session = await supabase.auth.getSession();
        const myId = session.data.session?.user.id ?? null;
        const cities: Record<string, string> = {};
        let myCity = '';
        if (userIds.length > 0) {
          let query = await supabase.from('profiles')
            .select('id,city,visibility')
            .in('id', userIds.slice(0, 1000)).limit(1000);
          if (query.error) {
            query = await supabase.from('profiles')
              .select('id,city')
              .in('id', userIds.slice(0, 1000))
              .limit(1000) as typeof query;
          }
          if (cancelled || query.error) return;
          for (const row of (query.data ?? []) as any[]) {
            if (row.id === myId) myCity = (row.city as string) ?? '';
            if (row.visibility === 'private' && row.id !== myId) {
              continue;
            }
            cities[row.id as string] =
              (row.city as string | null) ?? '';
          }
        }
        if (!cancelled) setData({ checkins, cities, myCity });
      } catch {
        // Check-in rows unreadable: show nothing rather than
        // a ranking built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(
    () => summarizeCtr({
      challenges: challenges ?? [],
      checkins: data?.checkins ?? [],
      cities: data?.cities ?? {},
      myCity: data?.myCity ?? '',
    }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch87-panel" aria-label={text.ctrT}>
      <h4 className="batch87-title">{text.ctrT}</h4>
      <p className="batch87-note">
        {text.ctrS
          .replace('{c}', String(summary.checkins))
          .replace('{pr2}', String(summary.priorCheckins))
          .replace('{p}', String(summary.pairs))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch87-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}-${row.region}`}
            className="batch87-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.topic)} · {row.region}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.ctrR
                .replace('{c}', String(row.checkins))
                .replace('{pr2}', String(row.priorScore))
                .replace('{m}', String(row.members))
                .replace('{g}', String(row.challenges))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch87-actions">
              {onPickTopic && (
                <button type="button" className="batch87-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenChallenge && row.representativeChallengeId && (
                <button type="button" className="batch87-action"
                  onClick={() => onOpenChallenge(
                    row.representativeChallengeId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch87-note">{text.ctrN}</p>
    </section>
  );
}

export function AfrPanel({
  attendees, myUserId, myInterests, topicLabel, onOpenMember,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch87Tools;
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
        // Follow links unreadable: show nothing rather than
        // a ranking built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [attendeeKey, myUserId]);
  const summary = useMemo(() => summarizeAfr({
    attendees: attendees ?? [],
    myUserId,
    myInterests,
    links,
  }), [attendees, myUserId, myInterests, links]);
  if (attendees === null || links === null || summary.quiet) {
    return null;
  }
  const tierLabel = (tier: string) => tier === 'mutual'
    ? text.mutual
    : tier === 'following' ? text.following : text.follower;
  return (
    <section className="batch87-panel" aria-label={text.afrT}>
      <h4 className="batch87-title">{text.afrT}</h4>
      <p className="batch87-note">
        {text.afrS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.attendees))
          .replace('{s}', String(summary.sharePercent))}
        {summary.mutual > 0 && (
          <> · {text.afrMu.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.followingOnly > 0 && (
          <> · {text.afrFo.replace(
            '{count}', String(summary.followingOnly))}</>
        )}
        {summary.followerOnly > 0 && (
          <> · {text.afrFl.replace(
            '{count}', String(summary.followerOnly))}</>
        )}
        {summary.newLinks28d > 0 && (
          <> · {text.afrRe.replace(
            '{count}', String(summary.newLinks28d))}</>
        )}
      </p>
      <ul className="batch87-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch87-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {text.rankLabel.replace('{rank}', String(row.rank))}
                {' '}{row.displayName || row.username || text.member}
                {row.username && row.displayName
                  && <> · @{row.username}</>}
                {' · '}{tierLabel(row.tier)}
                {row.recentLink && <> · {text.recentLink}</>}
              </strong>
              <span>
                {row.sharedInterests.length > 0
                  ? <>
                      {text.afrShared.replace(
                        '{count}',
                        String(row.sharedInterests.length))}
                      {' · '}
                      {row.sharedInterests
                        .map((interest) => topicLabel(interest))
                        .join(' · ')}
                    </>
                  : text.openProfile}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch87-note">{text.afrN}</p>
    </section>
  );
}

export function MrrPanel({
  members, posts,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch87Tools;
  const summary = useMemo(() => summarizeMrr({
    members: members ?? [],
    posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch87-panel" aria-label={text.mrrT}>
      <h4 className="batch87-title">{text.mrrT}</h4>
      <p className="batch87-note">
        {text.mrrS
          .replace('{r}', String(summary.recentMembers))
          .replace('{e}', String(summary.earlierMembers))
          .replace('{k}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownJoinDate > 0 && (
          <> · {text.unknownDatesCount.replace(
            '{count}', String(summary.unknownJoinDate))}</>
        )}
      </p>
      <ul className="batch87-rows">
        {summary.rows.map((row) => (
          <li key={row.region} className="batch87-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.region}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.mrrR
                .replace('{r}', String(row.recentMembers))
                .replace('{rs}', String(row.recentSharePercent))
                .replace('{e}', String(row.priorScore))
                .replace('{es}', String(row.earlierSharePercent))}
              {row.activeAuthors28d > 0 && (
                <> · {text.mrrActive.replace(
                  '{count}', String(row.activeAuthors28d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch87-note">{text.mrrN}</p>
    </section>
  );
}

export function MgwPanel({
  topicLabel,
}: {
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch87Tools;
  const [data, setData] = useState<{
    groups: {
      id: string; name: string; topic: string;
      status: string; seed: boolean;
    }[];
    meetups: {
      id: string; communityId: string; startsAt: string;
      myStatus: string; hosting: boolean; seed: boolean;
    }[];
    boardPosts: {
      id: string; communityId: string; createdAt: string;
      kind: string; mine: boolean;
    }[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const memberships = await supabase.from('community_members')
          .select('community_id,status')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .limit(10000);
        if (cancelled || memberships.error) return;
        const groupIds = [...new Set(
          ((memberships.data ?? []) as any[])
            .map((row) => row.community_id as string)
            .filter(Boolean))];
        if (groupIds.length === 0) {
          setData({ groups: [], meetups: [], boardPosts: [] });
          return;
        }
        let groupQuery = await supabase.from('communities')
          .select('id,name,topic,status,is_seed')
          .in('id', groupIds)
          .limit(10000);
        if (groupQuery.error) {
          groupQuery = await supabase.from('communities')
            .select('id,name,topic,status')
            .in('id', groupIds)
            .limit(10000) as typeof groupQuery;
        }
        if (cancelled || groupQuery.error) return;
        const now = Date.now();
        const since = new Date(now - 56 * 86_400_000).toISOString();
        const until = new Date(now + 7 * 86_400_000).toISOString();
        let eventQuery = await supabase.from('community_events')
          .select('id,community_id,starts_at,created_by,is_seed')
          .in('community_id', groupIds)
          .gte('starts_at', since)
          .lt('starts_at', until)
          .limit(10000);
        if (eventQuery.error) {
          eventQuery = await supabase.from('community_events')
            .select('id,community_id,starts_at,created_by')
            .in('community_id', groupIds)
            .gte('starts_at', since)
            .lt('starts_at', until)
            .limit(10000) as typeof eventQuery;
        }
        if (cancelled || eventQuery.error) return;
        const rsvps = await supabase.from('event_rsvps')
          .select('event_id,status')
          .eq('user_id', user.id)
          .limit(10000);
        if (cancelled || rsvps.error) return;
        const statusByEvent = new Map<string, string>();
        for (const row of (rsvps.data ?? []) as any[]) {
          statusByEvent.set(
            row.event_id as string, (row.status as string) ?? '');
        }
        let postQuery = await supabase.from('community_posts')
          .select('id,community_id,user_id,created_at,kind')
          .in('community_id', groupIds)
          .gte('created_at', since)
          .limit(10000);
        if (postQuery.error) {
          postQuery = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at')
            .in('community_id', groupIds)
            .gte('created_at', since)
            .limit(10000) as typeof postQuery;
        }
        if (cancelled || postQuery.error) return;
        setData({
          groups: ((groupQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            name: (row.name as string) ?? '',
            topic: (row.topic as string) ?? '',
            status: (row.status as string) ?? '',
            seed: row.is_seed === true
              || /^\[(Sample|샘플)\]/.test((row.name as string) ?? ''),
          })),
          meetups: ((eventQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            communityId: row.community_id as string,
            startsAt: (row.starts_at as string) ?? '',
            myStatus: statusByEvent.get(row.id as string) ?? '',
            hosting: row.created_by === user.id,
            seed: row.is_seed === true,
          })),
          boardPosts: ((postQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            communityId: row.community_id as string,
            createdAt: (row.created_at as string) ?? '',
            kind: (row.kind as string) ?? '',
            mine: row.user_id === user.id,
          })),
        });
      } catch {
        // My group rows unreadable: show nothing rather than a
        // weekly trend built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMgw({
    groups: data?.groups ?? [],
    meetups: data?.meetups ?? [],
    boardPosts: data?.boardPosts ?? [],
  }), [data]);
  if (data === null || summary.quiet) return null;
  const weekLabel = (label: MgwWeekLabel) => label === 'w3'
    ? text.weekW3
    : label === 'w2' ? text.weekW2
      : label === 'w1' ? text.weekW1 : text.weekW0;
  return (
    <section className="batch87-panel" aria-label={text.mgwT}>
      <h4 className="batch87-title">{text.mgwT}</h4>
      <p className="batch87-note">
        {text.mgwS
          .replace('{m}', String(summary.meetups28d))
          .replace('{p}', String(summary.boardPosts28d))
          .replace('{pm}', String(summary.priorMeetups28d))
          .replace('{pp}', String(summary.priorBoardPosts28d))
          .replace('{g}', String(summary.activeGroups28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.myGoing28d > 0 && (
          <> · {text.mgwGoing.replace(
            '{count}', String(summary.myGoing28d))}</>
        )}
        {summary.myHosting28d > 0 && (
          <> · {text.mgwHosting.replace(
            '{count}', String(summary.myHosting28d))}</>
        )}
        {summary.next7dMeetups > 0 && (
          <> · {text.mgwNext.replace(
            '{count}', String(summary.next7dMeetups))}</>
        )}
        {summary.bestWeek && (
          <> · {text.mgwBest.replace(
            '{w}', weekLabel(summary.bestWeek))}</>
        )}
      </p>
      <ul className="batch87-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {weekLabel(week.label)}
            {' · '}{text.mgwWeek
              .replace('{m}', String(week.meetups))
              .replace('{p}', String(week.boardPosts))
              .replace('{g}', String(week.activeGroups))}
          </li>
        ))}
        {summary.rows.map((row) => (
          <li key={row.id}>
            {row.name}
            {row.topic && <> · {topicLabel(row.topic)}</>}
            {' · '}{text.mgwRow
              .replace('{m}', String(row.meetups28d))
              .replace('{p}', String(row.boardPosts28d))}
          </li>
        ))}
      </ul>
      <p className="batch87-note">{text.mgwN}</p>
    </section>
  );
}
