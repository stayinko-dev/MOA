import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB134SeedReady, summarizeB134FocusRegion, summarizeB134FocusCategory, summarizeB134HostRecruiting, summarizeB134GroupSupply, summarizeB134MeetupSupply, summarizeB134ChallengeSupply, summarizeB134PostSupply, summarizeB134PhotoSupply, summarizeB134CommentSupply, summarizeB134InviteSupply, summarizeB134FirstActivity,
} from '../batch/batch134Tools';
import { loadBatch134Data, type Batch134Data } from './batch134Data';

/** Batch unit 134 admin panels, lazy-loaded: seed and supply readiness. */
export default function Batch134AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch134Tools;
  const [data, setData] = useState<Batch134Data | null>(null);
  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch134Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const panels = useMemo(() => (data ? { seedReady: summarizeB134SeedReady(data), focusRegion: summarizeB134FocusRegion(data), focusCategory: summarizeB134FocusCategory(data), hostRecruiting: summarizeB134HostRecruiting(data), groupSupply: summarizeB134GroupSupply(data), meetupSupply: summarizeB134MeetupSupply(data), challengeSupply: summarizeB134ChallengeSupply(data), postSupply: summarizeB134PostSupply(data), photoSupply: summarizeB134PhotoSupply(data), commentSupply: summarizeB134CommentSupply(data), inviteSupply: summarizeB134InviteSupply(data), firstActivity: summarizeB134FirstActivity(data) } : null), [data]);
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
      {checklistPanel(text.seedReadyT, fill(text.seedReadyS, {
        d: panels.seedReady.done, t: panels.seedReady.total, o: num(panels.seedReady.seedGroups), t2: num(panels.seedReady.seedMeetups),
      }), panels.seedReady.steps,
      text.seedReadySteps as Record<string, string>, text.seedReadyNote)}
      {checklistPanel(text.focusRegionT, fill(text.focusRegionS, {
        d: panels.focusRegion.done, t: panels.focusRegion.total, o: num(panels.focusRegion.profilesWithCity), t2: num(panels.focusRegion.membersTotal),
      }), panels.focusRegion.steps,
      text.focusRegionSteps as Record<string, string>, text.focusRegionNote)}
      {checklistPanel(text.focusCategoryT, fill(text.focusCategoryS, {
        d: panels.focusCategory.done, t: panels.focusCategory.total, o: num(panels.focusCategory.topicsTotal), t2: num(panels.focusCategory.profilesPrimaryInterest),
      }), panels.focusCategory.steps,
      text.focusCategorySteps as Record<string, string>, text.focusCategoryNote)}
      {checklistPanel(text.hostRecruitingT, fill(text.hostRecruitingS, {
        d: panels.hostRecruiting.done, t: panels.hostRecruiting.total, o: num(panels.hostRecruiting.groupsTotal), t2: num(panels.hostRecruiting.meetups30d),
      }), panels.hostRecruiting.steps,
      text.hostRecruitingSteps as Record<string, string>, text.hostRecruitingNote)}
      {checklistPanel(text.groupSupplyT, fill(text.groupSupplyS, {
        d: panels.groupSupply.done, t: panels.groupSupply.total, o: num(panels.groupSupply.groupsTotal), t2: num(panels.groupSupply.seedGroups),
      }), panels.groupSupply.steps,
      text.groupSupplySteps as Record<string, string>, text.groupSupplyNote)}
      {checklistPanel(text.meetupSupplyT, fill(text.meetupSupplyS, {
        d: panels.meetupSupply.done, t: panels.meetupSupply.total, o: num(panels.meetupSupply.meetupsUpcoming), t2: num(panels.meetupSupply.meetups30d),
      }), panels.meetupSupply.steps,
      text.meetupSupplySteps as Record<string, string>, text.meetupSupplyNote)}
      {checklistPanel(text.challengeSupplyT, fill(text.challengeSupplyS, {
        d: panels.challengeSupply.done, t: panels.challengeSupply.total, o: num(panels.challengeSupply.challengesTotal), t2: num(panels.challengeSupply.challenges30d),
      }), panels.challengeSupply.steps,
      text.challengeSupplySteps as Record<string, string>, text.challengeSupplyNote)}
      {checklistPanel(text.postSupplyT, fill(text.postSupplyS, {
        d: panels.postSupply.done, t: panels.postSupply.total, o: num(panels.postSupply.postsTotal), t2: num(panels.postSupply.posts7d),
      }), panels.postSupply.steps,
      text.postSupplySteps as Record<string, string>, text.postSupplyNote)}
      {checklistPanel(text.photoSupplyT, fill(text.photoSupplyS, {
        d: panels.photoSupply.done, t: panels.photoSupply.total, o: num(panels.photoSupply.mediaImages), t2: num(panels.photoSupply.mediaTotal),
      }), panels.photoSupply.steps,
      text.photoSupplySteps as Record<string, string>, text.photoSupplyNote)}
      {checklistPanel(text.commentSupplyT, fill(text.commentSupplyS, {
        d: panels.commentSupply.done, t: panels.commentSupply.total, o: num(panels.commentSupply.commentsTotal), t2: num(panels.commentSupply.comments30d),
      }), panels.commentSupply.steps,
      text.commentSupplySteps as Record<string, string>, text.commentSupplyNote)}
      {checklistPanel(text.inviteSupplyT, fill(text.inviteSupplyS, {
        d: panels.inviteSupply.done, t: panels.inviteSupply.total, o: num(panels.inviteSupply.referrals), t2: num(panels.inviteSupply.referrals30d),
      }), panels.inviteSupply.steps,
      text.inviteSupplySteps as Record<string, string>, text.inviteSupplyNote)}
      {checklistPanel(text.firstActivityT, fill(text.firstActivityS, {
        d: panels.firstActivity.done, t: panels.firstActivity.total, o: num(panels.firstActivity.members7d), t2: num(panels.firstActivity.posts7d),
      }), panels.firstActivity.steps,
      text.firstActivitySteps as Record<string, string>, text.firstActivityNote)}
    </section>
  );
}
