import { describe, expect, it } from 'vitest';
import {
  normalizePrimaryInterest, orderedInterests, profileCompleteness,
  shapeFollowList, sortChallengeActivity, sortMeetupActivity,
  summarizeProfileCompleteness,
} from './profileUnit';

const full = {
  avatarPath: 'u1/avatar.jpg',
  displayName: 'Mina',
  bio: 'Books and running',
  city: 'Seoul',
  interests: ['Books', 'Running'],
  primaryInterest: 'Running',
};

describe('profileCompleteness', () => {
  it('is 100% only when every item is present', () => {
    const result = profileCompleteness(full);
    expect(result.percent).toBe(100);
    expect(result.complete).toBe(true);
    expect(result.missing).toEqual([]);
  });

  it('lists missing items for an empty profile', () => {
    const result = profileCompleteness({
      displayName: '', bio: ' ', city: '', interests: [], primaryInterest: null,
    });
    expect(result.percent).toBe(0);
    expect(result.missing).toEqual([
      'photo', 'displayName', 'bio', 'city', 'interests', 'primaryInterest',
    ]);
  });

  it('does not count a featured interest outside the chosen interests', () => {
    const result = profileCompleteness({ ...full, primaryInterest: 'Cooking' });
    expect(result.complete).toBe(false);
    expect(result.missing).toEqual(['primaryInterest']);
    expect(result.percent).toBe(83);
  });
});

describe('primary interest helpers', () => {
  it('normalizes stale featured interests to null', () => {
    expect(normalizePrimaryInterest('Cooking', ['Books'])).toBeNull();
    expect(normalizePrimaryInterest(null, ['Books'])).toBeNull();
    expect(normalizePrimaryInterest(' Books ', ['Books'])).toBe('Books');
  });

  it('orders the featured interest first without duplicates', () => {
    expect(orderedInterests(['Books', 'Running', 'Books'], 'Running'))
      .toEqual(['Running', 'Books']);
    expect(orderedInterests(['Books'], 'Cooking')).toEqual(['Books']);
  });
});

describe('shapeFollowList', () => {
  it('dedupes and drops invisible rows', () => {
    const entry = {
      id: 'u1', username: 'mina', displayName: 'Mina', avatarUrl: null,
      primaryInterest: null, following: false, isMe: false,
    };
    expect(shapeFollowList([entry, null, entry, undefined])).toEqual([entry]);
  });
});

describe('activity sorting', () => {
  it('puts upcoming meetups first, deduped', () => {
    const now = new Date('2026-12-15T00:00:00Z');
    const items = [
      { id: 'past', title: 'Past', startsAt: '2026-12-01T10:00:00Z', location: '', role: 'going' as const },
      { id: 'soon', title: 'Soon', startsAt: '2026-12-20T10:00:00Z', location: '', role: 'host' as const },
      { id: 'soon', title: 'Soon dup', startsAt: '2026-12-20T10:00:00Z', location: '', role: 'going' as const },
      { id: 'later', title: 'Later', startsAt: '2026-12-28T10:00:00Z', location: '', role: 'going' as const },
    ];
    expect(sortMeetupActivity(items, now).map((i) => i.id))
      .toEqual(['soon', 'later', 'past']);
  });

  it('puts running challenges before finished ones', () => {
    const items = [
      { id: 'done', title: 'Done', topic: 'Books', startsOn: '2026-11-01', endsOn: '2026-11-30', role: 'participant' as const },
      { id: 'live', title: 'Live', topic: 'Running', startsOn: '2026-12-01', endsOn: '2026-12-31', role: 'creator' as const },
    ];
    expect(sortChallengeActivity(items, '2026-12-15').map((i) => i.id))
      .toEqual(['live', 'done']);
  });
});

describe('summarizeProfileCompleteness', () => {
  it('averages percent and counts complete / featured profiles', () => {
    const summary = summarizeProfileCompleteness([
      full,
      { displayName: '', bio: '', city: '', interests: [], primaryInterest: null },
    ]);
    expect(summary).toEqual({ complete: 1, averagePercent: 50, withPrimary: 1 });
  });

  it('keeps the average preparing with no rows', () => {
    expect(summarizeProfileCompleteness([]))
      .toEqual({ complete: 0, averagePercent: null, withPrimary: 0 });
  });
});
