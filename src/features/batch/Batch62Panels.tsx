import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate, formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type {
  Attendee, CommunityMember, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeActivity, summarizeGroupMemberInterests,
  summarizeMyGroupActivity, summarizeNewMeetups,
  summarizeParticipantRegions, summarizeRecommendedChallenges,
  type MyGroupActivity,
} from './batch62Tools';

/**
 * Batch unit 62 panels, six units, no migration:
 * 1. Home recommended challenges under popular challenges.
 * 2. Explore new meetups under weekend challenges.
 * 3. Meetup attendee activity in the attendee section.
 * 4. Group member interests above the roster.
 * 5. Challenge participant regions under the ranking.
 * 6. My group activity above my post list.
 */

export function RecommendedChallengesPanel({
  challenges, interests, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  interests: string[];
  topicLabel: (topic: string) => string;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch62Tools;
  const summary = useMemo(() => summarizeRecommendedChallenges({
    challenges: challenges ?? [],
    interests,
  }), [challenges, interests]);
  if (challenges === null || summary.quiet) return null;
  const reasonLabel = {
    interest: text.recReasonInterest,
    popular: text.recReasonPopular,
    startingSoon: text.recReasonStartingSoon,
    running: text.recReasonRunning,
    short: text.recReasonShort,
  } as const;
  return (
    <section className="batch62-panel" aria-label={text.recTitle}>
      <h4 className="batch62-title">{text.recTitle}</h4>
      <p className="batch62-note">
        {text.recSummary.replace('{total}', String(summary.total))}
        {summary.interestMatches > 0 && (
          <> · {text.recInterest.replace(
            '{count}', String(summary.interestMatches))}</>
        )}
        {summary.startingSoon > 0 && (
          <> · {text.recStarting.replace(
            '{count}', String(summary.startingSoon))}</>
        )}
        {summary.running > 0 && (
          <> · {text.recRunning.replace(
            '{count}', String(summary.running))}</>
        )}
        {summary.participants > 0 && (
          <> · {text.recParticipants.replace(
            '{count}', String(summary.participants))}</>
        )}
      </p>
      <ul className="batch62-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch62-row-button"
              onClick={() => onOpenChallenge(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {row.topic ? `${topicLabel(row.topic)} · ` : ''}
                {formatDate(row.startsOn, locale)}
                {' – '}{formatDate(row.endsOn, locale)}
                {' · '}{text.recRowParticipants.replace(
                  '{count}', String(row.participantCount))}
              </span>
              {row.reasons.length > 0 && (
                <span>{row.reasons
                  .map((reason) => reasonLabel[reason]).join(' · ')}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch62-note">{text.recNote}</p>
    </section>
  );
}

export function NewMeetupsPanel({
  meetups, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch62Tools;
  const [createdAtById, setCreatedAtById] = useState<
    Record<string, string> | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !meetups || meetups.length === 0) return;
      const ids = meetups.filter((meetup) => !meetup.sample && !meetup.seed)
        .map((meetup) => meetup.id);
      if (ids.length === 0) return;
      const { data, error } = await supabase.from('community_events')
        .select('id,created_at')
        .in('id', ids)
        .limit(1000);
      if (cancelled || error) return;
      setCreatedAtById(Object.fromEntries((data ?? []).map(
        (row: any) => [row.id as string,
          (row.created_at as string | null) ?? ''])));
    })();
    return () => { cancelled = true; };
  }, [meetups]);

  const summary = useMemo(() => summarizeNewMeetups({
    meetups: meetups ?? [],
    createdAtById: createdAtById ?? {},
  }), [meetups, createdAtById]);
  if (meetups === null || createdAtById === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch62-panel" aria-label={text.newTitle}>
      <h4 className="batch62-title">{text.newTitle}</h4>
      <p className="batch62-note">
        {text.newSummary.replace('{total}', String(summary.total))}
        {summary.createdToday > 0 && (
          <> · {text.newToday.replace(
            '{count}', String(summary.createdToday))}</>
        )}
        {summary.free > 0 && (
          <> · {text.newFree.replace('{count}', String(summary.free))}</>
        )}
        {summary.going > 0 && (
          <> · {text.newGoing.replace('{count}', String(summary.going))}</>
        )}
        {summary.topics > 1 && (
          <> · {text.newTopics.replace(
            '{count}', String(summary.topics))}</>
        )}
      </p>
      <ul className="batch62-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch62-row-button"
              onClick={() => onOpenMeetup(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {row.topic ? `${topicLabel(row.topic)} · ` : ''}
                {formatDateTime(row.startsAt, locale)}
                {' · '}{text.newRowGoing.replace(
                  '{count}', String(row.goingCount))}
                {row.free ? ` · ${text.newFreeBadge}` : ''}
                {row.seatsLeft !== null && row.seatsLeft > 0
                  ? ` · ${text.newSeats.replace(
                    '{count}', String(row.seatsLeft))}` : ''}
                {row.rsvpedByMe ? ` · ${text.newJoinedBadge}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch62-note">{text.newNote}</p>
    </section>
  );
}

export function AttendeeActivityPanel({
  attendees, onOpenMember,
}: {
  attendees: Attendee[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch62Tools;
  const [activity, setActivity] = useState<{
    posts: { userId: string; createdAt: string }[];
    comments: { userId: string; createdAt: string }[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !attendees || attendees.length === 0) return;
      const ids = [...new Set(attendees.map((a) => a.userId))];
      const since = new Date(Date.now() - 90 * 86_400_000).toISOString();
      const [postRows, commentRows] = await Promise.all([
        supabase.from('posts').select('user_id,created_at')
          .in('user_id', ids).gte('created_at', since).limit(10000),
        supabase.from('comments').select('user_id,created_at')
          .in('user_id', ids).gte('created_at', since).limit(10000),
      ]);
      if (cancelled || postRows.error || commentRows.error) return;
      const mapRows = (rows: any[] | null) => (rows ?? []).map((row) => ({
        userId: row.user_id as string,
        createdAt: (row.created_at as string | null) ?? '',
      }));
      setActivity({
        posts: mapRows(postRows.data as any[] | null),
        comments: mapRows(commentRows.data as any[] | null),
      });
    })();
    return () => { cancelled = true; };
  }, [attendees]);

  const summary = useMemo(() => summarizeAttendeeActivity({
    attendees: attendees ?? [],
    posts: activity?.posts ?? [],
    comments: activity?.comments ?? [],
  }), [attendees, activity]);
  if (attendees === null || activity === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch62-panel" aria-label={text.activityTitle}>
      <h4 className="batch62-title">{text.activityTitle}</h4>
      <p className="batch62-note">
        {text.activitySummary
          .replace('{attendees}', String(summary.attendees))
          .replace('{active}', String(summary.active30d))}
        {summary.active7d > 0 && (
          <> · {text.activityWeek.replace(
            '{count}', String(summary.active7d))}</>
        )}
        {summary.posts30d > 0 && (
          <> · {text.activityPosts.replace(
            '{count}', String(summary.posts30d))}</>
        )}
        {summary.comments30d > 0 && (
          <> · {text.activityComments.replace(
            '{count}', String(summary.comments30d))}</>
        )}
        {summary.quietMembers > 0 && (
          <> · {text.activityQuiet.replace(
            '{count}', String(summary.quietMembers))}</>
        )}
      </p>
      <ul className="batch62-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch62-row-button"
              disabled={!onOpenMember}
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>{row.displayName}</strong>
              <span>{text.activityRow
                .replace('{posts}', String(row.posts30d))
                .replace('{comments}', String(row.comments30d))}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch62-note">{text.activityNote}</p>
    </section>
  );
}

export function GroupMemberInterestsPanel({
  members, myInterests, topicLabel,
}: {
  members: CommunityMember[] | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch62Tools;
  const summary = useMemo(() => summarizeGroupMemberInterests({
    members: members ?? [],
    myInterests,
  }), [members, myInterests]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch62-panel" aria-label={text.interestsTitle}>
      <h4 className="batch62-title">{text.interestsTitle}</h4>
      <p className="batch62-note">
        {text.interestsSummary
          .replace('{active}', String(summary.activeMembers))
          .replace('{members}', String(summary.membersWithInterests))}
        {summary.kinds > 1 && (
          <> · {text.interestsKinds.replace(
            '{count}', String(summary.kinds))}</>
        )}
        {summary.averageInterests > 0 && (
          <> · {text.interestsAverage.replace(
            '{count}', String(summary.averageInterests))}</>
        )}
        {summary.sharedWithMe > 0 && (
          <> · {text.interestsShared.replace(
            '{count}', String(summary.sharedWithMe))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.interestsTop.replace(
            '{share}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch62-lines">
        {summary.rows.map((row) => (
          <li key={row.interest}>
            {text.interestsRow
              .replace('{interest}', topicLabel(row.interest))
              .replace('{count}', String(row.members))
              .replace('{share}', String(row.sharePercent))}
          </li>
        ))}
      </ul>
      <p className="batch62-note">{text.interestsNote}</p>
    </section>
  );
}

export function ParticipantRegionsPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch62Tools;
  const [cities, setCities] = useState<Record<string, string> | null>(null);
  const [myCity, setMyCity] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !participants || participants.length === 0) return;
      const ids = [...new Set(participants.map((p) => p.userId))];
      const mineId = participants.find((p) => p.mine)?.userId;
      let query = await supabase.from('profiles')
        .select('id,city,visibility').in('id', ids).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', ids).limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map: Record<string, string> = {};
      for (const row of (query.data ?? []) as any[]) {
        // A private profile's city is not aggregated for others;
        // my own row still counts for myself.
        if (row.visibility === 'private' && row.id !== mineId) continue;
        map[row.id as string] = (row.city as string | null) ?? '';
      }
      setCities(map);
      if (mineId) setMyCity(map[mineId] ?? '');
    })();
    return () => { cancelled = true; };
  }, [participants]);

  const summary = useMemo(() => summarizeParticipantRegions({
    participants: participants ?? [],
    cities: cities ?? {},
    myCity,
  }), [participants, cities, myCity]);
  if (participants === null || cities === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch62-panel" aria-label={text.regionsTitle}>
      <h4 className="batch62-title">{text.regionsTitle}</h4>
      <p className="batch62-note">
        {text.regionsSummary
          .replace('{participants}', String(summary.participants))
          .replace('{known}', String(summary.known))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sameAsMe > 0 && (
          <> · {text.regionsSameAsMe.replace(
            '{count}', String(summary.sameAsMe))}</>
        )}
        {summary.sameRegionPairs > 0 && (
          <> · {text.regionsPairs.replace(
            '{count}', String(summary.sameRegionPairs))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.regionsUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch62-rows">
        {summary.rows.map((row) => (
          <li key={row.region} className="batch62-row-card">
            <strong>
              {row.region}
              {row.mine && <> · {text.regionsMine}</>}
            </strong>
            <span>
              {text.regionsRow
                .replace('{count}', String(row.participants))
                .replace('{share}', String(row.sharePercent))}
              {row.checkins > 0 && (
                <> · {text.regionsRowCheckins.replace(
                  '{count}', String(row.checkins))}</>
              )}
              {row.completed > 0 && (
                <> · {text.regionsRowCompleted.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch62-note">{text.regionsNote}</p>
    </section>
  );
}

export function MyGroupActivityPanel() {
  const { copy } = useLocale();
  const text = copy.batch62Tools;
  const [summary, setSummary] = useState<MyGroupActivity | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const memberships = await supabase.from('community_members')
        .select('community_id,role,status')
        .eq('user_id', user.id)
        .limit(1000);
      if (cancelled || memberships.error) return;
      const rows = (memberships.data ?? []) as any[];
      if (rows.length === 0) {
        setSummary(summarizeMyGroupActivity({ groups: [] }));
        return;
      }
      const groupIds = [...new Set(
        rows.map((row) => row.community_id as string))];
      const since30 = new Date(
        Date.now() - 30 * 86_400_000).toISOString();
      const [communities, events, rsvps, board] = await Promise.all([
        supabase.from('communities').select('id,name')
          .in('id', groupIds).limit(1000),
        supabase.from('community_events').select('id,community_id,starts_at')
          .in('community_id', groupIds)
          .gte('starts_at', new Date().toISOString()).limit(10000),
        supabase.from('event_rsvps').select('event_id,status')
          .eq('user_id', user.id).eq('status', 'going').limit(10000),
        supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .in('community_id', groupIds)
          .gte('created_at', since30).limit(10000),
      ]);
      if (cancelled || communities.error) return;
      const nameById = new Map(((communities.data ?? []) as any[]).map(
        (row) => [row.id as string, (row.name as string) ?? '']));
      const eventGroup = new Map<string, string>();
      const upcomingByGroup = new Map<string, number>();
      for (const row of ((events.data ?? []) as any[])) {
        eventGroup.set(row.id as string, row.community_id as string);
        upcomingByGroup.set(row.community_id as string,
          (upcomingByGroup.get(row.community_id as string) ?? 0) + 1);
      }
      const goingByGroup = new Map<string, number>();
      if (!rsvps.error) {
        for (const row of ((rsvps.data ?? []) as any[])) {
          const groupId = eventGroup.get(row.event_id as string);
          if (groupId) {
            goingByGroup.set(groupId, (goingByGroup.get(groupId) ?? 0) + 1);
          }
        }
      }
      const boardByGroup = new Map<string, number>();
      const myBoardByGroup = new Map<string, number>();
      if (!board.error) {
        for (const row of ((board.data ?? []) as any[])) {
          const groupId = row.community_id as string;
          boardByGroup.set(groupId, (boardByGroup.get(groupId) ?? 0) + 1);
          if (row.user_id === user.id) {
            myBoardByGroup.set(groupId,
              (myBoardByGroup.get(groupId) ?? 0) + 1);
          }
        }
      }
      setSummary(summarizeMyGroupActivity({
        groups: rows.map((row) => ({
          id: row.community_id as string,
          name: nameById.get(row.community_id as string) ?? '',
          role: (row.role as string) ?? '',
          status: (row.status as string) ?? '',
          upcomingMeetups:
            upcomingByGroup.get(row.community_id as string) ?? 0,
          myGoingUpcoming:
            goingByGroup.get(row.community_id as string) ?? 0,
          myBoardPosts30d:
            myBoardByGroup.get(row.community_id as string) ?? 0,
          boardPosts30d:
            boardByGroup.get(row.community_id as string) ?? 0,
        })),
      }));
    })();
    return () => { cancelled = true; };
  }, []);

  if (summary === null || summary.quiet) return null;
  return (
    <section className="batch62-panel" aria-label={text.myGroupsTitle}>
      <h4 className="batch62-title">{text.myGroupsTitle}</h4>
      <p className="batch62-note">
        {text.myGroupsSummary.replace(
          '{groups}', String(summary.activeGroups))}
        {summary.managerGroups > 0 && (
          <> · {text.myGroupsManagers.replace(
            '{count}', String(summary.managerGroups))}</>
        )}
        {summary.pendingGroups > 0 && (
          <> · {text.myGroupsPending.replace(
            '{count}', String(summary.pendingGroups))}</>
        )}
        {summary.upcomingMeetups > 0 && (
          <> · {text.myGroupsUpcoming.replace(
            '{count}', String(summary.upcomingMeetups))}</>
        )}
        {summary.myGoingUpcoming > 0 && (
          <> · {text.myGroupsGoing.replace(
            '{count}', String(summary.myGoingUpcoming))}</>
        )}
      </p>
      <ul className="batch62-lines">
        {(summary.boardPosts30d > 0 || summary.myBoardPosts30d > 0) && (
          <li>{text.myGroupsBoard
            .replace('{count}', String(summary.boardPosts30d))
            .replace('{mine}', String(summary.myBoardPosts30d))}</li>
        )}
        {summary.quietGroups > 0 && (
          <li>{text.myGroupsQuiet.replace(
            '{count}', String(summary.quietGroups))}</li>
        )}
      </ul>
      <ul className="batch62-rows">
        {summary.rows.map((row) => (
          <li key={row.id} className="batch62-row-card">
            <strong>
              {row.name}
              {(row.role === 'host' || row.role === 'moderator')
                && <> · {text.myGroupsManagerBadge}</>}
            </strong>
            <span>
              {text.myGroupsRow
                .replace('{upcoming}', String(row.upcomingMeetups))
                .replace('{board}', String(row.boardPosts30d))}
              {row.myGoingUpcoming > 0 && (
                <> · {text.myGroupsRowGoing.replace(
                  '{count}', String(row.myGoingUpcoming))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch62-note">{text.myGroupsNote}</p>
    </section>
  );
}
