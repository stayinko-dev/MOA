import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityPost, EventReview, Group, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeBoardHashtagTrend,
  summarizeChallengeCategoryRegionRank,
  summarizeMyInterestMonth, summarizeMyMeetupWeeklyTrend,
  summarizeParticipantInterestRankTrend,
  summarizeReviewInterestSummary,
  type MyMeetupWeekLabel, type RankMovement,
  type TrendDirection,
} from './batch84Tools';

/**
 * Batch unit 84 panels, six units, no migration:
 * 1. Home my-interest month under my-interest week.
 * 2. Explore challenge category x region ranking under
 *    category x region trend.
 * 3. Meetup review interest summary under review follow.
 * 4. Group board hashtag trend under hashtag ranking.
 * 5. Challenge participant interest rank trend under
 *    participant interest trend.
 * 6. My meetup weekly trend under my meetup week.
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

/** Declared interests for the given members. A private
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

export function MyInterestMonthPanel({
  interests, posts, meetups, challenges, groups, topicLabel,
  onPickTopic, onOpenMeetup,
}: {
  interests: string[] | null;
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch84Tools;
  const summary = useMemo(() => summarizeMyInterestMonth({
    interests: interests ?? [],
    posts: posts ?? [],
    meetups: meetups ?? [],
    challenges: challenges ?? [],
    groups: groups ?? [],
  }), [interests, posts, meetups, challenges, groups]);
  if (interests === null || posts === null || meetups === null
    || challenges === null || groups === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch84-panel"
      aria-label={text.interestMonthTitle}>
      <h4 className="batch84-title">{text.interestMonthTitle}</h4>
      <p className="batch84-note">
        {text.interestMonthSummary
          .replace('{active}', String(summary.activeInterests))
          .replace('{interests}', String(summary.interests))
          .replace('{posts}', String(summary.posts))
          .replace('{prior}', String(summary.priorPosts))}
        {summary.meetups > 0 && (
          <> · {text.interestMonthMeetups.replace(
            '{count}', String(summary.meetups))}</>
        )}
        {summary.challenges > 0 && (
          <> · {text.interestMonthChallenges.replace(
            '{count}', String(summary.challenges))}</>
        )}
        {summary.groups > 0 && (
          <> · {text.groupsCount.replace(
            '{count}', String(summary.groups))}</>
        )}
      </p>
      <ul className="batch84-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch84-row-card">
            <strong>
              {topicLabel(row.interest)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.interestMonthRow
                .replace('{posts}', String(row.posts))
                .replace('{prior}', String(row.priorPosts))
                .replace('{reactions}', String(row.reactions))}
              {row.authors > 0 && (
                <> · {text.authorsCount.replace(
                  '{count}', String(row.authors))}</>
              )}
              {row.meetups > 0 && (
                <> · {text.interestMonthRowMeetups.replace(
                  '{count}', String(row.meetups))}</>
              )}
              {row.going > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.going))}</>
              )}
              {row.challenges > 0 && (
                <> · {text.interestMonthChallenges.replace(
                  '{count}', String(row.challenges))}</>
              )}
              {row.groups > 0 && (
                <> · {text.groupsCount.replace(
                  '{count}', String(row.groups))}</>
              )}
            </span>
            <span className="batch84-actions">
              {onPickTopic && (
                <button type="button" className="batch84-action"
                  onClick={() => onPickTopic(row.interest)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenMeetup && row.nextMeetupId && (
                <button type="button" className="batch84-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextMeetupTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch84-note">{text.interestMonthNote}</p>
    </section>
  );
}

export function ChallengeCategoryRegionRankPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch84Tools;
  const [data, setData] = useState<{
    participants: {
      challengeId: string; userId: string; joinedAt: string;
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
      const supabase = getSupabaseClient();
      const challengeIds = key ? key.split(',') : [];
      if (!supabase || challengeIds.length === 0) return;
      const participantRows = await supabase
        .from('challenge_participants')
        .select('challenge_id,user_id,joined_at')
        .in('challenge_id', challengeIds)
        .limit(10000);
      if (cancelled || participantRows.error) return;
      const participants = ((participantRows.data ?? []) as any[])
        .map((row) => ({
          challengeId: row.challenge_id as string,
          userId: row.user_id as string,
          joinedAt: (row.joined_at as string | null) ?? '',
        }));
      const userIds = [...new Set(
        participants.map((participant) => participant.userId))];
      const session = await supabase.auth.getSession();
      const myId = session.data.session?.user.id ?? null;
      const cities: Record<string, string> = {};
      let myCity = '';
      if (userIds.length > 0) {
        let query = await supabase.from('profiles')
          .select('id,city,visibility').in('id', userIds).limit(10000);
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,city').in('id', userIds).limit(10000) as typeof query;
        }
        if (cancelled || query.error) return;
        for (const row of (query.data ?? []) as any[]) {
          if (row.id === myId) myCity = (row.city as string) ?? '';
          if (row.visibility === 'private' && row.id !== myId) continue;
          cities[row.id as string] = (row.city as string | null) ?? '';
        }
      }
      if (!cancelled) setData({ participants, cities, myCity });
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(
    () => summarizeChallengeCategoryRegionRank({
      challenges: challenges ?? [],
      participants: data?.participants ?? [],
      cities: data?.cities ?? {},
      myCity: data?.myCity ?? '',
    }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) return null;
  return (
    <section className="batch84-panel"
      aria-label={text.challengeCategoryRegionTitle}>
      <h4 className="batch84-title">
        {text.challengeCategoryRegionTitle}
      </h4>
      <p className="batch84-note">
        {text.challengeCategoryRegionSummary
          .replace('{joins}', String(summary.joins))
          .replace('{prior}', String(summary.priorJoins))
          .replace('{pairs}', String(summary.pairs))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.unknownDatesCount.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch84-rows">
        {summary.rows.map((row) => (
          <li key={`${row.category}-${row.region}`}
            className="batch84-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.category)} · {row.region}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.challengeCategoryRegionRow
                .replace('{joins}', String(row.joins))
                .replace('{prior}', String(row.priorJoins))
                .replace('{members}', String(row.members))
                .replace('{challenges}', String(row.challenges))
                .replace('{share}', String(row.sharePercent))}
            </span>
            <span className="batch84-actions">
              {onPickTopic && (
                <button type="button" className="batch84-action"
                  onClick={() => onPickTopic(row.category)}>
                  {topicLabel(row.category)}
                </button>
              )}
              {onOpenChallenge && row.representativeChallengeId && (
                <button type="button" className="batch84-action"
                  onClick={() => onOpenChallenge(
                    row.representativeChallengeId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch84-note">
        {text.challengeCategoryRegionNote}
      </p>
    </section>
  );
}

export function ReviewInterestSummaryPanel({
  reviews, topicLabel,
}: {
  reviews: EventReview[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch84Tools;
  const myId = (reviews ?? []).find((review) => review.mine)?.userId
    ?? null;
  const interests = useDeclaredInterests(
    (reviews ?? []).map((review) => review.userId), myId);
  const summary = useMemo(() => summarizeReviewInterestSummary({
    reviews: reviews ?? [],
    interests: interests ? Object.fromEntries(interests) : {},
    myInterests: myId ? interests?.get(myId) ?? [] : [],
  }), [reviews, interests, myId]);
  if (reviews === null || interests === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch84-panel"
      aria-label={text.reviewInterestTitle}>
      <h4 className="batch84-title">{text.reviewInterestTitle}</h4>
      <p className="batch84-note">
        {text.reviewInterestSummary
          .replace('{reviews}', String(summary.reviews))
          .replace('{authors}', String(summary.authors))
          .replace('{kinds}', String(summary.kinds))
          .replace('{average}', String(summary.averageRating))}
        {summary.unknownReviews > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknownReviews))}</>
        )}
      </p>
      <ul className="batch84-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch84-row-card">
            <strong>
              {topicLabel(row.interest)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.reviewInterestRow
                .replace('{reviews}', String(row.reviews))
                .replace('{authors}', String(row.authors))
                .replace('{average}', String(row.averageRating))
                .replace('{share}', String(row.sharePercent))}
              {row.positive > 0 && (
                <> · {text.reviewInterestPositive.replace(
                  '{count}', String(row.positive))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch84-note">{text.reviewInterestNote}</p>
    </section>
  );
}

export function BoardHashtagTrendPanel({
  posts, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch84Tools;
  const summary = useMemo(() => summarizeBoardHashtagTrend({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch84-panel"
      aria-label={text.boardHashtagTrendTitle}>
      <h4 className="batch84-title">{text.boardHashtagTrendTitle}</h4>
      <p className="batch84-note">
        {text.boardHashtagTrendSummary
          .replace('{recent}', String(summary.taggedRecent))
          .replace('{prior}', String(summary.taggedPrior))
          .replace('{kinds}', String(summary.kinds))
          .replace('{authors}', String(summary.authors))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch84-rows">
        {summary.rows.map((row) => (
          <li key={row.tag}>
            <button type="button" className="batch84-row-button"
              onClick={() => onOpenPost?.(row.latestPostId)}>
              <strong>
                #{row.tag}
                {' · '}{directionLabel(text, row.direction)}
              </strong>
              <span>
                {text.boardHashtagTrendRow
                  .replace('{recent}', String(row.recent))
                  .replace('{prior}', String(row.prior))
                  .replace('{authors}', String(row.authors))
                  .replace('{share}', String(row.sharePercent))}
                {row.photoPosts > 0 && (
                  <> · {text.boardHashtagTrendPhoto.replace(
                    '{count}', String(row.photoPosts))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch84-note">{text.boardHashtagTrendNote}</p>
    </section>
  );
}

export function ParticipantInterestRankTrendPanel({
  participants, checkins, topicLabel,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch84Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId ?? null;
  const interests = useDeclaredInterests(
    (participants ?? []).map((p) => p.userId), myId);
  const summary = useMemo(
    () => summarizeParticipantInterestRankTrend({
      participants: participants ?? [],
      interests: interests ? Object.fromEntries(interests) : {},
      checkins: checkins ?? [],
    }), [participants, interests, checkins]);
  if (participants === null || checkins === null
    || interests === null || summary.quiet) return null;
  return (
    <section className="batch84-panel"
      aria-label={text.participantInterestRankTrendTitle}>
      <h4 className="batch84-title">
        {text.participantInterestRankTrendTitle}
      </h4>
      <p className="batch84-note">
        {text.participantInterestRankTrendSummary
          .replace('{checkins}', String(summary.checkins))
          .replace('{prior}', String(summary.priorCheckins))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch84-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch84-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.interest)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.participantInterestRankTrendRow
                .replace('{participants}', String(row.participants))
                .replace('{checkins}', String(row.checkins))
                .replace('{prior}', String(row.priorCheckins))
                .replace('{active}', String(row.active))
                .replace('{progress}', String(row.averageProgress))
                .replace('{share}', String(row.sharePercent))}
              {row.completed > 0 && (
                <> · {text.participantInterestRankTrendCompleted
                  .replace('{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch84-note">
        {text.participantInterestRankTrendNote}
      </p>
    </section>
  );
}

export function MyMeetupWeeklyTrendPanel() {
  const { copy } = useLocale();
  const text = copy.batch84Tools;
  const [meetups, setMeetups] = useState<{
    id: string; title: string; communityId: string;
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
      const since = new Date(Date.now() - 56 * 86_400_000).toISOString();
      const until = new Date(Date.now() + 28 * 86_400_000).toISOString();
      let query = await supabase.from('community_events')
        .select('id,community_id,title,starts_at,created_by,is_seed')
        .gte('starts_at', since)
        .lt('starts_at', until)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,title,starts_at,created_by')
          .gte('starts_at', since)
          .lt('starts_at', until)
          .limit(10000) as typeof query;
      }
      if (cancelled || query.error) return;
      const rows = ((query.data ?? []) as any[]).filter((row) =>
        statusByEvent.has(row.id as string)
        || row.created_by === user.id);
      setMeetups(rows.map((row) => ({
        id: row.id as string,
        title: (row.title as string) ?? '',
        communityId: row.community_id as string,
        startsAt: row.starts_at as string,
        myStatus: statusByEvent.get(row.id as string) ?? '',
        hosting: row.created_by === user.id,
        seed: row.is_seed === true,
      })));
    })();
    return () => { cancelled = true; };
  }, []);

  const summary = useMemo(
    () => summarizeMyMeetupWeeklyTrend({ meetups }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  const weekLabel = (label: MyMeetupWeekLabel) =>
    label === 'thisWeek' ? text.weekThis
      : label === 'weeksAgo1' ? text.weekAgo1
        : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
  return (
    <section className="batch84-panel"
      aria-label={text.myMeetupWeekTrendTitle}>
      <h4 className="batch84-title">{text.myMeetupWeekTrendTitle}</h4>
      <p className="batch84-note">
        {text.myMeetupWeekTrendSummary
          .replace('{going}', String(summary.going28d))
          .replace('{prior}', String(summary.priorGoing28d))
          .replace('{groups}', String(summary.groups28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.hosting28d > 0 && (
          <> · {text.myMeetupWeekTrendHosting.replace(
            '{count}', String(summary.hosting28d))}</>
        )}
        {summary.weekend28d > 0 && (
          <> · {text.myMeetupWeekTrendWeekend.replace(
            '{count}', String(summary.weekend28d))}</>
        )}
        {summary.upcoming7d > 0 && (
          <> · {text.myMeetupWeekTrendUpcoming.replace(
            '{count}', String(summary.upcoming7d))}</>
        )}
        {summary.waitlistedUpcoming > 0 && (
          <> · {text.myMeetupWeekTrendWaitlisted.replace(
            '{count}', String(summary.waitlistedUpcoming))}</>
        )}
        {summary.bestWeek && (
          <> · {text.myMeetupWeekTrendBest.replace(
            '{week}', weekLabel(summary.bestWeek))}</>
        )}
        {summary.nextMeetupTitle && (
          <> · {text.myMeetupWeekTrendNext.replace(
            '{title}', summary.nextMeetupTitle)}</>
        )}
      </p>
      <ul className="batch84-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {weekLabel(week.label)}
            {' · '}{text.myMeetupWeekTrendRow
              .replace('{going}', String(week.going))
              .replace('{groups}', String(week.groups))}
            {week.hosting > 0 && (
              <> · {text.myMeetupWeekTrendHosting.replace(
                '{count}', String(week.hosting))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch84-note">{text.myMeetupWeekTrendNote}</p>
    </section>
  );
}
