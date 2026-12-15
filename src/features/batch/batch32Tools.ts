/**
 * Batch unit 32 pure logic, no migration:
 * 1. Challenge team battle: there is no team table, so the
 *    two-team split lives on this device only (userId ->
 *    'a' | 'b'). Scores are derived from the real participant
 *    progress the detail screen already loaded (counting
 *    check-ins, average progress, completions). The device
 *    split never changes the server ranking, progress, or
 *    badges, and the panel says so.
 * 2. Meetup photo album: every board photo post of the
 *    meetup community in one place (any category, unlike the
 *    review-photo strip), filterable by before/after the
 *    meetup start, newest first. Photos come only from posts
 *    the member can already read.
 * 3. Group member intro cards: active members as cards from
 *    the profile fields the member query already may read
 *    (bio, city, interests). A private profile's intro fields
 *    are never shown to anyone but its owner, even if a row
 *    somehow arrives; followers-only fields show only when
 *    RLS already let this viewer read the profile.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Device team splits are
 * never reported.
 */

// --- 1. Challenge team battle (device-only split) ----------------

export type TeamSide = 'a' | 'b';
export type TeamAssignments = Record<string, TeamSide>;

export type TeamParticipant = {
  userId: string;
  displayName: string;
  username: string;
  checkinCount: number;
  progress: number;
  completed: boolean;
  mine: boolean;
};

export type TeamSummary = {
  side: TeamSide;
  members: TeamParticipant[];
  /** Sum of counting check-ins — the team score. */
  score: number;
  /** Mean progress of members, 0-100; 0 with no members. */
  averageProgress: number;
  completers: number;
};

export type TeamBattle = {
  a: TeamSummary;
  b: TeamSummary;
  unassigned: TeamParticipant[];
  /** Leading side by score, 'tie', or null until both teams
   *  have at least one member. */
  leader: TeamSide | 'tie' | null;
};

export function teamStorageKey(challengeId: string): string {
  return `moa-batch32-teams-${challengeId}`;
}

/** Parse a stored split; anything malformed becomes empty. */
export function parseTeamAssignments(
  raw: string | null,
): TeamAssignments {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object'
      || Array.isArray(parsed)) return {};
    const result: TeamAssignments = {};
    for (const [userId, side] of Object.entries(
      parsed as Record<string, unknown>)) {
      if (side === 'a' || side === 'b') result[userId] = side;
    }
    return result;
  } catch {
    return {};
  }
}

/** Keep only assignments for people still participating. */
export function pruneTeamAssignments(
  assignments: TeamAssignments,
  participants: TeamParticipant[],
): TeamAssignments {
  const ids = new Set(participants.map((p) => p.userId));
  const result: TeamAssignments = {};
  for (const [userId, side] of Object.entries(assignments)) {
    if (ids.has(userId)) result[userId] = side;
  }
  return result;
}

/**
 * Greedy balance: strongest check-in counts first, each person
 * joins the team with the lower score (then fewer members).
 * Deterministic for the same participant list.
 */
export function autoBalanceTeams(
  participants: TeamParticipant[],
): TeamAssignments {
  const sorted = [...participants].sort((x, y) =>
    y.checkinCount - x.checkinCount
    || x.displayName.localeCompare(y.displayName)
    || x.userId.localeCompare(y.userId));
  const result: TeamAssignments = {};
  const score: Record<TeamSide, number> = { a: 0, b: 0 };
  const size: Record<TeamSide, number> = { a: 0, b: 0 };
  for (const participant of sorted) {
    const side: TeamSide = score.a !== score.b
      ? (score.a < score.b ? 'a' : 'b')
      : size.a <= size.b ? 'a' : 'b';
    result[participant.userId] = side;
    score[side] += participant.checkinCount;
    size[side] += 1;
  }
  return result;
}

function summarizeTeam(
  side: TeamSide,
  members: TeamParticipant[],
): TeamSummary {
  const score = members.reduce((sum, p) => sum + p.checkinCount, 0);
  return {
    side,
    members,
    score,
    averageProgress: members.length === 0 ? 0
      : Math.round(members.reduce((sum, p) => sum + p.progress, 0)
        / members.length),
    completers: members.filter((p) => p.completed).length,
  };
}

export function summarizeTeamBattle(
  participants: TeamParticipant[],
  assignments: TeamAssignments,
): TeamBattle {
  const clean = pruneTeamAssignments(assignments, participants);
  const byScore = (x: TeamParticipant, y: TeamParticipant) =>
    y.checkinCount - x.checkinCount
    || x.displayName.localeCompare(y.displayName);
  const a = summarizeTeam('a', participants
    .filter((p) => clean[p.userId] === 'a').sort(byScore));
  const b = summarizeTeam('b', participants
    .filter((p) => clean[p.userId] === 'b').sort(byScore));
  const unassigned = participants
    .filter((p) => !clean[p.userId]).sort(byScore);
  const leader = a.members.length === 0 || b.members.length === 0
    ? null
    : a.score === b.score ? 'tie' : a.score > b.score ? 'a' : 'b';
  return { a, b, unassigned, leader };
}

