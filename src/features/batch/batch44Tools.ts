/**
 * Batch unit 44 pure logic, no migration:
 * 1. Profile completeness, strengthened: the existing card
 *    counts six items equally. This adds a weighted score
 *    (interests and photo matter most for being found), a
 *    level, the single next best step, and real strengths
 *    (a substantial bio, three or more interests). Nothing
 *    is invented: every point comes from fields the member
 *    already filled in.
 * 2. Follow recommendation reasons, strengthened: reasons
 *    are ordered and named (their featured interest is one
 *    we share, shared interests with names, same city) with
 *    a transparent strength score. Only declared profile
 *    fields are used; no behaviour tracking.
 * 3. My group/meetup role badges, tidied: one normalized
 *    badge for host/moderator/member/pending/guest with
 *    what the role can do, plus a summary of my roles.
 *    Pending is never shown as a member role, and unknown
 *    roles fall back to guest instead of guessing.
 * Admin aggregates are counts only; a null input keeps its
 * metrics null instead of a fake 0. Bio text, interest
 * names, and member names are never reported.
 */
import {
  profileCompleteness,
  type CompletenessKey,
  type ProfileCompletenessInput,
} from '../profile/profileUnit';

// --- 1. Profile completeness detail -------------------------------

export const COMPLETENESS_WEIGHTS: Record<CompletenessKey, number> = {
  interests: 25,
  photo: 20,
  bio: 20,
  primaryInterest: 15,
  displayName: 10,
  city: 10,
};

export type CompletenessLevel =
  | 'starting' | 'growing' | 'almost' | 'complete';

export type CompletenessStrength =
  | 'richBio' | 'manyInterests' | 'featuredPhoto';

export type ProfileCompletenessDetail = {
  /** Weighted 0-100. */
  weightedPercent: number;
  level: CompletenessLevel;
  /** Highest-weight missing item, or null when complete. */
  nextKey: CompletenessKey | null;
  /** Points the next step would add. */
  nextGain: number;
  strengths: CompletenessStrength[];
  done: CompletenessKey[];
  missing: CompletenessKey[];
};

export function profileCompletenessDetail(
  input: ProfileCompletenessInput,
): ProfileCompletenessDetail {
  const base = profileCompleteness(input);
  const weightedPercent = base.done.reduce(
    (sum, key) => sum + COMPLETENESS_WEIGHTS[key], 0,
  );
  const missingByWeight = [...base.missing].sort(
    (a, b) => COMPLETENESS_WEIGHTS[b] - COMPLETENESS_WEIGHTS[a],
  );
  const nextKey = missingByWeight[0] ?? null;
  const interests = [...new Set(
    input.interests.map((t) => t.trim()).filter(Boolean),
  )];
  const strengths: CompletenessStrength[] = [];
  if (input.bio.trim().length >= 30) strengths.push('richBio');
  if (interests.length >= 3) strengths.push('manyInterests');
  if (base.done.includes('photo')
    && base.done.includes('primaryInterest')) {
    strengths.push('featuredPhoto');
  }
  return {
    weightedPercent,
    level: base.complete ? 'complete'
      : weightedPercent >= 70 ? 'almost'
        : weightedPercent >= 35 ? 'growing' : 'starting',
    nextKey,
    nextGain: nextKey ? COMPLETENESS_WEIGHTS[nextKey] : 0,
    strengths,
    done: base.done,
    missing: base.missing,
  };
}

// --- 2. Follow recommendation reasons ------------------------------

export type FollowReasonKind =
  | 'featuredShared' | 'sharedInterests' | 'sameCity';

export type FollowReason = {
  kind: FollowReasonKind;
  /** Interest names for featured/shared reasons (top 3). */
  topics: string[];
  /** Total shared count for the shared reason. */
  count: number;
  city: string;
};

export type FollowRecommendationExplanation = {
  reasons: FollowReason[];
  /** Transparent score: featured 3, each shared 2, city 1. */
  strength: number;
  strengthLevel: 'strong' | 'good' | 'light';
};

export function explainFollowRecommendation(input: {
  sharedInterests: string[];
  sameCity: boolean;
  city?: string;
  primaryInterest?: string | null;
}): FollowRecommendationExplanation {
  const shared = [...new Set(
    input.sharedInterests.map((t) => t.trim()).filter(Boolean),
  )];
  const primary = input.primaryInterest?.trim() || null;
  const reasons: FollowReason[] = [];
  let strength = 0;
  if (primary && shared.includes(primary)) {
    reasons.push({
      kind: 'featuredShared', topics: [primary], count: 1, city: '',
    });
    strength += 3;
  }
  if (shared.length > 0) {
    reasons.push({
      kind: 'sharedInterests',
      topics: shared.slice(0, 3),
      count: shared.length,
      city: '',
    });
    strength += shared.length * 2;
  }
  if (input.sameCity) {
    reasons.push({
      kind: 'sameCity', topics: [], count: 0,
      city: (input.city ?? '').trim(),
    });
    strength += 1;
  }
  return {
    reasons,
    strength,
    strengthLevel: strength >= 7 ? 'strong'
      : strength >= 4 ? 'good' : 'light',
  };
}

