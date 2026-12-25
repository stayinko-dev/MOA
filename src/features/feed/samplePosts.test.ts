import { describe, expect, it } from 'vitest';
import { SAMPLE_POSTS } from './feedApi';
import { ko } from '../../i18n/ko';
import { en } from '../../i18n/en';

describe('sample posts and community terminology', () => {
  it('has six labeled photo samples', () => {
    expect(SAMPLE_POSTS).toHaveLength(6);
    expect(SAMPLE_POSTS.map((post) => post.id)).toEqual([
      'sample-hiking', 'sample-cooking', 'sample-yoga',
      'sample-ballet', 'sample-reading', 'sample-shop',
    ]);
    for (const post of SAMPLE_POSTS) {
      expect(post.sample).toBe(true);
      expect(post.body).toContain('[샘플');
      expect(post.imageUrls).toHaveLength(1);
      expect(post.imageUrls[0]).toContain('assets/samples/');
    }
  });

  it('calls rooms communities on screen', () => {
    expect(ko.home.community).toBe('커뮤니티');
    expect(ko.home.createGroup).toBe('커뮤니티 만들기');
    expect(ko.roomSpec.publicRoom).toBe('공개 커뮤니티');
    expect(JSON.stringify(ko.roomSpec)).not.toContain('방장');
    expect(en.home.community).toBe('Communities');
    expect(en.home.createGroup).toBe('Create a community');
    expect(JSON.stringify(en.roomSpec)).not.toMatch(/\broom\b/i);
  });
});
