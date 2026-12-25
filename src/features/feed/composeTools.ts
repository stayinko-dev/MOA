import type { PostVisibility } from './feedApi';

/**
 * Compose unit: device draft autosave, hashtags/mentions, location
 * tag, scheduled-post validation, basic photo editing order, and
 * admin compose metrics. Pure helpers so every rule is unit-tested;
 * the screen and APIs stay thin.
 *
 * Design notes (Instagram/Facebook-standard, admin-connected):
 * - Drafts autosave on this device only (like Instagram's local
 *   draft). A server copy (post_drafts, migration file only) syncs
 *   text fields across devices once applied; photos never leave the
 *   device until publish, so a restored draft says so honestly.
 * - Scheduling is Facebook-style: pick a future time, the post is
 *   stored as scheduled and only the author sees it until the
 *   publish job flips it live. Until the migration + job exist the
 *   composer keeps the text and says scheduling is preparing —
 *   nothing is silently posted early.
 * - Hashtags/mentions parse from the body (the body stays the
 *   source of truth), render as links, and are indexed server-side
 *   by trigger for admin volume counts. Mention notifications go
 *   through the existing notification path.
 * - Location is a free-text place tag (Instagram-style label).
 *   No coordinates are collected or stored, ever.
 */

export const COMPOSE_DRAFT_KEY = 'moa-compose-draft-v1';
export const MAX_LOCATION_LENGTH = 60;
export const MAX_HASHTAGS = 10;
export const MAX_MENTIONS = 10;
/** Facebook allows scheduling up to 75 days out; keep the same cap. */
export const MAX_SCHEDULE_DAYS = 75;

export type ComposeDraft = {
  body: string;
  topics: string[];
  visibility: PostVisibility;
  locationTag: string;
  /** datetime-local value ('' = publish now). */
  scheduledLocal: string;
  savedAt: string;
};

export const EMPTY_COMPOSE_DRAFT: ComposeDraft = {
  body: '', topics: [], visibility: 'public', locationTag: '',
  scheduledLocal: '', savedAt: '',
};

/** A draft is worth restoring only when the member typed something. */
export function isMeaningfulDraft(draft: ComposeDraft): boolean {
  return draft.body.trim() !== '' || draft.locationTag.trim() !== ''
    || draft.topics.length > 0;
}

export function serializeComposeDraft(draft: ComposeDraft): string {
  return JSON.stringify(draft);
}

/** Parse a stored draft; anything malformed reads as no draft. */
export function parseComposeDraft(raw: string | null): ComposeDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ComposeDraft>;
    if (!value || typeof value !== 'object') return null;
    const draft: ComposeDraft = {
      body: typeof value.body === 'string' ? value.body.slice(0, 500) : '',
      topics: Array.isArray(value.topics)
        ? value.topics.filter((t): t is string => typeof t === 'string').slice(0, 3)
        : [],
      visibility: value.visibility === 'followers' ? 'followers' : 'public',
      locationTag: typeof value.locationTag === 'string'
        ? value.locationTag.slice(0, MAX_LOCATION_LENGTH) : '',
      scheduledLocal: typeof value.scheduledLocal === 'string'
        ? value.scheduledLocal : '',
      savedAt: typeof value.savedAt === 'string' ? value.savedAt : '',
    };
    return isMeaningfulDraft(draft) ? draft : null;
  } catch {
    return null;
  }
}

/**
 * Merge a server draft with the device draft: the newer savedAt
 * wins (last write wins, like Instagram/Facebook draft sync).
 * Returns the winner, or null when neither is meaningful.
 */
export function mergeComposeDrafts(
  device: ComposeDraft | null, server: ComposeDraft | null,
): ComposeDraft | null {
  const usable = [device, server].filter(
    (draft): draft is ComposeDraft => !!draft && isMeaningfulDraft(draft));
  if (usable.length === 0) return null;
  return usable.sort(
    (a, b) => Date.parse(b.savedAt || '') - Date.parse(a.savedAt || ''))[0];
}

// ------------------------------------------------------ hashtags/mentions

const HASHTAG_PATTERN = /#([\p{L}\p{N}_]{1,30})/gu;
const MENTION_PATTERN = /@([a-zA-Z0-9_.]{3,30})/g;

/** Unique hashtags (without #), first-seen order, capped. */
export function extractHashtags(body: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const match of body.matchAll(HASHTAG_PATTERN)) {
    const tag = match[1];
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length >= MAX_HASHTAGS) break;
  }
  return tags;
}

/** Unique mentioned usernames (without @), lowercased, capped. */
export function extractMentions(body: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const match of body.matchAll(MENTION_PATTERN)) {
    // Emails are blocked by the personal-data guard, but a stray
    // "name@host" must not become a mention of "host".
    const before = body[match.index - 1];
    if (before && /[\p{L}\p{N}_.]/u.test(before)) continue;
    const name = match[1].replace(/\.+$/, '').toLowerCase();
    if (name.length < 3 || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
    if (names.length >= MAX_MENTIONS) break;
  }
  return names;
}

export type BodySegment =
  | { kind: 'text'; text: string }
  | { kind: 'hashtag'; text: string; tag: string }
  | { kind: 'mention'; text: string; username: string };

/**
 * Split a post body into text/hashtag/mention segments for link
 * rendering. Concatenating segment text always returns the body.
 */
