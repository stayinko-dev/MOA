import { describe, expect, it } from 'vitest';
import type { Challenge } from '../challenges/challengesApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import {
  firstPicks, interestNudge, interestNudgeKey,
  summarizeAdminOnboardingMetrics,
} from './onboardingTools';

const meetup = (patch: Partial<Meetup>): Meetup => ({
  id: 'm1', communityId: 'c1', communityName: 'Readers', topic: 'Books',
  title: 'Reading', description: '', startsAt: '2026-12-20T10:00:00Z',
  timezone: 'Asia/Seoul', location: 'Seoul', capacity: null, priceKrw: 0,
  goingCount: 3, waitlistCount: 0, waitlistedByMe: false,
  rsvpedByMe: false, mine: false, member: false, joinPolicy: 'open',
  visibility: 'public', coverUrl: null, myRole: null, myStatus: null,
  past: false, sample: false, ...patch,
});

const group = (patch: Partial<Group>): Group => ({
  id: 'g1', name: 'Readers', description: '', topic: 'Books',
  coverUrl: null, joinPolicy: 'open', visibility: 'public',
  memberCount: null, upcomingCount: 1, pastCount: 0, nextStartsAt: null,
  member: false, mine: false, myRole: null, myStatus: null,
  sample: false, ...patch,
});

const challenge = (patch: Partial<Challenge>): Challenge => ({
  id: 'ch1', createdBy: 'u2', title: 'Read daily', description: '',
  topic: 'Books', dailyGoal: '10 pages', coverUrl: null,
  startsOn: '2026-12-16', endsOn: '2026-12-31', totalDays: 16,
  phase: 'active', participantCount: 5, joined: false, mine: false,
  myCheckinCount: 0, myProgress: 0, myStreak: 0, checkedInToday: false,
  completedByMe: false, ...patch,
});

describe('firstPicks', () => {
  it('picks one per kind only with a real reason', () => {
    const picks = firstPicks({
      meetups: [meetup({}), meetup({ id: 'm2', topic: 'Music', location: 'Busan' })],
      groups: [group({})],
      challenges: [challenge({})],
      interests: ['Books'], city: 'Seoul',
    });
    expect(picks.map((p) => p.kind)).toEqual(['meetup', 'group', 'challenge']);
    expect(picks[0].reasons).toContainEqual({ kind: 'interest', topic: 'Books' });
    expect(picks[0].reasons).toContainEqual({ kind: 'same-area', city: 'Seoul' });
  });

  it('never recommends sample, seed, joined, past, or reasonless rows', () => {
    const picks = firstPicks({
      meetups: [
        meetup({ id: 's', sample: true }),
        meetup({ id: 'seed', seed: true }),
        meetup({ id: 'past', past: true }),
        meetup({ id: 'joined', rsvpedByMe: true }),
        meetup({ id: 'none', topic: 'Music', location: 'Busan' }),
      ],
      groups: [group({ member: true }), group({ id: 'g2', topic: 'Music' })],
      challenges: [challenge({ seed: true }), challenge({ id: 'ch2', phase: 'ended' })],
      interests: ['Books'], city: 'Seoul',
    });
    expect(picks).toEqual([]);
  });

  it('uses own activity as a reason when no interest matches', () => {
    const picks = firstPicks({
      meetups: [], groups: [group({ topic: 'Music' })], challenges: [],
      interests: [], city: '',
      activityWeights: new Map([['Music', 2]]),
    });
    expect(picks).toHaveLength(1);
    expect(picks[0].reasons).toEqual([{ kind: 'activity', topic: 'Music' }]);
  });
});

describe('interestNudge', () => {
  const now = new Date('2026-12-15T00:00:00Z');
  it('nudges members with no interests, thin sets only pre-connection', () => {
    expect(interestNudge({ interestCount: 0, connected: true, dismissedAt: null, now }))
      .toBe('pick');
    expect(interestNudge({ interestCount: 2, connected: false, dismissedAt: null, now }))
      .toBe('add-more');
    expect(interestNudge({ interestCount: 2, connected: true, dismissedAt: null, now }))
      .toBeNull();
    expect(interestNudge({ interestCount: 5, connected: false, dismissedAt: null, now }))
      .toBeNull();
  });

  it('snoozes for a week after dismissal', () => {
    expect(interestNudge({
      interestCount: 0, connected: false,
      dismissedAt: '2026-12-14T00:00:00Z', now,
    })).toBeNull();
    expect(interestNudge({
      interestCount: 0, connected: false,
      dismissedAt: '2026-12-01T00:00:00Z', now,
    })).toBe('pick');
    expect(interestNudgeKey('u1')).toBe('moa-onboarding-nudge-u1');
  });
});

describe('summarizeAdminOnboardingMetrics', () => {
  it('counts setup, recent completion, and not-started members', () => {
    const metrics = summarizeAdminOnboardingMetrics([
      { interestCount: 3, hasCity: true, completedAt: '2026-12-14T00:00:00Z', skippedAt: null },
      { interestCount: 0, hasCity: false, completedAt: null, skippedAt: '2026-12-10T00:00:00Z' },
      { interestCount: 0, hasCity: false, completedAt: null, skippedAt: null },
      { interestCount: 1, hasCity: false, completedAt: '2026-11-01T00:00:00Z', skippedAt: null },
    ], new Date('2026-12-15T00:00:00Z'));
    expect(metrics).toEqual({
      withInterests: 2, withCity: 1, completed7d: 1, notStarted: 1,
    });
  });
});
