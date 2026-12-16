import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityMember, CommunityPost, EventReview,
} from '../meetups/meetupsApi';
import {
  summarizeChallengeCategoryTrend, summarizeCheerTrend,
  summarizeMemberRegionRank, summarizeMyChallengeMonth,
  summarizePhotoTopicSummary, summarizeReviewTrend,
} from './batch77Tools';

/**
 * Batch unit 77 panels, six units, no migration:
 * 1. Feed photo topic summary under photo authors.
 * 2. Explore challenge category trend under group topic trend.
 * 3. Meetup review trend under review author ranking.
 * 4. Group member region ranking under region ranking.
 * 5. Challenge cheer trend under participant cheers.
 * 6. My challenge month under my meetup month.
 */

function directionLabel(
  text: { trendUp: string; trendDown: string; trendFlat: string;
    trendNew: string },
  direction: 'up' | 'down' | 'flat' | 'new',
): string {
  return direction === 'up' ? text.trendUp
    : direction === 'down' ? text.trendDown
      : direction === 'new' ? text.trendNew : text.trendFlat;
}

function weekLabel(
  text: { weekThis: string; weekAgo1: string; weekAgo2: string;
    weekAgo3: string },
  label: string,
): string {
  return label === 'thisWeek' ? text.weekThis
    : label === 'weeksAgo1' ? text.weekAgo1
      : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
}

