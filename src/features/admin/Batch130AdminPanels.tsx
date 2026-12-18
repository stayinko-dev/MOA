import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB130HostTools, summarizeB130ChallengeTools, summarizeB130GroupTools, summarizeB130MessageTools, summarizeB130NotifTools, summarizeB130ProfileTools, summarizeB130FeedTools, summarizeB130ChallengeDetail, summarizeB130GroupDetail, summarizeB130MyTools, summarizeB130ComposeTools, summarizeB130TrustSafety,
} from '../batch/batch130Tools';
import { loadBatch130Data, type Batch130Data } from './batch130Data';

/** Batch unit 130 admin panels, lazy-loaded: post-SQL tool checks. */
export default function Batch130AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch130Tools;
  const [data, setData] = useState<Batch130Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch130Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { hostTools: summarizeB130HostTools(data), challengeTools: summarizeB130ChallengeTools(data), groupTools: summarizeB130GroupTools(data), messageTools: summarizeB130MessageTools(data), notifTools: summarizeB130NotifTools(data), profileTools: summarizeB130ProfileTools(data), feedTools: summarizeB130FeedTools(data), challengeDetail: summarizeB130ChallengeDetail(data), groupDetail: summarizeB130GroupDetail(data), myTools: summarizeB130MyTools(data), composeTools: summarizeB130ComposeTools(data), trustSafety: summarizeB130TrustSafety(data) } : null), [data]);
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
      {checklistPanel(text.hostToolsT, fill(text.hostToolsS, {
        d: panels.hostTools.done, t: panels.hostTools.total, o: num(panels.hostTools.attendanceTotal), t2: num(panels.hostTools.attendanceNoShow),
      }), panels.hostTools.steps,
      text.hostToolsSteps as Record<string, string>, text.hostToolsNote)}
      {checklistPanel(text.challengeToolsT, fill(text.challengeToolsS, {
        d: panels.challengeTools.done, t: panels.challengeTools.total, o: num(panels.challengeTools.challengeAnnouncements), t2: num(panels.challengeTools.challengesTotal),
      }), panels.challengeTools.steps,
      text.challengeToolsSteps as Record<string, string>, text.challengeToolsNote)}
      {checklistPanel(text.groupToolsT, fill(text.groupToolsS, {
        d: panels.groupTools.done, t: panels.groupTools.total, o: num(panels.groupTools.groupPinnedPosts), t2: num(panels.groupTools.groupsTotal),
      }), panels.groupTools.steps,
      text.groupToolsSteps as Record<string, string>, text.groupToolsNote)}
      {checklistPanel(text.messageToolsT, fill(text.messageToolsS, {
        d: panels.messageTools.done, t: panels.messageTools.total, o: num(panels.messageTools.messageReplies), t2: num(panels.messageTools.messagesTotal),
      }), panels.messageTools.steps,
      text.messageToolsSteps as Record<string, string>, text.messageToolsNote)}
      {checklistPanel(text.notifToolsT, fill(text.notifToolsS, {
        d: panels.notifTools.done, t: panels.notifTools.total, o: num(panels.notifTools.notificationPrefs), t2: num(panels.notifTools.notificationsUnread30d),
      }), panels.notifTools.steps,
      text.notifToolsSteps as Record<string, string>, text.notifToolsNote)}
      {checklistPanel(text.profileToolsT, fill(text.profileToolsS, {
        d: panels.profileTools.done, t: panels.profileTools.total, o: num(panels.profileTools.profilesPrimaryInterest), t2: num(panels.profileTools.membersTotal),
      }), panels.profileTools.steps,
      text.profileToolsSteps as Record<string, string>, text.profileToolsNote)}
      {checklistPanel(text.feedToolsT, fill(text.feedToolsS, {
        d: panels.feedTools.done, t: panels.feedTools.total, o: num(panels.feedTools.postFeedback), t2: num(panels.feedTools.pinnedPosts),
      }), panels.feedTools.steps,
      text.feedToolsSteps as Record<string, string>, text.feedToolsNote)}
      {checklistPanel(text.challengeDetailT, fill(text.challengeDetailS, {
        d: panels.challengeDetail.done, t: panels.challengeDetail.total, o: num(panels.challengeDetail.checkinComments), t2: num(panels.challengeDetail.challenges30d),
      }), panels.challengeDetail.steps,
      text.challengeDetailSteps as Record<string, string>, text.challengeDetailNote)}
      {checklistPanel(text.groupDetailT, fill(text.groupDetailS, {
        d: panels.groupDetail.done, t: panels.groupDetail.total, o: num(panels.groupDetail.groupCategorizedPosts), t2: num(panels.groupDetail.groupPhotoPosts),
      }), panels.groupDetail.steps,
      text.groupDetailSteps as Record<string, string>, text.groupDetailNote)}
      {checklistPanel(text.myToolsT, fill(text.myToolsS, {
        d: panels.myTools.done, t: panels.myTools.total, o: num(panels.myTools.supportTotal), t2: num(panels.myTools.supportAnswered),
      }), panels.myTools.steps,
      text.myToolsSteps as Record<string, string>, text.myToolsNote)}
      {checklistPanel(text.composeToolsT, fill(text.composeToolsS, {
        d: panels.composeTools.done, t: panels.composeTools.total, o: num(panels.composeTools.postHashtags), t2: num(panels.composeTools.postMentions),
      }), panels.composeTools.steps,
      text.composeToolsSteps as Record<string, string>, text.composeToolsNote)}
      {checklistPanel(text.trustSafetyT, fill(text.trustSafetyS, {
        d: panels.trustSafety.done, t: panels.trustSafety.total, o: num(panels.trustSafety.sanctionsTotal), t2: num(panels.trustSafety.reportsTotal),
      }), panels.trustSafety.steps,
      text.trustSafetySteps as Record<string, string>, text.trustSafetyNote)}
    </section>
  );
}
