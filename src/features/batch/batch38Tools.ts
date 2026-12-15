/**
 * Batch unit 38 pure logic, no migration:
 * 1. Scheduled / draft management: the composer already
 *    autosaves one draft and lists scheduled posts with a
 *    cancel button. This adds a draft summary, schedule
 *    buckets (overdue / today / tomorrow / this week /
 *    later), publish-now and push-back (+1h / +1d) through
 *    the existing posts status columns. An overdue row
 *    means the publisher job has not flipped it yet; the
 *    panel says so and publish-now is the honest fix.
 * 2. Comment mentions: comment bodies already render as
 *    plain text and only post mentions notify (trigger in
 *    the compose migration). Without a new migration the
 *    client cannot insert notifications for other members
 *    (RLS has no insert policy), so this unit adds mention
 *    suggestions while typing (post author + commenters),
 *    clickable mentions in comment bodies, and a "mentions
 *    of me" inbox derived from visible comments that name
 *    my username. It is labelled as derived, not as a
 *    server notification, and read state is not invented.
 * 3. Saved collection sharing: custom collections live on
 *    this device and saved_posts is private, so a
 *    collection cannot be opened by someone else. Sharing
 *    sends a text list of the collection's public posts
 *    (followers-only and sample posts are left out and
 *    counted), which is exactly what the recipient gets.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Draft bodies, comment
 * bodies, usernames, and collection names are never
 * reported.
 */

import { extractMentions } from '../feed/composeTools';

const DAY_MS = 86_400_000;
const MAX_SCHEDULE_MS = 75 * DAY_MS;

// --- 1. Scheduled / draft management ------------------------------

export type ScheduledBucket =
  | 'overdue' | 'today' | 'tomorrow' | 'week' | 'later';

export type ScheduledPostLike = {
  id: string;
  body: string;
  scheduledAt: string | null;
};

/** Which day bucket a scheduled time falls into. */
export function scheduledBucket(
  scheduledAt: string, now: Date = new Date(),
): ScheduledBucket {
  const at = new Date(scheduledAt).getTime();
  if (Number.isNaN(at) || at <= now.getTime()) return 'overdue';
  const startOf = (d: Date) => new Date(
    d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date(at)) - startOf(now)) / DAY_MS);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days <= 7) return 'week';
  return 'later';
}

/** Soonest first; rows without a readable time sink last. */
export function sortScheduledPosts<T extends ScheduledPostLike>(
  posts: T[],
): T[] {
  return [...posts].sort((a, b) => {
    const at = a.scheduledAt ? new Date(a.scheduledAt).getTime() : NaN;
    const bt = b.scheduledAt ? new Date(b.scheduledAt).getTime() : NaN;
    if (Number.isNaN(at) && Number.isNaN(bt)) return 0;
    if (Number.isNaN(at)) return 1;
    if (Number.isNaN(bt)) return -1;
    return at - bt;
  });
}

/**
 * Push a scheduled post back by whole hours. The new time
 * must stay in the future and inside the 75-day cap the
 * compose guard enforces; otherwise null (the UI disables
 * the button instead of posting an error after the fact).
 * An overdue post is pushed from now, not from its stale
 * time, so +1h always lands in the future.
 */
export function shiftedScheduledAt(
  scheduledAt: string, hours: number, now: Date = new Date(),
): string | null {
  const at = new Date(scheduledAt).getTime();
  const base = Number.isNaN(at) || at <= now.getTime()
    ? now.getTime() : at;
  const next = base + hours * 3_600_000;
  if (next <= now.getTime() || next > now.getTime() + MAX_SCHEDULE_MS) {
    return null;
  }
  return new Date(next).toISOString();
}

export type DraftSummary = {
  chars: number;
  topicCount: number;
  hasLocation: boolean;
  hasSchedule: boolean;
  meaningful: boolean;
};

/** What the autosaved draft currently holds, for the panel. */
export function summarizeDraft(input: {
  body: string;
  topics: string[];
  locationTag: string;
  scheduledLocal: string;
}): DraftSummary {
  const chars = input.body.trim().length;
  return {
    chars,
    topicCount: input.topics.length,
    hasLocation: input.locationTag.trim() !== '',
    hasSchedule: input.scheduledLocal.trim() !== '',
    meaningful: chars > 0 || input.topics.length > 0
      || input.locationTag.trim() !== '',
  };
}

// --- 2. Comment mentions ------------------------------------------

