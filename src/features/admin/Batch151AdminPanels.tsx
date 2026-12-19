import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB151MemberActivityRun, summarizeB151GrowthActivityRun, summarizeB151MeetupActivityRun, summarizeB151GroupActivityRun, summarizeB151ChallengeActivityRun, summarizeB151PostActivityRun, summarizeB151CommentActivityRun, summarizeB151InviteActivityRun, summarizeB151NotificationActivityRun, summarizeB151MessageActivityRun, summarizeB151ExploreActivityRun, summarizeB151HomeActivityRun,
} from '../batch/batch151Tools';
import { loadBatch151Data, type Batch151Data } from './batch151Data';

/** Batch unit 151 admin panels, lazy-loaded: activity execution readiness. */
export default function Batch151AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch151Tools;
  const [data, setData] = useState<Batch151Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch151Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { memberActivityRun: summarizeB151MemberActivityRun(data), growthActivityRun: summarizeB151GrowthActivityRun(data), meetupActivityRun: summarizeB151MeetupActivityRun(data), groupActivityRun: summarizeB151GroupActivityRun(data), challengeActivityRun: summarizeB151ChallengeActivityRun(data), postActivityRun: summarizeB151PostActivityRun(data), commentActivityRun: summarizeB151CommentActivityRun(data), inviteActivityRun: summarizeB151InviteActivityRun(data), notificationActivityRun: summarizeB151NotificationActivityRun(data), messageActivityRun: summarizeB151MessageActivityRun(data), exploreActivityRun: summarizeB151ExploreActivityRun(data), homeActivityRun: summarizeB151HomeActivityRun(data) } : null), [data]);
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
      {checklistPanel(text.memberActivityRunT, fill(text.memberActivityRunS, {
        d: panels.memberActivityRun.done, t: panels.memberActivityRun.total, o: num(panels.memberActivityRun.membersTotal), t2: num(panels.memberActivityRun.members30d),
      }), panels.memberActivityRun.steps,
      text.memberActivityRunSteps as Record<string, string>, text.memberActivityRunNote)}
      {checklistPanel(text.growthActivityRunT, fill(text.growthActivityRunS, {
        d: panels.growthActivityRun.done, t: panels.growthActivityRun.total, o: num(panels.growthActivityRun.members7d), t2: num(panels.growthActivityRun.referrals30d),
      }), panels.growthActivityRun.steps,
      text.growthActivityRunSteps as Record<string, string>, text.growthActivityRunNote)}
      {checklistPanel(text.meetupActivityRunT, fill(text.meetupActivityRunS, {
        d: panels.meetupActivityRun.done, t: panels.meetupActivityRun.total, o: num(panels.meetupActivityRun.meetupsUpcoming), t2: num(panels.meetupActivityRun.rsvpsGoing),
      }), panels.meetupActivityRun.steps,
      text.meetupActivityRunSteps as Record<string, string>, text.meetupActivityRunNote)}
      {checklistPanel(text.groupActivityRunT, fill(text.groupActivityRunS, {
        d: panels.groupActivityRun.done, t: panels.groupActivityRun.total, o: num(panels.groupActivityRun.groupsTotal), t2: num(panels.groupActivityRun.archivedGroups),
      }), panels.groupActivityRun.steps,
      text.groupActivityRunSteps as Record<string, string>, text.groupActivityRunNote)}
      {checklistPanel(text.challengeActivityRunT, fill(text.challengeActivityRunS, {
        d: panels.challengeActivityRun.done, t: panels.challengeActivityRun.total, o: num(panels.challengeActivityRun.challengesTotal), t2: num(panels.challengeActivityRun.challenges30d),
      }), panels.challengeActivityRun.steps,
      text.challengeActivityRunSteps as Record<string, string>, text.challengeActivityRunNote)}
      {checklistPanel(text.postActivityRunT, fill(text.postActivityRunS, {
        d: panels.postActivityRun.done, t: panels.postActivityRun.total, o: num(panels.postActivityRun.postsTotal), t2: num(panels.postActivityRun.posts30d),
      }), panels.postActivityRun.steps,
      text.postActivityRunSteps as Record<string, string>, text.postActivityRunNote)}
      {checklistPanel(text.commentActivityRunT, fill(text.commentActivityRunS, {
        d: panels.commentActivityRun.done, t: panels.commentActivityRun.total, o: num(panels.commentActivityRun.commentsTotal), t2: num(panels.commentActivityRun.comments30d),
      }), panels.commentActivityRun.steps,
      text.commentActivityRunSteps as Record<string, string>, text.commentActivityRunNote)}
      {checklistPanel(text.inviteActivityRunT, fill(text.inviteActivityRunS, {
        d: panels.inviteActivityRun.done, t: panels.inviteActivityRun.total, o: num(panels.inviteActivityRun.referrals), t2: num(panels.inviteActivityRun.referrals30d),
      }), panels.inviteActivityRun.steps,
      text.inviteActivityRunSteps as Record<string, string>, text.inviteActivityRunNote)}
      {checklistPanel(text.notificationActivityRunT, fill(text.notificationActivityRunS, {
        d: panels.notificationActivityRun.done, t: panels.notificationActivityRun.total, o: num(panels.notificationActivityRun.notificationsTotal), t2: num(panels.notificationActivityRun.notificationsUnread30d),
      }), panels.notificationActivityRun.steps,
      text.notificationActivityRunSteps as Record<string, string>, text.notificationActivityRunNote)}
      {checklistPanel(text.messageActivityRunT, fill(text.messageActivityRunS, {
        d: panels.messageActivityRun.done, t: panels.messageActivityRun.total, o: num(panels.messageActivityRun.messagesTotal), t2: num(panels.messageActivityRun.messages30d),
      }), panels.messageActivityRun.steps,
      text.messageActivityRunSteps as Record<string, string>, text.messageActivityRunNote)}
      {checklistPanel(text.exploreActivityRunT, fill(text.exploreActivityRunS, {
        d: panels.exploreActivityRun.done, t: panels.exploreActivityRun.total, o: num(panels.exploreActivityRun.topicsTotal), t2: num(panels.exploreActivityRun.shortsTotal),
      }), panels.exploreActivityRun.steps,
      text.exploreActivityRunSteps as Record<string, string>, text.exploreActivityRunNote)}
      {checklistPanel(text.homeActivityRunT, fill(text.homeActivityRunS, {
        d: panels.homeActivityRun.done, t: panels.homeActivityRun.total, o: num(panels.homeActivityRun.posts7d), t2: num(panels.homeActivityRun.members7d),
      }), panels.homeActivityRun.steps,
      text.homeActivityRunSteps as Record<string, string>, text.homeActivityRunNote)}
    </section>
  );
}
