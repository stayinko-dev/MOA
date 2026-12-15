import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';
import type { InviteHistorySummary } from '../social/inviteTools';
import {
  summarizeGroupAttendance, summarizeInvitePerformance,
  summarizeTopicCollections, type AttendanceMarkRow,
} from './batch19Tools';

/**
 * Batch unit 19 panels, no migration:
 * 1. Group meetup attendance rate for managers: marks from
 *    event_attendance (RLS lets host/moderator read every
 *    mark for their group). Before the trust migration the
 *    read fails and the panel says so instead of faking a
 *    rate; no marks yet also shows no rate.
 * 2. Feed topic collections above the feed list: per-topic
 *    counts from the loaded posts; tapping a topic applies
 *    the existing topic filter.
 * 3. Invite performance card on the profile: pace, momentum,
 *    link-kind share, and next milestone from the invite
 *    history summary already loaded. No click data exists,
 *    so no conversion rate is shown.
 */

export function GroupAttendancePanel({ meetups, onOpenMeetup }: {
  meetups: Meetup[] | null;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch19Tools;
  const [marks, setMarks] = useState<
    (AttendanceMarkRow & { userId: string })[] | null
  >(null);
  const [unavailable, setUnavailable] = useState(false);

  const pastIds = useMemo(
    () => (meetups ?? [])
      .filter((meetup) => meetup.past && !meetup.sample && !meetup.seed)
      .map((meetup) => meetup.id),
    [meetups],
  );
  const pastKey = pastIds.join(',');

  useEffect(() => {
    let cancelled = false;
    if (pastIds.length === 0) {
      setMarks([]);
      return;
    }
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        if (!cancelled) setUnavailable(true);
        return;
      }
      const { data, error } = await supabase
        .from('event_attendance')
        .select('event_id,user_id,status')
        .in('event_id', pastIds.slice(0, 200));
      if (cancelled) return;
      if (error) {
        setUnavailable(true);
        return;
      }
      setMarks((data ?? []).map((row: any) => ({
        eventId: row.event_id as string,
        userId: row.user_id as string,
        status: row.status as string,
      })));
    })();
    return () => { cancelled = true; };
    // pastKey stands in for the id list identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pastKey]);

  const summary = useMemo(() => summarizeGroupAttendance({
    meetups: (meetups ?? []).map((meetup) => ({
      id: meetup.id,
      title: meetup.title,
      startsAt: meetup.startsAt,
      past: meetup.past,
      goingCount: meetup.goingCount,
      sample: meetup.sample,
      seed: meetup.seed,
    })),
    marks: marks ?? [],
  }), [meetups, marks]);

  if (!meetups || summary.pastMeetups === 0) return null;

  return (
    <section className="ops-panel" aria-label={text.attendanceTitle}>
      <h3>{text.attendanceTitle}</h3>
      {unavailable ? (
        <p className="ops-panel-note">{text.attendanceUnavailable}</p>
      ) : marks === null ? (
        <p className="ops-panel-note" role="status">
          {copy.profile.loading}
        </p>
      ) : summary.ratePercent === null ? (
        <p className="ops-panel-note">{text.attendanceEmpty}</p>
      ) : (
        <>
          <p className="ops-panel-note">
            {text.attendanceSummary
              .replace('{rate}', String(summary.ratePercent))
              .replace('{attended}', String(summary.attended))
              .replace('{marked}', String(summary.marked))
              .replace('{meetups}', String(summary.markedMeetups))}
          </p>
          <div className="challenge-progress-bar" role="progressbar"
            aria-label={text.attendanceTitle}
            aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={Math.round(summary.ratePercent)}>
            <span style={{ width: `${summary.ratePercent}%` }} />
          </div>
          <p className="ops-panel-note">
            {text.attendanceMembers
              .replace('{count}', String(summary.attendedMembers))}
            {' · '}
            {text.attendanceNoShow
              .replace('{count}', String(summary.noShow))}
          </p>
          <div className="home-card-list">
            {summary.recent.map((meetup) => (
              <button key={meetup.id} type="button" className="home-card"
                onClick={() => onOpenMeetup?.(meetup.id)}>
                <span className="home-card-main">
                  <span className="home-card-kicker">
                    {formatDateTime(
                      meetup.startsAt, locale, viewerTimeZone())}
                  </span>
                  <strong>{meetup.title}</strong>
                  <span>
                    {text.attendanceMeetup
                      .replace('{rate}', String(meetup.ratePercent))
                      .replace('{attended}', String(meetup.attended))
                      .replace('{marked}', String(meetup.marked))}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function TopicCollectionsPanel({ posts, selectedTopic, onSelectTopic, topicLabel }: {
  posts: FeedPost[] | null;
  selectedTopic: string;
  onSelectTopic: (topic: string) => void;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch19Tools;
  const collections = useMemo(() => summarizeTopicCollections({
    posts: (posts ?? []).map((post) => ({
      id: post.id,
      authorId: post.authorId,
      topics: post.topics,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      createdAt: post.createdAt,
      sample: post.sample,
    })),
  }), [posts]);

  if (!posts || collections.length === 0) return null;

  return (
    <section className="ops-panel" aria-label={text.topicTitle}>
      <h3>{text.topicTitle}</h3>
      <p className="ops-panel-note">{text.topicNote}</p>
      <div className="home-card-list">
        {collections.map((collection) => {
          const selected = selectedTopic === collection.topic;
          return (
            <button key={collection.topic} type="button"
              className="home-card"
              aria-pressed={selected}
              onClick={() => onSelectTopic(
                selected ? 'all' : collection.topic)}>
              <span className="home-card-main">
                <span className="home-card-kicker">
                  {topicLabel(collection.topic)}
                  {selected && <> · {text.topicSelected}</>}
                </span>
                <strong>
                  {text.topicPosts
                    .replace('{count}', String(collection.postCount))}
                  {' · '}
                  {text.topicAuthors
                    .replace('{count}', String(collection.authorCount))}
                </strong>
                <span>
                  {collection.recentCount > 0
                    ? text.topicRecent
                      .replace('{count}', String(collection.recentCount))
                    : text.topicQuiet}
                  {' · '}
                  {text.topicReactions
                    .replace('{count}', String(collection.reactions))}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function InvitePerformanceCard({ history }: {
  history: InviteHistorySummary;
}) {
  const { copy } = useLocale();
  const text = copy.batch19Tools;
  const performance = useMemo(
    () => summarizeInvitePerformance(history), [history],
  );

  const momentumLabel = performance.momentum === 'up'
    ? text.inviteMomentumUp
    : performance.momentum === 'down'
      ? text.inviteMomentumDown
      : performance.momentum === 'new'
        ? text.inviteMomentumNew
        : performance.momentum === 'steady'
          ? text.inviteMomentumSteady
          : text.inviteMomentumQuiet;

  return (
    <section className="ops-panel" aria-label={text.inviteTitle}>
      <h3>{text.inviteTitle}</h3>
      <p className="ops-panel-note">{momentumLabel}</p>
      <dl className="profile-facts">
        <div>
          <dt>{text.inviteTotal}</dt>
          <dd>{performance.total}</dd>
        </div>
        <div>
          <dt>{text.invitePace}</dt>
          <dd>
            {performance.pacePerWeek === null
              ? text.inviteNoPace
              : text.invitePaceValue
                .replace('{pace}', String(performance.pacePerWeek))}
          </dd>
        </div>
        {performance.communitySharePercent !== null && (
          <div>
            <dt>{text.inviteCommunityShare}</dt>
            <dd>{performance.communitySharePercent}%</dd>
          </div>
        )}
      </dl>
      {performance.nextMilestone !== null ? (
        <>
          <p className="ops-panel-note">
            {text.inviteMilestone
              .replace('{remaining}', String(performance.remainingToMilestone))
              .replace('{milestone}', String(performance.nextMilestone))}
          </p>
          <div className="challenge-progress-bar" role="progressbar"
            aria-label={text.inviteTitle}
            aria-valuemin={0} aria-valuemax={100}
            aria-valuenow={Math.round(
              performance.milestoneProgressPercent)}>
            <span style={{
              width: `${performance.milestoneProgressPercent}%`,
            }} />
          </div>
        </>
      ) : (
        <p className="ops-panel-note">{text.inviteMilestoneDone}</p>
      )}
      <p className="ops-panel-note">{text.inviteNote}</p>
    </section>
  );
}
