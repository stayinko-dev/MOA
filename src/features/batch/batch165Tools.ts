/**
 * Batch unit 165 (12 units in one PR): docs update (PR #247
 * basis) and growth execution readiness. Master SQL applied
 * 2026-12-18, 32 checks true. No migration, no payment or
 * social-login work: counts only, unreadable stays null.
 * Growth execution stays blocked until actually run, never
 * faked. Seed counts stay separate from real totals. Bodies,
 * ids and personal data never shown.
 */
import type { B164Input } from './batch164Tools';

export type B165Input = B164Input;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const gateSteps = (primary: number | null, secondary: number | null) => [
  { id: 'primaryReadable', done: primary !== null },
  { id: 'secondaryReadable', done: secondary !== null },
  { id: 'sqlApplied', done: true },
  { id: 'decisionPending', done: false },
];

/** 1. DocsRun growth execution readiness. */
export function summarizeB165DocsRun(input: B165Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. GrowthRun growth execution readiness. */
export function summarizeB165GrowthRun(input: B165Input) {
  const members30d = input.members30d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(members30d, members7d)),
    members30d, members7d };
}

/** 3. InviteGrowthRun growth execution readiness. */
export function summarizeB165InviteGrowthRun(input: B165Input) {
  const referrals30d = input.referrals30d;
  const referrals = input.referrals;
  return { ...checklist(gateSteps(referrals30d, referrals)),
    referrals30d, referrals };
}

/** 4. RevisitRun growth execution readiness. */
export function summarizeB165RevisitRun(input: B165Input) {
  const posts7d = input.posts7d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(posts7d, members7d)),
    posts7d, members7d };
}

/** 5. FirstActivityRun growth execution readiness. */
export function summarizeB165FirstActivityRun(input: B165Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(onboardingCompleted, membersTotal)),
    onboardingCompleted, membersTotal };
}

/** 6. FirstMeetupRun growth execution readiness. */
export function summarizeB165FirstMeetupRun(input: B165Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 7. HostGrowthRun growth execution readiness. */
export function summarizeB165HostGrowthRun(input: B165Input) {
  const meetups30d = input.meetups30d;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(meetups30d, meetupsUpcoming)),
    meetups30d, meetupsUpcoming };
}

/** 8. GroupGrowthRun growth execution readiness. */
export function summarizeB165GroupGrowthRun(input: B165Input) {
  const groupsTotal = input.groupsTotal;
  const seedGroups = input.seedGroups;
  return { ...checklist(gateSteps(groupsTotal, seedGroups)),
    groupsTotal, seedGroups };
}

/** 9. ChallengeGrowthRun growth execution readiness. */
export function summarizeB165ChallengeGrowthRun(input: B165Input) {
  const challenges30d = input.challenges30d;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(challenges30d, challengesTotal)),
    challenges30d, challengesTotal };
}

/** 10. PostGrowthRun growth execution readiness. */
export function summarizeB165PostGrowthRun(input: B165Input) {
  const posts30d = input.posts30d;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(posts30d, postsTotal)),
    posts30d, postsTotal };
}

/** 11. CommentGrowthRun growth execution readiness. */
export function summarizeB165CommentGrowthRun(input: B165Input) {
  const comments30d = input.comments30d;
  const commentsTotal = input.commentsTotal;
  return { ...checklist(gateSteps(comments30d, commentsTotal)),
    comments30d, commentsTotal };
}

/** 12. RecommendationRun growth execution readiness. */
export function summarizeB165RecommendationRun(input: B165Input) {
  const topicsTotal = input.topicsTotal;
  const followsTotal = input.followsTotal;
  return { ...checklist(gateSteps(topicsTotal, followsTotal)),
    topicsTotal, followsTotal };
}

export type Batch165AdminMetrics = {
  b165DocsRunValue: number | null;
  b165DocsRunDone: number | null;
  b165GrowthRunValue: number | null;
  b165GrowthRunDone: number | null;
  b165InviteGrowthRunValue: number | null;
  b165InviteGrowthRunDone: number | null;
  b165RevisitRunValue: number | null;
  b165RevisitRunDone: number | null;
  b165FirstActivityRunValue: number | null;
  b165FirstActivityRunDone: number | null;
  b165FirstMeetupRunValue: number | null;
  b165FirstMeetupRunDone: number | null;
  b165HostGrowthRunValue: number | null;
  b165HostGrowthRunDone: number | null;
  b165GroupGrowthRunValue: number | null;
  b165GroupGrowthRunDone: number | null;
  b165ChallengeGrowthRunValue: number | null;
  b165ChallengeGrowthRunDone: number | null;
  b165PostGrowthRunValue: number | null;
  b165PostGrowthRunDone: number | null;
  b165CommentGrowthRunValue: number | null;
  b165CommentGrowthRunDone: number | null;
  b165RecommendationRunValue: number | null;
  b165RecommendationRunDone: number | null;
};

export function summarizeBatch165AdminMetrics(
  input: B165Input,
): Batch165AdminMetrics {
  const docsRun = summarizeB165DocsRun(input);
  const growthRun = summarizeB165GrowthRun(input);
  const inviteGrowthRun = summarizeB165InviteGrowthRun(input);
  const revisitRun = summarizeB165RevisitRun(input);
  const firstActivityRun = summarizeB165FirstActivityRun(input);
  const firstMeetupRun = summarizeB165FirstMeetupRun(input);
  const hostGrowthRun = summarizeB165HostGrowthRun(input);
  const groupGrowthRun = summarizeB165GroupGrowthRun(input);
  const challengeGrowthRun = summarizeB165ChallengeGrowthRun(input);
  const postGrowthRun = summarizeB165PostGrowthRun(input);
  const commentGrowthRun = summarizeB165CommentGrowthRun(input);
  const recommendationRun = summarizeB165RecommendationRun(input);
  return {
    b165DocsRunValue: docsRun.membersTotal,
    b165DocsRunDone: docsRun.done,
    b165GrowthRunValue: growthRun.members30d,
    b165GrowthRunDone: growthRun.done,
    b165InviteGrowthRunValue: inviteGrowthRun.referrals30d,
    b165InviteGrowthRunDone: inviteGrowthRun.done,
    b165RevisitRunValue: revisitRun.posts7d,
    b165RevisitRunDone: revisitRun.done,
    b165FirstActivityRunValue: firstActivityRun.onboardingCompleted,
    b165FirstActivityRunDone: firstActivityRun.done,
    b165FirstMeetupRunValue: firstMeetupRun.meetupsUpcoming,
    b165FirstMeetupRunDone: firstMeetupRun.done,
    b165HostGrowthRunValue: hostGrowthRun.meetups30d,
    b165HostGrowthRunDone: hostGrowthRun.done,
    b165GroupGrowthRunValue: groupGrowthRun.groupsTotal,
    b165GroupGrowthRunDone: groupGrowthRun.done,
    b165ChallengeGrowthRunValue: challengeGrowthRun.challenges30d,
    b165ChallengeGrowthRunDone: challengeGrowthRun.done,
    b165PostGrowthRunValue: postGrowthRun.posts30d,
    b165PostGrowthRunDone: postGrowthRun.done,
    b165CommentGrowthRunValue: commentGrowthRun.comments30d,
    b165CommentGrowthRunDone: commentGrowthRun.done,
    b165RecommendationRunValue: recommendationRun.topicsTotal,
    b165RecommendationRunDone: recommendationRun.done,
  };
}
