import { describe, expect, it } from 'vitest';
import {
  collectMyPhotos, collectMyShorts, collectReviewPhotos,
  summarizeBatch8AdminMetrics, summarizeMyMedia,
  type MyMediaPost, type ReviewBoardPost,
} from './batch8Tools';

const post = (patch: Partial<MyMediaPost>): MyMediaPost => ({
  id: 'p1',
  body: '',
  createdAt: '2026-12-10T00:00:00.000Z',
  likeCount: 0,
  commentCount: 0,
  media: [],
  ...patch,
});

describe('my photos gallery', () => {
  it('flattens newest first, position order inside a post, skipping unsigned and duplicate urls', () => {
    const photos = collectMyPhotos([
      post({
        id: 'old',
        createdAt: '2026-12-01T00:00:00.000Z',
        media: [{ mediaType: 'image', url: 'a', position: 0 }],
      }),
      post({
        id: 'new',
        createdAt: '2026-12-12T00:00:00.000Z',
        media: [
          { mediaType: 'image', url: 'c', position: 2 },
          { mediaType: 'video', url: 'v', position: 3 },
          { mediaType: 'image', url: null, position: 1 },
          { mediaType: 'image', url: 'b', position: 0 },
          { mediaType: 'image', url: 'a', position: 4 },
        ],
      }),
    ]);
    expect(photos.map((photo) => photo.url)).toEqual(['b', 'c', 'a']);
    expect(photos[0].postId).toBe('new');
  });

  it('returns an empty gallery when I have no photo posts', () => {
    expect(collectMyPhotos([])).toEqual([]);
    expect(collectMyPhotos([post({
      media: [{ mediaType: 'video', url: 'v', position: 0 }],
    })])).toEqual([]);
  });
});

describe('my Shorts list', () => {
  it('keeps one playable video per post, newest first', () => {
    const shorts = collectMyShorts([
      post({
        id: 'old',
        createdAt: '2026-12-01T00:00:00.000Z',
        media: [{ mediaType: 'video', url: 'v1', position: 0 }],
      }),
      post({
        id: 'photo-only',
        createdAt: '2026-12-13T00:00:00.000Z',
        media: [{ mediaType: 'image', url: 'a', position: 0 }],
      }),
      post({
        id: 'new',
        createdAt: '2026-12-12T00:00:00.000Z',
        media: [
          { mediaType: 'video', url: 'v3', position: 2 },
          { mediaType: 'image', url: 'b', position: 0 },
          { mediaType: 'video', url: 'v2', position: 1 },
        ],
      }),
      post({
        id: 'unsigned',
        createdAt: '2026-12-14T00:00:00.000Z',
        media: [{ mediaType: 'video', url: null, position: 0 }],
      }),
    ]);
    expect(shorts.map((short) => short.postId)).toEqual(['new', 'old']);
    expect(shorts[0].videoUrl).toBe('v2');
    expect(shorts[0].photoCount).toBe(1);
  });

  it('summarizes photos, photo posts, shorts, and the latest stamp', () => {
    const summary = summarizeMyMedia([
      post({
        id: 'a',
        createdAt: '2026-12-10T00:00:00.000Z',
        media: [
          { mediaType: 'image', url: 'a1', position: 0 },
          { mediaType: 'image', url: 'a2', position: 1 },
          { mediaType: 'video', url: 'av', position: 2 },
        ],
      }),
      post({
        id: 'b',
        createdAt: '2026-12-12T00:00:00.000Z',
        media: [{ mediaType: 'image', url: 'b1', position: 0 }],
      }),
    ]);
    expect(summary).toEqual({
      photos: 3,
      photoPosts: 2,
      shorts: 1,
      latestAt: '2026-12-12T00:00:00.000Z',
    });
    expect(summarizeMyMedia([]).latestAt).toBeNull();
  });
});