export type MentionPerson = {
  username: string;
  displayName: string;
};

/**
 * The @partial being typed at the very end of the text, or
 * null. "name@host" (email-shaped) is not a mention start,
 * matching extractMentions.
 */
export function activeMentionQuery(text: string): string | null {
  const match = text.match(/(^|\s)@([a-zA-Z0-9_.]{0,30})$/);
  return match ? match[2] : null;
}

/** Replace the trailing @partial with a full @username. */
export function applyMention(text: string, username: string): string {
  if (activeMentionQuery(text) === null) return text;
  return text.replace(/@([a-zA-Z0-9_.]{0,30})$/, `@${username} `);
}

/**
 * Mention suggestions from people already in the thread
 * (post author first, then commenters). Unique by
 * username, never myself, prefix matches before substring
 * matches, capped so the row stays short.
 */
export function mentionCandidates(
  people: MentionPerson[],
  query: string,
  myUsername: string | null,
  cap = 6,
): MentionPerson[] {
  const needle = query.trim().toLowerCase();
  const mine = (myUsername ?? '').toLowerCase();
  const seen = new Set<string>();
  const unique: MentionPerson[] = [];
  for (const person of people) {
    const username = (person.username ?? '').trim();
    const key = username.toLowerCase();
    if (!username || key === mine || seen.has(key)) continue;
    seen.add(key);
    unique.push({ username, displayName: person.displayName || username });
  }
  const matches = unique.filter((person) => {
    if (!needle) return true;
    return person.username.toLowerCase().includes(needle)
      || person.displayName.toLowerCase().includes(needle);
  });
  return matches
    .sort((a, b) => {
      const aPrefix = a.username.toLowerCase().startsWith(needle) ? 0 : 1;
      const bPrefix = b.username.toLowerCase().startsWith(needle) ? 0 : 1;
      return aPrefix - bPrefix;
    })
    .slice(0, cap);
}

/** True when the body @mentions this username (exact, not prefix). */
export function mentionsUsername(body: string, username: string): boolean {
  const target = username.trim().toLowerCase();
  if (!target) return false;
  return extractMentions(body).includes(target);
}

export type CommentMentionRow = {
  id: string;
  postId: string;
  authorId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
};

/**
 * The derived mention inbox: visible comments by other,
 * non-blocked members that @mention me, newest first.
 * Partial matches from the ilike pre-filter (@mina inside
 * @mina_runs) are dropped here.
 */
export function filterMyCommentMentions(
  rows: CommentMentionRow[],
  myUsername: string,
  myId: string | null,
  blockedIds: ReadonlySet<string> = new Set(),
  cap = 30,
): CommentMentionRow[] {
  return rows
    .filter((row) => row.authorId !== myId
      && !blockedIds.has(row.authorId)
      && mentionsUsername(row.body, myUsername))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, cap);
}

// --- 3. Saved collection sharing ----------------------------------

export type ShareableSavedPost = {
  body: string;
  username: string;
  visibility: 'public' | 'followers';
  sample: boolean;
};

export type CollectionShare = {
  text: string;
  included: number;
  /** Followers-only / sample posts left out of the text. */
  excluded: number;
  /** Public posts beyond the list cap, also left out. */
  overflow: number;
};

export const COLLECTION_SHARE_CAP = 10;

/**
 * Build the share text for one saved collection. Only
 * public, real posts go in; the header names the
 * collection and how many posts the list holds, and the
 * footer says the collection itself stays on my device
 * when anything was left out.
 */
export function buildCollectionShare(input: {
  collectionName: string;
  posts: ShareableSavedPost[];
  headerTemplate: string;
  lineTemplate: string;
  excludedTemplate: string;
}): CollectionShare {
  const shareable = input.posts.filter(
    (post) => !post.sample && post.visibility === 'public');
  const excluded = input.posts.length - shareable.length;
  const listed = shareable.slice(0, COLLECTION_SHARE_CAP);
  const overflow = shareable.length - listed.length;
  const lines = [
    input.headerTemplate
      .replaceAll('{name}', input.collectionName)
      .replaceAll('{count}', String(listed.length)),
  ];
  listed.forEach((post, index) => {
    const excerpt = post.body.replace(/\s+/g, ' ').trim().slice(0, 80);
    lines.push(input.lineTemplate
      .replaceAll('{index}', String(index + 1))
      .replaceAll('{excerpt}', excerpt)
      .replaceAll('{username}', post.username));
  });
  const leftOut = excluded + overflow;
  if (leftOut > 0) {
    lines.push(input.excludedTemplate
      .replaceAll('{count}', String(leftOut)));
  }
  return {
    text: lines.join('\n'),
    included: listed.length,
    excluded,
    overflow,
  };
}

