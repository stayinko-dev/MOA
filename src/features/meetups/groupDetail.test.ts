import { describe, expect, it } from 'vitest';
import {
  boardCategoryCounts, filterBoardPosts, galleryPhotos, groupMembers,
  normalizeBoardCategory, searchMembers, summarizeGroupActivity,
  summarizeGroupDetailMetrics,
} from './groupDetail';

const post = (over: Record<string, unknown> = {}) => ({
  kind: 'post' as const,
  category: 'general',
  photoUrl: null,
  createdAt: '2026-12-14T00:00:00Z',
  ...over,
});

describe('board categories', () => {
  it('normalizes unknown and pre-migration values to general', () => {
    expect(normalizeBoardCategory('question')).toBe('question');
    expect(normalizeBoardCategory(null)).toBe('general');
    expect(normalizeBoardCategory('nope')).toBe('general');
  });

  it('filters by category and never mixes in announcements', () => {
    const posts = [
      post({ category: 'question' }),
      post({ category: 'review' }),
      post({ kind: 'announcement', category: 'question' }),
      post({}),
    ];
    expect(filterBoardPosts(posts, 'all')).toHaveLength(3);
    expect(filterBoardPosts(posts, 'question')).toHaveLength(1);
    expect(boardCategoryCounts(posts)).toEqual({
      general: 1, question: 1, review: 1, photo: 0,
    });
  });
});

describe('member search and grouping', () => {
  const members = [
    { displayName: 'Mina', username: 'mina', role: 'member' as const, status: 'active' as const, joinedAt: '2026-12-02T00:00:00Z' },
    { displayName: 'Host Han', username: 'han', role: 'host' as const, status: 'active' as const, joinedAt: '2026-11-01T00:00:00Z' },
    { displayName: 'Mod Mo', username: 'mo', role: 'moderator' as const, status: 'active' as const, joinedAt: '2026-11-15T00:00:00Z' },
    { displayName: 'New Na', username: 'na', role: 'member' as const, status: 'pending' as const, joinedAt: '2026-12-14T00:00:00Z' },
    { displayName: 'Gone', username: 'gone', role: 'member' as const, status: 'rejected' as const, joinedAt: '2026-12-01T00:00:00Z' },
  ];

  it('searches name and username case-insensitively', () => {
    expect(searchMembers(members, 'MIN')).toHaveLength(1);
    expect(searchMembers(members, '@han')).toHaveLength(1);
    expect(searchMembers(members, ' ')).toHaveLength(5);
    expect(searchMembers(members, 'zzz')).toHaveLength(0);
  });

  it('groups host, moderators, members, and pending apart', () => {
    const grouped = groupMembers(members);
    expect(grouped.hosts.map((m) => m.username)).toEqual(['han']);
    expect(grouped.moderators.map((m) => m.username)).toEqual(['mo']);
    expect(grouped.members.map((m) => m.username)).toEqual(['mina']);
    expect(grouped.pending.map((m) => m.username)).toEqual(['na']);
  });
});

describe('activity summary and gallery', () => {
  const now = new Date('2026-12-15T00:00:00Z').getTime();

  it('derives recent activity only from loaded rows', () => {
    const summary = summarizeGroupActivity({
      now,
      members: [
        { displayName: 'A', username: 'a', role: 'member', status: 'active', joinedAt: '2026-12-10T00:00:00Z' },
        { displayName: 'B', username: 'b', role: 'member', status: 'active', joinedAt: '2026-01-01T00:00:00Z' },
      ],
      meetups: [
        { startsAt: '2026-12-20T00:00:00Z', past: false },
        { startsAt: '2026-12-01T00:00:00Z', past: true },
      ],
      posts: [
        post({ createdAt: '2026-12-14T00:00:00Z', photoUrl: 'https://x/1.jpg' }),
        post({ createdAt: '2026-11-01T00:00:00Z' }),
      ],
    });
    expect(summary).toMatchObject({
      recentPosts: 1, newMembers30d: 1, upcomingMeetups: 1,
      pastMeetups: 1, photoPosts: 1,
      latestActivityAt: '2026-12-14T00:00:00Z',
      nextMeetupAt: '2026-12-20T00:00:00Z',
    });
  });

  it('keeps a quiet group honest with null activity', () => {
    const summary = summarizeGroupActivity({
      now, members: [], meetups: [], posts: [],
    });
    expect(summary.latestActivityAt).toBeNull();
    expect(summary.nextMeetupAt).toBeNull();
    expect(summary.recentPosts).toBe(0);
  });

  it('collects gallery photos newest first', () => {
    const photos = galleryPhotos([
      post({ createdAt: '2026-12-01T00:00:00Z', photoUrl: 'old' }),
      post({ createdAt: '2026-12-14T00:00:00Z', photoUrl: 'new' }),
      post({}),
    ]);
    expect(photos.map((p) => p.photoUrl)).toEqual(['new', 'old']);
  });
});

describe('admin group detail metrics', () => {
  const now = new Date('2026-12-15T00:00:00Z').getTime();

  it('counts active groups, pending requests, and upcoming groups', () => {
    const metrics = summarizeGroupDetailMetrics({
      now,
      communities: [
        { id: 'g1', status: 'active' },
        { id: 'g2', status: 'active' },
        { id: 'g3', status: 'archived' },
      ],
      members: [
        { communityId: 'g1', status: 'pending', createdAt: '2026-12-14T00:00:00Z' },
        { communityId: 'g2', status: 'active', createdAt: '2026-01-01T00:00:00Z' },
      ],
      posts: [{ communityId: 'g1', createdAt: '2026-12-14T00:00:00Z' }],
      events: [
        { communityId: 'g2', startsAt: '2026-12-20T00:00:00Z' },
        { communityId: 'g3', startsAt: '2026-12-14T00:00:00Z' },
      ],
      categorizedPosts: null,
      photoPosts: null,
    });
    expect(metrics).toEqual({
      activeGroups30d: 1,
      categorizedPosts: null,
      photoPosts: null,
      pendingJoinRequests: 1,
      groupsWithUpcoming: 1,
    });
  });
});
