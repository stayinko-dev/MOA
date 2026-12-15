/**
 * Batch unit 20 pure logic, no migration:
 * 1. Meetup category stats: meetups already carry their host
 *    community topic, and topics map to the explore
 *    categories, so per-category totals / upcoming / people
 *    derive client-side. A topic can sit in two categories
 *    (Books is culture and self-development), so category
 *    totals can add up past the meetup count; shares use the
 *    categorized meetup count and say so in the panel copy.
 * 2. Challenge category stats: same topic mapping over the
 *    loaded challenges (active / participants).
 * 3. Group category stats: same mapping over the loaded
 *    groups (active groups / upcoming meetups). Member
 *    counts are only readable for my groups, so people sums
 *    count known rows only and stay null when none are known.
 * Sample and seed rows never count. Admin aggregates are
 * counts and shares only; a null input keeps its metrics
 * null instead of a fake 0.
 */
import { categoryIdsForTopic, type ComboCategory } from './batch16Tools';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export type CategoryStatItem = {
  topic: string;
  /** Upcoming meetup / active challenge / active group. */
  active: boolean;
  /** Going / participants / members; null when unreadable. */
  people: number | null;
  sample?: boolean;
  seed?: boolean;
};

export type CategoryStat = {
  categoryId: string;
  total: number;
  active: number;
  /** Sum of known people counts; null when none are known. */
  people: number | null;
  /** total / categorized items, percent. */
  sharePercent: number;
};

export type CategoryStatsSummary = {
  /** Real items considered. */
  total: number;
  /** Items whose topic maps to at least one category. */
  categorized: number;
  /** Items with no category (unknown or empty topic). */
  uncategorized: number;
  /** Categories with at least one item. */
  activeCategories: number;
  /** Largest category share, percent; null when none. */
  topSharePercent: number | null;
  /** Per-category rows with items, largest first. */
  rows: CategoryStat[];
};

export function summarizeCategoryStats(
  items: CategoryStatItem[],
  categories: readonly ComboCategory[],
): CategoryStatsSummary {
  const real = items.filter((item) => !item.sample && !item.seed);
  const byCategory = new Map<string, {
    total: number;
    active: number;
    people: number;
    peopleKnown: boolean;
  }>();
  let categorized = 0;
  for (const item of real) {
    const ids = categoryIdsForTopic(item.topic, categories);
    if (ids.length === 0) continue;
    categorized += 1;
    for (const id of ids) {
      const entry = byCategory.get(id) ?? {
        total: 0, active: 0, people: 0, peopleKnown: false,
      };
      entry.total += 1;
      if (item.active) entry.active += 1;
      if (item.people !== null && item.people !== undefined) {
        entry.people += Math.max(0, item.people);
        entry.peopleKnown = true;
      }
      byCategory.set(id, entry);
    }
  }
  const rows = [...byCategory.entries()]
    .map(([categoryId, entry]) => ({
      categoryId,
      total: entry.total,
      active: entry.active,
      people: entry.peopleKnown ? entry.people : null,
      sharePercent: categorized > 0
        ? round1((entry.total / categorized) * 100)
        : 0,
    }))
    .sort((a, b) => b.total - a.total
      || b.active - a.active
      || a.categoryId.localeCompare(b.categoryId));
  return {
    total: real.length,
    categorized,
    uncategorized: real.length - categorized,
    activeCategories: rows.length,
    topSharePercent: rows.length > 0 ? rows[0].sharePercent : null,
    rows,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch20AdminMetrics = {
  /** Upcoming meetups in a known category. */
  meetupCategorizedUpcoming: number | null;
  /** Categories with an upcoming meetup. */
  meetupActiveCategories: number | null;
  /** Largest category share of upcoming meetups, percent. */
  meetupTopCategoryShare: number | null;
  /** Active challenges in a known category. */
  challengeCategorizedActive: number | null;
  /** Categories with an active challenge. */
  challengeActiveCategories: number | null;
  /** Largest category share of active challenges, percent. */
  challengeTopCategoryShare: number | null;
  /** Active groups in a known category. */
  groupCategorizedActive: number | null;
  /** Categories with an active group. */
  groupActiveCategories: number | null;
  /** Largest category share of active groups, percent. */
  groupTopCategoryShare: number | null;
};

export const BATCH20_ADMIN_UNAVAILABLE: Batch20AdminMetrics = {
  meetupCategorizedUpcoming: null,
  meetupActiveCategories: null,
  meetupTopCategoryShare: null,
  challengeCategorizedActive: null,
  challengeActiveCategories: null,
  challengeTopCategoryShare: null,
  groupCategorizedActive: null,
  groupActiveCategories: null,
  groupTopCategoryShare: null,
};

export type Batch20AdminInput = {
  /** Upcoming meetups with host topic, or null. */
  meetups: CategoryStatItem[] | null;
  /** Challenges with topic, or null. */
  challenges: CategoryStatItem[] | null;
  /** Groups with topic, or null. */
  groups: CategoryStatItem[] | null;
  categories: readonly ComboCategory[];
};

function kindMetrics(
  items: CategoryStatItem[] | null,
  categories: readonly ComboCategory[],
): {
  categorizedActive: number | null;
  activeCategories: number | null;
  topShare: number | null;
} {
  if (!items) {
    return { categorizedActive: null, activeCategories: null, topShare: null };
  }
  const summary = summarizeCategoryStats(
    items.filter((item) => item.active),
    categories,
  );
  return {
    categorizedActive: summary.categorized,
    activeCategories: summary.activeCategories,
    topShare: summary.topSharePercent,
  };
}

export function summarizeBatch20AdminMetrics(
  input: Batch20AdminInput,
): Batch20AdminMetrics {
  const meetups = kindMetrics(input.meetups, input.categories);
  const challenges = kindMetrics(input.challenges, input.categories);
  const groups = kindMetrics(input.groups, input.categories);
  return {
    meetupCategorizedUpcoming: meetups.categorizedActive,
    meetupActiveCategories: meetups.activeCategories,
    meetupTopCategoryShare: meetups.topShare,
    challengeCategorizedActive: challenges.categorizedActive,
    challengeActiveCategories: challenges.activeCategories,
    challengeTopCategoryShare: challenges.topShare,
    groupCategorizedActive: groups.categorizedActive,
    groupActiveCategories: groups.activeCategories,
    groupTopCategoryShare: groups.topShare,
  };
}
