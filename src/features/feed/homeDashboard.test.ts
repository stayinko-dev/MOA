import { describe, expect, it } from 'vitest';
import { recommendMeetups, popularChallenges } from './homeDashboard';
import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';

const meetup = (patch: Partial<Meetup>): Meetup => ({
  id: 'm', communityId: 'c', communityName: 'C', topic: 'Books', title: 'T',
  description: '', startsAt: '2026-12-20T10:00:00.000Z', timezone: 'Asia/Seoul',
  location: null, capacity: null, priceKrw: 0, goingCount: 0, waitlistCount: 0, waitlistedByMe: false, rsvpedByMe: false,
  mine: false, member: true, joinPolicy: 'open', visibility: 'public',
  coverUrl: null, myRole: null, myStatus: null, past: false, sample: false,
  ...patch,
});

const challenge = (patch: Partial<Challenge>): Challenge => ({
  id: 'c', createdBy: 'u', title: 'T', description: '', topic: 'Running',
  dailyGoal: '', coverUrl: null, startsOn: '2026-12-15', endsOn: '2026-12-28',
  totalDays: 14, phase: 'active', participantCount: 0, joined: false,
  mine: false, myCheckinCount: 0, myProgress: 0, myStreak: 0,
  checkedInToday: false, completedByMe: false, ...patch,
});

describe('home dashboard ordering', () => {
  it('puts interest and region matches before popularity, skips past', () => {
    const result = recommendMeetups([
      meetup({ id: 'popular', topic: 'Movies', goingCount: 50 }),
      meetup({ id: 'interest', topic: 'Running', goingCount: 1 }),
      meetup({ id: 'past', topic: 'Running', past: true, goingCount: 99 }),
    ], ['Running'], 'Seoul');
    expect(result.map((m) => m.id)).toEqual(['interest', 'popular']);
  });

  it('returns empty for empty input (section empty state)', () => {
    expect(recommendMeetups([], [], '')).toEqual([]);
    expect(popularChallenges([])).toEqual([]);
  });

  it('sorts challenges by participants and drops ended', () => {
    const result = popularChallenges([
      challenge({ id: 'small', participantCount: 2 }),
      challenge({ id: 'big', participantCount: 20 }),
      challenge({ id: 'ended', participantCount: 99, phase: 'ended' }),
    ]);
    expect(result.map((c) => c.id)).toEqual(['big', 'small']);
  });
});

import {
  meetupRecommendationReasons, challengeRecommendationReasons,
} from './homeDashboard';

describe('recommendation reasons', () => {
  it('derives meetup reasons from interest and city only', () => {
    expect(meetupRecommendationReasons(
      meetup({ topic: 'Running', location: 'Seoul, Yeouido' }),
      ['Running', 'Cafes'], 'Seoul',
    )).toEqual([
      { kind: 'interest', topic: 'Running' },
      { kind: 'same-area', city: 'Seoul' },
    ]);
    expect(meetupRecommendationReasons(
      meetup({ topic: 'Movies', location: 'Busan' }), ['Running'], 'Seoul',
    )).toEqual([]);
  });

  it('derives challenge reasons and ranks interest matches first', () => {
    expect(challengeRecommendationReasons(
      challenge({ topic: 'Running' }), ['Running'],
    )).toEqual([{ kind: 'interest', topic: 'Running' }]);
    const result = popularChallenges([
      challenge({ id: 'popular', topic: 'Movies', participantCount: 50 }),
      challenge({ id: 'interest', topic: 'Running', participantCount: 1 }),
    ], ['Running']);
    expect(result.map((c) => c.id)).toEqual(['interest', 'popular']);
  });
});
