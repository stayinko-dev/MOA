/**
 * Batch unit 159 (12 units in one PR): seed execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts
 * only, unreadable stays null. Seed and supply execution
 * stays blocked until actually done, never faked. Seed
 * counts stay separate from real totals. Bodies, ids and
 * personal data never shown.
 */
import type { B158Input } from './batch158Tools';

export type B159Input = B158Input;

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

/** 1. SeedRun seed execution readiness. */
export function summarizeB159SeedRun(input: B159Input) {
  const seedGroups = input.seedGroups;
  const seedMeetups = input.seedMeetups;
  return { ...checklist(gateSteps(seedGroups, seedMeetups)),
    seedGroups, seedMeetups };
}

/** 2. SupplyRun seed execution readiness. */
export function summarizeB159SupplyRun(input: B159Input) {
  const groupsTotal = input.groupsTotal;
  const challengesTotal = input.challengesTotal;
  return { ...checklist(gateSteps(groupsTotal, challengesTotal)),
    groupsTotal, challengesTotal };
}

/** 3. FocusRun seed execution readiness. */
export function summarizeB159FocusRun(input: B159Input) {
  const seedGroups = input.seedGroups;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(seedGroups, groupsTotal)),
    seedGroups, groupsTotal };
}

/** 4. HostRecruitRun seed execution readiness. */
export function summarizeB159HostRecruitRun(input: B159Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 5. GroupSupplyRun seed execution readiness. */
export function summarizeB159GroupSupplyRun(input: B159Input) {
  const groupsTotal = input.groupsTotal;
  const seedGroups = input.seedGroups;
  return { ...checklist(gateSteps(groupsTotal, seedGroups)),
    groupsTotal, seedGroups };
}

/** 6. MeetupSupplyRun seed execution readiness. */
export function summarizeB159MeetupSupplyRun(input: B159Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const seedMeetups = input.seedMeetups;
  return { ...checklist(gateSteps(meetupsUpcoming, seedMeetups)),
    meetupsUpcoming, seedMeetups };
}

/** 7. ChallengeSupplyRun seed execution readiness. */
export function summarizeB159ChallengeSupplyRun(input: B159Input) {
  const challengesTotal = input.challengesTotal;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(challengesTotal, challenges30d)),
    challengesTotal, challenges30d };
}

/** 8. PostSupplyRun seed execution readiness. */
export function summarizeB159PostSupplyRun(input: B159Input) {
  const postsTotal = input.postsTotal;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(postsTotal, posts30d)),
    postsTotal, posts30d };
}

/** 9. PhotoSupplyRun seed execution readiness. */
export function summarizeB159PhotoSupplyRun(input: B159Input) {
  const mediaImages = input.mediaImages;
  const mediaTotal = input.mediaTotal;
  return { ...checklist(gateSteps(mediaImages, mediaTotal)),
    mediaImages, mediaTotal };
}

/** 10. CommentSupplyRun seed execution readiness. */
export function summarizeB159CommentSupplyRun(input: B159Input) {
  const commentsTotal = input.commentsTotal;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(commentsTotal, comments30d)),
    commentsTotal, comments30d };
}

/** 11. InviteSupplyRun seed execution readiness. */
export function summarizeB159InviteSupplyRun(input: B159Input) {
  const referrals = input.referrals;
  const referrals30d = input.referrals30d;
  return { ...checklist(gateSteps(referrals, referrals30d)),
    referrals, referrals30d };
}

/** 12. FirstActivityRun seed execution readiness. */
export function summarizeB159FirstActivityRun(input: B159Input) {
  const onboardingCompleted = input.onboardingCompleted;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(onboardingCompleted, membersTotal)),
    onboardingCompleted, membersTotal };
}

export type Batch159AdminMetrics = {
  b159SeedRunValue: number | null;
  b159SeedRunDone: number | null;
  b159SupplyRunValue: number | null;
  b159SupplyRunDone: number | null;
  b159FocusRunValue: number | null;
  b159FocusRunDone: number | null;
  b159HostRecruitRunValue: number | null;
  b159HostRecruitRunDone: number | null;
  b159GroupSupplyRunValue: number | null;
  b159GroupSupplyRunDone: number | null;
  b159MeetupSupplyRunValue: number | null;
  b159MeetupSupplyRunDone: number | null;
  b159ChallengeSupplyRunValue: number | null;
  b159ChallengeSupplyRunDone: number | null;
  b159PostSupplyRunValue: number | null;
  b159PostSupplyRunDone: number | null;
  b159PhotoSupplyRunValue: number | null;
  b159PhotoSupplyRunDone: number | null;
  b159CommentSupplyRunValue: number | null;
  b159CommentSupplyRunDone: number | null;
  b159InviteSupplyRunValue: number | null;
  b159InviteSupplyRunDone: number | null;
  b159FirstActivityRunValue: number | null;
  b159FirstActivityRunDone: number | null;
};

export function summarizeBatch159AdminMetrics(
  input: B159Input,
): Batch159AdminMetrics {
  const seedRun = summarizeB159SeedRun(input);
  const supplyRun = summarizeB159SupplyRun(input);
  const focusRun = summarizeB159FocusRun(input);
  const hostRecruitRun = summarizeB159HostRecruitRun(input);
  const groupSupplyRun = summarizeB159GroupSupplyRun(input);
  const meetupSupplyRun = summarizeB159MeetupSupplyRun(input);
  const challengeSupplyRun = summarizeB159ChallengeSupplyRun(input);
  const postSupplyRun = summarizeB159PostSupplyRun(input);
  const photoSupplyRun = summarizeB159PhotoSupplyRun(input);
  const commentSupplyRun = summarizeB159CommentSupplyRun(input);
  const inviteSupplyRun = summarizeB159InviteSupplyRun(input);
  const firstActivityRun = summarizeB159FirstActivityRun(input);
  return {
    b159SeedRunValue: seedRun.seedGroups,
    b159SeedRunDone: seedRun.done,
    b159SupplyRunValue: supplyRun.groupsTotal,
    b159SupplyRunDone: supplyRun.done,
    b159FocusRunValue: focusRun.seedGroups,
    b159FocusRunDone: focusRun.done,
    b159HostRecruitRunValue: hostRecruitRun.meetupsUpcoming,
    b159HostRecruitRunDone: hostRecruitRun.done,
    b159GroupSupplyRunValue: groupSupplyRun.groupsTotal,
    b159GroupSupplyRunDone: groupSupplyRun.done,
    b159MeetupSupplyRunValue: meetupSupplyRun.meetupsUpcoming,
    b159MeetupSupplyRunDone: meetupSupplyRun.done,
    b159ChallengeSupplyRunValue: challengeSupplyRun.challengesTotal,
    b159ChallengeSupplyRunDone: challengeSupplyRun.done,
    b159PostSupplyRunValue: postSupplyRun.postsTotal,
    b159PostSupplyRunDone: postSupplyRun.done,
    b159PhotoSupplyRunValue: photoSupplyRun.mediaImages,
    b159PhotoSupplyRunDone: photoSupplyRun.done,
    b159CommentSupplyRunValue: commentSupplyRun.commentsTotal,
    b159CommentSupplyRunDone: commentSupplyRun.done,
    b159InviteSupplyRunValue: inviteSupplyRun.referrals,
    b159InviteSupplyRunDone: inviteSupplyRun.done,
    b159FirstActivityRunValue: firstActivityRun.onboardingCompleted,
    b159FirstActivityRunDone: firstActivityRun.done,
  };
}
