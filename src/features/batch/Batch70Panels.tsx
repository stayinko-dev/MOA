import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  summarizeExploreGroupRegions, summarizeMyPostTopics,
  summarizeParticipantActivityRank, summarizeReviewTodos,
} from './batch70Tools';

/**
 * Batch unit 70 panels, six units, no migration:
 * 1-2. Launch checklist doc and admin launch panel refreshed
 *    to PR #153 (docs + i18n copy, no panel here).
 * 3. Home review to-dos under my week schedule.
 * 4. Explore group region ranking under meetup topics.
 * 5. Challenge participant activity ranking under participant
 *    activity.
 * 6. My post topic summary under my interest activity.
 */

export function ReviewTodoPanel({
  meetups, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch70Tools;
  const [reviewedIds, setReviewedIds] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      const myId = sessionData.session?.user.id ?? null;
      if (!myId) return;
      const rows = await supabase.from('event_reviews')
        .select('event_id')
        .eq('user_id', myId)
        .limit(10000);
      if (cancelled || rows.error || !rows.data) return;
      setReviewedIds((rows.data as any[]).map(
        (row) => row.event_id ?? ''));
    })();
    return () => { cancelled = true; };
  }, []);

  const summary = useMemo(() => summarizeReviewTodos({
    meetups: meetups ?? [],
    reviewedEventIds: reviewedIds,
  }), [meetups, reviewedIds]);
  if (meetups === null || reviewedIds === null
    || summary.quiet) return null;
  return (
    <section className="batch70-panel"
      aria-label={text.reviewTodoTitle}>
      <h4 className="batch70-title">{text.reviewTodoTitle}</h4>
      <p className="batch70-note">
        {text.reviewTodoSummary
          .replace('{count}', String(summary.total))}
        {summary.reviewed > 0 && (
          <> · {text.reviewTodoReviewed.replace(
            '{count}', String(summary.reviewed))}</>
        )}
        {summary.closingSoon > 0 && (
          <> · {text.reviewTodoClosing.replace(
            '{count}', String(summary.closingSoon))}</>
        )}
      </p>
      <ul className="batch70-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch70-row-button"
              onClick={() => onOpenMeetup?.(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {text.reviewTodoRow
                  .replace('{group}', row.communityName)
                  .replace(
                    '{when}', formatDateTime(row.startsAt, locale))
                  .replace('{days}', String(row.daysAgo))}
                {' · '}
                {text.reviewTodoDue.replace(
                  '{days}', String(row.dueInDays))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch70-note">{text.reviewTodoNote}</p>
    </section>
  );
}

export function ExploreGroupRegionPanel({
  groups, meetups, onPickRegion, onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  onPickRegion?: (region: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch70Tools;
  const summary = useMemo(() => summarizeExploreGroupRegions({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null
    || summary.quiet) return null;
  return (
    <section className="batch70-panel"
      aria-label={text.groupRegionTitle}>
      <h4 className="batch70-title">{text.groupRegionTitle}</h4>
      <p className="batch70-note">
        {text.groupRegionSummary
          .replace('{placed}', String(summary.placed))
          .replace('{kinds}', String(summary.kinds))
          .replace('{meetups}', String(summary.meetups))}
        {summary.unplaced > 0 && (
          <> · {text.groupRegionUnplaced.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch70-rows">
        {summary.rows.map((row, index) => (
          <li key={row.region} className="batch70-row-card">
            <strong>{index + 1}. {row.region}</strong>
            <span>
              {text.groupRegionRow
                .replace('{groups}', String(row.groups))
                .replace('{meetups}', String(row.meetups))
                .replace('{going}', String(row.going))}
              {row.openJoin > 0 && (
                <> · {text.groupRegionRowOpen.replace(
                  '{count}', String(row.openJoin))}</>
              )}
              {row.myGroups > 0 && (
                <> · {text.groupRegionRowMine.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span>{text.groupRegionTop
              .replace('{name}', row.topGroupName)}</span>
            <span className="batch70-actions">
              {onPickRegion && (
                <button type="button" className="batch70-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenGroup && (
                <button type="button" className="batch70-action"
                  onClick={() => onOpenGroup(row.topGroupId)}>
                  {row.topGroupName}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch70-note">{text.groupRegionNote}</p>
    </section>
  );
}

export function ParticipantActivityRankPanel({
  participants, checkins,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch70Tools;
  const summary = useMemo(() => summarizeParticipantActivityRank({
    participants: participants ?? [],
    checkins: checkins ?? [],
  }), [participants, checkins]);
  if (participants === null || checkins === null
    || summary.quiet) return null;
  return (
    <section className="batch70-panel"
      aria-label={text.participantRankTitle}>
      <h4 className="batch70-title">{text.participantRankTitle}</h4>
      <p className="batch70-note">
        {text.participantRankSummary
          .replace('{active}', String(summary.active7d))
          .replace('{participants}', String(summary.participants))
          .replace('{checkins}', String(summary.checkins7d))}
        {summary.activeToday > 0 && (
          <> · {text.participantRankToday.replace(
            '{count}', String(summary.activeToday))}</>
        )}
        {summary.myRank !== null && (
          <> · {text.participantRankMine.replace(
            '{rank}', String(summary.myRank))}</>
        )}
      </p>
      <ul className="batch70-lines">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            {row.rank}. {row.displayName} ·{' '}
            {text.participantRankRow
              .replace('{recent}', String(row.checkins7d))
              .replace('{total}', String(row.total))
              .replace('{streak}', String(row.streak))
              .replace('{progress}', String(row.progress))}
            {row.activeToday && (
              <> · {text.participantRankRowToday}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch70-note">{text.participantRankNote}</p>
    </section>
  );
}

export function MyPostTopicsPanel({
  posts, topicLabel,
}: {
  posts: MyPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch70Tools;
  const summary = useMemo(() => summarizeMyPostTopics({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch70-panel"
      aria-label={text.myTopicTitle}>
      <h4 className="batch70-title">{text.myTopicTitle}</h4>
      <p className="batch70-note">
        {text.myTopicSummary
          .replace('{withTopic}', String(summary.withTopic))
          .replace('{posts}', String(summary.posts))
          .replace('{kinds}', String(summary.kinds))}
        {summary.noTopic > 0 && (
          <> · {text.myTopicNoTopic.replace(
            '{count}', String(summary.noTopic))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.myTopicTop.replace(
            '{percent}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch70-lines">
        {summary.rows.map((row, index) => (
          <li key={row.topic}>
            {index + 1}. {topicLabel(row.topic)} ·{' '}
            {text.myTopicRow
              .replace('{posts}', String(row.posts))
              .replace('{share}', String(row.sharePercent))
              .replace('{reactions}', String(row.reactions))}
            {row.last30d > 0 && (
              <> · {text.myTopicRowRecent.replace(
                '{count}', String(row.last30d))}</>
            )}
            {row.photoPosts > 0 && (
              <> · {text.myTopicRowPhoto.replace(
                '{count}', String(row.photoPosts))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch70-note">{text.myTopicNote}</p>
    </section>
  );
}
