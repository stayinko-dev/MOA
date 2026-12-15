import { describe, expect, it } from 'vitest';
import {
  detectScheduleConflicts, emptyResultRecommendations,
  newMemberCardDismissed, rankNewMembers,
  summarizeBatch41AdminMetrics,
  type EmptyRecCandidate, type NewMemberRow,
  type ScheduleConflictItem,
} from './batch41Tools';

const NOW = new Date('2026-12-16T09:00:00Z');

function member(overrides: Partial<NewMemberRow>): NewMemberRow {
  return {
    id: 'm1', username: 'newbie', displayName: 'New Bie',
    city: 'Seoul', interests: ['Running'], visibility: 'public',
    createdAt: '2026-12-15T09:00:00Z', ...overrides,
  };
}

describe('rankNewMembers', () => {
  it('ranks shared interests and same city first', () => {
    const picks = rankNewMembers({
      members: [
        member({ id: 'plain', interests: ['Books'], city: 'Busan' }),
        member({ id: 'shared', interests: ['Running', 'Books'] }),
        member({ id: 'city', interests: [], city: 'seoul' }),
      ],
      myId: 'me', myInterests: ['Running'], myCity: 'Seoul', now: NOW,
    });
    expect(picks.map((pick) => pick.id)).toEqual(['shared', 'city', 'plain']);
    expect(picks[0].sharedInterests).toEqual(['Running']);
    expect(picks[0].daysAgo).toBe(1);
    expect(picks[1].sameCity).toBe(true);
  });

  it('excludes me, private, blocked, old, and future profiles', () => {
    const picks = rankNewMembers({
      members: [
        member({ id: 'me' }),
        member({ id: 'priv', visibility: 'private' }),
        member({ id: 'fol', visibility: 'followers' }),
        member({ id: 'blocked' }),
        member({ id: 'old', createdAt: '2026-11-20T09:00:00Z' }),
        member({ id: 'future', createdAt: '2026-12-17T09:00:00Z' }),
        member({ id: 'ok', createdAt: '2026-12-16T08:00:00Z' }),
      ],
      myId: 'me', myInterests: [], myCity: '',
      blockedIds: new Set(['blocked']), now: NOW,
    });
    expect(picks.map((pick) => pick.id)).toEqual(['ok']);
    expect(picks[0].daysAgo).toBe(0);
  });

  it('dedupes and caps the card', () => {
    const picks = rankNewMembers({
      members: [member({ id: 'a' }), member({ id: 'a' }),
        member({ id: 'b' }), member({ id: 'c' }), member({ id: 'd' })],
      myId: null, myInterests: [], myCity: '', now: NOW,
    });
    expect(picks).toHaveLength(3);
  });
});

describe('newMemberCardDismissed', () => {
  it('holds for seven days then expires', () => {
    expect(newMemberCardDismissed(null, NOW)).toBe(false);
    expect(newMemberCardDismissed('not-a-date', NOW)).toBe(false);
    expect(newMemberCardDismissed('2026-12-10T09:00:00Z', NOW)).toBe(true);
    expect(newMemberCardDismissed('2026-12-09T09:00:00Z', NOW)).toBe(false);
  });
});

function candidate(
  overrides: Partial<EmptyRecCandidate>,
): EmptyRecCandidate {
  return {
    kind: 'meetup', id: 'e1', title: 'Morning run', topic: 'Running',
    region: 'Seoul Han River', startsAt: '2026-12-20T09:00:00Z',
    popularity: 3, ...overrides,
  };
}

describe('emptyResultRecommendations', () => {
  it('prefers same topic and region with reasons', () => {
    const picks = emptyResultRecommendations({
      candidates: [
        candidate({ id: 'far', topic: 'Books', region: 'Busan',
          startsAt: '2027-01-20T09:00:00Z', popularity: 0 }),
        candidate({ id: 'close' }),
        candidate({ id: 'group', kind: 'group', title: 'Runners',
          startsAt: null, popularity: 40 }),
      ],
      query: '', topics: ['Running'], region: 'Seoul', now: NOW,
    });
    expect(picks.map((pick) => pick.id)).toEqual(['close', 'group']);
    expect(picks[0].reasons).toContain('topic');
    expect(picks[0].reasons).toContain('region');
    expect(picks[0].reasons).toContain('soon');
  });

  it('matches query tokens against titles', () => {
    const picks = emptyResultRecommendations({
      candidates: [
        candidate({ id: 'hit', title: 'Sunrise yoga club', topic: 'Fitness',
          region: '', startsAt: '2027-02-01T09:00:00Z', popularity: 0 }),
        candidate({ id: 'miss', title: 'Book night', topic: 'Books',
          region: '', startsAt: '2027-02-01T09:00:00Z', popularity: 0 }),
      ],
      query: 'yoga', topics: [], region: '', now: NOW,
    });
    expect(picks.map((pick) => pick.id)).toEqual(['hit']);
  });

  it('excludes sample, seed, closed, and past rows', () => {
    const picks = emptyResultRecommendations({
      candidates: [
        candidate({ id: 'sample', sample: true }),
        candidate({ id: 'seed', seed: true }),
        candidate({ id: 'closed', closed: true }),
        candidate({ id: 'past', startsAt: '2026-12-15T09:00:00Z' }),
        candidate({ id: 'ok' }),
      ],
      query: '', topics: ['Running'], region: '', now: NOW,
    });
    expect(picks.map((pick) => pick.id)).toEqual(['ok']);
  });

  it('drops reasonless fallbacks', () => {
    const picks = emptyResultRecommendations({
      candidates: [candidate({
        id: 'noise', topic: 'Books', region: 'Busan',
        startsAt: '2027-03-01T09:00:00Z', popularity: 1,
      })],
      query: 'zzz', topics: [], region: '', now: NOW,
    });
    expect(picks).toEqual([]);
  });
});

