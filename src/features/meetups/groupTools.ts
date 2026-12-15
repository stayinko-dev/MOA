/**
 * Group tools unit: pure permission and summary logic for group
 * operations, kept separate from the API so the rules are testable
 * without Supabase. The same rules are enforced in the database by
 * supabase/migrations/20261215_group_tools_unit.sql guard triggers;
 * the UI only hides actions the database would reject anyway.
 *
 * Permission split (Facebook-group standard):
 *   host      — everything: moderator roles, duplicate, archive.
 *   moderator — day-to-day: announcements + pinning, join requests,
 *               removing plain members, creating meetups, board cleanup.
 *   member    — board posts and participation only.
 */

export type GroupRole = 'host' | 'moderator' | 'member';

export function isGroupManager(role: GroupRole | null | undefined): boolean {
  return role === 'host' || role === 'moderator';
}

/** Pin/unpin announcements, approve joins, create meetups: managers. */
export function canManageGroupContent(role: GroupRole | null | undefined): boolean {
  return isGroupManager(role);
}

/** Moderator roles, duplicate, archive/restore: host only. */
export function canAdministerGroup(role: GroupRole | null | undefined): boolean {
  return role === 'host';
}

/**
 * Remove a member. The host can remove moderators and members; a
 * moderator can only remove plain members. Nobody removes the host,
 * and removing yourself is leaving, not a manager action.
 */
export function canRemoveMember(
  myRole: GroupRole | null | undefined,
  targetRole: GroupRole,
  isSelf: boolean,
): boolean {
  if (isSelf || targetRole === 'host') return false;
  if (myRole === 'host') return true;
  if (myRole === 'moderator') return targetRole === 'member';
  return false;
}

/** Promote/demote moderators: host only, never on the host row. */
export function canChangeMemberRole(
  myRole: GroupRole | null | undefined,
  targetRole: GroupRole,
): boolean {
  return myRole === 'host' && targetRole !== 'host';
}

export type PinnablePost = {
  kind: 'post' | 'announcement';
  pinnedAt: string | null;
  createdAt: string;
};

/** Pinned announcements first (most recently pinned first), then the
 *  rest newest first. Returns a new array. */
export function sortAnnouncements<T extends PinnablePost>(posts: T[]): T[] {
  return [...posts].sort((a, b) => {
    if (a.pinnedAt && b.pinnedAt) return b.pinnedAt.localeCompare(a.pinnedAt);
    if (a.pinnedAt) return -1;
    if (b.pinnedAt) return 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export type GroupStats = {
  activeMembers: number;
  pendingMembers: number;
  moderators: number;
  upcomingMeetups: number;
  pastMeetups: number;
  boardPosts: number;
  announcements: number;
  pinnedAnnouncements: number;
};

/** Summary counts for the group detail, derived from rows already
 *  loaded for the screen so the numbers never disagree with the
 *  lists below them. */
export function summarizeGroup(input: {
  members: { role: GroupRole; status: string }[];
  meetups: { past: boolean }[];
  posts: PinnablePost[];
}): GroupStats {
  const active = input.members.filter((m) => m.status === 'active');
  return {
    activeMembers: active.length,
    pendingMembers: input.members.filter((m) => m.status === 'pending').length,
    moderators: active.filter((m) => m.role === 'moderator').length,
    upcomingMeetups: input.meetups.filter((m) => !m.past).length,
    pastMeetups: input.meetups.filter((m) => m.past).length,
    boardPosts: input.posts.filter((p) => p.kind !== 'announcement').length,
    announcements: input.posts.filter((p) => p.kind === 'announcement').length,
    pinnedAnnouncements: input.posts.filter(
      (p) => p.kind === 'announcement' && p.pinnedAt,
    ).length,
  };
}

/** Name for a duplicated group, kept inside the 2..80 name check. */
export function duplicateGroupName(name: string, suffix: string): string {
  const trimmed = name.trim();
  const room = 80 - suffix.length;
  return `${trimmed.slice(0, Math.max(2, room))}${suffix}`;
}

export function isArchivedGroup(status: string | null | undefined): boolean {
  return status === 'archived';
}
