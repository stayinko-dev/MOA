import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, Group, Meetup,
} from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  summarizeArfs, summarizeCprt, summarizeGtrfs, summarizeMphs,
  summarizeMrfs, summarizeThs,
  type FollowLink, type RankMovement, type TrendDirection,
} from './batch91Tools';

/**
 * Batch unit 91 panels, no migration:
 * 1. Topic x hashtag summary under the hashtag comment
 *    ranking in the feed.
 * 2. Group topic x region follow summary under the
 *    challenge topic-region rank trend in Explore.
 * 3. Attendee region follow summary under the attendee
 *    interest follow summary in the meetup.
 * 4. Member region follow summary under the member
 *    interest follow summary in the group.
 * 5. Check-in photo rank trend under the photo ranking
 *    in the challenge.
 * 6. My post hashtag summary under my post topics in MY.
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

export function ThsPanel({
  posts, topicLabel, onPickTopic, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch91Tools;
  const summary = useMemo(
    () => summarizeThs({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch91-panel" aria-label={text.thsT}>
      <h4 className="batch91-title">{text.thsT}</h4>
      <p className="batch91-note">
        {text.thsS
          .replace('{n}', String(summary.taggedPosts30d))
          .replace('{k}', String(summary.pairs))
          .replace('{t}', String(summary.topics))
          .replace('{g}', String(summary.tags))}
        {summary.untagged30d > 0 && (
          <> · {text.thsU.replace(
            '{count}', String(summary.untagged30d))}</>
        )}
      </p>
      <ul className="batch91-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.tag}`}
            className="batch91-row-card">
            <strong>{topicLabel(row.topic)} · #{row.tag}</strong>
            <span>
              {text.thsR
                .replace('{n}', String(row.posts))
                .replace('{a}', String(row.authors))
                .replace('{r}', String(row.reactions))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch91-actions">
              {onPickTopic && (
                <button type="button" className="batch91-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickHashtag && (
                <button type="button" className="batch91-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch91-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch91-note">{text.thsN}</p>
    </section>
  );
}

export function GtrfsPanel({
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
  const text = copy.batch91Tools;
  const summary = useMemo(() => summarizeGtrfs({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch91-panel" aria-label={text.gtrfsT}>
      <h4 className="batch91-title">{text.gtrfsT}</h4>
      <p className="batch91-note">
        {text.gtrfsS
          .replace('{g}', String(summary.groups))
          .replace('{m}', String(summary.myGroups))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.pairs))
          .replace('{n}', String(summary.meetups28d))}
        {summary.unplaced > 0 && (
          <> · {text.gtrfsU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch91-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}`}
            className="batch91-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {row.myGroups > 0 && <> · {text.myGroup}</>}
            </strong>
            <span>
              {text.gtrfsR
                .replace('{g}', String(row.groups))
                .replace('{n}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{m}', String(row.myGroups))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{s}', String(row.sharePercent))}
              {row.openJoin > 0 && (
                <> · {text.openJoinCount.replace(
                  '{count}', String(row.openJoin))}</>
              )}
            </span>
            <span className="batch91-actions">
              {onPickTopic && (
                <button type="button" className="batch91-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch91-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch91-action"
                  onClick={() => onOpenGroup(row.representativeGroupId)}>
                  {row.representativeName || text.openGroup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch91-note">{text.gtrfsN}</p>
    </section>
  );
}

function RfsRows({
  summary, text,
}: {
  summary: ReturnType<typeof summarizeArfs>;
  text: Record<string, string>;
}) {
  return (
    <ul className="batch91-rows">
      {summary.rows.map((row) => (
        <li key={row.city} className="batch91-row-card">
          <strong>
            {row.city}
            {row.mine && <> · {text.myCity}</>}
          </strong>
          <span>
            {text.rfsR
              .replace('{n}', String(row.members))
              .replace('{c}', String(row.connected))
              .replace('{cs}', String(row.connectedSharePercent))
              .replace('{s}', String(row.sharePercent))}
            {row.mutual > 0 && (
              <> · {text.mutualCount.replace(
                '{count}', String(row.mutual))}</>
            )}
            {row.following > 0 && (
              <> · {text.followingCount.replace(
                '{count}', String(row.following))}</>
            )}
            {row.follower > 0 && (
              <> · {text.followerCount.replace(
                '{count}', String(row.follower))}</>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ArfsPanel({
  attendees, myUserId,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch91Tools;
  const ids = [...(attendees ?? []).map((a) => a.userId),
    ...(myUserId ? [myUserId] : [])];
  const cities = useDeclaredCities(ids, myUserId);
  const links = useMyLinks(ids, myUserId);
  const summary = useMemo(() => summarizeArfs({
    attendees: attendees ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
    myUserId,
    myCity: myUserId ? cities?.get(myUserId) ?? '' : '',
    links,
  }), [attendees, cities, myUserId, links]);
  if (attendees === null || cities === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch91-panel" aria-label={text.arfsT}>
      <h4 className="batch91-title">{text.arfsT}</h4>
      <p className="batch91-note">
        {text.arfsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.members))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.kinds))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownCities.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <RfsRows summary={summary} text={text} />
      <p className="batch91-note">{text.arfsN}</p>
    </section>
  );
}

export function MrfsPanel({
  members,
}: {
  members: CommunityMember[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch91Tools;
  const mine = (members ?? []).find((member) => member.mine);
  const myUserId = mine?.userId ?? null;
  const links = useMyLinks(
    (members ?? []).map((member) => member.userId), myUserId);
  const summary = useMemo(() => summarizeMrfs({
    members: members ?? [],
    myUserId,
    myCity: mine?.city ?? '',
    links,
  }), [members, myUserId, mine, links]);
  if (members === null || links === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch91-panel" aria-label={text.mrfsT}>
      <h4 className="batch91-title">{text.mrfsT}</h4>
      <p className="batch91-note">
        {text.mrfsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.members))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.kinds))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownCities.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <RfsRows summary={summary} text={text} />
      <p className="batch91-note">{text.mrfsN}</p>
    </section>
  );
}

export function CprtPanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch91Tools;
  const summary = useMemo(
    () => summarizeCprt({ checkins: checkins ?? [] }), [checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch91-panel" aria-label={text.cprtT}>
      <h4 className="batch91-title">{text.cprtT}</h4>
      <p className="batch91-note">
        {text.cprtS
          .replace('{n}', String(summary.photo14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{a}', String(summary.authors))
          .replace('{c}', String(summary.checkins14d))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch91-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch91-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.displayName || text.member}
              {row.mine && <> · {text.me}</>}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.cprtR
                .replace('{n}', String(row.photoCheckins))
                .replace('{p}', String(row.priorScore))
                .replace('{c}', String(row.checkins))
                .replace('{s}', String(row.photoSharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch91-note">{text.cprtN}</p>
    </section>
  );
}

export function MphsPanel({
  posts,
}: {
  posts: MyPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch91Tools;
  const summary = useMemo(
    () => summarizeMphs({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch91-panel" aria-label={text.mphsT}>
      <h4 className="batch91-title">{text.mphsT}</h4>
      <p className="batch91-note">
        {text.mphsS
          .replace('{n}', String(summary.taggedPosts90d))
          .replace('{t}', String(summary.posts90d))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged90d > 0 && (
          <> · {text.mphsU.replace(
            '{count}', String(summary.untagged90d))}</>
        )}
      </p>
      <ul className="batch91-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch91-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mphsR
                .replace('{n}', String(row.posts))
                .replace('{r}', String(row.reactions))
                .replace('{s}', String(row.sharePercent))}
              {row.photoPosts > 0 && (
                <> · {text.photoPostsCount.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
              {row.recent30d > 0 && (
                <> · {text.recent30dCount.replace(
                  '{count}', String(row.recent30d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch91-note">{text.mphsN}</p>
    </section>
  );
}
