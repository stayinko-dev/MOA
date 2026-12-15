/**
 * Batch unit 8 pure helpers, three units in one PR, no migration:
 * 1. My photos: every image on my own posts, flattened into one
 *    gallery (post_media rows I already own; nothing new stored).
 * 2. Meetup review photos: event_reviews has no photo column and
 *    no migration is allowed, so the strip honestly shows board
 *    posts in the review/photo categories, with a photo, written
 *    at or after the meetup started. It never claims a board
 *    photo was attached to a star review.
 * 3. My Shorts: my own video posts as one list (a Short is a post
 *    whose post_media row is a video).
 * Admin aggregates derive from existing post_media /
 * community_posts rows only; unreadable input stays null
 * (preparing), never a fake 0. No path, body, or member identity
 * leaves the admin summarizer.
 */

export type MyMediaItem = {
  mediaType: string;
  /** Signed URL, or null when signing failed for this row. */
  url: string | null;
  position: number;
};

export type MyMediaPost = {
  id: string;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  media: MyMediaItem[];
};

export type MyPhoto = {
  postId: string;
  url: string;
  position: number;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
};

export type MyShort = {
  postId: string;
  videoUrl: string;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  photoCount: number;
};

function byNewest(a: { createdAt: string }, b: { createdAt: string }): number {
  return b.createdAt.localeCompare(a.createdAt);
}

/**
 * Flatten my photo posts into one gallery, newest post first and
 * position order inside a post. Rows whose signed URL failed are
 * skipped (a broken tile helps nobody) and the same URL never
 * appears twice. Pure.
 */
export function collectMyPhotos(posts: MyMediaPost[]): MyPhoto[] {
  const seen = new Set<string>();
  const photos: MyPhoto[] = [];
  for (const post of [...posts].sort(byNewest)) {
    const images = post.media
      .filter((item) => item.mediaType === 'image' && item.url)
      .sort((a, b) => a.position - b.position);
    for (const image of images) {
      const url = image.url as string;
      if (seen.has(url)) continue;
      seen.add(url);
      photos.push({
        postId: post.id,
        url,
        position: image.position,
        body: post.body,
        createdAt: post.createdAt,
        likeCount: post.likeCount,
        commentCount: post.commentCount,
      });
    }
  }
  return photos;
}

/**
 * My Shorts: one entry per post that carries a playable video,
 * newest first. A post with several video rows shows its first
 * (lowest position) video, matching the Shorts feed. Pure.
 */
export function collectMyShorts(posts: MyMediaPost[]): MyShort[] {
  const shorts: MyShort[] = [];
  for (const post of [...posts].sort(byNewest)) {
    const video = post.media
      .filter((item) => item.mediaType === 'video' && item.url)
      .sort((a, b) => a.position - b.position)[0];
    if (!video?.url) continue;
    shorts.push({
      postId: post.id,
      videoUrl: video.url,
      body: post.body,
      createdAt: post.createdAt,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      photoCount: post.media
        .filter((item) => item.mediaType === 'image' && item.url).length,
    });
  }
  return shorts;
}

export type MyMediaSummary = {
  photos: number;
  photoPosts: number;
  shorts: number;
  /** Newest photo or Short timestamp, if any. */
  latestAt: string | null;
};

/** Counts behind the gallery/list headers. Pure. */
export function summarizeMyMedia(posts: MyMediaPost[]): MyMediaSummary {
  const photos = collectMyPhotos(posts);
  const shorts = collectMyShorts(posts);
  const stamps = [...photos, ...shorts]
    .map((item) => item.createdAt)
    .filter((value) => !Number.isNaN(Date.parse(value)))
    .sort();
  return {
    photos: photos.length,
    photoPosts: new Set(photos.map((photo) => photo.postId)).size,
    shorts: shorts.length,
    latestAt: stamps.length > 0 ? stamps[stamps.length - 1] : null,
  };
}

// ------------------------------------------- meetup review photos

export type ReviewBoardPost = {
  id: string;
  kind: string;
  category: string;
  photoUrl: string | null;
  body: string;
  displayName: string;
  username: string;
  createdAt: string;
};

export type ReviewPhoto = {
  postId: string;
  url: string;
  body: string;
  authorLabel: string;
  category: 'review' | 'photo';
  createdAt: string;
};

export const MAX_REVIEW_PHOTOS = 12;

/**
 * Photos members shared about this meetup, within what the schema
 * honestly supports: board posts (not announcements) in the
 * review or photo category, carrying a photo, written at or
 * after the meetup started. Older board photos belong to earlier
 * meetups of the same group and stay out. Newest first, one tile
 * per photo URL. Pure.
 */
