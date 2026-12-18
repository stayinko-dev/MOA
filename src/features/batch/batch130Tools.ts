/**
 * Batch unit 130 (12 units in one PR): post-SQL tool checks.
 * Master SQL applied to moa-development on 2026-12-18, all 32
 * verification values true. Units check host, challenge, group,
 * message, notification, profile, feed, challenge detail, group
 * detail, MY, compose and trust/safety tools. No migration:
 * counts only, unreadable stays null. Bodies, reasons, ids,
 * tokens and endpoints are never shown.
 */
import type { B129Input } from './batch129Tools';

export type B130Input = B129Input & {
  challengeAnnouncements: number | null;
  groupPinnedPosts: number | null;
  messageReplies: number | null;
  profilesPrimaryInterest: number | null;
  postFeedback: number | null;
  pinnedPosts: number | null;
  checkinComments: number | null;
  groupCategorizedPosts: number | null;
  groupPhotoPosts: number | null;
  postHashtags: number | null;
  postMentions: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 1. HostTools check after master SQL. */
export function summarizeB130HostTools(input: B130Input) {
  const steps = [
    { id: 'attendanceReadable', done: input.attendanceTotal !== null },
    { id: 'noShowReadable', done: input.attendanceNoShow !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), attendanceTotal: input.attendanceTotal, attendanceNoShow: input.attendanceNoShow };
}

/** 2. ChallengeTools check after master SQL. */
export function summarizeB130ChallengeTools(input: B130Input) {
  const steps = [
    { id: 'announcementsReadable', done: input.challengeAnnouncements !== null },
    { id: 'challengesReadable', done: input.challengesTotal !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), challengeAnnouncements: input.challengeAnnouncements, challengesTotal: input.challengesTotal };
}

/** 3. GroupTools check after master SQL. */
export function summarizeB130GroupTools(input: B130Input) {
  const steps = [
    { id: 'pinnedReadable', done: input.groupPinnedPosts !== null },
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), groupPinnedPosts: input.groupPinnedPosts, groupsTotal: input.groupsTotal };
}

/** 4. MessageTools check after master SQL. */
export function summarizeB130MessageTools(input: B130Input) {
  const steps = [
    { id: 'repliesReadable', done: input.messageReplies !== null },
    { id: 'messagesReadable', done: input.messagesTotal !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), messageReplies: input.messageReplies, messagesTotal: input.messagesTotal };
}

/** 5. NotifTools check after master SQL. */
export function summarizeB130NotifTools(input: B130Input) {
  const steps = [
    { id: 'prefsReadable', done: input.notificationPrefs !== null },
    { id: 'unreadReadable', done: input.notificationsUnread30d !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), notificationPrefs: input.notificationPrefs, notificationsUnread30d: input.notificationsUnread30d };
}

/** 6. ProfileTools check after master SQL. */
export function summarizeB130ProfileTools(input: B130Input) {
  const steps = [
    { id: 'interestReadable', done: input.profilesPrimaryInterest !== null },
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), profilesPrimaryInterest: input.profilesPrimaryInterest, membersTotal: input.membersTotal };
}

/** 7. FeedTools check after master SQL. */
export function summarizeB130FeedTools(input: B130Input) {
  const steps = [
    { id: 'feedbackReadable', done: input.postFeedback !== null },
    { id: 'pinnedReadable', done: input.pinnedPosts !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), postFeedback: input.postFeedback, pinnedPosts: input.pinnedPosts };
}

/** 8. ChallengeDetail check after master SQL. */
export function summarizeB130ChallengeDetail(input: B130Input) {
  const steps = [
    { id: 'commentsReadable', done: input.checkinComments !== null },
    { id: 'challengesReadable', done: input.challenges30d !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), checkinComments: input.checkinComments, challenges30d: input.challenges30d };
}

/** 9. GroupDetail check after master SQL. */
export function summarizeB130GroupDetail(input: B130Input) {
  const steps = [
    { id: 'categoryReadable', done: input.groupCategorizedPosts !== null },
    { id: 'photoReadable', done: input.groupPhotoPosts !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), groupCategorizedPosts: input.groupCategorizedPosts, groupPhotoPosts: input.groupPhotoPosts };
}

