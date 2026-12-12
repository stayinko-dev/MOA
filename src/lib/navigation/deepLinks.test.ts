import { describe, expect, it } from 'vitest';
import { buildMemberShareUrl, getSafeDeepLinkParams } from './deepLinks';

describe('safe deep links', () => {
  it('keeps only validated post, member, invite, and recovery targets', () => {
    const uuid = '2e1f4c33-b91a-4e3e-9e42-4ff17b169d24';
    const token = 'a'.repeat(64);
    expect(getSafeDeepLinkParams(`?post=${uuid}&member=${uuid}&invite=${token}&auth=recovery&tracking=x`).toString())
      .toBe(`post=${uuid}&member=${uuid}&invite=${token}&auth=recovery`);
  });

  it('drops malformed identifiers and unrelated query values', () => {
    expect(getSafeDeepLinkParams('?post=javascript%3Aalert(1)&member=bad&invite=short&campaign=summer').toString()).toBe('');
  });

  it('builds a profile link under the active app base path', () => {
    const url = new URL(buildMemberShareUrl('2e1f4c33-b91a-4e3e-9e42-4ff17b169d24', 'https://moa.example'));
    expect(url.pathname).toBe(import.meta.env.BASE_URL);
    expect(url.searchParams.get('member')).toBe('2e1f4c33-b91a-4e3e-9e42-4ff17b169d24');
  });
});