describe('meetup review photos', () => {
  const board = (patch: Partial<ReviewBoardPost>): ReviewBoardPost => ({
    id: 'b1',
    kind: 'post',
    category: 'review',
    photoUrl: 'photo',
    body: '',
    displayName: 'Mina',
    username: 'mina',
    createdAt: '2026-12-12T00:00:00.000Z',
    ...patch,
  });
  const startsAt = '2026-12-10T10:00:00.000Z';

  it('shows review/photo board photos from after the meetup started, newest first', () => {
    const photos = collectReviewPhotos([
      board({ id: 'before', photoUrl: 'before', createdAt: '2026-12-09T00:00:00.000Z' }),
      board({ id: 'general', category: 'general', photoUrl: 'general' }),
      board({ id: 'notice', kind: 'announcement', photoUrl: 'notice' }),
      board({ id: 'no-photo', photoUrl: null }),
      board({ id: 'review', photoUrl: 'r', createdAt: '2026-12-11T00:00:00.000Z' }),
      board({
        id: 'photo', category: 'photo', photoUrl: 'p',
        createdAt: '2026-12-13T00:00:00.000Z', displayName: '',
      }),
      board({
        id: 'dupe', category: 'photo', photoUrl: 'p',
        createdAt: '2026-12-14T00:00:00.000Z',
      }),
    ], startsAt);
    expect(photos.map((photo) => photo.postId)).toEqual(['dupe', 'review']);
    expect(photos[0].category).toBe('photo');
  });

  it('returns nothing for an invalid meetup start or no board photos', () => {
    expect(collectReviewPhotos([board({})], 'not-a-date')).toEqual([]);
    expect(collectReviewPhotos([], startsAt)).toEqual([]);
  });
});

describe('batch 8 admin metrics', () => {
  const now = new Date('2026-12-15T00:00:00.000Z');

  it('derives photo, review-photo, and Shorts counts from existing rows', () => {
    const metrics = summarizeBatch8AdminMetrics({
      now,
      media: [
        { postId: 'p1', userId: 'u1', mediaType: 'image', createdAt: '2026-12-14T00:00:00.000Z' },
        { postId: 'p1', userId: 'u1', mediaType: 'image', createdAt: '2026-12-14T00:00:00.000Z' },
        { postId: 'p2', userId: 'u2', mediaType: 'image', createdAt: '2026-10-01T00:00:00.000Z' },
        { postId: 'p3', userId: 'u1', mediaType: 'video', createdAt: '2026-12-14T00:00:00.000Z' },
        { postId: 'p4', userId: 'u3', mediaType: 'video', createdAt: '2026-10-01T00:00:00.000Z' },
        { postId: 'p5', userId: null, mediaType: 'video', createdAt: '2026-12-20T00:00:00.000Z' },
      ],
      board: [
        { communityId: 'g1', category: 'review', hasPhoto: true, createdAt: '2026-12-14T00:00:00.000Z' },
        { communityId: 'g1', category: 'photo', hasPhoto: true, createdAt: '2026-10-01T00:00:00.000Z' },
        { communityId: 'g2', category: 'general', hasPhoto: true, createdAt: '2026-12-14T00:00:00.000Z' },
        { communityId: 'g2', category: 'review', hasPhoto: false, createdAt: '2026-12-14T00:00:00.000Z' },
      ],
    });
    expect(metrics).toEqual({
      photoPosts: 2,
      photosTotal: 3,
      photoAuthors: 2,
      reviewPhotoPosts: 2,
      reviewPhotoGroups: 1,
      reviewPhotos30d: 1,
      shortsTotal: 3,
      shortsAuthors: 2,
      shorts30d: 1,
    });
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    const metrics = summarizeBatch8AdminMetrics({
      now, media: null, board: null,
    });
    expect(Object.values(metrics).every((value) => value === null)).toBe(true);
    const partial = summarizeBatch8AdminMetrics({ now, media: [], board: null });
    expect(partial.photosTotal).toBe(0);
    expect(partial.reviewPhotoPosts).toBeNull();
  });
});
