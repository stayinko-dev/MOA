/**
 * Batch unit 4 pure helpers, three units in one PR, no migration:
 * 1. Notification deep-link target resolution (meetup vs group vs
 *    challenge vs post vs member), so a tap lands on the exact
 *    detail instead of a generic list.
 * 2. Message unread collection + device-pinned conversations.
 * 3. Profile share link + a dependency-free QR encoder (byte mode,
 *    ECC level M, versions 1-10) rendered as an SVG grid.
 * Admin aggregates derive from existing notifications / messages /
 * profiles rows only; unreadable input stays null (preparing).
 */
import type { AppNotification } from '../notifications/notificationsApi';

// ------------------------------------------------ notification target

export type NotificationTargetKind =
  | 'post' | 'meetup' | 'group' | 'challenge' | 'member'
  | 'meetups' | 'groups' | 'challenges' | 'none';

export type NotificationTarget = {
  kind: NotificationTargetKind;
  id: string | null;
};

const MEETUP_TYPES = new Set([
  'rsvp', 'meetup_reminder', 'meetup_announcement',
  'waitlist_promoted', 'meetup_rescheduled', 'review_request',
]);
const CHALLENGE_TYPES = new Set([
  'challenge_joined', 'challenge_checkin', 'challenge_completed',
  'challenge_reminder', 'challenge_announcement',
  'challenge_checkin_approved', 'challenge_checkin_rejected',
  'challenge_checkin_comment',
]);
const POST_TYPES = new Set(['like', 'comment', 'mention']);

/**
 * Where a notification tap should land. Pure.
 *
 * Fixes over the previous inline routing: a group join approval
 * (community_id only, no event_id) now opens that group instead of
 * the meetup list; challenge notifications without a challenge_id
 * land on the challenge list rather than doing nothing; a post
 * notification whose post is gone falls back to the actor profile
 * instead of a dead tap.
 */
export function notificationTarget(
  notification: Pick<AppNotification,
    'type' | 'actorId' | 'postId' | 'eventId' | 'communityId' | 'challengeId'>,
): NotificationTarget {
  const { type, actorId, postId, eventId, communityId, challengeId } = notification;
  if (type === 'follow') {
    return actorId ? { kind: 'member', id: actorId } : { kind: 'none', id: null };
  }
  if (type === 'community_approved' || type === 'community_rejected') {
    // Meetup join decisions carry the event; group join decisions
    // carry only the community.
    if (eventId) return { kind: 'meetup', id: eventId };
    if (communityId) return { kind: 'group', id: communityId };
    return { kind: 'groups', id: null };
  }
  if (MEETUP_TYPES.has(type)) {
    return eventId
      ? { kind: 'meetup', id: eventId }
      : { kind: 'meetups', id: null };
  }
  if (CHALLENGE_TYPES.has(type)) {
    return challengeId
      ? { kind: 'challenge', id: challengeId }
      : { kind: 'challenges', id: null };
  }
  if (POST_TYPES.has(type)) {
    if (postId) return { kind: 'post', id: postId };
    return actorId ? { kind: 'member', id: actorId } : { kind: 'none', id: null };
  }
  // Unknown/future type: use whatever target id is present.
  if (postId) return { kind: 'post', id: postId };
  if (eventId) return { kind: 'meetup', id: eventId };
  if (challengeId) return { kind: 'challenge', id: challengeId };
  if (communityId) return { kind: 'group', id: communityId };
  if (actorId) return { kind: 'member', id: actorId };
  return { kind: 'none', id: null };
}

/** True when the tap opens a specific detail, not just a list. */
export function isExactNotificationTarget(target: NotificationTarget): boolean {
  return target.id !== null;
}

// ------------------------------------------------------- messages

export type ConversationLike = {
  id: string;
  kind: string;
  unreadCount: number;
  lastMessageAt: string | null;
};

export type UnreadSummary = {
  unreadConversations: number;
  unreadMessages: number;
  directUnread: number;
  groupUnread: number;
};

export function summarizeUnread(
  conversations: ConversationLike[],
): UnreadSummary {
  const unread = conversations.filter((c) => c.unreadCount > 0);
  return {
    unreadConversations: unread.length,
    unreadMessages: unread.reduce((sum, c) => sum + c.unreadCount, 0),
    directUnread: unread
      .filter((c) => c.kind !== 'community')
      .reduce((sum, c) => sum + c.unreadCount, 0),
    groupUnread: unread
      .filter((c) => c.kind === 'community')
      .reduce((sum, c) => sum + c.unreadCount, 0),
  };
}

