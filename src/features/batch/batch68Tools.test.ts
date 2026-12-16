import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeReviews, summarizeBatch68AdminMetrics,
  summarizeBoardAuthors, summarizeChallengeCategoryRank,
  summarizeCheckinTextHighlights, summarizeMyCommentReactions,
  summarizeMyGroupWeek,
} from './batch68Tools';

const NOW = new Date('2026-12-16T12:00:00.000Z');
const iso = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * 86_400_000).toISOString();

describe('batch68 my group week', () => {
  it('groups this week member meetups and excludes sample, seed, non-member and later meetups', () => {
    const base = {
      communityName: 'Readers', title: 'Meet', goingCount: 3,
      priceKrw: 0, member: true, rsvpedByMe: false, mine: false,
      sample: false,
    };
    const summary = summarizeMyGroupWeek({
      now: NOW,
      meetups: [
        { ...base, id: 'm1', communityId: 'g1', startsAt: iso(1), rsvpedByMe: true },
        { ...base, id: 'm2', communityId: 'g1', startsAt: iso(3), priceKrw: 5000 },
        { ...base, id: 'm3', communityId: 'g2', communityName: 'Runners', startsAt: iso(2) },
        { ...base, id: 'm4', communityId: 'g3', startsAt: iso(1), sample: true },
        { ...base, id: 'm5', communityId: 'g3', startsAt: iso(1), seed: true },
        { ...base, id: 'm6', communityId: 'g3', startsAt: iso(1), member: false },
        { ...base, id: 'm7', communityId: 'g3', startsAt: iso(10) },
        { ...base, id: 'm1', communityId: 'g1', startsAt: iso(1) },
      ],
    });
    expect(summary.meetups).toBe(3);
    expect(summary.groups).toBe(2);
    expect(summary.myGoing).toBe(1);
    expect(summary.free).toBe(2);
    expect(summary.rows[0].communityId).toBe('g1');
    expect(summary.rows[0].meetups).toBe(2);
    expect(summary.quiet).toBe(false);
  });
});

describe('batch68 challenge category rank', () => {
  it('ranks open categories by participants and excludes seed and ended', () => {
    const summary = summarizeChallengeCategoryRank({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run', topic: 'Running', phase: 'active', startsOn: '2026-12-10', endsOn: '2026-12-20', participantCount: 10, joined: true },
        { id: 'c2', title: 'Run more', topic: 'running', phase: 'upcoming', startsOn: '2026-12-20', endsOn: '2027-01-03', participantCount: 5, joined: false },
        { id: 'c3', title: 'Read', topic: 'Books', phase: 'active', startsOn: '2026-12-01', endsOn: '2026-12-31', participantCount: 20, joined: false },
        { id: 'c4', title: 'Seed', topic: 'Books', phase: 'active', startsOn: '2026-12-01', endsOn: '2026-12-31', participantCount: 99, joined: false, seed: true },
        { id: 'c5', title: 'Old', topic: 'Books', phase: 'ended', startsOn: '2026-11-01', endsOn: '2026-11-30', participantCount: 99, joined: false },
      ],
    });
    expect(summary.challenges).toBe(3);
    expect(summary.categories).toBe(2);
    expect(summary.rows[0].topic).toBe('Books');
    expect(summary.rows[1].participants).toBe(15);
    expect(summary.rows[1].ending7d).toBe(1);
    expect(summary.joined).toBe(1);
  });
});

describe('batch68 attendee reviews', () => {
  it('counts only going attendees who reviewed', () => {
    const summary = summarizeAttendeeReviews({
      now: NOW,
      attendees: [
        { userId: 'u1', displayName: 'A' },
        { userId: 'u2', displayName: 'B' },
        { userId: 'u3', displayName: 'C' },
      ],
      reviews: [
        { id: 'r1', userId: 'u1', displayName: 'A', rating: 5, body: 'Great', createdAt: iso(-1), mine: true },
        { id: 'r2', userId: 'u2', displayName: 'B', rating: 3, body: '', createdAt: iso(-2), mine: false },
        { id: 'r3', userId: 'u9', displayName: 'X', rating: 5, body: 'Outsider', createdAt: iso(-1), mine: false },
        { id: 'r4', userId: 'u3', displayName: 'C', rating: 9, body: 'Bad', createdAt: iso(-1), mine: false },
      ],
    });
    expect(summary.reviewedAttendees).toBe(2);
    expect(summary.coveragePercent).toBe(67);
    expect(summary.average).toBe(4);
    expect(summary.otherReviews).toBe(1);
    expect(summary.mineReviewed).toBe(true);
  });
});

describe('batch68 board authors', () => {
  it('ranks board authors and counts announcements separately', () => {
    const base = {
      displayName: 'A', mine: false, kind: 'post',
      category: 'general', photoUrl: null,
    };
    const summary = summarizeBoardAuthors({
      now: NOW,
      posts: [
        { ...base, id: 'p1', userId: 'u1', createdAt: iso(-1), photoUrl: 'x' },
        { ...base, id: 'p2', userId: 'u1', createdAt: iso(-40), category: 'question' },
        { ...base, id: 'p3', userId: 'u2', displayName: 'B', createdAt: iso(-2) },
        { ...base, id: 'p4', userId: 'u2', displayName: 'B', createdAt: iso(-2), kind: 'announcement' },
      ],
    });
    expect(summary.posts).toBe(3);
    expect(summary.posts30d).toBe(2);
    expect(summary.announcements).toBe(1);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].categories).toEqual(['general', 'question']);
  });
});

