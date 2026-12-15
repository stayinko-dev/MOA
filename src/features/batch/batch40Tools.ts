/**
 * Batch unit 40 pure logic, no migration:
 * 1. Waitlist guidance when a meetup fills up. The queue
 *    already exists (RSVP time order, my position, manager
 *    promotion); this explains what happens next honestly:
 *    promotion is a manager action, not automatic, no
 *    probability is invented, and a seat that opens while
 *    a queue exists can still be taken by a direct RSVP
 *    today — the panel says so instead of promising the
 *    queue is served first.
 * 2. Group board weekly ranking: board posts from the
 *    last seven days ranked by the signals the board
 *    actually stores (photo, category, substance, pinned).
 *    Announcements stay out (they have their own section),
 *    and the week is compared with the previous week by
 *    post count only. The board has no likes, so no like
 *    count is invented.
 * 3. Challenge photo collection filters: period, review
 *    state, with-text only, name/text search, and sort,
 *    layered over the existing member filter. Filtering
 *    runs on check-ins already loaded; review state reads
 *    'pending' until the tools migration, and the panel
 *    keeps that honest by counting what is shown.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Meetup titles, board
 * bodies, member names, and check-in text are never
 * reported.
 */

const DAY_MS = 86_400_000;

// --- 1. Waitlist guidance -----------------------------------------

export type WaitlistGuideState =
  | 'hidden'
  /** Full, and I have not joined the queue yet. */
  | 'full-open'
  /** I am in the queue. */
  | 'waitlisted'
  /** Seats are open while a queue still exists. */
  | 'seat-open';

export type WaitlistGuide = {
  state: WaitlistGuideState;
  capacity: number | null;
  goingCount: number;
  waitlistCount: number;
  seatsLeft: number | null;
  /** My 1-based queue position, null when not waitlisted. */
  myPosition: number | null;
  /** People ahead of me in the queue. */
  ahead: number | null;
  /** People behind me in the queue. */
  behind: number | null;
  /**
   * Cancellations needed before my turn can come up:
   * my position when full, less when seats already opened.
   */
  spotsNeeded: number | null;
  /** Position I would take by joining the queue now. */
  joinPosition: number | null;
  /** Descriptive band only — never a probability. */
  band: 'next-up' | 'near' | 'deep' | null;
  /** Starts within 24 hours (queue decisions get urgent). */
  startsSoon: boolean;
};

export function waitlistGuide(input: {
  capacity: number | null;
  goingCount: number;
  waitlistCount: number;
  myPosition: number | null;
  waitlistedByMe: boolean;
  rsvpedByMe: boolean;
  past: boolean;
  sample?: boolean;
  seed?: boolean;
  startsAt: string;
  now?: Date;
}): WaitlistGuide {
  const now = input.now ?? new Date();
  const startsMs = new Date(input.startsAt).getTime();
  const startsSoon = !Number.isNaN(startsMs)
    && startsMs >= now.getTime()
    && startsMs - now.getTime() <= DAY_MS;
  const hidden: WaitlistGuide = {
    state: 'hidden',
    capacity: input.capacity,
    goingCount: input.goingCount,
    waitlistCount: input.waitlistCount,
    seatsLeft: input.capacity === null
      ? null : Math.max(0, input.capacity - input.goingCount),
    myPosition: null,
    ahead: null,
    behind: null,
    spotsNeeded: null,
    joinPosition: null,
    band: null,
    startsSoon,
  };
  if (input.past || input.sample || input.seed
    || input.capacity === null || input.capacity <= 0
    || input.rsvpedByMe) {
    return hidden;
  }
  const seatsLeft = Math.max(0, input.capacity - input.goingCount);
  const full = seatsLeft === 0;

  if (input.waitlistedByMe) {
    const position = input.myPosition !== null && input.myPosition > 0
      ? Math.min(input.myPosition, Math.max(1, input.waitlistCount))
      : null;
    return {
      ...hidden,
      state: 'waitlisted',
      seatsLeft,
      myPosition: position,
      ahead: position === null ? null : position - 1,
      behind: position === null
        ? null : Math.max(0, input.waitlistCount - position),
      spotsNeeded: position === null
        ? null : Math.max(0, position - seatsLeft),
      band: position === null ? null
        : position === 1 ? 'next-up'
          : position <= 3 ? 'near' : 'deep',
    };
  }
  if (full) {
    return {
      ...hidden,
      state: 'full-open',
      seatsLeft,
      joinPosition: input.waitlistCount + 1,
    };
  }
  if (input.waitlistCount > 0) {
    return { ...hidden, state: 'seat-open', seatsLeft };
  }
  return hidden;
}

