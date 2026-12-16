import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAirfs, summarizeCths, summarizeMghs,
  summarizeMirfs, summarizeMtri, summarizePirfs,
  type FollowLink, type Irfs,
} from './batch95Tools';

/**
 * Batch unit 95 panels, no migration:
 * 1. Comment topic x hashtag under photo topic x hashtag
 *    in the feed.
 * 2. Meetup topic-region-interest under group
 *    topic-region-interest in Explore.
 * 3. Attendee interest-region follow tiers under
 *    attendee interest-region in the meetup.
 * 4. Member interest-region follow tiers under member
 *    interest-region in the group.
 * 5. Participant interest-region follow tiers under
 *    participant interest-region in the challenge.
 * 6. My group hashtags under my challenge hashtags in MY.
 */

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
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city')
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

export function CthsPanel({
  posts, topicLabel, onPickTopic, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  const summary = useMemo(
    () => summarizeCths({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch95-panel" aria-label={text.cthsT}>
      <h4 className="batch95-title">{text.cthsT}</h4>
      <p className="batch95-note">
        {text.cthsS
          .replace('{n}', String(summary.comments30d))
          .replace('{posts}', String(summary.posts30d))
          .replace('{k}', String(summary.pairs))}
        {summary.unplaced30d > 0 && (
          <> · {text.cthsU.replace(
            '{count}', String(summary.unplaced30d))}</>
        )}
      </p>
      <ul className="batch95-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.tag}`}
            className="batch95-row-card">
            <strong>{topicLabel(row.topic)} · #{row.tag}</strong>
            <span>
              {text.cthsR
                .replace('{n}', String(row.comments))
                .replace('{posts}', String(row.posts))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch95-actions">
              {onPickTopic && (
                <button type="button" className="batch95-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickHashtag && (
                <button type="button" className="batch95-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch95-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch95-note">{text.cthsN}</p>
    </section>
  );
}

export function MtriPanel({
  meetups, topicLabel, onPickTopic, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  const [data, setData] = useState<{
    attendees: { eventId: string; userId: string;
      interests: string[] }[];
    myInterests: string[];
  } | null>(null);
  const ids = useMemo(
    () => (meetups ?? [])
      .filter((meetup) => !meetup.sample && !meetup.seed)
      .map((meetup) => meetup.id),
    [meetups]);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        const eventIds = key ? key.split(',') : [];
        if (!supabase || eventIds.length === 0) return;
        const rsvpRows = await supabase.from('event_rsvps')
          .select('event_id,user_id,status')
          .in('event_id', eventIds.slice(0, 1000))
          .limit(10000);
        if (cancelled || rsvpRows.error) return;
        const going = ((rsvpRows.data ?? []) as any[])
          .filter((row) => row.status === 'going')
          .map((row) => ({
            eventId: row.event_id as string,
            userId: row.user_id as string,
          }));
        const session = await supabase.auth.getSession();
        const myId = session.data.session?.user.id ?? null;
        const userIds = [...new Set([
          ...going.map((row) => row.userId),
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
            attendees: going.map((row) => ({
              ...row,
              interests: interestsByUser.get(row.userId) ?? [],
            })),
            myInterests,
          });
        }
      } catch {
        // RSVP rows unreadable: show nothing rather than a
        // summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(() => summarizeMtri({
    meetups: meetups ?? [],
    attendees: data ? data.attendees : null,
    myInterests: data?.myInterests ?? [],
  }), [meetups, data]);
  if (meetups === null || data === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch95-panel" aria-label={text.mtriT}>
      <h4 className="batch95-title">{text.mtriT}</h4>
      <p className="batch95-note">
        {text.mtriS
          .replace('{a}', String(summary.attendees))
          .replace('{n}', String(summary.meetups28d))
          .replace('{k}', String(summary.triples))}
        {summary.unplaced > 0 && (
          <> · {text.mtriU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownInterests.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch95-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}|${row.interest}`}
            className="batch95-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {' · '}{topicLabel(row.interest)}
              {row.myInterest && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.mtriR
                .replace('{a}', String(row.attendees))
                .replace('{n}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch95-actions">
              {onPickTopic && (
                <button type="button" className="batch95-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch95-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenMeetup && row.representativeMeetupId && (
                <button type="button" className="batch95-action"
                  onClick={() => onOpenMeetup(
                    row.representativeMeetupId)}>
                  {row.representativeTitle || text.openMeetup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch95-note">{text.mtriN}</p>
    </section>
  );
}

function IrfsRows({ summary, topicLabel, showActivity = false }: {
  summary: Irfs;
  topicLabel: (topic: string) => string;
  showActivity?: boolean;
}) {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  return (
    <>
      <p className="batch95-note">
        {text.irfsS
          .replace('{m}', String(summary.members))
          .replace('{c}', String(summary.connected))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.pairs))}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch95-rows">
        {summary.rows.map((row) => (
          <li key={`${row.interest}|${row.city}`}
            className="batch95-row-card">
            <strong>
              {topicLabel(row.interest)} · {row.city}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.irfsR
                .replace('{m}', String(row.members))
                .replace('{s}', String(row.sharePercent))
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

export function AirfsPanel({
  attendees, myUserId, myInterests, topicLabel,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  const ids = [...(attendees ?? []).map((a) => a.userId),
    ...(myUserId ? [myUserId] : [])];
  const profiles = useDeclaredProfiles(ids, myUserId);
  const links = useMyLinks(ids, myUserId);
  const summary = useMemo(() => summarizeAirfs({
    attendees: (attendees ?? []).map((attendee) => ({
      userId: attendee.userId,
      interests: attendee.interests,
      city: profiles?.get(attendee.userId)?.city ?? '',
    })),
    myUserId,
    myInterests,
    myCity: myUserId ? profiles?.get(myUserId)?.city ?? '' : '',
    links,
  }), [attendees, profiles, myUserId, myInterests, links]);
  if (attendees === null || profiles === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch95-panel" aria-label={text.airfsT}>
      <h4 className="batch95-title">{text.airfsT}</h4>
      <IrfsRows summary={summary} topicLabel={topicLabel} />
      <p className="batch95-note">{text.airfsN}</p>
    </section>
  );
}

export function MirfsPanel({
  members, topicLabel,
}: {
  members: CommunityMember[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  const mine = (members ?? []).find((member) => member.mine);
  const myUserId = mine?.userId ?? null;
  const links = useMyLinks(
    (members ?? []).map((member) => member.userId), myUserId);
  const summary = useMemo(() => summarizeMirfs({
    members: (members ?? [])
      .filter((member) => member.status === 'active')
      .map((member) => ({
        userId: member.userId,
        interests: member.visibility === 'private' && !member.mine
          ? [] : member.interests ?? [],
        city: member.visibility === 'private' && !member.mine
          ? '' : member.city ?? '',
      })),
    myUserId,
    myInterests: mine?.interests ?? [],
    myCity: mine?.city ?? '',
    links,
  }), [members, myUserId, mine, links]);
  if (members === null || links === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch95-panel" aria-label={text.mirfsT}>
      <h4 className="batch95-title">{text.mirfsT}</h4>
      <IrfsRows summary={summary} topicLabel={topicLabel} />
      <p className="batch95-note">{text.mirfsN}</p>
    </section>
  );
}

export function PirfsPanel({
  participants, topicLabel,
}: {
  participants: ParticipantProgress[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId
    ?? null;
  const ids = (participants ?? []).map((p) => p.userId);
  const profiles = useDeclaredProfiles(ids, myId);
  const links = useMyLinks(ids, myId);
  const summary = useMemo(() => summarizePirfs({
    participants: (participants ?? []).map((participant) => ({
      userId: participant.userId,
      interests: profiles?.get(participant.userId)?.interests ?? [],
      city: profiles?.get(participant.userId)?.city ?? '',
      checkinCount: participant.checkinCount,
      completed: participant.completed,
    })),
    myUserId: myId,
    myInterests: myId ? profiles?.get(myId)?.interests ?? [] : [],
    myCity: myId ? profiles?.get(myId)?.city ?? '' : '',
    links,
  }), [participants, profiles, myId, links]);
  if (participants === null || profiles === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch95-panel" aria-label={text.pirfsT}>
      <h4 className="batch95-title">{text.pirfsT}</h4>
      <IrfsRows summary={summary} topicLabel={topicLabel} showActivity />
      <p className="batch95-note">{text.pirfsN}</p>
    </section>
  );
}

export function MghsPanel() {
  const { copy } = useLocale();
  const text = copy.batch95Tools;
  const [groups, setGroups] = useState<{
    id: string; name: string; description: string;
    myStatus: string; hosting: boolean;
    seed: boolean; status?: string;
  }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const memberships = await supabase
          .from('community_members')
          .select('community_id,status,role')
          .eq('user_id', user.id)
          .limit(10000);
        if (cancelled || memberships.error) return;
        const statusByGroup = new Map<string, string>();
        const roleByGroup = new Map<string, string>();
        for (const row of (memberships.data ?? []) as any[]) {
          statusByGroup.set(
            row.community_id as string, (row.status as string) ?? '');
          roleByGroup.set(
            row.community_id as string, (row.role as string) ?? '');
        }
        let query = await supabase.from('communities')
          .select('id,name,description,created_by,is_seed,status')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,name,description,created_by,status')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,name,created_by')
            .limit(10000) as typeof query;
        }
        if (cancelled || query.error) return;
        const rows = ((query.data ?? []) as any[]).filter((row) =>
          statusByGroup.has(row.id as string)
          || row.created_by === user.id);
        setGroups(rows.map((row) => ({
          id: row.id as string,
          name: (row.name as string) ?? '',
          description: (row.description as string) ?? '',
          myStatus: statusByGroup.get(row.id as string) ?? '',
          hosting: row.created_by === user.id
            || roleByGroup.get(row.id as string) === 'host',
          seed: row.is_seed === true,
          status: (row.status as string) ?? undefined,
        })));
      } catch {
        // Group rows unreadable: show nothing rather than a
        // summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMghs({ groups: groups ?? [] }), [groups]);
  if (groups === null || summary.quiet) return null;
  return (
    <section className="batch95-panel" aria-label={text.mghsT}>
      <h4 className="batch95-title">{text.mghsT}</h4>
      <p className="batch95-note">
        {text.mghsS
          .replace('{n}', String(summary.taggedGroups))
          .replace('{t}', String(summary.myGroups))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged > 0 && (
          <> · {text.mghsU.replace(
            '{count}', String(summary.untagged))}</>
        )}
      </p>
      <ul className="batch95-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch95-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mghsR
                .replace('{n}', String(row.groups))
                .replace('{s}', String(row.sharePercent))}
              {row.hosting > 0 && (
                <> · {text.hostingCount.replace(
                  '{count}', String(row.hosting))}</>
              )}
              {row.member > 0 && (
                <> · {text.memberCount.replace(
                  '{count}', String(row.member))}</>
              )}
              {row.latestName && <> · {row.latestName}</>}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch95-note">{text.mghsN}</p>
    </section>
  );
}
