import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import { listConversations } from '../social/socialApi';
import type { ConversationSummary } from '../social/socialApi';
import {
  summarizeCtrt, summarizeFwt, summarizeHm, summarizePifs,
  type FollowLink, type RankMovement, type TrendDirection,
} from './batch90Tools';

/**
 * Batch unit 90 panels, no migration:
 * 3. My messages this week under my notifications on home.
 * 4. Challenge topic x region rank trend under the meetup
 *    topic x region rank trend in Explore.
 * 5. Participant interest follow summary under the
 *    participant region follow summary in the challenge.
 * 6. My follower weekly trend under my follower month in MY.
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

export function HmPanel({
  onOpenMessages,
}: {
  onOpenMessages?: () => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch90Tools;
  const [conversations, setConversations] = useState<
    ConversationSummary[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await listConversations();
        if (cancelled || !result.available) return;
        setConversations(result.conversations);
      } catch {
        // My conversations unreadable: show nothing rather
        // than a week built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeHm({
    conversations: conversations ?? [],
  }), [conversations]);
  if (conversations === null || summary.quiet) return null;
  return (
    <section className="batch90-panel" aria-label={text.hmT}>
      <h4 className="batch90-title">{text.hmT}</h4>
      <p className="batch90-note">
        {text.hmS
          .replace('{n}', String(summary.active7d))
          .replace('{p}', String(summary.prior7d))
          .replace('{d}', String(summary.direct7d))
          .replace('{g}', String(summary.group7d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unread > 0 && (
          <> · {text.hmUnread.replace(
            '{count}', String(summary.unread))}</>
        )}
        {summary.today > 0 && (
          <> · {text.hmToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.mineLast7d > 0 && (
          <> · {text.hmMine.replace(
            '{count}', String(summary.mineLast7d))}</>
        )}
        {summary.activeDays7d > 0 && (
          <> · {text.hmDays.replace(
            '{count}', String(summary.activeDays7d))}</>
        )}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch90-rows">
          {summary.rows.map((row) => (
            <li key={row.conversationId}>
              <button type="button" className="batch90-row-button"
                onClick={() => onOpenMessages?.()}>
                <strong>{row.title}</strong>
                <span>
                  {row.kind === 'community'
                    ? text.groupChat : text.directChat}
                  {row.unreadCount > 0 && (
                    <> · {text.hmUnread.replace(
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
      <p className="batch90-note">{text.hmN}</p>
    </section>
  );
}

export function CtrtPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch90Tools;
  const [data, setData] = useState<{
    checkins: {
      challengeId: string; userId: string; createdAt: string;
      reviewStatus: string;
    }[];
    cities: Record<string, string>;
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
        const userIds = [...new Set(
          checkins.map((checkin) => checkin.userId).filter(Boolean))];
        const session = await supabase.auth.getSession();
        const myId = session.data.session?.user.id ?? null;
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
        if (!cancelled) setData({ checkins, cities, myCity });
      } catch {
        // Check-in rows unreadable: show nothing rather than
        // a ranking built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(() => summarizeCtrt({
    challenges: challenges ?? [],
    checkins: data?.checkins ?? [],
    cities: data?.cities ?? {},
    myCity: data?.myCity ?? '',
  }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch90-panel" aria-label={text.ctrtT}>
      <h4 className="batch90-title">{text.ctrtT}</h4>
      <p className="batch90-note">
        {text.ctrtS
          .replace('{n}', String(summary.checkins14d))
          .replace('{p}', String(summary.prior14d))
          .replace('{k}', String(summary.pairs))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.ctrtU.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch90-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}|${row.region}`}
            className="batch90-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.topic)} · {row.region}
              {row.mine && <> · {text.myCity}</>}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
            </strong>
            <span>
              {text.ctrtR
                .replace('{n}', String(row.checkins))
                .replace('{p}', String(row.priorScore))
                .replace('{m}', String(row.members))
                .replace('{c}', String(row.challenges))
                .replace('{s}', String(row.sharePercent))}
            </span>
            <span className="batch90-actions">
              {onPickTopic && (
                <button type="button" className="batch90-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenChallenge && row.representativeChallengeId && (
                <button type="button" className="batch90-action"
                  onClick={() => onOpenChallenge(
                    row.representativeChallengeId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch90-note">{text.ctrtN}</p>
    </section>
  );
}

export function PifsPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch90Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId
    ?? null;
  const ids = (participants ?? []).map((p) => p.userId);
  const interests = useDeclaredInterests(ids, myId);
  const links = useMyLinks(ids, myId);
  const summary = useMemo(() => summarizePifs({
    participants: participants ?? [],
    interests: interests ? Object.fromEntries(interests) : {},
    myUserId: myId,
    myInterests: myId ? interests?.get(myId) ?? [] : [],
    links,
  }), [participants, interests, myId, links]);
  if (participants === null || interests === null || links === null
    || summary.quiet) return null;
  return (
    <section className="batch90-panel" aria-label={text.pifsT}>
      <h4 className="batch90-title">{text.pifsT}</h4>
      <p className="batch90-note">
        {text.pifsS
          .replace('{c}', String(summary.connected))
          .replace('{n}', String(summary.participants))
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
      <ul className="batch90-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch90-row-card">
            <strong>
              {row.interest}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.pifsR
                .replace('{n}', String(row.participants))
                .replace('{c}', String(row.connected))
                .replace('{cs}', String(row.connectedSharePercent))
                .replace('{checkins}', String(row.checkins))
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
              {row.completed > 0 && (
                <> · {text.completedCount.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch90-note">{text.pifsN}</p>
    </section>
  );
}

export function FwtPanel() {
  const { copy } = useLocale();
  const text = copy.batch90Tools;
  const [followers, setFollowers] = useState<
    { followerId: string; status: string; createdAt: string }[] | null
  >(null);
  const [followingIds, setFollowingIds] = useState<string[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      const myId = sessionData.session?.user.id ?? null;
      if (!myId) return;
      const [followerRows, followingRows] = await Promise.all([
        supabase.from('follows')
          .select('follower_id,status,created_at')
          .eq('followed_id', myId)
          .limit(10000),
        supabase.from('follows')
          .select('followed_id')
          .eq('follower_id', myId)
          .eq('status', 'active')
          .limit(10000),
      ]);
      if (cancelled || followerRows.error || !followerRows.data) return;
      setFollowers((followerRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })));
      if (!followingRows.error && followingRows.data) {
        setFollowingIds((followingRows.data as any[]).map(
          (row) => row.followed_id ?? ''));
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeFwt({
    followers,
    followingIds,
  }), [followers, followingIds]);
  if (followers === null || summary.quiet) return null;
  const weekLabel = (label: string) => label === 'w0'
    ? text.week0 : label === 'w1' ? text.week1
      : label === 'w2' ? text.week2 : text.week3;
  return (
    <section className="batch90-panel" aria-label={text.fwtT}>
      <h4 className="batch90-title">{text.fwtT}</h4>
      <p className="batch90-note">
        {text.fwtS
          .replace('{n}', String(summary.new28d))
          .replace('{p}', String(summary.prior28d))
          .replace('{t}', String(summary.total))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.today > 0 && (
          <> · {text.fwtToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.mutual28d > 0 && (
          <> · {text.fwtMutual.replace(
            '{count}', String(summary.mutual28d))}</>
        )}
        {summary.pending > 0 && (
          <> · {text.fwtPending.replace(
            '{count}', String(summary.pending))}</>
        )}
        {summary.activeDays28d > 0 && (
          <> · {text.fwtDays.replace(
            '{count}', String(summary.activeDays28d))}</>
        )}
        {summary.busiest && (
          <> · {text.fwtBusiest.replace(
            '{week}', weekLabel(summary.busiest))}</>
        )}
      </p>
      <ul className="batch90-rows">
        {summary.weeks.map((week) => (
          <li key={week.label} className="batch90-row-card">
            <strong>{weekLabel(week.label)}</strong>
            <span>
              {text.fwtWeek
                .replace('{n}', String(week.followers))
                .replace('{m}', String(week.mutual))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch90-note">{text.fwtN}</p>
    </section>
  );
}
