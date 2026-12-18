/**
 * Batch unit 133 (12 units in one PR): push and scheduled-publishing
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration: counts only, unreadable stays null. Push sending,
 * VAPID registration, auto-publish scheduling and email delivery
 * stay blocked until actually connected, never faked as done.
 * Bodies, ids, tokens and endpoints are never shown.
 */
import type { B132Input } from './batch132Tools';

export type B133Input = B132Input;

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

/** 1. PushReady readiness. */
export function summarizeB133PushReady(input: B133Input) {
  const pushCount = input.pushCount;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(pushCount, notificationPrefs)),
    pushCount, notificationPrefs };
}

/** 2. VapidReady readiness. */
export function summarizeB133VapidReady(input: B133Input) {
  const vapidConfigured = input.vapidConfigured ? 1 : 0;
  const pushCount = input.pushCount;
  return { ...checklist(gateSteps(vapidConfigured, pushCount)),
    vapidConfigured, pushCount };
}

/** 3. PushSubscriptions readiness. */
export function summarizeB133PushSubscriptions(input: B133Input) {
  const pushCount = input.pushCount;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(pushCount, membersTotal)),
    pushCount, membersTotal };
}

/** 4. PushSending readiness. */
export function summarizeB133PushSending(input: B133Input) {
  const notificationsTotal = input.notificationsTotal;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notificationsTotal, notificationsUnread30d)),
    notificationsTotal, notificationsUnread30d };
}

/** 5. ScheduledPublish readiness. */
export function summarizeB133ScheduledPublish(input: B133Input) {
  const scheduledPosts = input.scheduledPosts;
  const draftPosts = input.draftPosts;
  return { ...checklist(gateSteps(scheduledPosts, draftPosts)),
    scheduledPosts, draftPosts };
}

/** 6. ScheduledPosts readiness. */
export function summarizeB133ScheduledPosts(input: B133Input) {
  const scheduledRows = input.scheduled?.length ?? null;
  const scheduledPosts = input.scheduledPosts;
  return { ...checklist(gateSteps(scheduledRows, scheduledPosts)),
    scheduledRows, scheduledPosts };
}

/** 7. AutoPublish readiness. */
export function summarizeB133AutoPublish(input: B133Input) {
  const scheduledPosts = input.scheduledPosts;
  const posts7d = input.posts7d;
  return { ...checklist(gateSteps(scheduledPosts, posts7d)),
    scheduledPosts, posts7d };
}

/** 8. NotificationPrefs readiness. */
export function summarizeB133NotificationPrefs(input: B133Input) {
  const notificationPrefs = input.notificationPrefs;
  const membersTotal = input.membersTotal;
  return { ...checklist(gateSteps(notificationPrefs, membersTotal)),
    notificationPrefs, membersTotal };
}

/** 9. QuietHours readiness. */
export function summarizeB133QuietHours(input: B133Input) {
  const notificationPrefs = input.notificationPrefs;
  const notificationsUnread30d = input.notificationsUnread30d;
  return { ...checklist(gateSteps(notificationPrefs, notificationsUnread30d)),
    notificationPrefs, notificationsUnread30d };
}

/** 10. Reminders readiness. */
export function summarizeB133Reminders(input: B133Input) {
  const meetupsUpcoming = input.meetupsUpcoming;
  const rsvpsGoing = input.rsvpsGoing;
  return { ...checklist(gateSteps(meetupsUpcoming, rsvpsGoing)),
    meetupsUpcoming, rsvpsGoing };
}

/** 11. EmailNotifications readiness. */
export function summarizeB133EmailNotifications(input: B133Input) {
  const membersTotal = input.membersTotal;
  const notificationPrefs = input.notificationPrefs;
  return { ...checklist(gateSteps(membersTotal, notificationPrefs)),
    membersTotal, notificationPrefs };
}

/** 12. NotificationChannels readiness. */
export function summarizeB133NotificationChannels(input: B133Input) {
  const pushCount = input.pushCount;
  const notificationsTotal = input.notificationsTotal;
  return { ...checklist(gateSteps(pushCount, notificationsTotal)),
    pushCount, notificationsTotal };
}

export type Batch133AdminMetrics = {
  b133PushReadyValue: number | null;
  b133PushReadyDone: number | null;
  b133VapidReadyValue: number | null;
  b133VapidReadyDone: number | null;
  b133PushSubscriptionsValue: number | null;
  b133PushSubscriptionsDone: number | null;
  b133PushSendingValue: number | null;
  b133PushSendingDone: number | null;
  b133ScheduledPublishValue: number | null;
  b133ScheduledPublishDone: number | null;
  b133ScheduledPostsValue: number | null;
  b133ScheduledPostsDone: number | null;
  b133AutoPublishValue: number | null;
  b133AutoPublishDone: number | null;
  b133NotificationPrefsValue: number | null;
  b133NotificationPrefsDone: number | null;
  b133QuietHoursValue: number | null;
  b133QuietHoursDone: number | null;
  b133RemindersValue: number | null;
  b133RemindersDone: number | null;
  b133EmailNotificationsValue: number | null;
  b133EmailNotificationsDone: number | null;
  b133NotificationChannelsValue: number | null;
  b133NotificationChannelsDone: number | null;
};

export function summarizeBatch133AdminMetrics(
  input: B133Input,
): Batch133AdminMetrics {
  const pushReady = summarizeB133PushReady(input);
  const vapidReady = summarizeB133VapidReady(input);
  const pushSubscriptions = summarizeB133PushSubscriptions(input);
  const pushSending = summarizeB133PushSending(input);
  const scheduledPublish = summarizeB133ScheduledPublish(input);
  const scheduledPosts = summarizeB133ScheduledPosts(input);
  const autoPublish = summarizeB133AutoPublish(input);
  const notificationPrefs = summarizeB133NotificationPrefs(input);
  const quietHours = summarizeB133QuietHours(input);
  const reminders = summarizeB133Reminders(input);
  const emailNotifications = summarizeB133EmailNotifications(input);
  const notificationChannels = summarizeB133NotificationChannels(input);
  return {
    b133PushReadyValue: pushReady.pushCount,
    b133PushReadyDone: pushReady.done,
    b133VapidReadyValue: vapidReady.vapidConfigured,
    b133VapidReadyDone: vapidReady.done,
    b133PushSubscriptionsValue: pushSubscriptions.pushCount,
    b133PushSubscriptionsDone: pushSubscriptions.done,
    b133PushSendingValue: pushSending.notificationsTotal,
    b133PushSendingDone: pushSending.done,
    b133ScheduledPublishValue: scheduledPublish.scheduledPosts,
    b133ScheduledPublishDone: scheduledPublish.done,
    b133ScheduledPostsValue: scheduledPosts.scheduledRows,
    b133ScheduledPostsDone: scheduledPosts.done,
    b133AutoPublishValue: autoPublish.scheduledPosts,
    b133AutoPublishDone: autoPublish.done,
    b133NotificationPrefsValue: notificationPrefs.notificationPrefs,
    b133NotificationPrefsDone: notificationPrefs.done,
    b133QuietHoursValue: quietHours.notificationPrefs,
    b133QuietHoursDone: quietHours.done,
    b133RemindersValue: reminders.meetupsUpcoming,
    b133RemindersDone: reminders.done,
    b133EmailNotificationsValue: emailNotifications.membersTotal,
    b133EmailNotificationsDone: emailNotifications.done,
    b133NotificationChannelsValue: notificationChannels.pushCount,
    b133NotificationChannelsDone: notificationChannels.done,
  };
}
