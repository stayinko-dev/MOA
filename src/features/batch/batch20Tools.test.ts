import { describe, expect, it } from 'vitest';
import {
  summarizeBatch20AdminMetrics, summarizeCategoryStats,
  type CategoryStatItem,
} from './batch20Tools';

const CATEGORIES = [
  { id: 'sports', topics: ['Running', 'Hiking'] },
  { id: 'travel', topics: ['Travel', 'Hiking'] },
  { id: 'culture', topics: ['Books'] },
];

const item = (patch: Partial<CategoryStatItem>): CategoryStatItem => ({
  topic: 'Running', active: true, people: 3, ...patch,
});

describe('summarizeCategoryStats', () => {
  it('groups by category, counts a two-category topic in both', () => {
    const summary = summarizeCategoryStats([
      item({ topic: 'Running', people: 5 }),
      item({ topic: 'Hiking', active: false, people: 2 }),
      item({ topic: 'Books', people: null }),
      item({ topic: 'Unknown topic' }),
      item({ topic: '' }),
    ], CATEGORIES);
    expect(summary.total).toBe(5);
    expect(summary.categorized).toBe(3);
    expect(summary.uncategorized).toBe(2);
    expect(summary.activeCategories).toBe(3);
    const sports = summary.rows.find((row) => row.categoryId === 'sports');
    expect(sports).toMatchObject({ total: 2, active: 1, people: 7 });
    expect(sports?.sharePercent).toBe(66.7);
    const travel = summary.rows.find((row) => row.categoryId === 'travel');
    expect(travel).toMatchObject({ total: 1, active: 0, people: 2 });
    expect(summary.topSharePercent).toBe(66.7);
    expect(summary.rows[0].categoryId).toBe('sports');
  });

  it('never counts sample or seed rows and keeps unknown people null', () => {
    const summary = summarizeCategoryStats([
      item({ sample: true }),
      item({ seed: true }),
      item({ topic: 'Books', people: null }),
    ], CATEGORIES);
    expect(summary.total).toBe(1);
    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0].people).toBeNull();
  });

  it('returns an empty summary with no categorized items', () => {
    const summary = summarizeCategoryStats(
      [item({ topic: 'Nope' })], CATEGORIES,
    );
    expect(summary.categorized).toBe(0);
    expect(summary.rows).toEqual([]);
    expect(summary.topSharePercent).toBeNull();
  });
});

describe('summarizeBatch20AdminMetrics', () => {
  it('derives per-kind active category metrics', () => {
    const metrics = summarizeBatch20AdminMetrics({
      meetups: [
        item({ topic: 'Running' }),
        item({ topic: 'Books' }),
        item({ topic: 'Running', active: false }),
        item({ topic: 'Running', seed: true }),
      ],
      challenges: [item({ topic: 'Hiking' })],
      groups: [item({ topic: 'Nope' })],
      categories: CATEGORIES,
    });
    expect(metrics.meetupCategorizedUpcoming).toBe(2);
    expect(metrics.meetupActiveCategories).toBe(2);
    expect(metrics.meetupTopCategoryShare).toBe(50);
    expect(metrics.challengeCategorizedActive).toBe(1);
    expect(metrics.challengeActiveCategories).toBe(2);
    expect(metrics.challengeTopCategoryShare).toBe(100);
    expect(metrics.groupCategorizedActive).toBe(0);
    expect(metrics.groupActiveCategories).toBe(0);
    expect(metrics.groupTopCategoryShare).toBeNull();
  });

  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch20AdminMetrics({
      meetups: null, challenges: null, groups: null,
      categories: CATEGORIES,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
