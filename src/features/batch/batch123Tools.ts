/**
 * Batch unit 123 (12 units in one PR): launch-gate closing, round 10.
 * Search, explore, home, community and Shorts activity, profile
 * completeness, onboarding and invite conversion, report, block,
 * support and admin activity. No migration: reuses batch 122 rows
 * plus topic, video-media, profile-field, report, block and audit
 * counts. Search terms are never stored, so search activity is
 * shown through topic/content supply only and the panel says so.
 * Counts only; unreadable sources stay null, never a fake zero.
 */
import type { B122Input } from './batch122Tools';

export type B123Input = B122Input & {
  topicsTotal: number | null;
  shortsTotal: number | null;
  shorts30d: number | null;
  profilesWithAvatar: number | null;
  profilesWithBio: number | null;
  profilesWithCity: number | null;
  reportsTotal: number | null;
  reports30d: number | null;
  blocks30d: number | null;
  audit30d: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const share = (part: number | null, whole: number | null) => (
  part === null || whole === null || whole === 0 ? null
    : Math.min(100, Math.round((part / whole) * 100)));

/** 1. Search activity: topic and content supply are real. Search
 *  terms are not stored, so no search volume is claimed. */
export function summarizeB123Search(input: B123Input) {
  const steps = [
    { id: 'topicsReadable', done: input.topicsTotal !== null },
    { id: 'contentReadable', done: input.posts30d !== null },
    { id: 'searchLogDecided', done: false },
  ];
  return { ...checklist(steps), topicsTotal: input.topicsTotal,
    posts30d: input.posts30d };
}

/** 2. Explore activity: upcoming meetups, groups and challenges
 *  are the real supply explore can surface. */
export function summarizeB123Explore(input: B123Input) {
  const steps = [
    { id: 'meetupsReadable', done: input.meetupsUpcoming !== null },
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'challengesReadable', done: input.challengesTotal !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps),
    meetupsUpcoming: input.meetupsUpcoming,
    groupsTotal: input.groupsTotal,
    challengesTotal: input.challengesTotal };
}

/** 3. Home activity: 7-day posts and joins plus upcoming meetups.
 *  Home stays simple with three default sections. */
export function summarizeB123Home(input: B123Input) {
  const steps = [
    { id: 'postsReadable', done: input.posts7d !== null },
    { id: 'joinsReadable', done: input.members7d !== null },
    { id: 'meetupsReadable', done: input.meetupsUpcoming !== null },
    { id: 'homeSimple', done: true },
  ];
  return { ...checklist(steps), posts7d: input.posts7d,
    members7d: input.members7d,
    meetupsUpcoming: input.meetupsUpcoming };
}

/** 4. Community activity: groups, 30-day posts and comments. */
export function summarizeB123Community(input: B123Input) {
  const steps = [
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'postsReadable', done: input.posts30d !== null },
    { id: 'commentsReadable', done: input.comments30d !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), groupsTotal: input.groupsTotal,
    posts30d: input.posts30d, comments30d: input.comments30d };
}

/** 5. Shorts activity: video media rows are real Shorts; sample
 *  entries have no video row and are never counted here. */
export function summarizeB123Shorts(input: B123Input) {
  const steps = [
    { id: 'shortsReadable', done: input.shortsTotal !== null },
    { id: 'recentReadable', done: input.shorts30d !== null },
    { id: 'sampleSeparated', done: true },
  ];
  return { ...checklist(steps), shortsTotal: input.shortsTotal,
    shorts30d: input.shorts30d,
    recentShare: share(input.shorts30d, input.shortsTotal) };
}

/** 6. Profile completeness: avatar, bio and city field counts
 *  against members. Field contents are never read here. */
