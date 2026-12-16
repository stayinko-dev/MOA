import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, Group, Meetup,
} from '../meetups/meetupsApi';
import type { FollowLink } from './batch95Tools';
import {
  summarizeAirr, summarizeFhtr, summarizeGtrif,
  summarizeMirr, summarizeMmshs, summarizePirr,
  type Irr,
} from './batch97Tools';

/**
 * Batch unit 97 panels, no migration:
 * 1. Hashtag x topic ranking under comment topic x
 *    hashtag in the feed.
 * 2. Group topic-region-interest follow under challenge
 *    topic-region-interest in Explore.
 * 3. Attendee interest-region ranking under attendee
 *    interest-region follow tiers in the meetup.
 * 4. Member interest-region ranking under member
 *    interest-region follow tiers in the group.
 * 5. Participant interest-region ranking under participant
 *    interest-region follow tiers in the challenge.
 * 6. My message hashtags under my notification hashtags
 *    in MY.
 */

const DAY_MS = 86_400_000;

function movementLabel(
  text: { rankUp: string; rankDown: string; rankFlat: string;
    rankNew: string },
  movement: number | null,
): string {
  if (movement === null) return text.rankNew;
  if (movement > 0) {
    return text.rankUp.replace('{count}', String(movement));
  }
  if (movement < 0) {
    return text.rankDown.replace('{count}', String(-movement));
  }
  return text.rankFlat;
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

/** Declared city and interests of the given members. A
 *  private profile stays unknown to others; my own row
 *  still counts for me. */
function useDeclaredProfiles(ids: string[], myId: string | null) {
  const [profiles, setProfiles] = useState<
    Map<string, { city: string; interests: string[] }> | null
  >(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const unique = [...new Set(key ? key.split(',') : [])]
        .filter(Boolean);
      if (!supabase || unique.length === 0) return;
      let query = await supabase.from('profiles')
        .select('id,city,interests,visibility')
        .in('id', unique.slice(0, 1000)).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city,interests')
          .in('id', unique.slice(0, 1000))
          .limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map = new Map<string, { city: string;
        interests: string[] }>();
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== myId) continue;
        map.set(row.id as string, {
          city: (row.city as string | null) ?? '',
          interests: Array.isArray(row.interests)
            ? row.interests as string[] : [],
        });
      }
      setProfiles(map);
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return profiles;
}

