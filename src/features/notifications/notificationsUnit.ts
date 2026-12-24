import {
  categoryForType,
  type AppNotification,
  type NotificationCategory,
} from './notificationsApi';

/**
 * Notifications unit: bundling + filtering, Instagram/Facebook style.
 *
 * Bundling collapses repeat notifications about the same target into one
 * row ("Mina and 3 others liked your post") so a popular post cannot
 * bury meetup approvals and reminders. Rows only bundle when they share
 * type AND target; system rows without a target (or a lone actor) stay
 * individual. Order is newest-bundle-first, matching the raw list.
 */

export type NotificationFilter = 'all' | NotificationCategory;

export type NotificationBundle = {
  /** Stable key: type + target (or the single row id when unbundled). */
  key: string;
  /** Newest row first; items[0] drives navigation and the headline. */
  items: AppNotification[];
  /** Distinct actor names, newest first, for the "and N others" label. */
  actorNames: string[];
  unreadCount: number;
  /** True only when every row in the bundle is read. */
  read: boolean;
  latestAt: string;
};

function targetKey(notification: AppNotification): string | null {
  const target = notification.postId
    ?? notification.eventId
    ?? notification.communityId
    ?? notification.challengeId;
  if (target) return `${notification.type}:${target}`;
  // Follows have no target; bundle same-day follows like Instagram does.
  if (notification.type === 'follow') {
    return `follow:${notification.createdAt.slice(0, 10)}`;
  }
  return null;
}

export function bundleNotifications(
  items: AppNotification[],
): NotificationBundle[] {
  const bundles: NotificationBundle[] = [];
  const byKey = new Map<string, NotificationBundle>();
  for (const item of items) {
    const key = targetKey(item);
    const existing = key ? byKey.get(key) : undefined;
    if (existing) {
      existing.items.push(item);
      if (!existing.actorNames.includes(item.actorName)) {
        existing.actorNames.push(item.actorName);
      }
      if (!item.read) existing.unreadCount += 1;
      existing.read = existing.read && item.read;
      continue;
    }
    const bundle: NotificationBundle = {
      key: key ?? item.id,
      items: [item],
      actorNames: [item.actorName],
      unreadCount: item.read ? 0 : 1,
      read: item.read,
      latestAt: item.createdAt,
    };
    if (key) byKey.set(key, bundle);
    bundles.push(bundle);
  }
  return bundles;
}

/** Category filter + unread-only, applied before bundling. */
export function filterNotifications(
  items: AppNotification[],
  filter: NotificationFilter,
  unreadOnly: boolean,
): AppNotification[] {
  return items.filter((item) => {
    if (unreadOnly && item.read) return false;
    if (filter !== 'all' && categoryForType(item.type) !== filter) return false;
    return true;
  });
}

export type NotificationFilterCounts = Record<NotificationFilter, number> & {
  unread: number;
};

/** Unread counts per filter chip, so badges never promise empty lists. */
export function notificationFilterCounts(
  items: AppNotification[],
): NotificationFilterCounts {
  const counts: NotificationFilterCounts = {
    all: 0, social: 0, follows: 0, meetups: 0, challenges: 0,
    reminders: 0, events: 0, unread: 0,
  };
  for (const item of items) {
    if (item.read) continue;
    counts.all += 1;
    counts.unread += 1;
    counts[categoryForType(item.type)] += 1;
  }
  return counts;
}
