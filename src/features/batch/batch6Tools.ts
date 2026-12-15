/**
 * Batch unit 6 pure helpers, three units in one PR, no migration:
 * 1. Host prep checklist: default + custom items per meetup,
 *    stored on this device only and never reported anywhere.
 * 2. Challenge check-in reminder: joined active challenges not
 *    yet checked in today, derived from rows already loaded.
 * 3. Group new-post badge: board posts since this device last
 *    opened the group (last-seen map stays on the device).
 * Admin aggregates derive from existing community_events /
 * challenges / participants / checkins / community_posts rows
 * only; unreadable input stays null (preparing), never a fake 0.
 * Checklist state and last-seen times are never reported.
 */
import type { Challenge } from '../challenges/challengesApi';

// -------------------------------------------------- host checklist

export const HOST_CHECKLIST_DEFAULT_IDS = [
  'venue', 'attendees', 'announcement', 'materials', 'photos',
] as const;
export type HostChecklistDefaultId =
  typeof HOST_CHECKLIST_DEFAULT_IDS[number];

export const MAX_CUSTOM_CHECKLIST_ITEMS = 10;
export const MAX_CHECKLIST_LABEL = 40;

export type HostChecklistCustomItem = { id: string; label: string };
export type HostChecklistState = {
  done: string[];
  custom: HostChecklistCustomItem[];
};

export const EMPTY_HOST_CHECKLIST: HostChecklistState = {
  done: [], custom: [],
};

export function hostChecklistKey(meetupId: string): string {
  return `moa-host-checklist-${meetupId}`;
}

function sanitizeCustom(value: unknown): HostChecklistCustomItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const items: HostChecklistCustomItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const { id, label } = entry as { id?: unknown; label?: unknown };
    if (typeof id !== 'string' || typeof label !== 'string') continue;
    const cleanedId = id.trim().slice(0, 60);
    const cleanedLabel = label.trim().slice(0, MAX_CHECKLIST_LABEL);
    if (!cleanedId || !cleanedLabel || seen.has(cleanedId)) continue;
    if ((HOST_CHECKLIST_DEFAULT_IDS as readonly string[])
      .includes(cleanedId)) continue;
    seen.add(cleanedId);
    items.push({ id: cleanedId, label: cleanedLabel });
    if (items.length >= MAX_CUSTOM_CHECKLIST_ITEMS) break;
  }
  return items;
}

/** Parse device-stored checklist; unknown done ids drop out. Pure. */
export function parseHostChecklist(raw: string | null): HostChecklistState {
  if (!raw) return { done: [], custom: [] };
  try {
    const parsed = JSON.parse(raw) as {
      done?: unknown; custom?: unknown;
    };
    const custom = sanitizeCustom(parsed.custom);
    const known = new Set<string>([
      ...HOST_CHECKLIST_DEFAULT_IDS,
      ...custom.map((item) => item.id),
    ]);
    const done = Array.isArray(parsed.done)
      ? [...new Set(parsed.done.filter(
        (id): id is string => typeof id === 'string' && known.has(id),
      ))]
      : [];
    return { done, custom };
  } catch {
    return { done: [], custom: [] };
  }
}

export function serializeHostChecklist(state: HostChecklistState): string {
  return JSON.stringify(state);
}

export function toggleChecklistItem(
  state: HostChecklistState, itemId: string,
): HostChecklistState {
  const known = (HOST_CHECKLIST_DEFAULT_IDS as readonly string[])
    .includes(itemId) || state.custom.some((item) => item.id === itemId);
  if (!known) return state;
  return {
    ...state,
    done: state.done.includes(itemId)
      ? state.done.filter((id) => id !== itemId)
      : [...state.done, itemId],
  };
}

export type AddChecklistResult = {
  state: HostChecklistState;
  /** False when refused: blank, duplicate label, or list full. */
  changed: boolean;
};

/** Add a custom item; the id is caller-supplied for testability. */
export function addCustomChecklistItem(
  state: HostChecklistState, id: string, label: string,
): AddChecklistResult {
  const cleaned = label.trim().slice(0, MAX_CHECKLIST_LABEL);
  if (!cleaned || !id.trim()) return { state, changed: false };
  if (state.custom.length >= MAX_CUSTOM_CHECKLIST_ITEMS) {
    return { state, changed: false };
  }
  if (state.custom.some(
    (item) => item.id === id || item.label === cleaned,
  )) return { state, changed: false };
  return {
    state: { ...state, custom: [...state.custom, { id, label: cleaned }] },
    changed: true,
  };
}

