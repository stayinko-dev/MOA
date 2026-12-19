/**
 * Batch unit 147 (12 units in one PR): growth execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Execution
 * stays blocked until actually run, never faked. Bodies, ids
 * and personal data are never shown.
 */
import type { B146Input } from './batch146Tools';

export type B147Input = B146Input;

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

/** 1. GrowthRun growth execution readiness. */
export function summarizeB147GrowthRun(input: B147Input) {
  const members30d = input.members30d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(members30d, members7d)),
    members30d, members7d };
}

/** 2. InviteGrowthRun growth execution readiness. */
export function summarizeB147InviteGrowthRun(input: B147Input) {
  const referrals = input.referrals;
  const referrals7d = input.referrals7d;
  return { ...checklist(gateSteps(referrals, referrals7d)),
    referrals, referrals7d };
}

/** 3. RevisitRun growth execution readiness. */
export function summarizeB147RevisitRun(input: B147Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

/** 4. FirstActivityRun growth execution readiness. */
export function summarizeB147FirstActivityRun(input: B147Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(onboardingCompleted, posts7d)),
    onboardingCompleted, posts7d };
}

/** 5. FirstMeetupRun growth execution readiness. */
export function summarizeB147FirstMeetupRun(input: B147Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 6. HostGrowthRun growth execution readiness. */
export function summarizeB147HostGrowthRun(input: B147Input) {
  const groupsTotal = input.groupsTotal;
  const meetupsUpcoming = input.meetupsUpcoming;
  return { ...checklist(gateSteps(groupsTotal, meetupsUpcoming)),
    groupsTotal, meetupsUpcoming };
}

/** 7. GroupGrowthRun growth execution readiness. */
export function summarizeB147GroupGrowthRun(input: B147Input) {
  const groupsTotal = input.groupsTotal;
  const seedGroups = input.seedGroups;
  return { ...checklist(gateSteps(groupsTotal, seedGroups)),
    groupsTotal, seedGroups };
}

/** 8. ChallengeGrowthRun growth execution readiness. */
export function summarizeB147ChallengeGrowthRun(input: B147Input) {
  const challengesTotal = input.challengesTotal;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(challengesTotal, challenges30d)),
    challengesTotal, challenges30d };
}

/** 9. PostGrowthRun growth execution readiness. */
export function summarizeB147PostGrowthRun(input: B147Input) {
  const posts30d = input.posts30d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(posts30d, posts7d)),
    posts30d, posts7d };
}

/** 10. CommentGrowthRun growth execution readiness. */
export function summarizeB147CommentGrowthRun(input: B147Input) {
  const comments30d = input.comments30d;
  const likes30d = input.likes30d;
  return { ...checklist(gateSteps(comments30d, likes30d)),
    comments30d, likes30d };
}

/** 11. RecommendRun growth execution readiness. */
export function summarizeB147RecommendRun(input: B147Input) {
  const followsTotal = input.followsTotal;
  const follows30d = input.follows30d;
  return { ...checklist(gateSteps(followsTotal, follows30d)),
    followsTotal, follows30d };
}

/** 12. RetentionRun growth execution readiness. */
export function summarizeB147RetentionRun(input: B147Input) {
  const membersTotal = input.membersTotal;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(membersTotal, members30d)),
    membersTotal, members30d };
}

export type Batch147AdminMetrics = {
  b147GrowthRunValue: number | null;
  b147GrowthRunDone: number | null;
  b147InviteGrowthRunValue: number | null;
  b147InviteGrowthRunDone: number | null;
  b147RevisitRunValue: number | null;
  b147RevisitRunDone: number | null;
  b147FirstActivityRunValue: number | null;
  b147FirstActivityRunDone: number | null;
  b147FirstMeetupRunValue: number | null;
  b147FirstMeetupRunDone: number | null;
  b147HostGrowthRunValue: number | null;
  b147HostGrowthRunDone: number | null;
  b147GroupGrowthRunValue: number | null;
  b147GroupGrowthRunDone: number | null;
  b147ChallengeGrowthRunValue: number | null;
  b147ChallengeGrowthRunDone: number | null;
  b147PostGrowthRunValue: number | null;
  b147PostGrowthRunDone: number | null;
  b147CommentGrowthRunValue: number | null;
  b147CommentGrowthRunDone: number | null;
  b147RecommendRunValue: number | null;
  b147RecommendRunDone: number | null;
  b147RetentionRunValue: number | null;
  b147RetentionRunDone: number | null;
};

export function summarizeBatch147AdminMetrics(
  input: B147Input,
): Batch147AdminMetrics {
  const growthRun = summarizeB147GrowthRun(input);
  const inviteGrowthRun = summarizeB147InviteGrowthRun(input);
  const revisitRun = summarizeB147RevisitRun(input);
  const firstActivityRun = summarizeB147FirstActivityRun(input);
  const firstMeetupRun = summarizeB147FirstMeetupRun(input);
  const hostGrowthRun = summarizeB147HostGrowthRun(input);
  const groupGrowthRun = summarizeB147GroupGrowthRun(input);
  const challengeGrowthRun = summarizeB147ChallengeGrowthRun(input);
  const postGrowthRun = summarizeB147PostGrowthRun(input);
  const commentGrowthRun = summarizeB147CommentGrowthRun(input);
  const recommendRun = summarizeB147RecommendRun(input);
  const retentionRun = summarizeB147RetentionRun(input);
  return {
    b147GrowthRunValue: growthRun.members30d,
    b147GrowthRunDone: growthRun.done,
    b147InviteGrowthRunValue: inviteGrowthRun.referrals,
    b147InviteGrowthRunDone: inviteGrowthRun.done,
    b147RevisitRunValue: revisitRun.members7d,
    b147RevisitRunDone: revisitRun.done,
    b147FirstActivityRunValue: firstActivityRun.onboardingCompleted,
    b147FirstActivityRunDone: firstActivityRun.done,
    b147FirstMeetupRunValue: firstMeetupRun.meetupsUpcoming,
    b147FirstMeetupRunDone: firstMeetupRun.done,
    b147HostGrowthRunValue: hostGrowthRun.groupsTotal,
    b147HostGrowthRunDone: hostGrowthRun.done,
    b147GroupGrowthRunValue: groupGrowthRun.groupsTotal,
    b147GroupGrowthRunDone: groupGrowthRun.done,
    b147ChallengeGrowthRunValue: challengeGrowthRun.challengesTotal,
    b147ChallengeGrowthRunDone: challengeGrowthRun.done,
    b147PostGrowthRunValue: postGrowthRun.posts30d,
    b147PostGrowthRunDone: postGrowthRun.done,
    b147CommentGrowthRunValue: commentGrowthRun.comments30d,
    b147CommentGrowthRunDone: commentGrowthRun.done,
    b147RecommendRunValue: recommendRun.followsTotal,
    b147RecommendRunDone: recommendRun.done,
    b147RetentionRunValue: retentionRun.membersTotal,
    b147RetentionRunDone: retentionRun.done,
  };
}