// --- 2. Meetup photo album ----------------------------------------

export type AlbumPost = {
  id: string;
  userId: string;
  displayName: string;
  username: string;
  body: string;
  createdAt: string;
  kind: 'post' | 'announcement';
  category: string;
  photoUrl: string | null;
};

export type AlbumPhoto = {
  postId: string;
  userId: string;
  authorLabel: string;
  body: string;
  createdAt: string;
  kind: 'post' | 'announcement';
  category: string;
  url: string;
  /** Posted at or after the meetup start. */
  afterStart: boolean;
};

export type AlbumFilter = 'all' | 'after' | 'before';

/** All board photos of the meetup, newest first. */
export function collectMeetupAlbum(
  posts: AlbumPost[] | null,
  startsAt: string,
): AlbumPhoto[] {
  if (!posts) return [];
  const startMs = Date.parse(startsAt);
  return posts
    .filter((post): post is AlbumPost & { photoUrl: string } =>
      Boolean(post.photoUrl))
    .map((post) => ({
      postId: post.id,
      userId: post.userId,
      authorLabel: post.displayName || post.username,
      body: post.body,
      createdAt: post.createdAt,
      kind: post.kind,
      category: post.category,
      url: post.photoUrl,
      afterStart: !Number.isNaN(startMs)
        && Date.parse(post.createdAt) >= startMs,
    }))
    .sort((x, y) => y.createdAt.localeCompare(x.createdAt)
      || x.postId.localeCompare(y.postId));
}

export function filterMeetupAlbum(
  photos: AlbumPhoto[],
  filter: AlbumFilter,
): AlbumPhoto[] {
  if (filter === 'all') return photos;
  return photos.filter((photo) =>
    filter === 'after' ? photo.afterStart : !photo.afterStart);
}

export function summarizeMeetupAlbum(photos: AlbumPhoto[]): {
  total: number;
  afterStart: number;
  beforeStart: number;
  authors: number;
} {
  return {
    total: photos.length,
    afterStart: photos.filter((p) => p.afterStart).length,
    beforeStart: photos.filter((p) => !p.afterStart).length,
    authors: new Set(photos.map((p) => p.userId)).size,
  };
}

// --- 3. Group member intro cards ----------------------------------

export type IntroMember = {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: 'host' | 'moderator' | 'member';
  status: 'pending' | 'active' | 'rejected';
  mine?: boolean;
  joinedAt?: string | null;
  bio?: string;
  city?: string;
  interests?: string[];
  visibility?: 'public' | 'followers' | 'private' | null;
};

export type IntroCard = {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  role: IntroMember['role'];
  mine: boolean;
  joinedAt: string | null;
  /** Intro fields the viewer may see; empty when hidden. */
  bio: string;
  city: string;
  interests: string[];
  /** True when intro fields exist but are hidden by privacy,
   *  or the profile row itself was not readable. */
  introHidden: boolean;
  /** True when at least one intro field is shown. */
  hasIntro: boolean;
};

const ROLE_ORDER: Record<IntroMember['role'], number> = {
  host: 0, moderator: 1, member: 2,
};

/**
 * Active members as intro cards, hosts first then earliest
 * joiners. Private profiles keep their intro fields to
 * themselves; a member whose profile row RLS hid (no name,
 * no username) still appears, with the intro marked hidden
 * instead of inventing a name.
 */
export function buildIntroCards(members: IntroMember[]): IntroCard[] {
  return members
    .filter((member) => member.status === 'active')
    .map((member): IntroCard => {
      const mine = Boolean(member.mine);
      const maySeeIntro = mine || member.visibility !== 'private';
      const bio = maySeeIntro ? (member.bio ?? '').trim() : '';
      const city = maySeeIntro ? (member.city ?? '').trim() : '';
      const interests = maySeeIntro
        ? [...new Set((member.interests ?? [])
          .map((item) => item.trim()).filter(Boolean))].slice(0, 5)
        : [];
      const hasIntro = Boolean(bio || city || interests.length > 0);
      const profileReadable = Boolean(
        member.displayName || member.username);
      return {
        userId: member.userId,
        name: member.displayName || member.username,
        username: member.username,
        avatarUrl: member.avatarUrl,
        role: member.role,
        mine,
        joinedAt: member.joinedAt ?? null,
        bio,
        city,
        interests,
        introHidden: !hasIntro
          && (!profileReadable
            || (member.visibility === 'private' && !mine)),
        hasIntro,
      };
    })
    .sort((x, y) => ROLE_ORDER[x.role] - ROLE_ORDER[y.role]
      || (x.joinedAt ?? '').localeCompare(y.joinedAt ?? '')
      || x.name.localeCompare(y.name));
}

