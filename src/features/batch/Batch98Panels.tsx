import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { CheerComment } from '../challenges/challengeDetail';
import type {
  Challenge, ChallengeCheckin,
} from '../challenges/challengesApi';
import type {
  CommunityPost, EventReview, Meetup,
} from '../meetups/meetupsApi';
import type { FollowLink } from './batch95Tools';
import {
  summarizeBchr, summarizeCcpr, summarizeHchtw,
  summarizeMfhs, summarizeMtrif, summarizeRirr,
} from './batch98Tools';

/**
 * Batch unit 98 panels, no migration:
 * 1. My challenge hashtags this week under my meetup
 *    hashtags this week on the home dashboard.
 * 2. Meetup topic-region-interest follow under group
 *    topic-region-interest follow in Explore.
 * 3. Review interest-city ranking under review
 *    interest-city follow in the meetup.
 * 4. Board category-hashtag ranking under board
 *    category-hashtag trend in the group.
 * 5. Cheer photo ranking under cheer photo trend in
 *    the challenge.
 * 6. My follower hashtags under my message hashtags
 *    in MY.
 */

const DAY_MS = 86_400_000;

function movementLabel(
  text: { rankUp: string; rankDown: string;
    rankFlat: string; rankNew: string },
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

export function HchtwPanel({
  challenges, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch98Tools;
  const summary = useMemo(
    () => summarizeHchtw({ challenges: challenges ?? [] }),
    [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch98-panel" aria-label={text.hchtwT}>
      <h4 className="batch98-title">{text.hchtwT}</h4>
      <p className="batch98-note">
        {text.hchtwS
          .replace('{n}', String(summary.taggedChallenges))
          .replace('{t}', String(summary.myChallenges7d))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged > 0 && (
          <> · {text.hchtwU.replace(
            '{count}', String(summary.untagged))}</>
        )}
      </p>
      <ul className="batch98-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch98-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.hchtwR
                .replace('{n}', String(row.challenges))
                .replace('{s}', String(row.sharePercent))}
              {row.hosting > 0 && (
                <> · {text.hostingCount.replace(
                  '{count}', String(row.hosting))}</>
              )}
              {row.joined > 0 && (
                <> · {text.joinedCount.replace(
                  '{count}', String(row.joined))}</>
              )}
            </span>
            {onOpenChallenge && row.nextChallengeId && (
              <span className="batch98-actions">
                <button type="button" className="batch98-action"
                  onClick={() => onOpenChallenge(row.nextChallengeId)}>
                  {row.nextTitle || text.openChallenge}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch98-note">{text.hchtwN}</p>
    </section>
  );
}

export function MtrifPanel({
  meetups, topicLabel, onPickTopic, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch98Tools;
  const [data, setData] = useState<{
    attendees: { eventId: string; userId: string;
      interests: string[] }[];
    myId: string | null;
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
            myId,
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
  const links = useMyLinks(
    (data?.attendees ?? []).map((row) => row.userId),
    data?.myId ?? null);
  const summary = useMemo(() => summarizeMtrif({
    meetups: meetups ?? [],
    attendees: data ? data.attendees : null,
    myUserId: data?.myId ?? null,
    myInterests: data?.myInterests ?? [],
    links,
  }), [meetups, data, links]);
  if (meetups === null || data === null || links === null
    || summary.quiet) {
    return null;
  }
  return (
    <section className="batch98-panel" aria-label={text.mtrifT}>
      <h4 className="batch98-title">{text.mtrifT}</h4>
      <p className="batch98-note">
        {text.mtrifS
          .replace('{a}', String(summary.attendees))
          .replace('{c}', String(summary.connected))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.triples))}
        {summary.unplaced > 0 && (
          <> · {text.mtrifU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownInterests.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch98-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}|${row.interest}`}
            className="batch98-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {' · '}{topicLabel(row.interest)}
              {row.myInterest && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.mtrifR
                .replace('{a}', String(row.attendees))
                .replace('{n}', String(row.meetups))
                .replace('{c}', String(row.connectedSharePercent))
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
              {row.none > 0 && (
                <> · {text.noneCount.replace(
                  '{count}', String(row.none))}</>
              )}
            </span>
            <span className="batch98-actions">
              {onPickTopic && (
                <button type="button" className="batch98-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch98-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenMeetup && row.representativeMeetupId && (
                <button type="button" className="batch98-action"
                  onClick={() => onOpenMeetup(
                    row.representativeMeetupId)}>
                  {row.representativeTitle || text.openMeetup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch98-note">{text.mtrifN}</p>
    </section>
  );
}

export function RirrPanel({
  reviews, myUserId, myInterests, topicLabel,
}: {
  reviews: EventReview[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch98Tools;
  const ids = [...(reviews ?? []).map((r) => r.userId),
    ...(myUserId ? [myUserId] : [])];
  const profiles = useDeclaredProfiles(ids, myUserId);
  const summary = useMemo(() => summarizeRirr({
    reviews: reviews ?? [],
    profiles: profiles ? Object.fromEntries(profiles) : {},
    myUserId,
    myInterests,
    myCity: myUserId ? profiles?.get(myUserId)?.city ?? '' : '',
  }), [reviews, profiles, myUserId, myInterests]);
  if (reviews === null || profiles === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch98-panel" aria-label={text.rirrT}>
      <h4 className="batch98-title">{text.rirrT}</h4>
      <p className="batch98-note">
        {text.rirrS
          .replace('{n}', String(summary.reviews28d))
          .replace('{p}', String(summary.prior28d))
          .replace('{k}', String(summary.pairs))}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch98-rows">
        {summary.rows.map((row) => (
          <li key={`${row.interest}|${row.city}`}
            className="batch98-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' · '}{topicLabel(row.interest)} · {row.city}
              {' · '}{movementLabel(text, row.movement)}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.rirrR
                .replace('{n}', String(row.reviews28d))
                .replace('{p}', String(row.prior28d))
                .replace('{a}', String(row.authors))
                .replace('{avg}', String(row.averageRating))
                .replace('{s}', String(row.sharePercent))}
              {row.positive > 0 && (
                <> · {text.positiveCount.replace(
                  '{count}', String(row.positive))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch98-note">{text.rirrN}</p>
    </section>
  );
}

export function BchrPanel({
  posts, categoryLabel, onPickCategory, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onPickCategory?: (category: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch98Tools;
  const summary = useMemo(
    () => summarizeBchr({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch98-panel" aria-label={text.bchrT}>
      <h4 className="batch98-title">{text.bchrT}</h4>
      <p className="batch98-note">
        {text.bchrS
          .replace('{n}', String(summary.tagged14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{k}', String(summary.pairs))}
        {summary.untagged14d > 0 && (
          <> · {text.bchrU.replace(
            '{count}', String(summary.untagged14d))}</>
        )}
      </p>
      <ul className="batch98-rows">
        {summary.rows.map((row) => (
          <li key={`${row.category}|${row.tag}`}
            className="batch98-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' · '}{categoryLabel(row.category)} · #{row.tag}
              {' · '}{movementLabel(text, row.movement)}
            </strong>
            <span>
              {text.bchrR
                .replace('{n}', String(row.posts14d))
                .replace('{p}', String(row.prior14d))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
              {row.photoPosts > 0 && (
                <> · {text.photoPostsCount.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
            </span>
            <span className="batch98-actions">
              {onPickCategory && (
                <button type="button" className="batch98-action"
                  onClick={() => onPickCategory(row.category)}>
                  {categoryLabel(row.category)}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch98-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch98-note">{text.bchrN}</p>
    </section>
  );
}

export function CcprPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch98Tools;
  const summary = useMemo(() => summarizeCcpr({
    checkins: checkins ?? [],
    cheers: Object.values(cheers).flat(),
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch98-panel" aria-label={text.ccprT}>
      <h4 className="batch98-title">{text.ccprT}</h4>
      <p className="batch98-note">
        {text.ccprS
          .replace('{n}', String(summary.cheers14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{m}', String(summary.members))}
      </p>
      <ul className="batch98-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch98-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' · '}{row.displayName || text.memberLabel}
              {' · '}{movementLabel(text, row.movement)}
              {row.mine && <> · {text.myLabel}</>}
            </strong>
            <span>
              {text.ccprR
                .replace('{n}', String(row.cheers14d))
                .replace('{p}', String(row.prior14d))
                .replace('{c}', String(row.checkins))
                .replace('{a}', String(row.cheerers))
                .replace('{s}', String(row.sharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch98-note">{text.ccprN}</p>
    </section>
  );
}

export function MfhsPanel() {
  const { copy } = useLocale();
  const text = copy.batch98Tools;
  const [posts, setPosts] = useState<{
    id: string; authorId: string; body: string;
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
        const followRows = await supabase.from('follows')
          .select('follower_id,status')
          .eq('followed_id', user.id)
          .limit(10000);
        if (cancelled || followRows.error) return;
        const followerIds = [...new Set(
          ((followRows.data ?? []) as any[])
            .filter((row) => !row.status
              || row.status === 'active')
            .map((row) => row.follower_id as string)
            .filter((id) => id && id !== user.id))];
        if (followerIds.length === 0) {
          if (!cancelled) setPosts([]);
          return;
        }
        const since = new Date(
          Date.now() - 90 * DAY_MS).toISOString();
        const rows = await supabase.from('posts')
          .select('id,user_id,body,created_at')
          .in('user_id', followerIds.slice(0, 1000))
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1000);
        if (cancelled || rows.error) return;
        setPosts(((rows.data ?? []) as any[]).map((row) => ({
          id: row.id as string,
          authorId: row.user_id as string,
          body: (row.body as string | null) ?? '',
          createdAt: (row.created_at as string | null) ?? '',
        })));
      } catch {
        // Follower posts unreadable: show nothing rather
        // than a summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMfhs({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch98-panel" aria-label={text.mfhsT}>
      <h4 className="batch98-title">{text.mfhsT}</h4>
      <p className="batch98-note">
        {text.mfhsS
          .replace('{n}', String(summary.tagged90d))
          .replace('{t}', String(summary.posts90d))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged90d > 0 && (
          <> · {text.mfhsU.replace(
            '{count}', String(summary.untagged90d))}</>
        )}
      </p>
      <ul className="batch98-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch98-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mfhsR
                .replace('{n}', String(row.posts))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
              {row.recent30d > 0 && (
                <> · {text.recent30Count.replace(
                  '{count}', String(row.recent30d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch98-note">{text.mfhsN}</p>
    </section>
  );
}