export function FhtrPanel({
  posts, topicLabel, onPickTopic, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  const summary = useMemo(
    () => summarizeFhtr({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch97-panel" aria-label={text.fhtrT}>
      <h4 className="batch97-title">{text.fhtrT}</h4>
      <p className="batch97-note">
        {text.fhtrS
          .replace('{n}', String(summary.posts14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{k}', String(summary.pairs))}
        {summary.unplaced14d > 0 && (
          <> · {text.fhtrU.replace(
            '{count}', String(summary.unplaced14d))}</>
        )}
      </p>
      <ul className="batch97-rows">
        {summary.rows.map((row) => (
          <li key={`${row.tag}|${row.topic}`}
            className="batch97-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' · '}#{row.tag} · {topicLabel(row.topic)}
              {' · '}{movementLabel(text, row.movement)}
            </strong>
            <span>
              {text.fhtrR
                .replace('{n}', String(row.posts14d))
                .replace('{p}', String(row.prior14d))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
              {row.reactions > 0 && (
                <> · {text.reactionsCount.replace(
                  '{count}', String(row.reactions))}</>
              )}
            </span>
            <span className="batch97-actions">
              {onPickHashtag && (
                <button type="button" className="batch97-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onPickTopic && (
                <button type="button" className="batch97-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch97-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch97-note">{text.fhtrN}</p>
    </section>
  );
}

export function GtrifPanel({
  groups, meetups, topicLabel, onPickTopic, onPickRegion,
  onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  const [data, setData] = useState<{
    members: { communityId: string; userId: string;
      interests: string[] }[];
    myUserId: string | null;
    myInterests: string[];
  } | null>(null);
  const ids = useMemo(
    () => (groups ?? [])
      .filter((group) => !group.sample && !group.seed
        && group.status !== 'archived')
      .map((group) => group.id),
    [groups]);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        const groupIds = key ? key.split(',') : [];
        if (!supabase || groupIds.length === 0) return;
        const memberRows = await supabase
          .from('community_members')
          .select('community_id,user_id,status')
          .in('community_id', groupIds.slice(0, 1000))
          .limit(10000);
        if (cancelled || memberRows.error) return;
        const members = ((memberRows.data ?? []) as any[])
          .filter((row) => !row.status || row.status === 'active')
          .map((row) => ({
            communityId: row.community_id as string,
            userId: row.user_id as string,
          }));
        const session = await supabase.auth.getSession();
        const myId = session.data.session?.user.id ?? null;
        const userIds = [...new Set([
          ...members.map((member) => member.userId),
          ...(myId ? [myId] : []),
        ].filter(Boolean))];
        const interestsByUser = new Map<string, string[]>();
        let myInterests: string[] = [];
        if (userIds.length > 0) {
          let query = await supabase.from('profiles')
            .select('id,interests,visibility')
            .in('id', userIds.slice(0, 1000)).limit(1000);
          if (query.error) {
            query = await supabase.from('profiles')
              .select('id,interests')
              .in('id', userIds.slice(0, 1000))
              .limit(1000) as typeof query;
          }
          if (cancelled || query.error) return;
          for (const row of (query.data ?? []) as any[]) {
            const interests = Array.isArray(row.interests)
              ? row.interests as string[] : [];
            if (row.id === myId) myInterests = interests;
            if (row.visibility === 'private' && row.id !== myId) {
              continue;
            }
            interestsByUser.set(row.id as string, interests);
          }
        }
        if (!cancelled) {
          setData({
            members: members.map((member) => ({
              ...member,
              interests: interestsByUser.get(member.userId) ?? [],
            })),
            myUserId: myId,
            myInterests,
          });
        }
      } catch {
        // Member rows unreadable: show nothing rather than a
        // summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const links = useMyLinks(
    (data?.members ?? []).map((member) => member.userId),
    data?.myUserId ?? null);
  const summary = useMemo(() => summarizeGtrif({
    groups: groups ?? [],
    meetups: meetups ?? [],
    members: data ? data.members : null,
    myUserId: data?.myUserId ?? null,
    myInterests: data?.myInterests ?? [],
    links,
  }), [groups, meetups, data, links]);
  if (groups === null || meetups === null || data === null
    || links === null || summary.quiet) return null;
  return (
    <section className="batch97-panel" aria-label={text.gtrifT}>
      <h4 className="batch97-title">{text.gtrifT}</h4>
      <p className="batch97-note">
        {text.gtrifS
          .replace('{m}', String(summary.members))
          .replace('{c}', String(summary.connected))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.triples))}
        {summary.unplaced > 0 && (
          <> · {text.gtrifU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownInterests.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch97-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}|${row.interest}`}
            className="batch97-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {' · '}{topicLabel(row.interest)}
              {row.myInterest && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.gtrifR
                .replace('{m}', String(row.members))
                .replace('{g}', String(row.groups))
                .replace('{n}', String(row.meetups))
                .replace('{c}', String(row.connectedSharePercent))}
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
              {row.none > 0 && (
                <> · {text.noneCount.replace(
                  '{count}', String(row.none))}</>
              )}
              {row.myGroups > 0 && (
                <> · {text.myGroupsCount.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span className="batch97-actions">
              {onPickTopic && (
                <button type="button" className="batch97-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch97-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch97-action"
                  onClick={() => onOpenGroup(
                    row.representativeGroupId)}>
                  {row.representativeName || text.openGroup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch97-note">{text.gtrifN}</p>
    </section>
  );
}

function IrrRows({ summary, topicLabel, showActivity = false }: {
  summary: Irr;
  topicLabel: (topic: string) => string;
  showActivity?: boolean;
}) {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  return (
    <>
      <p className="batch97-note">
        {text.irrS
          .replace('{m}', String(summary.members))
          .replace('{p}', String(summary.priorMembers))
          .replace('{k}', String(summary.pairs))}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch97-rows">
        {summary.rows.map((row) => (
          <li key={`${row.interest}|${row.city}`}
            className="batch97-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' · '}{topicLabel(row.interest)} · {row.city}
              {' · '}{movementLabel(text, row.movement)}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.irrR
                .replace('{m}', String(row.members))
                .replace('{p}', String(row.priorMembers))
                .replace('{s}', String(row.sharePercent))}
              {showActivity && row.activity > 0 && (
                <> · {text.activityCount.replace(
                  '{count}', String(row.activity))}</>
              )}
              {showActivity && row.completed > 0 && (
                <> · {text.completedCount.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function AirrPanel({
  eventId, attendees, myUserId, myInterests, topicLabel,
}: {
  eventId: string;
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  const [rsvpAt, setRsvpAt] = useState<Map<string, string> | null>(
    null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase || !eventId) return;
        const rows = await supabase.from('event_rsvps')
          .select('user_id,created_at')
          .eq('event_id', eventId)
          .eq('status', 'going')
          .limit(10000);
        if (cancelled || rows.error) return;
        setRsvpAt(new Map(((rows.data ?? []) as any[])
          .map((row) => [
            row.user_id as string,
            (row.created_at as string | null) ?? '',
          ])));
      } catch {
        // RSVP dates unreadable: show nothing rather than a
        // ranking built on missing dates.
      }
    })();
    return () => { cancelled = true; };
  }, [eventId]);
  const ids = [...(attendees ?? []).map((a) => a.userId),
    ...(myUserId ? [myUserId] : [])];
  const profiles = useDeclaredProfiles(ids, myUserId);
  const summary = useMemo(() => {
    const cutoff = Date.now() - 14 * DAY_MS;
    return summarizeAirr({
      attendees: (attendees ?? []).map((attendee) => {
        const at = new Date(
          rsvpAt?.get(attendee.userId) ?? '').getTime();
        const dated = Number.isFinite(at) && at <= Date.now();
        return {
          userId: attendee.userId,
          interests: attendee.interests,
          city: profiles?.get(attendee.userId)?.city ?? '',
          current: dated && at >= cutoff,
          prior: dated && at < cutoff,
        };
      }),
      myUserId,
      myInterests,
      myCity: myUserId ? profiles?.get(myUserId)?.city ?? '' : '',
    });
  }, [attendees, profiles, rsvpAt, myUserId, myInterests]);
  if (attendees === null || profiles === null || rsvpAt === null
    || summary.quiet) return null;
  return (
    <section className="batch97-panel" aria-label={text.airrT}>
      <h4 className="batch97-title">{text.airrT}</h4>
      <IrrRows summary={summary} topicLabel={topicLabel} />
      <p className="batch97-note">{text.airrN}</p>
    </section>
  );
}

export function MirrPanel({
  members, topicLabel,
}: {
  members: CommunityMember[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  const mine = (members ?? []).find((member) => member.mine);
  const summary = useMemo(() => {
    const cutoff = Date.now() - 28 * DAY_MS;
    return summarizeMirr({
      members: (members ?? [])
        .filter((member) => member.status === 'active')
        .map((member) => {
          const at = new Date(member.joinedAt ?? '').getTime();
          const dated = Number.isFinite(at) && at <= Date.now();
          return {
            userId: member.userId,
            interests: member.visibility === 'private' && !member.mine
              ? [] : member.interests ?? [],
            city: member.visibility === 'private' && !member.mine
              ? '' : member.city ?? '',
            current: dated && at >= cutoff,
            prior: dated && at < cutoff,
          };
        }),
      myUserId: mine?.userId ?? null,
      myInterests: mine?.interests ?? [],
      myCity: mine?.city ?? '',
    });
  }, [members, mine]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch97-panel" aria-label={text.mirrT}>
      <h4 className="batch97-title">{text.mirrT}</h4>
      <IrrRows summary={summary} topicLabel={topicLabel} />
      <p className="batch97-note">{text.mirrN}</p>
    </section>
  );
}

export function PirrPanel({
  participants, checkins, topicLabel,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId
    ?? null;
  const ids = (participants ?? []).map((p) => p.userId);
  const profiles = useDeclaredProfiles(ids, myId);
  const summary = useMemo(() => {
    const now = Date.now();
    const activity = new Map<string, {
      current: boolean; prior: boolean; count: number;
    }>();
    for (const checkin of checkins ?? []) {
      if (checkin.reviewStatus === 'rejected') continue;
      const at = new Date(checkin.createdAt).getTime();
      if (!Number.isFinite(at) || at > now
        || at < now - 28 * DAY_MS) continue;
      const entry = activity.get(checkin.userId) ?? {
        current: false, prior: false, count: 0,
      };
      if (at >= now - 14 * DAY_MS) {
        entry.current = true;
        entry.count += 1;
      } else {
        entry.prior = true;
      }
      activity.set(checkin.userId, entry);
    }
    return summarizePirr({
      participants: (participants ?? []).map((participant) => ({
        userId: participant.userId,
        interests: profiles?.get(participant.userId)?.interests ?? [],
        city: profiles?.get(participant.userId)?.city ?? '',
        current: activity.get(participant.userId)?.current ?? false,
        prior: activity.get(participant.userId)?.prior ?? false,
        activity: activity.get(participant.userId)?.count ?? 0,
        completed: participant.completed,
      })),
      myUserId: myId,
      myInterests: myId ? profiles?.get(myId)?.interests ?? [] : [],
      myCity: myId ? profiles?.get(myId)?.city ?? '' : '',
    });
  }, [participants, checkins, profiles, myId]);
  if (participants === null || checkins === null
    || profiles === null || summary.quiet) return null;
  return (
    <section className="batch97-panel" aria-label={text.pirrT}>
      <h4 className="batch97-title">{text.pirrT}</h4>
      <IrrRows summary={summary} topicLabel={topicLabel} showActivity />
      <p className="batch97-note">{text.pirrN}</p>
    </section>
  );
}

export function MmshsPanel() {
  const { copy } = useLocale();
  const text = copy.batch97Tools;
  const [messages, setMessages] = useState<{
    id: string; conversationId: string; body: string;
    createdAt: string;
  }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const since = new Date(
          Date.now() - 90 * DAY_MS).toISOString();
        const rows = await supabase.from('messages')
          .select('id,conversation_id,body,created_at')
          .eq('sender_id', user.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1000);
        if (cancelled || rows.error) return;
        setMessages(((rows.data ?? []) as any[]).map((row) => ({
          id: row.id as string,
          conversationId: row.conversation_id as string,
          body: (row.body as string | null) ?? '',
          createdAt: (row.created_at as string | null) ?? '',
        })));
      } catch {
        // My messages unreadable: show nothing rather than a
        // summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMmshs({ messages: messages ?? [] }), [messages]);
  if (messages === null || summary.quiet) return null;
  return (
    <section className="batch97-panel" aria-label={text.mmshsT}>
      <h4 className="batch97-title">{text.mmshsT}</h4>
      <p className="batch97-note">
        {text.mmshsS
          .replace('{n}', String(summary.tagged90d))
          .replace('{t}', String(summary.messages90d))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged90d > 0 && (
          <> · {text.mmshsU.replace(
            '{count}', String(summary.untagged90d))}</>
        )}
      </p>
      <ul className="batch97-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch97-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mmshsR
                .replace('{n}', String(row.messages))
                .replace('{c}', String(row.conversations))
                .replace('{s}', String(row.sharePercent))}
              {row.recent30d > 0 && (
                <> · {text.recent30Count.replace(
                  '{count}', String(row.recent30d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch97-note">{text.mmshsN}</p>
    </section>
  );
}