export function summarizeIntroCards(cards: IntroCard[]): {
  total: number;
  withIntro: number;
  hidden: number;
} {
  return {
    total: cards.length,
    withIntro: cards.filter((card) => card.hasIntro).length,
    hidden: cards.filter((card) => card.introHidden).length,
  };
}

// --- Admin aggregates ---------------------------------------------

export type Batch32AdminMetrics = {
  /** Active non-seed challenges with 4+ participants. */
  teamReadyChallenges: number | null;
  /** Participants across those challenges. */
  teamReadyParticipants: number | null;
  /** Largest team-ready challenge by participants. */
  teamReadyLargest: number | null;
  /** Board photo posts in the last 90 days. */
  albumPhotos90d: number | null;
  /** Communities with board photos in 90 days. */
  albumCommunities90d: number | null;
  /** Members who posted board photos in 90 days. */
  albumAuthors90d: number | null;
  /** Public profiles with any intro field filled. */
  introReadyPublicProfiles: number | null;
  /** Public profiles with a bio. */
  introWithBioPublic: number | null;
  /** Public profiles with interests. */
  introWithInterestsPublic: number | null;
};

export const BATCH32_ADMIN_UNAVAILABLE: Batch32AdminMetrics = {
  teamReadyChallenges: null,
  teamReadyParticipants: null,
  teamReadyLargest: null,
  albumPhotos90d: null,
  albumCommunities90d: null,
  albumAuthors90d: null,
  introReadyPublicProfiles: null,
  introWithBioPublic: null,
  introWithInterestsPublic: null,
};

export type Batch32AdminInput = {
  /** Challenges admin can read, or null. */
  challenges: {
    id: string; startsOn: string; endsOn: string; seed: boolean;
  }[] | null;
  /** Participant rows, or null when unreadable. */
  participants: { challengeId: string; userId: string }[] | null;
  /** Board photo posts from 90 days, or null when the photo
   *  column is not applied yet. */
  albumPosts90d: { communityId: string; userId: string }[] | null;
  /** Profile intro fields, or null. Only presence is counted;
   *  bio/city text never leaves this summary. */
  profiles: {
    bio: string; city: string; interests: string[];
    visibility: string;
  }[] | null;
  /** Local date YYYY-MM-DD for the active window. */
  today?: string;
};

export function summarizeBatch32AdminMetrics(
  input: Batch32AdminInput,
): Batch32AdminMetrics {
  let teamReadyChallenges: number | null = null;
  let teamReadyParticipants: number | null = null;
  let teamReadyLargest: number | null = null;
  if (input.challenges && input.participants) {
    const today = input.today
      ?? new Date().toISOString().slice(0, 10);
    const countByChallenge = new Map<string, number>();
    for (const row of input.participants) {
      countByChallenge.set(row.challengeId,
        (countByChallenge.get(row.challengeId) ?? 0) + 1);
    }
    const ready = input.challenges.filter((challenge) =>
      !challenge.seed
      && challenge.startsOn <= today && today <= challenge.endsOn
      && (countByChallenge.get(challenge.id) ?? 0) >= 4);
    teamReadyChallenges = ready.length;
    teamReadyParticipants = ready.reduce((sum, challenge) =>
      sum + (countByChallenge.get(challenge.id) ?? 0), 0);
    teamReadyLargest = ready.reduce((max, challenge) =>
      Math.max(max, countByChallenge.get(challenge.id) ?? 0), 0);
  }

  let albumPhotos90d: number | null = null;
  let albumCommunities90d: number | null = null;
  let albumAuthors90d: number | null = null;
  if (input.albumPosts90d) {
    albumPhotos90d = input.albumPosts90d.length;
    albumCommunities90d = new Set(
      input.albumPosts90d.map((post) => post.communityId)).size;
    albumAuthors90d = new Set(
      input.albumPosts90d.map((post) => post.userId)).size;
  }

  let introReadyPublicProfiles: number | null = null;
  let introWithBioPublic: number | null = null;
  let introWithInterestsPublic: number | null = null;
  if (input.profiles) {
    const publicProfiles = input.profiles
      .filter((profile) => profile.visibility === 'public');
    introWithBioPublic = publicProfiles
      .filter((profile) => profile.bio.trim()).length;
    introWithInterestsPublic = publicProfiles
      .filter((profile) => profile.interests.length > 0).length;
    introReadyPublicProfiles = publicProfiles.filter((profile) =>
      profile.bio.trim() || profile.city.trim()
      || profile.interests.length > 0).length;
  }

  return {
    teamReadyChallenges,
    teamReadyParticipants,
    teamReadyLargest,
    albumPhotos90d,
    albumCommunities90d,
    albumAuthors90d,
    introReadyPublicProfiles,
    introWithBioPublic,
    introWithInterestsPublic,
  };
}
