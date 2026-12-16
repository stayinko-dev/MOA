import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityPost, EventReview, Meetup,
} from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  summarizeBhrt, summarizeHpw, summarizeMchs, summarizeMtrfs,
  summarizePrrf, summarizeRrfs,
  type FollowLink, type RankMovement, type TrendDirection,
} from './batch92Tools';

/**
 * Batch unit 92 panels, no migration:
 * 1. My posts this week under my messages this week on
 *    the home dashboard.
 * 2. Meetup topic x region follow summary under the
 *    group topic-region follow summary in Explore.
 * 3. Review region follow summary under the review
 *    interest rank trend in the meetup.
 * 4. Board hashtag rank trend under the board hashtag
 *    trend in the group.
 * 5. Participant region rank follow under the participant
 *    interest follow summary in the challenge.
 * 6. My comment hashtag summary under my comment weekly
 *    trend in MY.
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

/** My follow links to the given members only. Other
 *  members' follow graphs are never read. Null until the
 *  rows load, so panels hide instead of guessing. */
function useMyLinks(ids: string[], myId: string | null) {
  const [links, setLinks] = useState<FollowLink[] | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const unique = [...new Set(key ? key.split(',') : [])]
        .filter((id) => id && id !== myId);
      if (unique.length === 0 || !myId) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const [outgoing, incoming] = await Promise.all([
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('follower_id', myId)
            .in('followed_id', unique)
            .limit(10000),
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('followed_id', myId)
            .in('follower_id', unique)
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
        // a summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return links;
}

/** Declared cities of the given members. A private
 *  profile's city stays unknown to others; my own row
 *  still counts for me. */
function useDeclaredCities(ids: string[], myId: string | null) {
  const [cities, setCities] = useState<Map<string, string> | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const unique = [...new Set(key ? key.split(',') : [])]
        .filter(Boolean);
      if (!supabase || unique.length === 0) return;
      let query = await supabase.from('profiles')
        .select('id,city,visibility').in('id', unique).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', unique)
          .limit(1000) as typeof query;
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

export function HpwPanel({
  posts, topicLabel, onPickTopic, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch92Tools;
  const summary = useMemo(
    () => summarizeHpw({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch92-panel" aria-label={text.hpwT}>
      <h4 className="batch92-title">{text.hpwT}</h4>
      <p className="batch92-note">
        {text.hpwS
          .replace('{n}', String(summary.posts7d))
          .replace('{p}', String(summary.prior7d))
          .replace('{r}', String(summary.reactions7d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.photoPosts7d > 0 && (
          <> · {text.photoPostsCount.replace(
            '{count}', String(summary.photoPosts7d))}</>
        )}
        {summary.today > 0 && (
          <> · {text.todayCount.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.activeDays7d > 0 && (
          <> · {text.activeDaysCount.replace(
            '{count}', String(summary.activeDays7d))}</>
        )}
      </p>
      <ul className="batch92-rows">
        {summary.rows.map((row) => (
          <li key={row.topic} className="batch92-row-card">
            <strong>{topicLabel(row.topic)}</strong>
            <span>
              {text.hpwR
                .replace('{n}', String(row.posts))
                .replace('{r}', String(row.reactions))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch92-actions">
              {onPickTopic && (
                <button type="button" className="batch92-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch92-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch92-note">{text.hpwN}</p>
    </section>
  );
}

export function MtrfsPanel({
  meetups, topicLabel, onPickTopic, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch92Tools;
  const summary = useMemo(
    () => summarizeMtrfs({ meetups: meetups ?? [] }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch92-panel" aria-label={text.mtrfsT}>
      <h4 className="batch92-title">{text.mtrfsT}</h4>
      <p className="batch92-note">
        {text.mtrfsS
          .replace('{n}', String(summary.meetups28d))
          .replace('{m}', String(summary.myMeetups))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.pairs))
          .replace('{going}', String(summary.going28d))}
        {summary.unplaced > 0 && (
          <> · {text.mtrfsU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch92-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}`}
            className="batch92-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {row.myMeetups > 0 && <> · {text.myMeetup}</>}
            </strong>
            <span>
              {text.mtrfsR
                .replace('{n}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{m}', String(row.myMeetups))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{s}', String(row.sharePercent))}
              {row.free > 0 && (
                <> · {text.freeCount.replace(
                  '{count}', String(row.free))}</>
              )}
            </span>
            <span className="batch92-actions">
              {onPickTopic && (
                <button type="button" className="batch92-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch92-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenMeetup && row.representativeMeetupId && (
                <button type="button" className="batch92-action"
                  onClick={() => onOpenMeetup(row.representativeMeetupId)}>
                  {row.representativeTitle || text.openMeetup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch92-note">{text.mtrfsN}</p>
    </section>
  );
}

export function RrfsPanel({
  reviews, myUserId,
}: {
  reviews: EventReview[] | null;
  myUserId: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch92Tools;
  const ids = [...(reviews ?? []).map((r) => r.userId),
    ...(myUserId ? [myUserId] : [])];
  const cities = useDeclaredCities(ids, myUserId);
  const links = useMyLinks(ids, myUserId);
  const summary = useMemo(() => summarizeRrfs({
    reviews: reviews ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
    myUserId,
    myCity: myUserId ? cities?.get(myUserId) ?? '' : '',
    links,
  }), [reviews, cities, myUserId, links]);
  if (reviews === null || cities === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch92-panel" aria-label={text.rrfsT}>
      <h4 className="batch92-title">{text.rrfsT}</h4>
      <p className="batch92-note">
        {text.rrfsS
          .replace('{c}', String(summary.connected))
          .replace('{a}', String(summary.authors))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.kinds))
          .replace('{n}', String(summary.reviews))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownCities.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch92-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch92-row-card">
            <strong>
              {row.city}
              {row.mine && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.rrfsR
                .replace('{n}', String(row.reviews))
                .replace('{a}', String(row.authors))
                .replace('{c}', String(row.connected))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{avg}', String(row.averageRating))
                .replace('{s}', String(row.sharePercent))}
              {row.mutual > 0 && (
                <> · {text.mutualCount.replace(
                  '{count}', String(row.mutual))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch92-note">{text.rrfsN}</p>
    </section>
  );
}

export function BhrtPanel({
  posts, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch92Tools;
  const summary = useMemo(
    () => summarizeBhrt({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch92-panel" aria-label={text.bhrtT}>
      <h4 className="batch92-title">{text.bhrtT}</h4>
      <p className="batch92-note">
        {text.bhrtS
          .replace('{n}', String(summary.tagged14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{k}', String(summary.tags))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch92-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch92-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}#{row.tag}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.bhrtR
                .replace('{n}', String(row.posts))
                .replace('{p}', String(row.priorScore))
                .replace('{a}', String(row.authors))}
              {row.photoPosts > 0 && (
                <> · {text.photoPostsCount.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
            </span>
            {onOpenPost && row.latestPostId && (
              <span className="batch92-actions">
                <button type="button" className="batch92-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch92-note">{text.bhrtN}</p>
    </section>
  );
}

export function PrrfPanel({
  participants, checkins,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch92Tools;
  const mine = (participants ?? []).find((p) => p.mine);
  const myUserId = mine?.userId ?? null;
  const ids = [...(participants ?? []).map((p) => p.userId),
    ...(checkins ?? []).map((c) => c.userId)];
  const cities = useDeclaredCities(ids, myUserId);
  const links = useMyLinks(ids, myUserId);
  const summary = useMemo(() => summarizePrrf({
    participants: participants ?? [],
    checkins: checkins ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
    myUserId,
    myCity: myUserId ? cities?.get(myUserId) ?? '' : '',
    links,
  }), [participants, checkins, cities, myUserId, links]);
  if (participants === null || checkins === null
    || cities === null || links === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch92-panel" aria-label={text.prrfT}>
      <h4 className="batch92-title">{text.prrfT}</h4>
      <p className="batch92-note">
        {text.prrfS
          .replace('{n}', String(summary.checkins14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{c}', String(summary.connected))
          .replace('{a}', String(summary.participants))
          .replace('{k}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCities.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch92-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch92-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.city}
              {row.mine && <> · {text.myCity}</>}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.prrfR
                .replace('{n}', String(row.checkins))
                .replace('{p}', String(row.priorScore))
                .replace('{a}', String(row.participants))
                .replace('{c}', String(row.connected))
                .replace('{cs}', String(row.connectedSharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch92-note">{text.prrfN}</p>
    </section>
  );
}

export function MchsPanel() {
  const { copy } = useLocale();
  const text = copy.batch92Tools;
  const [comments, setComments] = useState<MyCommentRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then((rows) => { if (!cancelled) setComments(rows); })
      .catch(() => {
        // My comments unreadable: show nothing rather than a
        // summary built on missing rows.
      });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMchs({ comments: comments ?? [] }), [comments]);
  if (comments === null || summary.quiet) return null;
  return (
    <section className="batch92-panel" aria-label={text.mchsT}>
      <h4 className="batch92-title">{text.mchsT}</h4>
      <p className="batch92-note">
        {text.mchsS
          .replace('{n}', String(summary.tagged90d))
          .replace('{t}', String(summary.comments90d))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged90d > 0 && (
          <> · {text.mchsU.replace(
            '{count}', String(summary.untagged90d))}</>
        )}
      </p>
      <ul className="batch92-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch92-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mchsR
                .replace('{n}', String(row.comments))
                .replace('{p}', String(row.posts))
                .replace('{s}', String(row.sharePercent))}
              {row.replies > 0 && (
                <> · {text.repliesCount.replace(
                  '{count}', String(row.replies))}</>
              )}
              {row.recent30d > 0 && (
                <> · {text.recent30dCount.replace(
                  '{count}', String(row.recent30d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch92-note">{text.mchsN}</p>
    </section>
  );
}
