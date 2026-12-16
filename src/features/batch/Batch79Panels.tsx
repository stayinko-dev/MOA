import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import { regionOfLocation } from '../explore/exploreBrowse';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityMember, CommunityPost, EventReview, Group, Meetup,
} from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  summarizeCommentTopics, summarizeGroupRegionTrend,
  summarizeMemberInterestTrend, summarizeMyCommentMonth,
  summarizeParticipantInterestTrend, summarizeReviewRegionTrend,
} from './batch79Tools';

/**
 * Batch unit 79 panels, six units, no migration:
 * 1. Feed comment topics under photo topics.
 * 2. Explore group region trend under region x category.
 * 3. Review region trend under review trend.
 * 4. Member interest trend under member region ranking.
 * 5. Participant interest trend under participant region trend.
 * 6. My comment month under my comment week.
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

/** Declared cities for the given members. A private profile's
 *  city stays unknown to others; my own row still counts. */
function useDeclaredCities(ids: string[], myId: string | null) {
  const [cities, setCities] = useState<Map<string, string> | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const unique = [...new Set(key ? key.split(',') : [])];
      if (!supabase || unique.length === 0) return;
      let query = await supabase.from('profiles')
        .select('id,city,visibility').in('id', unique).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', unique).limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map = new Map<string, string>();
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== myId) continue;
        map.set(row.id as string, (row.city as string | null) ?? '');
      }
      setCities(map);
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return cities;
}

/** Declared interests for the given members, same privacy rule. */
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

