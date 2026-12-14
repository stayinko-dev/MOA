import { describe, expect, it } from 'vitest';
import {
  buildInviteLink, evaluateAchievements, isSocialUnavailable,
  parseInviteParams, rankRecommendedMembers,
} from './socialApi';

describe('invite links', () => {
  it('builds a friend invite link and a community invite link', () => {
    expect(buildInviteLink('https://stayinko-dev.github.io/MOA/', 'ABCD2345'))
      .toBe('https://stayinko-dev.github.io/MOA/?invite=ABCD2345');
    const communityId = '123e4567-e89b-12d3-a456-426614174000';
    expect(buildInviteLink('https://stayinko-dev.github.io/MOA/', 'ABCD2345', communityId))
      .toBe(`https://stayinko-dev.github.io/MOA/?invite=ABCD2345&community=${communityId}`);
  });

  it('parses invite params and rejects malformed codes', () => {
    const communityId = '123e4567-e89b-12d3-a456-426614174000';
    expect(parseInviteParams(`?invite=abcd2345&community=${communityId}`))
      .toEqual({ code: 'ABCD2345', communityId });
    expect(parseInviteParams('?invite=ABCD2345'))
      .toEqual({ code: 'ABCD2345', communityId: null });
    expect(parseInviteParams('?invite=short')).toBeNull();
    expect(parseInviteParams('?invite=has-dash-1')).toBeNull();
    expect(parseInviteParams('')).toBeNull();
    // A malformed community id is dropped, the code still counts.
    expect(parseInviteParams('?invite=ABCD2345&community=nope'))
      .toEqual({ code: 'ABCD2345', communityId: null });
  });
});

describe('achievements', () => {
  it('earns rules at their targets and reports progress below them', () => {
    const list = evaluateAchievements({
      posts: 12, followers: 3, communities: 1,
      meetupsGoing: 2, challengeBadges: 1, invited: 0,
    });
    const byId = new Map(list.map((a) => [a.id, a]));
    expect(byId.get('first-post')).toMatchObject({ earned: true, current: 1, target: 1 });
    expect(byId.get('storyteller')).toMatchObject({ earned: true, current: 10, target: 10 });
    expect(byId.get('connector')).toMatchObject({ earned: false, current: 3, target: 10 });
    expect(byId.get('community-member')?.earned).toBe(true);
    expect(byId.get('meetup-regular')).toMatchObject({ earned: false, current: 2, target: 3 });
    expect(byId.get('challenge-finisher')?.earned).toBe(true);
    expect(byId.get('inviter')).toMatchObject({ earned: false, current: 0, target: 1 });
  });

  it('omits the inviter rule when the referral count is unknown', () => {
    const list = evaluateAchievements({
      posts: 0, followers: 0, communities: 0,
      meetupsGoing: 0, challengeBadges: 0, invited: null,
    });
    expect(list.some((a) => a.id === 'inviter')).toBe(false);
    expect(list.every((a) => !a.earned)).toBe(true);
  });
});

describe('recommendations ranking', () => {
  it('ranks by shared interests, then same city, and drops non-matches', () => {
    const ranked = rankRecommendedMembers([
      { id: 'a', interests: ['Books'], city: 'Busan' },
      { id: 'b', interests: ['Books', 'Running'], city: 'Busan' },
      { id: 'c', interests: ['Books'], city: 'Seoul' },
      { id: 'd', interests: ['Cooking'], city: 'Seoul' },
    ], ['Books', 'Running'], 'Seoul');
    expect(ranked.map((r) => r.id)).toEqual(['b', 'c', 'a']);
    expect(ranked[0].sharedInterests).toEqual(['Books', 'Running']);
    expect(ranked[1].sameCity).toBe(true);
  });
});

describe('migration fallback detection', () => {
  it('treats missing tables/functions as unavailable, not as errors', () => {
    expect(isSocialUnavailable({ code: '42P01' })).toBe(true);
    expect(isSocialUnavailable({ code: 'PGRST202' })).toBe(true);
    expect(isSocialUnavailable(new Error('relation "public.messages" does not exist'))).toBe(true);
    expect(isSocialUnavailable(new Error('permission denied'))).toBe(false);
  });
});
