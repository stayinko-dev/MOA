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
import { getNotifications } from '../notifications/notificationsApi';
import type { FollowLink } from './batch95Tools';
import {
  summarizeBcht, summarizeCcpt, summarizeCtri,
  summarizeHmhtw, summarizeMnhs, summarizeRirf,
  type TrendDirection,
} from './batch96Tools';

/**
 * Batch unit 96 panels, no migration:
 * 1. My meetup hashtags this week under my comments
 *    this week on the home dashboard.
 * 2. Challenge topic-region-interest under meetup
 *    topic-region-interest in Explore.
 * 3. Review interest-region follow tiers under review
 *    interest-region in the meetup.
 * 4. Board category-hashtag trend under board
 *    category-hashtag in the group.
 * 5. Cheer photo trend under cheer-photo in the
 *    challenge.
 * 6. My notification hashtags under my group hashtags
 *    in MY.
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

export function HmhtwPanel({
  meetups, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch96Tools;
  const summary = useMemo(
    () => summarizeHmhtw({ meetups: meetups ?? [] }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch96-panel" aria-label={text.hmhtwT}>
      <h4 className="batch96-title">{text.hmhtwT}</h4>
      <p className="batch96-note">
        {text.hmhtwS
          .replace('{n}', String(summary.taggedMeetups))
          .replace('{t}', String(summary.myMeetups7d))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged > 0 && (
          <> · {text.hmhtwU.replace(
            '{count}', String(summary.untagged))}</>
        )}
      </p>
      <ul className="batch96-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch96-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.hmhtwR
                .replace('{n}', String(row.meetups))
                .replace('{s}', String(row.sharePercent))}
              {row.hosting > 0 && (
                <> · {text.hostingCount.replace(
                  '{count}', String(row.hosting))}</>
              )}
              {row.attending > 0 && (
                <> · {text.attendingCount.replace(
                  '{count}', String(row.attending))}</>
              )}
            </span>
            {onOpenMeetup && row.nextMeetupId && (
              <span className="batch96-actions">
                <button type="button" className="batch96-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextTitle || text.openMeetup}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch96-note">{text.hmhtwN}</p>
    </section>
  );
}

export function CtriPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch96Tools;
  const [data, setData] = useState<{
    checkins: {
      id: string; challengeId: string; userId: string;
      createdAt: string; reviewStatus: string;
      city: string; interests: string[];
    }[];
    myInterests: string[];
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
          Date.now() - 28 * 86_400_000).toISOString();
        let checkinRows = await supabase
          .from('challenge_checkins')
          .select('id,challenge_id,user_id,created_at,review_status')
          .in('challenge_id', challengeIds.slice(0, 1000))
          .gte('created_at', since)
          .limit(10000);
        if (checkinRows.error) {
          checkinRows = await supabase
            .from('challenge_checkins')
            .select('id,challenge_id,user_id,created_at')
            .in('challenge_id', challengeIds.slice(0, 1000))
            .gte('created_at', since)
            .limit(10000) as typeof checkinRows;
        }
        if (cancelled || checkinRows.error) return;
        const checkins = ((checkinRows.data ?? []) as any[])
          .map((row) => ({
            id: row.id as string,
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
        const profileOf = new Map<string, {
          city: string; interests: string[];
        }>();
        let myInterests: string[] = [];
        let myCity = '';
        if (userIds.length > 0) {
          let query = await supabase.from('profiles')
            .select('id,city,interests,visibility')
            .in('id', userIds.slice(0, 1000)).limit(1000);
          if (query.error) {
            query = await supabase.from('profiles')
              .select('id,city,interests')
              .in('id', userIds.slice(0, 1000))
              .limit(1000) as typeof query;
          }
          if (cancelled || query.error) return;
          for (const row of (query.data ?? []) as any[]) {
            const profile = {
              city: (row.city as string | null) ?? '',
              interests: Array.isArray(row.interests)
                ? row.interests as string[] : [],
            };
            if (row.id === myId) {
              myInterests = profile.interests;
              myCity = profile.city;
            }
            if (row.visibility === 'private' && row.id !== myId) {
              continue;
            }
            profileOf.set(row.id as string, profile);
          }
        }
        if (!cancelled) {
          setData({
            checkins: checkins.map((checkin) => ({
              ...checkin,
              city: profileOf.get(checkin.userId)?.city ?? '',
              interests: profileOf.get(checkin.userId)?.interests
                ?? [],
            })),
            myInterests,
            myCity,
          });
        }
      } catch {
        // Check-in rows unreadable: show nothing rather
        // than a summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(() => summarizeCtri({
    challenges: challenges ?? [],
    checkins: data ? data.checkins : null,
    myInterests: data?.myInterests ?? [],
    myCity: data?.myCity ?? '',
  }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch96-panel" aria-label={text.ctriT}>
      <h4 className="batch96-title">{text.ctriT}</h4>
      <p className="batch96-note">
        {text.ctriS
          .replace('{n}', String(summary.checkins28d))
          .replace('{p}', String(summary.participants))
          .replace('{k}', String(summary.triples))}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch96-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.city}|${row.interest}`}
            className="batch96-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.city}
              {' · '}{topicLabel(row.interest)}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.ctriR
                .replace('{n}', String(row.checkins))
                .replace('{p}', String(row.participants))
                .replace('{c}', String(row.challenges))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch96-actions">
              {onPickTopic && (
                <button type="button" className="batch96-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenChallenge && row.representativeChallengeId && (
                <button type="button" className="batch96-action"
                  onClick={() => onOpenChallenge(
                    row.representativeChallengeId)}>
                  {row.representativeTitle || text.openChallenge}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch96-note">{text.ctriN}</p>
    </section>
  );
}

export function RirfPanel({
  reviews, myUserId, myInterests, topicLabel,
}: {
  reviews: EventReview[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch96Tools;
  const ids = [...(reviews ?? []).map((r) => r.userId),
    ...(myUserId ? [myUserId] : [])];
  const profiles = useDeclaredProfiles(ids, myUserId);
  const links = useMyLinks(ids, myUserId);
  const summary = useMemo(() => summarizeRirf({
    reviews: reviews ?? [],
    profiles: profiles ? Object.fromEntries(profiles) : {},
    myUserId,
    myInterests,
    myCity: myUserId ? profiles?.get(myUserId)?.city ?? '' : '',
    links,
  }), [reviews, profiles, myUserId, myInterests, links]);
  if (reviews === null || profiles === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch96-panel" aria-label={text.rirfT}>
      <h4 className="batch96-title">{text.rirfT}</h4>
      <p className="batch96-note">
        {text.rirfS
          .replace('{a}', String(summary.authors))
          .replace('{c}', String(summary.connected))
          .replace('{s}', String(summary.connectedSharePercent))
          .replace('{k}', String(summary.pairs))}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch96-rows">
        {summary.rows.map((row) => (
          <li key={`${row.interest}|${row.city}`}
            className="batch96-row-card">
            <strong>
              {topicLabel(row.interest)} · {row.city}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.rirfR
                .replace('{n}', String(row.reviews))
                .replace('{a}', String(row.authors))
                .replace('{avg}', String(row.averageRating))
                .replace('{c}', String(row.connectedSharePercent))}
              {row.positive > 0 && (
                <> · {text.positiveCount.replace(
                  '{count}', String(row.positive))}</>
              )}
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
          </li>
        ))}
      </ul>
      <p className="batch96-note">{text.rirfN}</p>
    </section>
  );
}

export function BchtPanel({
  posts, categoryLabel, onPickCategory, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onPickCategory?: (category: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch96Tools;
  const summary = useMemo(
    () => summarizeBcht({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch96-panel" aria-label={text.bchtT}>
      <h4 className="batch96-title">{text.bchtT}</h4>
      <p className="batch96-note">
        {text.bchtS
          .replace('{n}', String(summary.tagged14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{k}', String(summary.pairs))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.untagged14d > 0 && (
          <> · {text.bchtU.replace(
            '{count}', String(summary.untagged14d))}</>
        )}
      </p>
      <ul className="batch96-rows">
        {summary.rows.map((row) => (
          <li key={`${row.category}|${row.tag}`}
            className="batch96-row-card">
            <strong>
              {categoryLabel(row.category)} · #{row.tag}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.bchtR
                .replace('{n}', String(row.posts14d))
                .replace('{p}', String(row.prior14d))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
              {row.photoPosts > 0 && (
                <> · {text.photoPostsCount.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
            </span>
            <span className="batch96-actions">
              {onPickCategory && (
                <button type="button" className="batch96-action"
                  onClick={() => onPickCategory(row.category)}>
                  {categoryLabel(row.category)}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch96-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch96-note">{text.bchtN}</p>
    </section>
  );
}

export function CcptPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch96Tools;
  const summary = useMemo(() => summarizeCcpt({
    checkins: checkins ?? [],
    cheers: Object.values(cheers).flat(),
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch96-panel" aria-label={text.ccptT}>
      <h4 className="batch96-title">{text.ccptT}</h4>
      <p className="batch96-note">
        {text.ccptS
          .replace('{n}', String(summary.cheers14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{photo}', String(summary.photoCheers14d))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch96-rows">
        {summary.rows.map((row) => (
          <li key={row.kind} className="batch96-row-card">
            <strong>
              {row.kind === 'photo' ? text.photoKind : text.textKind}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.ccptR
                .replace('{n}', String(row.cheers14d))
                .replace('{p}', String(row.prior14d))
                .replace('{c}', String(row.checkins))
                .replace('{a}', String(row.cheerers))
                .replace('{s}', String(row.sharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch96-note">{text.ccptN}</p>
    </section>
  );
}

export function MnhsPanel() {
  const { copy } = useLocale();
  const text = copy.batch96Tools;
  const [notifications, setNotifications] = useState<{
    id: string; type: string; targetLabel: string | null;
    read: boolean; createdAt: string;
  }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getNotifications()
      .then((result) => {
        if (cancelled || result.unavailable) return;
        setNotifications(result.notifications);
      })
      .catch(() => {
        // Notifications unreadable: show nothing rather
        // than a summary built on missing rows.
      });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMnhs({ notifications: notifications ?? [] }),
    [notifications]);
  if (notifications === null || summary.quiet) return null;
  return (
    <section className="batch96-panel" aria-label={text.mnhsT}>
      <h4 className="batch96-title">{text.mnhsT}</h4>
      <p className="batch96-note">
        {text.mnhsS
          .replace('{n}', String(summary.tagged90d))
          .replace('{t}', String(summary.notifications90d))
          .replace('{k}', String(summary.kinds))}
        {summary.unreadTagged > 0 && (
          <> · {text.unreadCount.replace(
            '{count}', String(summary.unreadTagged))}</>
        )}
        {summary.untagged90d > 0 && (
          <> · {text.mnhsU.replace(
            '{count}', String(summary.untagged90d))}</>
        )}
      </p>
      <ul className="batch96-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch96-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mnhsR
                .replace('{n}', String(row.notifications))
                .replace('{k}', String(row.kinds))
                .replace('{s}', String(row.sharePercent))}
              {row.unread > 0 && (
                <> · {text.unreadCount.replace(
                  '{count}', String(row.unread))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch96-note">{text.mnhsN}</p>
    </section>
  );
}
