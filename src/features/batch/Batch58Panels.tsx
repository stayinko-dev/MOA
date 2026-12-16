import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityMember, Group, Meetup,
} from '../meetups/meetupsApi';
import { getMyAttendance, type MyAttendanceResult } from './batch10Api';
import {
  summarizeAttendanceBoost, summarizeCommentHeavyPosts,
  summarizeGroupsByRegion, summarizeHostOtherMeetups,
  summarizeMemberAnniversaries, summarizeParticipantActivity,
} from './batch58Tools';

/**
 * Batch unit 58 panels, six units, no migration:
 * 1. Feed comment-heavy posts under the photo collection.
 * 2. Explore groups by region under new groups.
 * 3. Host's other meetups under the host trust card.
 * 4. Group member anniversaries under popular members.
 * 5. Challenge participant activity under ranking boost.
 * 6. My attendance boost under my attendance.
 */

export function CommentHeavyPanel({
  posts, topicLabel, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onOpenPost: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch58Tools;
  const summary = useMemo(() => summarizeCommentHeavyPosts({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch58-panel" aria-label={text.commentTitle}>
      <h4 className="batch58-title">{text.commentTitle}</h4>
      <p className="batch58-note">
        {text.commentSummary
          .replace('{posts}', String(summary.discussedPosts))
          .replace('{comments}', String(summary.totalComments))}
        <> · {text.commentShare.replace(
          '{percent}', String(summary.discussedShare))}</>
        {summary.discussed7d > 0 && (
          <> · {text.commentWeek.replace(
            '{count}', String(summary.discussed7d))}</>
        )}
        {summary.topTopic && (
          <> · {text.commentTopTopic
            .replace('{topic}', topicLabel(summary.topTopic.topic))
            .replace('{count}', String(summary.topTopic.posts))}</>
        )}
      </p>
      <ul className="batch58-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch58-row-button"
              onClick={() => onOpenPost(row.id)}>
              <strong>{row.excerpt || row.displayName}</strong>
              <span>
                {text.commentRowMeta
                  .replace('{name}', row.displayName)
                  .replace('{comments}', String(row.commentCount))
                  .replace('{likes}', String(row.likeCount))
                  .replace('{days}', String(row.ageDays))}
                {row.topics.length > 0 && (
                  <> · {row.topics
                    .map((topic) => topicLabel(topic)).join(', ')}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch58-note">{text.commentNote}</p>
    </section>
  );
}

export function GroupsByRegionPanel({
  groups, meetups, topicLabel, onOpenGroup, onPickRegion,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenGroup: (groupId: string) => void;
  onPickRegion: (region: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch58Tools;
  const summary = useMemo(() => summarizeGroupsByRegion({
    groups: groups ?? [], meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) return null;
  return (
    <section className="batch58-panel" aria-label={text.regionTitle}>
      <h4 className="batch58-title">{text.regionTitle}</h4>
      <p className="batch58-note">
        {text.regionSummary
          .replace('{regions}', String(summary.regions))
          .replace('{groups}', String(summary.groupsPlaced))}
        {summary.groupsUnplaced > 0 && (
          <> · {text.regionUnplaced.replace(
            '{count}', String(summary.groupsUnplaced))}</>
        )}
      </p>
      <ul className="batch58-lines">
        {summary.rows.map((row) => (
          <li key={row.region}>
            <button type="button" className="batch58-region-button"
              onClick={() => onPickRegion(row.region)}>
              {text.regionRow
                .replace('{region}', row.region)
                .replace('{groups}', String(row.groups))
                .replace('{meetups}', String(row.upcomingMeetups))}
              {row.openJoin > 0 && (
                <> · {text.regionOpen.replace(
                  '{count}', String(row.openJoin))}</>
              )}
            </button>
            <span className="batch58-actions">
              {row.topGroups.map((group) => (
                <button key={group.id} type="button"
                  className="feed-chip"
                  onClick={() => onOpenGroup(group.id)}>
                  {group.name} · {topicLabel(group.topic)}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch58-note">{text.regionNote}</p>
    </section>
  );
}

export function HostOtherMeetupsPanel({
  meetups, current, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  current: Meetup;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch58Tools;
  const summary = useMemo(() => summarizeHostOtherMeetups({
    meetups: meetups ?? [],
    currentId: current.id,
    hostId: current.hostId,
    communityId: current.communityId,
  }), [meetups, current]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch58-panel" aria-label={text.hostOtherTitle}>
      <h4 className="batch58-title">{text.hostOtherTitle}</h4>
      <p className="batch58-note">
        {summary.upcomingCount > 0
          ? text.hostOtherSummary.replace(
            '{count}', String(summary.upcomingCount))
          : text.hostOtherNoneUpcoming}
        {summary.pastCount > 0 && (
          <> · {text.hostOtherPast.replace(
            '{count}', String(summary.pastCount))}</>
        )}
        {summary.upcomingGoing > 0 && (
          <> · {text.hostOtherGoing.replace(
            '{count}', String(summary.upcomingGoing))}</>
        )}
        {summary.otherGroups > 0 && (
          <> · {text.hostOtherGroups.replace(
            '{count}', String(summary.otherGroups))}</>
        )}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch58-rows">
          {summary.rows.map((row) => (
            <li key={row.id}>
              <button type="button" className="batch58-row-button"
                onClick={() => onOpenMeetup(row.id)}>
                <strong>{row.title}</strong>
                <span>
                  {text.hostOtherRowMeta
                    .replace('{date}', formatDateTime(
                      row.startsAt, locale, viewerTimeZone()))
                    .replace('{group}', row.communityName)
                    .replace('{topic}', topicLabel(row.topic))
                    .replace('{going}', String(row.goingCount))}
                  {row.free && <> · {text.hostOtherFree}</>}
                  {row.sameGroup && <> · {text.hostOtherSameGroup}</>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch58-note">{text.hostOtherNote}</p>
    </section>
  );
}

export function MemberAnniversariesPanel({
  members, onOpenMember,
}: {
  members: CommunityMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch58Tools;
  const summary = useMemo(() => summarizeMemberAnniversaries({
    members: members ?? [],
  }), [members]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch58-panel" aria-label={text.annivTitle}>
      <h4 className="batch58-title">{text.annivTitle}</h4>
      <p className="batch58-note">
        {summary.upcoming30d > 0
          ? text.annivSummary.replace(
            '{count}', String(summary.upcoming30d))
          : text.annivNone}
        {summary.todayCount > 0 && (
          <> · {text.annivToday.replace(
            '{count}', String(summary.todayCount))}</>
        )}
        {summary.longestDays > 0 && (
          <> · {text.annivLongest.replace(
            '{days}', String(summary.longestDays))}</>
        )}
        {summary.unknownJoinDate > 0 && (
          <> · {text.annivUnknown.replace(
            '{count}', String(summary.unknownJoinDate))}</>
        )}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch58-rows">
          {summary.rows.map((row) => (
            <li key={row.userId}>
              <button type="button" className="batch58-row-button"
                onClick={() => onOpenMember?.(row.userId)}>
                <strong>{row.displayName || text.annivMember}</strong>
                <span>
                  {(row.yearly
                    ? text.annivRowYear : text.annivRowDays)
                    .replace('{days}', String(row.milestoneDays))
                    .replace('{inDays}', String(row.inDays))
                    .replace('{since}', String(row.daysSince))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch58-note">{text.annivNote}</p>
    </section>
  );
}

export function ParticipantActivityPanel({
  participants, checkins,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch58Tools;
  const summary = useMemo(() => summarizeParticipantActivity({
    participants: participants ?? [],
    checkins: (checkins ?? []).map((checkin) => ({
      userId: checkin.userId,
      checkinDate: checkin.checkinDate,
      reviewStatus: checkin.reviewStatus,
      hasPhoto: checkin.photoUrl !== null,
    })),
  }), [participants, checkins]);
  if (participants === null || summary.quiet) return null;
  return (
    <section className="batch58-panel" aria-label={text.participantTitle}>
      <h4 className="batch58-title">{text.participantTitle}</h4>
      <p className="batch58-note">
        {text.participantSummary
          .replace('{active}', String(summary.active7d))
          .replace('{total}', String(summary.participants))}
        {summary.checkedToday > 0 && (
          <> · {text.participantToday.replace(
            '{count}', String(summary.checkedToday))}</>
        )}
        {summary.neverStarted > 0 && (
          <> · {text.participantNever.replace(
            '{count}', String(summary.neverStarted))}</>
        )}
      </p>
      <ul className="batch58-lines">
        <li>
          {text.participantAverage.replace(
            '{percent}', String(summary.averageProgress))}
          {summary.completed > 0 && (
            <> · {text.participantCompleted.replace(
              '{count}', String(summary.completed))}</>
          )}
          {summary.topStreak > 0 && (
            <> · {text.participantStreak.replace(
              '{count}', String(summary.topStreak))}</>
          )}
        </li>
        {(summary.photoCheckins > 0 || summary.pendingReview > 0
          || summary.rejected > 0) && (
          <li>
            {summary.photoCheckins > 0 && (
              <>{text.participantPhotos.replace(
                '{count}', String(summary.photoCheckins))}</>
            )}
            {summary.pendingReview > 0 && (
              <> · {text.participantPending.replace(
                '{count}', String(summary.pendingReview))}</>
            )}
            {summary.rejected > 0 && (
              <> · {text.participantRejected.replace(
                '{count}', String(summary.rejected))}</>
            )}
          </li>
        )}
      </ul>
      <p className="batch58-note">{text.participantNote}</p>
    </section>
  );
}

export function AttendanceBoostPanel() {
  const { copy } = useLocale();
  const text = copy.batch58Tools;
  const [result, setResult] = useState<MyAttendanceResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyAttendance()
      .then((value) => { if (!cancelled) setResult(value); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const summary = useMemo(() => summarizeAttendanceBoost({
    rows: result?.rows ?? [],
  }), [result]);
  if (result === null || !result.available || summary.quiet) return null;
  return (
    <section className="batch58-panel" aria-label={text.attendanceTitle}>
      <h4 className="batch58-title">{text.attendanceTitle}</h4>
      <p className="batch58-note">
        {text.attendanceSummary
          .replace('{attended}', String(summary.attended))
          .replace('{past}', String(summary.pastGoing))}
        {summary.rate !== null && (
          <> · {text.attendanceRate.replace(
            '{percent}', String(summary.rate))}</>
        )}
        {summary.rate90d !== null && (
          <> · {text.attendanceRate90.replace(
            '{percent}', String(summary.rate90d))}</>
        )}
      </p>
      <ul className="batch58-lines">
        <li>
          {text.attendanceMonths
            .replace('{thisMonth}', String(summary.thisMonthAttended))
            .replace('{lastMonth}', String(summary.lastMonthAttended))}
          {summary.currentStreak > 0 && (
            <> · {text.attendanceStreak.replace(
              '{count}', String(summary.currentStreak))}</>
          )}
          {summary.longestStreak > summary.currentStreak && (
            <> · {text.attendanceLongest.replace(
              '{count}', String(summary.longestStreak))}</>
          )}
        </li>
        {(summary.topCommunity || summary.strongestWeekday !== null) && (
          <li>
            {summary.topCommunity && (
              <>{text.attendanceTopGroup
                .replace('{group}', summary.topCommunity.name)
                .replace('{count}', String(summary.topCommunity.attended))}</>
            )}
            {summary.strongestWeekday !== null && (
              <> · {text.attendanceWeekday.replace(
                '{day}', text.weekdayNames[summary.strongestWeekday])}</>
            )}
          </li>
        )}
        {summary.unmarked > 0 && (
          <li>
            {text.attendanceUnmarked.replace(
              '{count}', String(summary.unmarked))}
          </li>
        )}
      </ul>
      <p className="batch58-note">{text.attendanceNote}</p>
    </section>
  );
}