// --- 2. Group board weekly ranking --------------------------------

export type WeeklyBoardPostRow = {
  id: string;
  body: string;
  displayName: string;
  userId: string;
  createdAt: string;
  kind: 'post' | 'announcement';
  pinnedAt: string | null;
  category: string;
  hasPhoto: boolean;
};

export type WeeklyBoardReason =
  | 'photo' | 'review' | 'question' | 'pinned' | 'substantial';

export type WeeklyBoardPost = WeeklyBoardPostRow & {
  rank: number;
  score: number;
  reasons: WeeklyBoardReason[];
};

export type WeeklyBoardSummary = {
  posts: WeeklyBoardPost[];
  /** Board posts (not announcements) in the last 7 days. */
  posts7d: number;
  authors7d: number;
  photoPosts7d: number;
  /** Board posts in the 7 days before that, for the delta. */
  postsPrev7d: number;
  /** posts7d - postsPrev7d; negative is a quieter week. */
  delta: number;
};

/**
 * Score from stored signals only. Freshness is the window
 * itself, so inside the week a newer post only breaks ties
 * instead of dominating the ranking.
 */
export function weeklyBoardPostScore(
  post: WeeklyBoardPostRow,
): { score: number; reasons: WeeklyBoardReason[] } {
  const reasons: WeeklyBoardReason[] = [];
  let score = 0;
  if (post.hasPhoto) {
    score += 20;
    reasons.push('photo');
  }
  if (post.category === 'review') {
    score += 15;
    reasons.push('review');
  } else if (post.category === 'photo') {
    score += 10;
  } else if (post.category === 'question') {
    score += 8;
    reasons.push('question');
  }
  if (post.pinnedAt) {
    score += 10;
    reasons.push('pinned');
  }
  const substance = Math.min(15, Math.floor(post.body.trim().length / 40));
  score += substance;
  if (substance >= 10) reasons.push('substantial');
  return { score, reasons };
}

export function weeklyBoardRanking(
  posts: WeeklyBoardPostRow[],
  now: Date = new Date(),
  limit = 5,
): WeeklyBoardSummary {
  const nowMs = now.getTime();
  const board = posts.filter((post) => post.kind !== 'announcement');
  const inWindow = (post: WeeklyBoardPostRow, fromMs: number, toMs: number) => {
    const at = new Date(post.createdAt).getTime();
    return !Number.isNaN(at) && at >= fromMs && at <= toMs;
  };
  const thisWeek = board.filter(
    (post) => inWindow(post, nowMs - 7 * DAY_MS, nowMs));
  const prevWeek = board.filter(
    (post) => inWindow(post, nowMs - 14 * DAY_MS, nowMs - 7 * DAY_MS - 1));
  const ranked = thisWeek
    .map((post) => ({ ...post, ...weeklyBoardPostScore(post) }))
    .sort((a, b) => b.score - a.score
      || b.createdAt.localeCompare(a.createdAt))
    .slice(0, Math.max(0, limit))
    .map((post, index) => ({ ...post, rank: index + 1 }));
  return {
    posts: ranked,
    posts7d: thisWeek.length,
    authors7d: new Set(thisWeek.map((post) => post.userId).filter(Boolean)).size,
    photoPosts7d: thisWeek.filter((post) => post.hasPhoto).length,
    postsPrev7d: prevWeek.length,
    delta: thisWeek.length - prevWeek.length,
  };
}

