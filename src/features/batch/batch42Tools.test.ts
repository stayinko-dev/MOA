import { describe, expect, it } from 'vitest';
import {
  buildAttendeeInterestPairs, buildHandoverNote, challengeRetryPlan,
  summarizeBatch42AdminMetrics, summarizeHandoverReadiness,
  type RetryChallengeRow,
} from './batch42Tools';

const attendee = (
  userId: string, displayName: string, interests: string[],
) => ({ userId, displayName, username: userId, interests });

describe('batch42 attendee interest pairs', () => {
  it('ranks pairs by shared topics and counts matched people once', () => {
    const summary = buildAttendeeInterestPairs([
      attendee('a', 'Ana', ['running', 'books', 'coffee']),
      attendee('b', 'Ben', ['books', 'running']),
      attendee('c', 'Cho', ['coffee']),
      attendee('d', 'Dan', ['hiking']),
      attendee('a', 'Ana duplicate', ['hiking']),
    ]);
    expect(summary.totalPairs).toBe(2);
    expect(summary.matchedAttendees).toBe(3);
    expect(summary.pairs[0].first.displayName).toBe('Ana');
    expect(summary.pairs[0].second.displayName).toBe('Ben');
    expect(summary.pairs[0].sharedTopics).toEqual(['running', 'books']);
  });

  it('returns no pairs when nobody shares a topic', () => {
    const summary = buildAttendeeInterestPairs([
      attendee('a', 'Ana', ['running']),
      attendee('b', 'Ben', []),
    ]);
    expect(summary).toEqual({ pairs: [], matchedAttendees: 0, totalPairs: 0 });
  });
});

describe('batch42 handover readiness', () => {
  const members = [
    { userId: 'me', displayName: 'Me', role: 'host', status: 'active', mine: true },
    { userId: 'mod', displayName: 'Mod', role: 'moderator', status: 'active' },
    { userId: 'pend', displayName: 'Pen', role: 'member', status: 'pending' },
    { userId: 'mem', displayName: 'Mem', role: 'member', status: 'active' },
  ];
  const posts = [
    { kind: 'announcement', body: 'Rules #MOARules', pinnedAt: '2026-12-01', createdAt: '2026-12-01' },
    { kind: 'post', body: 'hello', pinnedAt: null, createdAt: '2026-12-02' },
  ];
  const meetups = [
    { title: 'Later', startsAt: '2026-12-20T10:00:00Z', past: false },
    { title: 'Next', startsAt: '2026-12-18T10:00:00Z', past: false },
    { title: 'Old', startsAt: '2026-12-01T10:00:00Z', past: true },
  ];

  it('checks successor, pending, upcoming, pinned, and rules', () => {
    const readiness = summarizeHandoverReadiness({ members, posts, meetups });
    expect(readiness.doneCount).toBe(4);
    expect(readiness.totalCount).toBe(5);
    expect(readiness.successorNames).toEqual(['Mod']);
    expect(readiness.pendingRequests).toBe(1);
    expect(readiness.nextMeetupTitle).toBe('Next');
    expect(readiness.checks.find((c) => c.key === 'pending')?.done).toBe(false);
  });

  it('does not count my own moderator row as a successor', () => {
    const readiness = summarizeHandoverReadiness({
      members: [
        { userId: 'me', displayName: 'Me', role: 'moderator', status: 'active', mine: true },
      ],
      posts: [],
      meetups: [],
    });
    expect(readiness.successorNames).toEqual([]);
    expect(readiness.doneCount).toBe(1); // only pending-clear
  });

  it('builds a note from real counts', () => {
    const readiness = summarizeHandoverReadiness({ members, posts, meetups });
    const note = buildHandoverNote({
      groupName: 'Runners',
      readiness,
      nextMeetupWhenText: 'Dec 18',
      labels: {
        title: '[{group}] handover',
        members: '{count} active',
        successors: 'Successors: {names}',
        noSuccessor: 'No successor',
        pending: '{count} pending',
        upcoming: '{count} upcoming',
        nextMeetup: 'Next: {title} ({when})',
        pinned: '{count} pinned',
        rules: 'Rules posted',
        rulesMissing: 'Rules missing',
        hostNote: 'Host role cannot move yet.',
      },
    });
    expect(note).toContain('[Runners] handover');
    expect(note).toContain('Successors: Mod');
    expect(note).toContain('Next: Next (Dec 18)');
    expect(note).toContain('Host role cannot move yet.');
  });
});

const challenge = (
  overrides: Partial<RetryChallengeRow> = {},
): RetryChallengeRow => ({
  id: 'c1', createdBy: 'creator', title: 'Morning Run', topic: 'running',
  startsOn: '2026-11-01', endsOn: '2026-11-14', totalDays: 14,
  phase: 'ended', joined: true, mine: false, myCheckinCount: 10,
  completedByMe: false, ...overrides,
});

