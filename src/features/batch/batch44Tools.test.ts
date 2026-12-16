import { describe, expect, it } from 'vitest';
import {
  explainFollowRecommendation, profileCompletenessDetail, roleBadge,
  summarizeBatch44AdminMetrics, summarizeMyRoles,
} from './batch44Tools';

const full = {
  avatarPath: 'a.jpg', displayName: 'Mo',
  bio: 'I run along the river every weekend morning.',
  city: 'Seoul', interests: ['Running', 'Books', 'Food'],
  primaryInterest: 'Running',
};

describe('profileCompletenessDetail', () => {
  it('weights interests and photo most and names strengths', () => {
    const detail = profileCompletenessDetail(full);
    expect(detail.weightedPercent).toBe(100);
    expect(detail.level).toBe('complete');
    expect(detail.nextKey).toBeNull();
    expect(detail.strengths).toEqual(
      ['richBio', 'manyInterests', 'featuredPhoto']);
  });

  it('picks the highest-weight missing item as the next step', () => {
    const detail = profileCompletenessDetail({
      ...full, interests: [], primaryInterest: null, avatarPath: null,
    });
    expect(detail.nextKey).toBe('interests');
    expect(detail.nextGain).toBe(25);
    expect(detail.level).toBe('growing');
  });

  it('starts low with an empty profile', () => {
    const detail = profileCompletenessDetail({
      displayName: '', bio: '', city: '', interests: [],
      primaryInterest: null,
    });
    expect(detail.weightedPercent).toBe(0);
    expect(detail.level).toBe('starting');
    expect(detail.strengths).toEqual([]);
  });
});

describe('explainFollowRecommendation', () => {
  it('orders featured, shared, then city with a score', () => {
    const result = explainFollowRecommendation({
      sharedInterests: ['Running', 'Books'],
      sameCity: true, city: 'Seoul', primaryInterest: 'Running',
    });
    expect(result.reasons.map((r) => r.kind)).toEqual(
      ['featuredShared', 'sharedInterests', 'sameCity']);
    expect(result.strength).toBe(8);
    expect(result.strengthLevel).toBe('strong');
  });

  it('does not claim a featured match that is not shared', () => {
    const result = explainFollowRecommendation({
      sharedInterests: ['Books'], sameCity: false,
      primaryInterest: 'Running',
    });
    expect(result.reasons.map((r) => r.kind)).toEqual(['sharedInterests']);
    expect(result.strengthLevel).toBe('light');
  });

  it('caps shared topic names at three but keeps the count', () => {
    const result = explainFollowRecommendation({
      sharedInterests: ['A', 'B', 'C', 'D'], sameCity: false,
    });
    expect(result.reasons[0].topics).toHaveLength(3);
    expect(result.reasons[0].count).toBe(4);
  });
});

describe('roleBadge', () => {
  it('separates host, moderator, member, pending, guest', () => {
    expect(roleBadge('host', 'active')).toEqual(
      { key: 'host', canManage: true, canAdminister: true });
    expect(roleBadge('moderator', 'active').canAdminister).toBe(false);
    expect(roleBadge('member', 'active').canManage).toBe(false);
    expect(roleBadge('host', 'pending').key).toBe('pending');
    expect(roleBadge('member', 'rejected').key).toBe('guest');
    expect(roleBadge('unknown', 'active').key).toBe('guest');
    expect(roleBadge(null, null).key).toBe('guest');
  });

  it('summarizes my roles without counting guests', () => {
    expect(summarizeMyRoles([
      { role: 'host', status: 'active' },
      { role: 'moderator', status: 'active' },
      { role: 'member', status: 'active' },
      { role: 'member', status: 'pending' },
      { role: 'member', status: 'rejected' },
    ])).toEqual(
      { host: 1, moderator: 1, member: 1, pending: 1, total: 4 });
  });
});

describe('summarizeBatch44AdminMetrics', () => {
  it('counts strong/recommendable profiles and roles', () => {
    const metrics = summarizeBatch44AdminMetrics({
      profiles: [
        { ...full, visibility: 'public' },
        {
          displayName: 'A', bio: '', city: '', interests: ['Books'],
          primaryInterest: null, visibility: 'public',
        },
        { ...full, visibility: 'private' },
      ],
      memberships: [
        { role: 'host', status: 'active' },
        { role: 'moderator', status: 'active' },
        { role: 'member', status: 'pending' },
      ],
    });
    expect(metrics.strongProfiles).toBe(2);
    expect(metrics.profilesMissingPhoto).toBe(1);
    expect(metrics.recommendableMembers).toBe(2);
    expect(metrics.recommendableWithCity).toBe(1);
    expect(metrics.recommendableWithFeatured).toBe(1);
    expect(metrics.hostMemberships).toBe(1);
    expect(metrics.moderatorMemberships).toBe(1);
    expect(metrics.pendingMemberships).toBe(1);
  });

  it('keeps null inputs null instead of fake zeros', () => {
    const metrics = summarizeBatch44AdminMetrics({
      profiles: null, memberships: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });

  it('average is null with no profiles to judge', () => {
    const metrics = summarizeBatch44AdminMetrics({
      profiles: [], memberships: [],
    });
    expect(metrics.averageWeightedCompleteness).toBeNull();
    expect(metrics.strongProfiles).toBe(0);
  });
});
