import { describe, expect, it } from 'vitest';
import {
  buildProfileLink, encodeQrCode, fillProfileShareText,
  isExactNotificationTarget, notificationTarget, parseMemberParam,
  parsePinnedConversationIds, sortConversationsWithPins,
  summarizeBatch4AdminMetrics, summarizeUnread,
  togglePinnedConversation, unreadConversations,
  MAX_PINNED_CONVERSATIONS,
} from './batch4Tools';

const base = {
  actorId: 'actor-1', postId: null, eventId: null,
  communityId: null, challengeId: null,
};

describe('notificationTarget', () => {
  it('opens the group for a group join approval (community only)', () => {
    expect(notificationTarget({
      ...base, type: 'community_approved', communityId: 'g1',
    })).toEqual({ kind: 'group', id: 'g1' });
  });

  it('opens the meetup for a meetup join decision (event present)', () => {
    expect(notificationTarget({
      ...base, type: 'community_approved', eventId: 'e1', communityId: 'g1',
    })).toEqual({ kind: 'meetup', id: 'e1' });
  });

  it('routes meetup, challenge, post, and follow types exactly', () => {
    expect(notificationTarget({ ...base, type: 'rsvp', eventId: 'e1' }))
      .toEqual({ kind: 'meetup', id: 'e1' });
    expect(notificationTarget({
      ...base, type: 'challenge_checkin_comment', challengeId: 'c1',
    })).toEqual({ kind: 'challenge', id: 'c1' });
    expect(notificationTarget({ ...base, type: 'mention', postId: 'p1' }))
      .toEqual({ kind: 'post', id: 'p1' });
    expect(notificationTarget({ ...base, type: 'follow' }))
      .toEqual({ kind: 'member', id: 'actor-1' });
  });

  it('falls back to lists or the actor instead of a dead tap', () => {
    expect(notificationTarget({ ...base, type: 'challenge_joined' }))
      .toEqual({ kind: 'challenges', id: null });
    expect(notificationTarget({ ...base, type: 'meetup_reminder' }))
      .toEqual({ kind: 'meetups', id: null });
    expect(notificationTarget({ ...base, type: 'comment' }))
      .toEqual({ kind: 'member', id: 'actor-1' });
    expect(notificationTarget({
      ...base, type: 'follow', actorId: null,
    })).toEqual({ kind: 'none', id: null });
    expect(isExactNotificationTarget(
      notificationTarget({ ...base, type: 'rsvp', eventId: 'e1' }),
    )).toBe(true);
    expect(isExactNotificationTarget(
      notificationTarget({ ...base, type: 'rsvp' }),
    )).toBe(false);
  });
});

describe('unread collection and pinned conversations', () => {
  const conversations = [
    { id: 'a', kind: 'direct', unreadCount: 2, lastMessageAt: '2026-12-15T10:00:00Z' },
    { id: 'b', kind: 'community', unreadCount: 5, lastMessageAt: '2026-12-15T09:00:00Z' },
    { id: 'c', kind: 'direct', unreadCount: 0, lastMessageAt: '2026-12-15T11:00:00Z' },
    { id: 'd', kind: 'direct', unreadCount: 5, lastMessageAt: '2026-12-15T12:00:00Z' },
  ];

  it('summarizes unread by conversation kind', () => {
    expect(summarizeUnread(conversations)).toEqual({
      unreadConversations: 3, unreadMessages: 12,
      directUnread: 7, groupUnread: 5,
    });
  });

  it('collects unread only, most unread then most recent', () => {
    expect(unreadConversations(conversations).map((c) => c.id))
      .toEqual(['d', 'b', 'a']);
  });

  it('parses, toggles, and caps pinned ids', () => {
    expect(parsePinnedConversationIds('["a","a","b",3,""]')).toEqual(['a', 'b']);
    expect(parsePinnedConversationIds('not json')).toEqual([]);
    expect(parsePinnedConversationIds(null)).toEqual([]);
    expect(togglePinnedConversation(['a'], 'b'))
      .toEqual({ ids: ['b', 'a'], changed: true });
    expect(togglePinnedConversation(['a', 'b'], 'a'))
      .toEqual({ ids: ['b'], changed: true });
    const full = Array.from(
      { length: MAX_PINNED_CONVERSATIONS }, (_, i) => `id-${i}`,
    );
    expect(togglePinnedConversation(full, 'new'))
      .toEqual({ ids: full, changed: false });
  });

  it('puts pinned first in pin order and ignores stale ids', () => {
    const { pinned, rest } = sortConversationsWithPins(
      conversations, ['c', 'missing', 'a'],
    );
    expect(pinned.map((c) => c.id)).toEqual(['c', 'a']);
    expect(rest.map((c) => c.id)).toEqual(['b', 'd']);
  });
});