export function collectReviewPhotos(
  posts: ReviewBoardPost[],
  startsAt: string,
  limit: number = MAX_REVIEW_PHOTOS,
): ReviewPhoto[] {
  const start = Date.parse(startsAt);
  if (Number.isNaN(start)) return [];
  const seen = new Set<string>();
  const photos: ReviewPhoto[] = [];
  for (const post of [...posts].sort(byNewest)) {
    if (post.kind === 'announcement') continue;
    if (post.category !== 'review' && post.category !== 'photo') continue;
    if (!post.photoUrl || seen.has(post.photoUrl)) continue;
    const at = Date.parse(post.createdAt);
    if (Number.isNaN(at) || at < start) continue;
    seen.add(post.photoUrl);
    photos.push({
      postId: post.id,
      url: post.photoUrl,
      body: post.body,
      authorLabel: post.displayName || post.username,
      category: post.category,
      createdAt: post.createdAt,
    });
    if (photos.length >= Math.max(0, limit)) break;
  }
  return photos;
}

// ------------------------------------------------------- admin metrics

export type Batch8MediaRow = {
  postId: string;
  userId: string | null;
  mediaType: string;
  createdAt: string;
};

export type Batch8BoardRow = {
  communityId: string;
  category: string | null;
  hasPhoto: boolean;
  createdAt: string;
};

export type Batch8AdminMetrics = {
  /** Posts carrying at least one photo. */
  photoPosts: number | null;
  /** Photo rows in total. */
  photosTotal: number | null;
  /** Members who have posted a photo. */
  photoAuthors: number | null;
  /** Board review/photo posts carrying a photo. */
  reviewPhotoPosts: number | null;
  /** Groups with at least one such post. */
  reviewPhotoGroups: number | null;
  /** Such posts in the last 30 days. */
  reviewPhotos30d: number | null;
  /** Shorts (posts carrying a video). */
  shortsTotal: number | null;
  /** Members who have posted a Short. */
  shortsAuthors: number | null;
  /** Video rows added in the last 30 days. */
  shorts30d: number | null;
};

export const BATCH8_ADMIN_UNAVAILABLE: Batch8AdminMetrics = {
  photoPosts: null,
  photosTotal: null,
  photoAuthors: null,
  reviewPhotoPosts: null,
  reviewPhotoGroups: null,
  reviewPhotos30d: null,
  shortsTotal: null,
  shortsAuthors: null,
  shorts30d: null,
};

const DAY_MS = 24 * 3600_000;
export const BATCH8_WINDOW_DAYS = 30;

function withinWindow(createdAt: string, now: Date): boolean {
  const at = Date.parse(createdAt);
  return !Number.isNaN(at)
    && at >= now.getTime() - BATCH8_WINDOW_DAYS * DAY_MS
    && at <= now.getTime();
}

/**
 * Admin aggregates for the three units. Counts only: no storage
 * path, body, or member id leaves this function. A null input
 * (table or category/photo columns unreadable) keeps its metrics
 * null instead of a fake 0. Pure.
 */
export function summarizeBatch8AdminMetrics(input: {
  media: Batch8MediaRow[] | null;
  board: Batch8BoardRow[] | null;
  now?: Date;
}): Batch8AdminMetrics {
  const now = input.now ?? new Date();

  let photoPosts: number | null = null;
  let photosTotal: number | null = null;
  let photoAuthors: number | null = null;
  let shortsTotal: number | null = null;
  let shortsAuthors: number | null = null;
  let shorts30d: number | null = null;
  if (input.media) {
    const images = input.media.filter((row) => row.mediaType === 'image');
    const videos = input.media.filter((row) => row.mediaType === 'video');
    photoPosts = new Set(images.map((row) => row.postId)).size;
    photosTotal = images.length;
    photoAuthors = new Set(
      images.map((row) => row.userId).filter(Boolean),
    ).size;
    shortsTotal = new Set(videos.map((row) => row.postId)).size;
    shortsAuthors = new Set(
      videos.map((row) => row.userId).filter(Boolean),
    ).size;
    shorts30d = videos
      .filter((row) => withinWindow(row.createdAt, now)).length;
  }

  let reviewPhotoPosts: number | null = null;
  let reviewPhotoGroups: number | null = null;
  let reviewPhotos30d: number | null = null;
  if (input.board) {
    const reviewPhotos = input.board.filter((row) => row.hasPhoto
      && (row.category === 'review' || row.category === 'photo'));
    reviewPhotoPosts = reviewPhotos.length;
    reviewPhotoGroups = new Set(
      reviewPhotos.map((row) => row.communityId),
    ).size;
    reviewPhotos30d = reviewPhotos
      .filter((row) => withinWindow(row.createdAt, now)).length;
  }

  return {
    photoPosts,
    photosTotal,
    photoAuthors,
    reviewPhotoPosts,
    reviewPhotoGroups,
    reviewPhotos30d,
    shortsTotal,
    shortsAuthors,
    shorts30d,
  };
}