export function removeCustomChecklistItem(
  state: HostChecklistState, itemId: string,
): HostChecklistState {
  return {
    done: state.done.filter((id) => id !== itemId),
    custom: state.custom.filter((item) => item.id !== itemId),
  };
}

export type ChecklistProgress = {
  done: number;
  total: number;
  /** 0..100, rounded. */
  percent: number;
  allDone: boolean;
};

export function checklistProgress(
  state: HostChecklistState,
): ChecklistProgress {
  const total = HOST_CHECKLIST_DEFAULT_IDS.length + state.custom.length;
  const known = new Set<string>([
    ...HOST_CHECKLIST_DEFAULT_IDS,
    ...state.custom.map((item) => item.id),
  ]);
  const done = state.done.filter((id) => known.has(id)).length;
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    allDone: total > 0 && done === total,
  };
}

// --------------------------------------------- challenge reminder

export type ChallengeReminder = {
  /** Joined active challenges still missing today's check-in. */
  pending: Challenge[];
  activeTotal: number;
  doneToday: number;
  allDone: boolean;
};

/**
 * Today's missing check-ins from loaded challenge rows. Seed rows
 * never remind; longest streak first so the streak most at risk
 * leads, then soonest ending. Pure.
 */
export function challengeReminder(
  challenges: Challenge[],
): ChallengeReminder {
  const active = challenges.filter(
    (challenge) => !challenge.seed && challenge.phase === 'active'
      && (challenge.joined || challenge.mine),
  );
  const pending = active
    .filter((challenge) => !challenge.checkedInToday)
    .sort((a, b) => b.myStreak - a.myStreak
      || a.endsOn.localeCompare(b.endsOn));
  return {
    pending,
    activeTotal: active.length,
    doneToday: active.length - pending.length,
    allDone: active.length > 0 && pending.length === 0,
  };
}

// ------------------------------------------------ group new posts

export const GROUP_SEEN_KEY = 'moa-group-seen';
export const MAX_GROUP_SEEN_ENTRIES = 100;

export type GroupSeenMap = Record<string, string>;

/** Parse the device last-seen map; bad timestamps drop out. Pure. */
export function parseGroupSeen(raw: string | null): GroupSeenMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const map: GroupSeenMap = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (typeof value !== 'string') continue;
      if (Number.isNaN(Date.parse(value))) continue;
      map[id] = value;
    }
    return pruneGroupSeen(map);
  } catch {
    return {};
  }
}

function pruneGroupSeen(map: GroupSeenMap): GroupSeenMap {
  const entries = Object.entries(map)
    .sort((a, b) => b[1].localeCompare(a[1]))
    .slice(0, MAX_GROUP_SEEN_ENTRIES);
  return Object.fromEntries(entries);
}

export function serializeGroupSeen(map: GroupSeenMap): string {
  return JSON.stringify(pruneGroupSeen(map));
}

/**
 * First sight of a group sets the baseline to now, so joining a
 * busy group does not badge its whole history as new. Pure.
 */
export function initializeGroupSeen(
  map: GroupSeenMap, groupIds: string[], now: Date = new Date(),
): GroupSeenMap {
  const missing = groupIds.filter((id) => !map[id]);
  if (missing.length === 0) return map;
  const next = { ...map };
  for (const id of missing) next[id] = now.toISOString();
  return pruneGroupSeen(next);
}

export function markGroupSeen(
  map: GroupSeenMap, groupId: string, now: Date = new Date(),
): GroupSeenMap {
  return pruneGroupSeen({ ...map, [groupId]: now.toISOString() });
}

export type GroupBoardRow = {
  communityId: string;
  authorId: string | null;
  createdAt: string;
};

/**
 * New board posts per group since this device last opened it.
 * My own posts never badge; groups without a baseline count 0
 * (initializeGroupSeen sets one on first sight). Pure.
 */
export function countNewGroupPosts(input: {
  rows: GroupBoardRow[];
  seen: GroupSeenMap;
  myId: string | null;
  groupIds: string[];
}): Record<string, number> {
  const counts: Record<string, number> = {};
  const wanted = new Set(input.groupIds);
  for (const row of input.rows) {
    if (!wanted.has(row.communityId)) continue;
    if (input.myId && row.authorId === input.myId) continue;
    const seenAt = input.seen[row.communityId];
    if (!seenAt) continue;
    const at = Date.parse(row.createdAt);
    if (Number.isNaN(at) || at <= Date.parse(seenAt)) continue;
    counts[row.communityId] = (counts[row.communityId] ?? 0) + 1;
  }
  return counts;
}

