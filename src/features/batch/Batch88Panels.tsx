import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type {
  CheerComment,
} from '../challenges/challengeDetail';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type {
  CommunityPost, EventReview, Group, Meetup,
} from '../meetups/meetupsApi';
import type { AppNotification } from '../notifications/notificationsApi';
import {
  summarizeBcrt, summarizeCrrt, summarizeGtrt, summarizeHn,
  summarizeNwr, summarizeRirt, type NotificationKind,
  type RankMovement, type TrendDirection,
} from './batch88Tools';

/**
 * Batch unit 88 panels, no migration:
 * 1. My notifications this week on the home dashboard.
 * 2. Group topic x region rank trend under the topic x
 *    region trend in Explore.
 * 3. Review interest rank trend under the review region
 *    rank trend in the meetup.
 * 4. Board category rank trend under the board category
 *    ranking in the group.
 * 5. Cheers received rank trend under the cheer ranking
 *    in the challenge.
 * 6. My notification weekly ranking under the weekly
 *    trend in notifications.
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

function kindLabel(
  text: {
    kindLike: string; kindComment: string; kindFollow: string;
    kindMeetup: string; kindChallenge: string; kindOther: string;
  },
  kind: NotificationKind,
): string {
  return kind === 'like' ? text.kindLike
    : kind === 'comment' ? text.kindComment
      : kind === 'follow' ? text.kindFollow
        : kind === 'meetup' ? text.kindMeetup
          : kind === 'challenge' ? text.kindChallenge
            : text.kindOther;
}

export function HnPanel() {
  const { copy } = useLocale();
  const text = copy.batch88Tools;
  const [items, setItems] = useState<{
    id: string; type: string; actorId: string | null;
    read: boolean; createdAt: string;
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
          Date.now() - 14 * 86_400_000).toISOString();
        const query = await supabase.from('notifications')
          .select('id,type,actor_id,read_at,created_at')
          .eq('user_id', user.id)
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1000);
        if (cancelled || query.error) return;
        setItems(((query.data ?? []) as any[]).map((row) => ({
          id: row.id as string,
          type: (row.type as string) ?? '',
          actorId: (row.actor_id as string | null) ?? null,
          read: Boolean(row.read_at),
          createdAt: (row.created_at as string) ?? '',
        })));
      } catch {
        // My notifications unreadable: show nothing rather
        // than a week built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeHn({ notifications: items ?? [] }), [items]);
  if (items === null || summary.quiet) return null;
  return (
    <section className="batch88-panel" aria-label={text.hnT}>
      <h4 className="batch88-title">{text.hnT}</h4>
      <p className="batch88-note">
        {text.hnS
          .replace('{n}', String(summary.total7d))
          .replace('{p}', String(summary.prior7d))
          .replace('{k}', String(summary.kinds7d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unread7d > 0 && (
          <> · {text.hnU.replace(
            '{count}', String(summary.unread7d))}</>
        )}
        {summary.today > 0 && (
          <> · {text.hnToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.actors7d > 0 && (
          <> · {text.hnActors.replace(
            '{count}', String(summary.actors7d))}</>
        )}
      </p>
      <ul className="batch88-rows">
        {summary.rows.map((row) => (
          <li key={row.kind} className="batch88-row-card">
            <strong>
              {kindLabel(text, row.kind)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.hnR
                .replace('{n}', String(row.count7d))
                .replace('{p}', String(row.prior7d))
                .replace('{s}', String(row.sharePercent))}
              {row.unread7d > 0 && (
                <> · {text.hnU.replace(
                  '{count}', String(row.unread7d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch88-note">{text.hnN}</p>
    </section>
  );
}

export function GtrtPanel({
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
  const text = copy.batch88Tools;
  const summary = useMemo(() => summarizeGtrt({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch88-panel" aria-label={text.gtrtT}>
      <h4 className="batch88-title">{text.gtrtT}</h4>
      <p className="batch88-note">
        {text.gtrtS
          .replace('{n}', String(summary.next28d))
          .replace('{p}', String(summary.following28d))
          .replace('{k}', String(summary.pairs))
          .replace('{g}', String(summary.groups))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unplaced > 0 && (
          <> · {text.gtrtU.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch88-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}-${row.region}`}
            className="batch88-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.topic)} · {row.region}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.gtrtR
                .replace('{n}', String(row.next28d))
                .replace('{p}', String(row.priorScore))
                .replace('{g}', String(row.groups))
                .replace('{going}', String(row.going))
                .replace('{o}', String(row.openJoin))
                .replace('{m}', String(row.myGroups))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch88-actions">
              {onPickTopic && (
                <button type="button" className="batch88-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch88-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch88-action"
                  onClick={() => onOpenGroup(
                    row.representativeGroupId)}>
                  {row.representativeGroupName}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch88-note">{text.gtrtN}</p>
    </section>
  );
}

/** Declared interests of the given members. A private
 *  profile's interests stay unknown to others; my own row
 *  still counts for me. */
function useDeclaredInterests(ids: string[], myId: string | null) {
  const [interests, setInterests] = useState<
    Map<string, string[]> | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const unique = [...new Set(key ? key.split(',') : [])];
      if (!supabase || unique.length === 0) return;
      let query = await supabase.from('profiles')
        .select('id,interests,visibility').in('id', unique).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,interests').in('id', unique)
          .limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map = new Map<string, string[]>();
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== myId) continue;
        map.set(row.id as string,
          Array.isArray(row.interests) ? row.interests : []);
      }
      setInterests(map);
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return interests;
}