/** Unread-only collection, most unread first, then most recent. */
export function unreadConversations<T extends ConversationLike>(
  conversations: T[],
): T[] {
  const at = (c: ConversationLike) => {
    const time = c.lastMessageAt ? Date.parse(c.lastMessageAt) : Number.NaN;
    return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time;
  };
  return conversations
    .filter((c) => c.unreadCount > 0)
    .sort((a, b) => b.unreadCount - a.unreadCount || at(b) - at(a));
}

export const MAX_PINNED_CONVERSATIONS = 10;
export const PINNED_CONVERSATIONS_KEY = 'moa-pinned-conversations';

/** Parse the device-stored pinned conversation ids. Pure. */
export function parsePinnedConversationIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter(
      (value): value is string => typeof value === 'string' && value.length > 0,
    ))].slice(0, MAX_PINNED_CONVERSATIONS);
  } catch {
    return [];
  }
}

export type PinToggleResult = {
  ids: string[];
  /** False when adding was refused because the pin list is full. */
  changed: boolean;
};

export function togglePinnedConversation(
  ids: string[], id: string,
): PinToggleResult {
  if (ids.includes(id)) {
    return { ids: ids.filter((value) => value !== id), changed: true };
  }
  if (ids.length >= MAX_PINNED_CONVERSATIONS) {
    return { ids, changed: false };
  }
  return { ids: [id, ...ids], changed: true };
}

/**
 * Conversation list order: pinned conversations first (in pin
 * order), then the rest in their existing (recency) order. Stale
 * pinned ids that no longer exist are ignored. Pure.
 */
export function sortConversationsWithPins<T extends ConversationLike>(
  conversations: T[], pinnedIds: string[],
): { pinned: T[]; rest: T[] } {
  const byId = new Map(conversations.map((c) => [c.id, c]));
  const pinned = pinnedIds
    .map((id) => byId.get(id))
    .filter((c): c is T => c !== undefined);
  const pinnedSet = new Set(pinned.map((c) => c.id));
  return {
    pinned,
    rest: conversations.filter((c) => !pinnedSet.has(c.id)),
  };
}

// ---------------------------------------------------- profile share

const USERNAME_PATTERN = /^[A-Za-z0-9_.]{3,30}$/;

export function isShareableUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username.trim());
}

/**
 * Public profile link: the app URL with ?member=<username>. The
 * feed reads that parameter on load and opens the member profile,
 * so the shared link (and its QR code) lands on the person, not
 * the home screen. Returns null for an unusable username. Pure.
 */
export function buildProfileLink(baseUrl: string, username: string): string | null {
  const name = username.trim();
  if (!isShareableUsername(name)) return null;
  try {
    const url = new URL(baseUrl);
    url.search = '';
    url.hash = '';
    url.searchParams.set('member', name);
    return url.toString();
  } catch {
    return null;
  }
}

/** Read ?member=<username> from a query string. Pure. */
export function parseMemberParam(search: string): string | null {
  try {
    const value = new URLSearchParams(search).get('member')?.trim() ?? '';
    return isShareableUsername(value) ? value : null;
  } catch {
    return null;
  }
}

/** Fill a share template ({name} {username} {link}). Pure. */
export function fillProfileShareText(
  template: string,
  details: { name: string; username: string; link: string },
): string {
  return template
    .replaceAll('{name}', details.name.trim() || `@${details.username}`)
    .replaceAll('{username}', details.username)
    .replaceAll('{link}', details.link);
}

// ------------------------------------------------------------- QR code
// Dependency-free QR encoder: byte mode, error-correction level M,
// versions 1-10 (enough for a profile URL). Follows the QR spec:
// Reed-Solomon over GF(256), block interleaving, format/version
// BCH bits, and mask selection by a simple penalty score. Any mask
// is spec-valid as long as the format bits name it.

const ECC_CODEWORDS_PER_BLOCK_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const NUM_BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGNMENT_POSITIONS: Record<number, number[]> = {
  1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
  7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
};

function numRawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

function numDataCodewords(version: number): number {
  return Math.floor(numRawDataModules(version) / 8)
    - ECC_CODEWORDS_PER_BLOCK_M[version] * NUM_BLOCKS_M[version];
}

function reedSolomonDivisor(degree: number): number[] {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = reedSolomonMultiply(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = reedSolomonMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11D);
    if (((y >>> i) & 1) !== 0) z ^= x;
  }
  return z & 0xFF;
}

function reedSolomonRemainder(data: number[], divisor: number[]): number[] {
  const result = new Array<number>(divisor.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() ?? 0);
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= reedSolomonMultiply(coef, factor);
    });
  }
  return result;
}

function getBit(value: number, index: number): boolean {
  return ((value >>> index) & 1) !== 0;
}

