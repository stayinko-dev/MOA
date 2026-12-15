import { describe, expect, it } from 'vitest';
import {
  achievementPoints, diffCelebration, groupAchievements,
  parseSeenAchievements, serializeSeenAchievements,
  summarizeAdminAchievementMetrics, summarizeLevel,
} from './achievementTools';
import { evaluateAchievements } from './socialApi';

const stats = (over: Partial<Parameters<typeof evaluateAchievements>[0]> = {}) => ({
  posts: 0, followers: 0, communities: 0,
  meetupsGoing: 0, challengeBadges: 0, invited: 0, ...over,
});

describe('achievement categories', () => {
  it('groups by category in display order and drops empty groups', () => {
    const groups = groupAchievements(evaluateAchievements(stats({ invited: null })));
    expect(groups.map((g) => g.category)).toEqual([
      'writing', 'connection', 'meetup', 'challenge',
    ]);
    expect(groups[0].items.map((a) => a.id)).toEqual(['first-post', 'storyteller']);
    expect(groups[2].items.map((a) => a.id)).toEqual([
      'community-member', 'meetup-regular',
    ]);
  });
});

describe('level summary', () => {
  it('scores progress points and derives the level', () => {
    const list = evaluateAchievements(stats({
      posts: 5, followers: 10, communities: 1, meetupsGoing: 3,
    }));
    // first-post 10, storyteller 5, connector 10, community 10,
    // meetup-regular 10, challenge 0, inviter 0 = 45 -> level 4.
    expect(achievementPoints(list[1])).toBe(5);
    const level = summarizeLevel(list);
    expect(level).toMatchObject({
      level: 4, score: 45, maxScore: 70,
      earnedCount: 4, totalCount: 7,
      nextLevelScore: 50, remainingToNext: 5,
    });
    expect(level.progressToNext).toBeCloseTo(10 / 15);
  });

  it('starts at level 1 with no activity and tops out honestly', () => {
    expect(summarizeLevel(evaluateAchievements(stats()))).toMatchObject({
      level: 1, score: 0, earnedCount: 0, remainingToNext: 8,
    });
    const full = summarizeLevel(evaluateAchievements(stats({
      posts: 10, followers: 10, communities: 1,
      meetupsGoing: 3, challengeBadges: 1, invited: 1,
    })));
    expect(full).toMatchObject({
      level: 6, score: 70, nextLevelScore: null,
      remainingToNext: null, progressToNext: 1,
    });
  });

  it('does not score omitted unknown rules as zero', () => {
    const level = summarizeLevel(evaluateAchievements(stats({
      posts: 1, invited: null, challengeBadges: null,
    })));
    expect(level.totalCount).toBe(5);
    expect(level.maxScore).toBe(50);
    expect(level.score).toBe(11); // first-post 10 + storyteller progress 1
  });
});

describe('celebration diff', () => {
  it('records a silent baseline on first visit', () => {
    const list = evaluateAchievements(stats({ posts: 1 }));
    const diff = diffCelebration(list, null);
    expect(diff.celebrate).toEqual([]);
    expect(diff.nextSeen).toEqual(['first-post']);
  });

  it('celebrates only newly earned achievements, once', () => {
    const list = evaluateAchievements(stats({ posts: 1, communities: 1 }));
    const diff = diffCelebration(list, ['first-post']);
    expect(diff.celebrate.map((a) => a.id)).toEqual(['community-member']);
    expect(diffCelebration(list, diff.nextSeen).celebrate).toEqual([]);
  });

  it('round-trips the device seen record per member', () => {
    const raw = serializeSeenAchievements(null, 'u1', ['first-post']);
    expect(parseSeenAchievements(raw, 'u1')).toEqual(['first-post']);
    expect(parseSeenAchievements(raw, 'u2')).toBeNull();
    const merged = serializeSeenAchievements(raw, 'u2', ['inviter']);
    expect(parseSeenAchievements(merged, 'u1')).toEqual(['first-post']);
    expect(parseSeenAchievements('{broken', 'u1')).toBeNull();
    expect(parseSeenAchievements(null, 'u1')).toBeNull();
  });
});

describe('admin achievement metrics', () => {
  it('aggregates counts only, with null average for no members', () => {
    expect(summarizeAdminAchievementMetrics([])).toEqual({
      membersWithAchievement: 0, totalEarned: 0,
      averageLevel: null, level3Plus: 0,
    });
    const metrics = summarizeAdminAchievementMetrics([
      evaluateAchievements(stats()),
      evaluateAchievements(stats({ posts: 1 })),
      evaluateAchievements(stats({
        posts: 10, followers: 10, communities: 1, meetupsGoing: 3,
      })),
    ]);
    // Levels 1, 2 (score 11), 5 (score 50); earned 0 + 1 + 5.
    expect(metrics).toEqual({
      membersWithAchievement: 2, totalEarned: 6,
      averageLevel: 2.7, level3Plus: 1,
    });
  });
});
