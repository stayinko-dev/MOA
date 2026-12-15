/**
 * Search / recommendation quality helpers (pure, unit-tested).
 *
 * Privacy: relevance and recommendation weights are computed on the
 * client from data the member can already see (their declared
 * interests, city, and their own visible activity). Aggregate quality
 * counters below store counts only on this device — never the query
 * text, never a user id — so the admin ops panel can show a quality
 * placeholder without a search log. A server-side aggregate needs its
 * own retention/privacy decision first.
 */

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export type WeightedField = { text: string; weight: number };

/**
 * Relevance of a query against weighted fields. Exact phrase beats
 * token matches; a token that starts a word beats one buried inside
 * it; title/name fields carry more weight than body text. An empty
 * query scores 0 for everything so callers fall back to their
 * latest/popular order.
 */
export function relevanceScore(query: string, fields: WeightedField[]): number {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return 0;
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  let score = 0;
  for (const field of fields) {
    const text = normalizeSearchText(field.text);
    if (!text) continue;
    if (text === normalizedQuery) score += field.weight * 12;
    else if (text.startsWith(normalizedQuery)) score += field.weight * 8;
    else if (text.includes(normalizedQuery)) score += field.weight * 5;
    const words = text.split(' ');
    for (const token of tokens) {
      if (words.includes(token)) score += field.weight * 3;
      else if (words.some((word) => word.startsWith(token))) score += field.weight * 2;
      else if (text.includes(token)) score += field.weight;
    }
  }
  return score;
}

/** Keep the first occurrence of each id; recommendations never repeat. */
export function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

/**
 * Empty-result suggestions: popular (or suggested) topics the member
 * is not already filtering by, then their recent searches. Deduped,
 * capped, and never echoes the failed query back as a suggestion.
 */
export function emptySearchSuggestions(
  popularTopics: string[], recentSearches: string[], query: string, limit = 6,
): string[] {
  const failed = normalizeSearchText(query);
  const seen = new Set<string>();
  const suggestions: string[] = [];
  for (const term of [...popularTopics, ...recentSearches]) {
    const key = normalizeSearchText(term);
    if (!key || key === failed || seen.has(key)) continue;
    seen.add(key);
    suggestions.push(term);
    if (suggestions.length >= limit) break;
  }
  return suggestions;
}

export type ActivityTopicSignal = { topic: string; weight: number };

/**
 * Topic weights from the member's own visible activity (joined
 * meetups/challenges, own posts). Each signal is capped so one busy
 * topic cannot drown out declared interests.
 */
export function activityTopicWeights(
  signals: ActivityTopicSignal[], capPerTopic = 3,
): Map<string, number> {
  const weights = new Map<string, number>();
  for (const signal of signals) {
    if (!signal.topic || signal.weight <= 0) continue;
    const next = (weights.get(signal.topic) ?? 0) + signal.weight;
    weights.set(signal.topic, Math.min(next, capPerTopic));
  }
  return weights;
}

export type RecommendationScoreInput = {
  topic: string;
  city?: string | null;
  popularity?: number;
  interests: string[];
  myCity?: string;
  activityWeights?: Map<string, number>;
};

/**
 * Transparent recommendation score: declared interest first, then
 * same area, then the member's own activity in that topic, with
 * popularity as a capped tie-breaker only.
 */
export function recommendationScore(input: RecommendationScoreInput): number {
  const interest = input.interests.includes(input.topic) ? 10 : 0;
  const sameArea = input.myCity && input.city?.includes(input.myCity) ? 4 : 0;
  const activity = Math.min(input.activityWeights?.get(input.topic) ?? 0, 3);
  const popularity = Math.min(Math.log1p(Math.max(input.popularity ?? 0, 0)), 2);
  return interest + sameArea + activity + popularity;
}

// ------------------------------------------------- aggregate counters

export type SearchQualityCounters = {
  searches: number;
  zeroResults: number;
  recommendationClicks: number;
};

export const SEARCH_QUALITY_KEY = 'moa-search-quality-counters-v1';

export function parseSearchQualityCounters(
  raw: string | null,
): SearchQualityCounters {
  const empty: SearchQualityCounters = {
    searches: 0, zeroResults: 0, recommendationClicks: 0,
  };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw) as Partial<SearchQualityCounters>;
    const clean = (value: unknown) => (
      typeof value === 'number' && Number.isFinite(value) && value > 0
        ? Math.floor(value) : 0
    );
    return {
      searches: clean(parsed.searches),
      zeroResults: clean(parsed.zeroResults),
      recommendationClicks: clean(parsed.recommendationClicks),
    };
  } catch {
    return empty;
  }
}

export function bumpSearchQualityCounters(
  counters: SearchQualityCounters,
  event: 'search' | 'zero-result' | 'recommendation-click',
): SearchQualityCounters {
  return {
    searches: counters.searches + (event === 'search' || event === 'zero-result' ? 1 : 0),
    zeroResults: counters.zeroResults + (event === 'zero-result' ? 1 : 0),
    recommendationClicks: counters.recommendationClicks
      + (event === 'recommendation-click' ? 1 : 0),
  };
}

/** Record one aggregate event on this device. Counts only, no text. */
export function recordSearchQualityEvent(
  event: 'search' | 'zero-result' | 'recommendation-click',
): void {
  try {
    const current = parseSearchQualityCounters(
      window.localStorage.getItem(SEARCH_QUALITY_KEY),
    );
    window.localStorage.setItem(
      SEARCH_QUALITY_KEY,
      JSON.stringify(bumpSearchQualityCounters(current, event)),
    );
  } catch { /* private mode: quality counters are best-effort */ }
}

export function readSearchQualityCounters(): SearchQualityCounters {
  try {
    return parseSearchQualityCounters(
      window.localStorage.getItem(SEARCH_QUALITY_KEY),
    );
  } catch {
    return { searches: 0, zeroResults: 0, recommendationClicks: 0 };
  }
}
