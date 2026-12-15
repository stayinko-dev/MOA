import { describe, expect, it } from 'vitest';
import {
  buildInterestDigest, buildRegionCards, buildWeekStrip,
  summarizeBatch33AdminMetrics, summarizeRegionCards,
  type WeekMeetup,
} from './batch33Tools';

// Wednesday 2026-12-16, local noon.
const NOW = new Date(2026, 11, 16, 12, 0, 0);
const at = (dayOffset: number, hour = 18) => {
  const date = new Date(2026, 11, 16 + dayOffset, hour, 0, 0);
  return date.toISOString();
};
const meetup = (partial: Partial<WeekMeetup>): WeekMeetup => ({
  id: 'm1', title: 'Meetup', topic: 'Books', startsAt: at(0),
  location: '서울 연남', goingCount: 3, mine: false,
  rsvpedByMe: false, ...partial,
});

describe('batch 33 week strip', () => {
  it('builds seven local days from today and buckets meetups', () => {
    const strip = buildWeekStrip([
      meetup({ id: 'today', startsAt: at(0, 19), rsvpedByMe: true }),
      meetup({ id: 'fri', startsAt: at(2), mine: true }),
      meetup({ id: 'fri2', startsAt: at(2, 10) }),
      meetup({ id: 'next-week', startsAt: at(7) }),
      meetup({ id: 'past', startsAt: at(-1) }),
      meetup({ id: 'broken', startsAt: 'not-a-date' }),
    ], NOW);
    expect(strip.days).toHaveLength(7);
    expect(strip.days[0]).toMatchObject({
      dateKey: '2026-12-16', isToday: true, myCount: 1,
    });
    expect(strip.days[2].meetups.map((m) => m.id))
      .toEqual(['fri2', 'fri']);
    expect(strip.totalReal).toBe(3);
    expect(strip.busyDays).toBe(2);
    expect(strip.myTotal).toBe(2);
    expect(strip.hasSample).toBe(false);
  });

  it('labels samples without counting them as real plans', () => {
    const strip = buildWeekStrip([
      meetup({ id: 'sample', sample: true, rsvpedByMe: true }),
      meetup({ id: 'seed', seed: true, startsAt: at(1) }),
    ], NOW);
    expect(strip.hasSample).toBe(true);
    expect(strip.totalReal).toBe(0);
    expect(strip.myTotal).toBe(0);
    expect(strip.days[0].meetups).toHaveLength(1);
  });

  it('handles null meetups as a quiet week', () => {
    const strip = buildWeekStrip(null, NOW);
    expect(strip.days).toHaveLength(7);
    expect(strip.totalReal).toBe(0);
  });
});

describe('batch 33 region cards', () => {
  const regionMeetup = (partial: Record<string, unknown>) => ({
    id: 'm', title: 'Meetup', topic: 'Books', startsAt: at(1),
    region: '서울', goingCount: 2, priceKrw: 0, ...partial,
  });

  it('aggregates counts, topics, and the next meetup per region', () => {
    const cards = buildRegionCards({
      meetups: [
        regionMeetup({ id: 'a', startsAt: at(3), topic: 'Running', priceKrw: 5000 }),
        regionMeetup({ id: 'b', startsAt: at(1), goingCount: 5 }),
        regionMeetup({ id: 'c', startsAt: at(20) }),
        regionMeetup({ id: 'past', startsAt: at(-1) }),
        regionMeetup({ id: 'nowhere', region: null }),
        regionMeetup({ id: 'busan', region: '부산', startsAt: at(2) }),
      ],
      now: NOW,
    });
    expect(cards.map((card) => card.region)).toEqual(['서울', '부산']);
    expect(cards[0]).toMatchObject({
      meetupCount: 3, thisWeekCount: 2, goingTotal: 9, freeCount: 2,
    });
    expect(cards[0].nextMeetup?.id).toBe('b');
    expect(cards[0].topTopics).toEqual([
      { topic: 'Books', count: 2 }, { topic: 'Running', count: 1 },
    ]);
    expect(summarizeRegionCards(cards)).toEqual({
      regions: 2, meetups: 4, thisWeek: 3,
    });
  });

  it('pins my region and favorites before busier regions', () => {
    const cards = buildRegionCards({
      meetups: [
        regionMeetup({ id: 's1' }), regionMeetup({ id: 's2' }),
        regionMeetup({ id: 'b1', region: '부산' }),
        regionMeetup({ id: 'j1', region: '제주' }),
      ],
      favoriteRegions: ['제주'],
      myRegion: '부산',
      now: NOW,
    });
    expect(cards.map((card) => card.region))
      .toEqual(['부산', '제주', '서울']);
    expect(cards[0].mine).toBe(true);
    expect(cards[1].favorite).toBe(true);
  });
});

