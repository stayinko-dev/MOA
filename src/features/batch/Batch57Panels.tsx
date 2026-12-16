import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import type { Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityPost, Group,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeInterestMatching, summarizeBoardPopularTopics,
  summarizeCheckinWeekdayPattern, summarizeNewGroups,
  summarizeSavedWeekly, summarizeTodayChallengeTodo,
} from './batch57Tools';

/**
 * Batch unit 57 panels, six units, no migration:
 * 1. Home challenge today list under the home news.
 * 2. Explore new groups under closing-soon meetups.
 * 3. Attendee interest matching under attendee regions.
 * 4. Group board popular topics above the board list.
 * 5. Challenge check-in weekday pattern under the pace.
 * 6. My saved posts weekly summary above collections.
 */

export function TodayChallengePanel({
  challenges, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch57Tools;
  const summary = useMemo(() => summarizeTodayChallengeTodo({
    challenges: challenges ?? [],
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch57-panel" aria-label={text.todoTitle}>
      <h4 className="batch57-title">{text.todoTitle}</h4>
      <p className="batch57-note">
        {summary.todoCount > 0
          ? text.todoSummary.replace('{count}', String(summary.todoCount))
          : text.todoAllDone}
        {summary.doneCount > 0 && (
          <> · {text.todoDone.replace(
            '{count}', String(summary.doneCount))}</>
        )}
        {summary.endingSoon > 0 && (
          <> · {text.todoEndingSoon.replace(
            '{count}', String(summary.endingSoon))}</>
        )}
        {summary.streakAtRisk > 0 && (
          <> · {text.todoStreakRisk.replace(
            '{count}', String(summary.streakAtRisk))}</>
        )}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch57-rows">
          {summary.rows.map((row) => (
            <li key={row.id}>
              <button type="button" className="batch57-row-button"
                onClick={() => onOpenChallenge(row.id)}>
                <strong>{row.title}</strong>
                <span>
                  {text.todoRowMeta
                    .replace('{topic}', topicLabel(row.topic))
                    .replace('{days}', String(row.daysLeft))
                    .replace('{participants}',
                      String(row.participantCount))}
                  {row.streak >= 2 && (
                    <> · {text.todoStreak.replace(
                      '{count}', String(row.streak))}</>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch57-note">{text.todoNote}</p>
    </section>
  );
}

export function NewGroupsPanel({
  groups, topicLabel, onOpenGroup,
}: {
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onOpenGroup: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch57Tools;
  const summary = useMemo(() => summarizeNewGroups({
    groups: groups ?? [],
  }), [groups]);
  if (groups === null || summary.quiet) return null;
  return (
    <section className="batch57-panel" aria-label={text.newGroupsTitle}>
      <h4 className="batch57-title">{text.newGroupsTitle}</h4>
      <p className="batch57-note">
        {text.newGroupsSummary.replace(
          '{count}', String(summary.total30d))}
        {summary.total7d > 0 && (
          <> · {text.newGroupsWeek.replace(
            '{count}', String(summary.total7d))}</>
        )}
        {summary.openJoin > 0 && (
          <> · {text.newGroupsOpen.replace(
            '{count}', String(summary.openJoin))}</>
        )}
        {summary.withUpcoming > 0 && (
          <> · {text.newGroupsUpcoming.replace(
            '{count}', String(summary.withUpcoming))}</>
        )}
      </p>
      <ul className="batch57-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch57-row-button"
              onClick={() => onOpenGroup(row.id)}>
              <strong>{row.name}</strong>
              <span>
                {text.newGroupsRowMeta
                  .replace('{topic}', topicLabel(row.topic))
                  .replace('{days}', String(row.ageDays))
                  .replace('{upcoming}', String(row.upcomingCount))}
                {row.openJoin && <> · {text.newGroupsOpenBadge}</>}
                {row.member && <> · {text.newGroupsJoined}</>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch57-note">{text.newGroupsNote}</p>
    </section>
  );
}

export function AttendeeMatchingPanel({
  attendees, myUserId, myInterests, topicLabel, onOpenMember,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch57Tools;
  const summary = useMemo(() => summarizeAttendeeInterestMatching({
    attendees: attendees ?? [], myUserId, myInterests,
  }), [attendees, myUserId, myInterests]);
  if (attendees === null || summary.quiet) return null;
  return (
    <section className="batch57-panel" aria-label={text.matchTitle}>
      <h4 className="batch57-title">{text.matchTitle}</h4>
      <p className="batch57-note">
        {summary.matched > 0
          ? text.matchSummary.replace(
            '{count}', String(summary.matched))
          : text.matchNone}
        {summary.unmatched > 0 && (
          <> · {text.matchUnmatched.replace(
            '{count}', String(summary.unmatched))}</>
        )}
        {summary.topShared.length > 0 && (
          <> · {text.matchTop.replace(
            '{topics}',
            summary.topShared.map((row) =>
              `${topicLabel(row.interest)} ${row.count}`).join(', '))}</>
        )}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch57-rows">
          {summary.rows.map((row) => (
            <li key={row.userId}>
              <button type="button" className="batch57-row-button"
                onClick={() => onOpenMember?.(row.userId)}>
                <strong>{row.displayName || text.matchMember}</strong>
                <span>
                  {text.matchRowMeta
                    .replace('{count}', String(row.score))
                    .replace('{topics}', row.shared
                      .map((interest) => topicLabel(interest))
                      .join(', '))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch57-note">{text.matchNote}</p>
    </section>
  );
}

export function BoardTopicsPanel({
  posts, categoryLabel,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch57Tools;
  const summary = useMemo(() => summarizeBoardPopularTopics({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch57-panel" aria-label={text.boardTopicsTitle}>
      <h4 className="batch57-title">{text.boardTopicsTitle}</h4>
      <p className="batch57-note">
        {text.boardTopicsSummary.replace(
          '{count}', String(summary.boardPosts30d))}
        {summary.taggedPosts30d > 0 && (
          <> · {text.boardTopicsTagged.replace(
            '{count}', String(summary.taggedPosts30d))}</>
        )}
        {summary.categories.length > 0 && (
          <> · {text.boardTopicsCategories.replace(
            '{list}', summary.categories.map((row) =>
              `${categoryLabel(row.category)} ${row.posts}`)
              .join(', '))}</>
        )}
      </p>
      {summary.rows.length > 0 ? (
        <ul className="batch57-lines">
          {summary.rows.map((row) => (
            <li key={row.tag}>
              {text.boardTopicsRow
                .replace('{tag}', row.tag)
                .replace('{posts}', String(row.posts))
                .replace('{authors}', String(row.authors))
                .replace('{recent}', String(row.recent7d))}
            </li>
          ))}
        </ul>
      ) : (
        <p className="batch57-note">{text.boardTopicsNone}</p>
      )}
      <p className="batch57-note">{text.boardTopicsNote}</p>
    </section>
  );
}

export function WeekdayPatternPanel({
  checkedDates,
}: {
  checkedDates: string[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch57Tools;
  const summary = useMemo(() => summarizeCheckinWeekdayPattern({
    checkedDates: checkedDates ?? [],
  }), [checkedDates]);
  if (checkedDates === null || summary.quiet) return null;
  const max = Math.max(...summary.byWeekday, 1);
  // Monday-first display order over the Sunday-first counts.
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <section className="batch57-panel" aria-label={text.weekdayTitle}>
      <h4 className="batch57-title">{text.weekdayTitle}</h4>
      <p className="batch57-note">
        {text.weekdaySummary.replace('{count}', String(summary.total))}
        {summary.strongest !== null && (
          <> · {text.weekdayStrongest.replace(
            '{day}', text.weekdayNames[summary.strongest])}</>
        )}
        {summary.quietest !== null
          && summary.quietest !== summary.strongest && (
          <> · {text.weekdayQuietest.replace(
            '{day}', text.weekdayNames[summary.quietest])}</>
        )}
        <> · {text.weekdayWeekend.replace(
          '{percent}', String(summary.weekendShare))}</>
      </p>
      <ul className="batch57-lines">
        {order.map((weekday) => (
          <li key={weekday}>
            {text.weekdayRow
              .replace('{day}', text.weekdayNames[weekday])
              .replace('{count}', String(summary.byWeekday[weekday]))}
            <span className="batch57-bar" aria-hidden="true">
              <span style={{
                width: `${Math.round(
                  (summary.byWeekday[weekday] / max) * 100)}%`,
              }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="batch57-note">{text.weekdayNote}</p>
    </section>
  );
}

export function SavedWeeklyPanel({
  posts, topicLabel,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch57Tools;
  const summary = useMemo(() => summarizeSavedWeekly({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch57-panel" aria-label={text.savedTitle}>
      <h4 className="batch57-title">{text.savedTitle}</h4>
      <p className="batch57-note">
        {text.savedSummary.replace('{count}', String(summary.total))}
        {summary.posted7d > 0 && (
          <> · {text.savedWeek.replace(
            '{count}', String(summary.posted7d))}</>
        )}
        {summary.posted30d > summary.posted7d && (
          <> · {text.savedMonth.replace(
            '{count}', String(summary.posted30d))}</>
        )}
        {summary.older > 0 && (
          <> · {text.savedOlder.replace(
            '{count}', String(summary.older))}</>
        )}
      </p>
      <ul className="batch57-lines">
        <li>
          {text.savedAuthors.replace('{count}', String(summary.authors))}
          {summary.photoPosts > 0 && (
            <> · {text.savedPhotos.replace(
              '{count}', String(summary.photoPosts))}</>
          )}
          {summary.reactions > 0 && (
            <> · {text.savedReactions.replace(
              '{count}', String(summary.reactions))}</>
          )}
        </li>
        {summary.topTopics.length > 0 && (
          <li>
            {text.savedTopics.replace(
              '{list}', summary.topTopics.map((row) =>
                `${topicLabel(row.topic)} ${row.posts}`).join(', '))}
          </li>
        )}
      </ul>
      <p className="batch57-note">{text.savedNote}</p>
    </section>
  );
}
