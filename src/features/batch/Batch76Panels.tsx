import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import { getMyFollowingIds } from '../follow/followApi';
import type {
  Attendee, CommunityPost, Group, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeInterestTrend, summarizeBoardPhotoTrend,
  summarizeGroupTopicTrend, summarizeMyInterestWeek,
  summarizeMyMeetupMonth, summarizeParticipantFollowSummary,
} from './batch76Tools';

/**
 * Batch unit 76 panels, six units, no migration:
 * 1. Home my-interest week in the interests section.
 * 2. Explore group topic trend under meetup category trend.
 * 3. Meetup attendee interest trend under region ranking.
 * 4. Group board photo trend under board category trend.
 * 5. Challenge participant follow summary under follow picks.
 * 6. My meetup month under my post month.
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

export function MyInterestWeekPanel({
  interests, posts, meetups, challenges, groups, topicLabel,
  onPickTopic, onOpenMeetup,
}: {
  interests: string[] | null;
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch76Tools;
  const summary = useMemo(() => summarizeMyInterestWeek({
    interests: interests ?? [],
    posts: posts ?? [],
    meetups: meetups ?? [],
    challenges: challenges ?? [],
    groups: groups ?? [],
  }), [interests, posts, meetups, challenges, groups]);
  if (interests === null || posts === null || meetups === null
    || challenges === null || groups === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch76-panel"
      aria-label={text.interestWeekTitle}>
      <h4 className="batch76-title">{text.interestWeekTitle}</h4>
      <p className="batch76-note">
        {text.interestWeekSummary
          .replace('{active}', String(summary.activeInterests))
          .replace('{interests}', String(summary.interests))
          .replace('{posts}', String(summary.posts7d))
          .replace('{prior}', String(summary.postsPrior7d))}
        {summary.meetupsNext7d > 0 && (
          <> · {text.interestWeekMeetups.replace(
            '{count}', String(summary.meetupsNext7d))}</>
        )}
        {summary.challengesSoon > 0 && (
          <> · {text.interestWeekChallenges.replace(
            '{count}', String(summary.challengesSoon))}</>
        )}
        {summary.groups > 0 && (
          <> · {text.groupsCount.replace(
            '{count}', String(summary.groups))}</>
        )}
      </p>
      <ul className="batch76-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch76-row-card">
            <strong>
              {topicLabel(row.interest)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.interestWeekRow
                .replace('{posts}', String(row.posts7d))
                .replace('{prior}', String(row.postsPrior7d))
                .replace('{reactions}', String(row.reactions7d))}
              {row.authors7d > 0 && (
                <> · {text.authorsCount.replace(
                  '{count}', String(row.authors7d))}</>
              )}
              {row.meetupsNext7d > 0 && (
                <> · {text.interestWeekRowMeetups.replace(
                  '{count}', String(row.meetupsNext7d))}</>
              )}
              {row.goingNext7d > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.goingNext7d))}</>
              )}
              {row.challengesSoon > 0 && (
                <> · {text.interestWeekChallenges.replace(
                  '{count}', String(row.challengesSoon))}</>
              )}
              {row.groups > 0 && (
                <> · {text.groupsCount.replace(
                  '{count}', String(row.groups))}</>
              )}
            </span>
            <span className="batch76-actions">
              {onPickTopic && (
                <button type="button" className="batch76-action"
                  onClick={() => onPickTopic(row.interest)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenMeetup && row.nextMeetupId && (
                <button type="button" className="batch76-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextMeetupTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch76-note">{text.interestWeekNote}</p>
    </section>
  );
}

export function GroupTopicTrendPanel({
  groups, meetups, topicLabel, onPickTopic, onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch76Tools;
  const summary = useMemo(() => summarizeGroupTopicTrend({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) return null;
  return (
    <section className="batch76-panel"
      aria-label={text.groupTopicTrendTitle}>
      <h4 className="batch76-title">{text.groupTopicTrendTitle}</h4>
      <p className="batch76-note">
        {text.groupTopicTrendSummary
          .replace('{groups}', String(summary.groups))
          .replace('{topics}', String(summary.topics))
          .replace('{next}', String(summary.next28d))
          .replace('{following}', String(summary.following28d))}
        {summary.newGroups28d > 0 && (
          <> · {text.newGroups28d.replace(
            '{count}', String(summary.newGroups28d))}</>
        )}
        {summary.unassignedMeetups > 0 && (
          <> · {text.unassignedMeetups.replace(
            '{count}', String(summary.unassignedMeetups))}</>
        )}
      </p>
      <ul className="batch76-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch76-row-card">
            <strong>
              {index + 1}. {topicLabel(row.topic)}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.groupTopicTrendRow
                .replace('{groups}', String(row.groups))
                .replace('{next}', String(row.next28d))
                .replace('{following}', String(row.following28d))}
              {row.newGroups28d > 0 && (
                <> · {text.newGroups28d.replace(
                  '{count}', String(row.newGroups28d))}</>
              )}
              {row.going > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.going))}</>
              )}
              {row.knownMembers > 0 && (
                <> · {text.knownMembers.replace(
                  '{count}', String(row.knownMembers))}</>
              )}
              {row.unknownMemberGroups > 0 && (
                <> · {text.unknownMemberGroups.replace(
                  '{count}', String(row.unknownMemberGroups))}</>
              )}
              {row.myGroups > 0 && (
                <> · {text.myGroupsCount.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span className="batch76-actions">
              {onPickTopic && (
                <button type="button" className="batch76-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch76-action"
                  onClick={() => onOpenGroup(row.representativeGroupId)}>
                  {row.representativeGroupName}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch76-note">{text.groupTopicTrendNote}</p>
    </section>
  );
}

export function AttendeeInterestTrendPanel({
  meetupId, attendees, myInterests, topicLabel,
}: {
  meetupId: string;
  attendees: Attendee[] | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch76Tools;
  const [rsvpDates, setRsvpDates] = useState<
    { userId: string; createdAt: string }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!meetupId || !attendees || attendees.length < 2) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const rows = await supabase.from('event_rsvps')
          .select('user_id,created_at')
          .eq('event_id', meetupId)
          .eq('status', 'going')
          .limit(10000);
        if (cancelled || rows.error) return;
        setRsvpDates(((rows.data ?? []) as any[]).map((row) => ({
          userId: row.user_id as string,
          createdAt: (row.created_at as string) ?? '',
        })));
      } catch {
        // RSVP dates unreadable: show nothing rather than
        // placing joiners in a cohort by guesswork.
      }
    })();
    return () => { cancelled = true; };
  }, [meetupId, attendees]);
  const summary = useMemo(() => summarizeAttendeeInterestTrend({
    attendees: attendees ?? [],
    rsvpDates: rsvpDates ?? [],
    myInterests,
  }), [attendees, rsvpDates, myInterests]);
  if (attendees === null || rsvpDates === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch76-panel"
      aria-label={text.attendeeTrendTitle}>
      <h4 className="batch76-title">{text.attendeeTrendTitle}</h4>
      <p className="batch76-note">
        {text.attendeeTrendSummary
          .replace('{recent}', String(summary.recentAttendees))
          .replace('{earlier}', String(summary.earlierAttendees))
          .replace('{kinds}', String(summary.kinds))}
        {summary.withInterests > 0 && (
          <> · {text.withInterests.replace(
            '{count}', String(summary.withInterests))}</>
        )}
        {summary.unknownDate > 0 && (
          <> · {text.unknownDate.replace(
            '{count}', String(summary.unknownDate))}</>
        )}
      </p>
      <ul className="batch76-rows">
        {summary.rows.map((row, index) => (
          <li key={row.interest} className="batch76-row-card">
            <strong>
              {index + 1}. {topicLabel(row.interest)}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.mineInterest}</>}
            </strong>
            <span>
              {text.attendeeTrendRow
                .replace('{recent}', String(row.recent))
                .replace('{recentShare}', String(row.recentSharePercent))
                .replace('{earlier}', String(row.earlier))
                .replace(
                  '{earlierShare}', String(row.earlierSharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch76-note">{text.attendeeTrendNote}</p>
    </section>
  );
}

export function BoardPhotoTrendPanel({
  posts, categoryLabel, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch76Tools;
  const summary = useMemo(() => summarizeBoardPhotoTrend({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch76-panel"
      aria-label={text.boardPhotoTitle}>
      <h4 className="batch76-title">{text.boardPhotoTitle}</h4>
      <p className="batch76-note">
        {text.boardPhotoSummary
          .replace('{photo}', String(summary.photoPosts28d))
          .replace('{posts}', String(summary.posts28d))
          .replace('{share}', String(summary.sharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.priorPhotoPosts28d > 0 && (
          <> · {text.boardPhotoPrior.replace(
            '{count}', String(summary.priorPhotoPosts28d))}</>
        )}
        {summary.authors28d > 0 && (
          <> · {text.authorsCount.replace(
            '{count}', String(summary.authors28d))}</>
        )}
        {summary.categories28d > 0 && (
          <> · {text.categoriesCount.replace(
            '{count}', String(summary.categories28d))}</>
        )}
      </p>
      <ul className="batch76-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.boardPhotoWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{photo}', String(week.photoPosts))
              .replace('{posts}', String(week.posts))
              .replace('{share}', String(week.sharePercent))}
            {week.authors > 0 && (
              <> · {text.authorsCount.replace(
                '{count}', String(week.authors))}</>
            )}
          </li>
        ))}
        {summary.topCategory && (
          <li>{text.boardPhotoTopCategory.replace(
            '{category}', categoryLabel(summary.topCategory))}</li>
        )}
      </ul>
      {onOpenPost && summary.latestPhotoPostId && (
        <span className="batch76-actions">
          <button type="button" className="batch76-action"
            onClick={() => onOpenPost(summary.latestPhotoPostId)}>
            {summary.latestPhotoAuthor
              ? text.boardPhotoLatestBy.replace(
                '{name}', summary.latestPhotoAuthor)
              : text.boardPhotoLatest}
          </button>
        </span>
      )}
      <p className="batch76-note">{text.boardPhotoNote}</p>
    </section>
  );
}

export function ParticipantFollowSummaryPanel({
  participants, topicLabel, onOpenMember,
}: {
  participants: ParticipantProgress[] | null;
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch76Tools;
  const [links, setLinks] = useState<{
    myUserId: string;
    myInterests: string[];
    followingIds: string[];
    followerIds: string[];
    interestsById: Record<string, string[]>;
    visibilityById: Record<string, string | null>;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!participants || participants.length === 0) return;
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const ids = [...new Set([
          ...participants.map((p) => p.userId), user.id,
        ])];
        const [followingIds, followerRows, profileRows] =
          await Promise.all([
            getMyFollowingIds(),
            supabase.from('follows')
              .select('follower_id')
              .eq('followed_id', user.id)
              .eq('status', 'active')
              .limit(10000),
            supabase.from('profiles')
              .select('id,interests,visibility')
              .in('id', ids)
              .limit(10000),
          ]);
        if (cancelled || followerRows.error || profileRows.error) {
          return;
        }
        const interestsById: Record<string, string[]> = {};
        const visibilityById: Record<string, string | null> = {};
        for (const row of ((profileRows.data ?? []) as any[])) {
          interestsById[row.id as string] = Array.isArray(row.interests)
            ? row.interests.filter(Boolean) : [];
          visibilityById[row.id as string] =
            (row.visibility as string) ?? null;
        }
        setLinks({
          myUserId: user.id,
          myInterests: interestsById[user.id] ?? [],
          followingIds,
          followerIds: ((followerRows.data ?? []) as any[])
            .map((row) => row.follower_id as string),
          interestsById,
          visibilityById,
        });
      } catch {
        // Follow state unreadable: show nothing rather than
        // a summary built on missing links.
      }
    })();
    return () => { cancelled = true; };
  }, [participants]);
  const summary = useMemo(() => summarizeParticipantFollowSummary({
    participants: (participants ?? []).map((participant) => ({
      ...participant,
      interests: links?.interestsById[participant.userId] ?? [],
      visibility: links?.visibilityById[participant.userId] ?? null,
    })),
    myUserId: links?.myUserId ?? null,
    myInterests: links?.myInterests ?? [],
    followingIds: links?.followingIds ?? [],
    followerIds: links?.followerIds ?? [],
  }), [participants, links]);
  if (participants === null || links === null || summary.quiet) {
    return null;
  }
  const relationLabel = (relation: string) =>
    relation === 'mutual' ? text.followMutual
      : relation === 'following' ? text.followFollowing
        : relation === 'follower' ? text.followFollower
          : text.followNone;
  return (
    <section className="batch76-panel"
      aria-label={text.participantFollowTitle}>
      <h4 className="batch76-title">{text.participantFollowTitle}</h4>
      <p className="batch76-note">
        {text.participantFollowSummary
          .replace('{participants}', String(summary.participants))
          .replace('{share}', String(summary.connectedSharePercent))}
        {summary.following > 0 && (
          <> · {text.followFollowingCount.replace(
            '{count}', String(summary.following))}</>
        )}
        {summary.followers > 0 && (
          <> · {text.followFollowerCount.replace(
            '{count}', String(summary.followers))}</>
        )}
        {summary.mutual > 0 && (
          <> · {text.followMutualCount.replace(
            '{count}', String(summary.mutual))}</>
        )}
        {summary.notYet > 0 && (
          <> · {text.followNotYet.replace(
            '{count}', String(summary.notYet))}</>
        )}
        {summary.connectedActive > 0 && (
          <> · {text.connectedActive.replace(
            '{count}', String(summary.connectedActive))}</>
        )}
      </p>
      <ul className="batch76-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch76-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName || text.unknownName}
                {' · '}{relationLabel(row.relation)}
                {row.isCreator && <> · {text.creatorBadge}</>}
                {row.completed && <> · {text.completedBadge}</>}
              </strong>
              <span>
                {text.participantFollowRow
                  .replace('{checkins}', String(row.checkinCount))
                  .replace('{progress}', String(row.progress))}
                {row.sharedInterests.length > 0 && (
                  <> · {text.followShared.replace(
                    '{topics}',
                    row.sharedInterests.map(topicLabel).join(' · '))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch76-note">{text.participantFollowNote}</p>
    </section>
  );
}

export function MyMeetupMonthPanel() {
  const { copy, locale } = useLocale();
  const text = copy.batch76Tools;
  const [meetups, setMeetups] = useState<{
    id: string; title: string; communityId: string;
    communityName: string; startsAt: string;
    myStatus: string; hosting: boolean; seed: boolean;
  }[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const rsvps = await supabase.from('event_rsvps')
        .select('event_id,status')
        .eq('user_id', user.id)
        .limit(10000);
      if (cancelled || rsvps.error) return;
      const statusByEvent = new Map<string, string>();
      for (const row of (rsvps.data ?? []) as any[]) {
        statusByEvent.set(
          row.event_id as string, (row.status as string) ?? '');
      }
      const now = new Date();
      const since = new Date(
        now.getFullYear(), now.getMonth() - 1, 1).toISOString();
      const until = new Date(
        now.getFullYear(), now.getMonth() + 1, 1).toISOString();
      let query = await supabase.from('community_events')
        .select('id,community_id,title,starts_at,created_by,is_seed')
        .gte('starts_at', since)
        .lt('starts_at', until)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,title,starts_at,created_by')
          .gte('starts_at', since)
          .lt('starts_at', until)
          .limit(10000) as typeof query;
      }
      if (cancelled || query.error) return;
      const rows = ((query.data ?? []) as any[]).filter((row) =>
        statusByEvent.has(row.id as string)
        || row.created_by === user.id);
      const groupIds = [...new Set(
        rows.map((row) => row.community_id as string))];
      const nameById = new Map<string, string>();
      if (groupIds.length > 0) {
        const communities = await supabase.from('communities')
          .select('id,name').in('id', groupIds).limit(1000);
        if (!cancelled && !communities.error) {
          for (const row of (communities.data ?? []) as any[]) {
            nameById.set(row.id as string, (row.name as string) ?? '');
          }
        }
      }
      if (cancelled) return;
      setMeetups(rows.map((row) => ({
        id: row.id as string,
        title: (row.title as string) ?? '',
        communityId: row.community_id as string,
        communityName: nameById.get(row.community_id as string) ?? '',
        startsAt: row.starts_at as string,
        myStatus: statusByEvent.get(row.id as string) ?? '',
        hosting: row.created_by === user.id,
        seed: row.is_seed === true,
      })));
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMyMeetupMonth({ meetups }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  const dateLabel = (value: string) => new Intl.DateTimeFormat(
    locale === 'ko' ? 'ko-KR' : 'en-US',
    { month: 'short', day: 'numeric', weekday: 'short' },
  ).format(new Date(value));
  return (
    <section className="batch76-panel" aria-label={text.myMonthTitle}>
      <h4 className="batch76-title">{text.myMonthTitle}</h4>
      <p className="batch76-note">
        {text.myMonthSummary
          .replace('{going}', String(summary.going))
          .replace('{prior}', String(summary.priorGoing))
          .replace('{groups}', String(summary.groups))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.hosting > 0 && (
          <> · {text.myMonthHosting.replace(
            '{count}', String(summary.hosting))}</>
        )}
        {summary.priorHosting > 0 && (
          <> · {text.myMonthPriorHosting.replace(
            '{count}', String(summary.priorHosting))}</>
        )}
        {summary.waitlisted > 0 && (
          <> · {text.myMonthWait.replace(
            '{count}', String(summary.waitlisted))}</>
        )}
        {summary.weekend > 0 && (
          <> · {text.myMonthWeekend.replace(
            '{count}', String(summary.weekend))}</>
        )}
        {summary.activeDays > 0 && (
          <> · {text.myMonthDays.replace(
            '{count}', String(summary.activeDays))}</>
        )}
      </p>
      <ul className="batch76-lines">
        {summary.rows.map((row) => (
          <li key={row.id}>
            {dateLabel(row.startsAt)} · {row.title}
            {row.communityName && <> · {row.communityName}</>}
            {' · '}
            {row.status === 'hosting'
              ? text.myMonthRowHosting
              : row.status === 'waitlisted'
                ? text.myMonthRowWait : text.myMonthRowGoing}
          </li>
        ))}
        {summary.nextTitle && summary.nextStartsAt && (
          <li>{text.myMonthNext
            .replace('{date}', dateLabel(summary.nextStartsAt))
            .replace('{title}', summary.nextTitle)}</li>
        )}
      </ul>
      <p className="batch76-note">{text.myMonthNote}</p>
    </section>
  );
}
