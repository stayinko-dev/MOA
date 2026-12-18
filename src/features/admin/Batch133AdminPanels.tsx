import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB133PushReady, summarizeB133VapidReady, summarizeB133PushSubscriptions, summarizeB133PushSending, summarizeB133ScheduledPublish, summarizeB133ScheduledPosts, summarizeB133AutoPublish, summarizeB133NotificationPrefs, summarizeB133QuietHours, summarizeB133Reminders, summarizeB133EmailNotifications, summarizeB133NotificationChannels,
} from '../batch/batch133Tools';
import { loadBatch133Data, type Batch133Data } from './batch133Data';

/** Batch unit 133 admin panels, lazy-loaded: push and scheduled publishing. */
export default function Batch133AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch133Tools;
  const [data, setData] = useState<Batch133Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch133Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { pushReady: summarizeB133PushReady(data), vapidReady: summarizeB133VapidReady(data), pushSubscriptions: summarizeB133PushSubscriptions(data), pushSending: summarizeB133PushSending(data), scheduledPublish: summarizeB133ScheduledPublish(data), scheduledPosts: summarizeB133ScheduledPosts(data), autoPublish: summarizeB133AutoPublish(data), notificationPrefs: summarizeB133NotificationPrefs(data), quietHours: summarizeB133QuietHours(data), reminders: summarizeB133Reminders(data), emailNotifications: summarizeB133EmailNotifications(data), notificationChannels: summarizeB133NotificationChannels(data) } : null), [data]);
  if (!data || !panels) return <p role="status">{copy.ops.loading}</p>;
  const fill = (template: string, values: Record<string, string | number>) => (
    Object.entries(values).reduce(
      (out, [key, value]) => out.replace(`{${key}}`, String(value)), template)
  );
  const note = (value: string) => (
    <p className="feed-sample-note">{value}</p>);
  const steps = (
    rows: { id: string; done: boolean }[],
    labels: Record<string, string>,
  ) => rows.map((row) => (
    <p key={row.id} className="feed-sample-note">
      {fill(text.tableRow, {
        a: labels[row.id] ?? row.id,
        s: row.done ? text.ready : text.blocked,
      })}
    </p>
  ));
  const checklistPanel = (
    title: string, summary: string,
    rows: { id: string; done: boolean }[],
    labels: Record<string, string>, footer: string,
  ) => (
    <>
      <h4 className="home-section-title">{title}</h4>
      {note(summary)}
      {steps(rows, labels)}
      {note(footer)}
    </>
  );
  const num = (value: number | null) => value ?? text.unknown;
  return (
    <section aria-label={text.title}>
      <h4 className="home-section-title">{text.title}</h4>
      {note(text.body)}
      {checklistPanel(text.pushReadyT, fill(text.pushReadyS, {
        d: panels.pushReady.done, t: panels.pushReady.total, o: num(panels.pushReady.pushCount), t2: num(panels.pushReady.notificationPrefs),
      }), panels.pushReady.steps,
      text.pushReadySteps as Record<string, string>, text.pushReadyNote)}
      {checklistPanel(text.vapidReadyT, fill(text.vapidReadyS, {
        d: panels.vapidReady.done, t: panels.vapidReady.total, o: num(panels.vapidReady.vapidConfigured), t2: num(panels.vapidReady.pushCount),
      }), panels.vapidReady.steps,
      text.vapidReadySteps as Record<string, string>, text.vapidReadyNote)}
      {checklistPanel(text.pushSubscriptionsT, fill(text.pushSubscriptionsS, {
        d: panels.pushSubscriptions.done, t: panels.pushSubscriptions.total, o: num(panels.pushSubscriptions.pushCount), t2: num(panels.pushSubscriptions.membersTotal),
      }), panels.pushSubscriptions.steps,
      text.pushSubscriptionsSteps as Record<string, string>, text.pushSubscriptionsNote)}
      {checklistPanel(text.pushSendingT, fill(text.pushSendingS, {
        d: panels.pushSending.done, t: panels.pushSending.total, o: num(panels.pushSending.notificationsTotal), t2: num(panels.pushSending.notificationsUnread30d),
      }), panels.pushSending.steps,
      text.pushSendingSteps as Record<string, string>, text.pushSendingNote)}
      {checklistPanel(text.scheduledPublishT, fill(text.scheduledPublishS, {
        d: panels.scheduledPublish.done, t: panels.scheduledPublish.total, o: num(panels.scheduledPublish.scheduledPosts), t2: num(panels.scheduledPublish.draftPosts),
      }), panels.scheduledPublish.steps,
      text.scheduledPublishSteps as Record<string, string>, text.scheduledPublishNote)}
      {checklistPanel(text.scheduledPostsT, fill(text.scheduledPostsS, {
        d: panels.scheduledPosts.done, t: panels.scheduledPosts.total, o: num(panels.scheduledPosts.scheduledRows), t2: num(panels.scheduledPosts.scheduledPosts),
      }), panels.scheduledPosts.steps,
      text.scheduledPostsSteps as Record<string, string>, text.scheduledPostsNote)}
      {checklistPanel(text.autoPublishT, fill(text.autoPublishS, {
        d: panels.autoPublish.done, t: panels.autoPublish.total, o: num(panels.autoPublish.scheduledPosts), t2: num(panels.autoPublish.posts7d),
      }), panels.autoPublish.steps,
      text.autoPublishSteps as Record<string, string>, text.autoPublishNote)}
      {checklistPanel(text.notificationPrefsT, fill(text.notificationPrefsS, {
        d: panels.notificationPrefs.done, t: panels.notificationPrefs.total, o: num(panels.notificationPrefs.notificationPrefs), t2: num(panels.notificationPrefs.membersTotal),
      }), panels.notificationPrefs.steps,
      text.notificationPrefsSteps as Record<string, string>, text.notificationPrefsNote)}
      {checklistPanel(text.quietHoursT, fill(text.quietHoursS, {
        d: panels.quietHours.done, t: panels.quietHours.total, o: num(panels.quietHours.notificationPrefs), t2: num(panels.quietHours.notificationsUnread30d),
      }), panels.quietHours.steps,
      text.quietHoursSteps as Record<string, string>, text.quietHoursNote)}
      {checklistPanel(text.remindersT, fill(text.remindersS, {
        d: panels.reminders.done, t: panels.reminders.total, o: num(panels.reminders.meetupsUpcoming), t2: num(panels.reminders.rsvpsGoing),
      }), panels.reminders.steps,
      text.remindersSteps as Record<string, string>, text.remindersNote)}
      {checklistPanel(text.emailNotificationsT, fill(text.emailNotificationsS, {
        d: panels.emailNotifications.done, t: panels.emailNotifications.total, o: num(panels.emailNotifications.membersTotal), t2: num(panels.emailNotifications.notificationPrefs),
      }), panels.emailNotifications.steps,
      text.emailNotificationsSteps as Record<string, string>, text.emailNotificationsNote)}
      {checklistPanel(text.notificationChannelsT, fill(text.notificationChannelsS, {
        d: panels.notificationChannels.done, t: panels.notificationChannels.total, o: num(panels.notificationChannels.pushCount), t2: num(panels.notificationChannels.notificationsTotal),
      }), panels.notificationChannels.steps,
      text.notificationChannelsSteps as Record<string, string>, text.notificationChannelsNote)}
    </section>
  );
}
