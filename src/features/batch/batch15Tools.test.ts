import { describe, expect, it } from 'vitest';
import {
  BATCH15_ADMIN_UNAVAILABLE, summarizeBatch15AdminMetrics,
  summarizeChallengeOps, summarizeGroupOps, summarizeMyHosting,
  type HostingMeetupRow,
} from './batch15Tools';

const NOW = new Date('2026-12-15T12:00:00Z');

function meetup(overrides: Partial<HostingMeetupRow>): HostingMeetupRow {
  return {
    id: 'm1', title: 'Meetup', topic: 'Books',
    startsAt: '2026-12-20T10:00:00Z', capacity: 10,
    goingCount: 5, waitlistCount: 0, past: false, mine: true,
    ...overrides,
  };
}

describe('my hosting stats', () => {
  it('summarizes only my real meetups', () => {
    const stats = summarizeMyHosting([
      meetup({ id: 'a', goingCount: 10, waitlistCount: 3 }),
      meetup({
        id: 'b', title: 'Next', topic: 'Running',
        startsAt: '2026-12-18T10:00:00Z', capacity: null, goingCount: 4,
      }),
      meetup({
        id: 'c', title: 'Past', past: true,
        startsAt: '2026-12-01T10:00:00Z', capacity: 8, goingCount: 6,
      }),
      meetup({ id: 'other', mine: false, goingCount: 99 }),
      meetup({ id: 'sample', sample: true, goingCount: 99 }),
      meetup({ id: 'seed', seed: true, goingCount: 99 }),
    ]);
    expect(stats.total).toBe(3);
    expect(stats.upcoming).toBe(2);
    expect(stats.past).toBe(1);
    expect(stats.upcomingGoing).toBe(14);
    expect(stats.pastGoing).toBe(6);
    expect(stats.averageGoing).toBe(6.7);
    // Capped: (10 + 6) / (10 + 8).
    expect(stats.fillRatePercent).toBe(88.9);
    expect(stats.fullUpcoming).toBe(1);
    expect(stats.waitlistUpcoming).toBe(3);
    expect(stats.nextMeetup?.id).toBe('b');
    expect(stats.busiest?.id).toBe('a');
    expect(stats.topTopic).toEqual({ topic: 'Books', count: 2 });
  });

  it('keeps fill rate null without capped meetups and handles empty', () => {
    const stats = summarizeMyHosting([
      meetup({ capacity: null, goingCount: 0 }),
    ]);
    expect(stats.fillRatePercent).toBeNull();
    expect(stats.busiest).toBeNull();
    expect(summarizeMyHosting([]).total).toBe(0);
    expect(summarizeMyHosting([]).nextMeetup).toBeNull();
  });
});

describe('group operations stats', () => {
  it('derives growth, board, poster rate, fill, and weekly trend', () => {
    const stats = summarizeGroupOps({
      members: [
        { userId: 'host', role: 'host', status: 'active', joinedAt: '2026-11-01T00:00:00Z' },
        { userId: 'mod', role: 'moderator', status: 'active', joinedAt: '2026-12-14T00:00:00Z' },
        { userId: 'a', role: 'member', status: 'active', joinedAt: '2026-12-10T00:00:00Z' },
        { userId: 'b', role: 'member', status: 'active', joinedAt: '2026-11-20T00:00:00Z' },
        { userId: 'pending', role: 'member', status: 'pending', joinedAt: '2026-12-14T00:00:00Z' },
      ],
      posts: [
        { userId: 'a', kind: 'post', createdAt: '2026-12-14T00:00:00Z' },
        { userId: 'a', kind: 'post', createdAt: '2026-12-05T00:00:00Z' },
        { userId: 'host', kind: 'announcement', createdAt: '2026-12-13T00:00:00Z' },
        { userId: 'gone', kind: 'post', createdAt: '2026-12-14T00:00:00Z' },
        { userId: 'b', kind: 'post', createdAt: '2026-10-01T00:00:00Z' },
      ],
      meetups: [
        { past: false, goingCount: 8, capacity: 10, startsAt: '2026-12-20T00:00:00Z' },
        { past: false, goingCount: 4, capacity: null, startsAt: '2026-12-27T00:00:00Z' },
        { past: true, goingCount: 9, capacity: 10, startsAt: '2026-12-01T00:00:00Z' },
      ],
      now: NOW,
    });
    expect(stats.activeMembers).toBe(4);
    expect(stats.pendingMembers).toBe(1);
    expect(stats.managers).toBe(2);
    expect(stats.newMembers7d).toBe(2);
    expect(stats.newMembers30d).toBe(3);
    expect(stats.posts7d).toBe(3);
    expect(stats.posts30d).toBe(4);
    expect(stats.announcements30d).toBe(1);
    // 'gone' is not an active member, so only a + host count.
    expect(stats.activePosters30d).toBe(2);
    expect(stats.posterRatePercent).toBe(50);
    expect(stats.membersWithoutPost30d).toBe(2);
    expect(stats.upcomingMeetups).toBe(2);
    expect(stats.pastMeetups).toBe(1);
    expect(stats.averageGoingUpcoming).toBe(6);
    expect(stats.fillRateUpcomingPercent).toBe(80);
    expect(stats.weeklyTrend).toHaveLength(4);
    expect(stats.weeklyTrend[3].posts).toBe(3);
    expect(stats.weeklyTrend[3].joins).toBe(2);
  });

  it('keeps rates null with no members or upcoming meetups', () => {
    const stats = summarizeGroupOps({
      members: [], posts: [], meetups: [], now: NOW,
    });
    expect(stats.posterRatePercent).toBeNull();
    expect(stats.averageGoingUpcoming).toBeNull();
    expect(stats.fillRateUpcomingPercent).toBeNull();
  });
});