describe('profile share link', () => {
  it('builds and parses ?member= links', () => {
    const link = buildProfileLink(
      'https://stayinko-dev.github.io/MOA/?invite=abc#top', 'mina.kim',
    );
    expect(link).toBe('https://stayinko-dev.github.io/MOA/?member=mina.kim');
    expect(parseMemberParam('?member=mina.kim')).toBe('mina.kim');
    expect(parseMemberParam('?member=ab')).toBeNull();
    expect(parseMemberParam('?invite=abc')).toBeNull();
    expect(buildProfileLink('https://example.com/', 'bad name!')).toBeNull();
  });

  it('fills share text', () => {
    expect(fillProfileShareText('{name} (@{username}) {link}', {
      name: 'Mina', username: 'mina', link: 'https://x/?member=mina',
    })).toBe('Mina (@mina) https://x/?member=mina');
    expect(fillProfileShareText('{name}', {
      name: ' ', username: 'mina', link: '',
    })).toBe('@mina');
  });
});

describe('encodeQrCode', () => {
  it('encodes a profile link with finder patterns and quiet structure', () => {
    const qr = encodeQrCode('https://stayinko-dev.github.io/MOA/?member=mina.kim');
    expect(qr).not.toBeNull();
    expect(qr!.size).toBe(qr!.version * 4 + 17);
    expect(qr!.modules).toHaveLength(qr!.size);
    // Finder pattern corners: dark border, light ring, dark core.
    expect(qr!.modules[0][0]).toBe(true);
    expect(qr!.modules[0][6]).toBe(true);
    expect(qr!.modules[1][1]).toBe(false);
    expect(qr!.modules[3][3]).toBe(true);
    expect(qr!.modules[0][qr!.size - 1]).toBe(true);
    expect(qr!.modules[qr!.size - 1][0]).toBe(true);
    // Timing pattern alternates.
    expect(qr!.modules[6][8]).toBe(true);
    expect(qr!.modules[6][9]).toBe(false);
    // Dark module is always dark.
    expect(qr!.modules[qr!.size - 8][8]).toBe(true);
  });

  it('picks the smallest fitting version and rejects overlong text', () => {
    expect(encodeQrCode('HELLO WORLD')!.version).toBe(1);
    expect(encodeQrCode('x'.repeat(200))!.version).toBe(10);
    expect(encodeQrCode('x'.repeat(300))).toBeNull();
    expect(encodeQrCode('')).toBeNull();
  });

  it('is deterministic', () => {
    const a = encodeQrCode('https://example.com/?member=mina');
    const b = encodeQrCode('https://example.com/?member=mina');
    expect(a).toEqual(b);
  });
});

describe('summarizeBatch4AdminMetrics', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  it('counts exact vs list-only notification targets and the rest', () => {
    const metrics = summarizeBatch4AdminMetrics({
      now,
      notifications: [
        {
          type: 'community_approved', actorId: 'a', postId: null,
          eventId: null, communityId: 'g1', challengeId: null,
          readAt: null, createdAt: '2026-12-15T10:00:00Z',
        },
        {
          type: 'challenge_joined', actorId: 'a', postId: null,
          eventId: null, communityId: null, challengeId: null,
          readAt: '2026-12-15T11:00:00Z', createdAt: '2026-12-15T10:00:00Z',
        },
        {
          type: 'like', actorId: 'a', postId: 'p1',
          eventId: null, communityId: null, challengeId: null,
          readAt: null, createdAt: '2026-11-01T10:00:00Z',
        },
      ],
      messages: [
        { createdAt: '2026-12-15T10:00:00Z', pinnedAt: null, replyToId: 'm1' },
        { createdAt: '2026-11-01T10:00:00Z', pinnedAt: null, replyToId: 'm2' },
      ],
      profiles: [
        { username: 'mina', visibility: 'public' },
        { username: 'jun', visibility: 'private' },
        { username: null, visibility: 'public' },
      ],
    });
    expect(metrics).toEqual({
      notificationExact7d: 1,
      notificationListOnly7d: 1,
      notificationUnread: 2,
      messages7d: 1,
      messageReplies7d: 1,
      profilesShareable: 1,
    });
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    expect(summarizeBatch4AdminMetrics({
      now, notifications: null, messages: null, profiles: null,
    })).toEqual({
      notificationExact7d: null,
      notificationListOnly7d: null,
      notificationUnread: null,
      messages7d: null,
      messageReplies7d: null,
      profilesShareable: null,
    });
  });
});