describe('batch 33 interest digest', () => {
  it('counts only real movement inside declared interests', () => {
    const digest = buildInterestDigest({
      interests: ['Books', 'Running', 'Books', ' '],
      posts: [
        { id: 'p1', topics: ['Books'], createdAt: at(-2), likeCount: 3, commentCount: 1 },
        { id: 'p2', topics: ['Books', 'Running'], createdAt: at(-1), likeCount: 0, commentCount: 2 },
        { id: 'old', topics: ['Books'], createdAt: at(-9), likeCount: 9, commentCount: 9 },
        { id: 'sample', topics: ['Running'], createdAt: at(-1), likeCount: 5, commentCount: 5, sample: true },
        { id: 'scheduled', topics: ['Running'], createdAt: at(-1), likeCount: 5, commentCount: 5, scheduledAt: at(1) },
      ],
      meetups: [
        { id: 'm1', topic: 'Books', startsAt: at(2) },
        { id: 'm2', topic: 'Books', startsAt: at(-1) },
        { id: 'm3', topic: 'Running', startsAt: at(1), seed: true },
      ],
      challenges: [
        { id: 'c1', topic: 'Running', startsOn: '2026-12-14', endsOn: '2026-12-20' },
        { id: 'c2', topic: 'Books', startsOn: '2026-12-01', endsOn: '2026-12-10' },
      ],
      groups: [
        { id: 'g1', topic: 'Books', createdAt: at(-3) },
        { id: 'g2', topic: 'Books', createdAt: at(-2), status: 'archived' },
      ],
      now: NOW,
    });
    expect(digest.rows).toHaveLength(2);
    expect(digest.rows[0]).toMatchObject({
      interest: 'Books', newPosts: 2, reactions: 6,
      upcomingMeetups: 1, activeChallenges: 0, newGroups: 1,
      quiet: false,
    });
    expect(digest.rows[1]).toMatchObject({
      interest: 'Running', newPosts: 1, reactions: 2,
      upcomingMeetups: 0, activeChallenges: 1, quiet: false,
    });
    expect(digest.activeInterests).toBe(2);
    expect(digest.quiet).toBe(false);
  });

  it('reports a quiet digest honestly', () => {
    const digest = buildInterestDigest({
      interests: ['Cooking'], posts: [], meetups: [],
      challenges: [], groups: [], now: NOW,
    });
    expect(digest.quiet).toBe(true);
    expect(digest.rows[0].quiet).toBe(true);
  });
});

describe('batch 33 admin metrics', () => {
  it('aggregates week, region, and digest supply counts', () => {
    const metrics = summarizeBatch33AdminMetrics({
      upcomingEvents: [
        { startsAt: at(0, 19), region: '서울', goingCount: 4 },
        { startsAt: at(2), region: '서울', goingCount: 2 },
        { startsAt: at(20), region: '부산', goingCount: 9 },
        { startsAt: at(1), region: null, goingCount: 1 },
      ],
      profileInterests: [
        ['Books', 'Running', 'Cooking'],
        ['Books'],
        [],
        [' Books ', 'Books'],
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      weekStripMeetups7d: 3,
      weekStripBusyDays7d: 3,
      weekStripGoing7d: 7,
      regionCardsActive: 2,
      regionCardsLocatedUpcoming: 3,
      regionCardsLargest: 2,
      digestMembersWithInterests: 3,
      digestMembers3PlusInterests: 1,
      digestDistinctInterests: 3,
    });
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    const metrics = summarizeBatch33AdminMetrics({
      upcomingEvents: null, profileInterests: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
