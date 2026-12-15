import { describe, expect, it } from 'vitest';
import {
  buildRulesAnnouncement, buildSuppliesAnnouncement, latestRules,
  latestSupplies, normalizeRuleLines, normalizeSupplyItems,
  parseRulesAnnouncement, parseSuppliesAnnouncement, parseTickedItems,
  summarizeBatch31AdminMetrics, weatherGuidance,
} from './batch31Tools';

const NOW = new Date('2026-12-16T09:00:00+09:00');

describe('weatherGuidance', () => {
  it('links out for a place and never invents a forecast', () => {
    const guide = weatherGuidance({
      startsAt: '2026-12-17T10:00:00+09:00',
      location: '여의도 한강공원',
      now: NOW,
    });
    expect(guide.tier).toBe('soon');
    expect(guide.links.map((link) => link.key))
      .toEqual(['naver', 'google', 'kma']);
    expect(guide.links[0].url).toContain(encodeURIComponent('여의도 한강공원 날씨'));
  });

  it('has no links without a place or for past meetups', () => {
    expect(weatherGuidance({
      startsAt: '2026-12-20T10:00:00+09:00', location: '  ', now: NOW,
    }).links).toEqual([]);
    const past = weatherGuidance({
      startsAt: '2026-12-15T10:00:00+09:00', location: '서울', now: NOW,
    });
    expect(past.tier).toBe('past');
    expect(past.links).toEqual([]);
  });

  it('tiers by distance', () => {
    const tier = (startsAt: string) =>
      weatherGuidance({ startsAt, location: '서울', now: NOW }).tier;
    expect(tier('2026-12-16T18:00:00+09:00')).toBe('today');
    expect(tier('2026-12-21T10:00:00+09:00')).toBe('week');
    expect(tier('2027-01-10T10:00:00+09:00')).toBe('far');
  });
});

describe('supplies', () => {
  it('normalizes, dedupes and caps items', () => {
    expect(normalizeSupplyItems([' 물 ', '물', '', '돗자리']))
      .toEqual(['물', '돗자리']);
    expect(normalizeSupplyItems(
      Array.from({ length: 30 }, (_, i) => `item${i}`))).toHaveLength(20);
  });

  it('builds and parses a marked announcement round-trip', () => {
    const body = buildSuppliesAnnouncement('준비물', ['물', '돗자리']);
    expect(body).toContain('#MOASupplies');
    expect(parseSuppliesAnnouncement(body ?? '')).toEqual(['물', '돗자리']);
    expect(buildSuppliesAnnouncement('준비물', [])).toBeNull();
    expect(parseSuppliesAnnouncement('- 물\n공지예요')).toBeNull();
  });

  it('picks the newest supplies post and parses device ticks', () => {
    const latest = latestSupplies([
      { body: buildSuppliesAnnouncement('준비물', ['물']) ?? '', createdAt: '2026-12-10T00:00:00Z' },
      { body: '일반 공지', createdAt: '2026-12-15T00:00:00Z' },
      { body: buildSuppliesAnnouncement('준비물', ['우산']) ?? '', createdAt: '2026-12-14T00:00:00Z' },
    ]);
    expect(latest?.items).toEqual(['우산']);
    expect(latestSupplies(null)).toBeNull();
    expect(parseTickedItems('["물", 3, "물"]')).toEqual(['물']);
    expect(parseTickedItems('broken')).toEqual([]);
  });
});

describe('group rules', () => {
  it('builds and parses numbered rules round-trip', () => {
    const body = buildRulesAnnouncement('그룹 규칙', ['서로 존중해요', '노쇼는 미리 알려요']);
    expect(parseRulesAnnouncement(body ?? ''))
      .toEqual(['서로 존중해요', '노쇼는 미리 알려요']);
    expect(buildRulesAnnouncement('그룹 규칙', [' '])).toBeNull();
    expect(normalizeRuleLines(['a', 'A', 'b'])).toEqual(['a', 'b']);
  });

  it('picks the newest rules post', () => {
    const latest = latestRules([
      { body: buildRulesAnnouncement('규칙', ['옛 규칙']) ?? '', createdAt: '2026-11-01T00:00:00Z' },
      { body: buildRulesAnnouncement('규칙', ['새 규칙']) ?? '', createdAt: '2026-12-01T00:00:00Z' },
    ]);
    expect(latest?.lines).toEqual(['새 규칙']);
  });
});

describe('admin metrics', () => {
  it('counts weather-checkable meetups and marked announcements', () => {
    const metrics = summarizeBatch31AdminMetrics({
      upcomingEvents: [
        { startsAt: '2026-12-18T10:00:00+09:00', location: '서울' },
        { startsAt: '2027-01-20T10:00:00+09:00', location: '부산' },
        { startsAt: '2026-12-19T10:00:00+09:00', location: null },
        { startsAt: '2026-12-01T10:00:00+09:00', location: '서울' },
      ],
      recentPosts90d: [
        { communityId: 'a', body: '준비물\n- 물\n#MOASupplies' },
        { communityId: 'a', body: '규칙\n1. 존중\n#MOARules' },
        { communityId: 'b', body: '규칙\n1. 존중\n#MOARules' },
        { communityId: 'b', body: '일반 글' },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      weatherCheckableUpcoming: 2,
      weatherCheckableWithin7d: 1,
      upcomingWithoutPlace: 1,
      suppliesAnnouncements90d: 1,
      communitiesWithSupplies90d: 1,
      rulesAnnouncements90d: 2,
      communitiesWithRules90d: 2,
    });
  });

  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch31AdminMetrics({
      upcomingEvents: null, recentPosts90d: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
