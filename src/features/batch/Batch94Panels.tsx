import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { CheerComment } from '../challenges/challengeDetail';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type {
  CommunityPost, EventReview, Group, Meetup,
} from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  summarizeBchs, summarizeCcps, summarizeGtri, summarizeHcw,
  summarizeMchhs, summarizeRirs, type TrendDirection,
} from './batch94Tools';

/**
 * Batch unit 94 panels, no migration:
 * 1. My comments this week under my posts this week on
 *    the home dashboard.
 * 2. Group topic-region-interest under challenge
 *    topic-region follow in Explore.
 * 3. Review interest-region under review region follow
 *    in the meetup.
 * 4. Board category-hashtag under board hashtag rank
 *    trend in the group.
 * 5. Cheer-photo under cheers-received rank trend in
 *    the challenge.
 * 6. My challenge hashtags under my meetup hashtags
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

export function HcwPanel({
  onOpenPost,
}: {
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch94Tools;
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
    () => summarizeHcw({ comments: comments ?? [] }), [comments]);
  if (comments === null || summary.quiet) return null;
  return (
    <section className="batch94-panel" aria-label={text.hcwT}>
      <h4 className="batch94-title">{text.hcwT}</h4>
      <p className="batch94-note">
        {text.hcwS
          .replace('{n}', String(summary.comments7d))
          .replace('{p}', String(summary.prior7d))
          .replace('{posts}', String(summary.posts7d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.replies7d > 0 && (
          <> · {text.repliesCount.replace(
            '{count}', String(summary.replies7d))}</>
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
      <ul className="batch94-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch94-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.hcwR
                .replace('{n}', String(row.comments))
                .replace('{posts}', String(row.posts))
                .replace('{s}', String(row.sharePercent))}
              {row.replies > 0 && (
                <> · {text.repliesCount.replace(
                  '{count}', String(row.replies))}</>
              )}
            </span>
            {onOpenPost && row.latestPostId && (
              <span className="batch94-actions">
                <button type="button" className="batch94-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch94-note">{text.hcwN}</p>
    </section>
  );
}

export function GtriPanel({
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
  const text = copy.batch94Tools;
  const [data, setData] = useState<{
    members: { communityId: string; userId: string;
      interests: string[] }[];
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
  const summary = useMemo(() => summarizeGtri({
    groups: groups ?? [],
    meetups: meetups ?? [],
    members: data ? data.members : null,
    myInterests: data?.myInterests ?? [],
  }), [groups, meetups, data]);
  if (groups === null || meetups === null || data === null
    || summary.quiet) return null;
  return (
    <section className="batch94-panel" aria-label={text.gtriT}>
      <h4 className="batch94-title">{text.gtriT}</h4>
      <p className="batch94-note">
        {text.gtriS
          .replace('{m}', String(summary.members))
          .replace('{g}', String(summary.groups))
          .replace('{k}', String(summary.triples))
          .replace('{n}', String(summary.meetups28d))}
        {summary.unplaced > 0 && (
          <> · {text.gtriU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.unknownInterests.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch94-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}|${row.interest}`}
            className="batch94-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {' · '}{topicLabel(row.interest)}
              {row.myInterest && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.gtriR
                .replace('{m}', String(row.members))
                .replace('{g}', String(row.groups))
                .replace('{n}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{s}', String(row.sharePercent))}
              {row.myGroups > 0 && (
                <> · {text.myGroupsCount.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span className="batch94-actions">
              {onPickTopic && (
                <button type="button" className="batch94-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch94-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch94-action"
                  onClick={() => onOpenGroup(
                    row.representativeGroupId)}>
                  {row.representativeName || text.openGroup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch94-note">{text.gtriN}</p>
    </section>
  );
}

export function RirsPanel({
  reviews, myUserId, myInterests, topicLabel,
}: {
  reviews: EventReview[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch94Tools;
  const ids = [...(reviews ?? []).map((r) => r.userId),
    ...(myUserId ? [myUserId] : [])];
  const profiles = useDeclaredProfiles(ids, myUserId);
  const summary = useMemo(() => summarizeRirs({
    reviews: reviews ?? [],
    profiles: profiles ? Object.fromEntries(profiles) : {},
    myInterests,
    myCity: myUserId ? profiles?.get(myUserId)?.city ?? '' : '',
  }), [reviews, profiles, myUserId, myInterests]);
  if (reviews === null || profiles === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch94-panel" aria-label={text.rirsT}>
      <h4 className="batch94-title">{text.rirsT}</h4>
      <p className="batch94-note">
        {text.rirsS
          .replace('{n}', String(summary.reviews90d))
          .replace('{a}', String(summary.authors))
          .replace('{k}', String(summary.pairs))}
        {summary.unknown > 0 && (
          <> · {text.unknownPairs.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch94-rows">
        {summary.rows.map((row) => (
          <li key={`${row.interest}|${row.city}`}
            className="batch94-row-card">
            <strong>
              {topicLabel(row.interest)} · {row.city}
              {row.myInterest && <> · {text.myInterest}</>}
              {row.myCity && <> · {text.myCity}</>}
            </strong>
            <span>
              {text.rirsR
                .replace('{n}', String(row.reviews))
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
      <p className="batch94-note">{text.rirsN}</p>
    </section>
  );
}

export function BchsPanel({
  posts, categoryLabel, onPickCategory, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onPickCategory?: (category: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch94Tools;
  const summary = useMemo(
    () => summarizeBchs({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch94-panel" aria-label={text.bchsT}>
      <h4 className="batch94-title">{text.bchsT}</h4>
      <p className="batch94-note">
        {text.bchsS
          .replace('{n}', String(summary.tagged30d))
          .replace('{t}', String(summary.posts30d))
          .replace('{k}', String(summary.pairs))}
        {summary.untagged30d > 0 && (
          <> · {text.bchsU.replace(
            '{count}', String(summary.untagged30d))}</>
        )}
      </p>
      <ul className="batch94-rows">
        {summary.rows.map((row) => (
          <li key={`${row.category}|${row.tag}`}
            className="batch94-row-card">
            <strong>
              {categoryLabel(row.category)} · #{row.tag}
            </strong>
            <span>
              {text.bchsR
                .replace('{n}', String(row.posts))
                .replace('{a}', String(row.authors))
                .replace('{s}', String(row.sharePercent))}
              {row.photoPosts > 0 && (
                <> · {text.photoPostsCount.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
            </span>
            <span className="batch94-actions">
              {onPickCategory && (
                <button type="button" className="batch94-action"
                  onClick={() => onPickCategory(row.category)}>
                  {categoryLabel(row.category)}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch94-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch94-note">{text.bchsN}</p>
    </section>
  );
}

export function CcpsPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch94Tools;
  const summary = useMemo(() => summarizeCcps({
    checkins: checkins ?? [],
    cheers: Object.values(cheers).flat(),
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch94-panel" aria-label={text.ccpsT}>
      <h4 className="batch94-title">{text.ccpsT}</h4>
      <p className="batch94-note">
        {text.ccpsS
          .replace('{n}', String(summary.cheers28d))
          .replace('{photo}', String(summary.photoCheers28d))
          .replace('{s}', String(summary.photoSharePercent))
          .replace('{c}', String(summary.cheeredCheckins))}
        {summary.textCheers28d > 0 && (
          <> · {text.textCheersCount.replace(
            '{count}', String(summary.textCheers28d))}</>
        )}
        {summary.authors > 0 && (
          <> · {text.cheerAuthorsCount.replace(
            '{count}', String(summary.authors))}</>
        )}
      </p>
      <ul className="batch94-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch94-row-card">
            <strong>
              {row.displayName || text.member}
              {row.mine && <> · {text.me}</>}
            </strong>
            <span>
              {text.ccpsR
                .replace('{n}', String(row.cheers))
                .replace('{photo}', String(row.photoCheers))
                .replace('{c}', String(row.checkins))
                .replace('{s}', String(row.sharePercent))}
              {row.photoCheckins > 0 && (
                <> · {text.photoCheckinsCount.replace(
                  '{count}', String(row.photoCheckins))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch94-note">{text.ccpsN}</p>
    </section>
  );
}

export function MchhsPanel() {
  const { copy } = useLocale();
  const text = copy.batch94Tools;
  const [challenges, setChallenges] = useState<{
    id: string; title: string; description: string;
    startsOn: string; endsOn: string;
    joined: boolean; mine: boolean; seed: boolean;
  }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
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
      const joinedIds = new Set(
        ((participants.data ?? []) as any[])
          .map((row) => row.challenge_id as string));
      let query = await supabase.from('challenges')
        .select('id,title,description,starts_on,ends_on,created_by,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,title,description,starts_on,ends_on,created_by')
          .limit(10000) as typeof query;
      }
      if (cancelled || query.error) return;
      const rows = ((query.data ?? []) as any[]).filter((row) =>
        joinedIds.has(row.id as string)
        || row.created_by === user.id);
      setChallenges(rows.map((row) => ({
        id: row.id as string,
        title: (row.title as string) ?? '',
        description: (row.description as string) ?? '',
        startsOn: row.starts_on as string,
        endsOn: row.ends_on as string,
        joined: joinedIds.has(row.id as string),
        mine: row.created_by === user.id,
        seed: row.is_seed === true,
      })));
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMchhs({ challenges: challenges ?? [] }),
    [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch94-panel" aria-label={text.mchhsT}>
      <h4 className="batch94-title">{text.mchhsT}</h4>
      <p className="batch94-note">
        {text.mchhsS
          .replace('{n}', String(summary.taggedChallenges))
          .replace('{t}', String(summary.myChallenges))
          .replace('{k}', String(summary.kinds))}
        {summary.untagged > 0 && (
          <> · {text.mchhsU.replace(
            '{count}', String(summary.untagged))}</>
        )}
      </p>
      <ul className="batch94-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch94-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.mchhsR
                .replace('{n}', String(row.challenges))
                .replace('{s}', String(row.sharePercent))}
              {row.created > 0 && (
                <> · {text.createdCount.replace(
                  '{count}', String(row.created))}</>
              )}
              {row.joined > 0 && (
                <> · {text.joinedCount.replace(
                  '{count}', String(row.joined))}</>
              )}
              {row.active > 0 && (
                <> · {text.activeCount.replace(
                  '{count}', String(row.active))}</>
              )}
              {row.latestTitle && <> · {row.latestTitle}</>}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch94-note">{text.mchhsN}</p>
    </section>
  );
}