export function CommentTopicSummaryPanel({
  posts, topicLabel, onPickTopic, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch79Tools;
  const summary = useMemo(
    () => summarizeCommentTopics({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch79-panel"
      aria-label={text.commentTopicTitle}>
      <h4 className="batch79-title">{text.commentTopicTitle}</h4>
      <p className="batch79-note">
        {text.commentTopicSummary
          .replace('{comments}', String(summary.comments))
          .replace('{posts}', String(summary.posts))
          .replace('{kinds}', String(summary.kinds))}
        {summary.untopicedComments > 0 && (
          <> · {text.commentTopicUntopiced.replace(
            '{count}', String(summary.untopicedComments))}</>
        )}
      </p>
      <ul className="batch79-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch79-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{row.sharePercent}%
            </strong>
            <span>
              {text.commentTopicRow
                .replace('{comments}', String(row.comments))
                .replace('{posts}', String(row.posts))
                .replace('{authors}', String(row.authors))
                .replace('{average}', String(row.averagePerPost))}
              {row.recent7dComments > 0 && (
                <> · {text.commentTopicRecent.replace(
                  '{count}', String(row.recent7dComments))}</>
              )}
            </span>
            <span className="batch79-actions">
              {onPickTopic && (
                <button type="button" className="batch79-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenPost && row.representativePostId && (
                <button type="button" className="batch79-action"
                  onClick={() => onOpenPost(row.representativePostId)}>
                  {text.openMostCommented}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch79-note">{text.commentTopicNote}</p>
    </section>
  );
}

export function GroupRegionTrendPanel({
  groups, meetups, onPickRegion, onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  onPickRegion?: (region: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch79Tools;
  const summary = useMemo(() => summarizeGroupRegionTrend({
    groups: groups ?? [],
    meetups: (meetups ?? []).map((meetup) => ({
      ...meetup,
      region: regionOfLocation(meetup.location),
    })),
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) return null;
  return (
    <section className="batch79-panel"
      aria-label={text.groupRegionTrendTitle}>
      <h4 className="batch79-title">{text.groupRegionTrendTitle}</h4>
      <p className="batch79-note">
        {text.groupRegionTrendSummary
          .replace('{placed}', String(summary.placedGroups))
          .replace('{groups}', String(summary.groups))
          .replace('{next}', String(summary.meetupsNext))
          .replace('{following}', String(summary.meetupsFollowing))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unplacedGroups > 0 && (
          <> · {text.groupRegionTrendUnplaced.replace(
            '{count}', String(summary.unplacedGroups))}</>
        )}
      </p>
      <ul className="batch79-rows">
        {summary.rows.map((row, index) => (
          <li key={row.region} className="batch79-row-card">
            <strong>
              {index + 1}. {row.region}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.groupRegionTrendRow
                .replace('{groupsNext}', String(row.groupsNext))
                .replace('{next}', String(row.meetupsNext))
                .replace(
                  '{groupsFollowing}', String(row.groupsFollowing))
                .replace('{following}', String(row.meetupsFollowing))}
              {row.goingNext > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.goingNext))}</>
              )}
            </span>
            <span className="batch79-actions">
              {onPickRegion && (
                <button type="button" className="batch79-action"
                  onClick={() => onPickRegion(row.region)}>
                  {text.openRegion}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch79-action"
                  onClick={() => onOpenGroup(row.representativeGroupId)}>
                  {row.representativeGroupName || text.openGroup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch79-note">{text.groupRegionTrendNote}</p>
    </section>
  );
}

export function ReviewRegionTrendPanel({
  reviews,
}: {
  reviews: EventReview[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch79Tools;
  const myId = (reviews ?? []).find((review) => review.mine)?.userId
    ?? null;
  const cities = useDeclaredCities(
    (reviews ?? []).map((review) => review.userId), myId);
  const summary = useMemo(() => summarizeReviewRegionTrend({
    reviews: reviews ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
  }), [reviews, cities]);
  if (reviews === null || cities === null || summary.quiet) return null;
  return (
    <section className="batch79-panel"
      aria-label={text.reviewRegionTrendTitle}>
      <h4 className="batch79-title">{text.reviewRegionTrendTitle}</h4>
      <p className="batch79-note">
        {text.reviewRegionTrendSummary
          .replace('{recent}', String(summary.recent))
          .replace('{prior}', String(summary.prior))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch79-rows">
        {summary.rows.map((row, index) => (
          <li key={row.city} className="batch79-row-card">
            <strong>
              {index + 1}. {row.city}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.reviewRegionTrendRow
                .replace('{recent}', String(row.recent))
                .replace('{recentShare}', String(row.recentSharePercent))
                .replace('{prior}', String(row.prior))
                .replace('{priorShare}', String(row.priorSharePercent))
                .replace('{average}', String(row.averageRating))}
              {row.positive > 0 && (
                <> · {text.reviewRegionTrendPositive.replace(
                  '{count}', String(row.positive))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch79-note">{text.reviewRegionTrendNote}</p>
    </section>
  );
}

export function MemberInterestTrendPanel({
  members, posts, topicLabel,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch79Tools;
  const summary = useMemo(() => summarizeMemberInterestTrend({
    members: members ?? [],
    posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) return null;
  return (
    <section className="batch79-panel"
      aria-label={text.memberInterestTrendTitle}>
      <h4 className="batch79-title">
        {text.memberInterestTrendTitle}
      </h4>
      <p className="batch79-note">
        {text.memberInterestTrendSummary
          .replace('{recent}', String(summary.recentMembers))
          .replace('{earlier}', String(summary.earlierMembers))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownJoinDate > 0 && (
          <> · {text.unknownJoinDate.replace(
            '{count}', String(summary.unknownJoinDate))}</>
        )}
      </p>
      <ul className="batch79-rows">
        {summary.rows.map((row, index) => (
          <li key={row.interest} className="batch79-row-card">
            <strong>
              {index + 1}. {topicLabel(row.interest)}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.memberInterestTrendRow
                .replace('{recent}', String(row.recentMembers))
                .replace('{recentShare}', String(row.recentSharePercent))
                .replace('{earlier}', String(row.earlierMembers))
                .replace(
                  '{earlierShare}', String(row.earlierSharePercent))}
              {row.activeAuthors28d > 0 && (
                <> · {text.memberInterestTrendActive.replace(
                  '{count}', String(row.activeAuthors28d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch79-note">{text.memberInterestTrendNote}</p>
    </section>
  );
}

export function ParticipantInterestTrendPanel({
  participants, checkins, topicLabel,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch79Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId ?? null;
  const interests = useDeclaredInterests(
    (participants ?? []).map((p) => p.userId), myId);
  const summary = useMemo(() => summarizeParticipantInterestTrend({
    participants: participants ?? [],
    interests: interests ? Object.fromEntries(interests) : {},
    checkins: checkins ?? [],
  }), [participants, interests, checkins]);
  if (participants === null || checkins === null
    || interests === null || summary.quiet) return null;
  return (
    <section className="batch79-panel"
      aria-label={text.participantInterestTrendTitle}>
      <h4 className="batch79-title">
        {text.participantInterestTrendTitle}
      </h4>
      <p className="batch79-note">
        {text.participantInterestTrendSummary
          .replace('{recent}', String(summary.checkinsRecent))
          .replace('{prior}', String(summary.checkinsPrior))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch79-rows">
        {summary.rows.map((row, index) => (
          <li key={row.interest} className="batch79-row-card">
            <strong>
              {index + 1}. {topicLabel(row.interest)}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.participantInterestTrendRow
                .replace('{participants}', String(row.participants))
                .replace('{recent}', String(row.checkinsRecent))
                .replace('{prior}', String(row.checkinsPrior))
                .replace('{active}', String(row.activeRecent))
                .replace('{progress}', String(row.averageProgress))}
              {row.completed > 0 && (
                <> · {text.participantInterestTrendCompleted.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch79-note">
        {text.participantInterestTrendNote}
      </p>
    </section>
  );
}

export function MyCommentMonthPanel() {
  const { copy } = useLocale();
  const text = copy.batch79Tools;
  const [comments, setComments] = useState<MyCommentRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then((rows) => { if (!cancelled) setComments(rows); })
      .catch(() => {
        // My comments unreadable: show nothing rather than a
        // month summary built on missing rows.
      });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMyCommentMonth({ comments }), [comments]);
  if (comments === null || summary.quiet) return null;
  return (
    <section className="batch79-panel"
      aria-label={text.myCommentMonthTitle}>
      <h4 className="batch79-title">{text.myCommentMonthTitle}</h4>
      <p className="batch79-note">
        {text.myCommentMonthSummary
          .replace('{comments}', String(summary.commentsMonth))
          .replace('{prior}', String(summary.priorComments))
          .replace('{posts}', String(summary.posts))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch79-lines">
        <li>
          {text.myCommentMonthRow
            .replace('{replies}', String(summary.replies))
            .replace('{topLevel}', String(summary.topLevel))
            .replace('{days}', String(summary.activeDays))}
        </li>
        {summary.averageLength > 0 && (
          <li>
            {text.myCommentMonthLength
              .replace('{average}', String(summary.averageLength))
              .replace('{longest}', String(summary.longestLength))}
          </li>
        )}
        {summary.today > 0 && (
          <li>
            {text.myCommentMonthToday.replace(
              '{count}', String(summary.today))}
          </li>
        )}
      </ul>
      <p className="batch79-note">{text.myCommentMonthNote}</p>
    </section>
  );
}
