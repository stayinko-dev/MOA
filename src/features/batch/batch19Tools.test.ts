import { describe, expect, it } from 'vitest';
import {
  summarizeBatch19AdminMetrics, summarizeGroupAttendance,
  summarizeInvitePerformance, summarizeTopicCollections,
} from './batch19Tools';

const NOW = new Date('2026-12-15T12:00:00Z');

describe('summarizeGroupAttendance', () => {
  const meetups = [
    { id: 'e1', title: 'Old', startsAt: '2026-12-01T10:00:00Z', past: true, goingCount: 5 },
    { id: 'e2', title: 'Newer', startsAt: '2026-12-10T10:00:00Z', past: true, goingCount: 4 },
    { id: 'e3', title: 'Soon', startsAt: '2026-12-20T10:00:00Z', past: false, goingCount: 3 },
    { id: 'e4', title: 'Seed', startsAt: '2026-12-05T10:00:00Z', past: true, goingCount: 2, seed: true },
  ];

  it('derives the overall and per-meetup rate from marks', () => {
    const summary = summarizeGroupAttendance({
      meetups,
      marks: [
        { eventId: 'e1', userId: 'u1', status: 'attended' },
        { eventId: 'e1', userId: 'u2', status: 'attended' },
        { eventId: 'e1', userId: 'u3', status: 'no_show' },
        { eventId: 'e2', userId: 'u1', status: 'attended' },
        { eventId: 'e3', userId: 'u9', status: 'attended' },
        { eventId: 'e4', userId: 'u9', status: 'attended' },
        { eventId: 'e2', userId: 'u8', status: 'late' },
      ],
    });
    expect(summary.pastMeetups).toBe(2);
    expect(summary.markedMeetups).toBe(2);
    expect(summary.attended).toBe(3);
    expect(summary.noShow).toBe(1);
    expect(summary.ratePercent).toBe(75);
    expect(summary.attendedMembers).toBe(2);
    expect(summary.recent.map((row) => row.id)).toEqual(['e2', 'e1']);
    expect(summary.recent[1].ratePercent).toBe(66.7);
  });

  it('shows no rate instead of a fake one without marks', () => {
    const summary = summarizeGroupAttendance({ meetups, marks: [] });
    expect(summary.ratePercent).toBeNull();
    expect(summary.recent).toEqual([]);
  });
});

describe('summarizeTopicCollections', () => {
  it('counts posts, authors, reactions, and recent activity', () => {
    const collections = summarizeTopicCollections({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', topics: ['Books', 'Cafes'], likeCount: 3, commentCount: 1, createdAt: '2026-12-14T10:00:00Z' },
        { id: 'p2', authorId: 'u2', topics: ['Books'], likeCount: 1, commentCount: 0, createdAt: '2026-12-01T10:00:00Z' },
        { id: 'p3', authorId: 'u1', topics: ['Running'], likeCount: 9, commentCount: 9, createdAt: '2026-12-15T10:00:00Z' },
        { id: 'p4', authorId: 'u3', topics: ['Books'], likeCount: 99, commentCount: 99, createdAt: '2026-12-15T10:00:00Z', sample: true },
      ],
    });
    expect(collections.map((row) => row.topic))
      .toEqual(['Books', 'Running', 'Cafes']);
    const books = collections.find((row) => row.topic === 'Books')!;
    expect(books.postCount).toBe(2);
    expect(books.authorCount).toBe(2);
    expect(books.reactions).toBe(5);
    expect(books.recentCount).toBe(1);
  });

  it('returns nothing for sample-only posts', () => {
    expect(summarizeTopicCollections({
      now: NOW,
      posts: [{ id: 'p', authorId: 'u', topics: ['Books'], likeCount: 1, commentCount: 0, createdAt: '2026-12-15T10:00:00Z', sample: true }],
    })).toEqual([]);
  });
});

