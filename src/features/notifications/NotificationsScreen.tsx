import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getNotifications, markAllNotificationsRead, markNotificationRead,
  markNotificationsRead,
  getNotificationPreferences, saveNotificationPreferences,
  type AppNotification, type NotificationPreferenceKey,
  type NotificationPreferences,
} from './notificationsApi';
import {
  bundleNotifications, filterNotifications, notificationFilterCounts,
  type NotificationBundle, type NotificationFilter,
} from './notificationsUnit';
import { ActivitiesScreen } from '../activities/ActivitiesScreen';
import {
  generateMyReminders, getPushStatus, subscribeToPush, unsubscribeFromPush,
  type PushStatus,
} from './pushApi';
import { relativeTime } from '../../lib/datetime';
import { notificationTarget } from '../batch/batch4Tools';
import { MentionInboxPanel } from '../batch/Batch38Panels';
const QuietHoursBanner = lazy(() => import('../batch/Batch43Panels')
  .then((m) => ({ default: m.QuietHoursBanner })));
const QuietHoursSettings = lazy(() => import('../batch/Batch43Panels')
  .then((m) => ({ default: m.QuietHoursSettings })));
const ReviewRequestCard = lazy(() => import('../batch/Batch46Panels')
  .then((m) => ({ default: m.ReviewRequestCard })));
// Batch unit 54: category summary loads with the list.
const NotificationCategoryPanel = lazy(
  () => import('../batch/Batch54Panels')
    .then((m) => ({ default: m.NotificationCategoryPanel })));
// Batch unit 64: notification week under the category summary.
const NotificationWeekPanel = lazy(
  () => import('../batch/Batch64Panels')
    .then((m) => ({ default: m.NotificationWeekPanel })));
// Batch unit 74: notification month under the notification week.
const NotificationMonthPanel = lazy(
  () => import('../batch/Batch74Panels')
    .then((m) => ({ default: m.NotificationMonthPanel })));
// Batch unit 81: notification weekly trend under notification month.
const NotificationWeeklyTrendPanel = lazy(
  () => import('../batch/Batch81Panels')
    .then((m) => ({ default: m.NotificationWeeklyTrendPanel })));
