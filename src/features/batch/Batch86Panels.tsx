import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type {
  CommunityPost, EventReview, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeBar, summarizeFw,
  summarizeMtr, summarizeMcw,
  summarizePfr, summarizeRrr,
  type MyChallengeWeekLabel, type RankMovement, type TrendDirection,
} from './batch86Tools';

/**
 * Batch unit 86 panels, six units, no migration:
 * 1. Home my followers this week under follower activity.
 * 2. Explore meetup topic x region ranking under the
 *    group topic x region trend.
 * 3. Review region rank trend under review interests.
 * 4. Board author rank trend under board author trend.
 * 5. Participant follow ranking under follow trend.
 * 6. My challenge weekly trend under challenge month.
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

/** Declared cities for the given members. A private profile's
 *  city stays unknown to others; my own row still counts. */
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

export function FwPanel({
  onOpenMember,
}: {
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = { ...copy.batch85Tools, ...copy.batch86Tools };
  const [state, setState] = useState<{
    followers: {
      followerId: string; displayName: string; username: string;
      status: string; createdAt: string;
    }[];
    followingIds: string[] | null;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: sessionData } = await supabase.auth.getSession();
        const myId = sessionData.session?.user.id ?? null;
        if (!myId) return;
        const [followerRows, followingRows] = await Promise.all([
          supabase.from('follows')
            .select('follower_id,status,created_at')
            .eq('followed_id', myId)
            .limit(10000),
          supabase.from('follows')
            .select('followed_id')
            .eq('follower_id', myId)
            .eq('status', 'active')
            .limit(10000),
        ]);
        if (cancelled || followerRows.error || !followerRows.data) return;
        const followers = (followerRows.data as any[]).map((row) => ({
          followerId: (row.follower_id as string) ?? '',
          displayName: '',
          username: '',
          status: (row.status as string) ?? '',
          createdAt: (row.created_at as string) ?? '',
        }));
        const recentIds = followers
          .filter((row) => row.status === 'active' && row.followerId)
          .map((row) => row.followerId);
        if (recentIds.length > 0) {
          const profiles = await supabase.from('profiles')
            .select('id,display_name,username')
            .in('id', [...new Set(recentIds)].slice(0, 1000))
            .limit(1000);
          if (!cancelled && !profiles.error && profiles.data) {
            const byId = new Map((profiles.data as any[])
              .map((row) => [row.id as string, row]));
            for (const follower of followers) {
              const profile = byId.get(follower.followerId);
              if (profile) {
                follower.displayName =
                  (profile.display_name as string) ?? '';
                follower.username = (profile.username as string) ?? '';
              }
            }
          }
        }
        if (cancelled) return;
        setState({
          followers,
          followingIds: followingRows.error || !followingRows.data
            ? null
            : (followingRows.data as any[]).map(
              (row) => (row.followed_id as string) ?? ''),
        });
      } catch {
        // Follower rows unreadable: show nothing rather than
        // a week summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeFw({
    followers: state?.followers ?? null,
    followingIds: state?.followingIds ?? null,
  }), [state]);
  if (state === null || summary.quiet) return null;
  return (
    <section className="batch86-panel"
      aria-label={text.fwT}>
      <h4 className="batch86-title">{text.fwT}</h4>
      <p className="batch86-note">
        {text.fwS
          .replace('{n}', String(summary.new7d))
          .replace('{pr2}', String(summary.prior7d))
          .replace('{t}', String(summary.total))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.today > 0 && (
          <> · {text.fwTd.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.mutualNew7d > 0 && (
          <> · {text.fwMu.replace(
            '{count}', String(summary.mutualNew7d))}</>
        )}
        {summary.pending > 0 && (
          <> · {text.fwPe.replace(
            '{count}', String(summary.pending))}</>
        )}
      </p>
      <ul className="batch86-rows">
        {summary.rows.map((row) => (
          <li key={row.followerId}>
            <button type="button" className="batch86-row-button"
              onClick={() => onOpenMember?.(row.followerId)}>
              <strong>
                {row.displayName || row.username || text.member}
                {row.username && row.displayName
                  && <> · @{row.username}</>}
                {row.today && <> · {text.today}</>}
                {row.mutual && <> · {text.mutual}</>}
              </strong>
              <span>{text.fwR}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch86-note">{text.fwN}</p>
    </section>
  );
}

export function MtrPanel({
  meetups, topicLabel, onPickTopic, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = { ...copy.batch85Tools, ...copy.batch86Tools };
  const summary = useMemo(() => summarizeMtr({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch86-panel"
      aria-label={text.mtrT}>
      <h4 className="batch86-title">
        {text.mtrT}
      </h4>
      <p className="batch86-note">
        {text.mtrS
          .replace('{m}', String(summary.meetups))
          .replace('{d}', String(summary.demand))
          .replace('{p}', String(summary.pairs))}
        {summary.unplaced > 0 && (
          <> · {text.unplacedCount.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch86-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}-${row.region}`}
            className="batch86-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.topic)} · {row.region}
            </strong>
            <span>
              {text.mtrR
                .replace('{d}', String(row.demand))
                .replace('{m}', String(row.meetups))
                .replace('{g}', String(row.groups))
                .replace('{s}', String(row.sharePercent))}
              {row.waitlisted > 0 && (
                <> · {text.wait.replace(
                  '{count}', String(row.waitlisted))}</>
              )}
              {row.free > 0 && (
                <> · {text.free.replace(
                  '{count}', String(row.free))}</>
              )}
              {row.soon7d > 0 && (
                <> · {text.soon.replace(
                  '{count}', String(row.soon7d))}</>
              )}
            </span>
            <span className="batch86-actions">
              {onPickTopic && (
                <button type="button" className="batch86-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch86-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenMeetup && row.nextMeetupId && (
                <button type="button" className="batch86-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextTitle || text.openM}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch86-note">{text.mtrN}</p>
    </section>
  );
}

export function RrrPanel({
  reviews,
}: {
  reviews: EventReview[] | null;
}) {
  const { copy } = useLocale();
  const text = { ...copy.batch85Tools, ...copy.batch86Tools };
  const myId = (reviews ?? []).find((review) => review.mine)?.userId
    ?? null;
  const cities = useDeclaredCities(
    (reviews ?? []).map((review) => review.userId), myId);
  const summary = useMemo(() => summarizeRrr({
    reviews: reviews ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
  }), [reviews, cities]);
  if (reviews === null || cities === null || summary.quiet) return null;
  return (
    <section className="batch86-panel"
      aria-label={text.rrrT}>
      <h4 className="batch86-title">
        {text.rrrT}
      </h4>
      <p className="batch86-note">
        {text.rrrS
          .replace('{r}', String(summary.knownRecent))
          .replace('{pr2}', String(summary.knownPrior))
          .replace('{kd}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch86-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch86-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.city}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.rrrR
                .replace('{r}', String(row.recent))
                .replace('{rs}', String(row.recentSharePercent))
                .replace('{pr2}', String(row.priorScore))
                .replace('{ps}', String(row.priorSharePercent))
                .replace('{a}', String(row.averageRating))}
              {row.positive > 0 && (
                <> · {text.pos.replace(
                  '{count}', String(row.positive))}</>
              )}
              {row.authors > 0 && (
                <> · {text.authors.replace(
                  '{count}', String(row.authors))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch86-note">{text.rrrN}</p>
    </section>
  );
}

export function BarPanel({
  posts, onOpenMember, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  onOpenMember?: (userId: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = { ...copy.batch85Tools, ...copy.batch86Tools };
  const summary = useMemo(() => summarizeBar({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch86-panel"
      aria-label={text.barT}>
      <h4 className="batch86-title">
        {text.barT}
      </h4>
      <p className="batch86-note">
        {text.barS
          .replace('{p}', String(summary.posts28d))
          .replace('{pr2}', String(summary.priorPosts28d))
          .replace('{au}', String(summary.authors28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.photoPosts28d > 0 && (
          <> · {text.photos.replace(
            '{count}', String(summary.photoPosts28d))}</>
        )}
      </p>
      <ul className="batch86-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch86-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.displayName || text.member}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.me}</>}
            </strong>
            <span>
              {text.barR
                .replace('{p}', String(row.posts))
                .replace('{pr2}', String(row.priorScore))
                .replace('{s}', String(row.sharePercent))}
              {row.photoPosts > 0 && (
                <> · {text.photos.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
              {row.categories > 0 && (
                <> · {text.cats.replace(
                  '{count}', String(row.categories))}</>
              )}
            </span>
            <span className="batch86-actions">
              {onOpenMember && (
                <button type="button" className="batch86-action"
                  onClick={() => onOpenMember(row.userId)}>
                  {text.openP}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch86-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch86-note">{text.barN}</p>
    </section>
  );
}

export function PfrPanel({
  participants, onOpenMember,
}: {
  participants: ParticipantProgress[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = { ...copy.batch85Tools, ...copy.batch86Tools };
  const [state, setState] = useState<{
    myUserId: string;
    links: {
      followerId: string; followedId: string;
      status: string; createdAt: string;
    }[];
  } | null>(null);
  const participantKey = (participants ?? [])
    .map((p) => p.userId).join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = participantKey ? participantKey.split(',') : [];
      if (ids.length === 0) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const [outgoing, incoming] = await Promise.all([
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('follower_id', user.id)
            .in('followed_id', ids)
            .limit(10000),
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('followed_id', user.id)
            .in('follower_id', ids)
            .limit(10000),
        ]);
        if (cancelled || outgoing.error || incoming.error) return;
        const links = [
          ...((outgoing.data ?? []) as any[]),
          ...((incoming.data ?? []) as any[]),
        ].map((row) => ({
          followerId: (row.follower_id as string) ?? '',
          followedId: (row.followed_id as string) ?? '',
          status: (row.status as string) ?? '',
          createdAt: (row.created_at as string) ?? '',
        }));
        setState({ myUserId: user.id, links });
      } catch {
        // Follow links unreadable: show nothing rather than
        // ranking participants on missing links.
      }
    })();
    return () => { cancelled = true; };
  }, [participantKey]);
  const summary = useMemo(() => summarizePfr({
    participants: participants ?? [],
    myUserId: state?.myUserId ?? null,
    links: state?.links ?? null,
  }), [participants, state]);
  if (participants === null || state === null || summary.quiet) {
    return null;
  }
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.mutual
      : relation === 'following' ? text.following
        : text.follower;
  return (
    <section className="batch86-panel"
      aria-label={text.pfrT}>
      <h4 className="batch86-title">
        {text.pfrT}
      </h4>
      <p className="batch86-note">
        {text.pfrS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.participants))
          .replace('{s}', String(summary.connectedSharePercent))}
        {summary.mutual > 0 && (
          <> · {text.pfrMu.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.followingOnly > 0 && (
          <> · {text.pfrFo.replace(
            '{count}', String(summary.followingOnly))}</>
        )}
        {summary.followerOnly > 0 && (
          <> · {text.pfrFl.replace(
            '{count}', String(summary.followerOnly))}</>
        )}
        {summary.recentLinks28d > 0 && (
          <> · {text.pfrRe.replace(
            '{count}', String(summary.recentLinks28d))}</>
        )}
      </p>
      <ul className="batch86-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch86-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {text.rankLabel.replace('{rank}', String(row.rank))}
                {' '}{row.displayName || text.member}
                {' · '}{relationLabel(row.relation)}
                {row.recentLink && <> · {text.recent}</>}
                {row.isCreator && <> · {text.creator}</>}
                {row.completed && <> · {text.done}</>}
              </strong>
              <span>
                {text.pfrR
                  .replace('{k}', String(row.checkinCount))
                  .replace('{pr}', String(row.progress))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch86-note">{text.pfrN}</p>
    </section>
  );
}

export function McwPanel({
  topicLabel,
}: {
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = { ...copy.batch85Tools, ...copy.batch86Tools };
  const [data, setData] = useState<{
    challenges: {
      id: string; title: string; topic: string;
      totalDays: number; seed: boolean;
    }[];
    checkins: {
      id: string; challengeId: string; createdAt: string;
      checkinDate: string; photoUrl: string | null;
      reviewStatus: string;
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
        const participants = await supabase
          .from('challenge_participants')
          .select('challenge_id')
          .eq('user_id', user.id)
          .limit(10000);
        if (cancelled || participants.error) return;
        const ids = [...new Set(
          ((participants.data ?? []) as any[])
            .map((row) => row.challenge_id as string)
            .filter(Boolean))];
        let checkinQuery = await supabase.from('challenge_checkins')
          .select(
            'id,challenge_id,checkin_date,photo_path,created_at,review_status')
          .eq('user_id', user.id)
          .limit(10000);
        if (checkinQuery.error) {
          checkinQuery = await supabase.from('challenge_checkins')
            .select('id,challenge_id,checkin_date,photo_path,created_at')
            .eq('user_id', user.id)
            .limit(10000) as typeof checkinQuery;
        }
        if (cancelled || checkinQuery.error) return;
        let challenges: {
          id: string; title: string; topic: string;
          totalDays: number; seed: boolean;
        }[] = [];
        if (ids.length > 0) {
          let query = await supabase.from('challenges')
            .select('id,title,topic,starts_on,ends_on,is_seed')
            .in('id', ids)
            .limit(10000);
          if (query.error) {
            query = await supabase.from('challenges')
              .select('id,title,topic,starts_on,ends_on')
              .in('id', ids)
              .limit(10000) as typeof query;
          }
          if (cancelled || query.error) return;
          challenges = ((query.data ?? []) as any[]).map((row) => {
            const starts = new Date(row.starts_on as string).getTime();
            const ends = new Date(row.ends_on as string).getTime();
            return {
              id: row.id as string,
              title: (row.title as string) ?? '',
              topic: (row.topic as string) ?? '',
              totalDays: Math.max(
                1, Math.round((ends - starts) / 86_400_000) + 1),
              seed: row.is_seed === true,
            };
          });
        }
        if (cancelled) return;
        setData({
          challenges,
          checkins: ((checkinQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            challengeId: row.challenge_id as string,
            createdAt: (row.created_at as string) ?? '',
            checkinDate: (row.checkin_date as string) ?? '',
            photoUrl: (row.photo_path as string) ?? null,
            reviewStatus: (row.review_status as string) ?? '',
          })),
        });
      } catch {
        // My challenge rows unreadable: show nothing rather than
        // a weekly trend built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMcw({
    challenges: data?.challenges ?? null,
    checkins: data?.checkins ?? null,
  }), [data]);
  if (data === null || summary.quiet) return null;
  const weekLabel = (label: MyChallengeWeekLabel) =>
    label === 'thisWeek' ? text.weekThis
      : label === 'weeksAgo1' ? text.weekAgo1
        : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
  return (
    <section className="batch86-panel"
      aria-label={text.mcwT}>
      <h4 className="batch86-title">{text.mcwT}</h4>
      <p className="batch86-note">
        {text.mcwS
          .replace('{k}', String(summary.checkins28d))
          .replace('{pr2}', String(summary.priorCheckins28d))
          .replace('{g}', String(summary.challenges28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.photoCheckins28d > 0 && (
          <> · {text.mcwPh.replace(
            '{count}', String(summary.photoCheckins28d))}</>
        )}
        {summary.activeDays28d > 0 && (
          <> · {text.mcwDy.replace(
            '{count}', String(summary.activeDays28d))}</>
        )}
        {summary.today > 0 && (
          <> · {text.mcwToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.bestWeek && (
          <> · {text.mcwBs.replace(
            '{w}', weekLabel(summary.bestWeek))}</>
        )}
      </p>
      <ul className="batch86-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {weekLabel(week.label)}
            {' · '}{text.mcwR
              .replace('{k}', String(week.checkins))
              .replace('{g}', String(week.challenges))}
            {week.photoCheckins > 0 && (
              <> · {text.mcwPh.replace(
                '{count}', String(week.photoCheckins))}</>
            )}
          </li>
        ))}
      </ul>
      {summary.rows.length > 0 && (
        <ul className="batch86-lines">
          {summary.rows.map((row) => (
            <li key={row.id}>
              {row.title}
              {row.topic && <> · {topicLabel(row.topic)}</>}
              {' · '}{text.mcwCR
                .replace('{k}', String(row.checkins28d))
                .replace('{pr}', String(row.progress))}
              {row.completed && <> · {text.done}</>}
            </li>
          ))}
        </ul>
      )}
      <p className="batch86-note">{text.mcwN}</p>
    </section>
  );
}
