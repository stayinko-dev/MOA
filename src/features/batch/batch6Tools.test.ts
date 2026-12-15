import { describe, expect, it } from 'vitest';
import {
  MAX_CUSTOM_CHECKLIST_ITEMS, addCustomChecklistItem,
  challengeReminder, checklistProgress, countNewGroupPosts,
  initializeGroupSeen, markGroupSeen, parseGroupSeen,
  parseHostChecklist, removeCustomChecklistItem,
  serializeGroupSeen, serializeHostChecklist,
  summarizeBatch6AdminMetrics, toggleChecklistItem,
  totalNewGroupPosts,
} from './batch6Tools';
import type { Challenge } from '../challenges/challengesApi';

const NOW = new Date(2026, 11, 16, 12, 0, 0);

function challenge(overrides: Partial<Challenge>): Challenge {
  return {
    id: 'ch1', createdBy: 'other', title: 'Run', description: '',
    topic: 'Running', dailyGoal: '3km', coverUrl: null,
    startsOn: '2026-12-01', endsOn: '2026-12-31', totalDays: 31,
    phase: 'active', participantCount: 5, joined: true, mine: false,
    myCheckinCount: 4, myProgress: 0.5, myStreak: 3,
    checkedInToday: false, completedByMe: false,
    ...overrides,
  };
}

describe('host prep checklist', () => {
  it('round-trips through device storage and drops unknown ids', () => {
    const state = {
      done: ['venue', 'bogus', 'custom-1'],
      custom: [{ id: 'custom-1', label: 'Name tags' }],
    };
    expect(parseHostChecklist(serializeHostChecklist(state))).toEqual({
      done: ['venue', 'custom-1'],
      custom: [{ id: 'custom-1', label: 'Name tags' }],
    });
    expect(parseHostChecklist('not json')).toEqual({ done: [], custom: [] });
    expect(parseHostChecklist(null)).toEqual({ done: [], custom: [] });
  });

  it('toggles known items only and reports progress', () => {
    let state = parseHostChecklist(null);
    state = toggleChecklistItem(state, 'venue');
    state = toggleChecklistItem(state, 'nope');
    expect(state.done).toEqual(['venue']);
    expect(checklistProgress(state)).toEqual({
      done: 1, total: 5, percent: 20, allDone: false,
    });
    state = toggleChecklistItem(state, 'venue');
    expect(state.done).toEqual([]);
  });

  it('adds custom items with caps and removes them with their done mark', () => {
    let state = parseHostChecklist(null);
    const added = addCustomChecklistItem(state, 'c1', '  Name tags  ');
    expect(added.changed).toBe(true);
    state = toggleChecklistItem(added.state, 'c1');
    expect(checklistProgress(state).total).toBe(6);
    // Duplicate label and blank labels are refused.
    expect(addCustomChecklistItem(state, 'c2', 'Name tags').changed)
      .toBe(false);
    expect(addCustomChecklistItem(state, 'c2', '   ').changed).toBe(false);
    const removed = removeCustomChecklistItem(state, 'c1');
    expect(removed).toEqual({ done: [], custom: [] });
    // Full list refuses more.
    let full = parseHostChecklist(null);
    for (let i = 0; i < MAX_CUSTOM_CHECKLIST_ITEMS; i += 1) {
      full = addCustomChecklistItem(full, `c${i}`, `Item ${i}`).state;
    }
    expect(addCustomChecklistItem(full, 'cx', 'Extra').changed).toBe(false);
  });
});

describe('challenge check-in reminder', () => {
  it('lists joined active challenges missing today, streak first', () => {
    const reminder = challengeReminder([
      challenge({ id: 'done', checkedInToday: true }),
      challenge({ id: 'low', myStreak: 1 }),
      challenge({ id: 'high', myStreak: 9 }),
      challenge({ id: 'seed', seed: true, myStreak: 99 }),
      challenge({ id: 'ended', phase: 'ended', myStreak: 99 }),
      challenge({ id: 'not-joined', joined: false, myStreak: 99 }),
      challenge({ id: 'mine', mine: true, joined: false, myStreak: 5 }),
    ]);
    expect(reminder.pending.map((c) => c.id)).toEqual(['high', 'mine', 'low']);
    expect(reminder.activeTotal).toBe(4);
    expect(reminder.doneToday).toBe(1);
    expect(reminder.allDone).toBe(false);
  });

  it('reports all done only when an active challenge exists', () => {
    expect(challengeReminder([
      challenge({ checkedInToday: true }),
    ]).allDone).toBe(true);
    expect(challengeReminder([]).allDone).toBe(false);
    expect(challengeReminder([]).activeTotal).toBe(0);
  });
});