export function PhotoTopicSummaryPanel({
  posts, topicLabel, onPickTopic, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch77Tools;
  const summary = useMemo(
    () => summarizePhotoTopicSummary({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch77-panel" aria-label={text.photoTopicTitle}>
      <h4 className="batch77-title">{text.photoTopicTitle}</h4>
      <p className="batch77-note">
        {text.photoTopicSummary
          .replace('{posts}', String(summary.photoPosts))
          .replace('{photos}', String(summary.photos))
          .replace('{topics}', String(summary.topics))}
        {summary.authors > 0 && (
          <> · {text.authorsCount.replace(
            '{count}', String(summary.authors))}</>
        )}
        {summary.recent7d > 0 && (
          <> · {text.photoTopicRecent.replace(
            '{count}', String(summary.recent7d))}</>
        )}
        {summary.untopiced > 0 && (
          <> · {text.photoTopicUntopiced.replace(
            '{count}', String(summary.untopiced))}</>
        )}
      </p>
      <ul className="batch77-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch77-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{row.sharePercent}%
            </strong>
            <span>
              {text.photoTopicRow
                .replace('{posts}', String(row.photoPosts))
                .replace('{photos}', String(row.photos))
                .replace('{reactions}', String(row.reactions))}
              {row.authors > 0 && (
                <> · {text.authorsCount.replace(
                  '{count}', String(row.authors))}</>
              )}
              {row.recent7d > 0 && (
                <> · {text.photoTopicRecent.replace(
                  '{count}', String(row.recent7d))}</>
              )}
              {row.multiPhoto > 0 && (
                <> · {text.photoTopicMulti.replace(
                  '{count}', String(row.multiPhoto))}</>
              )}
            </span>
            <span className="batch77-actions">
              {onPickTopic && (
                <button type="button" className="batch77-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch77-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {row.latestAuthor
                    ? text.photoTopicLatestBy.replace(
                      '{name}', row.latestAuthor)
                    : text.photoTopicLatest}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch77-note">{text.photoTopicNote}</p>
    </section>
  );
}

export function ChallengeCategoryTrendPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch77Tools;
  const summary = useMemo(() => summarizeChallengeCategoryTrend({
    challenges: challenges ?? [],
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch77-panel"
      aria-label={text.challengeTrendTitle}>
      <h4 className="batch77-title">{text.challengeTrendTitle}</h4>
      <p className="batch77-note">
        {text.challengeTrendSummary
          .replace('{active}', String(summary.active))
          .replace('{topics}', String(summary.topics))
          .replace('{next}', String(summary.next28d))
          .replace('{following}', String(summary.following28d))}
        {summary.joined > 0 && (
          <> · {text.challengeTrendJoined.replace(
            '{count}', String(summary.joined))}</>
        )}
      </p>
      <ul className="batch77-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch77-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.challengeTrendRow
                .replace('{active}', String(row.active))
                .replace('{next}', String(row.next28d))
                .replace('{following}', String(row.following28d))}
              {row.participants > 0 && (
                <> · {text.participantsCount.replace(
                  '{count}', String(row.participants))}</>
              )}
              {row.ending28d > 0 && (
                <> · {text.challengeTrendEnding.replace(
                  '{count}', String(row.ending28d))}</>
              )}
              {row.joined > 0 && (
                <> · {text.challengeTrendJoined.replace(
                  '{count}', String(row.joined))}</>
              )}
            </span>
            <span className="batch77-actions">
              {onPickTopic && (
                <button type="button" className="batch77-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenChallenge && row.representativeId && (
                <button type="button" className="batch77-action"
                  onClick={() => onOpenChallenge(row.representativeId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch77-note">{text.challengeTrendNote}</p>
    </section>
  );
}

export function ReviewTrendPanel({
  reviews,
}: {
  reviews: EventReview[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch77Tools;
  const summary = useMemo(
    () => summarizeReviewTrend({ reviews: reviews ?? [] }), [reviews]);
  if (reviews === null || summary.quiet) return null;
  return (
    <section className="batch77-panel" aria-label={text.reviewTrendTitle}>
      <h4 className="batch77-title">{text.reviewTrendTitle}</h4>
      <p className="batch77-note">
        {text.reviewTrendSummary
          .replace('{reviews}', String(summary.reviews28d))
          .replace('{average}', String(summary.averageRating28d))
          .replace('{positive}', String(summary.positiveSharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.priorReviews28d > 0 && (
          <> · {text.reviewTrendPrior
            .replace('{count}', String(summary.priorReviews28d))
            .replace('{average}', String(summary.priorAverageRating))}</>
        )}
        {summary.authors28d > 0 && (
          <> · {text.authorsCount.replace(
            '{count}', String(summary.authors28d))}</>
        )}
        {summary.textReviews28d > 0 && (
          <> · {text.reviewTrendText.replace(
            '{count}', String(summary.textReviews28d))}</>
        )}
      </p>
      <ul className="batch77-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.reviewTrendWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{reviews}', String(week.reviews))
              .replace('{average}', String(week.averageRating))
              .replace('{positive}', String(week.positive))}
            {week.authors > 0 && (
              <> · {text.authorsCount.replace(
                '{count}', String(week.authors))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch77-note">{text.reviewTrendNote}</p>
    </section>
  );
}

export function MemberRegionRankPanel({
  members, posts,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch77Tools;
  const summary = useMemo(() => summarizeMemberRegionRank({
    members: members ?? [],
    posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) return null;
  return (
    <section className="batch77-panel" aria-label={text.regionRankTitle}>
      <h4 className="batch77-title">{text.regionRankTitle}</h4>
      <p className="batch77-note">
        {text.regionRankSummary
          .replace('{known}', String(summary.known))
          .replace('{members}', String(summary.members))
          .replace('{regions}', String(summary.regions))}
        {summary.unknown > 0 && (
          <> · {text.regionRankUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.activeAuthors28d > 0 && (
          <> · {text.regionRankActive.replace(
            '{count}', String(summary.activeAuthors28d))}</>
        )}
      </p>
      <ul className="batch77-rows">
        {summary.rows.map((row, index) => (
          <li key={row.region} className="batch77-row-card">
            <strong>
              {index + 1}. {row.region}
              {' · '}{row.sharePercent}%
              {row.mine && <> · {text.regionRankMine}</>}
            </strong>
            <span>
              {text.regionRankRow
                .replace('{members}', String(row.members))
                .replace('{active}', String(row.activeAuthors28d))
                .replace('{posts}', String(row.boardPosts28d))}
              {row.newMembers28d > 0 && (
                <> · {text.regionRankNew.replace(
                  '{count}', String(row.newMembers28d))}</>
              )}
              {row.managers > 0 && (
                <> · {text.regionRankManagers.replace(
                  '{count}', String(row.managers))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch77-note">{text.regionRankNote}</p>
    </section>
  );
}

export function CheerTrendPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch77Tools;
  const flatCheers = useMemo(
    () => Object.values(cheers).flat(), [cheers]);
  const summary = useMemo(() => summarizeCheerTrend({
    cheers: flatCheers,
    checkins: checkins ?? [],
  }), [flatCheers, checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch77-panel" aria-label={text.cheerTrendTitle}>
      <h4 className="batch77-title">{text.cheerTrendTitle}</h4>
      <p className="batch77-note">
        {text.cheerTrendSummary
          .replace('{cheers}', String(summary.cheers28d))
          .replace('{coverage}', String(summary.coveragePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.priorCheers28d > 0 && (
          <> · {text.cheerTrendPrior.replace(
            '{count}', String(summary.priorCheers28d))}</>
        )}
        {summary.authors28d > 0 && (
          <> · {text.authorsCount.replace(
            '{count}', String(summary.authors28d))}</>
        )}
        {summary.cheeredCheckins28d > 0 && (
          <> · {text.cheerTrendCheered.replace(
            '{count}', String(summary.cheeredCheckins28d))}</>
        )}
        {summary.myCheers28d > 0 && (
          <> · {text.cheerTrendMine.replace(
            '{count}', String(summary.myCheers28d))}</>
        )}
        {summary.cheersForMe28d > 0 && (
          <> · {text.cheerTrendForMe.replace(
            '{count}', String(summary.cheersForMe28d))}</>
        )}
      </p>
      <ul className="batch77-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.cheerTrendWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{cheers}', String(week.cheers))
              .replace('{checkins}', String(week.cheeredCheckins))}
            {week.authors > 0 && (
              <> · {text.authorsCount.replace(
                '{count}', String(week.authors))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch77-note">{text.cheerTrendNote}</p>
    </section>
  );
}

export function MyChallengeMonthPanel({
  topicLabel,
}: {
  topicLabel: (topic: string) => string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch77Tools;
  const [data, setData] = useState<{
    challenges: {
      id: string; title: string; topic: string;
      startsOn: string; endsOn: string; totalDays: number;
      seed: boolean;
    }[];
    checkins: {
      id: string; challengeId: string; createdAt: string;
      checkinDate: string; photoUrl: string | null;
      reviewStatus: string;
    }[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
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
        const ids = [...new Set(
          ((participants.data ?? []) as any[])
            .map((row) => row.challenge_id as string)
            .filter(Boolean))];
        let checkinQuery = await supabase.from('challenge_checkins')
          .select(
            'id,challenge_id,checkin_date,photo_path,created_at,review_status')
          .eq('user_id', user.id)
          .limit(10000);
        if (checkinQuery.error) {
          checkinQuery = await supabase.from('challenge_checkins')
            .select('id,challenge_id,checkin_date,photo_path,created_at')
            .eq('user_id', user.id)
            .limit(10000) as typeof checkinQuery;
        }
        if (cancelled || checkinQuery.error) return;
        let challenges: {
          id: string; title: string; topic: string;
          startsOn: string; endsOn: string; totalDays: number;
          seed: boolean;
        }[] = [];
        if (ids.length > 0) {
          let query = await supabase.from('challenges')
            .select('id,title,topic,starts_on,ends_on,is_seed')
            .in('id', ids)
            .limit(10000);
          if (query.error) {
            query = await supabase.from('challenges')
              .select('id,title,topic,starts_on,ends_on')
              .in('id', ids)
              .limit(10000) as typeof query;
          }
          if (cancelled || query.error) return;
          challenges = ((query.data ?? []) as any[]).map((row) => {
            const starts = new Date(row.starts_on as string).getTime();
            const ends = new Date(row.ends_on as string).getTime();
            return {
              id: row.id as string,
              title: (row.title as string) ?? '',
              topic: (row.topic as string) ?? '',
              startsOn: row.starts_on as string,
              endsOn: row.ends_on as string,
              totalDays: Math.max(
                1, Math.round((ends - starts) / 86_400_000) + 1),
              seed: row.is_seed === true,
            };
          });
        }
        if (cancelled) return;
        setData({
          challenges,
          checkins: ((checkinQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            challengeId: row.challenge_id as string,
            createdAt: (row.created_at as string) ?? '',
            checkinDate: (row.checkin_date as string) ?? '',
            photoUrl: (row.photo_path as string) ?? null,
            reviewStatus: (row.review_status as string) ?? '',
          })),
        });
      } catch {
        // My challenge rows unreadable: show nothing rather than
        // a month summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMyChallengeMonth({
    challenges: data?.challenges ?? null,
    checkins: data?.checkins ?? null,
  }), [data]);
  if (data === null || summary.quiet) return null;
  const dateLabel = (value: string) => new Intl.DateTimeFormat(
    locale === 'ko' ? 'ko-KR' : 'en-US',
    { month: 'short', day: 'numeric' },
  ).format(new Date(value));
  return (
    <section className="batch77-panel"
      aria-label={text.myChallengeMonthTitle}>
      <h4 className="batch77-title">{text.myChallengeMonthTitle}</h4>
      <p className="batch77-note">
        {text.myChallengeMonthSummary
          .replace('{checkins}', String(summary.checkinsMonth))
          .replace('{prior}', String(summary.priorCheckins))
          .replace('{challenges}', String(summary.challenges))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.active > 0 && (
          <> · {text.myChallengeMonthActive.replace(
            '{count}', String(summary.active))}</>
        )}
        {summary.starting > 0 && (
          <> · {text.myChallengeMonthStarting.replace(
            '{count}', String(summary.starting))}</>
        )}
        {summary.ending > 0 && (
          <> · {text.myChallengeMonthEnding.replace(
            '{count}', String(summary.ending))}</>
        )}
        {summary.completed > 0 && (
          <> · {text.myChallengeMonthCompleted.replace(
            '{count}', String(summary.completed))}</>
        )}
        {summary.activeDays > 0 && (
          <> · {text.myChallengeMonthDays.replace(
            '{count}', String(summary.activeDays))}</>
        )}
        {summary.photoCheckins > 0 && (
          <> · {text.myChallengeMonthPhotos.replace(
            '{count}', String(summary.photoCheckins))}</>
        )}
      </p>
      <ul className="batch77-lines">
        {summary.rows.map((row) => (
          <li key={row.id}>
            {row.title}
            {row.topic && <> · {topicLabel(row.topic)}</>}
            {' · '}{dateLabel(row.startsOn)}–{dateLabel(row.endsOn)}
            {' · '}{text.myChallengeMonthRow
              .replace('{checkins}', String(row.checkinsMonth))
              .replace('{progress}', String(row.progress))}
            {row.completed && <> · {text.completedBadge}</>}
            {!row.completed && row.active && (
              <> · {text.myChallengeMonthRowActive}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch77-note">{text.myChallengeMonthNote}</p>
    </section>
  );
}
