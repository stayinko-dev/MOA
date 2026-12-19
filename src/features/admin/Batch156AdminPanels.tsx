import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB156HostToolRun, summarizeB156ChallengeToolRun, summarizeB156GroupToolRun, summarizeB156MessageToolRun, summarizeB156NotificationToolRun, summarizeB156ProfileToolRun, summarizeB156FeedToolRun, summarizeB156ChallengeDetailToolRun, summarizeB156GroupDetailToolRun, summarizeB156MyToolRun, summarizeB156ComposeToolRun, summarizeB156TrustSafetyToolRun,
} from '../batch/batch156Tools';
import { loadBatch156Data, type Batch156Data } from './batch156Data';

/** Batch unit 156 admin panels, lazy-loaded: tool execution readiness. */
export default function Batch156AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch156Tools;
  const [data, setData] = useState<Batch156Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch156Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { hostToolRun: summarizeB156HostToolRun(data), challengeToolRun: summarizeB156ChallengeToolRun(data), groupToolRun: summarizeB156GroupToolRun(data), messageToolRun: summarizeB156MessageToolRun(data), notificationToolRun: summarizeB156NotificationToolRun(data), profileToolRun: summarizeB156ProfileToolRun(data), feedToolRun: summarizeB156FeedToolRun(data), challengeDetailToolRun: summarizeB156ChallengeDetailToolRun(data), groupDetailToolRun: summarizeB156GroupDetailToolRun(data), myToolRun: summarizeB156MyToolRun(data), composeToolRun: summarizeB156ComposeToolRun(data), trustSafetyToolRun: summarizeB156TrustSafetyToolRun(data) } : null), [data]);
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
      {checklistPanel(text.hostToolRunT, fill(text.hostToolRunS, {
        d: panels.hostToolRun.done, t: panels.hostToolRun.total, o: num(panels.hostToolRun.meetupsUpcoming), t2: num(panels.hostToolRun.rsvpsGoing),
      }), panels.hostToolRun.steps,
      text.hostToolRunSteps as Record<string, string>, text.hostToolRunNote)}
      {checklistPanel(text.challengeToolRunT, fill(text.challengeToolRunS, {
        d: panels.challengeToolRun.done, t: panels.challengeToolRun.total, o: num(panels.challengeToolRun.challengesTotal), t2: num(panels.challengeToolRun.challenges30d),
      }), panels.challengeToolRun.steps,
      text.challengeToolRunSteps as Record<string, string>, text.challengeToolRunNote)}
      {checklistPanel(text.groupToolRunT, fill(text.groupToolRunS, {
        d: panels.groupToolRun.done, t: panels.groupToolRun.total, o: num(panels.groupToolRun.groupsTotal), t2: num(panels.groupToolRun.archivedGroups),
      }), panels.groupToolRun.steps,
      text.groupToolRunSteps as Record<string, string>, text.groupToolRunNote)}
      {checklistPanel(text.messageToolRunT, fill(text.messageToolRunS, {
        d: panels.messageToolRun.done, t: panels.messageToolRun.total, o: num(panels.messageToolRun.messagesTotal), t2: num(panels.messageToolRun.messageReplies),
      }), panels.messageToolRun.steps,
      text.messageToolRunSteps as Record<string, string>, text.messageToolRunNote)}
      {checklistPanel(text.notificationToolRunT, fill(text.notificationToolRunS, {
        d: panels.notificationToolRun.done, t: panels.notificationToolRun.total, o: num(panels.notificationToolRun.notificationsTotal), t2: num(panels.notificationToolRun.notificationsUnread30d),
      }), panels.notificationToolRun.steps,
      text.notificationToolRunSteps as Record<string, string>, text.notificationToolRunNote)}
      {checklistPanel(text.profileToolRunT, fill(text.profileToolRunS, {
        d: panels.profileToolRun.done, t: panels.profileToolRun.total, o: num(panels.profileToolRun.profilesWithAvatar), t2: num(panels.profileToolRun.profilesWithBio),
      }), panels.profileToolRun.steps,
      text.profileToolRunSteps as Record<string, string>, text.profileToolRunNote)}
      {checklistPanel(text.feedToolRunT, fill(text.feedToolRunS, {
        d: panels.feedToolRun.done, t: panels.feedToolRun.total, o: num(panels.feedToolRun.postsTotal), t2: num(panels.feedToolRun.posts30d),
      }), panels.feedToolRun.steps,
      text.feedToolRunSteps as Record<string, string>, text.feedToolRunNote)}
      {checklistPanel(text.challengeDetailToolRunT, fill(text.challengeDetailToolRunS, {
        d: panels.challengeDetailToolRun.done, t: panels.challengeDetailToolRun.total, o: num(panels.challengeDetailToolRun.checkinComments), t2: num(panels.challengeDetailToolRun.challengeAnnouncements),
      }), panels.challengeDetailToolRun.steps,
      text.challengeDetailToolRunSteps as Record<string, string>, text.challengeDetailToolRunNote)}
      {checklistPanel(text.groupDetailToolRunT, fill(text.groupDetailToolRunS, {
        d: panels.groupDetailToolRun.done, t: panels.groupDetailToolRun.total, o: num(panels.groupDetailToolRun.groupCategorizedPosts), t2: num(panels.groupDetailToolRun.groupPhotoPosts),
      }), panels.groupDetailToolRun.steps,
      text.groupDetailToolRunSteps as Record<string, string>, text.groupDetailToolRunNote)}
      {checklistPanel(text.myToolRunT, fill(text.myToolRunS, {
        d: panels.myToolRun.done, t: panels.myToolRun.total, o: num(panels.myToolRun.savesTotal), t2: num(panels.myToolRun.followsTotal),
      }), panels.myToolRun.steps,
      text.myToolRunSteps as Record<string, string>, text.myToolRunNote)}
      {checklistPanel(text.composeToolRunT, fill(text.composeToolRunS, {
        d: panels.composeToolRun.done, t: panels.composeToolRun.total, o: num(panels.composeToolRun.draftPosts), t2: num(panels.composeToolRun.scheduledPosts),
      }), panels.composeToolRun.steps,
      text.composeToolRunSteps as Record<string, string>, text.composeToolRunNote)}
      {checklistPanel(text.trustSafetyToolRunT, fill(text.trustSafetyToolRunS, {
        d: panels.trustSafetyToolRun.done, t: panels.trustSafetyToolRun.total, o: num(panels.trustSafetyToolRun.reportsTotal), t2: num(panels.trustSafetyToolRun.blocks),
      }), panels.trustSafetyToolRun.steps,
      text.trustSafetyToolRunSteps as Record<string, string>, text.trustSafetyToolRunNote)}
    </section>
  );
}
