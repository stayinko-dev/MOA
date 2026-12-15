/**
 * Batch unit 14 pure logic, no migration:
 * 1. Meetup attendee common interests: interests already live
 *    on the public profile, so the attendee list can show
 *    which interests several going attendees share and which
 *    ones each attendee shares with me. Nothing new is
 *    stored; a person with no interests simply has no badge.
 * 2. Group welcome message: there is no welcome-message
 *    table, so the welcome rides the existing announcement
 *    board post (kind='announcement') with a marker hashtag
 *    the panel can recognise, and the member who just joined
 *    sees a welcome card from client state. Managers post
 *    the welcome themselves; nothing is sent automatically
 *    and no message is faked before they act.
 * 3. Challenge check-in photo collection: the photo grid
 *    gains a member filter, date groups, and a summary from
 *    the check-in rows already loaded. Rejected check-ins
 *    never enter the collection (the caller passes the
 *    existing photoCheckins() result).
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0.
 */

// --- 1. Attendee common interests --------------------------------

export type AttendeeInterestRow = {
  userId: string;
  interests: string[];
};

export type CommonInterest = {
  topic: string;
  /** Going attendees who chose this interest. */
  count: number;
  /** Share of attendees with any interest, 0-100, one decimal. */
  sharePercent: number;
};

export type AttendeeInterestSummary = {
  /** Interests shared by 2+ attendees, most shared first. */
  common: CommonInterest[];
  /** Attendees with at least one interest (share denominator). */
  withInterests: number;
  /** All attendees considered. */
  total: number;
};

/**
 * Interests several attendees share. One person's interest is
 * not "common", so topics need at least two attendees; the
 * share denominator is attendees who chose any interest, so
 * members with an empty profile do not dilute the picture.
 * Duplicate rows for one attendee count once.
 */
