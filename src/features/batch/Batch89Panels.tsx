import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, Meetup,
} from '../meetups/meetupsApi';
import type { ConversationSummary } from '../social/socialApi';
import {
  summarizeAifs, summarizeHcr, summarizeMifs, summarizeMtrt,
  summarizeMwt, summarizePrfs, type FollowLink,
  type RankMovement, type TrendDirection,
} from './batch89Tools';

/**
 * Batch unit 89 panels, no migration:
 * 1. Hashtag comment ranking under comment hashtags in
 *    the feed.
 * 2. Meetup topic x region rank trend under the group
 *    topic x region rank trend in Explore.
 * 3. Attendee interest follow summary under the attendee
 *    follow ranking in the meetup.
 * 4. Member interest follow summary under the member
 *    follow trend in the group.
 * 5. Participant region follow summary under the
 *    participant follow ranking in the challenge.
 * 6. My message weekly trend under the message month in
 *    messages.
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
      const unique = [...new Set(key ? key.split(',') : [])];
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

export function HcrPanel({
  posts, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch89Tools;
  const summary = useMemo(
    () => summarizeHcr({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch89-panel" aria-label={text.hcrT}>
      <h4 className="batch89-title">{text.hcrT}</h4>
      <p className="batch89-note">
        {text.hcrS
          .replace('{n}', String(summary.comments14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{k}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.untaggedPosts14d > 0 && (
          <> · {text.hcrU.replace(
            '{count}', String(summary.untaggedPosts14d))}</>
        )}
      </p>
      <ul className="batch89-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch89-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' #'}{row.tag}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.hcrR
                .replace('{n}', String(row.comments))
                .replace('{p}', String(row.priorScore))
                .replace('{posts}', String(row.posts))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch89-actions">
              {onPickHashtag && (
                <button type="button" className="batch89-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch89-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch89-note">{text.hcrN}</p>
    </section>
  );
}

export function MtrtPanel({
  meetups, topicLabel, onPickTopic, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch89Tools;
  const summary = useMemo(
    () => summarizeMtrt({ meetups: meetups ?? [] }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch89-panel" aria-label={text.mtrtT}>
      <h4 className="batch89-title">{text.mtrtT}</h4>
      <p className="batch89-note">
        {text.mtrtS
          .replace('{n}', String(summary.next28d))
          .replace('{p}', String(summary.following28d))
          .replace('{k}', String(summary.pairs))
          .replace('{d}', String(summary.demandNext28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unplaced > 0 && (
          <> · {text.mtrtU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch89-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}-${row.region}`}
            className="batch89-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.topic)} · {row.region}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.mtrtR
                .replace('{d}', String(row.demand))
                .replace('{p}', String(row.priorScore))
                .replace('{n}', String(row.meetups))
                .replace('{g}', String(row.groups))
                .replace('{going}', String(row.going))
                .replace('{w}', String(row.waitlisted))
                .replace('{s}', String(row.sharePercent))}
              {row.free > 0 && (
                <> · {text.mtrtFree.replace(
                  '{count}', String(row.free))}</>
              )}
            </span>
            <span className="batch89-actions">
              {onPickTopic && (
                <button type="button" className="batch89-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch89-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenMeetup && row.nextMeetupId && (
                <button type="button" className="batch89-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextTitle || text.openNextMeetup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch89-note">{text.mtrtN}</p>
    </section>
  );
}

export function AifsPanel({
  attendees, myUserId, myInterests, topicLabel,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch89Tools;
  const links = useMyLinks(
    (attendees ?? []).map((attendee) => attendee.userId), myUserId);
  const summary = useMemo(() => summarizeAifs({
    attendees: attendees ?? [],
    myUserId,
    myInterests,
    links,
  }), [attendees, myUserId, myInterests, links]);
  if (attendees === null || links === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch89-panel" aria-label={text.aifsT}>
      <h4 className="batch89-title">{text.aifsT}</h4>
      <p className="batch89-note">
        {text.aifsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.members))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.kinds))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownInterests.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch89-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch89-row-card">
            <strong>
              {topicLabel(row.interest)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.ifsR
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
      <p className="batch89-note">{text.aifsN}</p>
    </section>
  );
}

export function MifsPanel({
  members, topicLabel,
}: {
  members: CommunityMember[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch89Tools;
  const mine = (members ?? []).find((member) => member.mine);
  const myUserId = mine?.userId ?? null;
  const links = useMyLinks(
    (members ?? []).map((member) => member.userId), myUserId);
  const summary = useMemo(() => summarizeMifs({
    members: members ?? [],
    myUserId,
    myInterests: mine?.interests ?? [],
    links,
  }), [members, myUserId, mine, links]);
  if (members === null || links === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch89-panel" aria-label={text.mifsT}>
      <h4 className="batch89-title">{text.mifsT}</h4>
      <p className="batch89-note">
        {text.mifsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.members))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.kinds))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownInterests.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch89-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch89-row-card">
            <strong>
              {topicLabel(row.interest)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.ifsR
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
      <p className="batch89-note">{text.mifsN}</p>
    </section>
  );
}

export function PrfsPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch89Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId
    ?? null;
  const ids = (participants ?? []).map((p) => p.userId);
  const cities = useDeclaredCities(ids, myId);
  const links = useMyLinks(ids, myId);
  const summary = useMemo(() => summarizePrfs({
    participants: participants ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
    myCity: myId ? cities?.get(myId) ?? '' : '',
    myUserId: myId,
    links,
  }), [participants, cities, myId, links]);
  if (participants === null || cities === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch89-panel" aria-label={text.prfsT}>
      <h4 className="batch89-title">{text.prfsT}</h4>
      <p className="batch89-note">
        {text.prfsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.participants))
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
      <ul className="batch89-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch89-row-card">
            <strong>
              {row.city}
              {row.mine && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.prfsR
                .replace('{n}', String(row.participants))
                .replace('{c}', String(row.connected))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{checkins}', String(row.checkins))
                .replace('{s}', String(row.sharePercent))}
              {row.mutual > 0 && (
                <> · {text.mutualCount.replace(
                  '{count}', String(row.mutual))}</>
              )}
              {row.completed > 0 && (
                <> · {text.completedCount.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch89-note">{text.prfsN}</p>
    </section>
  );
}

export function MwtPanel({
  conversations, onOpenConversation,
}: {
  conversations: ConversationSummary[] | null;
  onOpenConversation?: (conversationId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch89Tools;
  const summary = useMemo(() => summarizeMwt({
    conversations: conversations ?? [],
  }), [conversations]);
  if (conversations === null || summary.quiet) return null;
  const weekLabel = (label: string) => label === 'w0'
    ? text.week0 : label === 'w1' ? text.week1
      : label === 'w2' ? text.week2 : text.week3;
  return (
    <section className="batch89-panel" aria-label={text.mwtT}>
      <h4 className="batch89-title">{text.mwtT}</h4>
      <p className="batch89-note">
        {text.mwtS
          .replace('{n}', String(summary.active28d))
          .replace('{p}', String(summary.prior28d))
          .replace('{d}', String(summary.direct28d))
          .replace('{g}', String(summary.group28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unread > 0 && (
          <> · {text.mwtUnread.replace(
            '{count}', String(summary.unread))}</>
        )}
        {summary.today > 0 && (
          <> · {text.mwtToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.busiest && (
          <> · {text.mwtBusiest.replace(
            '{week}', weekLabel(summary.busiest))}</>
        )}
      </p>
      <ul className="batch89-rows">
        {summary.weeks.map((week) => (
          <li key={week.label} className="batch89-row-card">
            <strong>{weekLabel(week.label)}</strong>
            <span>
              {text.mwtWeek
                .replace('{n}', String(week.conversations))
                .replace('{d}', String(week.direct))
                .replace('{g}', String(week.group))}
            </span>
          </li>
        ))}
      </ul>
      {summary.rows.length > 0 && (
        <ul className="batch89-rows">
          {summary.rows.map((row) => (
            <li key={row.conversationId}>
              <button type="button" className="batch89-row-button"
                onClick={() => onOpenConversation?.(
                  row.conversationId)}>
                <strong>{row.title}</strong>
                <span>
                  {row.kind === 'community'
                    ? text.groupChat : text.directChat}
                  {row.unreadCount > 0 && (
                    <> · {text.mwtUnread.replace(
                      '{count}', String(row.unreadCount))}</>
                  )}
                  {row.lastMessageMine && (
                    <> · {text.mineLast}</>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch89-note">{text.mwtN}</p>
    </section>
  );
}
