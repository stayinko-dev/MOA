import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { PostComment } from '../feed/feedApi';
import type { CommunityMember, Meetup } from '../meetups/meetupsApi';
import {
  summarizeGroupMemberRegions, summarizeMyChallengeRecord,
  summarizeNewCommentHighlight, summarizeTodayMeetups,
} from './batch60Tools';

/**
 * Batch unit 60 panels, six units, no migration:
 * 1-2. Launch checklist docs + admin launch panel refresh
 *    (docs and Batch21Panels, not here).
 * 3. Feed new-comment highlight above the comment list.
 * 4. Explore meetups starting today under popular topics.
 * 5. Group member regions above the member roster.
 * 6. My challenge record under the weekday pattern.
 */

export function NewCommentHighlightPanel({
  comments,
}: {
  comments: PostComment[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch60Tools;
  const summary = useMemo(() => summarizeNewCommentHighlight({
    comments: comments ?? [],
  }), [comments]);
  if (comments === null || summary.quiet) return null;
  const kindLabel = {
    newest: text.commentKindNewest,
    replied: text.commentKindReplied,
    detailed: text.commentKindDetailed,
  } as const;
  return (
    <section className="batch60-panel" aria-label={text.commentTitle}>
      <h4 className="batch60-title">{text.commentTitle}</h4>
      <p className="batch60-note">
        {text.commentSummary.replace('{total}', String(summary.total))}
        {summary.today > 0 && (
          <> · {text.commentToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.last7d > 0 && (
          <> · {text.commentWeek.replace(
            '{count}', String(summary.last7d))
            .replace('{members}', String(summary.commenters7d))}</>
        )}
        {summary.replies > 0 && (
          <> · {text.commentReplies.replace(
            '{count}', String(summary.replies))}</>
        )}
      </p>
      <ul className="batch60-rows">
        {summary.rows.map((row) => (
          <li key={`${row.kind}-${row.commentId}`}
            className="batch60-row-card">
            <strong>{kindLabel[row.kind]} · {row.displayName}</strong>
            <span>{row.excerpt}</span>
            {row.replies > 0 && (
              <span>{text.commentRowReplies.replace(
                '{count}', String(row.replies))}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch60-note">{text.commentNote}</p>
    </section>
  );
}

export function TodayMeetupsPanel({
  meetups, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch60Tools;
  const summary = useMemo(() => summarizeTodayMeetups({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch60-panel" aria-label={text.todayTitle}>
      <h4 className="batch60-title">{text.todayTitle}</h4>
      <p className="batch60-note">
        {text.todaySummary.replace('{total}', String(summary.total))}
        {summary.upcoming > 0 && (
          <> · {text.todayUpcoming.replace(
            '{count}', String(summary.upcoming))}</>
        )}
        {summary.started > 0 && (
          <> · {text.todayStarted.replace(
            '{count}', String(summary.started))}</>
        )}
        {summary.free > 0 && (
          <> · {text.todayFree.replace(
            '{count}', String(summary.free))}</>
        )}
        {summary.withSeats > 0 && (
          <> · {text.todaySeats.replace(
            '{count}', String(summary.withSeats))}</>
        )}
        {summary.goingTotal > 0 && (
          <> · {text.todayGoing.replace(
            '{count}', String(summary.goingTotal))}</>
        )}
      </p>
      <ul className="batch60-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch60-row-button"
              onClick={() => onOpenMeetup(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {formatDateTime(row.startsAt, locale)}
                {row.topic ? ` · ${topicLabel(row.topic)}` : ''}
                {row.location ? ` · ${row.location}` : ''}
                {row.free ? ` · ${text.todayFreeBadge}` : ''}
                {row.seatsLeft !== null && (
                  <> · {row.seatsLeft === 0
                    ? text.todayFullBadge
                    : text.todaySeatsLeft.replace(
                      '{count}', String(row.seatsLeft))}</>
                )}
                {row.mine ? ` · ${text.todayMineBadge}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch60-note">{text.todayNote}</p>
    </section>
  );
}

export function GroupMemberRegionsPanel({
  members,
}: {
  members: CommunityMember[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch60Tools;
  const summary = useMemo(() => summarizeGroupMemberRegions({
    members: members ?? [],
  }), [members]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch60-panel" aria-label={text.regionTitle}>
      <h4 className="batch60-title">{text.regionTitle}</h4>
      <p className="batch60-note">
        {text.regionSummary.replace('{known}', String(summary.known))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.regionUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.sameRegionPairs > 0 && (
          <> · {text.regionPairs.replace(
            '{count}', String(summary.sameRegionPairs))}</>
        )}
        {summary.myRegion && summary.myRegionMembers > 1 && (
          <> · {text.regionMine.replace('{region}', summary.myRegion)
            .replace('{count}', String(summary.myRegionMembers))}</>
        )}
      </p>
      <ul className="batch60-lines">
        {summary.rows.map((row) => (
          <li key={row.region}>
            {text.regionRow.replace('{region}', row.region)
              .replace('{members}', String(row.members))
              .replace('{share}', String(row.sharePercent))}
          </li>
        ))}
      </ul>
      <p className="batch60-note">{text.regionNote}</p>
    </section>
  );
}

export function MyChallengeRecordPanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch60Tools;
  const summary = useMemo(() => summarizeMyChallengeRecord({
    checkins: (checkins ?? []).map((checkin) => ({
      checkinDate: checkin.checkinDate,
      body: checkin.body,
      hasPhoto: !!checkin.photoUrl,
      mine: checkin.mine,
      reviewStatus: checkin.reviewStatus,
    })),
  }), [checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch60-panel" aria-label={text.recordTitle}>
      <h4 className="batch60-title">{text.recordTitle}</h4>
      <p className="batch60-note">
        {text.recordSummary.replace('{total}', String(summary.total))}
        {summary.currentStreak > 1 && (
          <> · {text.recordCurrent.replace(
            '{days}', String(summary.currentStreak))}</>
        )}
        {summary.longestStreak > 1 && (
          <> · {text.recordLongest.replace(
            '{days}', String(summary.longestStreak))}</>
        )}
        {summary.last30d > 0 && (
          <> · {text.recordMonth.replace(
            '{count}', String(summary.last30d))}</>
        )}
      </p>
      <ul className="batch60-lines">
        {summary.photoCount > 0 && (
          <li>{text.recordPhoto.replace(
            '{count}', String(summary.photoCount))
            .replace('{share}', String(summary.photoSharePercent))}</li>
        )}
        {summary.captionAverage > 0 && (
          <li>{text.recordCaption.replace(
            '{count}', String(summary.captionAverage))}</li>
        )}
        {summary.activeWeeks > 1 && (
          <li>{text.recordWeeks.replace(
            '{count}', String(summary.activeWeeks))}</li>
        )}
        {summary.longestGapDays > 0 && (
          <li>{text.recordGap.replace(
            '{days}', String(summary.longestGapDays))}</li>
        )}
        {summary.nextMilestone !== null && (
          <li>{text.recordMilestone.replace(
            '{milestone}', String(summary.nextMilestone))
            .replace('{remaining}', String(summary.milestoneRemaining))}</li>
        )}
      </ul>
      <p className="batch60-note">{text.recordNote}</p>
    </section>
  );
}
