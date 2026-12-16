/**
 * Batch unit 43 pure logic, no migration:
 * 1. Feed trending hashtags, strengthened: the batch-7
 *    explore panel ranks tags by 30-day post count only.
 *    The feed panel ranks the last 7 days against the 7
 *    before them, with distinct authors and real reactions
 *    (likes + comments on the loaded posts), so a tag that
 *    is newly rising reads differently from an old staple.
 *    Sample and scheduled posts never count.
 * 2. Message conversation summary card: counts from the
 *    messages the thread already loaded (the read caps at
 *    200), never a generated summary of what was said.
 *    Participants, my share, pinned/reply/link counts,
 *    shared hashtags, and the busiest day are all counted,
 *    not inferred.
 * 3. Notification quiet hours guide: there is no quiet
 *    column on notification_preferences and the push
 *    sender cannot see this setting, so quiet hours live
 *    on this device only. The panel says so plainly: it
 *    shows whether now is quiet time and when it ends,
 *    and never claims push delivery is held back.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Tag text, message
 * bodies, and device quiet settings are never reported;
 * the night-notification counts use the fixed KST offset
 * (no daylight saving) and say so in their labels.
 */
import { extractHashtags } from '../feed/composeTools';

const DAY_MS = 86_400_000;

// --- 1. Feed trending hashtags ------------------------------------

export const TREND_WINDOW_DAYS = 7;
export const MAX_TRENDING_HASHTAGS = 8;

export type TrendingPostRow = {
  body: string;
  createdAt: string;
  authorId: string | null;
  likeCount: number;
  commentCount: number;
  sample?: boolean;
  scheduledAt?: string | null;
};

export type HashtagTrend = 'new' | 'rising' | 'steady' | 'cooling';

export type TrendingHashtag = {
  /** Display form, first-seen casing, without '#'. */
  tag: string;
  /** Posts carrying the tag in the last 7 days. */
  postCount: number;
  /** Posts carrying the tag in the 7 days before that. */
  previousCount: number;
  /** postCount - previousCount. */
  delta: number;
  trend: HashtagTrend;
  /** Distinct authors in the last 7 days. */
  authorCount: number;
  /** Likes + comments on those posts. */
  reactions: number;
  latestAt: string;
};

export type TrendingHashtagSummary = {
  tags: TrendingHashtag[];
  /** Tagged real posts in the last 7 days. */
  taggedPosts: number;
  /** Distinct tags in the last 7 days. */
  distinctTags: number;
};

/**
 * Rank hashtags by this week's posts, then reactions, then
 * distinct authors, then recency. Case variants merge.
 * Future-dated, sample, and scheduled posts never count;
 * a post counts once per tag however often it repeats it.
 */
export function rankTrendingHashtags(
  rows: TrendingPostRow[],
  now: Date = new Date(),
  limit: number = MAX_TRENDING_HASHTAGS,
): TrendingHashtagSummary {
  const nowMs = now.getTime();
  const weekStart = nowMs - TREND_WINDOW_DAYS * DAY_MS;
  const previousStart = weekStart - TREND_WINDOW_DAYS * DAY_MS;
  type Entry = {
    tag: string; posts: number; previous: number;
    authors: Set<string>; reactions: number; latestAt: string;
  };
  const byKey = new Map<string, Entry>();
  let taggedPosts = 0;
  for (const row of rows) {
    if (row.sample || row.scheduledAt) continue;
    const at = Date.parse(row.createdAt);
    if (Number.isNaN(at) || at > nowMs || at < previousStart) continue;
    const tags = extractHashtags(row.body ?? '');
    if (tags.length === 0) continue;
    const current = at >= weekStart;
    if (current) taggedPosts += 1;
    for (const tag of tags) {
      const key = tag.toLowerCase();
      const entry = byKey.get(key) ?? {
        tag, posts: 0, previous: 0,
        authors: new Set<string>(), reactions: 0,
        latestAt: row.createdAt,
      };
      if (current) {
        entry.posts += 1;
        if (row.authorId) entry.authors.add(row.authorId);
        entry.reactions += Math.max(0, row.likeCount || 0)
          + Math.max(0, row.commentCount || 0);
        if (row.createdAt > entry.latestAt) {
          entry.latestAt = row.createdAt;
        }
      } else {
        entry.previous += 1;
      }
      byKey.set(key, entry);
    }
  }
  const tags = [...byKey.values()]
    .filter((entry) => entry.posts > 0)
    .map((entry): TrendingHashtag => ({
      tag: entry.tag,
      postCount: entry.posts,
      previousCount: entry.previous,
      delta: entry.posts - entry.previous,
      trend: entry.previous === 0
        ? 'new'
        : entry.posts > entry.previous
          ? 'rising'
          : entry.posts < entry.previous ? 'cooling' : 'steady',
      authorCount: entry.authors.size,
      reactions: entry.reactions,
      latestAt: entry.latestAt,
    }))
    .sort((a, b) => b.postCount - a.postCount
      || b.reactions - a.reactions
      || b.authorCount - a.authorCount
      || b.delta - a.delta
      || b.latestAt.localeCompare(a.latestAt)
      || a.tag.localeCompare(b.tag));
  return {
    tags: tags.slice(0, Math.max(0, limit)),
    taggedPosts,
    distinctTags: tags.length,
  };
}