describe('group new-post badge', () => {
  it('baselines first sight and counts only newer posts by others', () => {
    const seen = initializeGroupSeen({}, ['g1', 'g2'], NOW);
    expect(seen.g1).toBe(NOW.toISOString());
    // Existing entries are not reset.
    expect(initializeGroupSeen(seen, ['g1'], new Date(NOW.getTime() + 1000)))
      .toEqual(seen);
    const later = new Date(NOW.getTime() + 3600_000).toISOString();
    const counts = countNewGroupPosts({
      rows: [
        { communityId: 'g1', authorId: 'other', createdAt: later },
        { communityId: 'g1', authorId: 'me', createdAt: later },
        { communityId: 'g1', authorId: 'other', createdAt: NOW.toISOString() },
        { communityId: 'g2', authorId: 'other', createdAt: later },
        { communityId: 'gx', authorId: 'other', createdAt: later },
      ],
      seen,
      myId: 'me',
      groupIds: ['g1', 'g2'],
    });
    expect(counts).toEqual({ g1: 1, g2: 1 });
    expect(totalNewGroupPosts(counts)).toBe(2);
  });

  it('opening a group clears its count and the map round-trips', () => {
    const seen = markGroupSeen(
      { g1: NOW.toISOString() }, 'g1', new Date(NOW.getTime() + 7200_000),
    );
    expect(parseGroupSeen(serializeGroupSeen(seen))).toEqual(seen);
    expect(parseGroupSeen('{"g1":"nope","g2":3}')).toEqual({});
    const counts = countNewGroupPosts({
      rows: [{
        communityId: 'g1', authorId: 'other',
        createdAt: new Date(NOW.getTime() + 3600_000).toISOString(),
      }],
      seen,
      myId: 'me',
      groupIds: ['g1'],
    });
    expect(counts).toEqual({});
  });
});

describe('batch6 admin metrics', () => {
  it('aggregates host supply, pending check-ins, and board activity', () => {
    const metrics = summarizeBatch6AdminMetrics({
      events: [
        { startsAt: new Date(2026, 11, 18, 10).toISOString(), createdBy: 'h1' },
        { startsAt: new Date(2026, 11, 20, 10).toISOString(), createdBy: 'h1' },
        { startsAt: new Date(2027, 0, 10, 10).toISOString(), createdBy: 'h2' },
        { startsAt: new Date(2026, 11, 10, 10).toISOString(), createdBy: 'h3' },
      ],
      challenges: [
        { id: 'c1', startsOn: '2026-12-01', endsOn: '2026-12-31' },
        { id: 'c2', startsOn: '2026-11-01', endsOn: '2026-11-30' },
      ],
      participants: [
        { challengeId: 'c1', userId: 'u1' },
        { challengeId: 'c1', userId: 'u2' },
        { challengeId: 'c1', userId: 'u3' },
        { challengeId: 'c2', userId: 'u4' },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'u1', checkinDate: '2026-12-16' },
        { challengeId: 'c1', userId: 'u2', checkinDate: '2026-12-15' },
      ],
      boardPosts: [
        { communityId: 'g1', authorId: 'u1', createdAt: new Date(2026, 11, 15).toISOString() },
        { communityId: 'g1', authorId: 'u2', createdAt: new Date(2026, 11, 14).toISOString() },
        { communityId: 'g2', authorId: 'u1', createdAt: new Date(2026, 11, 1).toISOString() },
      ],
      today: '2026-12-16',
      now: NOW,
    });
    expect(metrics).toEqual({
      hostUpcomingMeetups7d: 2,
      hostActiveHosts7d: 1,
      challengePendingMembersToday: 2,
      challengeCheckinRateToday: 33,
      groupBoardPosts7d: 2,
      groupBoardActiveGroups7d: 1,
      groupBoardAuthors7d: 2,
    });
  });

  it('keeps unreadable inputs null and rate null with no participants', () => {
    const metrics = summarizeBatch6AdminMetrics({
      events: null,
      challenges: [{ id: 'c1', startsOn: '2026-12-01', endsOn: '2026-12-31' }],
      participants: [],
      checkins: [],
      boardPosts: null,
      today: '2026-12-16',
      now: NOW,
    });
    expect(metrics.hostUpcomingMeetups7d).toBeNull();
    expect(metrics.groupBoardPosts7d).toBeNull();
    expect(metrics.challengePendingMembersToday).toBe(0);
    expect(metrics.challengeCheckinRateToday).toBeNull();
  });
});
