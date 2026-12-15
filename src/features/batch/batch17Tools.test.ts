import { describe, expect, it } from 'vitest';
import {
  appendReviewPhrase, challengeInvitePlan, fillChallengeInviteText,
  groupPopularPosts, summarizeBatch17AdminMetrics,
  summarizeReviewPrompt, type GroupBoardPostRow,
} from './batch17Tools';

const NOW = new Date('2026-12-15T12:00:00.000Z');

describe('summarizeReviewPrompt', () => {
  const base = {
    past: true,
    startsAt: '2026-12-13T10:00:00.000Z',
    iAmGoing: true,
    myUserId: 'me',
    attendees: [
      { userId: 'me', displayName: 'Me' },
      { userId: 'a', displayName: 'A' },
      { userId: 'b', displayName: 'B' },
      { userId: 'c', displayName: 'C' },
    ],
    reviews: [
      { userId: 'a', rating: 5 },
      { userId: 'b', rating: 4 },
      { userId: 'a', rating: 5 },
      { userId: 'outsider', rating: 1 },
    ],
    now: NOW,
  };

  it('prompts a going attendee and counts coverage honestly', () => {
    const summary = summarizeReviewPrompt(base);
    expect(summary.eligible).toBe(true);
    expect(summary.fresh).toBe(true);
    expect(summary.daysSince).toBe(2);
    expect(summary.attendeeCount).toBe(4);
    expect(summary.reviewedCount).toBe(2);
    expect(summary.pendingCount).toBe(2);
    expect(summary.coveragePercent).toBe(50);
    expect(summary.myReviewDone).toBe(false);
    expect(summary.allReviewed).toBe(false);
    expect(summary.averageRating).toBe(4.7);
    expect(summary.pendingAttendees.map((row) => row.userId))
      .toEqual(['c']);
  });

  it('never prompts samples, seeds, upcoming, or non-attendees', () => {
    expect(summarizeReviewPrompt({ ...base, sample: true }).eligible)
      .toBe(false);
    expect(summarizeReviewPrompt({ ...base, seed: true }).eligible)
      .toBe(false);
    expect(summarizeReviewPrompt({ ...base, past: false }).eligible)
      .toBe(false);
    expect(summarizeReviewPrompt({ ...base, iAmGoing: false }).eligible)
      .toBe(false);
  });

  it('reports completion when everyone reviewed', () => {
    const summary = summarizeReviewPrompt({
      ...base,
      reviews: base.attendees.map((row) => ({
        userId: row.userId, rating: 5,
      })),
    });
    expect(summary.myReviewDone).toBe(true);
    expect(summary.allReviewed).toBe(true);
    expect(summary.coveragePercent).toBe(100);
    expect(summary.pendingAttendees).toEqual([]);
  });

  it('keeps coverage null with no attendees', () => {
    const summary = summarizeReviewPrompt({
      ...base, attendees: [], reviews: [],
    });
    expect(summary.coveragePercent).toBeNull();
    expect(summary.averageRating).toBeNull();
  });
});

describe('appendReviewPhrase', () => {
  it('appends once and caps the draft', () => {
    expect(appendReviewPhrase('', 'Great people.'))
      .toBe('Great people.');
    expect(appendReviewPhrase('Fun.', 'Great people.'))
      .toBe('Fun. Great people.');
    expect(appendReviewPhrase('Great people.', 'Great people.'))
      .toBe('Great people.');
    expect(appendReviewPhrase('x'.repeat(999), 'more').length)
      .toBe(1000);
  });
});

describe('groupPopularPosts', () => {
  const post = (patch: Partial<GroupBoardPostRow>): GroupBoardPostRow => ({
    id: 'p1',
    body: 'short',
    displayName: 'A',
    createdAt: '2026-11-01T10:00:00.000Z',
    kind: 'post',
    pinnedAt: null,
    category: 'general',
    hasPhoto: false,
    ...patch,
  });

  it('ranks stored signals and discloses the reasons', () => {
    const summary = groupPopularPosts([
      post({ id: 'plain' }),
      post({
        id: 'photo-review',
        category: 'review',
        hasPhoto: true,
        createdAt: '2026-12-14T10:00:00.000Z',
        body: 'x'.repeat(200),
      }),
      post({
        id: 'pinned',
        kind: 'announcement',
        pinnedAt: '2026-12-01T10:00:00.000Z',
      }),
    ], NOW);
    expect(summary.posts.map((row) => row.id))
      .toEqual(['pinned', 'photo-review']);
    expect(summary.posts[0].reasons).toContain('pinned');
    expect(summary.posts[1].reasons)
      .toEqual(expect.arrayContaining(['photo', 'review', 'recent']));
    expect(summary.signalPosts).toBe(2);
    expect(summary.photoPosts).toBe(1);
    expect(summary.pinnedPosts).toBe(1);
    expect(summary.reviewPosts).toBe(1);
  });

  it('calls nothing popular without a signal', () => {
    const summary = groupPopularPosts([post({})], NOW);
    expect(summary.posts).toEqual([]);
    expect(summary.signalPosts).toBe(0);
  });
});

