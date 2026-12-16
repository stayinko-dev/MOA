import { describe, expect, it } from 'vitest';
import {
  BATCH70_ADMIN_UNAVAILABLE, summarizeBatch70AdminMetrics,
  summarizeExploreGroupRegions, summarizeMyPostTopics,
  summarizeParticipantActivityRank, summarizeReviewTodos,
} from './batch70Tools';
import { LAUNCH_GATES, summarizeLaunchReadiness } from './batch21Tools';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';

/**
 * Batch unit 70, six units, no migration: launch checklist
 * and admin launch panel refreshed to PR #153, home review
 * to-dos, explore group region ranking, challenge
 * participant activity ranking, my post topic summary.
 */
const NOW = new Date(2026, 11, 16, 12, 0, 0); // Wed noon local
const iso = (dayOffset: number, hour = 18) => {
  const date = new Date(NOW);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

describe('batch 70 launch refresh', () => {
  it('keeps unverified and owner gates honest, labeled in both locales', () => {
    const byId = new Map(LAUNCH_GATES.map((g) => [g.id, g.state]));
    expect(byId.get('masterSql')).toBe('pending');
    expect(byId.get('realAccountE2e')).toBe('pending');
    expect(byId.get('nativeRelease')).toBe('pending');
    expect(byId.get('payment')).toBe('owner');
    expect(byId.get('socialLogin')).toBe('owner');
    for (const gate of summarizeLaunchReadiness().remaining) {
      expect(ko.batch21Tools.gates).toHaveProperty(gate.id);
      expect(en.batch21Tools.gates).toHaveProperty(gate.id);
    }
    expect(en.batch21Tools.body).toContain('PR #173');
    expect(ko.batch21Tools.body).toContain('PR #173');
  });
});

describe('batch 70 review to-dos', () => {
  const meetup = (patch: Record<string, unknown>) => ({
    id: 'm1', title: 'Walk', communityName: 'Walkers',
    startsAt: iso(-2), rsvpedByMe: true, mine: false,
    sample: false, ...patch,
  });

  it('lists past going meetups without my review, most urgent first', () => {
    const summary = summarizeReviewTodos({
      now: NOW,
      reviewedEventIds: ['done'],
      meetups: [
        meetup({ id: 'recent', startsAt: iso(-1) }),
        meetup({ id: 'urgent', startsAt: iso(-13) }),
        meetup({ id: 'done', startsAt: iso(-3) }),
        meetup({ id: 'old', startsAt: iso(-20) }),
        meetup({ id: 'future', startsAt: iso(1) }),
        meetup({ id: 'hosted', mine: true }),
        meetup({ id: 'notgoing', rsvpedByMe: false }),
        meetup({ id: 'seed', seed: true }),
        meetup({ id: 'sample', sample: true }),
      ],
    });
    expect(summary.total).toBe(2);
    expect(summary.reviewed).toBe(1);
    expect(summary.closingSoon).toBe(1);
    expect(summary.rows.map((row) => row.id)).toEqual(['urgent', 'recent']);
    expect(summary.rows[0].dueInDays).toBe(2);
    expect(summary.quiet).toBe(false);
  });

  it('stays quiet when my reviews cannot be read', () => {
    const summary = summarizeReviewTodos({
      now: NOW,
      reviewedEventIds: null,
      meetups: [meetup({})],
    });
    expect(summary.quiet).toBe(true);
    expect(summary.total).toBe(0);
  });
});

describe('batch 70 explore group regions', () => {
  it('places groups by their next located meetup, unplaced stay honest', () => {
    const summary = summarizeExploreGroupRegions({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Seoul Walk', joinPolicy: 'open', member: true, sample: false },
        { id: 'g2', name: 'Seoul Books', joinPolicy: 'approval', member: false, sample: false },
        { id: 'g3', name: 'Nowhere', joinPolicy: 'open', member: false, sample: false },
        { id: 'g4', name: 'Seed', joinPolicy: 'open', member: false, sample: false, seed: true },
        { id: 'g5', name: 'Archived', joinPolicy: 'open', member: false, sample: false, status: 'archived' },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: iso(2), location: 'Seoul, Yeonnam', goingCount: 5, sample: false },
        { id: 'm2', communityId: 'g1', startsAt: iso(5), location: 'Seoul, Mapo', goingCount: 3, sample: false },
        { id: 'm3', communityId: 'g2', startsAt: iso(3), location: 'Seoul, Jongno', goingCount: 2, sample: false },
        { id: 'm4', communityId: 'g3', startsAt: iso(3), location: null, goingCount: 9, sample: false },
        { id: 'm5', communityId: 'g4', startsAt: iso(3), location: 'Busan', goingCount: 9, sample: false },
        { id: 'm6', communityId: 'g1', startsAt: iso(-1), location: 'Busan', goingCount: 9, sample: false },
      ],
    });
    expect(summary.placed).toBe(2);
    expect(summary.unplaced).toBe(1);
    expect(summary.kinds).toBe(1);
    expect(summary.meetups).toBe(3);
    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0].groups).toBe(2);
    expect(summary.rows[0].going).toBe(10);
    expect(summary.rows[0].openJoin).toBe(1);
    expect(summary.rows[0].myGroups).toBe(1);
    expect(summary.rows[0].topGroupId).toBe('g1');
  });
});

