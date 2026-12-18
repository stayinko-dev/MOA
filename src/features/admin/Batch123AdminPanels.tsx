import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB123Search, summarizeB123Explore, summarizeB123Home, summarizeB123Community, summarizeB123Shorts, summarizeB123Profile, summarizeB123Onboarding, summarizeB123Invite, summarizeB123Reports, summarizeB123Blocks, summarizeB123Support, summarizeB123Admin,
} from '../batch/batch123Tools';
import { loadBatch123Data, type Batch123Data } from './batch123Data';

/**
 * Batch unit 123 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 10 (search, explore, home, community
 * and Shorts activity, profile completeness, onboarding and invite
 * conversion, report, block, support and admin activity). Counts
 * only; unreadable sources show as preparing, never a fake zero.
 */
export default function Batch123AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch123Tools;
  const [data, setData] = useState<Batch123Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch123Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    search: summarizeB123Search(data),
    explore: summarizeB123Explore(data),
    home: summarizeB123Home(data),
    community: summarizeB123Community(data),
    shorts: summarizeB123Shorts(data),
    profile: summarizeB123Profile(data),
    onboarding: summarizeB123Onboarding(data),
    invite: summarizeB123Invite(data),
    reports: summarizeB123Reports(data),
    blocks: summarizeB123Blocks(data),
    support: summarizeB123Support(data),
    admin: summarizeB123Admin(data),
  } : null), [data]);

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

      {checklistPanel(text.searchT, fill(text.searchS, {
        d: panels.search.done, t: panels.search.total, tp: num(panels.search.topicsTotal), p: num(panels.search.posts30d),
      }), panels.search.steps,
      text.searchSteps as Record<string, string>, text.searchNote)}
      {checklistPanel(text.exploreT, fill(text.exploreS, {
        d: panels.explore.done, t: panels.explore.total, u: num(panels.explore.meetupsUpcoming), g: num(panels.explore.groupsTotal),
      }), panels.explore.steps,
      text.exploreSteps as Record<string, string>, text.exploreNote)}
      {checklistPanel(text.homeT, fill(text.homeS, {
        d: panels.home.done, t: panels.home.total, p: num(panels.home.posts7d), m: num(panels.home.members7d),
      }), panels.home.steps,
      text.homeSteps as Record<string, string>, text.homeNote)}
      {checklistPanel(text.communityT, fill(text.communityS, {
        d: panels.community.done, t: panels.community.total, g: num(panels.community.groupsTotal), p: num(panels.community.posts30d),
      }), panels.community.steps,
      text.communitySteps as Record<string, string>, text.communityNote)}
      {checklistPanel(text.shortsT, fill(text.shortsS, {
        d: panels.shorts.done, t: panels.shorts.total, s: num(panels.shorts.shortsTotal), n: num(panels.shorts.shorts30d),
      }), panels.shorts.steps,
      text.shortsSteps as Record<string, string>, text.shortsNote)}
      {checklistPanel(text.profileT, fill(text.profileS, {
        d: panels.profile.done, t: panels.profile.total, a: num(panels.profile.profilesWithAvatar), m: num(panels.profile.membersTotal),
      }), panels.profile.steps,
      text.profileSteps as Record<string, string>, text.profileNote)}
      {checklistPanel(text.onboardingT, fill(text.onboardingS, {
        d: panels.onboarding.done, t: panels.onboarding.total, c: num(panels.onboarding.onboardingCompleted), s: num(panels.onboarding.onboardingSkipped),
      }), panels.onboarding.steps,
      text.onboardingSteps as Record<string, string>, text.onboardingNote)}
      {checklistPanel(text.inviteT, fill(text.inviteS, {
        d: panels.invite.done, t: panels.invite.total, r: num(panels.invite.referrals), n: num(panels.invite.referrals30d),
      }), panels.invite.steps,
      text.inviteSteps as Record<string, string>, text.inviteNote)}
      {checklistPanel(text.reportsT, fill(text.reportsS, {
        d: panels.reports.done, t: panels.reports.total, r: num(panels.reports.reportsTotal), n: num(panels.reports.reports30d),
      }), panels.reports.steps,
      text.reportsSteps as Record<string, string>, text.reportsNote)}
      {checklistPanel(text.blocksT, fill(text.blocksS, {
        d: panels.blocks.done, t: panels.blocks.total, b: num(panels.blocks.blocks), n: num(panels.blocks.blocks30d),
      }), panels.blocks.steps,
      text.blocksSteps as Record<string, string>, text.blocksNote)}
      {checklistPanel(text.supportT, fill(text.supportS, {
        d: panels.support.done, t: panels.support.total, o: num(panels.support.supportOpen), t2: num(panels.support.supportTotal),
      }), panels.support.steps,
      text.supportSteps as Record<string, string>, text.supportNote)}
      {checklistPanel(text.adminT, fill(text.adminS, {
        d: panels.admin.done, t: panels.admin.total, a: num(panels.admin.audit30d), e: num(panels.admin.errorRows),
      }), panels.admin.steps,
      text.adminSteps as Record<string, string>, text.adminNote)}
    </section>
  );
}