export function summarizeAttendeeInterests(
  attendees: AttendeeInterestRow[],
): AttendeeInterestSummary {
  const byUser = new Map<string, string[]>();
  for (const attendee of attendees) {
    if (!attendee.userId || byUser.has(attendee.userId)) continue;
    byUser.set(
      attendee.userId,
      [...new Set((attendee.interests ?? []).filter(Boolean))],
    );
  }
  const counts = new Map<string, number>();
  let withInterests = 0;
  for (const interests of byUser.values()) {
    if (interests.length > 0) withInterests += 1;
    for (const topic of interests) {
      counts.set(topic, (counts.get(topic) ?? 0) + 1);
    }
  }
  const common = [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([topic, count]) => ({
      topic,
      count,
      sharePercent: withInterests === 0
        ? 0
        : Math.round((count / withInterests) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
  return { common, withInterests, total: byUser.size };
}

/**
 * Interests one attendee shares with me, in my profile order
 * so the badge reads the way I chose them.
 */
export function sharedInterestsWithMe(
  myInterests: string[],
  theirInterests: string[],
): string[] {
  const theirs = new Set((theirInterests ?? []).filter(Boolean));
  return [...new Set((myInterests ?? []).filter(Boolean))]
    .filter((topic) => theirs.has(topic));
}

// --- 2. Group welcome message ------------------------------------

/** Marker in the welcome announcement body, both locales. */
export const WELCOME_MARKER = '#새멤버환영';

export type WelcomeMemberRow = {
  userId: string;
  displayName: string;
  username: string;
  role: string;
  status: string;
  joinedAt?: string | null;
  mine?: boolean;
};

const DAY_MS = 24 * 3600_000;

/**
 * Active members who joined inside the window, newest first.
 * Pending requests are not members yet and the host's own
 * founding row is not a new-member welcome target, so both
 * stay out; my own row stays out too.
 */
export function newGroupMembers<T extends WelcomeMemberRow>(
  members: T[],
  days = 7,
  now: Date = new Date(),
): T[] {
  const since = now.getTime() - days * DAY_MS;
  return members
    .filter((member) => {
      if (member.status !== 'active' || member.role === 'host'
        || member.mine || !member.joinedAt) {
        return false;
      }
      const joined = Date.parse(member.joinedAt);
      return !Number.isNaN(joined) && joined >= since
        && joined <= now.getTime();
    })
    .sort((a, b) => String(b.joinedAt).localeCompare(String(a.joinedAt)));
}

/**
 * Names for the welcome text: the first few by name, then an
 * honest overflow count instead of a wall of names.
 */
export function welcomeNames(
  members: Pick<WelcomeMemberRow, 'displayName' | 'username'>[],
  moreLabel: string,
  limit = 5,
): string {
  const names = members
    .map((member) => member.displayName || member.username)
    .filter(Boolean);
  if (names.length <= limit) return names.join(', ');
  return moreLabel
    .replace('{names}', names.slice(0, limit).join(', '))
    .replace('{count}', String(names.length - limit));
}

/** Fill the localized welcome template and append the marker. */
export function buildWelcomeMessage(
  template: string,
  groupName: string,
  names: string,
): string {
  const body = template
    .replace('{group}', groupName)
    .replace('{names}', names)
    .trim();
  return body.includes(WELCOME_MARKER) ? body : `${body}\n\n${WELCOME_MARKER}`;
}

export type WelcomePostRow = {
  body: string;
  createdAt: string;
  kind?: string;
};

/**
 * When the latest welcome announcement was posted, or null.
 * The marker is the signal; the kind column may not exist
 * before its migration, so it is not required.
 */
export function latestWelcomeAt(posts: WelcomePostRow[]): string | null {
  let latest: string | null = null;
  for (const post of posts) {
    if (!(post.body ?? '').includes(WELCOME_MARKER)) continue;
    if (!latest || post.createdAt > latest) latest = post.createdAt;
  }
  return latest;
}

/**
 * True when a welcome already covers the newest member: the
 * latest welcome is at or after their join time, so posting
 * another one would greet the same people twice.
 */
export function welcomeCoversNewMembers(
  posts: WelcomePostRow[],
  members: Pick<WelcomeMemberRow, 'joinedAt'>[],
): boolean {
  const welcomedAt = latestWelcomeAt(posts);
  if (!welcomedAt || members.length === 0) return false;
  const newestJoin = members
    .map((member) => member.joinedAt ?? '')
    .sort()
    .at(-1) ?? '';
  return newestJoin !== '' && welcomedAt >= newestJoin;
}

// --- 3. Challenge photo collection -------------------------------

export type PhotoCheckinRow = {
  id: string;
  userId: string;
  displayName: string;
  checkinDate: string;
  createdAt: string;
  mine?: boolean;
};

export type PhotoMemberCount = {
  userId: string;
  displayName: string;
  count: number;
  mine: boolean;
};

/** Photo counts per member, most photos first. */
export function photoMemberCounts(
  photos: PhotoCheckinRow[],
): PhotoMemberCount[] {
  const byUser = new Map<string, PhotoMemberCount>();
  for (const photo of photos) {
    const entry = byUser.get(photo.userId) ?? {
      userId: photo.userId,
      displayName: photo.displayName,
      count: 0,
      mine: Boolean(photo.mine),
    };
    entry.count += 1;
    entry.mine = entry.mine || Boolean(photo.mine);
    byUser.set(photo.userId, entry);
  }
  return [...byUser.values()].sort(
    (a, b) => b.count - a.count
      || a.displayName.localeCompare(b.displayName),
  );
}

/** One member's photos, or every photo when no member is picked. */
export function filterPhotosByMember<T extends PhotoCheckinRow>(
  photos: T[],
  userId: string | null,
): T[] {
  if (!userId) return photos;
  return photos.filter((photo) => photo.userId === userId);
}

export type PhotoDateGroup<T extends PhotoCheckinRow> = {
  /** Check-in date (YYYY-MM-DD). */
  date: string;
  photos: T[];
};

/**
 * Photos grouped by check-in date, newest date first and
 * newest photo first inside the day, so the collection reads
 * like the challenge timeline instead of one flat grid.
 */
export function groupPhotosByDate<T extends PhotoCheckinRow>(
  photos: T[],
): PhotoDateGroup<T>[] {
  const byDate = new Map<string, T[]>();
  for (const photo of photos) {
    const list = byDate.get(photo.checkinDate) ?? [];
    list.push(photo);
    byDate.set(photo.checkinDate, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, list]) => ({
      date,
      photos: [...list].sort(
        (a, b) => b.createdAt.localeCompare(a.createdAt),
      ),
    }));
}

export type PhotoCollectionStats = {
  total: number;
  authors: number;
  /** Distinct check-in dates with a photo. */
  days: number;
  /** Newest check-in date with a photo, or null when empty. */
  latestDate: string | null;
};

export function summarizePhotoCollection(
  photos: PhotoCheckinRow[],
): PhotoCollectionStats {
  const dates = new Set(photos.map((photo) => photo.checkinDate));
  return {
    total: photos.length,
    authors: new Set(photos.map((photo) => photo.userId)).size,
    days: dates.size,
    latestDate: photos.length === 0
      ? null
      : [...dates].sort().at(-1) ?? null,
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch14AdminMetrics = {
  /** Upcoming meetups where 2+ going attendees share an interest. */
  attendeeCommonMeetupsUpcoming: number | null;
  /** Attendee pairs sharing an interest, upcoming meetups. */
  attendeeSharedPairsUpcoming: number | null;
  /** Distinct upcoming attendees with at least one interest. */
  attendeeWithInterestsUpcoming: number | null;
  /** Active group memberships started in the last 7 days. */
  groupNewMembers7d: number | null;
  /** Groups that gained a member in the last 7 days. */
  groupsWithNewMembers7d: number | null;
  /** Welcome announcements (marker) posted in the last 30 days. */
  groupWelcomeAnnouncements30d: number | null;
  /** Photo check-ins in the last 7 days (rejected excluded). */
  photoCheckins7d: number | null;
  /** Members who posted a photo check-in in the last 7 days. */
  photoCheckinAuthors7d: number | null;
  /** Challenges with a photo check-in in the last 7 days. */
  photoChallenges7d: number | null;
};

export const BATCH14_ADMIN_UNAVAILABLE: Batch14AdminMetrics = {
  attendeeCommonMeetupsUpcoming: null,
  attendeeSharedPairsUpcoming: null,
  attendeeWithInterestsUpcoming: null,
  groupNewMembers7d: null,
  groupsWithNewMembers7d: null,
  groupWelcomeAnnouncements30d: null,
  photoCheckins7d: null,
  photoCheckinAuthors7d: null,
  photoChallenges7d: null,
};

export type Batch14AdminInput = {
  /** Going RSVPs for upcoming meetups with profile interests. */
  upcomingAttendees: (AttendeeInterestRow & { eventId: string })[] | null;
  /** Active memberships started recently, or null. */
  recentMemberships: { communityId: string; createdAt: string }[] | null;
  /** Recent board posts (body checked for the marker), or null. */
  recentBoardPosts: WelcomePostRow[] | null;
  /** Photo check-ins, or null. */
  photoCheckins: {
    userId: string;
    challengeId: string;
    checkinDate: string;
    reviewStatus?: string | null;
  }[] | null;
  /** Local today (YYYY-MM-DD) for the 7-day check-in window. */
  today: string;
  now?: Date;
};

export function summarizeBatch14AdminMetrics(
  input: Batch14AdminInput,
): Batch14AdminMetrics {
  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  let attendeeCommonMeetupsUpcoming: number | null = null;
  let attendeeSharedPairsUpcoming: number | null = null;
  let attendeeWithInterestsUpcoming: number | null = null;
  if (input.upcomingAttendees) {
    const byEvent = new Map<string, AttendeeInterestRow[]>();
    const withInterests = new Set<string>();
    for (const row of input.upcomingAttendees) {
      const list = byEvent.get(row.eventId) ?? [];
      list.push(row);
      byEvent.set(row.eventId, list);
      if ((row.interests ?? []).some(Boolean)) {
        withInterests.add(row.userId);
      }
    }
    let commonMeetups = 0;
    let sharedPairs = 0;
    for (const attendees of byEvent.values()) {
      if (summarizeAttendeeInterests(attendees).common.length > 0) {
        commonMeetups += 1;
      }
      const unique = [...new Map(
        attendees.map((row) => [row.userId, row]),
      ).values()];
      for (let i = 0; i < unique.length; i += 1) {
        for (let j = i + 1; j < unique.length; j += 1) {
          if (sharedInterestsWithMe(
            unique[i].interests, unique[j].interests,
          ).length > 0) {
            sharedPairs += 1;
          }
        }
      }
    }
    attendeeCommonMeetupsUpcoming = commonMeetups;
    attendeeSharedPairsUpcoming = sharedPairs;
    attendeeWithInterestsUpcoming = withInterests.size;
  }

  let groupNewMembers7d: number | null = null;
  let groupsWithNewMembers7d: number | null = null;
  if (input.recentMemberships) {
    const since7d = nowMs - 7 * DAY_MS;
    const recent = input.recentMemberships.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at) && at >= since7d && at <= nowMs;
    });
    groupNewMembers7d = recent.length;
    groupsWithNewMembers7d = new Set(
      recent.map((row) => row.communityId).filter(Boolean),
    ).size;
  }

  let groupWelcomeAnnouncements30d: number | null = null;
  if (input.recentBoardPosts) {
    const since30d = nowMs - 30 * DAY_MS;
    groupWelcomeAnnouncements30d = input.recentBoardPosts.filter((post) => {
      if (!(post.body ?? '').includes(WELCOME_MARKER)) return false;
      const at = Date.parse(post.createdAt);
      return !Number.isNaN(at) && at >= since30d && at <= nowMs;
    }).length;
  }

  let photoCheckins7d: number | null = null;
  let photoCheckinAuthors7d: number | null = null;
  let photoChallenges7d: number | null = null;
  if (input.photoCheckins) {
    const sinceDate = new Date(
      Date.parse(`${input.today}T00:00:00Z`) - 6 * DAY_MS,
    ).toISOString().slice(0, 10);
    const recent = input.photoCheckins.filter(
      (row) => row.reviewStatus !== 'rejected'
        && row.checkinDate >= sinceDate
        && row.checkinDate <= input.today,
    );
    photoCheckins7d = recent.length;
    photoCheckinAuthors7d = new Set(
      recent.map((row) => row.userId).filter(Boolean),
    ).size;
    photoChallenges7d = new Set(
      recent.map((row) => row.challengeId).filter(Boolean),
    ).size;
  }

  return {
    attendeeCommonMeetupsUpcoming,
    attendeeSharedPairsUpcoming,
    attendeeWithInterestsUpcoming,
    groupNewMembers7d,
    groupsWithNewMembers7d,
    groupWelcomeAnnouncements30d,
    photoCheckins7d,
    photoCheckinAuthors7d,
    photoChallenges7d,
  };
}
