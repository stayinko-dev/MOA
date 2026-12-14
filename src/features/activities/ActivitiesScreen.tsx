import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getActivities, type ActivitiesResult, type ActivityReminder,
} from './activitiesApi';
import {
  getNotificationPreferences, type NotificationPreferences,
} from '../notifications/notificationsApi';

function formatDateTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
    month: 'short', day: 'numeric', weekday: 'short',
    hour: 'numeric', minute: '2-digit',
  }).format(new Date(iso));
}

export function ActivitiesScreen({ onOpenMeetup, onOpenChallenge }: {
  onOpenMeetup: (meetupId: string) => void;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const [data, setData] = useState<ActivitiesResult | null>(null);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setData(null); setFailed(false);
    try {
      const [activities, preferences] = await Promise.all([
        getActivities(), getNotificationPreferences(),
      ]);
      setData(activities);
      setPrefs(preferences);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function reminderLabel(reminder: ActivityReminder): string {
    if (reminder.kind === 'challenge') return copy.activities.reminderCheckin;
    if (reminder.daysAway === 0) return copy.activities.reminderToday;
    if (reminder.daysAway === 1) return copy.activities.reminderTomorrow;
    return copy.activities.reminderInDays.replace('{count}', String(reminder.daysAway));
  }

  if (failed) {
    return (
      <section className="feed-error" role="alert">
        <p>{copy.activities.loadError}</p>
        <button type="button" onClick={() => void load()}>{copy.activities.retry}</button>
      </section>
    );
  }
  if (data === null) {
    return (
      <div className="feed-skeleton" role="status" aria-label={copy.activities.loading}>
        {[0, 1, 2].map((i) => (
          <div key={i} className="feed-skeleton-card">
            <div className="feed-skeleton-line short" />
            <div className="feed-skeleton-line" />
          </div>
        ))}
      </div>
    );
  }

  const showReminders = prefs?.reminders !== false && data.reminders.length > 0;
  const isEmpty = data.communities.length === 0
    && data.upcoming.length === 0
    && data.completedMeetups.length === 0
    && data.activeChallenges.length === 0
    && data.completedChallenges.length === 0;

  return (
    <div className="activities-screen">
      {showReminders && (
        <section className="activities-section" aria-label={copy.activities.reminders}>
          <h3 className="profile-posts-title">{copy.activities.reminders}</h3>
          <p className="feed-sample-note">{copy.activities.remindersHint}</p>
          <ul className="activities-list">
            {data.reminders.map((reminder) => (
              <li key={reminder.id}>
                <button type="button" className="activities-row is-reminder"
                  onClick={() => (reminder.meetupId
                    ? onOpenMeetup(reminder.meetupId)
                    : reminder.challengeId && onOpenChallenge(reminder.challengeId))}>
                  <span className="activities-row-main">
                    <strong>{reminder.title}</strong>
                    <span>{reminderLabel(reminder)}</span>
                  </span>
                  <span className="activities-row-meta">
                    {reminder.kind === 'meetup'
                      ? formatDateTime(reminder.at, locale)
                      : copy.activities.checkinToday}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="activities-section">
        <h3 className="profile-posts-title">{copy.activities.upcoming}</h3>
        {data.upcoming.length === 0 ? (
          <p className="feed-empty">{copy.activities.upcomingEmpty}</p>
        ) : (
          <ul className="activities-list">
            {data.upcoming.map((meetup) => (
              <li key={meetup.id}>
                <button type="button" className="activities-row"
                  onClick={() => onOpenMeetup(meetup.id)}>
                  <span className="activities-row-main">
                    <strong>{meetup.title}</strong>
                    <span>{meetup.communityName}{meetup.location ? ` · ${meetup.location}` : ''}</span>
                  </span>
                  <span className="activities-row-meta">
                    {formatDateTime(meetup.startsAt, locale)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="activities-section">
        <h3 className="profile-posts-title">{copy.activities.activeChallenges}</h3>
        {data.challengesPending ? (
          <p className="feed-empty">{copy.challenges.migrationPending}</p>
        ) : data.activeChallenges.length === 0 ? (
          <p className="feed-empty">{copy.activities.challengesEmpty}</p>
        ) : (
          <ul className="activities-list">
            {data.activeChallenges.map((challenge) => (
              <li key={challenge.id}>
                <button type="button" className="activities-row"
                  onClick={() => onOpenChallenge(challenge.id)}>
                  <span className="activities-row-main">
                    <strong>{challenge.title}</strong>
                    <span>
                      {copy.activities.progress.replace('{count}', String(challenge.myProgress))}
                      {' · '}
                      {copy.activities.streak.replace('{count}', String(challenge.myStreak))}
                    </span>
                  </span>
                  <span className="activities-row-meta">
                    {challenge.checkedInToday
                      ? copy.activities.checkedIn
                      : copy.activities.checkinToday}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="activities-section">
        <h3 className="profile-posts-title">{copy.activities.joinedCommunities}</h3>
        {data.communities.length === 0 ? (
          <p className="feed-empty">{copy.activities.communitiesEmpty}</p>
        ) : (
          <ul className="activities-list">
            {data.communities.map((community) => (
              <li key={community.id} className="activities-row is-static">
                <span className="activities-row-main">
                  <strong>{community.name}</strong>
                  <span>{community.topic}</span>
                </span>
                <span className="activities-row-meta">
                  {community.status === 'pending'
                    ? copy.activities.pendingApproval
                    : community.role === 'host'
                      ? copy.activities.roleHost
                      : community.role === 'moderator'
                        ? copy.activities.roleModerator
                        : copy.activities.roleMember}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="activities-section">
        <h3 className="profile-posts-title">{copy.activities.completed}</h3>
        {data.completedMeetups.length === 0 && data.completedChallenges.length === 0 ? (
          <p className="feed-empty">{copy.activities.completedEmpty}</p>
        ) : (
          <ul className="activities-list">
            {data.completedMeetups.map((meetup) => (
              <li key={meetup.id}>
                <button type="button" className="activities-row"
                  onClick={() => onOpenMeetup(meetup.id)}>
                  <span className="activities-row-main">
                    <strong>{meetup.title}</strong>
                    <span>{meetup.communityName}</span>
                  </span>
                  <span className="activities-row-meta">
                    {formatDateTime(meetup.startsAt, locale)}
                  </span>
                </button>
              </li>
            ))}
            {data.completedChallenges.map((challenge) => (
              <li key={challenge.id}>
                <button type="button" className="activities-row"
                  onClick={() => onOpenChallenge(challenge.id)}>
                  <span className="activities-row-main">
                    <strong>{challenge.title}</strong>
                    <span>
                      {challenge.completedByMe
                        ? copy.activities.badgeEarned
                        : copy.activities.progress.replace(
                          '{count}', String(challenge.myProgress))}
                    </span>
                  </span>
                  <span className="activities-row-meta">{challenge.endsOn}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {isEmpty && <p className="feed-sample-note">{copy.activities.emptyHint}</p>}
    </div>
  );
}
