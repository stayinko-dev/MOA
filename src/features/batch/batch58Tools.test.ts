import { describe, expect, it } from 'vitest';
import {
  BATCH58_ADMIN_UNAVAILABLE, nextMilestone,
  summarizeAttendanceBoost, summarizeBatch58AdminMetrics,
  summarizeCommentHeavyPosts, summarizeGroupsByRegion,
  summarizeHostOtherMeetups, summarizeMemberAnniversaries,
  summarizeParticipantActivity,
} from './batch58Tools';

const NOW = new Date('2026-12-16T12:00:00');

describe('summarizeCommentHeavyPosts', () => {
  it('ranks discussed posts and excludes sample and scheduled', () => {
    const summary = summarizeCommentHeavyPosts({
      now: NOW,
      posts: [
        {
          id: 'a', authorId: 'u1', displayName: 'A', body: 'hello world',
          createdAt: '2026-12-15T10:00:00', commentCount: 5,
          likeCount: 2, topics: ['Books'], sample: false,
          scheduledAt: null,
        },
        {
          id: 'b', authorId: 'u2', displayName: 'B', body: 'quiet',
          createdAt: '2026-12-01T10:00:00', commentCount: 0,
          likeCount: 9, topics: ['Books'], sample: false,
          scheduledAt: null,
        },
        {
          id: 'c', authorId: 'u1', displayName: 'A', body: 'sample',
          createdAt: '2026-12-15T10:00:00', commentCount: 99,
          likeCount: 0, topics: [], sample: true, scheduledAt: null,
        },
        {
          id: 'd', authorId: 'u3', displayName: 'D', body: 'later',
          createdAt: '2026-12-15T10:00:00', commentCount: 7,
          likeCount: 0, topics: [], sample: false,
          scheduledAt: '2026-12-20T10:00:00',
        },
      ],
    });
    expect(summary.rows.map((row) => row.id)).toEqual(['a']);
    expect(summary.discussedPosts).toBe(1);
    expect(summary.totalComments).toBe(5);
    expect(summary.discussedShare).toBe(50);
    expect(summary.discussed7d).toBe(1);
    expect(summary.topTopic).toEqual({ topic: 'Books', posts: 1 });
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with no discussed posts', () => {
    const summary = summarizeCommentHeavyPosts({ now: NOW, posts: [] });
    expect(summary.quiet).toBe(true);
    expect(summary.topTopic).toBeNull();
  });
});

describe('summarizeGroupsByRegion', () => {
  it('places groups by their upcoming meetup locations', () => {
    const summary = summarizeGroupsByRegion({
      now: NOW,
      groups: [
        {
          id: 'g1', name: 'Readers', topic: 'Books',
          joinPolicy: 'open', upcomingCount: 2, sample: false,
        },
        {
          id: 'g2', name: 'Runners', topic: 'Running',
          joinPolicy: 'approval', upcomingCount: 1, sample: false,
        },
        {
          id: 'g3', name: 'Quiet', topic: 'Cooking',
          joinPolicy: 'open', upcomingCount: 0, sample: false,
        },
        {
          id: 'g4', name: 'Seed', topic: 'Books',
          joinPolicy: 'open', upcomingCount: 1, sample: false,
          seed: true,
        },
      ],
      meetups: [
        {
          communityId: 'g1', location: '서울 연남동',
          startsAt: '2026-12-20T10:00:00', sample: false,
        },
        {
          communityId: 'g1', location: '서울 마포구',
          startsAt: '2026-12-21T10:00:00', sample: false,
        },
        {
          communityId: 'g2', location: '부산 해운대',
          startsAt: '2026-12-20T07:00:00', sample: false,
        },
        {
          communityId: 'g2', location: '부산 해운대',
          startsAt: '2026-12-10T07:00:00', sample: false,
        },
      ],
    });
    expect(summary.regions).toBe(2);
    expect(summary.groupsPlaced).toBe(2);
    expect(summary.groupsUnplaced).toBe(1);
    expect(summary.locatedMeetups).toBe(3);
    expect(summary.rows[0].region).toBe('서울');
    expect(summary.rows[0].topGroups[0].id).toBe('g1');
    expect(summary.rows[0].openJoin).toBe(1);
  });
});