// --- 3. Role badges -------------------------------------------------

export type RoleBadgeKey =
  | 'host' | 'moderator' | 'member' | 'pending' | 'guest';

export type RoleBadge = {
  key: RoleBadgeKey;
  /** Host or moderator of an active membership. */
  canManage: boolean;
  /** Host only: role changes and group settings. */
  canAdminister: boolean;
};

export function roleBadge(
  role: string | null | undefined,
  status: string | null | undefined,
): RoleBadge {
  if (status === 'pending') {
    return { key: 'pending', canManage: false, canAdminister: false };
  }
  if (status !== 'active' && status != null && status !== '') {
    return { key: 'guest', canManage: false, canAdminister: false };
  }
  if (role === 'host') {
    return { key: 'host', canManage: true, canAdminister: true };
  }
  if (role === 'moderator') {
    return { key: 'moderator', canManage: true, canAdminister: false };
  }
  if (role === 'member') {
    return { key: 'member', canManage: false, canAdminister: false };
  }
  return { key: 'guest', canManage: false, canAdminister: false };
}

export type MyRoleSummary = {
  host: number;
  moderator: number;
  member: number;
  pending: number;
  total: number;
};

export function summarizeMyRoles(
  rows: { role: string | null; status: string | null }[],
): MyRoleSummary {
  const summary: MyRoleSummary = {
    host: 0, moderator: 0, member: 0, pending: 0, total: 0,
  };
  for (const row of rows) {
    const badge = roleBadge(row.role, row.status);
    if (badge.key === 'guest') continue;
    summary[badge.key] += 1;
    summary.total += 1;
  }
  return summary;
}

// --- Admin aggregates ------------------------------------------------

export type Batch44AdminMetrics = {
  strongProfiles: number | null;
  averageWeightedCompleteness: number | null;
  profilesMissingPhoto: number | null;
  recommendableMembers: number | null;
  recommendableWithCity: number | null;
  recommendableWithFeatured: number | null;
  hostMemberships: number | null;
  moderatorMemberships: number | null;
  pendingMemberships: number | null;
};

export const BATCH44_ADMIN_UNAVAILABLE: Batch44AdminMetrics = {
  strongProfiles: null,
  averageWeightedCompleteness: null,
  profilesMissingPhoto: null,
  recommendableMembers: null,
  recommendableWithCity: null,
  recommendableWithFeatured: null,
  hostMemberships: null,
  moderatorMemberships: null,
  pendingMemberships: null,
};

export type Batch44ProfileRow = ProfileCompletenessInput & {
  visibility: string;
};

export function summarizeBatch44AdminMetrics(input: {
  profiles: Batch44ProfileRow[] | null;
  memberships: { role: string | null; status: string | null }[] | null;
}): Batch44AdminMetrics {
  const { profiles, memberships } = input;
  let strongProfiles: number | null = null;
  let averageWeightedCompleteness: number | null = null;
  let profilesMissingPhoto: number | null = null;
  let recommendableMembers: number | null = null;
  let recommendableWithCity: number | null = null;
  let recommendableWithFeatured: number | null = null;
  if (profiles) {
    strongProfiles = 0;
    profilesMissingPhoto = 0;
    recommendableMembers = 0;
    recommendableWithCity = 0;
    recommendableWithFeatured = 0;
    let total = 0;
    for (const row of profiles) {
      const detail = profileCompletenessDetail(row);
      total += detail.weightedPercent;
      if (detail.weightedPercent >= 80) strongProfiles += 1;
      if (detail.missing.includes('photo')) {
        profilesMissingPhoto += 1;
      }
      const interests = row.interests.filter((t) => t.trim());
      if (row.visibility === 'public' && interests.length > 0) {
        recommendableMembers += 1;
        if (row.city.trim()) recommendableWithCity += 1;
        if (row.primaryInterest
          && interests.includes(row.primaryInterest)) {
          recommendableWithFeatured += 1;
        }
      }
    }
    averageWeightedCompleteness = profiles.length === 0 ? null
      : Math.round(total / profiles.length);
  }
  let hostMemberships: number | null = null;
  let moderatorMemberships: number | null = null;
  let pendingMemberships: number | null = null;
  if (memberships) {
    const summary = summarizeMyRoles(memberships);
    hostMemberships = summary.host;
    moderatorMemberships = summary.moderator;
    pendingMemberships = summary.pending;
  }
  return {
    strongProfiles,
    averageWeightedCompleteness,
    profilesMissingPhoto,
    recommendableMembers,
    recommendableWithCity,
    recommendableWithFeatured,
    hostMemberships,
    moderatorMemberships,
    pendingMemberships,
  };
}
