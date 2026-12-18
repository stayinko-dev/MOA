/**
 * Batch unit 124 (12 units in one PR): launch-gate closing, round 11.
 * Units 1-2 refresh launch docs/panel to PR #207. Units 3-12:
 * data quality, duplicate/inactive accounts, dormant groups,
 * expired meetups, ended challenges, old posts/comments/
 * notifications/support. No migration: counts only, 90-day-old
 * rows, unreadable stays null. No ids, emails or bodies read.
 */
import type { B123Input } from './batch123Tools';

export type B124Input = B123Input & {
  profilesOld90: number | null;
  groupsOld90: number | null;
  meetupsPast: number | null;
  challengesEnded: number | null;
  postsOld90: number | null;
  commentsOld90: number | null;
  notificationsOld90: number | null;
  supportOld90: number | null;
  supportOpenOld90: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const share = (part: number | null, whole: number | null) => (
  part === null || whole === null || whole === 0 ? null
    : Math.min(100, Math.round((part / whole) * 100)));
const missing = (total: number | null, withField: number | null) => (
  total === null || withField === null ? null
    : Math.max(0, total - withField));

/** 3. Data quality: missing avatar/bio/city counts derived from
 *  real field counts; contents never read. */
export function summarizeB124Quality(input: B124Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'fieldsReadable', done: input.profilesWithAvatar !== null },
    { id: 'cleanupDecided', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal,
    missingAvatar: missing(input.membersTotal, input.profilesWithAvatar),
    missingBio: missing(input.membersTotal, input.profilesWithBio),
    missingCity: missing(input.membersTotal, input.profilesWithCity) };
}

/** 4. Duplicate accounts: emails/ids are never read, so no
 *  duplicate claim; only member volume and policy state. */
export function summarizeB124Duplicates(input: B124Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'recentReadable', done: input.members30d !== null },
    { id: 'policyDecided', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal,
    members30d: input.members30d };
}

/** 5. Inactive accounts: profiles older than 90 days vs recent
 *  joins; last-login is not read, so no inactivity claim. */
export function summarizeB124Inactive(input: B124Input) {
  const steps = [
    { id: 'oldReadable', done: input.profilesOld90 !== null },
    { id: 'recentReadable', done: input.members30d !== null },
    { id: 'policyDecided', done: false },
  ];
  return { ...checklist(steps), profilesOld90: input.profilesOld90,
    membersTotal: input.membersTotal,
    oldShare: share(input.profilesOld90, input.membersTotal) };
}

/** 6. Dormant groups: groups older than 90 days and seed share;
 *  last activity per group is not claimed. */
export function summarizeB124DormantGroups(input: B124Input) {
  const steps = [
    { id: 'oldReadable', done: input.groupsOld90 !== null },
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'cleanupDecided', done: false },
  ];
  return { ...checklist(steps), groupsOld90: input.groupsOld90,
    groupsTotal: input.groupsTotal, seedGroups: input.seedGroups,
    oldShare: share(input.groupsOld90, input.groupsTotal) };
}

/** 7. Expired meetups: past starts_at count vs upcoming. */
export function summarizeB124ExpiredMeetups(input: B124Input) {
  const steps = [
    { id: 'pastReadable', done: input.meetupsPast !== null },
    { id: 'upcomingReadable', done: input.meetupsUpcoming !== null },
    { id: 'archiveDecided', done: false },
  ];
  return { ...checklist(steps), meetupsPast: input.meetupsPast,
    meetupsUpcoming: input.meetupsUpcoming };
}

/** 8. Ended challenges: ends_on before today vs total. */
export function summarizeB124EndedChallenges(input: B124Input) {
  const steps = [
    { id: 'endedReadable', done: input.challengesEnded !== null },
    { id: 'totalReadable', done: input.challengesTotal !== null },
    { id: 'archiveDecided', done: false },
  ];
  return { ...checklist(steps), challengesEnded: input.challengesEnded,
    challengesTotal: input.challengesTotal,
    endedShare: share(input.challengesEnded, input.challengesTotal) };
}

/** 9. Old posts: 90-day-old posts vs total; bodies never read. */
export function summarizeB124OldPosts(input: B124Input) {
  const steps = [
    { id: 'oldReadable', done: input.postsOld90 !== null },
    { id: 'totalReadable', done: input.postsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps), postsOld90: input.postsOld90,
    postsTotal: input.postsTotal,
    oldShare: share(input.postsOld90, input.postsTotal) };
}

