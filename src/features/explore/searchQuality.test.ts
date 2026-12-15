import { describe, expect, it } from 'vitest';
import {
  activityTopicWeights, bumpSearchQualityCounters, dedupeById,
  emptySearchSuggestions, normalizeSearchText, parseSearchQualityCounters,
  recommendationScore, relevanceScore,
} from './searchQuality';

describe('relevanceScore', () => {
  it('ranks exact title above body mention above unrelated', () => {
    const exact = relevanceScore('러닝', [{ text: '러닝', weight: 3 }]);
    const title = relevanceScore('러닝', [{ text: '토요일 러닝 모임', weight: 3 }]);
    const body = relevanceScore('러닝', [{ text: '산책하고 러닝도 해요', weight: 1 }]);
    const none = relevanceScore('러닝', [{ text: '독서 모임', weight: 3 }]);
    expect(exact).toBeGreaterThan(title);
    expect(title).toBeGreaterThan(body);
    expect(body).toBeGreaterThan(none);
    expect(none).toBe(0);
  });

  it('matches every token and normalizes case and punctuation', () => {
    expect(normalizeSearchText('  Running, SEOUL! ')).toBe('running seoul');
    const both = relevanceScore('running seoul', [{ text: 'Seoul running club', weight: 2 }]);
    const one = relevanceScore('running seoul', [{ text: 'Running club', weight: 2 }]);
    expect(both).toBeGreaterThan(one);
    expect(relevanceScore('', [{ text: 'anything', weight: 3 }])).toBe(0);
  });
});

describe('dedupe and empty suggestions', () => {
  it('keeps the first of each id', () => {
    expect(dedupeById([{ id: 'a' }, { id: 'b' }, { id: 'a' }]).map((i) => i.id))
      .toEqual(['a', 'b']);
  });

  it('suggests popular then recent, never the failed query', () => {
    expect(emptySearchSuggestions(
      ['Running', 'Books', 'Running'], ['러닝', 'Books'], 'running',
    )).toEqual(['Books', '러닝']);
  });
});

describe('recommendation weights', () => {
  it('caps activity per topic', () => {
    const weights = activityTopicWeights([
      { topic: 'Running', weight: 2 }, { topic: 'Running', weight: 5 },
      { topic: '', weight: 1 }, { topic: 'Books', weight: 0 },
    ]);
    expect(weights.get('Running')).toBe(3);
    expect(weights.has('Books')).toBe(false);
  });

  it('declared interest beats activity beats raw popularity', () => {
    const base = { interests: ['Books'], myCity: 'Seoul' };
    const interest = recommendationScore({ ...base, topic: 'Books', popularity: 0 });
    const activity = recommendationScore({
      ...base, topic: 'Running', popularity: 0,
      activityWeights: new Map([['Running', 3]]),
    });
    const popular = recommendationScore({ ...base, topic: 'Movies', popularity: 10000 });
    expect(interest).toBeGreaterThan(activity);
    expect(activity).toBeGreaterThan(popular);
  });
});

describe('aggregate counters', () => {
  it('parses defensively and bumps counts only', () => {
    expect(parseSearchQualityCounters('not json'))
      .toEqual({ searches: 0, zeroResults: 0, recommendationClicks: 0 });
    expect(parseSearchQualityCounters('{"searches":2.9,"zeroResults":-1}'))
      .toEqual({ searches: 2, zeroResults: 0, recommendationClicks: 0 });
    const after = bumpSearchQualityCounters(
      { searches: 1, zeroResults: 0, recommendationClicks: 0 }, 'zero-result',
    );
    expect(after).toEqual({ searches: 2, zeroResults: 1, recommendationClicks: 0 });
  });
});