describe('challenge operations stats', () => {
  it('derives activity, pace, review queue, and daily trend', () => {
    const stats = summarizeChallengeOps({
      startsOn: '2026-12-06',
      endsOn: '2026-12-15',
      totalDays: 10,
      today: '2026-12-15',
      progress: [
        { userId: 'a', checkinCount: 10, progress: 100, streak: 10, completed: true },
        { userId: 'b', checkinCount: 5, progress: 50, streak: 3, completed: false },
        { userId: 'c', checkinCount: 0, progress: 0, streak: 0, completed: false },
      ],
      checkins: [
        { userId: 'a', checkinDate: '2026-12-15', reviewStatus: 'approved', photoUrl: 'x' },
        { userId: 'b', checkinDate: '2026-12-15', reviewStatus: 'pending', photoUrl: null },
        { userId: 'b', checkinDate: '2026-12-14', reviewStatus: 'rejected', photoUrl: 'y' },
        { userId: 'a', checkinDate: '2026-12-09', reviewStatus: 'approved', photoUrl: null },
      ],
    });
    expect(stats.participants).toBe(3);
    expect(stats.started).toBe(2);
    expect(stats.notStarted).toBe(1);
    expect(stats.activeToday).toBe(2);
    expect(stats.active7d).toBe(2);
    expect(stats.checkinsToday).toBe(2);
    expect(stats.checkins7d).toBe(3);
    expect(stats.averageProgress).toBe(50);
    expect(stats.completers).toBe(1);
    expect(stats.completionRatePercent).toBe(33.3);
    expect(stats.elapsedPercent).toBe(100);
    // b (50) and c (0) are >20 points behind 100% elapsed.
    expect(stats.behindPace).toBe(2);
    expect(stats.streak3Plus).toBe(2);
    expect(stats.pendingReview).toBe(1);
    expect(stats.rejected).toBe(1);
    // 1 photo of 3 counting check-ins; rejected photo excluded.
    expect(stats.photoRatePercent).toBe(33.3);
    expect(stats.dailyTrend).toHaveLength(7);
    expect(stats.dailyTrend[6]).toEqual({ date: '2026-12-15', checkins: 2 });
    expect(stats.dailyTrend[5].checkins).toBe(0);
  });

  it('does not apply pace before the challenge starts', () => {
    const stats = summarizeChallengeOps({
      startsOn: '2026-12-20',
      endsOn: '2026-12-29',
      totalDays: 10,
      today: '2026-12-15',
      progress: [
        { userId: 'a', checkinCount: 0, progress: 0, streak: 0, completed: false },
      ],
      checkins: [],
    });
    expect(stats.elapsedPercent).toBe(0);
    expect(stats.behindPace).toBe(0);
    expect(stats.photoRatePercent).toBeNull();
  });
});

describe('batch 15 admin metrics', () => {
  it('aggregates hosting, group, and challenge operations', () => {
    const metrics = summarizeBatch15AdminMetrics({
      upcomingMeetups: [
        { hostId: 'h1', capacity: 10, goingCount: 8 },
        { hostId: 'h1', capacity: null, goingCount: 3 },
        { hostId: 'h2', capacity: 10, goingCount: 12 },
      ],
      recentBoardPosts: [
        { communityId: 'g1', userId: 'a', createdAt: '2026-12-14T00:00:00Z' },
        { communityId: 'g1', userId: 'b', createdAt: '2026-12-01T00:00:00Z' },
        { communityId: 'g2', userId: 'a', createdAt: '2026-10-01T00:00:00Z' },
      ],
      pendingMemberships: [
        { communityId: 'g1' }, { communityId: 'g1' }, { communityId: 'g3' },
      ],
      recentCheckins: [
        { challengeId: 'c1', userId: 'a', checkinDate: '2026-12-15', reviewStatus: 'approved' },
        { challengeId: 'c1', userId: 'b', checkinDate: '2026-12-10', reviewStatus: 'pending' },
        { challengeId: 'c2', userId: 'a', checkinDate: '2026-12-14', reviewStatus: 'rejected' },
        { challengeId: 'c2', userId: 'c', checkinDate: '2026-12-01', reviewStatus: 'approved' },
      ],
      pendingCheckins: [{ id: 'x' }, { id: 'y' }],
      today: '2026-12-15',
      now: NOW,
    });
    expect(metrics.hostsWithUpcoming).toBe(2);
    expect(metrics.cappedUpcomingMeetups).toBe(2);
    // Going capped at capacity: (8 + 10) / 20.
    expect(metrics.upcomingFillRatePercent).toBe(90);
    expect(metrics.groupOpsActiveGroups30d).toBe(1);
    expect(metrics.groupOpsAuthors30d).toBe(2);
    expect(metrics.groupsWithPendingRequests).toBe(2);
    expect(metrics.challengeOpsActive7d).toBe(1);
    expect(metrics.challengeOpsMembers7d).toBe(2);
    expect(metrics.challengePendingReviewTotal).toBe(2);
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch15AdminMetrics({
      upcomingMeetups: null,
      recentBoardPosts: null,
      pendingMemberships: null,
      recentCheckins: null,
      pendingCheckins: null,
      today: '2026-12-15',
      now: NOW,
    });
    expect(metrics).toEqual(BATCH15_ADMIN_UNAVAILABLE);
  });
});
