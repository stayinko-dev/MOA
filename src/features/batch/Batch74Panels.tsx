import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import { getMyFollowingIds } from '../follow/followApi';
import type {
  Attendee, CommunityPost, Group, Meetup,
} from '../meetups/meetupsApi';
import type { AppNotification } from '../notifications/notificationsApi';
import {
  summarizeAttendeeFollowSummary, summarizeBoardHashtagRank,
  summarizeChallengeRegions, summarizeMyGroupActivityWeek,
  summarizeNotificationMonth, summarizeParticipantInterestRank,
} from './batch74Tools';

/**
 * Batch unit 74 panels, six units, no migration:
 * 1. Home my-group activity this week under my-group meetups.
 * 2. Explore challenge regions under meetup region trend.
 * 3. Meetup attendee follow summary under follow picks.
 * 4. Group board hashtag ranking above the board.
 * 5. Challenge participant interest ranking under interests.
 * 6. My notification month under the notification week.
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

function weekLabel(
  text: { weekThis: string; weekAgo1: string; weekAgo2: string;
    weekAgo3: string },
  label: string,
): string {
  return label === 'thisWeek' ? text.weekThis
    : label === 'weeksAgo1' ? text.weekAgo1
      : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
}

export function MyGroupActivityWeekPanel({
  groups, meetups, onOpenMeetup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch74Tools;
  const summary = useMemo(() => summarizeMyGroupActivityWeek({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) return null;
  return (
    <section className="batch74-panel" aria-label={text.groupWeekTitle}>
      <h4 className="batch74-title">{text.groupWeekTitle}</h4>
      <p className="batch74-note">
        {text.groupWeekSummary
          .replace('{held}', String(summary.held7d))
          .replace('{upcoming}', String(summary.upcoming7d))
          .replace('{active}', String(summary.activeGroups))
          .replace('{groups}', String(summary.myGroups))}
        {summary.today > 0 && (
          <> · {text.groupWeekToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.weekend > 0 && (
          <> · {text.groupWeekWeekend.replace(
            '{count}', String(summary.weekend))}</>
        )}
        {summary.myGoing > 0 && (
          <> · {text.groupWeekMine.replace(
            '{count}', String(summary.myGoing))}</>
        )}
        {summary.quietGroups > 0 && (
          <> · {text.groupWeekQuiet.replace(
            '{count}', String(summary.quietGroups))}</>
        )}
      </p>
      <ul className="batch74-rows">
        {summary.rows.map((row) => (
          <li key={row.communityId || row.communityName}>
            <div className="batch74-row-card">
              <strong>{row.communityName}</strong>
              <span>
                {text.groupWeekRow
                  .replace('{held}', String(row.held7d))
                  .replace('{upcoming}', String(row.upcoming7d))}
                {row.going > 0 && (
                  <> · {text.groupWeekGoing.replace(
                    '{count}', String(row.going))}</>
                )}
                {row.myGoing > 0 && (
                  <> · {text.groupWeekRowMine.replace(
                    '{count}', String(row.myGoing))}</>
                )}
              </span>
              {row.nextMeetupId && (
                <span className="batch74-actions">
                  <button type="button" className="batch74-action"
                    onClick={() => onOpenMeetup?.(row.nextMeetupId)}>
                    {row.nextTitle}
                  </button>
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="batch74-note">{text.groupWeekNote}</p>
    </section>
  );
}

export function ChallengeRegionsPanel({
  challenges, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch74Tools;
  const [data, setData] = useState<{
    participants: { challengeId: string; userId: string }[];
    cities: Record<string, string>;
    myCity: string;
  } | null>(null);
  const openIds = useMemo(
    () => (challenges ?? [])
      .filter((challenge) => !challenge.seed
        && challenge.phase !== 'ended')
      .map((challenge) => challenge.id),
    [challenges]);
  const key = openIds.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const ids = key ? key.split(',') : [];
      if (!supabase || ids.length === 0) return;
      const participantRows = await supabase
        .from('challenge_participants')
        .select('challenge_id,user_id')
        .in('challenge_id', ids)
        .limit(10000);
      if (cancelled || participantRows.error) return;
      const participants = ((participantRows.data ?? []) as any[])
        .map((row) => ({
          challengeId: row.challenge_id as string,
          userId: row.user_id as string,
        }));
      const userIds = [...new Set(
        participants.map((participant) => participant.userId))];
      const session = await supabase.auth.getSession();
      const myId = session.data.session?.user.id ?? null;
      const cities: Record<string, string> = {};
      let myCity = '';
      if (userIds.length > 0) {
        let query = await supabase.from('profiles')
          .select('id,city,visibility').in('id', userIds).limit(10000);
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,city').in('id', userIds).limit(10000) as typeof query;
        }
        if (cancelled || query.error) return;
        for (const row of (query.data ?? []) as any[]) {
          if (row.id === myId) myCity = (row.city as string) ?? '';
          if (row.visibility === 'private' && row.id !== myId) continue;
          cities[row.id as string] = (row.city as string | null) ?? '';
        }
      }
      if (!cancelled) setData({ participants, cities, myCity });
    })();
    return () => { cancelled = true; };
  }, [key]);
  const summary = useMemo(() => summarizeChallengeRegions({
    challenges: challenges ?? [],
    participants: data?.participants ?? [],
    cities: data?.cities ?? {},
    myCity: data?.myCity ?? '',
  }), [challenges, data]);
  if (challenges === null || data === null || summary.quiet) return null;
  return (
    <section className="batch74-panel" aria-label={text.challengeRegionsTitle}>
      <h4 className="batch74-title">{text.challengeRegionsTitle}</h4>
      <p className="batch74-note">
        {text.challengeRegionsSummary
          .replace('{known}', String(summary.known))
          .replace('{participations}', String(summary.participations))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.challengeRegionsUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch74-rows">
        {summary.rows.map((row) => (
          <li key={row.city}>
            <div className="batch74-row-card">
              <strong>
                {row.city}
                {row.myRegion && <> · {text.challengeRegionsMine}</>}
              </strong>
              <span>
                {text.challengeRegionsRow
                  .replace('{members}', String(row.members))
                  .replace('{challenges}', String(row.challenges))
                  .replace('{share}', String(row.sharePercent))}
                {row.active > 0 && (
                  <> · {text.challengeRegionsActive.replace(
                    '{count}', String(row.active))}</>
                )}
                {row.upcoming > 0 && (
                  <> · {text.challengeRegionsUpcoming.replace(
                    '{count}', String(row.upcoming))}</>
                )}
              </span>
              {row.topChallengeId && (
                <span className="batch74-actions">
                  <button type="button" className="batch74-action"
                    onClick={() => onOpenChallenge?.(row.topChallengeId)}>
                    {row.topTitle}
                  </button>
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="batch74-note">{text.challengeRegionsNote}</p>
    </section>
  );
}

export function AttendeeFollowSummaryPanel({
  attendees, myUserId, myInterests, topicLabel, onOpenMember,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch74Tools;
  const [links, setLinks] = useState<{
    followingIds: string[]; followerIds: string[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!attendees || attendees.length === 0 || !myUserId) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const [followingIds, followerRows] = await Promise.all([
          getMyFollowingIds(),
          supabase.from('follows')
            .select('follower_id')
            .eq('followed_id', myUserId)
            .eq('status', 'active')
            .limit(10000),
        ]);
        if (cancelled || followerRows.error) return;
        setLinks({
          followingIds,
          followerIds: ((followerRows.data ?? []) as any[])
            .map((row) => row.follower_id as string),
        });
      } catch {
        // Follow state unreadable: show nothing rather than
        // a summary built on missing links.
      }
    })();
    return () => { cancelled = true; };
  }, [attendees, myUserId]);
  const summary = useMemo(() => summarizeAttendeeFollowSummary({
    attendees: attendees ?? [],
    myUserId,
    myInterests,
    followingIds: links?.followingIds ?? [],
    followerIds: links?.followerIds ?? [],
  }), [attendees, myUserId, myInterests, links]);
  if (attendees === null || links === null || summary.quiet) return null;
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.attendeeFollowMutual
      : relation === 'following' ? text.attendeeFollowFollowing
        : relation === 'follower' ? text.attendeeFollowFollower
          : text.attendeeFollowNone;
  return (
    <section className="batch74-panel" aria-label={text.attendeeFollowTitle}>
      <h4 className="batch74-title">{text.attendeeFollowTitle}</h4>
      <p className="batch74-note">
        {text.attendeeFollowSummary
          .replace('{attendees}', String(summary.attendees))
          .replace('{share}', String(summary.connectedSharePercent))}
        {summary.following > 0 && (
          <> · {text.attendeeFollowFollowingCount.replace(
            '{count}', String(summary.following))}</>
        )}
        {summary.followers > 0 && (
          <> · {text.attendeeFollowFollowerCount.replace(
            '{count}', String(summary.followers))}</>
        )}
        {summary.mutual > 0 && (
          <> · {text.attendeeFollowMutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.notYet > 0 && (
          <> · {text.attendeeFollowNotYet.replace(
            '{count}', String(summary.notYet))}</>
        )}
      </p>
      <ul className="batch74-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch74-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName || row.username}
                {' · '}{relationLabel(row.relation)}
              </strong>
              {row.sharedInterests.length > 0 && (
                <span>
                  {text.attendeeFollowShared.replace(
                    '{topics}',
                    row.sharedInterests.map(topicLabel).join(' · '))}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch74-note">{text.attendeeFollowNote}</p>
    </section>
  );
}

export function BoardHashtagRankPanel({
  posts, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch74Tools;
  const summary = useMemo(() => summarizeBoardHashtagRank({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch74-panel" aria-label={text.boardHashtagTitle}>
      <h4 className="batch74-title">{text.boardHashtagTitle}</h4>
      <p className="batch74-note">
        {text.boardHashtagSummary
          .replace('{tagged}', String(summary.taggedPosts))
          .replace('{posts}', String(summary.boardPosts))
          .replace('{kinds}', String(summary.kinds))}
        {summary.authors > 0 && (
          <> · {text.boardHashtagAuthors.replace(
            '{count}', String(summary.authors))}</>
        )}
      </p>
      <ul className="batch74-rows">
        {summary.rows.map((row, index) => (
          <li key={row.tag}>
            <button type="button" className="batch74-row-button"
              onClick={() => onOpenPost?.(row.latestPostId)}>
              <strong>
                {index + 1}. #{row.tag}
                {' · '}{directionLabel(text, row.direction)}
              </strong>
              <span>
                {text.boardHashtagRow
                  .replace('{posts}', String(row.posts))
                  .replace('{authors}', String(row.authors))
                  .replace('{share}', String(row.sharePercent))}
                {row.recent7d > 0 && (
                  <> · {text.boardHashtagRecent.replace(
                    '{count}', String(row.recent7d))}</>
                )}
                {row.photoPosts > 0 && (
                  <> · {text.boardHashtagPhoto.replace(
                    '{count}', String(row.photoPosts))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch74-note">{text.boardHashtagNote}</p>
    </section>
  );
}

export function ParticipantInterestRankPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch74Tools;
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const [data, setData] = useState<{
    interests: Record<string, string[]>;
    myInterests: string[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !participants || participants.length === 0) return;
      const ids = [...new Set(participants.map((p) => p.userId))];
      const mineId = participants.find((p) => p.mine)?.userId;
      let query = await supabase.from('profiles')
        .select('id,interests,visibility').in('id', ids).limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,interests').in('id', ids).limit(10000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map: Record<string, string[]> = {};
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== mineId) continue;
        map[row.id as string] = Array.isArray(row.interests)
          ? row.interests.filter(
            (item: unknown): item is string => typeof item === 'string')
          : [];
      }
      setData({
        interests: map,
        myInterests: mineId ? map[mineId] ?? [] : [],
      });
    })();
    return () => { cancelled = true; };
  }, [participants]);
  const summary = useMemo(() => summarizeParticipantInterestRank({
    participants: participants ?? [],
    interests: data?.interests ?? {},
    myInterests: data?.myInterests ?? [],
  }), [participants, data]);
  if (participants === null || data === null || summary.quiet) return null;
  return (
    <section className="batch74-panel" aria-label={text.participantRankTitle}>
      <h4 className="batch74-title">{text.participantRankTitle}</h4>
      <p className="batch74-note">
        {text.participantRankSummary
          .replace('{known}', String(summary.known))
          .replace('{participants}', String(summary.participants))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sharedMembers > 0 && (
          <> · {text.participantRankShared.replace(
            '{count}', String(summary.sharedMembers))}</>
        )}
      </p>
      <ul className="batch74-lines">
        {summary.rows.map((row, index) => (
          <li key={row.interest}>
            {index + 1}. {text.participantRankRow
              .replace('{interest}', topicLabel(row.interest))
              .replace('{members}', String(row.members))
              .replace('{share}', String(row.sharePercent))}
            {row.checkins > 0 && (
              <> · {text.participantRankCheckins.replace(
                '{count}', String(row.checkins))}</>
            )}
            {row.averageProgress > 0 && (
              <> · {text.participantRankProgress.replace(
                '{share}', String(row.averageProgress))}</>
            )}
            {row.completed > 0 && (
              <> · {text.participantRankCompleted.replace(
                '{count}', String(row.completed))}</>
            )}
            {row.creators > 0 && (
              <> · {text.participantRankCreators.replace(
                '{count}', String(row.creators))}</>
            )}
            {row.sharedWithMe > 0 && (
              <> · {text.participantRankWithMe.replace(
                '{count}', String(row.sharedWithMe))}</>
            )}
            {row.mine && <> · {text.participantRankMine}</>}
          </li>
        ))}
      </ul>
      <p className="batch74-note">{text.participantRankNote}</p>
    </section>
  );
}

export function NotificationMonthPanel({
  items,
}: {
  items: AppNotification[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch74Tools;
  const summary = useMemo(() => summarizeNotificationMonth({
    notifications: items ?? [],
  }), [items]);
  if (items === null || summary.quiet) return null;
  const kindLabel = (kind: string) =>
    kind === 'like' ? text.notifMonthLike
      : kind === 'comment' ? text.notifMonthComment
        : kind === 'follow' ? text.notifMonthFollow
          : kind === 'meetup' ? text.notifMonthMeetup
            : kind === 'challenge' ? text.notifMonthChallenge
              : text.notifMonthOther;
  return (
    <section className="batch74-panel" aria-label={text.notifMonthTitle}>
      <h4 className="batch74-title">{text.notifMonthTitle}</h4>
      <p className="batch74-note">
        {text.notifMonthSummary
          .replace('{total}', String(summary.total30d))
          .replace('{prior}', String(summary.prior30d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unread30d > 0 && (
          <> · {text.notifMonthUnread.replace(
            '{count}', String(summary.unread30d))}</>
        )}
        {summary.today > 0 && (
          <> · {text.notifMonthToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.actors30d > 0 && (
          <> · {text.notifMonthActors.replace(
            '{count}', String(summary.actors30d))}</>
        )}
        {summary.activeDays30d > 0 && (
          <> · {text.notifMonthDays.replace(
            '{count}', String(summary.activeDays30d))}</>
        )}
      </p>
      <ul className="batch74-lines">
        {summary.rows.map((row) => (
          <li key={row.kind}>
            {text.notifMonthRow
              .replace('{kind}', kindLabel(row.kind))
              .replace('{count}', String(row.count))
              .replace('{share}', String(row.sharePercent))}
            {row.unread > 0 && (
              <> · {text.notifMonthRowUnread.replace(
                '{count}', String(row.unread))}</>
            )}
          </li>
        ))}
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.notifMonthWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{count}', String(week.count))}
            {week.unread > 0 && (
              <> · {text.notifMonthRowUnread.replace(
                '{count}', String(week.unread))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch74-note">{text.notifMonthNote}</p>
    </section>
  );
}