describe('summarizeInvitePerformance', () => {
  it('derives pace, momentum, share, and milestone', () => {
    const performance = summarizeInvitePerformance({
      total: 8, last7d: 4, last30d: 7, communityLinked: 6, friendOnly: 2,
    });
    expect(performance.pacePerWeek).toBe(1.6);
    expect(performance.momentum).toBe('up');
    expect(performance.communitySharePercent).toBe(75);
    expect(performance.nextMilestone).toBe(10);
    expect(performance.remainingToMilestone).toBe(2);
    expect(performance.milestoneProgressPercent).toBe(60);
  });

  it('stays honest with no joins', () => {
    const performance = summarizeInvitePerformance({
      total: 0, last7d: 0, last30d: 0, communityLinked: 0, friendOnly: 0,
    });
    expect(performance.pacePerWeek).toBeNull();
    expect(performance.momentum).toBe('quiet');
    expect(performance.communitySharePercent).toBeNull();
    expect(performance.nextMilestone).toBe(1);
  });

  it('marks new and down momentum', () => {
    expect(summarizeInvitePerformance({
      total: 2, last7d: 2, last30d: 2, communityLinked: 0, friendOnly: 2,
    }).momentum).toBe('new');
    expect(summarizeInvitePerformance({
      total: 20, last7d: 1, last30d: 15, communityLinked: 10, friendOnly: 10,
    }).momentum).toBe('down');
  });
});

describe('summarizeBatch19AdminMetrics', () => {
  it('aggregates attendance, topics, and invite counts', () => {
    const metrics = summarizeBatch19AdminMetrics({
      now: NOW,
      groupMeetups: [
        { id: 'e1', communityId: 'g1', startsAt: '2026-12-10T10:00:00Z', seed: false },
        { id: 'e2', communityId: 'g2', startsAt: '2026-09-01T10:00:00Z', seed: false },
        { id: 'e3', communityId: 'g3', startsAt: '2026-12-12T10:00:00Z', seed: true },
      ],
      attendanceMarks: [
        { eventId: 'e1', status: 'attended' },
        { eventId: 'e1', status: 'attended' },
        { eventId: 'e1', status: 'no_show' },
        { eventId: 'e2', status: 'attended' },
        { eventId: 'e3', status: 'attended' },
      ],
      topicRows: [
        { postId: 'p1', topic: 'Books', authorId: 'u1', postCreatedAt: '2026-12-14T10:00:00Z' },
        { postId: 'p1', topic: 'Cafes', authorId: 'u1', postCreatedAt: '2026-12-14T10:00:00Z' },
        { postId: 'p2', topic: 'Books', authorId: 'u2', postCreatedAt: '2026-12-01T10:00:00Z' },
      ],
      referrals: [
        { referrerId: 'a', createdAt: '2026-12-14T10:00:00Z' },
        { referrerId: 'a', createdAt: '2026-11-20T10:00:00Z' },
        { referrerId: 'a', createdAt: '2026-10-01T10:00:00Z' },
        { referrerId: 'b', createdAt: '2026-10-02T10:00:00Z' },
      ],
    });
    expect(metrics.groupAttendanceMarks90d).toBe(3);
    expect(metrics.groupAttendanceRate90d).toBe(66.7);
    expect(metrics.groupsWithAttendance90d).toBe(1);
    expect(metrics.topicPosts7d).toBe(1);
    expect(metrics.activeTopics7d).toBe(2);
    expect(metrics.topicAuthors7d).toBe(1);
    expect(metrics.inviteRepeatInviters).toBe(1);
    expect(metrics.inviteActiveInviters30d).toBe(1);
    expect(metrics.inviteTopInviterJoins).toBe(3);
  });

  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch19AdminMetrics({
      now: NOW,
      groupMeetups: null,
      attendanceMarks: null,
      topicRows: null,
      referrals: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });

  it('shows no attendance rate with no marks', () => {
    const metrics = summarizeBatch19AdminMetrics({
      now: NOW,
      groupMeetups: [
        { id: 'e1', communityId: 'g1', startsAt: '2026-12-10T10:00:00Z', seed: false },
      ],
      attendanceMarks: [],
      topicRows: [],
      referrals: [],
    });
    expect(metrics.groupAttendanceMarks90d).toBe(0);
    expect(metrics.groupAttendanceRate90d).toBeNull();
    expect(metrics.inviteTopInviterJoins).toBe(0);
  });
});