function maskCondition(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0: return (x + y) % 2 === 0;
    case 1: return y % 2 === 0;
    case 2: return x % 3 === 0;
    case 3: return (x + y) % 3 === 0;
    case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function buildQrMatrix(version: number, codewords: number[], mask: number): boolean[][] {
  const size = version * 4 + 17;
  const modules: boolean[][] = Array.from(
    { length: size }, () => new Array<boolean>(size).fill(false),
  );
  const isFunction: boolean[][] = Array.from(
    { length: size }, () => new Array<boolean>(size).fill(false),
  );
  const setFunction = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && x < size && y >= 0 && y < size) {
      modules[y][x] = dark;
      isFunction[y][x] = true;
    }
  };

  // Timing patterns.
  for (let i = 0; i < size; i++) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }
  // Finder patterns with separators.
  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        setFunction(cx + dx, cy + dy, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);
  // Alignment patterns.
  const positions = ALIGNMENT_POSITIONS[version];
  positions.forEach((y, i) => {
    positions.forEach((x, j) => {
      const corner = (i === 0 && j === 0)
        || (i === 0 && j === positions.length - 1)
        || (i === positions.length - 1 && j === 0);
      if (corner) return;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunction(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    });
  });
  // Reserve format bits (drawn for real below) and version bits.
  const drawFormatBits = (maskValue: number) => {
    const data = maskValue; // ECC level M format indicator is 00.
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    const bits = ((data << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) setFunction(8, i, getBit(bits, i));
    setFunction(8, 7, getBit(bits, 6));
    setFunction(8, 8, getBit(bits, 7));
    setFunction(7, 8, getBit(bits, 8));
    for (let i = 9; i < 15; i++) setFunction(14 - i, 8, getBit(bits, i));
    for (let i = 0; i < 8; i++) setFunction(size - 1 - i, 8, getBit(bits, i));
    for (let i = 8; i < 15; i++) setFunction(8, size - 15 + i, getBit(bits, i));
    setFunction(8, size - 8, true);
  };
  drawFormatBits(mask);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    }
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const dark = getBit(bits, i);
      setFunction(size - 11 + (i % 3), Math.floor(i / 3), dark);
      setFunction(Math.floor(i / 3), size - 11 + (i % 3), dark);
    }
  }

  // Data placement, zigzag from the bottom right.
  const totalBits = codewords.length * 8;
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x]) {
          let dark = false;
          if (bitIndex < totalBits) {
            dark = getBit(codewords[Math.floor(bitIndex / 8)], 7 - (bitIndex % 8));
          }
          modules[y][x] = dark !== maskCondition(mask, x, y);
          bitIndex++;
        }
      }
    }
  }
  return modules;
}

/** Simple penalty: long runs, 2x2 blocks, dark-ratio deviation. */
function qrPenalty(modules: boolean[][]): number {
  const size = modules.length;
  let penalty = 0;
  const runPenalty = (line: boolean[]) => {
    let score = 0;
    let run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) {
        run++;
      } else {
        if (run >= 5) score += run - 2;
        run = 1;
      }
    }
    return score;
  };
  for (let y = 0; y < size; y++) {
    penalty += runPenalty(modules[y]);
    penalty += runPenalty(modules.map((row) => row[y]));
    for (let x = 0; x < size - 1; x++) {
      if (y < size - 1
        && modules[y][x] === modules[y][x + 1]
        && modules[y][x] === modules[y + 1][x]
        && modules[y][x] === modules[y + 1][x + 1]) {
        penalty += 3;
      }
    }
  }
  const dark = modules.flat().filter(Boolean).length;
  const ratio = dark / (size * size);
  penalty += Math.floor(Math.abs(ratio - 0.5) * 100) * 2;
  return penalty;
}

export type QrCodeMatrix = {
  version: number;
  size: number;
  /** modules[y][x] === true means a dark module. */
  modules: boolean[][];
};

/**
 * Encode text as a QR matrix (byte mode, ECC M, smallest fitting
 * version 1-10). Returns null when the text is too long for
 * version 10-M (about 213 bytes) instead of rendering a broken
 * code. Pure.
 */
