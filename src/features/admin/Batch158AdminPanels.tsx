import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB158DocsRun, summarizeB158PushRun, summarizeB158VapidRun, summarizeB158PushSubsRun, summarizeB158ScheduledPostsRun, summarizeB158QuietHoursRun, summarizeB158RemindersRun, summarizeB158MailRun, summarizeB158ChannelsRun, summarizeB158ScheduledPublishRun, summarizeB158PushSendingRun, summarizeB158NotifSettingsRun,
} from '../batch/batch158Tools';
import { loadBatch158Data, type Batch158Data } from './batch158Data';

/** Batch unit 157 admin panels, lazy-loaded: push execution readiness. */
export default function Batch158AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch158Tools;
  const [data, setData] = useState<Batch158Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch158Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { docsRun: summarizeB158DocsRun(data), pushRun: summarizeB158PushRun(data), vapidRun: summarizeB158VapidRun(data), pushSubsRun: summarizeB158PushSubsRun(data), scheduledPostsRun: summarizeB158ScheduledPostsRun(data), quietHoursRun: summarizeB158QuietHoursRun(data), remindersRun: summarizeB158RemindersRun(data), mailRun: summarizeB158MailRun(data), channelsRun: summarizeB158ChannelsRun(data), scheduledPublishRun: summarizeB158ScheduledPublishRun(data), pushSendingRun: summarizeB158PushSendingRun(data), notifSettingsRun: summarizeB158NotifSettingsRun(data) } : null), [data]);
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
      {checklistPanel(text.docsRunT, fill(text.docsRunS, {
        d: panels.docsRun.done, t: panels.docsRun.total, o: num(panels.docsRun.membersTotal), t2: num(panels.docsRun.groupsTotal),
      }), panels.docsRun.steps,
      text.docsRunSteps as Record<string, string>, text.docsRunNote)}
      {checklistPanel(text.pushRunT, fill(text.pushRunS, {
        d: panels.pushRun.done, t: panels.pushRun.total, o: num(panels.pushRun.pushCount), t2: num(panels.pushRun.notificationPrefs),
      }), panels.pushRun.steps,
      text.pushRunSteps as Record<string, string>, text.pushRunNote)}
      {checklistPanel(text.vapidRunT, fill(text.vapidRunS, {
        d: panels.vapidRun.done, t: panels.vapidRun.total, o: num(panels.vapidRun.pushCount), t2: num(panels.vapidRun.membersTotal),
      }), panels.vapidRun.steps,
      text.vapidRunSteps as Record<string, string>, text.vapidRunNote)}
      {checklistPanel(text.pushSubsRunT, fill(text.pushSubsRunS, {
        d: panels.pushSubsRun.done, t: panels.pushSubsRun.total, o: num(panels.pushSubsRun.pushCount), t2: num(panels.pushSubsRun.membersTotal),
      }), panels.pushSubsRun.steps,
      text.pushSubsRunSteps as Record<string, string>, text.pushSubsRunNote)}
      {checklistPanel(text.scheduledPostsRunT, fill(text.scheduledPostsRunS, {
        d: panels.scheduledPostsRun.done, t: panels.scheduledPostsRun.total, o: num(panels.scheduledPostsRun.scheduledPosts), t2: num(panels.scheduledPostsRun.draftPosts),
      }), panels.scheduledPostsRun.steps,
      text.scheduledPostsRunSteps as Record<string, string>, text.scheduledPostsRunNote)}
      {checklistPanel(text.quietHoursRunT, fill(text.quietHoursRunS, {
        d: panels.quietHoursRun.done, t: panels.quietHoursRun.total, o: num(panels.quietHoursRun.notificationPrefs), t2: num(panels.quietHoursRun.notificationsUnread30d),
      }), panels.quietHoursRun.steps,
      text.quietHoursRunSteps as Record<string, string>, text.quietHoursRunNote)}
      {checklistPanel(text.remindersRunT, fill(text.remindersRunS, {
        d: panels.remindersRun.done, t: panels.remindersRun.total, o: num(panels.remindersRun.meetupsUpcoming), t2: num(panels.remindersRun.rsvpsGoing),
      }), panels.remindersRun.steps,
      text.remindersRunSteps as Record<string, string>, text.remindersRunNote)}
      {checklistPanel(text.mailRunT, fill(text.mailRunS, {
        d: panels.mailRun.done, t: panels.mailRun.total, o: num(panels.mailRun.notificationsTotal), t2: num(panels.mailRun.notificationPrefs),
      }), panels.mailRun.steps,
      text.mailRunSteps as Record<string, string>, text.mailRunNote)}
      {checklistPanel(text.channelsRunT, fill(text.channelsRunS, {
        d: panels.channelsRun.done, t: panels.channelsRun.total, o: num(panels.channelsRun.notificationPrefs), t2: num(panels.channelsRun.pushCount),
      }), panels.channelsRun.steps,
      text.channelsRunSteps as Record<string, string>, text.channelsRunNote)}
      {checklistPanel(text.scheduledPublishRunT, fill(text.scheduledPublishRunS, {
        d: panels.scheduledPublishRun.done, t: panels.scheduledPublishRun.total, o: num(panels.scheduledPublishRun.scheduledPosts), t2: num(panels.scheduledPublishRun.posts30d),
      }), panels.scheduledPublishRun.steps,
      text.scheduledPublishRunSteps as Record<string, string>, text.scheduledPublishRunNote)}
      {checklistPanel(text.pushSendingRunT, fill(text.pushSendingRunS, {
        d: panels.pushSendingRun.done, t: panels.pushSendingRun.total, o: num(panels.pushSendingRun.pushCount), t2: num(panels.pushSendingRun.notifications30d),
      }), panels.pushSendingRun.steps,
      text.pushSendingRunSteps as Record<string, string>, text.pushSendingRunNote)}
      {checklistPanel(text.notifSettingsRunT, fill(text.notifSettingsRunS, {
        d: panels.notifSettingsRun.done, t: panels.notifSettingsRun.total, o: num(panels.notifSettingsRun.notificationPrefs), t2: num(panels.notifSettingsRun.notificationsTotal),
      }), panels.notifSettingsRun.steps,
      text.notifSettingsRunSteps as Record<string, string>, text.notifSettingsRunNote)}
    </section>
  );
}
