/**
 * Batch unit 122 (12 units in one PR): launch-gate closing, round 9.
 * Member growth, active members, meetup/group/challenge/content
 * supply, comment/like/save/follow/message/notification activity.
 * No migration: reuses batch 121 rows plus total and 30-day counts
 * for comments, likes, saves, follows, messages and notifications.
 * Counts only: message bodies, member ids and private rows are
 * never read or shown. Saved posts are private per member, so the
 * save counts cover only rows this admin account can read, and the
 * panel copy says so. Unreadable sources stay null, never a fake
 * zero. Growth/activity targets stay owner decisions.
 */
import type { B121Input } from './batch121Tools';

export type B122Input = B121Input & {
  commentsTotal: number | null;
  likesTotal: number | null;
  savesTotal: number | null;
  saves30d: number | null;
  followsTotal: number | null;
  follows30d: number | null;
  messagesTotal: number | null;
  messages30d: number | null;
  notificationsTotal: number | null;
  notifications30d: number | null;
  notificationsUnread30d: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const share = (part: number | null, whole: number | null) => (
  part === null || whole === null || whole === 0 ? null
    : Math.min(100, Math.round((part / whole) * 100)));

/** 1. Member growth: total and 7/30-day joins are real; the growth
 *  target and channel plan are owner decisions. */
export function summarizeB122Growth(input: B122Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'joinsReadable', done: input.members30d !== null },
    { id: 'targetDecided', done: false },
    { id: 'channelDecided', done: false },
  ];
  return { ...checklist(steps), membersTotal: input.membersTotal,
    members7d: input.members7d, members30d: input.members30d,
    newShare30d: share(input.members30d, input.membersTotal) };
}

/** 2. Active members: 30-day posts/comments/likes are real activity
 *  volume, not a distinct-member count; the panel says so. Visit
 *  records do not exist, so no return rate is claimed. */
export function summarizeB122Active(input: B122Input) {
  const parts = [input.posts30d, input.comments30d, input.likes30d];
  const activity30d: number | null = parts.some((v) => v === null) ? null
    : parts.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const steps = [
    { id: 'activityReadable', done: activity30d !== null },
    { id: 'onboardingReadable', done: input.onboardingCompleted !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), activity30d,
    posts30d: input.posts30d, comments30d: input.comments30d,
    likes30d: input.likes30d,
    onboardingCompleted: input.onboardingCompleted };
}

/** 3. Meetup supply: upcoming, 30-day and RSVP counts are real;
 *  seed meetups are examples, never counted as real supply. */
export function summarizeB122MeetupSupply(input: B122Input) {
  const steps = [
    { id: 'upcomingReadable', done: input.meetupsUpcoming !== null },
    { id: 'recentReadable', done: input.meetups30d !== null },
    { id: 'seedSeparated', done: input.seedMeetups !== null },
    { id: 'supplyTargetDecided', done: false },
  ];
  return { ...checklist(steps), meetupsUpcoming: input.meetupsUpcoming,
    meetups30d: input.meetups30d, rsvpsGoing: input.rsvpsGoing,
    seedMeetups: input.seedMeetups };
}

/** 4. Group supply: group and seed-group counts are real; the
 *  concentrated region/category choice is an owner decision. */
export function summarizeB122GroupSupply(input: B122Input) {
  const steps = [
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'seedSeparated', done: input.seedGroups !== null },
    { id: 'focusDecided', done: false },
  ];
  return { ...checklist(steps), groupsTotal: input.groupsTotal,
    seedGroups: input.seedGroups,
    seedShare: share(input.seedGroups, input.groupsTotal) };
}

/** 5. Challenge supply: total and 30-day challenge counts are
 *  real; brand challenges stay a separate owner decision. */
export function summarizeB122ChallengeSupply(input: B122Input) {
  const steps = [
    { id: 'challengesReadable', done: input.challengesTotal !== null },
    { id: 'recentReadable', done: input.challenges30d !== null },
    { id: 'supplyTargetDecided', done: false },
  ];
  return { ...checklist(steps),
    challengesTotal: input.challengesTotal,
    challenges30d: input.challenges30d,
    recentShare: share(input.challenges30d, input.challengesTotal) };
}

/** 6. Content supply: post totals and 7/30-day posts are real;
 *  scheduled posts are not published supply until they run. */
export function summarizeB122ContentSupply(input: B122Input) {
  const steps = [
    { id: 'postsReadable', done: input.postsTotal !== null },
    { id: 'recentReadable', done: input.posts30d !== null },
    { id: 'scheduledSeparated', done: input.scheduled !== null },
    { id: 'supplyTargetDecided', done: false },
  ];
  return { ...checklist(steps), postsTotal: input.postsTotal,
    posts7d: input.posts7d, posts30d: input.posts30d,
    scheduled: input.scheduled?.length ?? null };
}

/** 7. Comment activity: total and 30-day comment counts are real;
 *  comment bodies are never read here. */
export function summarizeB122Comments(input: B122Input) {
  const steps = [
    { id: 'commentsReadable', done: input.commentsTotal !== null },
    { id: 'recentReadable', done: input.comments30d !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), commentsTotal: input.commentsTotal,
    comments30d: input.comments30d,
    recentShare: share(input.comments30d, input.commentsTotal) };
}