// --- 2. Message conversation summary ------------------------------

export type SummaryMessageRow = {
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
  mine: boolean;
  pinned?: boolean;
  replyTo?: unknown;
};

export type ConversationSummaryCard = {
  total: number;
  mine: number;
  theirs: number;
  /** My share of the loaded messages, 0-100; null when empty. */
  mySharePercent: number | null;
  /** Distinct senders among the loaded messages. */
  participants: number;
  /** Most frequent other sender, when one exists. */
  topSenderName: string | null;
  topSenderCount: number;
  pinnedCount: number;
  replyCount: number;
  /** Messages carrying at least one http(s) link. */
  linkMessages: number;
  /** Hashtags used at least twice, most used first. */
  sharedHashtags: { tag: string; count: number }[];
  firstAt: string | null;
  lastAt: string | null;
  /** Local calendar days with at least one message. */
  activeDays: number;
  /** Busiest local day (YYYY-MM-DD) and its message count. */
  busiestDay: string | null;
  busiestDayCount: number;
  /** True when the 200-message read cap was likely hit. */
  capped: boolean;
};

export const CONVERSATION_READ_CAP = 200;

const LINK_PATTERN = /https?:\/\/\S+/i;

function localDayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Counted summary of the loaded thread. Nothing here reads
 * meaning into the messages: no topics are guessed and no
 * sentence is generated about what anyone said.
 */
export function summarizeConversation(
  messages: SummaryMessageRow[],
): ConversationSummaryCard {
  const valid = messages.filter(
    (message) => !Number.isNaN(Date.parse(message.createdAt)));
  const sorted = [...valid].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt));
  const mine = sorted.filter((message) => message.mine).length;
  const senders = new Map<string, { name: string; count: number }>();
  const days = new Map<string, number>();
  const hashtags = new Map<string, { tag: string; count: number }>();
  let pinnedCount = 0;
  let replyCount = 0;
  let linkMessages = 0;
  for (const message of sorted) {
    if (message.senderId) {
      const entry = senders.get(message.senderId)
        ?? { name: message.senderName, count: 0 };
      entry.count += 1;
      if (!entry.name && message.senderName) {
        entry.name = message.senderName;
      }
      senders.set(message.senderId, entry);
    }
    const day = localDayKey(new Date(message.createdAt));
    days.set(day, (days.get(day) ?? 0) + 1);
    if (message.pinned) pinnedCount += 1;
    if (message.replyTo) replyCount += 1;
    if (LINK_PATTERN.test(message.body ?? '')) linkMessages += 1;
    for (const tag of extractHashtags(message.body ?? '')) {
      const key = tag.toLowerCase();
      const entry = hashtags.get(key) ?? { tag, count: 0 };
      entry.count += 1;
      hashtags.set(key, entry);
    }
  }
  const topSender = [...senders.values()]
    .sort((a, b) => b.count - a.count
      || a.name.localeCompare(b.name))[0] ?? null;
  const busiest = [...days.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
    ?? null;
  return {
    total: sorted.length,
    mine,
    theirs: sorted.length - mine,
    mySharePercent: sorted.length === 0
      ? null
      : Math.round((mine / sorted.length) * 100),
    participants: senders.size,
    topSenderName: topSender?.name || null,
    topSenderCount: topSender?.count ?? 0,
    pinnedCount,
    replyCount,
    linkMessages,
    sharedHashtags: [...hashtags.values()]
      .filter((entry) => entry.count >= 2)
      .sort((a, b) => b.count - a.count
        || a.tag.localeCompare(b.tag))
      .slice(0, 5),
    firstAt: sorted[0]?.createdAt ?? null,
    lastAt: sorted[sorted.length - 1]?.createdAt ?? null,
    activeDays: days.size,
    busiestDay: busiest?.[0] ?? null,
    busiestDayCount: busiest?.[1] ?? 0,
    capped: messages.length >= CONVERSATION_READ_CAP,
  };
}

