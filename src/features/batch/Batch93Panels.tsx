import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember,
} from '../meetups/meetupsApi';
import {
  summarizeAirs, summarizeCtrfs, summarizeMirs, summarizeMmhs,
  summarizePirs, summarizePths,
  type FollowLink, type Irs,
} from './batch93Tools';

/**
 * Batch unit 93 panels, no migration:
 * 1. Photo topic x hashtag under topic x hashtag in the
 *    feed.
 * 2. Challenge topic x region follow under meetup
 *    topic-region follow in Explore.
 * 3. Attendee interest x region under attendee region
 *    follow in the meetup.
 * 4. Member interest x region under member region follow
 *    in the group.
 * 5. Participant interest x region under participant
 *    region rank follow in the challenge.
 * 6. My meetup hashtags under my comment hashtags in MY.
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
        .in('id', unique).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city,interests').in('id', unique)
          .limit(1000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', unique)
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

export function PthsPanel({
  posts, topicLabel, onPickTopic, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  const summary = useMemo(
    () => summarizePths({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch93-panel" aria-label={text.pthsT}>
      <h4 className="batch93-title">{text.pthsT}</h4>
      <p className="batch93-note">
        {text.pthsS
          .replace('{n}', String(summary.photoPosts30d))
          .replace('{photos}', String(summary.photos30d))
          .replace('{k}', String(summary.pairs))}
        {summary.untagged30d > 0 && (
          <> · {text.pthsU.replace(
            '{count}', String(summary.untagged30d))}</>
        )}
      </p>
      <ul className="batch93-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.tag}`}
            className="batch93-row-card">
            <strong>{topicLabel(row.topic)} · #{row.tag}</strong>
            <span>
              {text.pthsR
                .replace('{n}', String(row.posts))
                .replace('{photos}', String(row.photos))
                .replace('{a}', String(row.authors))
                .replace('{r}', String(row.reactions))
                .replace('{s}', String(row.sharePercent))}
              {row.multiPhoto > 0 && (
                <> · {text.multiPhotoCount.replace(
                  '{count}', String(row.multiPhoto))}</>
              )}
            </span>
            <span className="batch93-actions">
              {onPickTopic && (
                <button type="button" className="batch93-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickHashtag && (
                <button type="button" className="batch93-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch93-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch93-note">{text.pthsN}</p>
    </section>
  );
}

export function CtrfsPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  const [data, setData] = useState<{
    checkins: {
      challengeId: string; userId: string; createdAt: string;
      reviewStatus: string;
    }[];
    cities: Record<string, string>;
    myUserId: string | null;
    myCity: string;
    links: FollowLink[];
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
          Date.now() - 28 * 86_400_000).toISOString();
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
        const session = await supabase.auth.getSession();
        const myId = session.data.session?.user.id ?? null;
        const userIds = [...new Set([
          ...checkins.map((checkin) => checkin.userId),
          ...(myId ? [myId] : []),
        ].filter(Boolean))];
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
        let links: FollowLink[] = [];
        if (myId && userIds.length > 0) {
          const others = userIds.filter((id) => id !== myId);
          const [outgoing, incoming] = await Promise.all([
            supabase.from('follows')
              .select('follower_id,followed_id,status,created_at')
              .eq('follower_id', myId)
              .in('followed_id', others.slice(0, 1000))
              .limit(10000),
            supabase.from('follows')
              .select('follower_id,followed_id,status,created_at')
              .eq('followed_id', myId)
              .in('follower_id', others.slice(0, 1000))
              .limit(10000),
          ]);
          if (cancelled || outgoing.error || incoming.error) return;
          links = [
            ...((outgoing.data ?? []) as any[]),
            ...((incoming.data ?? []) as any[]),
          ].map((row) => ({
            followerId: row.follower_id ?? '',
            followedId: row.followed_id ?? '',
            status: row.status ?? '',
            createdAt: row.created_at ?? '',
          }));
        }
        if (!cancelled) {
          setData({
            checkins, cities, myUserId: myId, myCity, links,
          });
        }
      } catch {
        // Check-in rows unreadable: show nothing rather than
        // a summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(() => summarizeCtrfs({
    challenges: challenges ?? [],
    checkins: data?.checkins ?? [],
    cities: data?.cities ?? {},
    myUserId: data?.myUserId ?? null,
    myCity: data?.myCity ?? '',
    links: data ? data.links : null,
  }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch93-panel" aria-label={text.ctrfsT}>
      <h4 className="batch93-title">{text.ctrfsT}</h4>
      <p className="batch93-note">
        {text.ctrfsS
          .replace('{c}', String(summary.connected))
          .replace('{m}', String(summary.members))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{n}', String(summary.checkins28d))
          .replace('{k}', String(summary.pairs))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownCities.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch93-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}`}
            className="batch93-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {row.mine && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.ctrfsR
                .replace('{n}', String(row.checkins))
                .replace('{m}', String(row.members))
                .replace('{c}', String(row.connected))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{ch}', String(row.challenges))
                .replace('{s}', String(row.sharePercent))}
              {row.mutual > 0 && (
                <> · {text.mutualCount.replace(
                  '{count}', String(row.mutual))}</>
              )}
            </span>
            <span className="batch93-actions">
              {onPickTopic && (
                <button type="button" className="batch93-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenChallenge && row.representativeChallengeId && (
                <button type="button" className="batch93-action"
                  onClick={() => onOpenChallenge(
                    row.representativeChallengeId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch93-note">{text.ctrfsN}</p>
    </section>
  );
}

function IrsRows({
  summary, topicLabel, showActivity,
}: {
  summary: Irs;
  topicLabel: (topic: string) => string;
  showActivity?: boolean;
}) {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  return (
    <>
      <p className="batch93-note">
        {text.irsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.members))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.pairs))}
        {summary.mutual > 0 && (
          <> · {text.mutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch93-rows">
        {summary.rows.map((row) => (
          <li key={`${row.interest}|${row.city}`}
            className="batch93-row-card">
            <strong>
              {topicLabel(row.interest)} · {row.city}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.irsR
                .replace('{n}', String(row.members))
                .replace('{c}', String(row.connected))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{s}', String(row.sharePercent))}
              {row.mutual > 0 && (
                <> · {text.mutualCount.replace(
                  '{count}', String(row.mutual))}</>
              )}
              {showActivity && row.activity > 0 && (
                <> · {text.checkinsCount.replace(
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

export function AirsPanel({
  attendees, myUserId, myInterests, topicLabel,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  const ids = [...(attendees ?? []).map((a) => a.userId),
    ...(myUserId ? [myUserId] : [])];
  const profiles = useDeclaredProfiles(ids, myUserId);
  const links = useMyLinks(ids, myUserId);
  const summary = useMemo(() => summarizeAirs({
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
    <section className="batch93-panel" aria-label={text.airsT}>
      <h4 className="batch93-title">{text.airsT}</h4>
      <IrsRows summary={summary} topicLabel={topicLabel} />
      <p className="batch93-note">{text.airsN}</p>
    </section>
  );
}

export function MirsPanel({
  members, topicLabel,
}: {
  members: CommunityMember[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  const mine = (members ?? []).find((member) => member.mine);
  const myUserId = mine?.userId ?? null;
  const links = useMyLinks(
    (members ?? []).map((member) => member.userId), myUserId);
  const summary = useMemo(() => summarizeMirs({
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
    <section className="batch93-panel" aria-label={text.mirsT}>
      <h4 className="batch93-title">{text.mirsT}</h4>
      <IrsRows summary={summary} topicLabel={topicLabel} />
      <p className="batch93-note">{text.mirsN}</p>
    </section>
  );
}

export function PirsPanel({
  participants, topicLabel,
}: {
  participants: ParticipantProgress[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId
    ?? null;
  const ids = (participants ?? []).map((p) => p.userId);
  const profiles = useDeclaredProfiles(ids, myId);
  const links = useMyLinks(ids, myId);
  const summary = useMemo(() => summarizePirs({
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
    <section className="batch93-panel" aria-label={text.pirsT}>
      <h4 className="batch93-title">{text.pirsT}</h4>
      <IrsRows summary={summary} topicLabel={topicLabel} showActivity />
      <p className="batch93-note">{text.pirsN}</p>
    </section>
  );
}

export function MmhsPanel() {
  const { copy } = useLocale();
  const text = copy.batch93Tools;
  const [meetups, setMeetups] = useState<{
    id: string; title: string; description: string;
    startsAt: string; myStatus: string; hosting: boolean;
    seed: boolean;
  }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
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
      const since = new Date(
        Date.now() - 90 * 86_400_000).toISOString();
      const until = new Date(
        Date.now() + 90 * 86_400_000).toISOString();
      let query = await supabase.from('community_events')
        .select('id,title,starts_at,created_by,is_seed,communities(description)')
        .gte('starts_at', since)
        .lte('starts_at', until)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,title,starts_at,created_by,communities(description)')
          .gte('starts_at', since)
          .lte('starts_at', until)
          .limit(10000) as typeof query;
      }
      if (cancelled || query.error) return;
      const rows = ((query.data ?? []) as any[]).filter((row) =>
        statusByEvent.has(row.id as string)
        || row.created_by === user.id);
      setMeetups(rows.map((row) => {
        const community = Array.isArray(row.communities)
          ? row.communities[0] : row.communities;
        return {
          id: row.id as string,
          title: (row.title as string) ?? '',
          description: (community?.description as string) ?? '',
          startsAt: row.starts_at as string,
          myStatus: statusByEvent.get(row.id as string) ?? '',
          hosting: row.created_by === user.id,
          seed: row.is_seed === true,
        };
      }));
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMmhs({ meetups: meetups ?? [] }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch93-panel" aria-label={text.mmhsT}>
      <h4 className="batch93-title">{text.mmhsT}</h4>
      <p className="batch93-note">
        {text.mmhsS
          .replace('{n}', String(summary.taggedMeetups))
          .replace('{t}', String(summary.myMeetups))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged > 0 && (
          <> · {text.mmhsU.replace(
            '{count}', String(summary.untagged))}</>
        )}
      </p>
      <ul className="batch93-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch93-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mmhsR
                .replace('{n}', String(row.meetups))
                .replace('{s}', String(row.sharePercent))}
              {row.hosting > 0 && (
                <> · {text.hostingCount.replace(
                  '{count}', String(row.hosting))}</>
              )}
              {row.going > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.going))}</>
              )}
              {row.upcoming > 0 && (
                <> · {text.upcomingCount.replace(
                  '{count}', String(row.upcoming))}</>
              )}
              {row.latestTitle && <> · {row.latestTitle}</>}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch93-note">{text.mmhsN}</p>
    </section>
  );
}
