import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import { localDateString } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type {
  CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeChallengeOps, summarizeGroupOps, summarizeMyHosting,
} from './batch15Tools';

/**
 * Batch unit 15 panels, no migration:
 * 1. My hosting stats above the meetup list, derived from
 *    the meetups I created in the already-loaded list.
 * 2. Group operations stats for managers on the group
 *    detail, from the members/posts/meetups already loaded.
 * 3. Challenge operations stats for the creator on the
 *    challenge detail, from participant progress and the
 *    check-ins already loaded. Rejected check-ins never
 *    count as activity.
 */

function StatGrid({ items }: {
  items: { label: string; value: string }[];
}) {
  return (
    <div className="group-stats ops-stats">
      {items.map((item) => (
        <div key={item.label} className="group-stat">
          <strong>{item.value}</strong>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

function TrendBars({ values, labels, ariaLabel }: {
  values: number[];
  labels: string[];
  ariaLabel: string;
}) {
  const max = Math.max(1, ...values);
  return (
    <div className="ops-trend" role="img" aria-label={ariaLabel}>
      {values.map((value, index) => (
        <div key={labels[index]} className="ops-trend-col">
          <span className="ops-trend-value">{value}</span>
          <span className="ops-trend-bar" aria-hidden="true">
            <span style={{ height: `${Math.round((value / max) * 100)}%` }} />
          </span>
          <span className="ops-trend-label">{labels[index]}</span>
        </div>
      ))}
    </div>
  );
}

export function MyHostingStatsPanel({ meetups, topicLabel, onOpenMeetup }: {
  meetups: Meetup[];
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch15Tools;
  const stats = summarizeMyHosting(meetups);
  if (stats.total === 0) return null;
  return (
    <section className="ops-panel" aria-label={text.hostingTitle}>
      <h3>{text.hostingTitle}</h3>
      <StatGrid items={[
        { label: text.hostingTotal, value: String(stats.total) },
        { label: text.hostingUpcoming, value: String(stats.upcoming) },
        { label: text.hostingPast, value: String(stats.past) },
        {
          label: text.hostingAverageGoing,
          value: String(stats.averageGoing),
        },
        {
          label: text.hostingFillRate,
          value: stats.fillRatePercent === null
            ? '—' : `${stats.fillRatePercent}%`,
        },
        { label: text.hostingFull, value: String(stats.fullUpcoming) },
        {
          label: text.hostingWaitlist,
          value: String(stats.waitlistUpcoming),
        },
        {
          label: text.hostingUpcomingGoing,
          value: String(stats.upcomingGoing),
        },
      ]} />
      {stats.nextMeetup && (
        <p className="ops-panel-note">
          {text.hostingNext}{' '}
          <button type="button" className="home-inline-link"
            onClick={() => onOpenMeetup(stats.nextMeetup!.id)}>
            {stats.nextMeetup.title} ·{' '}
            {formatDateTime(
              stats.nextMeetup.startsAt, locale, viewerTimeZone())}
          </button>
        </p>
      )}
      {stats.busiest && (
        <p className="ops-panel-note">
          {text.hostingBusiest
            .replace('{title}', stats.busiest.title)
            .replace('{count}', String(stats.busiest.goingCount))}
          {stats.topTopic && (
            <> · {text.hostingTopTopic
              .replace('{topic}', topicLabel(stats.topTopic.topic))
              .replace('{count}', String(stats.topTopic.count))}</>
          )}
        </p>
      )}
    </section>
  );
}

export function GroupOpsStatsPanel({ members, posts, meetups }: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  meetups: Meetup[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch15Tools;
  if (!members || !posts || !meetups) return null;
  const stats = summarizeGroupOps({ members, posts, meetups });
  return (
    <section className="meetup-section ops-panel"
      aria-label={text.groupOpsTitle}>
      <h3>{text.groupOpsTitle}</h3>
      <p className="ops-panel-note">{text.groupOpsNote}</p>
      <StatGrid items={[
        { label: text.groupOpsMembers, value: String(stats.activeMembers) },
        { label: text.groupOpsPending, value: String(stats.pendingMembers) },
        { label: text.groupOpsManagers, value: String(stats.managers) },
        {
          label: text.groupOpsNew7d,
          value: String(stats.newMembers7d),
        },
        {
          label: text.groupOpsNew30d,
          value: String(stats.newMembers30d),
        },
        { label: text.groupOpsPosts7d, value: String(stats.posts7d) },
        { label: text.groupOpsPosts30d, value: String(stats.posts30d) },
        {
          label: text.groupOpsAnnouncements30d,
          value: String(stats.announcements30d),
        },
        {
          label: text.groupOpsPosterRate,
          value: stats.posterRatePercent === null
            ? '—' : `${stats.posterRatePercent}%`,
        },
        {
          label: text.groupOpsWithoutPost,
          value: String(stats.membersWithoutPost30d),
        },
        {
          label: text.groupOpsAverageGoing,
          value: stats.averageGoingUpcoming === null
            ? '—' : String(stats.averageGoingUpcoming),
        },
        {
          label: text.groupOpsFillRate,
          value: stats.fillRateUpcomingPercent === null
            ? '—' : `${stats.fillRateUpcomingPercent}%`,
        },
      ]} />
      <p className="ops-trend-title">{text.groupOpsTrendTitle}</p>
      <TrendBars
        values={stats.weeklyTrend.map((week) => week.posts)}
        labels={stats.weeklyTrend.map(
          (week) => text.groupOpsWeekLabel
            .replace('{count}', String(3 - week.weekIndex)),
        )}
        ariaLabel={text.groupOpsTrendPosts}
      />
      <TrendBars
        values={stats.weeklyTrend.map((week) => week.joins)}
        labels={stats.weeklyTrend.map(
          (week) => text.groupOpsWeekLabel
            .replace('{count}', String(3 - week.weekIndex)),
        )}
        ariaLabel={text.groupOpsTrendJoins}
      />
      <p className="ops-panel-note">
        {text.groupOpsTrendNote}
      </p>
    </section>
  );
}

export function ChallengeOpsStatsPanel({ challenge, progress, checkins }: {
  challenge: Challenge;
  progress: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch15Tools;
  if (!progress || !checkins) return null;
  const stats = summarizeChallengeOps({
    startsOn: challenge.startsOn,
    endsOn: challenge.endsOn,
    totalDays: challenge.totalDays,
    progress,
    checkins,
    today: localDateString(),
  });
  return (
    <section className="ops-panel" aria-label={text.challengeOpsTitle}>
      <h3>{text.challengeOpsTitle}</h3>
      <p className="ops-panel-note">{text.challengeOpsNote}</p>
      <StatGrid items={[
        {
          label: text.challengeOpsParticipants,
          value: String(stats.participants),
        },
        { label: text.challengeOpsStarted, value: String(stats.started) },
        {
          label: text.challengeOpsNotStarted,
          value: String(stats.notStarted),
        },
        {
          label: text.challengeOpsActiveToday,
          value: String(stats.activeToday),
        },
        {
          label: text.challengeOpsActive7d,
          value: String(stats.active7d),
        },
        {
          label: text.challengeOpsCheckins7d,
          value: String(stats.checkins7d),
        },
        {
          label: text.challengeOpsAverageProgress,
          value: `${stats.averageProgress}%`,
        },
        {
          label: text.challengeOpsElapsed,
          value: `${stats.elapsedPercent}%`,
        },
        {
          label: text.challengeOpsBehind,
          value: String(stats.behindPace),
        },
        {
          label: text.challengeOpsStreak3,
          value: String(stats.streak3Plus),
        },
        {
          label: text.challengeOpsPendingReview,
          value: String(stats.pendingReview),
        },
        {
          label: text.challengeOpsPhotoRate,
          value: stats.photoRatePercent === null
            ? '—' : `${stats.photoRatePercent}%`,
        },
      ]} />
      <p className="ops-trend-title">{text.challengeOpsTrendTitle}</p>
      <TrendBars
        values={stats.dailyTrend.map((day) => day.checkins)}
        labels={stats.dailyTrend.map((day) => day.date.slice(5))}
        ariaLabel={text.challengeOpsTrendTitle}
      />
      {stats.completers > 0 && (
        <p className="ops-panel-note">
          {text.challengeOpsCompleters
            .replace('{count}', String(stats.completers))
            .replace(
              '{rate}',
              stats.completionRatePercent === null
                ? '—' : String(stats.completionRatePercent),
            )}
        </p>
      )}
    </section>
  );
}
