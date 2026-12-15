import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getNotifications, markAllNotificationsRead, markNotificationRead,
  getNotificationPreferences, saveNotificationPreferences,
  type AppNotification, type NotificationCategory, type NotificationPreferences,
} from './notificationsApi';
import { ActivitiesScreen } from '../activities/ActivitiesScreen';
import {
  generateMyReminders, getPushStatus, subscribeToPush, unsubscribeFromPush,
  type PushStatus,
} from './pushApi';
import { relativeTime } from '../../lib/datetime';


export function NotificationsScreen({ onOpen, onUnreadChange, onOpenMeetup, onOpenChallenge }: {
  /** Navigate to the related post/meetup/member/challenge. */
  onOpen: (notification: AppNotification) => void;
  onUnreadChange: (unread: number) => void;
  onOpenMeetup: (meetupId: string) => void;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const [view, setView] = useState<'activity' | 'notifications'>('notifications');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const { copy, locale } = useLocale();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setItems(null); setFailed(false);
    try {
      // Materialize today's reminders first so they appear in this list.
      await generateMyReminders();
      const [result, preferences] = await Promise.all([
        getNotifications(), getNotificationPreferences(),
      ]);
      setPrefs(preferences);
      setItems(result.notifications);
      setUnavailable(result.unavailable);
      onUnreadChange(result.notifications.filter((n) => !n.read).length);
    } catch {
      setFailed(true);
    }
  }, [onUnreadChange]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void getPushStatus().then(setPushStatus); }, []);

  const unread = (items ?? []).filter((n) => !n.read).length;

  function messageFor(notification: AppNotification): string {
    const template = {
      like: copy.notifications.liked,
      comment: copy.notifications.commented,
      follow: copy.notifications.followed,
      rsvp: copy.notifications.rsvped,
      community_approved: copy.notifications.communityApproved,
      community_rejected: copy.notifications.communityRejected,
      challenge_joined: copy.notifications.challengeJoined,
      challenge_checkin: copy.notifications.challengeCheckin,
      challenge_completed: copy.notifications.challengeCompleted,
      meetup_reminder: copy.notifications.meetupReminder,
      challenge_reminder: copy.notifications.challengeReminder,
      meetup_announcement: copy.hostTools.notifAnnouncement,
      waitlist_promoted: copy.hostTools.notifWaitlistPromoted,
      meetup_rescheduled: copy.hostTools.notifRescheduled,
      review_request: copy.hostTools.notifReviewRequest,
      challenge_announcement: copy.challengeTools.notifAnnouncement,
      challenge_checkin_approved: copy.challengeTools.notifApproved,
      challenge_checkin_rejected: copy.challengeTools.notifRejected,
    }[notification.type];
    return template.replace('{name}', notification.actorName);
  }

  async function handleOpen(notification: AppNotification) {
    if (!notification.read) {
      setItems((prev) => (prev ?? []).map((n) => (
        n.id === notification.id ? { ...n, read: true } : n
      )));
      onUnreadChange(Math.max(0, unread - 1));
      try {
        await markNotificationRead(notification.id);
      } catch {
        // Keep the optimistic read state; the badge resyncs on next load.
        setActionError(true);
      }
    }
    onOpen(notification);
  }

  async function handleMarkAll() {
    if (markingAll || unread === 0) return;
    setMarkingAll(true); setActionError(false);
    try {
      await markAllNotificationsRead();
      setItems((prev) => (prev ?? []).map((n) => ({ ...n, read: true })));
      onUnreadChange(0);
    } catch {
      setActionError(true);
    } finally {
      setMarkingAll(false);
    }
  }

  async function togglePreference(category: NotificationCategory) {
    if (!prefs) return;
    const next = { ...prefs, [category]: !prefs[category] };
    setPrefs(next);
    try {
      await saveNotificationPreferences(next);
      await load();
    } catch {
      setActionError(true);
      setPrefs(prefs);
    }
  }

  async function togglePush() {
    if (pushBusy || !pushStatus) return;
    setPushBusy(true); setPushNotice(null);
    try {
      if (pushStatus === 'subscribed') {
        await unsubscribeFromPush();
        setPushStatus('unsubscribed');
      } else {
        const result = await subscribeToPush();
        if (result.ok) {
          setPushStatus('subscribed');
        } else {
          setPushStatus(await getPushStatus());
          setPushNotice(result.reason === 'migrationPending'
            ? copy.notifications.pushMigrationPending
            : result.reason === 'denied'
              ? copy.notifications.pushDenied
              : copy.notifications.pushError);
        }
      }
    } catch {
      setPushNotice(copy.notifications.pushError);
    } finally {
      setPushBusy(false);
    }
  }

  const settingRows: { category: NotificationCategory; label: string }[] = [
    { category: 'social', label: copy.notifications.settingSocial },
    { category: 'follows', label: copy.notifications.settingFollows },
    { category: 'meetups', label: copy.notifications.settingMeetups },
    { category: 'challenges', label: copy.notifications.settingChallenges },
    { category: 'reminders', label: copy.notifications.settingReminders },
  ];

  return (
    <section className="notifications-screen">
      <div className="notifications-head">
        <div>
          <p className="meetup-label">{copy.notifications.eyebrow}</p>
          <h2 className="meetup-title">{copy.notifications.title}</h2>
        </div>
        <span className="notifications-head-actions">
          {view === 'notifications' && unread > 0 && (
            <button type="button" className="notifications-mark-all"
              disabled={markingAll} onClick={() => void handleMarkAll()}>
              {copy.notifications.markAllRead}
            </button>
          )}
          <button type="button" className="notifications-mark-all"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((open) => !open)}>
            {copy.notifications.settings}
          </button>
        </span>
      </div>

      <div className="feed-chips activities-segment" role="tablist"
        aria-label={copy.activities.title}>
        {(['activity', 'notifications'] as const).map((value) => (
          <button key={value} type="button" role="tab" aria-selected={view === value}
            className={view === value ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setView(value)}>
            {value === 'activity' ? copy.activities.title : copy.notifications.title}
          </button>
        ))}
      </div>

      {settingsOpen && prefs && (
        <section className="notification-settings" aria-label={copy.notifications.settings}>
          <p className="feed-sample-note">{copy.notifications.settingsHint}</p>
          <div className="notification-setting-row">
            <span>
              {copy.notifications.pushTitle}
              <span className="notification-push-hint">
                {pushStatus === 'preparing'
                  ? copy.notifications.pushPreparing
                  : pushStatus === 'unsupported'
                    ? copy.notifications.pushUnsupported
                    : pushStatus === 'denied'
                      ? copy.notifications.pushDenied
                      : pushStatus === 'subscribed'
                        ? copy.notifications.pushOn
                        : copy.notifications.pushHint}
              </span>
            </span>
            {(pushStatus === 'subscribed' || pushStatus === 'unsubscribed') && (
              <button type="button" className="notifications-mark-all"
                disabled={pushBusy} onClick={() => void togglePush()}>
                {pushStatus === 'subscribed'
                  ? copy.notifications.pushDisable
                  : copy.notifications.pushEnable}
              </button>
            )}
          </div>
          {pushNotice && (
            <p className="feed-compose-error" role="alert">{pushNotice}</p>
          )}
          {settingRows.map(({ category, label }) => (
            <label key={category} className="notification-setting-row">
              <span>{label}</span>
              <input type="checkbox" checked={prefs[category]}
                onChange={() => void togglePreference(category)} />
            </label>
          ))}
        </section>
      )}

      {view === 'activity' ? (
        <ActivitiesScreen onOpenMeetup={onOpenMeetup} onOpenChallenge={onOpenChallenge} />
      ) : (<>

      {actionError && (
        <p className="feed-compose-error" role="alert">{copy.notifications.actionError}</p>
      )}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{copy.notifications.loadError}</p>
          <button type="button" onClick={() => void load()}>{copy.notifications.retry}</button>
        </section>
      ) : items === null ? (
        <div className="feed-skeleton" role="status" aria-label={copy.notifications.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="notifications-empty">
          <p>{copy.notifications.empty}</p>
          <span>{unavailable ? copy.notifications.unavailable : copy.notifications.emptyHint}</span>
        </div>
      ) : (
        <ul className="notification-list">
          {items.map((notification) => (
            <li key={notification.id}>
              <button type="button"
                className={notification.read ? 'notification-row' : 'notification-row is-unread'}
                aria-label={`${messageFor(notification)} · ${relativeTime(notification.createdAt, locale)}${notification.read ? '' : ` · ${copy.notifications.unread}`}`}
                onClick={() => void handleOpen(notification)}>
                <span className="feed-avatar" aria-hidden="true">
                  {notification.actorName.slice(0, 1).toUpperCase()}
                </span>
                <span className="notification-main">
                  <span className="notification-message">{messageFor(notification)}</span>
                  {notification.targetLabel && (
                    <span className="notification-target">{notification.targetLabel}</span>
                  )}
                  <span className="notification-meta">
                    @{notification.actorUsername} · {relativeTime(notification.createdAt, locale)}
                  </span>
                </span>
                {!notification.read && <span className="notification-dot" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      </>)}
    </section>
  );
}