export function RirtPanel({
  reviews, topicLabel,
}: {
  reviews: EventReview[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch88Tools;
  const myId = (reviews ?? []).find((review) => review.mine)?.userId
    ?? null;
  const interests = useDeclaredInterests(
    (reviews ?? []).map((review) => review.userId), myId);
  const summary = useMemo(() => summarizeRirt({
    reviews: reviews ?? [],
    interests: interests ? Object.fromEntries(interests) : {},
    myInterests: myId ? interests?.get(myId) ?? [] : [],
  }), [reviews, interests, myId]);
  if (reviews === null || interests === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch88-panel" aria-label={text.rirtT}>
      <h4 className="batch88-title">{text.rirtT}</h4>
      <p className="batch88-note">
        {text.rirtS
          .replace('{n}', String(summary.reviews28d))
          .replace('{p}', String(summary.prior28d))
          .replace('{k}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown28d > 0 && (
          <> · {text.rirtU.replace(
            '{count}', String(summary.unknown28d))}</>
        )}
      </p>
      <ul className="batch88-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch88-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.interest)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.rirtR
                .replace('{n}', String(row.reviews28d))
                .replace('{p}', String(row.priorScore))
                .replace('{a}', String(row.authors28d))
                .replace('{avg}', String(row.averageRating))
                .replace('{s}', String(row.sharePercent))}
              {row.positive28d > 0 && (
                <> · {text.rirtPos.replace(
                  '{count}', String(row.positive28d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch88-note">{text.rirtN}</p>
    </section>
  );
}

export function BcrtPanel({
  posts, categoryLabel, onPickCategory, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onPickCategory?: (category: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch88Tools;
  const summary = useMemo(
    () => summarizeBcrt({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch88-panel" aria-label={text.bcrtT}>
      <h4 className="batch88-title">{text.bcrtT}</h4>
      <p className="batch88-note">
        {text.bcrtS
          .replace('{n}', String(summary.posts28d))
          .replace('{p}', String(summary.prior28d))
          .replace('{k}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.announcements28d > 0 && (
          <> · {text.bcrtA.replace(
            '{count}', String(summary.announcements28d))}</>
        )}
      </p>
      <ul className="batch88-rows">
        {summary.rows.map((row) => (
          <li key={row.category} className="batch88-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{categoryLabel(row.category)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.bcrtR
                .replace('{n}', String(row.posts28d))
                .replace('{p}', String(row.priorScore))
                .replace('{a}', String(row.authors28d))
                .replace('{s}', String(row.sharePercent))}
              {row.photoPosts28d > 0 && (
                <> · {text.bcrtPhoto.replace(
                  '{count}', String(row.photoPosts28d))}</>
              )}
              {row.myPosts28d > 0 && (
                <> · {text.bcrtMine.replace(
                  '{count}', String(row.myPosts28d))}</>
              )}
            </span>
            <span className="batch88-actions">
              {onPickCategory && (
                <button type="button" className="batch88-action"
                  onClick={() => onPickCategory(row.category)}>
                  {categoryLabel(row.category)}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch88-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch88-note">{text.bcrtN}</p>
    </section>
  );
}

export function CrrtPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch88Tools;
  const flatCheers = useMemo(
    () => Object.values(cheers).flat(), [cheers]);
  const summary = useMemo(() => summarizeCrrt({
    cheers: flatCheers,
    checkins: checkins ?? [],
  }), [flatCheers, checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch88-panel" aria-label={text.crrtT}>
      <h4 className="batch88-title">{text.crrtT}</h4>
      <p className="batch88-note">
        {text.crrtS
          .replace('{n}', String(summary.cheers14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{m}', String(summary.members14d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.myReceived14d > 0 && (
          <> · {text.crrtMine.replace(
            '{count}', String(summary.myReceived14d))}</>
        )}
      </p>
      <ul className="batch88-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch88-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.displayName || text.member}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myBadge}</>}
            </strong>
            <span>
              {text.crrtR
                .replace('{n}', String(row.received14d))
                .replace('{p}', String(row.priorScore))
                .replace('{c}', String(row.cheeredCheckins14d))
                .replace('{a}', String(row.senders14d))
                .replace('{s}', String(row.sharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch88-note">{text.crrtN}</p>
    </section>
  );
}

export function NwrPanel({
  items,
}: {
  items: AppNotification[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch88Tools;
  const summary = useMemo(() => summarizeNwr({
    notifications: items ?? [],
  }), [items]);
  if (items === null || summary.quiet) return null;
  return (
    <section className="batch88-panel" aria-label={text.nwrT}>
      <h4 className="batch88-title">{text.nwrT}</h4>
      <p className="batch88-note">
        {text.nwrS
          .replace('{n}', String(summary.total7d))
          .replace('{p}', String(summary.prior7d))
          .replace('{k}', String(summary.kinds7d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unread7d > 0 && (
          <> · {text.nwrU.replace(
            '{count}', String(summary.unread7d))}</>
        )}
        {summary.actors7d > 0 && (
          <> · {text.nwrActors.replace(
            '{count}', String(summary.actors7d))}</>
        )}
      </p>
      <ul className="batch88-rows">
        {summary.rows.map((row) => (
          <li key={row.kind} className="batch88-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{kindLabel(text, row.kind)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.nwrR
                .replace('{n}', String(row.count7d))
                .replace('{p}', String(row.priorScore))
                .replace('{a}', String(row.actors7d))
                .replace('{s}', String(row.sharePercent))}
              {row.unread7d > 0 && (
                <> · {text.nwrU.replace(
                  '{count}', String(row.unread7d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch88-note">{text.nwrN}</p>
    </section>
  );
}