export function encodeQrCode(text: string): QrCodeMatrix | null {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length === 0) return null;
  let version = 0;
  for (let candidate = 1; candidate <= 10; candidate++) {
    const countBits = candidate <= 9 ? 8 : 16;
    if (4 + countBits + bytes.length * 8 <= numDataCodewords(candidate) * 8) {
      version = candidate;
      break;
    }
  }
  if (version === 0) return null;

  const dataCapacity = numDataCodewords(version);
  const bits: number[] = [];
  const appendBits = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  appendBits(0b0100, 4);
  appendBits(bytes.length, version <= 9 ? 8 : 16);
  bytes.forEach((byte) => appendBits(byte, 8));
  appendBits(0, Math.min(4, dataCapacity * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  for (let pad = 0xEC; bits.length < dataCapacity * 8; pad ^= 0xEC ^ 0x11) {
    appendBits(pad, 8);
  }
  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    dataCodewords.push(bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0));
  }

  // Split into blocks, compute ECC per block, interleave.
  const numBlocks = NUM_BLOCKS_M[version];
  const eccPerBlock = ECC_CODEWORDS_PER_BLOCK_M[version];
  const rawCodewords = Math.floor(numRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockDataLen = Math.floor(rawCodewords / numBlocks) - eccPerBlock;
  const divisor = reedSolomonDivisor(eccPerBlock);
  const blocks: { data: number[]; ecc: number[] }[] = [];
  let offset = 0;
  for (let i = 0; i < numBlocks; i++) {
    const dataLen = shortBlockDataLen + (i < numShortBlocks ? 0 : 1);
    const data = dataCodewords.slice(offset, offset + dataLen);
    offset += dataLen;
    blocks.push({ data, ecc: reedSolomonRemainder(data, divisor) });
  }
  const interleaved: number[] = [];
  const maxDataLen = Math.max(...blocks.map((block) => block.data.length));
  for (let i = 0; i < maxDataLen; i++) {
    blocks.forEach((block) => {
      if (i < block.data.length) interleaved.push(block.data[i]);
    });
  }
  for (let i = 0; i < eccPerBlock; i++) {
    blocks.forEach((block) => interleaved.push(block.ecc[i]));
  }

  let best: boolean[][] | null = null;
  let bestPenalty = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask++) {
    const modules = buildQrMatrix(version, interleaved, mask);
    const penalty = qrPenalty(modules);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      best = modules;
    }
  }
  return { version, size: version * 4 + 17, modules: best ?? [] };
}

// ------------------------------------------------------- admin metrics

export type Batch4NotificationRow = {
  type: string;
  actorId: string | null;
  postId: string | null;
  eventId: string | null;
  communityId: string | null;
  challengeId: string | null;
  readAt: string | null;
  createdAt: string;
};
export type Batch4MessageRow = {
  createdAt: string;
  pinnedAt: string | null;
  replyToId: string | null;
};
export type Batch4ProfileRow = {
  username: string | null;
  visibility: string | null;
};

export type Batch4AdminMetrics = {
  /** Notifications (7d) whose tap opens an exact detail. */
  notificationExact7d: number | null;
  /** Notifications (7d) that only reach a list or nothing. */
  notificationListOnly7d: number | null;
  notificationUnread: number | null;
  messages7d: number | null;
  messageReplies7d: number | null;
  /** Public profiles whose share link/QR can be opened by anyone. */
  profilesShareable: number | null;
};

export const BATCH4_ADMIN_UNAVAILABLE: Batch4AdminMetrics = {
  notificationExact7d: null,
  notificationListOnly7d: null,
  notificationUnread: null,
  messages7d: null,
  messageReplies7d: null,
  profilesShareable: null,
};

const DAY_MS = 24 * 3600_000;

function withinDays(createdAt: string, now: Date, days: number): boolean {
  const at = Date.parse(createdAt);
  return !Number.isNaN(at)
    && at <= now.getTime() && at >= now.getTime() - days * DAY_MS;
}

/**
 * Admin aggregates for the three units. Counts only: no actor,
 * sender, or username leaves this function. A null input (table
 * unreadable / migration pending) keeps its metrics null instead
 * of a fake 0. Pure.
 */
export function summarizeBatch4AdminMetrics(input: {
  notifications: Batch4NotificationRow[] | null;
  messages: Batch4MessageRow[] | null;
  profiles: Batch4ProfileRow[] | null;
  now?: Date;
}): Batch4AdminMetrics {
  const now = input.now ?? new Date();
  const recent = input.notifications?.filter(
    (row) => withinDays(row.createdAt, now, 7),
  );
  const exact = recent?.filter((row) => isExactNotificationTarget(
    notificationTarget({
      type: row.type as AppNotification['type'],
      actorId: row.actorId,
      postId: row.postId,
      eventId: row.eventId,
      communityId: row.communityId,
      challengeId: row.challengeId,
    }),
  )).length;
  return {
    notificationExact7d: recent ? (exact ?? 0) : null,
    notificationListOnly7d: recent ? recent.length - (exact ?? 0) : null,
    notificationUnread: input.notifications
      ? input.notifications.filter((row) => !row.readAt).length
      : null,
    messages7d: input.messages
      ? input.messages.filter((row) => withinDays(row.createdAt, now, 7)).length
      : null,
    messageReplies7d: input.messages
      ? input.messages.filter(
        (row) => row.replyToId && withinDays(row.createdAt, now, 7),
      ).length
      : null,
    profilesShareable: input.profiles
      ? input.profiles.filter(
        (row) => row.visibility !== 'private'
          && !!row.username && isShareableUsername(row.username),
      ).length
      : null,
  };
}
