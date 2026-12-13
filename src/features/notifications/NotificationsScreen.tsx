import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getNotifications, markAllNotificationsRead, markNotificationRead,
  type AppNotification,
} from './notificationsApi';

function relativeTime(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.round(diff / 60_000));
  const rtf = new Intl.RelativeTimeFormat(locale === 'ko' ? 'ko' : 'en', { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  return rtf.format(-Math.round(hours / 24), 'day');
}

export function NotificationsScreen({ onOpen, onUnreadChange }: {
  /** Navigate to the related post/meetup; follow has no target screen yet. */
  onOpen: (notification: AppNotification) => void;
  onUnreadChange: (unread: number) => void;
}) {
  const { copy, locale } = useLocale();
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setItems(null); setFailed(false);
    try {
      const result = await getNotifications();
      setItems(result.notifications);
      setUnavailable(result.unavailable);
      onUnreadChange(result.notifications.filter((n) => !n.read).length);
    } catch {
      setFailed(true);
    }
  }, [onUnreadChange]);

  useEffect(() => { void load(); }, [load]);

  const unread = (items ?? []).filter((n) => !n.read).length;

  function messageFor(notification: AppNotification): string {
    const template = {
      like: copy.notifications.liked,
      comment: copy.notifications.commented,
      follow: copy.notifications.followed,
      rsvp: copy.notifications.rsvped,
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

  return (
    <section className="notifications-screen">
      <div className="notifications-head">
        <div>
          <p className="meetup-label">{copy.notifications.eyebrow}</p>
          <h2 className="meetup-title">{copy.notifications.title}</h2>
        </div>
        {unread > 0 && (
          <button type="button" className="notifications-mark-all"
            disabled={markingAll} onClick={() => void handleMarkAll()}>
            {copy.notifications.markAllRead}
          </button>
        )}
      </div>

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
    </section>
  );
}
