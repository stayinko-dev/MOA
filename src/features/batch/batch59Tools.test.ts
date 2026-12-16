import { describe, expect, it } from 'vitest';
import {
  BATCH59_ADMIN_UNAVAILABLE, summarizeAttendeeNewMembers,
  summarizeBatch59AdminMetrics, summarizeGroupChat,
  summarizeGroupOpsBoost, summarizeMyWeekSchedule,
  summarizePhotoHighlights, summarizePopularMeetupTopics,
} from './batch59Tools';

// Wednesday 2026-12-16 12:00 local.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const iso = (days: number, hour = 18) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

describe('batch59 my week schedule', () => {
  it('counts only my real meetups in 7 days and challenge facts', () => {
    const summary = summarizeMyWeekSchedule({
      meetups: [
        { id: 'a', title: 'Today', startsAt: iso(0), location: 'Seoul', rsvpedByMe: true, mine: false, sample: false },
        { id: 'b', title: 'Sat host', startsAt: iso(3), location: null, rsvpedByMe: false, mine: true, sample: false },
        { id: 'c', title: 'Sat 2', startsAt: iso(3, 20), location: null, rsvpedByMe: true, mine: false, sample: false },
        { id: 'd', title: 'Far', startsAt: iso(9), location: null, rsvpedByMe: true, mine: false, sample: false },
        { id: 'e', title: 'Sample', startsAt: iso(1), location: null, rsvpedByMe: true, mine: false, sample: true },
        { id: 'f', title: 'Not mine', startsAt: iso(1), location: null, rsvpedByMe: false, mine: false, sample: false },
      ],
      challenges: [
        { id: 'c1', endsOn: '2026-12-20', joined: true, checkedInToday: false },
        { id: 'c2', endsOn: '2027-01-30', joined: true, checkedInToday: true },
        { id: 'c3', endsOn: '2026-12-18', joined: false, checkedInToday: false },
      ],
      now: NOW,
    });
    expect(summary.meetups7d).toBe(3);
    expect(summary.todayMeetups).toBe(1);
    expect(summary.weekendMeetups).toBe(2);
    expect(summary.hosting7d).toBe(1);
    expect(summary.busiestDayMeetups).toBe(2);
    expect(summary.challengeDeadlines7d).toBe(1);
    expect(summary.checkinsPendingToday).toBe(1);
    expect(summary.rows.map((row) => row.id)).toEqual(['a', 'b', 'c']);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with nothing mine', () => {
    const summary = summarizeMyWeekSchedule({
      meetups: [], challenges: [], now: NOW,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('batch59 popular meetup topics', () => {
  it('ranks topics by going members, samples excluded', () => {
    const summary = summarizePopularMeetupTopics({
      meetups: [
        { topic: 'Books', startsAt: iso(2), goingCount: 5, priceKrw: 0, sample: false },
        { topic: 'Books', startsAt: iso(9), goingCount: 3, priceKrw: 10000, sample: false },
        { topic: 'Running', startsAt: iso(1), goingCount: 20, priceKrw: 0, sample: false },
        { topic: 'Running', startsAt: iso(-1), goingCount: 99, priceKrw: 0, sample: false },
        { topic: 'Cooking', startsAt: iso(1), goingCount: 50, priceKrw: 0, sample: true },
      ],
      now: NOW,
    });
    expect(summary.rows.map((row) => row.topic))
      .toEqual(['Running', 'Books']);
    expect(summary.rows[1]).toMatchObject({
      meetups: 2, going: 8, free: 1, soon7d: 1,
    });
    expect(summary.topics).toBe(2);
    expect(summary.goingTotal).toBe(28);
  });
});

describe('batch59 attendee new members', () => {
  it('marks 30-day joiners, unknown stays unknown', () => {
    const summary = summarizeAttendeeNewMembers({
      attendees: [
        { userId: 'u1', displayName: 'New' },
        { userId: 'u2', displayName: 'Old' },
        { userId: 'u3', displayName: 'Ghost' },
        { userId: 'u1', displayName: 'New' },
      ],
      members: [
        { userId: 'u1', status: 'active', joinedAt: iso(-5) },
        { userId: 'u2', status: 'active', joinedAt: iso(-90) },
        { userId: 'u3', status: 'pending', joinedAt: iso(-1) },
      ],
      now: NOW,
    });
    expect(summary.rows).toEqual([
      { userId: 'u1', displayName: 'New', joinedDaysAgo: 5 },
    ]);
    expect(summary.knownAttendees).toBe(2);
    expect(summary.unknownAttendees).toBe(1);
  });
});

describe('batch59 group ops boost', () => {
  it('compares 30-day windows and pending age', () => {
    const summary = summarizeGroupOpsBoost({
      members: [
        { userId: 'a', status: 'active', joinedAt: iso(-3) },
        { userId: 'b', status: 'active', joinedAt: iso(-40) },
        { userId: 'c', status: 'pending', joinedAt: iso(-6) },
      ],
      posts: [
        { userId: 'a', kind: 'post', createdAt: iso(-2) },
        { userId: 'a', kind: 'post', createdAt: iso(-45) },
        { userId: 'b', kind: 'announcement', createdAt: iso(-1) },
      ],
      meetups: [
        { startsAt: iso(2), goingCount: 10, sample: false },
        { startsAt: iso(5), goingCount: 5, sample: false },
        { startsAt: iso(-2), goingCount: 99, sample: false },
      ],
      now: NOW,
    });
    expect(summary.joins30d).toBe(1);
    expect(summary.joinsPrev30d).toBe(1);
    expect(summary.boardPosts30d).toBe(1);
    expect(summary.boardPostsPrev30d).toBe(1);
    expect(summary.upcomingGoingAverage).toBe(7.5);
    expect(summary.pendingRequests).toBe(1);
    expect(summary.oldestPendingDays).toBe(6);
  });
});

describe('batch59 photo highlights', () => {
  it('picks distinct cheered/latest/caption, rejected excluded', () => {
    const checkin = (id: string, extra: object = {}) => ({
      id, userId: `u-${id}`, displayName: id,
      checkinDate: '2026-12-15', body: 'ok',
      photoUrl: `https://x/${id}.jpg`, createdAt: iso(-1),
      reviewStatus: 'approved', ...extra,
    });
    const summary = summarizePhotoHighlights({
      checkins: [
        checkin('a'),
        checkin('b', { createdAt: iso(0, 9) }),
        checkin('c', { body: 'a much longer caption here' }),
        checkin('d', { reviewStatus: 'rejected' }),
        checkin('e', { photoUrl: null }),
      ],
      cheersByCheckin: { a: [{}, {}], d: [{}, {}, {}] },
    });
    expect(summary.rows.map((row) => [row.kind, row.id])).toEqual([
      ['cheered', 'a'], ['latest', 'b'], ['caption', 'c'],
    ]);
    expect(summary.photoCheckins).toBe(3);
    expect(summary.photoShare).toBe(75);
    expect(summary.cheeredPhotos).toBe(1);
  });
});

describe('batch59 group chat summary', () => {
  it('counts loaded messages only', () => {
    const summary = summarizeGroupChat({
      messages: [
        { senderId: 'a', createdAt: iso(-1), pinned: true, replyTo: null },
        { senderId: 'a', createdAt: iso(-2), pinned: false, replyTo: { id: 'x' } },
        { senderId: 'b', createdAt: iso(-3), pinned: false, replyTo: null },
        { senderId: 'c', createdAt: iso(-10), pinned: false, replyTo: null },
      ],
      now: NOW,
    });
    expect(summary.messages7d).toBe(3);
    expect(summary.messagesPrev7d).toBe(1);
    expect(summary.activeSenders7d).toBe(2);
    expect(summary.topSenderShare).toBe(67);
    expect(summary.pinned).toBe(1);
    expect(summary.replies).toBe(1);
    expect(summary.lastActivityDaysAgo).toBe(1);
  });
});

describe('batch59 admin metrics', () => {
  it('aggregates counts and keeps nulls honest', () => {
    const metrics = summarizeBatch59AdminMetrics({
      events: [
        { id: 'e1', communityId: 'g1', topic: 'Books', startsAt: iso(2) },
        { id: 'e2', communityId: 'g1', topic: 'Books', startsAt: iso(20) },
        { id: 'e3', communityId: 'g2', topic: null, startsAt: iso(1), seed: true },
      ],
      eventTopicKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'new1', status: 'going' },
        { eventId: 'e1', userId: 'old1', status: 'going' },
        { eventId: 'e2', userId: 'old1', status: 'going' },
      ],
      members: [
        { communityId: 'g1', userId: 'new1', status: 'active', createdAt: iso(-4) },
        { communityId: 'g1', userId: 'old1', status: 'active', createdAt: iso(-80) },
        { communityId: 'g1', userId: 'p1', status: 'pending', createdAt: iso(-2) },
      ],
      memberDateKnown: true,
      boardPosts: [
        { communityId: 'g1', kind: 'post', createdAt: iso(-3) },
        { communityId: 'g1', kind: 'announcement', createdAt: iso(-3) },
      ],
      boardKindKnown: true,
      challenges: [{ id: 'c1', endsOn: '2026-12-20' }],
      checkins: [
        { id: 'k1', userId: 'new1', checkinDate: '2026-12-15', hasPhoto: true, reviewStatus: 'approved' },
        { id: 'k2', userId: 'old1', checkinDate: '2026-12-15', hasPhoto: true, reviewStatus: 'rejected' },
      ],
      checkinDetailKnown: true,
      cheers: [{ checkinId: 'k1', createdAt: iso(-1) }],
      conversations: [
        { id: 'v1', kind: 'community' },
        { id: 'v2', kind: 'direct' },
      ],
      conversationKindKnown: true,
      messages: [
        { conversationId: 'v1', senderId: 'new1', createdAt: iso(-1) },
        { conversationId: 'v2', senderId: 'new1', createdAt: iso(-1) },
      ],
      now: NOW,
    });
    expect(metrics.weekScheduleMeetups7d).toBe(1);
    expect(metrics.weekScheduleMembers7d).toBe(2);
    expect(metrics.weekScheduleDeadlines7d).toBe(1);
    expect(metrics.popularTopicMeetupsUpcoming).toBe(2);
    expect(metrics.popularTopicKindsUpcoming).toBe(1);
    expect(metrics.popularTopicGoingUpcoming).toBe(3);
    expect(metrics.newAttendeeGoingUpcoming).toBe(1);
    expect(metrics.newAttendeeMeetupsUpcoming).toBe(1);
    expect(metrics.newAttendeeMembers30d).toBe(1);
    expect(metrics.opsBoostBoardPosts30d).toBe(1);
    expect(metrics.opsBoostPendingRequests).toBe(1);
    expect(metrics.photoHighlightPhotos30d).toBe(1);
    expect(metrics.photoHighlightCheered30d).toBe(1);
    expect(metrics.groupChatMessages7d).toBe(1);
    expect(metrics.groupChatConversations7d).toBe(1);
  });

  it('null inputs stay null', () => {
    const metrics = summarizeBatch59AdminMetrics({
      events: null, eventTopicKnown: false, rsvps: null,
      members: null, memberDateKnown: false, boardPosts: null,
      boardKindKnown: false, challenges: null, checkins: null,
      checkinDetailKnown: false, cheers: null,
      conversations: null, conversationKindKnown: false,
      messages: null, now: NOW,
    });
    expect(metrics).toEqual(BATCH59_ADMIN_UNAVAILABLE);
  });
});