// --- Admin aggregates ---------------------------------------------

export type Batch38AdminMetrics = {
  /** Scheduled posts still waiting for a future time. */
  scheduledUpcoming: number | null;
  /** Scheduled posts whose time passed (publisher behind). */
  scheduledOverdue: number | null;
  /** Members with a scheduled post waiting. */
  scheduledAuthors: number | null;
  /** Comments with an @mention in the last 90 days. */
  commentMentions90d: number | null;
  /** Members who mentioned someone in a comment (90d). */
  commentMentionAuthors90d: number | null;
  /** Distinct usernames mentioned in comments (90d). */
  commentMentionedMembers90d: number | null;
  /** Saved rows from the last 90 days. */
  savedRows90d: number | null;
  /** Members who saved something in 90 days. */
  savedMembers90d: number | null;
  /** Saved rows pointing at public posts (shareable). */
  savedPublicRows: number | null;
};

export const BATCH38_ADMIN_UNAVAILABLE: Batch38AdminMetrics = {
  scheduledUpcoming: null,
  scheduledOverdue: null,
  scheduledAuthors: null,
  commentMentions90d: null,
  commentMentionAuthors90d: null,
  commentMentionedMembers90d: null,
  savedRows90d: null,
  savedMembers90d: null,
  savedPublicRows: null,
};

export type Batch38AdminInput = {
  /** Scheduled post rows (status = scheduled). */
  scheduled: { authorId: string; scheduledAt: string }[] | null;
  /** Recent comments; bodies used only to find @mentions. */
  comments: {
    authorId: string; body: string; createdAt: string;
  }[] | null;
  /** Saved rows with the saved post's visibility. */
  saved: {
    userId: string; createdAt: string; visibility: string;
  }[] | null;
  now?: Date;
};

export function summarizeBatch38AdminMetrics(
  input: Batch38AdminInput,
): Batch38AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  const since90d = nowMs - 90 * DAY_MS;

  let scheduledUpcoming: number | null = null;
  let scheduledOverdue: number | null = null;
  let scheduledAuthors: number | null = null;
  if (input.scheduled) {
    const readable = input.scheduled.filter(
      (row) => !Number.isNaN(new Date(row.scheduledAt).getTime()));
    scheduledUpcoming = readable.filter(
      (row) => new Date(row.scheduledAt).getTime() > nowMs).length;
    scheduledOverdue = readable.length - scheduledUpcoming;
    scheduledAuthors = new Set(
      readable.map((row) => row.authorId).filter(Boolean)).size;
  }

  let commentMentions90d: number | null = null;
  let commentMentionAuthors90d: number | null = null;
  let commentMentionedMembers90d: number | null = null;
  if (input.comments) {
    const mentioning = input.comments.filter((comment) => {
      const at = new Date(comment.createdAt).getTime();
      return !Number.isNaN(at) && at >= since90d && at <= nowMs
        && extractMentions(comment.body).length > 0;
    });
    commentMentions90d = mentioning.length;
    commentMentionAuthors90d = new Set(
      mentioning.map((comment) => comment.authorId).filter(Boolean)).size;
    const mentioned = new Set<string>();
    for (const comment of mentioning) {
      for (const name of extractMentions(comment.body)) mentioned.add(name);
    }
    commentMentionedMembers90d = mentioned.size;
  }

  let savedRows90d: number | null = null;
  let savedMembers90d: number | null = null;
  let savedPublicRows: number | null = null;
  if (input.saved) {
    const recent = input.saved.filter((row) => {
      const at = new Date(row.createdAt).getTime();
      return !Number.isNaN(at) && at >= since90d && at <= nowMs;
    });
    savedRows90d = recent.length;
    savedMembers90d = new Set(
      recent.map((row) => row.userId).filter(Boolean)).size;
    savedPublicRows = input.saved.filter(
      (row) => row.visibility === 'public').length;
  }

  return {
    scheduledUpcoming,
    scheduledOverdue,
    scheduledAuthors,
    commentMentions90d,
    commentMentionAuthors90d,
    commentMentionedMembers90d,
    savedRows90d,
    savedMembers90d,
    savedPublicRows,
  };
}