describe('challengeInvitePlan', () => {
  const base = {
    phase: 'active' as const,
    participantCount: 8,
    startsOn: '2026-12-10',
    endsOn: '2026-12-20',
    joined: true,
    myStreak: 3,
    today: '2026-12-15',
  };

  it('derives milestone, urgency, and honest templates', () => {
    const plan = challengeInvitePlan(base);
    expect(plan.canInvite).toBe(true);
    expect(plan.nextMilestone).toBe(10);
    expect(plan.remainingToMilestone).toBe(2);
    expect(plan.milestoneProgressPercent).toBe(60);
    expect(plan.daysLeft).toBe(6);
    expect(plan.urgency).toBe('open');
    expect(plan.templates)
      .toEqual(['friendly', 'goal', 'streak', 'together']);
  });

  it('hides streak/together templates without the evidence', () => {
    const plan = challengeInvitePlan({
      ...base, participantCount: 2, joined: false, myStreak: 0,
    });
    expect(plan.templates).toEqual(['friendly', 'goal']);
    expect(plan.nextMilestone).toBe(5);
  });

  it('blocks ended and seed challenges and flags last days', () => {
    expect(challengeInvitePlan({ ...base, phase: 'ended' }).canInvite)
      .toBe(false);
    expect(challengeInvitePlan({ ...base, seed: true }).canInvite)
      .toBe(false);
    expect(challengeInvitePlan({ ...base, endsOn: '2026-12-17' }).urgency)
      .toBe('last-days');
    expect(challengeInvitePlan({
      ...base,
      phase: 'upcoming',
      startsOn: '2026-12-17',
      endsOn: '2026-12-27',
    }).urgency).toBe('starts-soon');
  });
});

describe('fillChallengeInviteText', () => {
  it('fills values and drops lines with missing values', () => {
    expect(fillChallengeInviteText(
      'Join {name}!\n{count} people are in.\nStreak: {streak}',
      { name: 'Reading', count: 8, streak: null },
    )).toBe('Join Reading!\n8 people are in.');
  });
});

describe('summarizeBatch17AdminMetrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch17AdminMetrics({
      reviews30d: [
        { eventId: 'e1', userId: 'a', createdAt: '2026-12-14T10:00:00.000Z' },
        { eventId: 'e1', userId: 'b', createdAt: '2026-12-01T10:00:00.000Z' },
        { eventId: 'e2', userId: 'a', createdAt: '2026-11-20T10:00:00.000Z' },
      ],
      boardPosts30d: [
        {
          communityId: 'g1', createdAt: '2026-12-14T10:00:00.000Z',
          kind: 'post', category: 'review', hasPhoto: true, pinned: false,
        },
        {
          communityId: 'g1', createdAt: '2026-12-14T10:00:00.000Z',
          kind: 'post', category: 'general', hasPhoto: false, pinned: false,
        },
        {
          communityId: 'g2', createdAt: '2026-12-14T10:00:00.000Z',
          kind: 'announcement', category: 'general', hasPhoto: false,
          pinned: true,
        },
      ],
      challenges: [
        { startsOn: '2026-12-10', endsOn: '2026-12-20', seed: false, participantCount: 8 },
        { startsOn: '2026-12-16', endsOn: '2026-12-26', seed: false, participantCount: 3 },
        { startsOn: '2026-11-01', endsOn: '2026-11-10', seed: false, participantCount: 9 },
        { startsOn: '2026-12-10', endsOn: '2026-12-20', seed: true, participantCount: 9 },
      ],
      today: '2026-12-15',
      now: NOW,
    });
    expect(metrics).toEqual({
      reviewPromptReviews7d: 1,
      reviewPromptMeetups30d: 2,
      reviewPromptAuthors30d: 2,
      groupPopularSignalPosts30d: 2,
      groupPopularGroups30d: 2,
      challengeInviteable: 2,
      challengeInviteParticipants: 11,
      challengeNearMilestone: 2,
    });
  });

  it('keeps unreadable inputs null, never a fake 0', () => {
    const metrics = summarizeBatch17AdminMetrics({
      reviews30d: null,
      boardPosts30d: null,
      challenges: null,
      today: '2026-12-15',
      now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
