import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB124Quality, summarizeB124Duplicates, summarizeB124Inactive, summarizeB124DormantGroups, summarizeB124ExpiredMeetups, summarizeB124EndedChallenges, summarizeB124OldPosts, summarizeB124OldComments, summarizeB124OldNotifications, summarizeB124OldSupport,
} from '../batch/batch124Tools';
import { loadBatch124Data, type Batch124Data } from './batch124Data';

/** Batch unit 124 admin panels, lazy-loaded: data quality,
 *  duplicate/inactive accounts, dormant groups, expired meetups,
 *  ended challenges, old posts/comments/notifications/support. */
export default function Batch124AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch124Tools;
  const [data, setData] = useState<Batch124Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch124Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { quality: summarizeB124Quality(data), duplicates: summarizeB124Duplicates(data), inactive: summarizeB124Inactive(data), dormant: summarizeB124DormantGroups(data), expired: summarizeB124ExpiredMeetups(data), ended: summarizeB124EndedChallenges(data), oldPosts: summarizeB124OldPosts(data), oldComments: summarizeB124OldComments(data), oldNotifications: summarizeB124OldNotifications(data), oldSupport: summarizeB124OldSupport(data) } : null), [data]);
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
      {checklistPanel(text.qualityT, fill(text.qualityS, {
        d: panels.quality.done, t: panels.quality.total, a: num(panels.quality.missingAvatar), m: num(panels.quality.membersTotal),
      }), panels.quality.steps,
      text.qualitySteps as Record<string, string>, text.qualityNote)}
      {checklistPanel(text.duplicatesT, fill(text.duplicatesS, {
        d: panels.duplicates.done, t: panels.duplicates.total, m: num(panels.duplicates.membersTotal), n: num(panels.duplicates.members30d),
      }), panels.duplicates.steps,
      text.duplicatesSteps as Record<string, string>, text.duplicatesNote)}
      {checklistPanel(text.inactiveT, fill(text.inactiveS, {
        d: panels.inactive.done, t: panels.inactive.total, o: num(panels.inactive.profilesOld90), m: num(panels.inactive.membersTotal),
      }), panels.inactive.steps,
      text.inactiveSteps as Record<string, string>, text.inactiveNote)}
      {checklistPanel(text.dormantT, fill(text.dormantS, {
        d: panels.dormant.done, t: panels.dormant.total, o: num(panels.dormant.groupsOld90), g: num(panels.dormant.groupsTotal),
      }), panels.dormant.steps,
      text.dormantSteps as Record<string, string>, text.dormantNote)}
      {checklistPanel(text.expiredT, fill(text.expiredS, {
        d: panels.expired.done, t: panels.expired.total, p: num(panels.expired.meetupsPast), u: num(panels.expired.meetupsUpcoming),
      }), panels.expired.steps,
      text.expiredSteps as Record<string, string>, text.expiredNote)}
      {checklistPanel(text.endedT, fill(text.endedS, {
        d: panels.ended.done, t: panels.ended.total, e: num(panels.ended.challengesEnded), t2: num(panels.ended.challengesTotal),
      }), panels.ended.steps,
      text.endedSteps as Record<string, string>, text.endedNote)}
      {checklistPanel(text.oldPostsT, fill(text.oldPostsS, {
        d: panels.oldPosts.done, t: panels.oldPosts.total, o: num(panels.oldPosts.postsOld90), t2: num(panels.oldPosts.postsTotal),
      }), panels.oldPosts.steps,
      text.oldPostsSteps as Record<string, string>, text.oldPostsNote)}
      {checklistPanel(text.oldCommentsT, fill(text.oldCommentsS, {
        d: panels.oldComments.done, t: panels.oldComments.total, o: num(panels.oldComments.commentsOld90), t2: num(panels.oldComments.commentsTotal),
      }), panels.oldComments.steps,
      text.oldCommentsSteps as Record<string, string>, text.oldCommentsNote)}
      {checklistPanel(text.oldNotificationsT, fill(text.oldNotificationsS, {
        d: panels.oldNotifications.done, t: panels.oldNotifications.total, o: num(panels.oldNotifications.notificationsOld90), t2: num(panels.oldNotifications.notificationsTotal),
      }), panels.oldNotifications.steps,
      text.oldNotificationsSteps as Record<string, string>, text.oldNotificationsNote)}
      {checklistPanel(text.oldSupportT, fill(text.oldSupportS, {
        d: panels.oldSupport.done, t: panels.oldSupport.total, o: num(panels.oldSupport.supportOld90), p: num(panels.oldSupport.supportOpenOld90),
      }), panels.oldSupport.steps,
      text.oldSupportSteps as Record<string, string>, text.oldSupportNote)}
    </section>
  );
}
