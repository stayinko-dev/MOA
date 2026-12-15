import { describe, expect, it } from 'vitest';
import type { AppNotification } from './notificationsApi';
import {
  bundleNotifications, filterNotifications, notificationFilterCounts,
} from './notificationsUnit';

function n(partial: Partial<AppNotification>): AppNotification {
  return {
    id: 'n', type: 'like', actorId: 'a', actorName: 'Mina',
    actorUsername: 'mina', postId: 'p1', commentId: null, eventId: null,
    communityId: null, challengeId: null, targetLabel: 'Post',
    read: false, createdAt: '2026-12-15T10:00:00Z', ...partial,
  };
}

describe('bundleNotifications', () => {
  it('bundles same type and target, keeping newest first', () => {
    const bundles = bundleNotifications([
      n({ id: '1', actorName: 'Mina' }),
      n({ id: '2', type: 'follow', postId: null, actorName: 'Jae' }),
      n({ id: '3', actorName: 'Sora', read: true }),
      n({ id: '4', actorName: 'Mina' }),
    ]);
    expect(bundles).toHaveLength(2);
    expect(bundles[0].items.map((i) => i.id)).toEqual(['1', '3', '4']);
    expect(bundles[0].actorNames).toEqual(['Mina', 'Sora']);
    expect(bundles[0].unreadCount).toBe(2);
    expect(bundles[0].read).toBe(false);
  });

  it('does not bundle different targets or types, bundles same-day follows', () => {
    const bundles = bundleNotifications([
      n({ id: '1', postId: 'p1' }),
      n({ id: '2', postId: 'p2' }),
      n({ id: '3', type: 'comment', postId: 'p1' }),
      n({ id: '4', type: 'follow', postId: null }),
      n({ id: '5', type: 'follow', postId: null, actorName: 'Jae' }),
      n({
        id: '6', type: 'follow', postId: null, actorName: 'Sora',
        createdAt: '2026-12-14T10:00:00Z',
      }),
    ]);
    expect(bundles.map((b) => b.items.length)).toEqual([1, 1, 1, 2, 1]);
  });

  it('marks a bundle read only when every row is read', () => {
    const [bundle] = bundleNotifications([
      n({ id: '1', read: true }), n({ id: '2', read: true }),
    ]);
    expect(bundle.read).toBe(true);
    expect(bundle.unreadCount).toBe(0);
  });
});

describe('filterNotifications', () => {
  const items = [
    n({ id: '1', type: 'like' }),
    n({ id: '2', type: 'rsvp', postId: null, eventId: 'e1', read: true }),
    n({ id: '3', type: 'challenge_reminder', postId: null, challengeId: 'c1' }),
  ];

  it('filters by category', () => {
    expect(filterNotifications(items, 'meetups', false).map((i) => i.id))
      .toEqual(['2']);
    expect(filterNotifications(items, 'reminders', false).map((i) => i.id))
      .toEqual(['3']);
    expect(filterNotifications(items, 'all', false)).toHaveLength(3);
  });

  it('filters unread only, combined with category', () => {
    expect(filterNotifications(items, 'all', true).map((i) => i.id))
      .toEqual(['1', '3']);
    expect(filterNotifications(items, 'meetups', true)).toEqual([]);
  });
});

describe('notificationFilterCounts', () => {
  it('counts unread per category', () => {
    const counts = notificationFilterCounts([
      n({ id: '1', type: 'like' }),
      n({ id: '2', type: 'comment' }),
      n({ id: '3', type: 'follow', postId: null, read: true }),
      n({ id: '4', type: 'rsvp', postId: null, eventId: 'e1' }),
    ]);
    expect(counts).toMatchObject({ all: 3, unread: 3, social: 2, follows: 0, meetups: 1 });
  });
});