describe('summarizeHostOtherMeetups', () => {
  it('lists upcoming meetups by the same host only', () => {
    const base = {
      communityId: 'g1', communityName: 'Readers', topic: 'Books',
      goingCount: 3, priceKrw: 0, sample: false, hostId: 'host1',
    };
    const summary = summarizeHostOtherMeetups({
      now: NOW,
      currentId: 'm1',
      hostId: 'host1',
      communityId: 'g1',
      meetups: [
        { ...base, id: 'm1', title: 'Now', startsAt: '2026-12-18T10:00:00' },
        { ...base, id: 'm2', title: 'Next', startsAt: '2026-12-20T10:00:00' },
        {
          ...base, id: 'm3', title: 'Elsewhere',
          communityId: 'g2', communityName: 'Cooks',
          startsAt: '2026-12-19T10:00:00', priceKrw: 5000,
        },
        { ...base, id: 'm4', title: 'Past', startsAt: '2026-12-01T10:00:00' },
        {
          ...base, id: 'm5', title: 'Other host', hostId: 'host2',
          startsAt: '2026-12-20T10:00:00',
        },
      ],
    });
    expect(summary.rows.map((row) => row.id)).toEqual(['m3', 'm2']);
    expect(summary.upcomingCount).toBe(2);
    expect(summary.pastCount).toBe(1);
    expect(summary.freeUpcoming).toBe(1);
    expect(summary.otherGroups).toBe(1);
    expect(summary.rows[1].sameGroup).toBe(true);
  });

  it('is quiet without a host id', () => {
    const summary = summarizeHostOtherMeetups({
      now: NOW, currentId: 'm1', hostId: null, communityId: 'g1',
      meetups: [],
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('member anniversaries', () => {
  it('computes the next milestone', () => {
    expect(nextMilestone(0)).toEqual(
      { milestoneDays: 100, yearly: false });
    expect(nextMilestone(99)).toEqual(
      { milestoneDays: 100, yearly: false });
    expect(nextMilestone(364)).toEqual(
      { milestoneDays: 365, yearly: true });
    expect(nextMilestone(365)).toEqual(
      { milestoneDays: 400, yearly: false });
  });

  it('finds milestones within 30 days for active members', () => {
    const summary = summarizeMemberAnniversaries({
      now: NOW,
      members: [
        {
          userId: 'u1', displayName: 'A', role: 'member',
          status: 'active', joinedAt: '2026-09-17T10:00:00',
        },
        {
          userId: 'u2', displayName: 'B', role: 'host',
          status: 'active', joinedAt: '2025-12-20T10:00:00',
        },
        {
          userId: 'u3', displayName: 'C', role: 'member',
          status: 'pending', joinedAt: '2026-09-17T10:00:00',
        },
        {
          userId: 'u4', displayName: 'D', role: 'member',
          status: 'active', joinedAt: null,
        },
      ],
    });
    // u1 joined 90 days ago -> 100-day milestone in 10 days.
    // u2 joined 361 days ago -> yearly milestone in 4 days.
    expect(summary.rows.map((row) => row.userId)).toEqual(['u2', 'u1']);
    expect(summary.rows[0].yearly).toBe(true);
    expect(summary.upcoming30d).toBe(2);
    expect(summary.unknownJoinDate).toBe(1);
    expect(summary.activeMembers).toBe(3);
    expect(summary.longestDays).toBe(361);
  });
});

describe('summarizeParticipantActivity', () => {
  it('counts activity without rejected check-ins', () => {
    const summary = summarizeParticipantActivity({
      now: NOW,
      participants: [
        {
          userId: 'u1', checkinCount: 5, progress: 50, streak: 3,
          completed: false,
        },
        {
          userId: 'u2', checkinCount: 0, progress: 0, streak: 0,
          completed: false,
        },
        {
          userId: 'u3', checkinCount: 10, progress: 100, streak: 10,
          completed: true,
        },
      ],
      checkins: [
        {
          userId: 'u1', checkinDate: '2026-12-16',
          reviewStatus: 'approved', hasPhoto: true,
        },
        {
          userId: 'u3', checkinDate: '2026-12-12',
          reviewStatus: 'pending', hasPhoto: false,
        },
        {
          userId: 'u2', checkinDate: '2026-12-16',
          reviewStatus: 'rejected', hasPhoto: false,
        },
      ],
    });
    expect(summary.active7d).toBe(2);
    expect(summary.checkedToday).toBe(1);
    expect(summary.neverStarted).toBe(1);
    expect(summary.completed).toBe(1);
    expect(summary.averageProgress).toBe(50);
    expect(summary.photoCheckins).toBe(1);
    expect(summary.pendingReview).toBe(1);
    expect(summary.rejected).toBe(1);
    expect(summary.topStreak).toBe(10);
  });
});

describe('summarizeAttendanceBoost', () => {
  it('computes streaks over marked meetups only', () => {
    const summary = summarizeAttendanceBoost({
      now: NOW,
      rows: [
        { communityName: 'Readers', startsAt: '2026-10-03T10:00:00', mark: 'attended' },
        { communityName: 'Readers', startsAt: '2026-11-07T10:00:00', mark: 'no_show' },
        { communityName: 'Cooks', startsAt: '2026-11-14T10:00:00', mark: null },
        { communityName: 'Readers', startsAt: '2026-11-21T10:00:00', mark: 'attended' },
        { communityName: 'Readers', startsAt: '2026-12-05T10:00:00', mark: 'attended' },
        { communityName: 'Readers', startsAt: '2026-12-20T10:00:00', mark: 'attended' },
      ],
    });
    expect(summary.pastGoing).toBe(5);
    expect(summary.attended).toBe(3);
    expect(summary.unmarked).toBe(1);
    expect(summary.rate).toBe(75);
    expect(summary.currentStreak).toBe(2);
    expect(summary.longestStreak).toBe(2);
    expect(summary.thisMonthAttended).toBe(1);
    expect(summary.lastMonthAttended).toBe(1);
    expect(summary.topCommunity).toEqual(
      { name: 'Readers', attended: 3 });
    expect(summary.strongestWeekday).toBe(6);
  });

  it('keeps the rate null when nothing is marked', () => {
    const summary = summarizeAttendanceBoost({
      now: NOW,
      rows: [{
        communityName: 'Readers', startsAt: '2026-12-01T10:00:00',
        mark: null,
      }],
    });
    expect(summary.rate).toBeNull();
    expect(summary.rate90d).toBeNull();
    expect(summary.currentStreak).toBe(0);
  });
});

describe('summarizeBatch58AdminMetrics', () => {
  it('aggregates counts and keeps unknown inputs null', () => {
    const metrics = summarizeBatch58AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'u1', createdAt: '2026-12-15T10:00:00' },
        { id: 'p2', authorId: 'u2', createdAt: '2026-12-15T10:00:00' },
      ],
      comments: [
        { postId: 'p1', createdAt: '2026-12-15T11:00:00' },
        { postId: 'p1', createdAt: '2026-12-15T11:00:00' },
        { postId: 'p1', createdAt: '2026-12-15T11:00:00' },
        { postId: 'p2', createdAt: '2026-12-15T11:00:00' },
      ],
      communities: [
        { id: 'g1', status: 'active' },
        { id: 'g2', status: 'archived' },
      ],
      events: [
        {
          id: 'e1', communityId: 'g1', hostId: 'h1',
          location: '서울 연남동', startsAt: '2026-12-20T10:00:00',
        },
        {
          id: 'e2', communityId: 'g1', hostId: 'h1',
          location: '서울 마포구', startsAt: '2026-12-21T10:00:00',
        },
        {
          id: 'e3', communityId: 'g2', hostId: 'h2',
          location: '부산 해운대', startsAt: '2026-12-20T10:00:00',
        },
        {
          id: 'e0', communityId: 'g1', hostId: 'h1',
          location: '서울 연남동', startsAt: '2026-12-01T10:00:00',
        },
      ],
      eventDetailKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e2', userId: 'u1', status: 'going' },
        { eventId: 'e3', userId: 'u2', status: 'going' },
      ],
      members: [
        {
          communityId: 'g1', userId: 'u1', status: 'active',
          createdAt: '2026-09-17T10:00:00',
        },
        {
          communityId: 'g1', userId: 'u2', status: 'active',
          createdAt: '2026-12-01T10:00:00',
        },
      ],
      memberDateKnown: true,
      challenges: [{
        id: 'c1', startsOn: '2026-12-01', endsOn: '2026-12-31',
      }],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'u1', checkinDate: '2026-12-16' },
      ],
      attendance: [
        { eventId: 'e0', userId: 'u1', status: 'attended' },
        { eventId: 'e0', userId: 'u2', status: 'no_show' },
      ],
    });
    expect(metrics.commentHeavyPosts7d).toBe(1);
    expect(metrics.commentHeavyComments7d).toBe(3);
    expect(metrics.regionGroupsUpcoming).toBe(1);
    expect(metrics.regionKindsUpcoming).toBe(2);
    expect(metrics.regionMeetupsLocatedUpcoming).toBe(3);
    expect(metrics.hostOtherHostsUpcoming).toBe(1);
    expect(metrics.hostOtherMeetupsUpcoming).toBe(2);
    expect(metrics.hostOtherGoingUpcoming).toBe(2);
    expect(metrics.anniversaryMembers30d).toBe(1);
    expect(metrics.anniversaryActiveMembers).toBe(2);
    expect(metrics.participantActive7d).toBe(1);
    expect(metrics.participantCheckedToday).toBe(1);
    expect(metrics.participantNeverStarted).toBe(1);
    expect(metrics.attendanceBoostAttended90d).toBe(1);
    expect(metrics.attendanceBoostRate90d).toBe(50);
  });

  it('returns nulls, not fake zeros, for unreadable inputs', () => {
    const metrics = summarizeBatch58AdminMetrics({
      now: NOW,
      posts: null, comments: null, communities: null, events: null,
      eventDetailKnown: false, rsvps: null, members: null,
      memberDateKnown: false, challenges: null, participants: null,
      checkins: null, attendance: null,
    });
    expect(metrics).toEqual(BATCH58_ADMIN_UNAVAILABLE);
  });
});