export function summarizeB123Profile(input: B123Input) {
  const steps = [
    { id: 'avatarReadable', done: input.profilesWithAvatar !== null },
    { id: 'bioReadable', done: input.profilesWithBio !== null },
    { id: 'cityReadable', done: input.profilesWithCity !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal,
    profilesWithAvatar: input.profilesWithAvatar,
    profilesWithBio: input.profilesWithBio,
    profilesWithCity: input.profilesWithCity,
    avatarShare: share(input.profilesWithAvatar, input.membersTotal) };
}

/** 7. Onboarding conversion: completed and skipped counts are
 *  real; undecided members count in neither. */
export function summarizeB123Onboarding(input: B123Input) {
  const decided = input.onboardingCompleted === null
    || input.onboardingSkipped === null ? null
    : input.onboardingCompleted + input.onboardingSkipped;
  const steps = [
    { id: 'completedReadable', done: input.onboardingCompleted !== null },
    { id: 'skippedReadable', done: input.onboardingSkipped !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps),
    onboardingCompleted: input.onboardingCompleted,
    onboardingSkipped: input.onboardingSkipped,
    completionShare: share(input.onboardingCompleted, decided) };
}

/** 8. Invite conversion: referral joins against 30-day joins.
 *  A referral row is a completed join, not a click. */
export function summarizeB123Invite(input: B123Input) {
  const steps = [
    { id: 'referralsReadable', done: input.referrals !== null },
    { id: 'recentReadable', done: input.referrals30d !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), referrals: input.referrals,
    referrals30d: input.referrals30d,
    inviteShare30d: share(input.referrals30d, input.members30d) };
}

/** 9. Report activity: total and 30-day report counts only;
 *  reasons and member ids are never shown. */
export function summarizeB123Reports(input: B123Input) {
  const steps = [
    { id: 'reportsReadable', done: input.reportsTotal !== null },
    { id: 'recentReadable', done: input.reports30d !== null },
    { id: 'slaDecided', done: false },
  ];
  return { ...checklist(steps), reportsTotal: input.reportsTotal,
    reports30d: input.reports30d };
}

/** 10. Block activity: readable block rows only; who blocked
 *  whom is never shown. */
export function summarizeB123Blocks(input: B123Input) {
  const steps = [
    { id: 'blocksReadable', done: input.blocks !== null },
    { id: 'recentReadable', done: input.blocks30d !== null },
    { id: 'scopeNoted', done: true },
  ];
  return { ...checklist(steps), blocks: input.blocks,
    blocks30d: input.blocks30d };
}

/** 11. Support activity: open, total, 30-day and answered
 *  support counts. Request bodies are never read here. */
export function summarizeB123Support(input: B123Input) {
  const steps = [
    { id: 'supportReadable', done: input.supportTotal !== null },
    { id: 'openReadable', done: input.supportOpen !== null },
    { id: 'slaDecided', done: false },
  ];
  return { ...checklist(steps), supportTotal: input.supportTotal,
    supportOpen: input.supportOpen, support30d: input.support30d,
    supportAnswered: input.supportAnswered };
}

/** 12. Admin activity: 30-day audit rows and error/report table
 *  readability. Until the master SQL is applied these stay
 *  preparing, never a fake zero. */
export function summarizeB123Admin(input: B123Input) {
  const steps = [
    { id: 'auditReadable', done: input.audit30d !== null },
    { id: 'errorsReadable', done: input.errors !== null },
    { id: 'reportsReadable', done: input.reports !== null },
    { id: 'twoAccountTested', done: false },
  ];
  return { ...checklist(steps), audit30d: input.audit30d,
    auditRows: input.audit?.length ?? null,
    errorRows: input.errors?.length ?? null };
}

export type Batch123AdminMetrics = {
  b123TopicsTotal: number | null;
  b123SearchDone: number | null;
  b123ExploreDone: number | null;
  b123Posts7d: number | null;
  b123HomeDone: number | null;
  b123CommunityDone: number | null;
  b123ShortsTotal: number | null;
  b123ShortsDone: number | null;
  b123ProfilesWithAvatar: number | null;
  b123ProfileDone: number | null;
  b123OnboardingCompleted: number | null;
  b123OnboardingDone: number | null;
  b123Referrals30d: number | null;
  b123InviteDone: number | null;
  b123Reports30d: number | null;
  b123ReportsDone: number | null;
  b123Blocks30d: number | null;
  b123BlocksDone: number | null;
  b123SupportOpen: number | null;
  b123SupportDone: number | null;
  b123Audit30d: number | null;
  b123AdminDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch123AdminMetrics(
  input: B123Input,
): Batch123AdminMetrics {
  const search = summarizeB123Search(input);
  const explore = summarizeB123Explore(input);
  const home = summarizeB123Home(input);
  const community = summarizeB123Community(input);
  const shorts = summarizeB123Shorts(input);
  const profile = summarizeB123Profile(input);
  const onboarding = summarizeB123Onboarding(input);
  const invite = summarizeB123Invite(input);
  const reports = summarizeB123Reports(input);
  const blocks = summarizeB123Blocks(input);
  const support = summarizeB123Support(input);
  const admin = summarizeB123Admin(input);
  return {
    b123TopicsTotal: search.topicsTotal,
    b123SearchDone: search.done,
    b123ExploreDone: explore.done,
    b123Posts7d: home.posts7d,
    b123HomeDone: home.done,
    b123CommunityDone: community.done,
    b123ShortsTotal: shorts.shortsTotal,
    b123ShortsDone: shorts.done,
    b123ProfilesWithAvatar: profile.profilesWithAvatar,
    b123ProfileDone: profile.done,
    b123OnboardingCompleted: onboarding.onboardingCompleted,
    b123OnboardingDone: onboarding.done,
    b123Referrals30d: invite.referrals30d,
    b123InviteDone: invite.done,
    b123Reports30d: reports.reports30d,
    b123ReportsDone: reports.done,
    b123Blocks30d: blocks.blocks30d,
    b123BlocksDone: blocks.done,
    b123SupportOpen: support.supportOpen,
    b123SupportDone: support.done,
    b123Audit30d: admin.audit30d,
    b123AdminDone: admin.done,
  };
}
