import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { Meetup } from '../meetups/meetupsApi';
import {
  summarizeHomeChallengeMonth, summarizeMeetupTopicTrend,
  summarizeMyFollowerMonth, summarizeParticipantFollowTrend,
} from './batch80Tools';

/**
 * Batch unit 80 panels (units 1-2 are docs/i18n only):
 * 3. Home my challenges this month under challenge deadlines.
 * 4. Explore meetup topic trend under group region trend.
 * 5. Participant follow trend under participant interest trend.
 * 6. My follower month under my follower week.
 */

function directionLabel(
  text: { trendUp: string; trendDown: string; trendFlat: string;
    trendNew: string },
  direction: 'up' | 'down' | 'flat' | 'new',
): string {
  return direction === 'up' ? text.trendUp
    : direction === 'down' ? text.trendDown
      : direction === 'new' ? text.trendNew : text.trendFlat;
}

export function HomeChallengeMonthPanel({
  challenges, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch80Tools;
  const summary = useMemo(() => summarizeHomeChallengeMonth({
    challenges: challenges ?? [],
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch80-panel"
      aria-label={text.homeChallengeMonthTitle}>
      <h4 className="batch80-title">{text.homeChallengeMonthTitle}</h4>
      <p className="batch80-note">
        {text.homeChallengeMonthSummary
          .replace('{challenges}', String(summary.challenges))
          .replace('{active}', String(summary.active))
          .replace('{progress}', String(summary.averageProgress))}
        {summary.starting > 0 && (
          <> · {text.homeChallengeMonthStarting.replace(
            '{count}', String(summary.starting))}</>
        )}
        {summary.ending > 0 && (
          <> · {text.homeChallengeMonthEnding.replace(
            '{count}', String(summary.ending))}</>
        )}
        {summary.openToday > 0 && (
          <> · {text.homeChallengeMonthOpen.replace(
            '{count}', String(summary.openToday))}</>
        )}
        {summary.completed > 0 && (
          <> · {text.homeChallengeMonthCompleted.replace(
            '{count}', String(summary.completed))}</>
        )}
      </p>
      <ul className="batch80-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch80-row-button"
              onClick={() => onOpenChallenge?.(row.id)}>
              <strong>
                {row.title}
                {row.topic && <> · {topicLabel(row.topic)}</>}
                {row.completed && <> · {text.completedBadge}</>}
              </strong>
              <span>
                {text.homeChallengeMonthRow
                  .replace('{progress}', String(row.progress))
                  .replace('{checkins}', String(row.checkinCount))
                  .replace('{endsOn}', row.endsOn)}
                {row.active && (
                  <> · {row.checkedInToday
                    ? text.homeChallengeMonthDoneToday
                    : text.homeChallengeMonthOpenToday}</>
                )}
                {row.streak > 0 && (
                  <> · {text.homeChallengeMonthStreak.replace(
                    '{count}', String(row.streak))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch80-note">{text.homeChallengeMonthNote}</p>
    </section>
  );
}

export function MeetupTopicTrendPanel({
  meetups, topicLabel, onPickTopic, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch80Tools;
  const summary = useMemo(() => summarizeMeetupTopicTrend({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch80-panel"
      aria-label={text.meetupTopicTrendTitle}>
      <h4 className="batch80-title">{text.meetupTopicTrendTitle}</h4>
      <p className="batch80-note">
        {text.meetupTopicTrendSummary
          .replace('{next}', String(summary.meetupsNext))
          .replace('{following}', String(summary.meetupsFollowing))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.untopicedNext + summary.untopicedFollowing > 0 && (
          <> · {text.meetupTopicTrendUntopiced.replace(
            '{count}',
            String(summary.untopicedNext
              + summary.untopicedFollowing))}</>
        )}
      </p>
      <ul className="batch80-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch80-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.meetupTopicTrendRow
                .replace('{next}', String(row.meetupsNext))
                .replace('{following}', String(row.meetupsFollowing))
                .replace('{groups}', String(row.groupsNext))}
              {row.goingNext > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.goingNext))}</>
              )}
              {row.freeNext > 0 && (
                <> · {text.meetupTopicTrendFree.replace(
                  '{count}', String(row.freeNext))}</>
              )}
            </span>
            <span className="batch80-actions">
              {onPickTopic && (
                <button type="button" className="batch80-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenMeetup && row.nextMeetupId && (
                <button type="button" className="batch80-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextTitle || text.openMeetup}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch80-note">{text.meetupTopicTrendNote}</p>
    </section>
  );
}

export function ParticipantFollowTrendPanel({
  participants, onOpenMember,
}: {
  participants: ParticipantProgress[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch80Tools;
  const [state, setState] = useState<{
    myUserId: string;
    links: {
      followerId: string; followedId: string;
      status: string; createdAt: string;
    }[];
  } | null>(null);
  const participantKey = (participants ?? [])
    .map((p) => p.userId).join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ids = participantKey ? participantKey.split(',') : [];
      if (ids.length === 0) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const [outgoing, incoming] = await Promise.all([
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('follower_id', user.id)
            .in('followed_id', ids)
            .limit(10000),
          supabase.from('follows')
            .select('follower_id,followed_id,status,created_at')
            .eq('followed_id', user.id)
            .in('follower_id', ids)
            .limit(10000),
        ]);
        if (cancelled || outgoing.error || incoming.error) return;
        const links = [
          ...((outgoing.data ?? []) as any[]),
          ...((incoming.data ?? []) as any[]),
        ].map((row) => ({
          followerId: row.follower_id ?? '',
          followedId: row.followed_id ?? '',
          status: row.status ?? '',
          createdAt: row.created_at ?? '',
        }));
        setState({ myUserId: user.id, links });
      } catch {
        // Follow links unreadable: show nothing rather than a
        // trend built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, [participantKey]);
  const summary = useMemo(() => summarizeParticipantFollowTrend({
    participants: participants ?? [],
    myUserId: state?.myUserId ?? null,
    links: state?.links ?? null,
  }), [participants, state]);
  if (participants === null || state === null || summary.quiet) {
    return null;
  }
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.followMutual
      : relation === 'following' ? text.followFollowing
        : relation === 'follower' ? text.followFollower
          : text.followNone;
  const linkLabel = (newestLink: string) =>
    newestLink === 'recent' ? text.followLinkRecent
      : newestLink === 'prior' ? text.followLinkPrior
        : newestLink === 'older' ? text.followLinkOlder
          : newestLink === 'unknown' ? text.followLinkUnknown
            : text.followLinkNone;
  return (
    <section className="batch80-panel"
      aria-label={text.participantFollowTrendTitle}>
      <h4 className="batch80-title">
        {text.participantFollowTrendTitle}
      </h4>
      <p className="batch80-note">
        {text.participantFollowTrendSummary
          .replace('{recent}', String(summary.linksRecent))
          .replace('{prior}', String(summary.linksPrior))
          .replace('{share}', String(summary.connectedSharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.followingRecent > 0 && (
          <> · {text.participantFollowTrendFollowing.replace(
            '{count}', String(summary.followingRecent))}</>
        )}
        {summary.followerRecent > 0 && (
          <> · {text.participantFollowTrendFollower.replace(
            '{count}', String(summary.followerRecent))}</>
        )}
        {summary.mutualRecent > 0 && (
          <> · {text.participantFollowTrendMutual.replace(
            '{count}', String(summary.mutualRecent))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch80-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch80-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName || text.unknownName}
                {' · '}{relationLabel(row.relation)}
                {' · '}{linkLabel(row.newestLink)}
                {row.isCreator && <> · {text.creatorBadge}</>}
                {row.completed && <> · {text.completedBadge}</>}
              </strong>
              <span>
                {text.participantFollowTrendRow
                  .replace('{checkins}', String(row.checkinCount))
                  .replace('{progress}', String(row.progress))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch80-note">{text.participantFollowTrendNote}</p>
    </section>
  );
}

export function MyFollowerMonthPanel() {
  const { copy } = useLocale();
  const text = copy.batch80Tools;
  const [followers, setFollowers] = useState<
    { followerId: string; status: string; createdAt: string }[] | null
  >(null);
  const [followingIds, setFollowingIds] = useState<string[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: sessionData } = await supabase.auth.getSession();
      const myId = sessionData.session?.user.id ?? null;
      if (!myId) return;
      const [followerRows, followingRows] = await Promise.all([
        supabase.from('follows')
          .select('follower_id,status,created_at')
          .eq('followed_id', myId)
          .limit(10000),
        supabase.from('follows')
          .select('followed_id')
          .eq('follower_id', myId)
          .eq('status', 'active')
          .limit(10000),
      ]);
      if (cancelled || followerRows.error || !followerRows.data) return;
      setFollowers((followerRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })));
      if (!followingRows.error && followingRows.data) {
        setFollowingIds((followingRows.data as any[]).map(
          (row) => row.followed_id ?? ''));
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMyFollowerMonth({
    followers,
    followingIds,
  }), [followers, followingIds]);
  if (followers === null || summary.quiet) return null;
  return (
    <section className="batch80-panel"
      aria-label={text.myFollowerMonthTitle}>
      <h4 className="batch80-title">{text.myFollowerMonthTitle}</h4>
      <p className="batch80-note">
        {text.myFollowerMonthSummary
          .replace('{newMonth}', String(summary.newMonth))
          .replace('{prior}', String(summary.priorMonth))
          .replace('{total}', String(summary.total))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch80-lines">
        {summary.today > 0 && (
          <li>{text.myFollowerMonthToday.replace(
            '{count}', String(summary.today))}</li>
        )}
        {summary.activeDays > 0 && (
          <li>{text.myFollowerMonthDays.replace(
            '{count}', String(summary.activeDays))}</li>
        )}
        {summary.mutual > 0 && (
          <li>
            {text.myFollowerMonthMutual.replace(
              '{count}', String(summary.mutual))}
            {summary.mutualNewMonth > 0 && (
              <> · {text.myFollowerMonthMutualNew.replace(
                '{count}', String(summary.mutualNewMonth))}</>
            )}
          </li>
        )}
        {summary.pending > 0 && (
          <li>{text.myFollowerMonthPending.replace(
            '{count}', String(summary.pending))}</li>
        )}
        {summary.unknownDates > 0 && (
          <li>{text.unknownCount.replace(
            '{count}', String(summary.unknownDates))}</li>
        )}
      </ul>
      <p className="batch80-note">{text.myFollowerMonthNote}</p>
    </section>
  );
}