// --- 3. Notification quiet hours (device only) --------------------

export type QuietHours = {
  enabled: boolean;
  /** Local hour quiet time starts, 0-23. */
  startHour: number;
  /** Local hour quiet time ends, 0-23; equal to start = off. */
  endHour: number;
};

export const QUIET_HOURS_KEY = 'moa:quiet-hours';
export const DEFAULT_QUIET_HOURS: QuietHours = {
  enabled: false, startHour: 22, endHour: 8,
};

function validHour(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= 0 && value <= 23
    ? value
    : fallback;
}

/** Parse the stored device setting; anything odd falls back. */
export function parseQuietHours(raw: string | null): QuietHours {
  if (!raw) return { ...DEFAULT_QUIET_HOURS };
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: parsed.enabled === true,
      startHour: validHour(parsed.startHour, DEFAULT_QUIET_HOURS.startHour),
      endHour: validHour(parsed.endHour, DEFAULT_QUIET_HOURS.endHour),
    };
  } catch {
    return { ...DEFAULT_QUIET_HOURS };
  }
}

export type QuietStatus = {
  /** Setting on and the window is non-empty. */
  active: boolean;
  /** Now falls inside the quiet window. */
  quietNow: boolean;
  /** Minutes until quiet time ends; null when not quiet now. */
  minutesUntilEnd: number | null;
  /** Minutes until quiet time starts; null when quiet now/off. */
  minutesUntilStart: number | null;
};

/**
 * Quiet status for a local time. Windows may wrap past
 * midnight (22 -> 8). A start equal to the end is an empty
 * window and never quiet, rather than quiet all day.
 */
export function quietStatus(
  setting: QuietHours,
  now: Date = new Date(),
): QuietStatus {
  const active = setting.enabled
    && setting.startHour !== setting.endHour;
  if (!active) {
    return {
      active: false, quietNow: false,
      minutesUntilEnd: null, minutesUntilStart: null,
    };
  }
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const start = setting.startHour * 60;
  const end = setting.endHour * 60;
  const wraps = start > end;
  const quietNow = wraps
    ? minutesNow >= start || minutesNow < end
    : minutesNow >= start && minutesNow < end;
  const until = (target: number) => (
    (target - minutesNow + 24 * 60) % (24 * 60)) || 24 * 60;
  return {
    active: true,
    quietNow,
    minutesUntilEnd: quietNow ? until(end) : null,
    minutesUntilStart: quietNow ? null : until(start),
  };
}

/** "22:00" style label for a quiet boundary hour. */
export function quietHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

// --- Admin aggregates ---------------------------------------------

export type Batch43AdminMetrics = {
  /** Tagged real posts in the last 7 days. */
  trendTaggedPosts7d: number | null;
  /** Tags new or rising versus the previous 7 days. */
  trendRisingTags7d: number | null;
  /** Distinct authors behind this week's tags. */
  trendTagAuthors7d: number | null;
  /** Conversations with 10+ messages in 30 days. */
  summaryConversations30d: number | null;
  /** Messages in the last 30 days. */
  summaryMessages30d: number | null;
  /** Distinct senders in the last 30 days. */
  summarySenders30d: number | null;
  /** Notifications created 22:00-08:00 KST in 7 days. */
  quietNightNotifications7d: number | null;
  /** Members who received one of those. */
  quietNightMembers7d: number | null;
  /** Night share of all notifications in 7 days, percent. */
  quietNightSharePercent7d: number | null;
};

