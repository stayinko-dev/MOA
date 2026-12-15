import { describe, expect, it } from 'vitest';
import { buildReminders, daysAway } from './activitiesApi';
import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';

function meetup(overrides: Partial<Meetup>): Meetup {
  return {
    id: 'm1', communityId: 'c1', communityName: 'Readers', topic: 'Books',
    title: 'Reading', description: '', startsAt: '2026-12-20T10:00:00',
    timezone: 'Asia/Seoul', location: null, capacity: null, priceKrw: 0, goingCount: 1, waitlistCount: 0, waitlistedByMe: false,
    rsvpedByMe: true, mine: false, member: true, joinPolicy: 'open',
    visibility: 'public', coverUrl: null, myRole: 'member',
    myStatus: 'active', past: false, sample: false, ...overrides,
  };
}

function challenge(overrides: Partial<Challenge>): Challenge {
  return {
    id: 'ch1', createdBy: 'u2', title: 'Read daily', description: '',
    topic: 'Books', dailyGoal: '10 pages', coverUrl: null,
    startsOn: '2026-12-10', endsOn: '2026-12-20', totalDays: 11,
    phase: 'active', participantCount: 3, joined: true, mine: false,
    myCheckinCount: 2, myProgress: 18, myStreak: 2,
    checkedInToday: false, completedByMe: false, ...overrides,
  };
}

describe('daysAway', () => {
  it('counts calendar days, not 24-hour spans', () => {
    const now = new Date('2026-12-14T23:30:00');
    expect(daysAway('2026-12-14T09:00:00', now)).toBe(0);
    expect(daysAway('2026-12-15T01:00:00', now)).toBe(1);
    expect(daysAway('2026-12-13T09:00:00', now)).toBe(-1);
  });
});

describe('buildReminders', () => {
  const now = new Date('2026-12-14T09:00:00');

  it('reminds about meetups within 7 days and unchecked challenges', () => {
    const reminders = buildReminders(
      [
        meetup({ id: 'soon', startsAt: '2026-12-15T10:00:00' }),
        meetup({ id: 'far', startsAt: '2026-12-30T10:00:00' }),
      ],
      [challenge({})],
      now,
    );
    expect(reminders.map((r) => r.id)).toEqual(['challenge-ch1', 'meetup-soon']);
    expect(reminders[1].daysAway).toBe(1);
  });

  it('drops the challenge reminder once checked in today', () => {
    const reminders = buildReminders(
      [], [challenge({ checkedInToday: true })], now,
    );
    expect(reminders).toEqual([]);
  });
});
