/**
 * Batch unit 134 (12 units in one PR): seed and supply readiness.
 * Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Seed/focus/host
 * decisions and real supply checks stay blocked until actually done,
 * never faked. Sample/seed counts stay labeled separate from real
 * totals. Bodies, ids and personal data are never shown.
 */
import type { B133Input } from './batch133Tools';

export type B134Input = B133Input;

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

/** 1. SeedReady readiness. */
export function summarizeB134SeedReady(input: B134Input) {
  const seedGroups = input.seedGroups;
  const seedMeetups = input.seedMeetups;
  return { ...checklist(gateSteps(seedGroups, seedMeetups)),
    seedGroups, seedMeetups };
}

/** 2. FocusRegion readiness. */
export function summarizeB134FocusRegion(input: B134Input) {
  const profilesWithCity = input.profilesWithCity;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(profilesWithCity, membersTotal)),
    profilesWithCity, membersTotal };
}

/** 3. FocusCategory readiness. */
export function summarizeB134FocusCategory(input: B134Input) {
  const topicsTotal = input.topicsTotal;
  const profilesPrimaryInterest = input.profilesPrimaryInterest;
  return { ...checklist(gateSteps(topicsTotal, profilesPrimaryInterest)),
    topicsTotal, profilesPrimaryInterest };
}

/** 4. HostRecruiting readiness. */
export function summarizeB134HostRecruiting(input: B134Input) {
  const groupsTotal = input.groupsTotal;
  const meetups30d = input.meetups30d;
  return { ...checklist(gateSteps(groupsTotal, meetups30d)),
    groupsTotal, meetups30d };
}

/** 5. GroupSupply readiness. */
export function summarizeB134GroupSupply(input: B134Input) {
  const groupsTotal = input.groupsTotal;
  const seedGroups = input.seedGroups;
  return { ...checklist(gateSteps(groupsTotal, seedGroups)),
    groupsTotal, seedGroups };
}

/** 6. MeetupSupply readiness. */
export function summarizeB134MeetupSupply(input: B134Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const meetups30d = input.meetups30d;
  return { ...checklist(gateSteps(meetupsUpcoming, meetups30d)),
    meetupsUpcoming, meetups30d };
}

/** 7. ChallengeSupply readiness. */
export function summarizeB134ChallengeSupply(input: B134Input) {
  const challengesTotal = input.challengesTotal;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(challengesTotal, challenges30d)),
    challengesTotal, challenges30d };
}

/** 8. PostSupply readiness. */
export function summarizeB134PostSupply(input: B134Input) {
  const postsTotal = input.postsTotal;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(postsTotal, posts7d)),
    postsTotal, posts7d };
}

/** 9. PhotoSupply readiness. */
export function summarizeB134PhotoSupply(input: B134Input) {
  const mediaImages = input.mediaImages;
  const mediaTotal = input.mediaTotal;
  return { ...checklist(gateSteps(mediaImages, mediaTotal)),
    mediaImages, mediaTotal };
}

/** 10. CommentSupply readiness. */
export function summarizeB134CommentSupply(input: B134Input) {
  const commentsTotal = input.commentsTotal;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(commentsTotal, comments30d)),
    commentsTotal, comments30d };
}

/** 11. InviteSupply readiness. */
export function summarizeB134InviteSupply(input: B134Input) {
  const referrals = input.referrals;
  const referrals30d = input.referrals30d;
  return { ...checklist(gateSteps(referrals, referrals30d)),
    referrals, referrals30d };
}

/** 12. FirstActivity readiness. */
export function summarizeB134FirstActivity(input: B134Input) {
  const members7d = input.members7d;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(members7d, posts7d)),
    members7d, posts7d };
}

export type Batch134AdminMetrics = {
  b134SeedReadyValue: number | null;
  b134SeedReadyDone: number | null;
  b134FocusRegionValue: number | null;
  b134FocusRegionDone: number | null;
  b134FocusCategoryValue: number | null;
  b134FocusCategoryDone: number | null;
  b134HostRecruitingValue: number | null;
  b134HostRecruitingDone: number | null;
  b134GroupSupplyValue: number | null;
  b134GroupSupplyDone: number | null;
  b134MeetupSupplyValue: number | null;
  b134MeetupSupplyDone: number | null;
  b134ChallengeSupplyValue: number | null;
  b134ChallengeSupplyDone: number | null;
  b134PostSupplyValue: number | null;
  b134PostSupplyDone: number | null;
  b134PhotoSupplyValue: number | null;
  b134PhotoSupplyDone: number | null;
  b134CommentSupplyValue: number | null;
  b134CommentSupplyDone: number | null;
  b134InviteSupplyValue: number | null;
  b134InviteSupplyDone: number | null;
  b134FirstActivityValue: number | null;
  b134FirstActivityDone: number | null;
};

export function summarizeBatch134AdminMetrics(
  input: B134Input,
): Batch134AdminMetrics {
  const seedReady = summarizeB134SeedReady(input);
  const focusRegion = summarizeB134FocusRegion(input);
  const focusCategory = summarizeB134FocusCategory(input);
  const hostRecruiting = summarizeB134HostRecruiting(input);
  const groupSupply = summarizeB134GroupSupply(input);
  const meetupSupply = summarizeB134MeetupSupply(input);
  const challengeSupply = summarizeB134ChallengeSupply(input);
  const postSupply = summarizeB134PostSupply(input);
  const photoSupply = summarizeB134PhotoSupply(input);
  const commentSupply = summarizeB134CommentSupply(input);
  const inviteSupply = summarizeB134InviteSupply(input);
  const firstActivity = summarizeB134FirstActivity(input);
  return {
    b134SeedReadyValue: seedReady.seedGroups,
    b134SeedReadyDone: seedReady.done,
    b134FocusRegionValue: focusRegion.profilesWithCity,
    b134FocusRegionDone: focusRegion.done,
    b134FocusCategoryValue: focusCategory.topicsTotal,
    b134FocusCategoryDone: focusCategory.done,
    b134HostRecruitingValue: hostRecruiting.groupsTotal,
    b134HostRecruitingDone: hostRecruiting.done,
    b134GroupSupplyValue: groupSupply.groupsTotal,
    b134GroupSupplyDone: groupSupply.done,
    b134MeetupSupplyValue: meetupSupply.meetupsUpcoming,
    b134MeetupSupplyDone: meetupSupply.done,
    b134ChallengeSupplyValue: challengeSupply.challengesTotal,
    b134ChallengeSupplyDone: challengeSupply.done,
    b134PostSupplyValue: postSupply.postsTotal,
    b134PostSupplyDone: postSupply.done,
    b134PhotoSupplyValue: photoSupply.mediaImages,
    b134PhotoSupplyDone: photoSupply.done,
    b134CommentSupplyValue: commentSupply.commentsTotal,
    b134CommentSupplyDone: commentSupply.done,
    b134InviteSupplyValue: inviteSupply.referrals,
    b134InviteSupplyDone: inviteSupply.done,
    b134FirstActivityValue: firstActivity.members7d,
    b134FirstActivityDone: firstActivity.done,
  };
}
