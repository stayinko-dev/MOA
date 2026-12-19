/**
 * Batch unit 158 (12 units in one PR): docs update and push
 * execution readiness. Master SQL applied 2026-12-18, 32
 * checks true. No migration, no payment or social-login
 * work: counts only, unreadable stays null. Push sending,
 * VAPID and scheduled publishing stay blocked until actually
 * connected, never faked. Tokens, bodies, ids and personal
 * data never shown.
 */
import type { B157Input } from './batch157Tools';

export type B158Input = B157Input;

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

/** 1. DocsRun push execution readiness. */
export function summarizeB158DocsRun(input: B158Input) {
  const membersTotal = input.membersTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(membersTotal, groupsTotal)),
    membersTotal, groupsTotal };
}

/** 2. PushRun push execution readiness. */
export function summarizeB158PushRun(input: B158Input) {
  const pushCount = input.pushCount;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(pushCount, notificationPrefs)),
    pushCount, notificationPrefs };
}

/** 3. VapidRun push execution readiness. */
export function summarizeB158VapidRun(input: B158Input) {
  const pushCount = input.pushCount;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(pushCount, membersTotal)),
    pushCount, membersTotal };
}

/** 4. PushSubsRun push execution readiness. */
export function summarizeB158PushSubsRun(input: B158Input) {
  const pushCount = input.pushCount;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(pushCount, membersTotal)),
    pushCount, membersTotal };
}

/** 5. ScheduledPostsRun push execution readiness. */
export function summarizeB158ScheduledPostsRun(input: B158Input) {
  const scheduledPosts = input.scheduledPosts;
  const draftPosts = input.draftPosts;
  return { ...checklist(gateSteps(scheduledPosts, draftPosts)),
    scheduledPosts, draftPosts };
}

/** 6. QuietHoursRun push execution readiness. */
export function summarizeB158QuietHoursRun(input: B158Input) {
  const notificationPrefs = input.notificationPrefs;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notificationPrefs, notificationsUnread30d)),
    notificationPrefs, notificationsUnread30d };
}

/** 7. RemindersRun push execution readiness. */
export function summarizeB158RemindersRun(input: B158Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 8. MailRun push execution readiness. */
export function summarizeB158MailRun(input: B158Input) {
  const notificationsTotal = input.notificationsTotal;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(notificationsTotal, notificationPrefs)),
    notificationsTotal, notificationPrefs };
}

/** 9. ChannelsRun push execution readiness. */
export function summarizeB158ChannelsRun(input: B158Input) {
  const notificationPrefs = input.notificationPrefs;
  const pushCount = input.pushCount;
  return { ...checklist(gateSteps(notificationPrefs, pushCount)),
    notificationPrefs, pushCount };
}

/** 10. ScheduledPublishRun push execution readiness. */
export function summarizeB158ScheduledPublishRun(input: B158Input) {
  const scheduledPosts = input.scheduledPosts;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(scheduledPosts, posts30d)),
    scheduledPosts, posts30d };
}

/** 11. PushSendingRun push execution readiness. */
export function summarizeB158PushSendingRun(input: B158Input) {
  const pushCount = input.pushCount;
  const notifications30d = input.notifications30d;
  return { ...checklist(gateSteps(pushCount, notifications30d)),
    pushCount, notifications30d };
}

/** 12. NotifSettingsRun push execution readiness. */
export function summarizeB158NotifSettingsRun(input: B158Input) {
  const notificationPrefs = input.notificationPrefs;
  const notificationsTotal = input.notificationsTotal;
  return { ...checklist(gateSteps(notificationPrefs, notificationsTotal)),
    notificationPrefs, notificationsTotal };
}

export type Batch158AdminMetrics = {
  b158DocsRunValue: number | null;
  b158DocsRunDone: number | null;
  b158PushRunValue: number | null;
  b158PushRunDone: number | null;
  b158VapidRunValue: number | null;
  b158VapidRunDone: number | null;
  b158PushSubsRunValue: number | null;
  b158PushSubsRunDone: number | null;
  b158ScheduledPostsRunValue: number | null;
  b158ScheduledPostsRunDone: number | null;
  b158QuietHoursRunValue: number | null;
  b158QuietHoursRunDone: number | null;
  b158RemindersRunValue: number | null;
  b158RemindersRunDone: number | null;
  b158MailRunValue: number | null;
  b158MailRunDone: number | null;
  b158ChannelsRunValue: number | null;
  b158ChannelsRunDone: number | null;
  b158ScheduledPublishRunValue: number | null;
  b158ScheduledPublishRunDone: number | null;
  b158PushSendingRunValue: number | null;
  b158PushSendingRunDone: number | null;
  b158NotifSettingsRunValue: number | null;
  b158NotifSettingsRunDone: number | null;
};

export function summarizeBatch158AdminMetrics(
  input: B158Input,
): Batch158AdminMetrics {
  const docsRun = summarizeB158DocsRun(input);
  const pushRun = summarizeB158PushRun(input);
  const vapidRun = summarizeB158VapidRun(input);
  const pushSubsRun = summarizeB158PushSubsRun(input);
  const scheduledPostsRun = summarizeB158ScheduledPostsRun(input);
  const quietHoursRun = summarizeB158QuietHoursRun(input);
  const remindersRun = summarizeB158RemindersRun(input);
  const mailRun = summarizeB158MailRun(input);
  const channelsRun = summarizeB158ChannelsRun(input);
  const scheduledPublishRun = summarizeB158ScheduledPublishRun(input);
  const pushSendingRun = summarizeB158PushSendingRun(input);
  const notifSettingsRun = summarizeB158NotifSettingsRun(input);
  return {
    b158DocsRunValue: docsRun.membersTotal,
    b158DocsRunDone: docsRun.done,
    b158PushRunValue: pushRun.pushCount,
    b158PushRunDone: pushRun.done,
    b158VapidRunValue: vapidRun.pushCount,
    b158VapidRunDone: vapidRun.done,
    b158PushSubsRunValue: pushSubsRun.pushCount,
    b158PushSubsRunDone: pushSubsRun.done,
    b158ScheduledPostsRunValue: scheduledPostsRun.scheduledPosts,
    b158ScheduledPostsRunDone: scheduledPostsRun.done,
    b158QuietHoursRunValue: quietHoursRun.notificationPrefs,
    b158QuietHoursRunDone: quietHoursRun.done,
    b158RemindersRunValue: remindersRun.meetupsUpcoming,
    b158RemindersRunDone: remindersRun.done,
    b158MailRunValue: mailRun.notificationsTotal,
    b158MailRunDone: mailRun.done,
    b158ChannelsRunValue: channelsRun.notificationPrefs,
    b158ChannelsRunDone: channelsRun.done,
    b158ScheduledPublishRunValue: scheduledPublishRun.scheduledPosts,
    b158ScheduledPublishRunDone: scheduledPublishRun.done,
    b158PushSendingRunValue: pushSendingRun.pushCount,
    b158PushSendingRunDone: pushSendingRun.done,
    b158NotifSettingsRunValue: notifSettingsRun.notificationPrefs,
    b158NotifSettingsRunDone: notifSettingsRun.done,
  };
}
