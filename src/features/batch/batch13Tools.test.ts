import { describe, expect, it } from 'vitest';
import {
  DAILY_QUESTION_COUNT, dailyQuestionIndex, diffInterests,
  isQuestionAnswerBody, parseInterestSnapshot, questionAnswerDraft,
  serializeInterestSnapshot, summarizeBatch13AdminMetrics,
  summarizeRegionStats,
} from './batch13Tools';

describe('daily question', () => {
  it('is stable within a day and cycles the list', () => {
    const first = dailyQuestionIndex('2026-12-15');
    expect(dailyQuestionIndex('2026-12-15')).toBe(first);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(DAILY_QUESTION_COUNT);
    const seen = new Set(
      Array.from({ length: DAILY_QUESTION_COUNT }, (_, offset) =>
        dailyQuestionIndex(`2026-12-${String(1 + offset).padStart(2, '0')}`)),
    );
    expect(seen.size).toBe(DAILY_QUESTION_COUNT);
    expect(dailyQuestionIndex('not-a-date')).toBe(0);
  });

  it('prefills the composer and recognises answer posts', () => {
    const draft = questionAnswerDraft('요즘 노래는?', '오늘의질문');
    expect(draft).toContain('요즘 노래는?');
    expect(isQuestionAnswerBody(draft)).toBe(true);
    expect(isQuestionAnswerBody('answer #QuestionOfTheDay')).toBe(true);
    expect(isQuestionAnswerBody('오늘의질문 해시태그 없음')).toBe(false);
  });
});

describe('region stats', () => {
  const now = new Date('2026-12-15T00:00:00Z');
  const meetup = (
    location: string | null, startsAt: string,
    extra: { sample?: boolean; seed?: boolean } = {},
  ) => ({ location, startsAt, ...extra });

  it('groups upcoming meetups by region with shares', () => {
    const stats = summarizeRegionStats([
      meetup('서울 성수동 카페', '2026-12-20T10:00:00Z'),
      meetup('Seoul, Yeonnam', '2026-12-18T10:00:00Z'),
      meetup('부산 해운대', '2026-12-19T10:00:00Z'),
      meetup(null, '2026-12-19T10:00:00Z'),
      meetup('서울 강남', '2026-12-01T10:00:00Z'),
      meetup('서울 홍대', '2026-12-21T10:00:00Z', { seed: true }),
      meetup('제주 서귀포', '2026-12-21T10:00:00Z', { sample: true }),
    ], now);
    expect(stats.locatedUpcoming).toBe(3);
    expect(stats.unlocatedUpcoming).toBe(1);
    expect(stats.regions.map((row) => row.region)).toEqual(['서울', '부산']);
    expect(stats.regions[0].count).toBe(2);
    expect(stats.regions[0].sharePercent).toBe(66.7);
    expect(stats.regions[0].nextStartsAt).toBe('2026-12-18T10:00:00.000Z');
  });

  it('is empty, not invented, with no located meetups', () => {
    const stats = summarizeRegionStats([], now);
    expect(stats.regions).toEqual([]);
    expect(stats.locatedUpcoming).toBe(0);
    expect(stats.unlocatedUpcoming).toBe(0);
  });
});

describe('interest change', () => {
  it('diffs added, removed, and kept interests', () => {
    expect(diffInterests(['running', 'books'], ['books', 'photo'])).toEqual({
      added: ['photo'], removed: ['running'], kept: ['books'],
    });
    expect(diffInterests(['books'], ['books'])).toEqual({
      added: [], removed: [], kept: ['books'],
    });
  });

  it('round-trips the device snapshot and rejects junk', () => {
    const snapshot = { recordedOn: '2026-12-15', interests: ['books'] };
    expect(parseInterestSnapshot(serializeInterestSnapshot(snapshot)))
      .toEqual(snapshot);
    expect(parseInterestSnapshot(null)).toBeNull();
    expect(parseInterestSnapshot('not json')).toBeNull();
    expect(parseInterestSnapshot('{"recordedOn":"x","interests":[]}'))
      .toBeNull();
  });
});

describe('batch13 admin metrics', () => {
  it('counts answers, regions, and interest spread', () => {
    const metrics = summarizeBatch13AdminMetrics({
      recentPosts: [
        { userId: 'a', body: '답 #오늘의질문', createdAt: '2026-12-15T01:00:00' },
        { userId: 'b', body: 'ans #QuestionOfTheDay', createdAt: '2026-12-14T01:00:00' },
        { userId: 'a', body: 'plain post', createdAt: '2026-12-15T02:00:00' },
        { userId: 'c', body: 'old #오늘의질문', createdAt: '2026-11-01T01:00:00' },
      ],
      upcomingMeetups: [
        { location: '서울 성수', startsAt: '2026-12-20T10:00:00Z' },
        { location: '부산 해운대', startsAt: '2026-12-20T10:00:00Z' },
        { location: null, startsAt: '2026-12-20T10:00:00Z' },
      ],
      profileInterests: [
        ['books', 'running', 'photo'],
        ['books'],
        ['books', 'running'],
        [],
      ],
      today: '2026-12-15',
      now: new Date('2026-12-15T12:00:00'),
    });
    expect(metrics.questionAnswers7d).toBe(2);
    expect(metrics.questionAnswerAuthors7d).toBe(2);
    expect(metrics.questionAnswersToday).toBe(1);
    expect(metrics.regionActiveUpcoming).toBe(2);
    expect(metrics.regionTopMeetupsUpcoming).toBe(1);
    expect(metrics.regionUnlocatedUpcoming).toBe(1);
    expect(metrics.interestDistinctUsed).toBe(3);
    expect(metrics.interestMembers3Plus).toBe(1);
    expect(metrics.interestTopMembers).toBe(3);
  });

  it('keeps unreadable inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch13AdminMetrics({
      recentPosts: null,
      upcomingMeetups: null,
      profileInterests: null,
      today: '2026-12-15',
    });
    expect(Object.values(metrics).every((value) => value === null)).toBe(true);
  });
});
