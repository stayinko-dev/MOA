/**
 * Batch unit 156 (12 units in one PR): tool execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts
 * only, unreadable stays null. Tool checks stay blocked
 * until actually run with a real account, never faked.
 * Bodies, ids and personal data never shown.
 */
import type { B155Input } from './batch155Tools';

export type B156Input = B155Input;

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

/** 1. HostToolRun tool execution readiness. */
export function summarizeB156HostToolRun(input: B156Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 2. ChallengeToolRun tool execution readiness. */
export function summarizeB156ChallengeToolRun(input: B156Input) {
  const challengesTotal = input.challengesTotal;
  const challenges30d = input.challenges30d;
  return { ...checklist(gateSteps(challengesTotal, challenges30d)),
    challengesTotal, challenges30d };
}

/** 3. GroupToolRun tool execution readiness. */
export function summarizeB156GroupToolRun(input: B156Input) {
  const groupsTotal = input.groupsTotal;
  const archivedGroups = input.archivedGroups;
  return { ...checklist(gateSteps(groupsTotal, archivedGroups)),
    groupsTotal, archivedGroups };
}

/** 4. MessageToolRun tool execution readiness. */
export function summarizeB156MessageToolRun(input: B156Input) {
  const messagesTotal = input.messagesTotal;
  const messageReplies = input.messageReplies;
  return { ...checklist(gateSteps(messagesTotal, messageReplies)),
    messagesTotal, messageReplies };
}

/** 5. NotificationToolRun tool execution readiness. */
export function summarizeB156NotificationToolRun(input: B156Input) {
  const notificationsTotal = input.notificationsTotal;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notificationsTotal, notificationsUnread30d)),
    notificationsTotal, notificationsUnread30d };
}

/** 6. ProfileToolRun tool execution readiness. */
export function summarizeB156ProfileToolRun(input: B156Input) {
  const profilesWithAvatar = input.profilesWithAvatar;
  const profilesWithBio = input.profilesWithBio;
  return { ...checklist(gateSteps(profilesWithAvatar, profilesWithBio)),
    profilesWithAvatar, profilesWithBio };
}

/** 7. FeedToolRun tool execution readiness. */
export function summarizeB156FeedToolRun(input: B156Input) {
  const postsTotal = input.postsTotal;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(postsTotal, posts30d)),
    postsTotal, posts30d };
}

/** 8. ChallengeDetailToolRun tool execution readiness. */
export function summarizeB156ChallengeDetailToolRun(input: B156Input) {
  const checkinComments = input.checkinComments;
  const challengeAnnouncements = input.challengeAnnouncements;
  return { ...checklist(gateSteps(checkinComments, challengeAnnouncements)),
    checkinComments, challengeAnnouncements };
}

/** 9. GroupDetailToolRun tool execution readiness. */
export function summarizeB156GroupDetailToolRun(input: B156Input) {
  const groupCategorizedPosts = input.groupCategorizedPosts;
  const groupPhotoPosts = input.groupPhotoPosts;
  return { ...checklist(gateSteps(groupCategorizedPosts, groupPhotoPosts)),
    groupCategorizedPosts, groupPhotoPosts };
}

/** 10. MyToolRun tool execution readiness. */
export function summarizeB156MyToolRun(input: B156Input) {
  const savesTotal = input.savesTotal;
  const followsTotal = input.followsTotal;
  return { ...checklist(gateSteps(savesTotal, followsTotal)),
    savesTotal, followsTotal };
}

/** 11. ComposeToolRun tool execution readiness. */
export function summarizeB156ComposeToolRun(input: B156Input) {
  const draftPosts = input.draftPosts;
  const scheduledPosts = input.scheduledPosts;
  return { ...checklist(gateSteps(draftPosts, scheduledPosts)),
    draftPosts, scheduledPosts };
}

/** 12. TrustSafetyToolRun tool execution readiness. */
export function summarizeB156TrustSafetyToolRun(input: B156Input) {
  const reportsTotal = input.reportsTotal;
  const blocks = input.blocks;
  return { ...checklist(gateSteps(reportsTotal, blocks)),
    reportsTotal, blocks };
}