/** 10. Old comments: 90-day-old comments vs total. */
export function summarizeB124OldComments(input: B124Input) {
  const steps = [
    { id: 'oldReadable', done: input.commentsOld90 !== null },
    { id: 'totalReadable', done: input.commentsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps), commentsOld90: input.commentsOld90,
    commentsTotal: input.commentsTotal,
    oldShare: share(input.commentsOld90, input.commentsTotal) };
}

/** 11. Old notifications: 90-day-old notifications vs total. */
export function summarizeB124OldNotifications(input: B124Input) {
  const steps = [
    { id: 'oldReadable', done: input.notificationsOld90 !== null },
    { id: 'totalReadable', done: input.notificationsTotal !== null },
    { id: 'retentionDecided', done: false },
  ];
  return { ...checklist(steps),
    notificationsOld90: input.notificationsOld90,
    notificationsTotal: input.notificationsTotal,
    oldShare: share(input.notificationsOld90, input.notificationsTotal) };
}

/** 12. Old support: 90-day-old and still-open old requests. */
export function summarizeB124OldSupport(input: B124Input) {
  const steps = [
    { id: 'oldReadable', done: input.supportOld90 !== null },
    { id: 'openOldReadable', done: input.supportOpenOld90 !== null },
    { id: 'slaDecided', done: false },
  ];
  return { ...checklist(steps), supportOld90: input.supportOld90,
    supportOpenOld90: input.supportOpenOld90,
    supportTotal: input.supportTotal };
}

export type Batch124AdminMetrics = {
  b124MissingAvatar: number | null;
  b124QualityDone: number | null;
  b124MembersTotal: number | null;
  b124DuplicatesDone: number | null;
  b124ProfilesOld90: number | null;
  b124InactiveDone: number | null;
  b124GroupsOld90: number | null;
  b124DormantDone: number | null;
  b124MeetupsPast: number | null;
  b124ExpiredDone: number | null;
  b124ChallengesEnded: number | null;
  b124EndedDone: number | null;
  b124PostsOld90: number | null;
  b124OldPostsDone: number | null;
  b124CommentsOld90: number | null;
  b124OldCommentsDone: number | null;
  b124NotificationsOld90: number | null;
  b124OldNotificationsDone: number | null;
  b124SupportOpenOld90: number | null;
  b124OldSupportDone: number | null;
};

export function summarizeBatch124AdminMetrics(
  input: B124Input,
): Batch124AdminMetrics {
  const quality = summarizeB124Quality(input);
  const duplicates = summarizeB124Duplicates(input);
  const inactive = summarizeB124Inactive(input);
  const dormant = summarizeB124DormantGroups(input);
  const expired = summarizeB124ExpiredMeetups(input);
  const ended = summarizeB124EndedChallenges(input);
  const oldPosts = summarizeB124OldPosts(input);
  const oldComments = summarizeB124OldComments(input);
  const oldNotifications = summarizeB124OldNotifications(input);
  const oldSupport = summarizeB124OldSupport(input);
  return {
    b124MissingAvatar: quality.missingAvatar,
    b124QualityDone: quality.done,
    b124MembersTotal: duplicates.membersTotal,
    b124DuplicatesDone: duplicates.done,
    b124ProfilesOld90: inactive.profilesOld90,
    b124InactiveDone: inactive.done,
    b124GroupsOld90: dormant.groupsOld90,
    b124DormantDone: dormant.done,
    b124MeetupsPast: expired.meetupsPast,
    b124ExpiredDone: expired.done,
    b124ChallengesEnded: ended.challengesEnded,
    b124EndedDone: ended.done,
    b124PostsOld90: oldPosts.postsOld90,
    b124OldPostsDone: oldPosts.done,
    b124CommentsOld90: oldComments.commentsOld90,
    b124OldCommentsDone: oldComments.done,
    b124NotificationsOld90: oldNotifications.notificationsOld90,
    b124OldNotificationsDone: oldNotifications.done,
    b124SupportOpenOld90: oldSupport.supportOpenOld90,
    b124OldSupportDone: oldSupport.done,
  };
}
