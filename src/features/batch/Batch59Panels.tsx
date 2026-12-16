import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type {
  Attendee, CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import type { ChatMessage } from '../social/socialApi';
import {
  summarizeAttendeeNewMembers, summarizeGroupChat,
  summarizeGroupOpsBoost, summarizeMyWeekSchedule,
  summarizePhotoHighlights, summarizePopularMeetupTopics,
} from './batch59Tools';

/**
 * Batch unit 59 panels, six units, no migration:
 * 1. Home my week schedule under the schedule section.
 * 2. Explore popular meetup topics under groups by region.
 * 3. Meetup attendee new members in the attendee section.
 * 4. Group operator stats boost for managers.
 * 5. Challenge check-in photo highlights above the photo feed.
 * 6. Group chat summary in community conversations.
 */

export function MyWeekSchedulePanel({
  meetups, challenges, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch59Tools;
  const summary = useMemo(() => summarizeMyWeekSchedule({
    meetups: meetups ?? [], challenges: challenges ?? [],
  }), [meetups, challenges]);
  if (meetups === null || challenges === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch59-panel" aria-label={text.weekTitle}>
      <h4 className="batch59-title">{text.weekTitle}</h4>
      <p className="batch59-note">
        {text.weekSummary.replace('{meetups}', String(summary.meetups7d))}
        {summary.todayMeetups > 0 && (
          <> · {text.weekToday.replace(
            '{count}', String(summary.todayMeetups))}</>
        )}
        {summary.weekendMeetups > 0 && (
          <> · {text.weekWeekend.replace(
            '{count}', String(summary.weekendMeetups))}</>
        )}
        {summary.hosting7d > 0 && (
          <> · {text.weekHosting.replace(
            '{count}', String(summary.hosting7d))}</>
        )}
        {summary.busiestDayMeetups > 1 && (
          <> · {text.weekBusiest.replace(
            '{count}', String(summary.busiestDayMeetups))}</>
        )}
        {summary.challengeDeadlines7d > 0 && (
          <> · {text.weekDeadlines.replace(
            '{count}', String(summary.challengeDeadlines7d))}</>
        )}
        {summary.checkinsPendingToday > 0 && (
          <> · {text.weekPending.replace(
            '{count}', String(summary.checkinsPendingToday))}</>
        )}
      </p>
      <ul className="batch59-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch59-row-button"
              onClick={() => onOpenMeetup(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {row.inDays === 0 ? text.weekTodayBadge
                  : text.weekInDays.replace('{days}', String(row.inDays))}
                {' · '}
                {formatDateTime(row.startsAt, locale)}
                {row.location ? ` · ${row.location}` : ''}
                {row.hosting ? ` · ${text.weekHostingBadge}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch59-note">{text.weekNote}</p>
    </section>
  );
}

export function PopularMeetupTopicsPanel({
  meetups, topicLabel, onPickTopic,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch59Tools;
  const summary = useMemo(() => summarizePopularMeetupTopics({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch59-panel" aria-label={text.topicTitle}>
      <h4 className="batch59-title">{text.topicTitle}</h4>
      <p className="batch59-note">
        {text.topicSummary
          .replace('{topics}', String(summary.topics))
          .replace('{meetups}', String(summary.upcomingMeetups))}
        {' · '}
        {text.topicGoing.replace('{count}', String(summary.goingTotal))}
      </p>
      <ul className="batch59-rows">
        {summary.rows.map((row) => (
          <li key={row.topic}>
            <button type="button" className="batch59-row-button"
              onClick={() => onPickTopic(row.topic)}>
              <strong>{topicLabel(row.topic)}</strong>
              <span>
                {text.topicRowMeta
                  .replace('{meetups}', String(row.meetups))
                  .replace('{going}', String(row.going))
                  .replace('{free}', String(row.free))
                  .replace('{soon}', String(row.soon7d))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch59-note">{text.topicNote}</p>
    </section>
  );
}

export function AttendeeNewMembersPanel({
  attendees, members, onOpenMember,
}: {
  attendees: Attendee[];
  members: CommunityMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch59Tools;
  const summary = useMemo(() => summarizeAttendeeNewMembers({
    attendees, members: members ?? [],
  }), [attendees, members]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch59-panel" aria-label={text.newTitle}>
      <h4 className="batch59-title">{text.newTitle}</h4>
      <p className="batch59-note">
        {text.newSummary.replace('{count}', String(summary.newMembers))}
        {summary.unknownAttendees > 0 && (
          <> · {text.newUnknown.replace(
            '{count}', String(summary.unknownAttendees))}</>
        )}
      </p>
      <ul className="batch59-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            {onOpenMember ? (
              <button type="button" className="batch59-row-button"
                onClick={() => onOpenMember(row.userId)}>
                <strong>{row.displayName}</strong>
                <span>
                  {row.joinedDaysAgo === 0 ? text.newToday
                    : text.newRowMeta.replace(
                      '{days}', String(row.joinedDaysAgo + 1))}
                </span>
              </button>
            ) : (
              <div className="batch59-row-card">
                <strong>{row.displayName}</strong>
                <span>
                  {row.joinedDaysAgo === 0 ? text.newToday
                    : text.newRowMeta.replace(
                      '{days}', String(row.joinedDaysAgo + 1))}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="batch59-note">{text.newNote}</p>
    </section>
  );
}

export function GroupOpsBoostPanel({
  members, posts, meetups,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  meetups: Meetup[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch59Tools;
  const summary = useMemo(() => summarizeGroupOpsBoost({
    members: members ?? [], posts: posts ?? [], meetups: meetups ?? [],
  }), [members, posts, meetups]);
  if (members === null || posts === null || meetups === null
    || summary.quiet) {
    return null;
  }
  return (
    <section className="batch59-panel" aria-label={text.opsTitle}>
      <h4 className="batch59-title">{text.opsTitle}</h4>
      <ul className="batch59-lines">
        <li>
          {text.opsJoins
            .replace('{count}', String(summary.joins30d))
            .replace('{prev}', String(summary.joinsPrev30d))}
        </li>
        <li>
          {text.opsBoard
            .replace('{count}', String(summary.boardPosts30d))
            .replace('{prev}', String(summary.boardPostsPrev30d))
            .replace('{authors}', String(summary.boardAuthors30d))}
        </li>
        <li>
          {summary.upcomingGoingAverage === null
            ? text.opsUpcomingNone
            : text.opsUpcoming
              .replace('{count}', String(summary.upcomingMeetups))
              .replace('{average}',
                String(summary.upcomingGoingAverage))}
        </li>
        {summary.pendingRequests > 0 && (
          <li>
            {text.opsPending.replace(
              '{count}', String(summary.pendingRequests))}
            {summary.oldestPendingDays !== null && (
              <> · {text.opsOldestPending.replace(
                '{days}', String(summary.oldestPendingDays))}</>
            )}
          </li>
        )}
      </ul>
      <p className="batch59-note">{text.opsNote}</p>
    </section>
  );
}

export function PhotoHighlightsPanel({
  checkins, cheers, onOpenPhoto,
}: {
  checkins: ChallengeCheckin[];
  cheers: Record<string, CheerComment[]>;
  onOpenPhoto: (list: ChallengeCheckin[], index: number) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch59Tools;
  const summary = useMemo(() => summarizePhotoHighlights({
    checkins, cheersByCheckin: cheers,
  }), [checkins, cheers]);
  if (summary.quiet) return null;
  const kindLabel = {
    cheered: text.photoKindCheered,
    latest: text.photoKindLatest,
    caption: text.photoKindCaption,
  } as const;
  const byId = new Map(checkins.map((checkin) => [checkin.id, checkin]));
  const highlightList = summary.rows
    .map((row) => byId.get(row.id))
    .filter((row): row is ChallengeCheckin => !!row);
  return (
    <section className="batch59-panel" aria-label={text.photoTitle}>
      <h4 className="batch59-title">{text.photoTitle}</h4>
      <p className="batch59-note">
        {text.photoSummary
          .replace('{photos}', String(summary.photoCheckins))
          .replace('{share}', String(summary.photoShare))}
        {' · '}
        {text.photoMembers.replace('{count}', String(summary.photoMembers))}
        {summary.cheeredPhotos > 0 && (
          <> · {text.photoCheered.replace(
            '{count}', String(summary.cheeredPhotos))}</>
        )}
      </p>
      <ul className="batch59-rows">
        {summary.rows.map((row, index) => {
          const checkin = byId.get(row.id);
          if (!checkin?.photoUrl) return null;
          return (
            <li key={row.id}>
              <button type="button" className="batch59-photo-button"
                onClick={() => onOpenPhoto(highlightList, index)}>
                <img src={checkin.photoUrl} alt="" loading="lazy"
                  decoding="async" />
                <span>
                  <strong>{kindLabel[row.kind]}</strong>
                  {text.photoRowMeta
                    .replace('{name}', row.displayName)
                    .replace('{date}', row.checkinDate)
                    .replace('{cheers}', String(row.cheers))}
                  {row.excerpt && <>{row.excerpt}</>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="batch59-note">{text.photoNote}</p>
    </section>
  );
}

export function GroupChatSummaryPanel({
  messages,
}: {
  messages: ChatMessage[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch59Tools;
  const summary = useMemo(() => summarizeGroupChat({
    messages: messages ?? [],
  }), [messages]);
  if (messages === null || summary.quiet) return null;
  return (
    <section className="batch59-panel" aria-label={text.chatTitle}>
      <h4 className="batch59-title">{text.chatTitle}</h4>
      <ul className="batch59-lines">
        <li>
          {text.chatSummary
            .replace('{count}', String(summary.messages7d))
            .replace('{prev}', String(summary.messagesPrev7d))}
          {' · '}
          {text.chatSenders.replace(
            '{count}', String(summary.activeSenders7d))}
          {summary.topSenderShare !== null && (
            <> · {text.chatTopShare.replace(
              '{percent}', String(summary.topSenderShare))}</>
          )}
        </li>
        <li>
          {text.chatPinnedReplies
            .replace('{pinned}', String(summary.pinned))
            .replace('{replies}', String(summary.replies))}
          {summary.lastActivityDaysAgo !== null
            && summary.lastActivityDaysAgo > 0 && (
            <> · {text.chatLast.replace(
              '{days}', String(summary.lastActivityDaysAgo))}</>
          )}
        </li>
      </ul>
      <p className="batch59-note">{text.chatNote}</p>
    </section>
  );
}