export function totalNewGroupPosts(
  counts: Record<string, number>,
): number {
  return Object.values(counts).reduce((sum, count) => sum + count, 0);
}

// ------------------------------------------------------- admin metrics

export type Batch6EventRow = {
  startsAt: string;
  createdBy: string | null;
};
export type Batch6ChallengeRow = {
  id: string;
  startsOn: string;
  endsOn: string;
};
export type Batch6ParticipantRow = {
  challengeId: string;
  userId: string;
};
export type Batch6CheckinRow = {
  challengeId: string;
  userId: string;
  checkinDate: string;
};

export type Batch6AdminMetrics = {
  /** Meetups starting in the next 7 days (host prep supply). */
  hostUpcomingMeetups7d: number | null;
  /** Distinct hosts of those meetups. */
  hostActiveHosts7d: number | null;
  /** Members in active challenges missing today's check-in. */
  challengePendingMembersToday: number | null;
  /** Today's check-in rate among active participants, percent. */
  challengeCheckinRateToday: number | null;
  /** Group board posts in the last 7 days. */
  groupBoardPosts7d: number | null;
  /** Groups with a board post in the last 7 days. */
  groupBoardActiveGroups7d: number | null;
  /** Distinct board authors in the last 7 days. */
  groupBoardAuthors7d: number | null;
};

export const BATCH6_ADMIN_UNAVAILABLE: Batch6AdminMetrics = {
  hostUpcomingMeetups7d: null,
  hostActiveHosts7d: null,
  challengePendingMembersToday: null,
  challengeCheckinRateToday: null,
  groupBoardPosts7d: null,
  groupBoardActiveGroups7d: null,
  groupBoardAuthors7d: null,
};

const DAY_MS = 24 * 3600_000;

/**
 * Admin aggregates for the three units. Counts only: no host,
 * member, or author id leaves this function, and device checklist
 * / last-seen state is never reported. A null input (table
 * unreadable) keeps its metrics null instead of a fake 0; the
 * check-in rate is null when nobody is in an active challenge.
 * Pure.
 */
export function summarizeBatch6AdminMetrics(input: {
  events: Batch6EventRow[] | null;
  challenges: Batch6ChallengeRow[] | null;
  participants: Batch6ParticipantRow[] | null;
  checkins: Batch6CheckinRow[] | null;
  boardPosts: GroupBoardRow[] | null;
  today: string;
  now?: Date;
}): Batch6AdminMetrics {
  const now = input.now ?? new Date();
  const upcoming = input.events?.filter((row) => {
    const at = Date.parse(row.startsAt);
    return !Number.isNaN(at)
      && at >= now.getTime() && at < now.getTime() + 7 * DAY_MS;
  });

  let pendingMembers: number | null = null;
  let checkinRate: number | null = null;
  if (input.challenges && input.participants && input.checkins) {
    const activeIds = new Set(input.challenges
      .filter((row) => row.startsOn <= input.today
        && row.endsOn >= input.today)
      .map((row) => row.id));
    const activePairs = new Set(input.participants
      .filter((row) => activeIds.has(row.challengeId))
      .map((row) => `${row.challengeId}:${row.userId}`));
    const donePairs = new Set(input.checkins
      .filter((row) => row.checkinDate === input.today
        && activePairs.has(`${row.challengeId}:${row.userId}`))
      .map((row) => `${row.challengeId}:${row.userId}`));
    const pendingUsers = new Set([...activePairs]
      .filter((pair) => !donePairs.has(pair))
      .map((pair) => pair.split(':')[1]));
    pendingMembers = pendingUsers.size;
    checkinRate = activePairs.size === 0
      ? null
      : Math.round((donePairs.size / activePairs.size) * 100);
  }

  const recentBoard = input.boardPosts?.filter((row) => {
    const at = Date.parse(row.createdAt);
    return !Number.isNaN(at)
      && at <= now.getTime() && at >= now.getTime() - 7 * DAY_MS;
  });

  return {
    hostUpcomingMeetups7d: upcoming ? upcoming.length : null,
    hostActiveHosts7d: upcoming
      ? new Set(upcoming.map((row) => row.createdBy).filter(Boolean)).size
      : null,
    challengePendingMembersToday: pendingMembers,
    challengeCheckinRateToday: checkinRate,
    groupBoardPosts7d: recentBoard ? recentBoard.length : null,
    groupBoardActiveGroups7d: recentBoard
      ? new Set(recentBoard.map((row) => row.communityId)).size
      : null,
    groupBoardAuthors7d: recentBoard
      ? new Set(recentBoard.map((row) => row.authorId).filter(Boolean)).size
      : null,
  };
}
