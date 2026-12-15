import { describe, expect, it } from 'vitest';
import {
  canAdministerGroup, canChangeMemberRole, canManageGroupContent,
  canRemoveMember, duplicateGroupName, isArchivedGroup,
  sortAnnouncements, summarizeGroup, type PinnablePost,
} from './groupTools';

describe('group permission split', () => {
  it('lets host and moderator manage content, members cannot', () => {
    expect(canManageGroupContent('host')).toBe(true);
    expect(canManageGroupContent('moderator')).toBe(true);
    expect(canManageGroupContent('member')).toBe(false);
    expect(canManageGroupContent(null)).toBe(false);
  });

  it('keeps roles, duplicate, and archive host-only', () => {
    expect(canAdministerGroup('host')).toBe(true);
    expect(canAdministerGroup('moderator')).toBe(false);
    expect(canChangeMemberRole('host', 'member')).toBe(true);
    expect(canChangeMemberRole('host', 'moderator')).toBe(true);
    expect(canChangeMemberRole('moderator', 'member')).toBe(false);
    expect(canChangeMemberRole('host', 'host')).toBe(false);
  });

  it('lets moderators remove only plain members, never the host or self', () => {
    expect(canRemoveMember('host', 'moderator', false)).toBe(true);
    expect(canRemoveMember('host', 'member', false)).toBe(true);
    expect(canRemoveMember('moderator', 'member', false)).toBe(true);
    expect(canRemoveMember('moderator', 'moderator', false)).toBe(false);
    expect(canRemoveMember('host', 'host', false)).toBe(false);
    expect(canRemoveMember('moderator', 'host', false)).toBe(false);
    expect(canRemoveMember('host', 'member', true)).toBe(false);
    expect(canRemoveMember('member', 'member', false)).toBe(false);
  });
});

describe('pinned announcements', () => {
  const post = (over: Partial<PinnablePost>): PinnablePost => ({
    kind: 'announcement', pinnedAt: null, createdAt: '2026-12-01T00:00:00Z', ...over,
  });

  it('sorts pinned first, newest pin first, then newest announcement', () => {
    const sorted = sortAnnouncements([
      post({ createdAt: '2026-12-10T00:00:00Z' }),
      post({ pinnedAt: '2026-12-05T00:00:00Z', createdAt: '2026-12-02T00:00:00Z' }),
      post({ pinnedAt: '2026-12-09T00:00:00Z', createdAt: '2026-12-03T00:00:00Z' }),
      post({ createdAt: '2026-12-08T00:00:00Z' }),
    ]);
    expect(sorted.map((p) => p.pinnedAt ?? p.createdAt)).toEqual([
      '2026-12-09T00:00:00Z',
      '2026-12-05T00:00:00Z',
      '2026-12-10T00:00:00Z',
      '2026-12-08T00:00:00Z',
    ]);
  });
});

describe('group stats', () => {
  it('derives counts from the loaded rows', () => {
    const stats = summarizeGroup({
      members: [
        { role: 'host', status: 'active' },
        { role: 'moderator', status: 'active' },
        { role: 'member', status: 'active' },
        { role: 'member', status: 'pending' },
        { role: 'member', status: 'rejected' },
      ],
      meetups: [{ past: false }, { past: false }, { past: true }],
      posts: [
        { kind: 'announcement', pinnedAt: '2026-12-09T00:00:00Z', createdAt: '2026-12-09T00:00:00Z' },
        { kind: 'announcement', pinnedAt: null, createdAt: '2026-12-08T00:00:00Z' },
        { kind: 'post', pinnedAt: null, createdAt: '2026-12-08T00:00:00Z' },
      ],
    });
    expect(stats).toEqual({
      activeMembers: 3, pendingMembers: 1, moderators: 1,
      upcomingMeetups: 2, pastMeetups: 1,
      boardPosts: 1, announcements: 2, pinnedAnnouncements: 1,
    });
  });
});

describe('duplicate and archive helpers', () => {
  it('keeps duplicated names inside the 80 character check', () => {
    expect(duplicateGroupName('Yeonnam Readers', ' copy')).toBe('Yeonnam Readers copy');
    expect(duplicateGroupName('x'.repeat(80), ' copy')).toHaveLength(80);
  });

  it('reads archived status', () => {
    expect(isArchivedGroup('archived')).toBe(true);
    expect(isArchivedGroup('active')).toBe(false);
    expect(isArchivedGroup(undefined)).toBe(false);
  });
});