export function segmentBody(body: string): BodySegment[] {
  const pattern = /#([\p{L}\p{N}_]{1,30})|@([a-zA-Z0-9_.]{3,30})/gu;
  const segments: BodySegment[] = [];
  let cursor = 0;
  for (const match of body.matchAll(pattern)) {
    const index = match.index;
    if (match[2] !== undefined) {
      const before = body[index - 1];
      if (before && /[\p{L}\p{N}_.]/u.test(before)) continue;
    }
    if (index > cursor) {
      segments.push({ kind: 'text', text: body.slice(cursor, index) });
    }
    if (match[1] !== undefined) {
      segments.push({ kind: 'hashtag', text: match[0], tag: match[1] });
    } else {
      const username = match[2].replace(/\.+$/, '');
      segments.push({
        kind: 'mention',
        text: `@${username}`,
        username: username.toLowerCase(),
      });
      cursor = index + 1 + username.length;
      continue;
    }
    cursor = index + match[0].length;
  }
  if (cursor < body.length) {
    segments.push({ kind: 'text', text: body.slice(cursor) });
  }
  return segments;
}

// ------------------------------------------------------------ location tag

/**
 * Keep a free-text place tag exactly as typed (special characters and
 * spacing included); only the ends are trimmed and the visible input
 * length cap applies. Empty stays empty.
 * Coordinates are never collected; this is a label only.
 */
export function normalizeLocationTag(raw: string): string {
  return raw.trim().slice(0, MAX_LOCATION_LENGTH).trim();
}

// -------------------------------------------------------------- scheduling

export type ScheduleCheck =
  | { ok: true; scheduledAt: string | null }
  | { ok: false; reason: 'past' | 'too-far' | 'invalid' };

/**
 * Validate a datetime-local schedule value against now. Empty means
 * publish immediately. The stored value is an ISO timestamp; the
 * publish job (migration) flips the post live at that time.
 */
export function checkSchedule(
  scheduledLocal: string, now: Date = new Date(),
): ScheduleCheck {
  const value = scheduledLocal.trim();
  if (!value) return { ok: true, scheduledAt: null };
  const when = new Date(value);
  if (Number.isNaN(when.getTime())) return { ok: false, reason: 'invalid' };
  if (when.getTime() <= now.getTime()) return { ok: false, reason: 'past' };
  if (when.getTime() > now.getTime() + MAX_SCHEDULE_DAYS * 24 * 3600_000) {
    return { ok: false, reason: 'too-far' };
  }
  return { ok: true, scheduledAt: when.toISOString() };
}

// ------------------------------------------------------------ photo editing

export type PhotoEdit = {
  /** Quarter turns clockwise, 0-3. Applied to pixels at publish. */
  rotation: 0 | 1 | 2 | 3;
  /** Center-crop ratio applied at publish; 'original' keeps framing. */
  crop: 'original' | 'square' | 'portrait' | 'landscape';
};

export const DEFAULT_PHOTO_EDIT: PhotoEdit = { rotation: 0, crop: 'original' };

export function rotatePhotoEdit(edit: PhotoEdit): PhotoEdit {
  return { ...edit, rotation: ((edit.rotation + 1) % 4) as PhotoEdit['rotation'] };
}

/** Move one photo earlier/later; position 0 is the cover photo. */
export function movePhoto<T>(photos: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= photos.length
    || target < 0 || target >= photos.length) return photos;
  const next = [...photos];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Make one photo the cover (first position), keeping the rest in order. */
export function makeCoverPhoto<T>(photos: T[], index: number): T[] {
  if (index <= 0 || index >= photos.length) return photos;
  return [photos[index], ...photos.filter((_, i) => i !== index)];
}

/**
 * Source rectangle for a center crop to the edit's ratio, in source
 * pixels. 'original' returns the full frame.
 */
export function cropRect(
  width: number, height: number, crop: PhotoEdit['crop'],
): { x: number; y: number; width: number; height: number } {
  const ratios = { square: 1, portrait: 4 / 5, landscape: 16 / 9 } as const;
  if (crop === 'original' || width <= 0 || height <= 0) {
    return { x: 0, y: 0, width, height };
  }
  const ratio = ratios[crop];
  if (width / height > ratio) {
    const croppedWidth = Math.round(height * ratio);
    return {
      x: Math.round((width - croppedWidth) / 2), y: 0,
      width: croppedWidth, height,
    };
  }
  const croppedHeight = Math.round(width / ratio);
  return {
    x: 0, y: Math.round((height - croppedHeight) / 2),
    width, height: croppedHeight,
  };
}

// ------------------------------------------------------------ admin metrics

export type ComposeAdminMetrics = {
  drafts: number | null;
  scheduledPosts: number | null;
  hashtagPosts: number | null;
  mentionPosts: number | null;
  locationPosts: number | null;
};

export const COMPOSE_ADMIN_UNAVAILABLE: ComposeAdminMetrics = {
  drafts: null, scheduledPosts: null, hashtagPosts: null,
  mentionPosts: null, locationPosts: null,
};

/**
 * Parse the admin_compose_metrics() RPC payload. Anything missing
 * or malformed stays null (preparing), never a fake zero. Counts
 * only: draft/scheduled bodies are never exposed to admins.
 */
export function summarizeComposeAdminMetrics(
  data: unknown,
): ComposeAdminMetrics {
  if (!data || typeof data !== 'object') return { ...COMPOSE_ADMIN_UNAVAILABLE };
  const row = data as Record<string, unknown>;
  const num = (key: string): number | null =>
    typeof row[key] === 'number' && Number.isFinite(row[key])
      ? row[key] as number : null;
  return {
    drafts: num('drafts'),
    scheduledPosts: num('scheduled_posts'),
    hashtagPosts: num('hashtag_posts'),
    mentionPosts: num('mention_posts'),
    locationPosts: num('location_posts'),
  };
}