describe('batch42 challenge retry plan', () => {
  it('reports a missed run and the shortfall', () => {
    const plan = challengeRetryPlan({
      challenge: challenge(), challenges: [], today: '2026-12-16',
    });
    expect(plan.state).toBe('missed');
    expect(plan.shortBy).toBe(4);
    expect(plan.canDuplicate).toBe(false);
    expect(plan.nextEdition).toBeNull();
  });

  it('finds the next edition by creator, title, and topic', () => {
    const next = challenge({
      id: 'c2', title: ' morning  run ', startsOn: '2026-12-20',
      endsOn: '2027-01-02', phase: 'upcoming', joined: false,
      myCheckinCount: 0,
    });
    const other = challenge({
      id: 'c3', createdBy: 'someone', startsOn: '2026-12-18',
      endsOn: '2026-12-31', phase: 'upcoming',
    });
    const plan = challengeRetryPlan({
      challenge: challenge({ mine: true, completedByMe: true, myCheckinCount: 14 }),
      challenges: [other, next],
      today: '2026-12-16',
    });
    expect(plan.state).toBe('completed');
    expect(plan.shortBy).toBe(0);
    expect(plan.nextEdition?.id).toBe('c2');
    expect(plan.canDuplicate).toBe(false);
  });

  it('gives the creator duplicate dates starting tomorrow', () => {
    const plan = challengeRetryPlan({
      challenge: challenge({ mine: true }),
      challenges: [],
      today: '2026-12-16',
    });
    expect(plan.canDuplicate).toBe(true);
    expect(plan.duplicateDates).toEqual({
      startsOn: '2026-12-17', endsOn: '2026-12-30',
    });
  });

  it('keeps seed and running challenges out', () => {
    expect(challengeRetryPlan({
      challenge: challenge({ seed: true }), challenges: [], today: '2026-12-16',
    }).state).toBe('seed');
    expect(challengeRetryPlan({
      challenge: challenge({ phase: 'active' }), challenges: [], today: '2026-12-16',
    }).state).toBe('not-ended');
    expect(challengeRetryPlan({
      challenge: challenge({ joined: false, myCheckinCount: 0 }),
      challenges: [], today: '2026-12-16',
    }).state).toBe('not-joined');
  });
});

describe('batch42 admin metrics', () => {
  it('aggregates pairs, handover groups, and retry editions', () => {
    const metrics = summarizeBatch42AdminMetrics({
      goingAttendees: [
        { eventId: 'e1', userId: 'a', interests: ['running', 'books'] },
        { eventId: 'e1', userId: 'b', interests: ['running'] },
        { eventId: 'e1', userId: 'c', interests: ['books'] },
        { eventId: 'e2', userId: 'd', interests: ['hiking'] },
        { eventId: 'e2', userId: 'e', interests: ['coffee'] },
      ],
      groups: [
        { id: 'g1', roles: ['host', 'moderator'] },
        { id: 'g2', roles: ['host'] },
        { id: 'g3', roles: [] },
      ],
      challenges: [
        { id: 'c1', createdBy: 'u1', title: 'Run', topic: 'running', startsOn: '2026-11-01', endsOn: '2026-11-14' },
        { id: 'c2', createdBy: 'u1', title: 'Run', topic: 'running', startsOn: '2026-12-20', endsOn: '2027-01-02' },
        { id: 'c3', createdBy: 'u2', title: 'Read', topic: 'books', startsOn: '2026-10-01', endsOn: '2026-10-14' },
        { id: 'c4', createdBy: 'u3', title: 'Old', topic: 'books', startsOn: '2026-01-01', endsOn: '2026-01-14' },
      ],
      now: new Date('2026-12-16T00:00:00Z'),
    });
    expect(metrics.pairMeetupsUpcoming).toBe(1);
    expect(metrics.pairSharedPairsUpcoming).toBe(2);
    expect(metrics.pairAttendeesUpcoming).toBe(3);
    expect(metrics.handoverGroupsWithSuccessor).toBe(1);
    expect(metrics.handoverGroupsHostOnly).toBe(1);
    expect(metrics.handoverGroupsNoManager).toBe(1);
    expect(metrics.retryEnded90d).toBe(2);
    expect(metrics.retryWithNextEdition90d).toBe(1);
    expect(metrics.retryCreators90d).toBe(2);
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch42AdminMetrics({
      goingAttendees: null, groups: null, challenges: null,
      now: new Date('2026-12-16T00:00:00Z'),
    });
    expect(Object.values(metrics).every((value) => value === null)).toBe(true);
  });
});
