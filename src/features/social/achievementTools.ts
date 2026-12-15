/**
 * Achievement & level unit: level, categories, celebration diff, and
 * admin aggregates derived from the existing rule-based achievements
 * (socialApi.evaluateAchievements over real activity counts). No new
 * schema: a level is a transparent function of achievement progress,
 * the celebration banner remembers seen achievements on this device
 * only, and admin numbers are counts over rows the admin may already
 * read. Unknown inputs stay omitted upstream, never scored as zero.
 */

import type { Achievement, AchievementId } from './socialApi';

export type AchievementCategory =
  | 'writing' | 'connection' | 'meetup' | 'challenge' | 'invite';

const CATEGORY_OF: Record<AchievementId, AchievementCategory> = {
  'first-post': 'writing',
  storyteller: 'writing',
  connector: 'connection',
  'community-member': 'meetup',
  'meetup-regular': 'meetup',
  'challenge-finisher': 'challenge',
  inviter: 'invite',
};

export const ACHIEVEMENT_CATEGORY_ORDER: AchievementCategory[] = [
  'writing', 'connection', 'meetup', 'challenge', 'invite',
];

/** Achievements grouped by category, empty groups dropped. Pure. */
export function groupAchievements(
  achievements: Achievement[],
): { category: AchievementCategory; items: Achievement[] }[] {
  return ACHIEVEMENT_CATEGORY_ORDER
    .map((category) => ({
      category,
      items: achievements.filter((a) => CATEGORY_OF[a.id] === category),
    }))
    .filter((group) => group.items.length > 0);
}

/** Points per achievement: progress fraction of 10, earned = 10. */
export function achievementPoints(achievement: Achievement): number {
  if (achievement.target <= 0) return 0;
  return Math.floor(
    10 * Math.min(achievement.current, achievement.target) / achievement.target,
  );
}

/** Score needed to reach each level; index + 1 is the level. */
export const LEVEL_THRESHOLDS = [0, 8, 20, 35, 50, 65];

export type LevelSummary = {
  level: number;
  score: number;
  maxScore: number;
  earnedCount: number;
  totalCount: number;
  /** Score needed for the next level; null at the top level. */
  nextLevelScore: number | null;
  /** Points still needed for the next level; null at the top level. */
  remainingToNext: number | null;
  /** 0..1 progress from this level's threshold to the next. */
  progressToNext: number;
};

/**
 * Level from achievement progress only. The score is the sum of
 * per-achievement progress points, so every point traces back to a
 * real activity count shown in the list below it. Pure.
 */
export function summarizeLevel(achievements: Achievement[]): LevelSummary {
  const score = achievements.reduce(
    (sum, a) => sum + achievementPoints(a), 0,
  );
  let level = 1;
  LEVEL_THRESHOLDS.forEach((threshold, index) => {
    if (score >= threshold) level = index + 1;
  });
  const floor = LEVEL_THRESHOLDS[level - 1];
  const nextLevelScore = level < LEVEL_THRESHOLDS.length
    ? LEVEL_THRESHOLDS[level]
    : null;
  return {
    level,
    score,
    maxScore: achievements.length * 10,
    earnedCount: achievements.filter((a) => a.earned).length,
    totalCount: achievements.length,
    nextLevelScore,
    remainingToNext: nextLevelScore === null ? null : nextLevelScore - score,
    progressToNext: nextLevelScore === null
      ? 1
      : Math.min(1, Math.max(0, (score - floor) / (nextLevelScore - floor))),
  };
}

/**
 * Which earned achievements to celebrate on this device. A null
 * `seen` means first visit: record the baseline silently instead of
 * celebrating achievements earned long ago. Pure.
 */
export function diffCelebration(
  achievements: Achievement[], seen: AchievementId[] | null,
): { celebrate: Achievement[]; nextSeen: AchievementId[] } {
  const earned = achievements.filter((a) => a.earned);
  const nextSeen = earned.map((a) => a.id);
  if (seen === null) return { celebrate: [], nextSeen };
  const seenSet = new Set(seen);
  return {
    celebrate: earned.filter((a) => !seenSet.has(a.id)),
    nextSeen,
  };
}

export const SEEN_ACHIEVEMENTS_KEY = 'moa.achievements.seen.v1';

/** Parse the device-local seen record ({userId: [ids]}). Pure. */
export function parseSeenAchievements(
  raw: string | null, userId: string,
): AchievementId[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const list = parsed?.[userId];
    if (!Array.isArray(list)) return null;
    return list.filter((id): id is AchievementId => typeof id === 'string');
  } catch {
    return null;
  }
}

/** Merge one member's seen ids into the device record. Pure. */
export function serializeSeenAchievements(
  raw: string | null, userId: string, ids: AchievementId[],
): string {
  let parsed: Record<string, unknown> = {};
  try {
    const value = raw ? JSON.parse(raw) : {};
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      parsed = value as Record<string, unknown>;
    }
  } catch {
    parsed = {};
  }
  return JSON.stringify({ ...parsed, [userId]: ids });
}

export type AdminAchievementMetrics = {
  /** Members with at least one earned achievement. */
  membersWithAchievement: number;
  /** Earned achievements across all members. */
  totalEarned: number;
  /** Mean level, one decimal; null when there are no members. */
  averageLevel: number | null;
  /** Members at level 3 or above. */
  level3Plus: number;
};

/**
 * Admin achievement aggregates from per-member achievement lists.
 * Counts only; which member earned what never leaves this function.
 * Pure.
 */
export function summarizeAdminAchievementMetrics(
  perMember: Achievement[][],
): AdminAchievementMetrics {
  const summaries = perMember.map(summarizeLevel);
  return {
    membersWithAchievement: summaries.filter((s) => s.earnedCount > 0).length,
    totalEarned: summaries.reduce((sum, s) => sum + s.earnedCount, 0),
    averageLevel: summaries.length === 0
      ? null
      : Math.round(
        (summaries.reduce((sum, s) => sum + s.level, 0) / summaries.length) * 10,
      ) / 10,
    level3Plus: summaries.filter((s) => s.level >= 3).length,
  };
}