// --- 3. Challenge photo collection filters ------------------------

export type PhotoFilterPeriod = 'all' | '7d' | '30d';
export type PhotoFilterReview = 'all' | 'approved' | 'pending' | 'rejected';
export type PhotoFilterSort = 'newest' | 'oldest';

export type PhotoFilterOptions = {
  period: PhotoFilterPeriod;
  review: PhotoFilterReview;
  withTextOnly: boolean;
  query: string;
  sort: PhotoFilterSort;
};

export const DEFAULT_PHOTO_FILTERS: PhotoFilterOptions = {
  period: 'all',
  review: 'all',
  withTextOnly: false,
  query: '',
  sort: 'newest',
};

export type PhotoCheckinLike = {
  id: string;
  displayName: string;
  username: string;
  body: string;
  checkinDate: string;
  createdAt: string;
  reviewStatus: string;
};

function dayMs(value: string): number {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return NaN;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Filter loaded photo check-ins. Period counts back from
 * the newest check-in date in the list (not wall-clock
 * today), so an ended challenge still filters sensibly.
 */
export function filterChallengePhotos<T extends PhotoCheckinLike>(
  photos: T[],
  options: PhotoFilterOptions,
): T[] {
  const query = options.query.trim().toLowerCase();
  const newestDay = photos.reduce((max, photo) => {
    const at = dayMs(photo.checkinDate);
    return Number.isNaN(at) ? max : Math.max(max, at);
  }, -Infinity);
  const periodDays = options.period === '7d' ? 7
    : options.period === '30d' ? 30 : null;
  const filtered = photos.filter((photo) => {
    if (periodDays !== null && newestDay !== -Infinity) {
      const at = dayMs(photo.checkinDate);
      if (Number.isNaN(at) || at < newestDay - (periodDays - 1) * DAY_MS) {
        return false;
      }
    }
    if (options.review !== 'all' && photo.reviewStatus !== options.review) {
      return false;
    }
    if (options.withTextOnly && photo.body.trim() === '') return false;
    if (query) {
      const haystack = `${photo.displayName} ${photo.username} ${photo.body}`
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  const direction = options.sort === 'oldest' ? 1 : -1;
  return filtered.sort((a, b) => direction
    * (a.checkinDate.localeCompare(b.checkinDate)
      || a.createdAt.localeCompare(b.createdAt)));
}

/** True when any filter differs from the default view. */
export function photoFiltersActive(options: PhotoFilterOptions): boolean {
  return options.period !== DEFAULT_PHOTO_FILTERS.period
    || options.review !== DEFAULT_PHOTO_FILTERS.review
    || options.withTextOnly !== DEFAULT_PHOTO_FILTERS.withTextOnly
    || options.query.trim() !== ''
    || options.sort !== DEFAULT_PHOTO_FILTERS.sort;
}

// --- Admin aggregates ---------------------------------------------

export type Batch40AdminMetrics = {
  /** Upcoming meetups at capacity. */
  waitlistFullUpcoming: number | null;
  /** Members queued on upcoming meetups. */
  waitlistQueuedUpcoming: number | null;
  /** Queued members on meetups starting within 24 hours. */
  waitlistQueuedStarting24h: number | null;
  /** Group board posts in the last 7 days. */
  boardWeeklyPosts7d: number | null;
  /** Members who posted on a group board in 7 days. */
  boardWeeklyAuthors7d: number | null;
  /** Groups with board activity in 7 days. */
  boardWeeklyGroups7d: number | null;
  /** Photo check-ins in the last 30 days. */
  photoCheckins30d: number | null;
  /** Members with a photo check-in in 30 days. */
  photoCheckinAuthors30d: number | null;
  /** Photo check-ins that also carry text (30d). */
  photoCheckinsWithText30d: number | null;
};

export const BATCH40_ADMIN_UNAVAILABLE: Batch40AdminMetrics = {
  waitlistFullUpcoming: null,
  waitlistQueuedUpcoming: null,
  waitlistQueuedStarting24h: null,
  boardWeeklyPosts7d: null,
  boardWeeklyAuthors7d: null,
  boardWeeklyGroups7d: null,
  photoCheckins30d: null,
  photoCheckinAuthors30d: null,
  photoCheckinsWithText30d: null,
};

export type Batch40AdminInput = {
  /** Upcoming meetups with RSVP status counts. */
  meetups: {
    startsAt: string;
    capacity: number | null;
    goingCount: number;
    waitlistCount: number;
  }[] | null;
  /** Recent group board posts. */
  boardPosts: {
    communityId: string; userId: string; createdAt: string;
  }[] | null;
  /** Recent photo check-ins (photo_path present). */
  photoCheckins: {
    userId: string; checkinDate: string; hasText: boolean;
  }[] | null;
  now?: Date;
};

export function summarizeBatch40AdminMetrics(
  input: Batch40AdminInput,
): Batch40AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  let waitlistFullUpcoming: number | null = null;
  let waitlistQueuedUpcoming: number | null = null;
  let waitlistQueuedStarting24h: number | null = null;
  if (input.meetups) {
    const upcoming = input.meetups.filter((meetup) => {
      const at = new Date(meetup.startsAt).getTime();
      return !Number.isNaN(at) && at >= nowMs;
    });
    waitlistFullUpcoming = upcoming.filter(
      (meetup) => meetup.capacity !== null && meetup.capacity > 0
        && meetup.goingCount >= meetup.capacity).length;
    waitlistQueuedUpcoming = upcoming.reduce(
      (sum, meetup) => sum + Math.max(0, meetup.waitlistCount), 0);
    waitlistQueuedStarting24h = upcoming
      .filter((meetup) => new Date(meetup.startsAt).getTime()
        <= nowMs + DAY_MS)
      .reduce((sum, meetup) => sum + Math.max(0, meetup.waitlistCount), 0);
  }

  let boardWeeklyPosts7d: number | null = null;
  let boardWeeklyAuthors7d: number | null = null;
  let boardWeeklyGroups7d: number | null = null;
  if (input.boardPosts) {
    const recent = input.boardPosts.filter((post) => {
      const at = new Date(post.createdAt).getTime();
      return !Number.isNaN(at) && at >= nowMs - 7 * DAY_MS && at <= nowMs;
    });
    boardWeeklyPosts7d = recent.length;
    boardWeeklyAuthors7d = new Set(
      recent.map((post) => post.userId).filter(Boolean)).size;
    boardWeeklyGroups7d = new Set(
      recent.map((post) => post.communityId).filter(Boolean)).size;
  }

  let photoCheckins30d: number | null = null;
  let photoCheckinAuthors30d: number | null = null;
  let photoCheckinsWithText30d: number | null = null;
  if (input.photoCheckins) {
    const todayMs = Date.UTC(
      now.getFullYear(), now.getMonth(), now.getDate());
    const recent = input.photoCheckins.filter((checkin) => {
      const at = dayMs(checkin.checkinDate);
      return !Number.isNaN(at)
        && at >= todayMs - 29 * DAY_MS && at <= todayMs;
    });
    photoCheckins30d = recent.length;
    photoCheckinAuthors30d = new Set(
      recent.map((checkin) => checkin.userId).filter(Boolean)).size;
    photoCheckinsWithText30d = recent.filter(
      (checkin) => checkin.hasText).length;
  }

  return {
    waitlistFullUpcoming,
    waitlistQueuedUpcoming,
    waitlistQueuedStarting24h,
    boardWeeklyPosts7d,
    boardWeeklyAuthors7d,
    boardWeeklyGroups7d,
    photoCheckins30d,
    photoCheckinAuthors30d,
    photoCheckinsWithText30d,
  };
}
