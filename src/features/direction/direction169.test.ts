import { describe, expect, it } from 'vitest';
import {
  directionCounts, helpMeetupReady, isKnowhowTopic, isLifeHelpTopic,
  priceBadge, sortByNeighborhood,
} from './direction169';

describe('batch169 direction', () => {
  it('classifies life help and know-how topics', () => {
    expect(isLifeHelpTopic('Hospital help')).toBe(true);
    expect(isLifeHelpTopic('Running')).toBe(false);
    expect(isKnowhowTopic('Ballet')).toBe(true);
    expect(isKnowhowTopic('Know-how')).toBe(true);
  });
  it('help meetup needs title, date and place', () => {
    expect(helpMeetupReady({ title: '병원 동행', when: '2026-12-25T10:00', place: '수원역' })).toBe(true);
    expect(helpMeetupReady({ title: '병원 동행', when: '', place: '수원역' })).toBe(false);
    expect(helpMeetupReady({ title: '병원 동행', when: '2026-12-25T10:00', place: '' })).toBe(false);
  });
  it('price badge is display only', () => {
    expect(priceBadge(0)).toBe('free');
    expect(priceBadge(10000)).toBe('paid');
  });
  it('neighborhood first, then soonest', () => {
    const items = [
      { location: 'Seoul Gangnam', startsAt: '2026-12-25' },
      { location: 'Suwon Yeongtong', startsAt: '2026-12-27' },
      { location: 'Suwon Paldal', startsAt: '2026-12-26' },
    ];
    expect(sortByNeighborhood(items, 'Suwon').map((i) => i.location))
      .toEqual(['Suwon Paldal', 'Suwon Yeongtong', 'Seoul Gangnam']);
  });
  it('admin counts keep unreadable data null', () => {
    const counts = directionCounts({
      topics: [['Hospital help'], ['Ballet'], null],
      prices: [0, 5000], notificationTypes: ['event_news', 'like'],
      helpedLikes: null,
    });
    expect(counts).toEqual({
      lifeHelp: 1, knowhow: 1, helped: null, free: 1, paid: 1, eventNews: 1,
    });
    expect(directionCounts({
      topics: null, prices: null, notificationTypes: null, helpedLikes: 3,
    }).lifeHelp).toBeNull();
  });
});