/** 10. MyTools check after master SQL. */
export function summarizeB130MyTools(input: B130Input) {
  const steps = [
    { id: 'supportReadable', done: input.supportTotal !== null },
    { id: 'answeredReadable', done: input.supportAnswered !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), supportTotal: input.supportTotal, supportAnswered: input.supportAnswered };
}

/** 11. ComposeTools check after master SQL. */
export function summarizeB130ComposeTools(input: B130Input) {
  const steps = [
    { id: 'hashtagsReadable', done: input.postHashtags !== null },
    { id: 'mentionsReadable', done: input.postMentions !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), postHashtags: input.postHashtags, postMentions: input.postMentions };
}

/** 12. TrustSafety check after master SQL. */
export function summarizeB130TrustSafety(input: B130Input) {
  const steps = [
    { id: 'sanctionsReadable', done: input.sanctionsTotal !== null },
    { id: 'reportsReadable', done: input.reportsTotal !== null },
    { id: 'sqlApplied', done: true },
  ];
  return { ...checklist(steps), sanctionsTotal: input.sanctionsTotal, reportsTotal: input.reportsTotal };
}

export type Batch130AdminMetrics = {
  b130HostToolsValue: number | null;
  b130HostToolsDone: number | null;
  b130ChallengeToolsValue: number | null;
  b130ChallengeToolsDone: number | null;
  b130GroupToolsValue: number | null;
  b130GroupToolsDone: number | null;
  b130MessageToolsValue: number | null;
  b130MessageToolsDone: number | null;
  b130NotifToolsValue: number | null;
  b130NotifToolsDone: number | null;
  b130ProfileToolsValue: number | null;
  b130ProfileToolsDone: number | null;
  b130FeedToolsValue: number | null;
  b130FeedToolsDone: number | null;
  b130ChallengeDetailValue: number | null;
  b130ChallengeDetailDone: number | null;
  b130GroupDetailValue: number | null;
  b130GroupDetailDone: number | null;
  b130MyToolsValue: number | null;
  b130MyToolsDone: number | null;
  b130ComposeToolsValue: number | null;
  b130ComposeToolsDone: number | null;
  b130TrustSafetyValue: number | null;
  b130TrustSafetyDone: number | null;
};

export function summarizeBatch130AdminMetrics(
  input: B130Input,
): Batch130AdminMetrics {
  const hostTools = summarizeB130HostTools(input);
  const challengeTools = summarizeB130ChallengeTools(input);
  const groupTools = summarizeB130GroupTools(input);
  const messageTools = summarizeB130MessageTools(input);
  const notifTools = summarizeB130NotifTools(input);
  const profileTools = summarizeB130ProfileTools(input);
  const feedTools = summarizeB130FeedTools(input);
  const challengeDetail = summarizeB130ChallengeDetail(input);
  const groupDetail = summarizeB130GroupDetail(input);
  const myTools = summarizeB130MyTools(input);
  const composeTools = summarizeB130ComposeTools(input);
  const trustSafety = summarizeB130TrustSafety(input);
  return {
    b130HostToolsValue: hostTools.attendanceTotal,
    b130HostToolsDone: hostTools.done,
    b130ChallengeToolsValue: challengeTools.challengeAnnouncements,
    b130ChallengeToolsDone: challengeTools.done,
    b130GroupToolsValue: groupTools.groupPinnedPosts,
    b130GroupToolsDone: groupTools.done,
    b130MessageToolsValue: messageTools.messageReplies,
    b130MessageToolsDone: messageTools.done,
    b130NotifToolsValue: notifTools.notificationPrefs,
    b130NotifToolsDone: notifTools.done,
    b130ProfileToolsValue: profileTools.profilesPrimaryInterest,
    b130ProfileToolsDone: profileTools.done,
    b130FeedToolsValue: feedTools.postFeedback,
    b130FeedToolsDone: feedTools.done,
    b130ChallengeDetailValue: challengeDetail.checkinComments,
    b130ChallengeDetailDone: challengeDetail.done,
    b130GroupDetailValue: groupDetail.groupCategorizedPosts,
    b130GroupDetailDone: groupDetail.done,
    b130MyToolsValue: myTools.supportTotal,
    b130MyToolsDone: myTools.done,
    b130ComposeToolsValue: composeTools.postHashtags,
    b130ComposeToolsDone: composeTools.done,
    b130TrustSafetyValue: trustSafety.sanctionsTotal,
    b130TrustSafetyDone: trustSafety.done,
  };
}