export const BATCH43_ADMIN_UNAVAILABLE: Batch43AdminMetrics = {
  trendTaggedPosts7d: null,
  trendRisingTags7d: null,
  trendTagAuthors7d: null,
  summaryConversations30d: null,
  summaryMessages30d: null,
  summarySenders30d: null,
  quietNightNotifications7d: null,
  quietNightMembers7d: null,
  quietNightSharePercent7d: null,
};

export type Batch43AdminInput = {
  posts: TrendingPostRow[] | null;
  /** Message rows without bodies: counts only, by design. */
  messages: {
    conversationId: string; senderId: string; createdAt: string;
  }[] | null;
  notifications: { userId: string; createdAt: string }[] | null;
  now?: Date;
};

/** KST is UTC+9 year-round, so the offset is exact. */
export function kstHour(iso: string): number | null {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  return new Date(at + 9 * 3600_000).getUTCHours();
}

export function summarizeBatch43AdminMetrics(
  input: Batch43AdminInput,
): Batch43AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  let trendTaggedPosts7d: number | null = null;
  let trendRisingTags7d: number | null = null;
  let trendTagAuthors7d: number | null = null;
  if (input.posts) {
    const summary = rankTrendingHashtags(
      input.posts, now, Number.MAX_SAFE_INTEGER);
    trendTaggedPosts7d = summary.taggedPosts;
    trendRisingTags7d = summary.tags.filter(
      (tag) => tag.trend === 'new' || tag.trend === 'rising').length;
    const weekStart = nowMs - TREND_WINDOW_DAYS * DAY_MS;
    const authors = new Set<string>();
    for (const row of input.posts) {
      if (row.sample || row.scheduledAt || !row.authorId) continue;
      const at = Date.parse(row.createdAt);
      if (Number.isNaN(at) || at < weekStart || at > nowMs) continue;
      if (extractHashtags(row.body ?? '').length > 0) {
        authors.add(row.authorId);
      }
    }
    trendTagAuthors7d = authors.size;
  }

  let summaryConversations30d: number | null = null;
  let summaryMessages30d: number | null = null;
  let summarySenders30d: number | null = null;
  if (input.messages) {
    const since = nowMs - 30 * DAY_MS;
    const recent = input.messages.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at) && at >= since && at <= nowMs;
    });
    summaryMessages30d = recent.length;
    summarySenders30d = new Set(
      recent.map((row) => row.senderId).filter(Boolean)).size;
    const byConversation = new Map<string, number>();
    for (const row of recent) {
      if (!row.conversationId) continue;
      byConversation.set(
        row.conversationId,
        (byConversation.get(row.conversationId) ?? 0) + 1);
    }
    summaryConversations30d = [...byConversation.values()]
      .filter((count) => count >= 10).length;
  }

  let quietNightNotifications7d: number | null = null;
  let quietNightMembers7d: number | null = null;
  let quietNightSharePercent7d: number | null = null;
  if (input.notifications) {
    const since = nowMs - 7 * DAY_MS;
    const recent = input.notifications.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at) && at >= since && at <= nowMs;
    });
    const night = recent.filter((row) => {
      const hour = kstHour(row.createdAt);
      return hour !== null && (hour >= 22 || hour < 8);
    });
    quietNightNotifications7d = night.length;
    quietNightMembers7d = new Set(
      night.map((row) => row.userId).filter(Boolean)).size;
    quietNightSharePercent7d = recent.length === 0
      ? null
      : Math.round((night.length / recent.length) * 100);
  }

  return {
    trendTaggedPosts7d,
    trendRisingTags7d,
    trendTagAuthors7d,
    summaryConversations30d,
    summaryMessages30d,
    summarySenders30d,
    quietNightNotifications7d,
    quietNightMembers7d,
    quietNightSharePercent7d,
  };
}
