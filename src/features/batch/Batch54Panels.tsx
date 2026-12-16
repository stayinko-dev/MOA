import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  formatDateTime, formatDay, viewerTimeZone,
} from '../../lib/datetime';
import { localDateString } from '../challenges/challengesApi';
import type {
  CommunityMember, CommunityPost, EventReview, Group, Meetup,
} from '../meetups/meetupsApi';
import {
  categoryForType, type AppNotification,
  type NotificationCategory,
} from '../notifications/notificationsApi';
import {
  summarizeCompletionForecast, summarizeFreeMeetups,
  summarizeMyGroupNews, summarizeNotificationCategories,
  summarizePopularMembers, summarizeReviewHighlights,
  type NotificationCategoryKey, type ReviewHighlightKind,
} from './batch54Tools';

/**
 * Batch unit 54 panels, six units, no migration:
 * 1. My-group news in the home news section (loaded rows).
 * 2. Free meetups collection under explore search topics.
 * 3. Review highlights above the meetup review list.
 * 4. Popular members under the group ranking breadth.
 * 5. Completion forecast under the challenge calendar pace.
 * 6. Notification category summary above the list; tapping a
 *    row only sets the existing filter.
 */

export function MyGroupNewsPanel({
  groups, meetups, onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  onOpenGroup: (groupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch54Tools;
  const news = useMemo(() => summarizeMyGroupNews({
    groups: groups ?? [], meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || news.quiet) return null;
  return (
    <section className="batch54-panel" aria-label={text.groupNewsTitle}>
      <h4 className="batch54-title">{text.groupNewsTitle}</h4>
      <p className="batch54-note">
        {text.groupNewsSummary
          .replace('{groups}', String(news.myGroups))
          .replace('{upcoming}', String(news.upcomingMeetups))}
        {news.upcoming7d > 0 && (
          <> · {text.groupNewsSoon.replace(
            '{count}', String(news.upcoming7d))}</>
        )}
        {news.goingMeetups > 0 && (
          <> · {text.groupNewsGoing.replace(
            '{count}', String(news.goingMeetups))}</>
        )}
        {news.quietGroups > 0 && (
          <> · {text.groupNewsQuietGroups.replace(
            '{count}', String(news.quietGroups))}</>
        )}
      </p>
      <ul className="batch54-rows">
        {news.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch54-row-button"
              onClick={() => onOpenGroup(row.id)}>
              <strong>{row.name}</strong>
              <span>
                {text.groupNewsRow
                  .replace('{upcoming}', String(row.upcomingTotal))
                  .replace('{soon}', String(row.upcoming7d))}
              </span>
              <span>
                {row.nextTitle && row.nextStartsAt
                  ? text.groupNewsNext
                    .replace('{title}', row.nextTitle)
                    .replace('{date}', formatDateTime(
                      row.nextStartsAt, locale, viewerTimeZone()))
                  : text.groupNewsNoNext}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch54-note">{text.groupNewsNote}</p>
    </section>
  );
}

export function FreeMeetupsPanel({
  meetups, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetup: Meetup) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch54Tools;
  const free = useMemo(() => summarizeFreeMeetups({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || free.quiet) return null;
  const byId = new Map(meetups.map((meetup) => [meetup.id, meetup]));
  return (
    <section className="batch54-panel" aria-label={text.freeTitle}>
      <h4 className="batch54-title">{text.freeTitle}</h4>
      <p className="batch54-note">
        {text.freeSummary
          .replace('{count}', String(free.freeUpcoming))
          .replace('{percent}', String(free.freeSharePercent))}
        {free.soon7d > 0 && (
          <> · {text.freeSoon.replace('{count}', String(free.soon7d))}</>
        )}
        {' · '}{text.freeSeats.replace('{count}', String(free.withSeats))}
        {free.full > 0 && (
          <> · {text.freeFull.replace('{count}', String(free.full))}</>
        )}
        {' · '}{text.freeTopics.replace('{count}', String(free.topics))}
        {' · '}{text.freeGoing.replace('{count}', String(free.goingTotal))}
      </p>
      <ul className="batch54-rows">
        {free.rows.map((row) => {
          const meetup = byId.get(row.id);
          return (
            <li key={row.id}>
              <button type="button" className="batch54-row-button"
                onClick={() => { if (meetup) onOpenMeetup(meetup); }}>
                <strong>{row.title}</strong>
                <span>
                  {row.communityName} · {topicLabel(row.topic)} ·{' '}
                  {formatDateTime(
                    row.startsAt, locale,
                    meetup?.timezone ?? viewerTimeZone())}
                  {row.location ? ` · ${row.location}` : ''}
                </span>
                <span>
                  {row.full
                    ? text.freeRowFull
                    : row.seatsLeft !== null
                      ? text.freeRowSeats.replace(
                        '{count}', String(row.seatsLeft))
                      : copy.meetups.going.replace(
                        '{count}', String(row.goingCount))}
                  {(row.rsvpedByMe || row.mine) && (
                    <> · {text.freeRowGoing}</>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="batch54-note">{text.freeNote}</p>
    </section>
  );
}

export function ReviewHighlightsPanel({
  reviews,
}: {
  reviews: EventReview[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch54Tools;
  const summary = useMemo(() => summarizeReviewHighlights({
    reviews: reviews ?? [],
  }), [reviews]);
  if (reviews === null || summary.quiet) return null;
  const kindLabel: Record<ReviewHighlightKind, string> = {
    top: text.reviewKindTop,
    detailed: text.reviewKindDetailed,
    latest: text.reviewKindLatest,
  };
  return (
    <section className="batch54-panel" aria-label={text.reviewTitle}>
      <h4 className="batch54-title">{text.reviewTitle}</h4>
      <p className="batch54-note">
        {text.reviewSummary
          .replace('{count}', String(summary.total))
          .replace('{positive}', String(summary.positivePercent))
          .replace('{written}', String(summary.withText))}
        {summary.recent30d > 0 && (
          <> · {text.reviewRecent.replace(
            '{count}', String(summary.recent30d))}</>
        )}
        {' · '}{text.reviewAuthors.replace(
          '{count}', String(summary.authors))}
      </p>
      <span className="batch54-bar" aria-hidden="true">
        <span style={{ width: `${summary.positivePercent}%` }} />
      </span>
      {summary.highlights.length > 0 && (
        <ul className="batch54-rows">
          {summary.highlights.map((row) => (
            <li key={row.id} className="batch54-row-card">
              <strong>
                {kindLabel[row.kind]} · {'★'.repeat(row.rating)}
                {'☆'.repeat(5 - row.rating)} {row.authorName}
                {row.mine && <> · {text.reviewMine}</>}
              </strong>
              <span className="batch54-quote">{row.snippet}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="batch54-note">{text.reviewNote}</p>
    </section>
  );
}

export function PopularMembersPanel({
  members, posts, onOpenMember,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch54Tools;
  const summary = useMemo(() => summarizePopularMembers({
    members: members ?? [], posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) return null;
  const roleLabel = (role: string) => (role === 'host'
    ? copy.meetups.roleHost
    : role === 'moderator'
      ? copy.meetups.roleModerator
      : copy.meetups.roleMember);
  return (
    <section className="batch54-panel" aria-label={text.popularTitle}>
      <h4 className="batch54-title">{text.popularTitle}</h4>
      <p className="batch54-note">
        {text.popularSummary
          .replace('{authors}', String(summary.authors30d))
          .replace('{members}', String(summary.activeMembers))}
        {summary.newMembers30d > 0 && (
          <> · {text.popularNew.replace(
            '{count}', String(summary.newMembers30d))}</>
        )}
        {summary.quietMembers > 0 && (
          <> · {text.popularQuiet.replace(
            '{count}', String(summary.quietMembers))}</>
        )}
        {' · '}{text.popularTopShare.replace(
          '{percent}', String(summary.topSharePercent))}
      </p>
      <ul className="batch54-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch54-row-button"
              disabled={!onOpenMember}
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName} · {roleLabel(row.role)}
              </strong>
              <span>
                {text.popularRow
                  .replace('{posts}', String(row.posts30d))
                  .replace('{photos}', String(row.photoPosts30d))
                  .replace(
                    '{announcements}', String(row.announcements30d))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch54-note">{text.popularNote}</p>
    </section>
  );
}

export function CompletionForecastPanel({
  startsOn, endsOn, checkedDates,
}: {
  startsOn: string;
  endsOn: string;
  checkedDates: string[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch54Tools;
  const forecast = useMemo(() => summarizeCompletionForecast({
    startsOn, endsOn,
    checkedDates: checkedDates ?? [],
    today: localDateString(),
  }), [startsOn, endsOn, checkedDates]);
  if (checkedDates === null || forecast.totalDays === 0) return null;
  const levelLine = {
    notStarted: text.forecastLevelNotStarted,
    complete: text.forecastLevelComplete,
    onTrack: text.forecastLevelOnTrack,
    tight: text.forecastLevelTight,
    outOfReach: text.forecastLevelOutOfReach,
    ended: text.forecastLevelEnded,
  }[forecast.level];
  return (
    <section className="batch54-panel" aria-label={text.forecastTitle}>
      <h4 className="batch54-title">{text.forecastTitle}</h4>
      <p className="batch54-note">
        {text.forecastSummary
          .replace('{done}', String(forecast.checkedDays))
          .replace('{total}', String(forecast.totalDays))
          .replace('{remaining}', String(forecast.remainingDays))}
        {' · '}{levelLine}
      </p>
      <span className="batch54-bar" aria-hidden="true">
        <span style={{ width: `${forecast.paceProjectedPercent}%` }} />
      </span>
      <ul className="batch54-lines">
        <li>{text.forecastDaily.replace(
          '{percent}', String(forecast.dailyMaxPercent))}</li>
        <li>{text.forecastPace
          .replace('{count}', String(forecast.recent7dCheckins))
          .replace('{percent}', String(forecast.paceProjectedPercent))}
        </li>
        {forecast.neededFor80 > 0 && (
          <li>
            {text.forecastNeeded.replace(
              '{count}', String(forecast.neededFor80))}
            {forecast.neededPerWeek80 !== null && (
              <> · {text.forecastPerWeek.replace(
                '{count}', String(forecast.neededPerWeek80))}</>
            )}
          </li>
        )}
        {forecast.bufferDays80 !== null
          && forecast.neededFor80 > 0 && (
          <li>{text.forecastBuffer.replace(
            '{count}', String(forecast.bufferDays80))}</li>
        )}
        {forecast.reach80On && (
          <li>{text.forecastReach.replace(
            '{date}', formatDay(forecast.reach80On, locale))}</li>
        )}
      </ul>
      <p className="batch54-note">{text.forecastNote}</p>
    </section>
  );
}

export function NotificationCategoryPanel({
  items, activeFilter, onPickCategory,
}: {
  items: AppNotification[] | null;
  activeFilter: string;
  onPickCategory: (category: NotificationCategory) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch54Tools;
  const summary = useMemo(() => summarizeNotificationCategories({
    items: (items ?? []).map((item) => ({
      type: item.type,
      category: categoryForType(item.type),
      read: item.read,
      createdAt: item.createdAt,
      actorId: item.actorId,
    })),
  }), [items]);
  if (items === null || summary.quiet) return null;
  const categoryLabel: Record<NotificationCategoryKey, string> = {
    social: copy.notificationTools.filterSocial,
    follows: copy.notificationTools.filterFollows,
    meetups: copy.notificationTools.filterMeetups,
    challenges: copy.notificationTools.filterChallenges,
    reminders: copy.notificationTools.filterReminders,
  };
  return (
    <section className="batch54-panel" aria-label={text.notifTitle}>
      <h4 className="batch54-title">{text.notifTitle}</h4>
      <p className="batch54-note">
        {text.notifSummary
          .replace('{unread}', String(summary.unread))
          .replace('{total}', String(summary.total))
          .replace('{today}', String(summary.today))
          .replace('{week}', String(summary.last7d))}
        {summary.actors7d > 0 && (
          <> · {text.notifActors.replace(
            '{count}', String(summary.actors7d))}</>
        )}
        {summary.actionNeeded > 0 && (
          <> · {text.notifAction
            .replace('{count}', String(summary.actionNeeded))
            .replace('{unread}', String(summary.actionNeededUnread))}</>
        )}
        {summary.oldestUnreadAt && (
          <> · {text.notifOldest.replace(
            '{date}', formatDateTime(
              summary.oldestUnreadAt, locale, viewerTimeZone()))}</>
        )}
      </p>
      <div className="batch54-actions">
        {summary.rows
          .filter((row) => row.total > 0)
          .map((row) => (
            <button key={row.category} type="button"
              aria-pressed={activeFilter === row.category}
              className={activeFilter === row.category
                ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => onPickCategory(row.category)}>
              {categoryLabel[row.category]} ·{' '}
              {text.notifRow
                .replace('{unread}', String(row.unread))
                .replace('{total}', String(row.total))
                .replace('{week}', String(row.last7d))}
            </button>
          ))}
      </div>
      <p className="batch54-note">{text.notifNote}</p>
    </section>
  );
}
