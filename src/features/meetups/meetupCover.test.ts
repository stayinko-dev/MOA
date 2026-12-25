import { describe, expect, it } from 'vitest';
import { meetupCoverUrl } from './meetupCover';

describe('meetupCoverUrl', () => {
  it('keeps an uploaded cover', () => {
    expect(meetupCoverUrl('https://example.com/a.jpg', 'Books'))
      .toBe('https://example.com/a.jpg');
  });

  it('gives sample meetup topics a photo', () => {
    expect(meetupCoverUrl(null, 'Books')).toContain('assets/samples/reading.svg');
    expect(meetupCoverUrl(null, 'Running')).toContain('assets/samples/running.svg');
    expect(meetupCoverUrl(null, 'Cooking')).toContain('assets/samples/cooking.svg');
  });

  it('falls back to a default photo for unknown topics', () => {
    expect(meetupCoverUrl(null, 'Whatever')).toContain('assets/samples/shop.svg');
    expect(meetupCoverUrl(undefined, null)).toContain('assets/samples/shop.svg');
  });
});