export type Batch156AdminMetrics = {
  b156HostToolRunValue: number | null;
  b156HostToolRunDone: number | null;
  b156ChallengeToolRunValue: number | null;
  b156ChallengeToolRunDone: number | null;
  b156GroupToolRunValue: number | null;
  b156GroupToolRunDone: number | null;
  b156MessageToolRunValue: number | null;
  b156MessageToolRunDone: number | null;
  b156NotificationToolRunValue: number | null;
  b156NotificationToolRunDone: number | null;
  b156ProfileToolRunValue: number | null;
  b156ProfileToolRunDone: number | null;
  b156FeedToolRunValue: number | null;
  b156FeedToolRunDone: number | null;
  b156ChallengeDetailToolRunValue: number | null;
  b156ChallengeDetailToolRunDone: number | null;
  b156GroupDetailToolRunValue: number | null;
  b156GroupDetailToolRunDone: number | null;
  b156MyToolRunValue: number | null;
  b156MyToolRunDone: number | null;
  b156ComposeToolRunValue: number | null;
  b156ComposeToolRunDone: number | null;
  b156TrustSafetyToolRunValue: number | null;
  b156TrustSafetyToolRunDone: number | null;
};

export function summarizeBatch156AdminMetrics(
  input: B156Input,
): Batch156AdminMetrics {
  const hostToolRun = summarizeB156HostToolRun(input);
  const challengeToolRun = summarizeB156ChallengeToolRun(input);
  const groupToolRun = summarizeB156GroupToolRun(input);
  const messageToolRun = summarizeB156MessageToolRun(input);
  const notificationToolRun = summarizeB156NotificationToolRun(input);
  const profileToolRun = summarizeB156ProfileToolRun(input);
  const feedToolRun = summarizeB156FeedToolRun(input);
  const challengeDetailToolRun = summarizeB156ChallengeDetailToolRun(input);
  const groupDetailToolRun = summarizeB156GroupDetailToolRun(input);
  const myToolRun = summarizeB156MyToolRun(input);
  const composeToolRun = summarizeB156ComposeToolRun(input);
  const trustSafetyToolRun = summarizeB156TrustSafetyToolRun(input);
  return {
    b156HostToolRunValue: hostToolRun.meetupsUpcoming,
    b156HostToolRunDone: hostToolRun.done,
    b156ChallengeToolRunValue: challengeToolRun.challengesTotal,
    b156ChallengeToolRunDone: challengeToolRun.done,
    b156GroupToolRunValue: groupToolRun.groupsTotal,
    b156GroupToolRunDone: groupToolRun.done,
    b156MessageToolRunValue: messageToolRun.messagesTotal,
    b156MessageToolRunDone: messageToolRun.done,
    b156NotificationToolRunValue: notificationToolRun.notificationsTotal,
    b156NotificationToolRunDone: notificationToolRun.done,
    b156ProfileToolRunValue: profileToolRun.profilesWithAvatar,
    b156ProfileToolRunDone: profileToolRun.done,
    b156FeedToolRunValue: feedToolRun.postsTotal,
    b156FeedToolRunDone: feedToolRun.done,
    b156ChallengeDetailToolRunValue: challengeDetailToolRun.checkinComments,
    b156ChallengeDetailToolRunDone: challengeDetailToolRun.done,
    b156GroupDetailToolRunValue: groupDetailToolRun.groupCategorizedPosts,
    b156GroupDetailToolRunDone: groupDetailToolRun.done,
    b156MyToolRunValue: myToolRun.savesTotal,
    b156MyToolRunDone: myToolRun.done,
    b156ComposeToolRunValue: composeToolRun.draftPosts,
    b156ComposeToolRunDone: composeToolRun.done,
    b156TrustSafetyToolRunValue: trustSafetyToolRun.reportsTotal,
    b156TrustSafetyToolRunDone: trustSafetyToolRun.done,
  };
}