function item(overrides: Partial<ScheduleConflictItem>): ScheduleConflictItem {
  return {
    kind: 'meetup', id: 'a', title: 'Run',
    at: '2026-12-20T09:00:00Z', detail: 'Seoul', ...overrides,
  };
}

describe('detectScheduleConflicts', () => {
  it('flags same-start and tight pairs within two hours', () => {
    const conflicts = detectScheduleConflicts([
      item({ id: 'a' }),
      item({ id: 'b', title: 'Brunch', at: '2026-12-20T09:00:00Z' }),
      item({ id: 'c', title: 'Gallery', at: '2026-12-20T10:30:00Z' }),
      item({ id: 'd', title: 'Dinner', at: '2026-12-20T19:00:00Z' }),
    ]);
    expect(conflicts).toHaveLength(3);
    expect(conflicts[0].severity).toBe('overlap');
    expect(conflicts[0].gapMinutes).toBe(0);
    expect(conflicts[1].severity).toBe('tight');
    expect(conflicts[1].gapMinutes).toBe(90);
  });

  it('ignores waitlisted meetups and challenge deadlines', () => {
    const conflicts = detectScheduleConflicts([
      item({ id: 'a' }),
      item({ id: 'b', detail: 'waitlisted' }),
      item({ id: 'c', kind: 'challenge', detail: 'check-in-pending' }),
    ]);
    expect(conflicts).toEqual([]);
  });

  it('treats exactly two hours as a conflict, beyond as fine', () => {
    expect(detectScheduleConflicts([
      item({ id: 'a' }),
      item({ id: 'b', at: '2026-12-20T11:00:00Z' }),
    ])).toHaveLength(1);
    expect(detectScheduleConflicts([
      item({ id: 'a' }),
      item({ id: 'b', at: '2026-12-20T11:01:00Z' }),
    ])).toEqual([]);
  });
});

describe('summarizeBatch41AdminMetrics', () => {
  it('counts new members, supply, and conflicts', () => {
    const metrics = summarizeBatch41AdminMetrics({
      profiles: [
        { createdAt: '2026-12-15T09:00:00Z', visibility: 'public',
          interestCount: 2 },
        { createdAt: '2026-12-10T09:00:00Z', visibility: 'private',
          interestCount: 0 },
        { createdAt: '2026-11-01T09:00:00Z', visibility: 'public',
          interestCount: 3 },
      ],
      supply: { meetupsUpcoming: 5, challengesOpen: 2, groupsActive: 7 },
      goingRsvps: [
        { userId: 'u1', startsAt: '2026-12-20T09:00:00Z' },
        { userId: 'u1', startsAt: '2026-12-20T10:00:00Z' },
        { userId: 'u2', startsAt: '2027-01-20T09:00:00Z' },
        { userId: 'u2', startsAt: '2027-01-20T09:30:00Z' },
        { userId: 'u3', startsAt: '2026-12-21T09:00:00Z' },
        { userId: 'u1', startsAt: '2026-12-01T09:00:00Z' },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      newMembers14d: 2,
      newPublicMembers14d: 1,
      newMembersWithInterests14d: 1,
      emptyRecMeetupsUpcoming: 5,
      emptyRecChallengesOpen: 2,
      emptyRecGroupsActive: 7,
      scheduleConflictMembers: 2,
      scheduleConflictPairs: 2,
      scheduleConflicts7d: 1,
    });
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch41AdminMetrics({
      profiles: null,
      supply: { meetupsUpcoming: null, challengesOpen: 0, groupsActive: null },
      goingRsvps: null,
      now: NOW,
    });
    expect(metrics.newMembers14d).toBeNull();
    expect(metrics.emptyRecMeetupsUpcoming).toBeNull();
    expect(metrics.emptyRecChallengesOpen).toBe(0);
    expect(metrics.scheduleConflictPairs).toBeNull();
  });
});
