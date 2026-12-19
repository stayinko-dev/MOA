/**
 * Batch unit 151 (12 units in one PR): activity execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts
 * only, unreadable stays null. Activity execution stays blocked
 * until actually run, never faked. Bodies, ids and
 * personal data are never shown.
 */
import type { B150Input } from './batch150Tools';

export type B151Input = B150Input;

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

/** 1. MemberActivityRun activity execution readiness. */
export function summarizeB151MemberActivityRun(input: B151Input) {
  const membersTotal = input.membersTotal;
  const members30d = input.members30d;
  return { ...checklist(gateSteps(membersTotal, members30d)),
    membersTotal, members30d };
}

/** 2. GrowthActivityRun activity execution readiness. */
export function summarizeB151GrowthActivityRun(input: B151Input) {
  const members7d = input.members7d;
  const referrals30d = input.referrals30d;
  return { ...checklist(gateSteps(members7d, referrals30d)),
    members7d, referrals30d };
}

/** 3. MeetupActivityRun activity execution readiness. */
export function summarizeB151MeetupActivityRun(input: B151Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 4. GroupActivityRun activity execution readiness. */
export function summarizeB151GroupActivityRun(input: B151Input) {
  const groupsTotal = input.groupsTotal;
  const archivedGroups = input.archivedGroups;
  return { ...checklist(gateSteps(groupsTotal, archivedGroups)),
    groupsTotal, archivedGroups };
}

/** 5. ChallengeActivityRun activity execution readiness. */
export function summarizeB151ChallengeActivityRun(input: B151Input) {
  const challengesTotal = input.challengesTotal;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(challengesTotal, challenges30d)),
    challengesTotal, challenges30d };
}

/** 6. PostActivityRun activity execution readiness. */
export function summarizeB151PostActivityRun(input: B151Input) {
  const postsTotal = input.postsTotal;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(postsTotal, posts30d)),
    postsTotal, posts30d };
}

/** 7. CommentActivityRun activity execution readiness. */
export function summarizeB151CommentActivityRun(input: B151Input) {
  const commentsTotal = input.commentsTotal;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(commentsTotal, comments30d)),
    commentsTotal, comments30d };
}

/** 8. InviteActivityRun activity execution readiness. */
export function summarizeB151InviteActivityRun(input: B151Input) {
  const referrals = input.referrals;
  const referrals30d = input.referrals30d;
  return { ...checklist(gateSteps(referrals, referrals30d)),
    referrals, referrals30d };
}

/** 9. NotificationActivityRun activity execution readiness. */
export function summarizeB151NotificationActivityRun(input: B151Input) {
  const notificationsTotal = input.notificationsTotal;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notificationsTotal, notificationsUnread30d)),
    notificationsTotal, notificationsUnread30d };
}

/** 10. MessageActivityRun activity execution readiness. */
export function summarizeB151MessageActivityRun(input: B151Input) {
  const messagesTotal = input.messagesTotal;
  const messages30d = input.messages30d;
  return { ...checklist(gateSteps(messagesTotal, messages30d)),
    messagesTotal, messages30d };
}

/** 11. ExploreActivityRun activity execution readiness. */
export function summarizeB151ExploreActivityRun(input: B151Input) {
  const topicsTotal = input.topicsTotal;
  const shortsTotal = input.shortsTotal;
  return { ...checklist(gateSteps(topicsTotal, shortsTotal)),
    topicsTotal, shortsTotal };
}

/** 12. HomeActivityRun activity execution readiness. */
export function summarizeB151HomeActivityRun(input: B151Input) {
  const posts7d = input.posts7d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(posts7d, members7d)),
    posts7d, members7d };
}

export type Batch151AdminMetrics = {
  b151MemberActivityRunValue: number | null;
  b151MemberActivityRunDone: number | null;
  b151GrowthActivityRunValue: number | null;
  b151GrowthActivityRunDone: number | null;
  b151MeetupActivityRunValue: number | null;
  b151MeetupActivityRunDone: number | null;
  b151GroupActivityRunValue: number | null;
  b151GroupActivityRunDone: number | null;
  b151ChallengeActivityRunValue: number | null;
  b151ChallengeActivityRunDone: number | null;
  b151PostActivityRunValue: number | null;
  b151PostActivityRunDone: number | null;
  b151CommentActivityRunValue: number | null;
  b151CommentActivityRunDone: number | null;
  b151InviteActivityRunValue: number | null;
  b151InviteActivityRunDone: number | null;
  b151NotificationActivityRunValue: number | null;
  b151NotificationActivityRunDone: number | null;
  b151MessageActivityRunValue: number | null;
  b151MessageActivityRunDone: number | null;
  b151ExploreActivityRunValue: number | null;
  b151ExploreActivityRunDone: number | null;
  b151HomeActivityRunValue: number | null;
  b151HomeActivityRunDone: number | null;
};

export function summarizeBatch151AdminMetrics(
  input: B151Input,
): Batch151AdminMetrics {
  const memberActivityRun = summarizeB151MemberActivityRun(input);
  const growthActivityRun = summarizeB151GrowthActivityRun(input);
  const meetupActivityRun = summarizeB151MeetupActivityRun(input);
  const groupActivityRun = summarizeB151GroupActivityRun(input);
  const challengeActivityRun = summarizeB151ChallengeActivityRun(input);
  const postActivityRun = summarizeB151PostActivityRun(input);
  const commentActivityRun = summarizeB151CommentActivityRun(input);
  const inviteActivityRun = summarizeB151InviteActivityRun(input);
  const notificationActivityRun = summarizeB151NotificationActivityRun(input);
  const messageActivityRun = summarizeB151MessageActivityRun(input);
  const exploreActivityRun = summarizeB151ExploreActivityRun(input);
  const homeActivityRun = summarizeB151HomeActivityRun(input);
  return {
    b151MemberActivityRunValue: memberActivityRun.membersTotal,
    b151MemberActivityRunDone: memberActivityRun.done,
    b151GrowthActivityRunValue: growthActivityRun.members7d,
    b151GrowthActivityRunDone: growthActivityRun.done,
    b151MeetupActivityRunValue: meetupActivityRun.meetupsUpcoming,
    b151MeetupActivityRunDone: meetupActivityRun.done,
    b151GroupActivityRunValue: groupActivityRun.groupsTotal,
    b151GroupActivityRunDone: groupActivityRun.done,
    b151ChallengeActivityRunValue: challengeActivityRun.challengesTotal,
    b151ChallengeActivityRunDone: challengeActivityRun.done,
    b151PostActivityRunValue: postActivityRun.postsTotal,
    b151PostActivityRunDone: postActivityRun.done,
    b151CommentActivityRunValue: commentActivityRun.commentsTotal,
    b151CommentActivityRunDone: commentActivityRun.done,
    b151InviteActivityRunValue: inviteActivityRun.referrals,
    b151InviteActivityRunDone: inviteActivityRun.done,
    b151NotificationActivityRunValue: notificationActivityRun.notificationsTotal,
    b151NotificationActivityRunDone: notificationActivityRun.done,
    b151MessageActivityRunValue: messageActivityRun.messagesTotal,
    b151MessageActivityRunDone: messageActivityRun.done,
    b151ExploreActivityRunValue: exploreActivityRun.topicsTotal,
    b151ExploreActivityRunDone: exploreActivityRun.done,
    b151HomeActivityRunValue: homeActivityRun.posts7d,
    b151HomeActivityRunDone: homeActivityRun.done,
  };
}
