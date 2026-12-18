import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import {
  summarizeB122Active, summarizeB122ChallengeSupply, summarizeB122Comments, summarizeB122ContentSupply, summarizeB122Follows, summarizeB122GroupSupply, summarizeB122Growth, summarizeB122Likes, summarizeB122MeetupSupply, summarizeB122Messages, summarizeB122Notifications, summarizeB122Saves,
} from '../batch/batch122Tools';
import { loadBatch122Data, type Batch122Data } from './batch122Data';

/**
 * Batch unit 122 admin panels, lazy-loaded out of the admin chunk:
 * launch-gate closing round 9 (member growth, active members,
 * meetup/group/challenge/content supply, comment/like/save/follow/
 * message/notification activity). Counts only; unreadable sources
 * show as preparing, never a fake zero.
 */
export default function Batch122AdminPanels() {
  const { copy } = useLocale();
  const text = copy.batch122Tools;
  const [data, setData] = useState<Batch122Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    loadBatch122Data(supabase)
      .then((next) => { if (!cancelled) setData(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const panels = useMemo(() => (data ? {
    growth: summarizeB122Growth(data),
    active: summarizeB122Active(data),
    meetup: summarizeB122MeetupSupply(data),
    group: summarizeB122GroupSupply(data),
    challenge: summarizeB122ChallengeSupply(data),
    content: summarizeB122ContentSupply(data),
    comments: summarizeB122Comments(data),
    likes: summarizeB122Likes(data),
    saves: summarizeB122Saves(data),
    follows: summarizeB122Follows(data),
    messages: summarizeB122Messages(data),
    notifications: summarizeB122Notifications(data),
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

      {checklistPanel(text.growthT, fill(text.growthS, {
        d: panels.growth.done, t: panels.growth.total, m: num(panels.growth.membersTotal), n: num(panels.growth.members30d),
      }), panels.growth.steps,
      text.growthSteps as Record<string, string>, text.growthNote)}
      {checklistPanel(text.activeT, fill(text.activeS, {
        d: panels.active.done, t: panels.active.total, a: num(panels.active.activity30d), o: num(panels.active.onboardingCompleted),
      }), panels.active.steps,
      text.activeSteps as Record<string, string>, text.activeNote)}
      {checklistPanel(text.meetupSupplyT, fill(text.meetupSupplyS, {
        d: panels.meetup.done, t: panels.meetup.total, u: num(panels.meetup.meetupsUpcoming), r: num(panels.meetup.rsvpsGoing),
      }), panels.meetup.steps,
      text.meetupSupplySteps as Record<string, string>, text.meetupSupplyNote)}
      {checklistPanel(text.groupSupplyT, fill(text.groupSupplyS, {
        d: panels.group.done, t: panels.group.total, g: num(panels.group.groupsTotal), s: num(panels.group.seedGroups),
      }), panels.group.steps,
      text.groupSupplySteps as Record<string, string>, text.groupSupplyNote)}
      {checklistPanel(text.challengeSupplyT, fill(text.challengeSupplyS, {
        d: panels.challenge.done, t: panels.challenge.total, c: num(panels.challenge.challengesTotal), n: num(panels.challenge.challenges30d),
      }), panels.challenge.steps,
      text.challengeSupplySteps as Record<string, string>, text.challengeSupplyNote)}
      {checklistPanel(text.contentSupplyT, fill(text.contentSupplyS, {
        d: panels.content.done, t: panels.content.total, p: num(panels.content.postsTotal), n: num(panels.content.posts30d),
      }), panels.content.steps,
      text.contentSupplySteps as Record<string, string>, text.contentSupplyNote)}
      {checklistPanel(text.commentsT, fill(text.commentsS, {
        d: panels.comments.done, t: panels.comments.total, c: num(panels.comments.commentsTotal), n: num(panels.comments.comments30d),
      }), panels.comments.steps,
      text.commentsSteps as Record<string, string>, text.commentsNote)}
      {checklistPanel(text.likesT, fill(text.likesS, {
        d: panels.likes.done, t: panels.likes.total, l: num(panels.likes.likesTotal), n: num(panels.likes.likes30d),
      }), panels.likes.steps,
      text.likesSteps as Record<string, string>, text.likesNote)}
      {checklistPanel(text.savesT, fill(text.savesS, {
        d: panels.saves.done, t: panels.saves.total, s: num(panels.saves.savesTotal), n: num(panels.saves.saves30d),
      }), panels.saves.steps,
      text.savesSteps as Record<string, string>, text.savesNote)}
      {checklistPanel(text.followsT, fill(text.followsS, {
        d: panels.follows.done, t: panels.follows.total, f: num(panels.follows.followsTotal), n: num(panels.follows.follows30d),
      }), panels.follows.steps,
      text.followsSteps as Record<string, string>, text.followsNote)}
      {checklistPanel(text.messagesT, fill(text.messagesS, {
        d: panels.messages.done, t: panels.messages.total, m: num(panels.messages.messagesTotal), n: num(panels.messages.messages30d),
      }), panels.messages.steps,
      text.messagesSteps as Record<string, string>, text.messagesNote)}
      {checklistPanel(text.notificationsT, fill(text.notificationsS, {
        d: panels.notifications.done, t: panels.notifications.total, n: num(panels.notifications.notifications30d), u: num(panels.notifications.notificationsUnread30d),
      }), panels.notifications.steps,
      text.notificationsSteps as Record<string, string>, text.notificationsNote)}
    </section>
  );
}