describe('batch 70 participant activity ranking', () => {
  it('ranks by 7-day check-ins with shared ranks, rejected excluded', () => {
    const summary = summarizeParticipantActivityRank({
      now: NOW,
      participants: [
        { userId: 'u1', displayName: 'A', checkinCount: 10, streak: 3, progress: 50, mine: false },
        { userId: 'u2', displayName: 'B', checkinCount: 10, streak: 3, progress: 50, mine: true },
        { userId: 'u3', displayName: 'C', checkinCount: 2, streak: 1, progress: 10, mine: false },
      ],
      checkins: [
        { userId: 'u1', createdAt: iso(0, 9), reviewStatus: 'approved' },
        { userId: 'u1', createdAt: iso(-1), reviewStatus: 'approved' },
        { userId: 'u2', createdAt: iso(-2), reviewStatus: 'pending' },
        { userId: 'u2', createdAt: iso(-3), reviewStatus: 'approved' },
        { userId: 'u3', createdAt: iso(-1), reviewStatus: 'rejected' },
        { userId: 'u3', createdAt: iso(-20), reviewStatus: 'approved' },
        { userId: 'ghost', createdAt: iso(-1), reviewStatus: 'approved' },
      ],
    });
    expect(summary.participants).toBe(3);
    expect(summary.active7d).toBe(2);
    expect(summary.activeToday).toBe(1);
    expect(summary.checkins7d).toBe(4);
    expect(summary.rows.map((row) => row.rank)).toEqual([1, 1, 3]);
    expect(summary.myRank).toBe(1);
    expect(summary.quiet).toBe(false);
  });
});

describe('batch 70 my post topics', () => {
  it('summarizes my topics with share and recent activity', () => {
    const summary = summarizeMyPostTopics({
      now: NOW,
      posts: [
        { id: 'p1', topics: ['Books', 'books'], imageUrls: ['a'], likeCount: 3, commentCount: 1, createdAt: iso(-2) },
        { id: 'p2', topics: ['books', 'Food'], imageUrls: [], likeCount: 1, commentCount: 0, createdAt: iso(-40) },
        { id: 'p3', topics: [], imageUrls: [], likeCount: 0, commentCount: 0, createdAt: iso(-1) },
        { id: 'p4', topics: ['food'], imageUrls: [], likeCount: 9, commentCount: 9, createdAt: iso(-1), sample: true },
      ],
    });
    expect(summary.posts).toBe(3);
    expect(summary.withTopic).toBe(2);
    expect(summary.noTopic).toBe(1);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].topic).toBe('books');
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].sharePercent).toBe(100);
    expect(summary.rows[0].reactions).toBe(5);
    expect(summary.rows[0].last30d).toBe(1);
    expect(summary.rows[0].photoPosts).toBe(1);
  });
});

describe('batch 70 admin metrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch70AdminMetrics({
      now: NOW,
      events: [
        { id: 'e1', communityId: 'g1', startsAt: iso(-2), location: 'Seoul', seed: false },
        { id: 'e2', communityId: 'g1', startsAt: iso(2), location: 'Seoul, Mapo', seed: false },
        { id: 'e3', communityId: 'g2', startsAt: iso(3), location: null, seed: false },
        { id: 'e4', communityId: 'g3', startsAt: iso(-1), location: 'Busan', seed: true },
      ],
      eventLocationKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u2', status: 'waitlist' },
      ],
      reviews: [
        { createdAt: iso(-1) },
        { createdAt: iso(-30) },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'u1', createdAt: iso(-1), reviewStatus: 'approved' },
        { challengeId: 'c1', userId: 'u2', createdAt: iso(-2), reviewStatus: 'rejected' },
        { challengeId: 'c2', userId: 'u1', createdAt: iso(-20), reviewStatus: 'approved' },
      ],
      posts: [
        { id: 'p1', userId: 'u1' },
        { id: 'p2', userId: 'u2' },
        { id: 'p3', userId: 'u1' },
      ],
      postTopics: [
        { postId: 'p1', topic: 'Books' },
        { postId: 'p2', topic: 'books' },
        { postId: 'ghost', topic: 'Food' },
      ],
    });
    expect(metrics.reviewTodoEvents14d).toBe(1);
    expect(metrics.reviewTodoGoing14d).toBe(1);
    expect(metrics.reviewTodoReviews14d).toBe(1);
    expect(metrics.exploreGroupRegionGroups).toBe(1);
    expect(metrics.exploreGroupRegionKinds).toBe(1);
    expect(metrics.exploreGroupRegionMeetups).toBe(1);
    expect(metrics.participantRankCheckins7d).toBe(1);
    expect(metrics.participantRankMembers7d).toBe(1);
    expect(metrics.participantRankChallenges7d).toBe(1);
    expect(metrics.myTopicPosts).toBe(2);
    expect(metrics.myTopicAuthors).toBe(2);
    expect(metrics.myTopicKinds).toBe(1);
  });

  it('returns nulls, not fake zeros, when inputs are unreadable', () => {
    const metrics = summarizeBatch70AdminMetrics({
      now: NOW,
      events: null, eventLocationKnown: false,
      rsvps: null, reviews: null, checkins: null,
      posts: null, postTopics: null,
    });
    expect(metrics).toEqual(BATCH70_ADMIN_UNAVAILABLE);
  });
});