/** 8. Like activity: total and 30-day like counts are real. */
export function summarizeB122Likes(input: B122Input) {
  const steps = [
    { id: 'likesReadable', done: input.likesTotal !== null },
    { id: 'recentReadable', done: input.likes30d !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), likesTotal: input.likesTotal,
    likes30d: input.likes30d,
    recentShare: share(input.likes30d, input.likesTotal) };
}

/** 9. Save activity: saved posts are private per member, so these
 *  counts cover only rows this admin account can read. The panel
 *  copy states that scope instead of claiming a global total. */
export function summarizeB122Saves(input: B122Input) {
  const steps = [
    { id: 'savesReadable', done: input.savesTotal !== null },
    { id: 'recentReadable', done: input.saves30d !== null },
    { id: 'scopeNoted', done: true },
  ];
  return { ...checklist(steps), savesTotal: input.savesTotal,
    saves30d: input.saves30d };
}

/** 10. Follow activity: total and 30-day follow counts are real;
 *  who follows whom is never shown. */
export function summarizeB122Follows(input: B122Input) {
  const steps = [
    { id: 'followsReadable', done: input.followsTotal !== null },
    { id: 'recentReadable', done: input.follows30d !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), followsTotal: input.followsTotal,
    follows30d: input.follows30d,
    recentShare: share(input.follows30d, input.followsTotal) };
}

/** 11. Message activity: total and 30-day message counts are real;
 *  message bodies are never read here. */
export function summarizeB122Messages(input: B122Input) {
  const steps = [
    { id: 'messagesReadable', done: input.messagesTotal !== null },
    { id: 'recentReadable', done: input.messages30d !== null },
    { id: 'targetDecided', done: false },
  ];
  return { ...checklist(steps), messagesTotal: input.messagesTotal,
    messages30d: input.messages30d,
    recentShare: share(input.messages30d, input.messagesTotal) };
}

/** 12. Notification activity: total, 30-day and unread-30-day
 *  counts are real; push delivery is a separate preparation. */
export function summarizeB122Notifications(input: B122Input) {
  const steps = [
    { id: 'notificationsReadable', done: input.notificationsTotal !== null },
    { id: 'unreadReadable', done: input.notificationsUnread30d !== null },
    { id: 'pushReady', done: input.pushCount !== null && input.vapidConfigured },
  ];
  return { ...checklist(steps),
    notificationsTotal: input.notificationsTotal,
    notifications30d: input.notifications30d,
    notificationsUnread30d: input.notificationsUnread30d,
    unreadShare30d: share(
      input.notificationsUnread30d, input.notifications30d) };
}

export type Batch122AdminMetrics = {
  b122MembersTotal: number | null;
  b122Members30d: number | null;
  b122GrowthDone: number | null;
  b122Activity30d: number | null;
  b122ActiveDone: number | null;
  b122MeetupsUpcoming: number | null;
  b122MeetupSupplyDone: number | null;
  b122GroupsTotal: number | null;
  b122GroupSupplyDone: number | null;
  b122ChallengesTotal: number | null;
  b122ChallengeSupplyDone: number | null;
  b122PostsTotal: number | null;
  b122ContentSupplyDone: number | null;
  b122CommentsTotal: number | null;
  b122CommentsDone: number | null;
  b122LikesTotal: number | null;
  b122LikesDone: number | null;
  b122Saves30d: number | null;
  b122SavesDone: number | null;
  b122FollowsTotal: number | null;
  b122FollowsDone: number | null;
  b122Messages30d: number | null;
  b122MessagesDone: number | null;
  b122Notifications30d: number | null;
  b122NotificationsDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch122AdminMetrics(
  input: B122Input,
): Batch122AdminMetrics {
  const growth = summarizeB122Growth(input);
  const active = summarizeB122Active(input);
  const meetup = summarizeB122MeetupSupply(input);
  const group = summarizeB122GroupSupply(input);
  const challenge = summarizeB122ChallengeSupply(input);
  const content = summarizeB122ContentSupply(input);
  const comments = summarizeB122Comments(input);
  const likes = summarizeB122Likes(input);
  const saves = summarizeB122Saves(input);
  const follows = summarizeB122Follows(input);
  const messages = summarizeB122Messages(input);
  const notifications = summarizeB122Notifications(input);
  return {
    b122MembersTotal: growth.membersTotal,
    b122Members30d: growth.members30d,
    b122GrowthDone: growth.done,
    b122Activity30d: active.activity30d,
    b122ActiveDone: active.done,
    b122MeetupsUpcoming: meetup.meetupsUpcoming,
    b122MeetupSupplyDone: meetup.done,
    b122GroupsTotal: group.groupsTotal,
    b122GroupSupplyDone: group.done,
    b122ChallengesTotal: challenge.challengesTotal,
    b122ChallengeSupplyDone: challenge.done,
    b122PostsTotal: content.postsTotal,
    b122ContentSupplyDone: content.done,
    b122CommentsTotal: comments.commentsTotal,
    b122CommentsDone: comments.done,
    b122LikesTotal: likes.likesTotal,
    b122LikesDone: likes.done,
    b122Saves30d: saves.saves30d,
    b122SavesDone: saves.done,
    b122FollowsTotal: follows.followsTotal,
    b122FollowsDone: follows.done,
    b122Messages30d: messages.messages30d,
    b122MessagesDone: messages.done,
    b122Notifications30d: notifications.notifications30d,
    b122NotificationsDone: notifications.done,
  };
}