// Batch unit 88: notification weekly ranking under weekly trend.
const NwrPanel = lazy(
  () => import('../batch/Batch88Panels')
    .then((m) => ({ default: m.NwrPanel })));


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
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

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
      challenge_checkin_comment: copy.challengeDetail.notifCheer,
      mention: copy.composeTools.notifMention,
      event_news: copy.direction169.eventNewsBody,
    }[notification.type];
    return template.replace('{name}', notification.actorName);
  }

  function bundleMessage(bundle: NotificationBundle): string {
    const head = bundle.items[0];
    if (bundle.items.length === 1) return messageFor(head);
    const groupedName = copy.notificationTools.grouped
      .replace('{name}', head.actorName)
      .replace('{count}', String(bundle.items.length - 1));
    return messageFor({ ...head, actorName: groupedName });
  }

  // Where the tap lands, shown on the row so the destination is
  // never a surprise (batch unit 4).
  function targetLabel(notification: AppNotification): string {
    const labels = {
      post: copy.batch4Tools.targetPost,
      meetup: copy.batch4Tools.targetMeetup,
      group: copy.batch4Tools.targetGroup,
      challenge: copy.batch4Tools.targetChallenge,
      member: copy.batch4Tools.targetMember,
      meetups: copy.batch4Tools.targetMeetups,
      groups: copy.batch4Tools.targetGroups,
      challenges: copy.batch4Tools.targetChallenges,
      none: copy.batch4Tools.targetGone,
    };
    return labels[notificationTarget(notification).kind];
  }

  async function handleOpenBundle(bundle: NotificationBundle) {
    const unreadIds = bundle.items.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length > 0) {
      setItems((prev) => (prev ?? []).map((n) => (
        unreadIds.includes(n.id) ? { ...n, read: true } : n
      )));
      onUnreadChange(Math.max(0, unread - unreadIds.length));
      try {
        await markNotificationsRead(unreadIds);
      } catch {
        setActionError(true);
      }
    }
    onOpen(bundle.items[0]);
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

  async function togglePreference(category: NotificationPreferenceKey) {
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

  const settingRows: { category: NotificationPreferenceKey; label: string }[] = [
    { category: 'likes', label: copy.notificationTools.settingLikes },
    { category: 'comments', label: copy.notificationTools.settingComments },
    { category: 'follows', label: copy.notifications.settingFollows },
    { category: 'meetups', label: copy.notifications.settingMeetups },
    { category: 'challenges', label: copy.notifications.settingChallenges },
    { category: 'reminders', label: copy.notifications.settingReminders },
    { category: 'events', label: copy.direction169.eventNews },
  ];

  const counts = notificationFilterCounts(items ?? []);
  const bundles = bundleNotifications(
    filterNotifications(items ?? [], filter, unreadOnly),
  );
  const filterRows: { value: NotificationFilter; label: string }[] = [
    { value: 'all', label: copy.notificationTools.filterAll },
    { value: 'social', label: copy.notificationTools.filterSocial },
    { value: 'follows', label: copy.notificationTools.filterFollows },
    { value: 'meetups', label: copy.notificationTools.filterMeetups },
    { value: 'challenges', label: copy.notificationTools.filterChallenges },
    { value: 'reminders', label: copy.notificationTools.filterReminders },
    { value: 'events', label: copy.direction169.eventNews },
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

      {view === 'notifications' && items !== null && !failed && (
        <div className="feed-chips notifications-filters" role="group"
          aria-label={copy.notifications.title}>
          {filterRows.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={filter === value}
              className={filter === value ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setFilter(value)}>
              {label}
              {counts[value] > 0 && (
                <span className="notification-filter-count">{counts[value]}</span>
              )}
            </button>
          ))}
          <button type="button" aria-pressed={unreadOnly}
            className={unreadOnly ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setUnreadOnly((on) => !on)}>
            {copy.notificationTools.unreadOnly}
          </button>
        </div>
      )}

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
          <Suspense fallback={null}><QuietHoursSettings /></Suspense>
        </section>
      )}

      {view === 'activity' ? (
        <ActivitiesScreen onOpenMeetup={onOpenMeetup} onOpenChallenge={onOpenChallenge} />
      ) : (<>

      {actionError && (
        <p className="feed-compose-error" role="alert">{copy.notifications.actionError}</p>
      )}

      <Suspense fallback={null}><QuietHoursBanner key={String(settingsOpen)} /></Suspense>

      <MentionInboxPanel onOpen={onOpen} />

      {items !== null && !failed && (
        <Suspense fallback={null}>
          <NotificationCategoryPanel
            items={items}
            activeFilter={filter}
            onPickCategory={(category) => setFilter(category)}
          />
        </Suspense>
      )}

      {items !== null && !failed && (
        <Suspense fallback={null}>
          <NotificationWeekPanel items={items} />
        </Suspense>
      )}

      {items !== null && !failed && (
        <Suspense fallback={null}>
          <NotificationMonthPanel items={items} />
        </Suspense>
      )}

      {items !== null && !failed && (
        <Suspense fallback={null}>
          <NotificationWeeklyTrendPanel items={items} />
        </Suspense>
      )}

      {items !== null && !failed && (
        <Suspense fallback={null}>
          <NwrPanel items={items} />
        </Suspense>
      )}

      {items !== null && !failed && (
        <Suspense fallback={null}>
          <ReviewRequestCard items={items} onOpen={handleOpen} />
        </Suspense>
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
      ) : bundles.length === 0 ? (
        <div className="notifications-empty">
          <p>{copy.notificationTools.filterEmpty}</p>
          <span>{copy.notificationTools.filterEmptyHint}</span>
        </div>
      ) : (
        <ul className="notification-list">
          {bundles.map((bundle) => {
            const head = bundle.items[0];
            const isExpanded = expanded.has(bundle.key);
            return (
              <li key={bundle.key}>
                <div className="notification-bundle">
                  <button type="button"
                    className={bundle.read ? 'notification-row' : 'notification-row is-unread'}
                    aria-label={`${bundleMessage(bundle)} · ${relativeTime(head.createdAt, locale)}${bundle.read ? '' : ` · ${copy.notifications.unread}`}`}
                    onClick={() => void handleOpenBundle(bundle)}>
                    <span className="feed-avatar" aria-hidden="true">
                      {head.actorName.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="notification-main">
                      <span className="notification-message">{bundleMessage(bundle)}</span>
                      {head.targetLabel && (
                        <span className="notification-target">{head.targetLabel}</span>
                      )}
                      <span className="notification-meta">
                        {relativeTime(head.createdAt, locale)}
                        {' · '}{targetLabel(head)}
                        {bundle.items.length > 1 && (
                          <> · {copy.notificationTools.expandBundle
                            .replace('{count}', String(bundle.items.length))}</>
                        )}
                      </span>
                    </span>
                    {!bundle.read && <span className="notification-dot" aria-hidden="true" />}
                  </button>
                  {bundle.items.length > 1 && (
                    <button type="button" className="notification-bundle-toggle"
                      aria-expanded={isExpanded}
                      onClick={() => setExpanded((prev) => {
                        const next = new Set(prev);
                        if (next.has(bundle.key)) next.delete(bundle.key);
                        else next.add(bundle.key);
                        return next;
                      })}>
                      {isExpanded
                        ? copy.notificationTools.collapseBundle
                        : copy.notificationTools.expandBundle
                          .replace('{count}', String(bundle.items.length))}
                    </button>
                  )}
                </div>
                {isExpanded && (
                  <ul className="notification-bundle-items">
                    {bundle.items.map((notification) => (
                      <li key={notification.id}>
                        <button type="button"
                          className={notification.read
                            ? 'notification-row is-nested'
                            : 'notification-row is-nested is-unread'}
                          onClick={() => void handleOpen(notification)}>
                          <span className="feed-avatar" aria-hidden="true">
                            {notification.actorName.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="notification-main">
                            <span className="notification-message">
                              {messageFor(notification)}
                            </span>
                            <span className="notification-meta">
                              @{notification.actorUsername} · {relativeTime(notification.createdAt, locale)}
                              {' · '}{targetLabel(notification)}
                            </span>
                          </span>
                          {!notification.read && (
                            <span className="notification-dot" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      </>)}
    </section>
  );
}