describe('batch68 checkin text highlights', () => {
  it('picks distinct written highlights and excludes rejected', () => {
    const base = {
      userId: 'u1', displayName: 'A', checkinDate: '2026-12-15',
      photoUrl: null, createdAt: iso(-1), reviewStatus: 'approved',
    };
    const summary = summarizeCheckinTextHighlights({
      now: NOW,
      cheers: { k2: [{}, {}], k3: [{}] },
      checkins: [
        { ...base, id: 'k1', body: 'A very long written check-in note for today' },
        { ...base, id: 'k2', userId: 'u2', body: 'Short', checkinDate: '2026-12-14' },
        { ...base, id: 'k3', userId: 'u3', body: 'Latest note', checkinDate: '2026-12-16' },
        { ...base, id: 'k4', body: '', checkinDate: '2026-12-16' },
        { ...base, id: 'k5', body: 'Rejected long note here', reviewStatus: 'rejected' },
      ],
    });
    expect(summary.checkins).toBe(4);
    expect(summary.withText).toBe(3);
    expect(summary.highlights.map((row) => row.kind))
      .toEqual(['longest', 'mostCheered', 'latest']);
    expect(summary.highlights[1].checkinId).toBe('k2');
  });
});

describe('batch68 my comment reactions', () => {
  it('counts other members replies to my comments only', () => {
    const summary = summarizeMyCommentReactions({
      now: NOW,
      myComments: [
        { id: 'c1', body: 'First comment', createdAt: iso(-3) },
        { id: 'c2', body: 'Second', createdAt: iso(-2) },
      ],
      replies: [
        { id: 'r1', parentId: 'c1', userId: 'u2', mine: false, createdAt: iso(-1) },
        { id: 'r2', parentId: 'c1', userId: 'u3', mine: false, createdAt: iso(-40) },
        { id: 'r3', parentId: 'c2', userId: 'me', mine: true, createdAt: iso(-1) },
        { id: 'r4', parentId: 'other', userId: 'u2', mine: false, createdAt: iso(-1) },
      ],
    });
    expect(summary.replies).toBe(2);
    expect(summary.repliedComments).toBe(1);
    expect(summary.coveragePercent).toBe(50);
    expect(summary.replies7d).toBe(1);
    expect(summary.topComment?.body).toBe('First comment');
  });
});

describe('batch68 admin metrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch68AdminMetrics({
      now: NOW,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: iso(2), seed: false },
        { id: 'e2', communityId: 'g1', startsAt: iso(20), seed: false },
        { id: 'e3', communityId: 'g2', startsAt: iso(2), seed: true },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'going' },
        { eventId: 'e1', userId: 'u3', status: 'waitlist' },
      ],
      challenges: [
        { id: 'c1', topic: 'Running', startsOn: '2026-12-10', endsOn: '2026-12-31', seed: false },
        { id: 'c2', topic: 'Books', startsOn: '2026-11-01', endsOn: '2026-11-30', seed: false },
      ],
      challengeTopicKnown: true,
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c2', userId: 'u1' },
      ],
      reviews: [
        { eventId: 'e1', userId: 'u1', rating: 5, createdAt: iso(-5) },
        { eventId: 'e1', userId: 'u9', rating: 3, createdAt: iso(-5) },
      ],
      boardPosts: [
        { communityId: 'g1', userId: 'u1', kind: 'post', createdAt: iso(-1) },
        { communityId: 'g1', userId: 'u2', kind: 'announcement', createdAt: iso(-1) },
      ],
      boardKindKnown: true,
      checkins: [
        { userId: 'u1', body: 'Done', createdAt: iso(-1), reviewStatus: 'approved' },
        { userId: 'u2', body: '', createdAt: iso(-1), reviewStatus: 'pending' },
        { userId: 'u3', body: 'No', createdAt: iso(-1), reviewStatus: 'rejected' },
      ],
      checkinBodyKnown: true,
      comments: [
        { id: 'c1', userId: 'u1', parentId: null, createdAt: iso(-3) },
        { id: 'r1', userId: 'u2', parentId: 'c1', createdAt: iso(-1) },
        { id: 'r2', userId: 'u1', parentId: 'c1', createdAt: iso(-1) },
      ],
    });
    expect(metrics.groupWeekMeetups7d).toBe(1);
    expect(metrics.groupWeekGoing7d).toBe(2);
    expect(metrics.challengeCategoryOpen).toBe(1);
    expect(metrics.challengeCategoryParticipants).toBe(2);
    expect(metrics.attendeeReviewReviews90d).toBe(2);
    expect(metrics.attendeeReviewAttendees90d).toBe(1);
    expect(metrics.attendeeReviewAverage90d).toBe(4);
    expect(metrics.boardAuthorPosts30d).toBe(1);
    expect(metrics.checkinTextCheckins30d).toBe(2);
    expect(metrics.checkinTextWithText30d).toBe(1);
    expect(metrics.commentReactionReplies30d).toBe(1);
    expect(metrics.commentReactionRepliers30d).toBe(1);
  });

  it('keeps unreadable inputs null instead of fake zero', () => {
    const metrics = summarizeBatch68AdminMetrics({
      now: NOW,
      events: null, rsvps: null, challenges: null,
      challengeTopicKnown: false, participants: null,
      reviews: null, boardPosts: null, boardKindKnown: false,
      checkins: null, checkinBodyKnown: false, comments: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
