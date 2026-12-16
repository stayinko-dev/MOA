import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type {
  Attendee, CommunityPost, Group, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeRegionMatch, summarizeBoardReviews,
  summarizeGroupActivityRank, summarizeMeetupReasonBoost,
  summarizeMyGroupMeetups, summarizeStreakHighlights,
  type MeetupReason, type MyGroupMeetups,
} from './batch66Tools';

/**
 * Batch unit 66 panels, six units, no migration:
 * 1. Home recommended-meetup reasons under weekend curation.
 * 2. Explore group activity ranking under groups by category.
 * 3. Meetup attendee region matching in the attendee section.
 * 4. Group board reviews under board questions.
 * 5. Challenge streak highlights under participant interests.
 * 6. My group meetups under my group activity.
 */

export function MeetupReasonBoostPanel({
  meetups, interests, city, activityWeights, topicLabel,
  onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  interests: string[];
  city: string;
  activityWeights: Map<string, number>;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetup: Meetup) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch66Tools;
  const summary = useMemo(() => summarizeMeetupReasonBoost({
    meetups: meetups ?? [],
    interests,
    city,
    activityWeights: Object.fromEntries(activityWeights),
  }), [meetups, interests, city, activityWeights]);
  if (meetups === null || summary.quiet) return null;
  const byId = new Map(meetups.map((meetup) => [meetup.id, meetup]));
  const reasonLabel = (reason: MeetupReason): string => {
    switch (reason.kind) {
      case 'interest':
        return text.reasonInterest.replace(
          '{topic}', topicLabel(reason.topic));
      case 'activity':
        return text.reasonActivity.replace(
          '{topic}', topicLabel(reason.topic));
      case 'sameRegion':
        return text.reasonSameRegion;
      case 'soon':
        return reason.days <= 0
          ? text.reasonToday
          : text.reasonSoon.replace('{days}', String(reason.days));
      case 'free':
        return text.reasonFree;
      case 'seats':
        return text.reasonSeats.replace(
          '{count}', String(reason.seatsLeft ?? 0));
      case 'popular':
        return text.reasonPopular.replace(
          '{count}', String(reason.going));
      case 'member':
        return text.reasonMember;
      case 'openJoin':
        return text.reasonOpenJoin;
    }
  };
  return (
    <section className="batch66-panel" aria-label={text.reasonTitle}>
      <h4 className="batch66-title">{text.reasonTitle}</h4>
      <p className="batch66-note">
        {text.reasonSummary.replace(
          '{count}', String(summary.candidates))}
        {summary.withInterest > 0 && (
          <> · {text.reasonWithInterest.replace(
            '{count}', String(summary.withInterest))}</>
        )}
        {summary.withRegion > 0 && (
          <> · {text.reasonWithRegion.replace(
            '{count}', String(summary.withRegion))}</>
        )}
        {summary.soon > 0 && (
          <> · {text.reasonSoonCount.replace(
            '{count}', String(summary.soon))}</>
        )}
        {summary.free > 0 && (
          <> · {text.reasonFreeCount.replace(
            '{count}', String(summary.free))}</>
        )}
      </p>
      <ul className="batch66-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch66-row-button"
              onClick={() => {
                const meetup = byId.get(row.id);
                if (meetup) onOpenMeetup(meetup);
              }}>
              <strong>{row.title}</strong>
              <span>
                {topicLabel(row.topic)}
                {' · '}{formatDateTime(row.startsAt, locale)}
              </span>
              <span>{row.reasons.map(reasonLabel).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch66-note">{text.reasonNote}</p>
    </section>
  );
}

export function GroupActivityRankPanel({
  groups, topicLabel, onOpenGroup,
}: {
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onOpenGroup: (groupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch66Tools;
  const summary = useMemo(() => summarizeGroupActivityRank({
    groups: groups ?? [],
  }), [groups]);
  if (groups === null || summary.quiet) return null;
  return (
    <section className="batch66-panel" aria-label={text.rankTitle}>
      <h4 className="batch66-title">{text.rankTitle}</h4>
      <p className="batch66-note">
        {text.rankSummary
          .replace('{groups}', String(summary.groups))
          .replace('{active}', String(summary.activeGroups))}
        {summary.upcoming > 0 && (
          <> · {text.rankUpcoming.replace(
            '{count}', String(summary.upcoming))}</>
        )}
      </p>
      <ul className="batch66-rows">
        {summary.rows.map((row, index) => (
          <li key={row.id}>
            <button type="button" className="batch66-row-button"
              onClick={() => onOpenGroup(row.id)}>
              <strong>
                {index + 1}. {row.name}
                {row.joined && <> · {text.rankJoinedBadge}</>}
                {row.new30d && <> · {text.rankNewBadge}</>}
              </strong>
              <span>
                {topicLabel(row.topic)}
                {' · '}{text.rankRow
                  .replace('{upcoming}', String(row.upcoming))
                  .replace('{past}', String(row.past))}
                {row.membersKnown !== null && (
                  <> · {text.rankRowMembers.replace(
                    '{count}', String(row.membersKnown))}</>
                )}
                {row.openJoin && <> · {text.rankOpenBadge}</>}
              </span>
              {row.nextStartsAt && (
                <span>{text.rankNext.replace(
                  '{when}', formatDateTime(row.nextStartsAt, locale))}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch66-note">{text.rankNote}</p>
    </section>
  );
}

export function AttendeeRegionMatchPanel({
  attendees, meetupLocation, myInterests, topicLabel, onOpenMember,
}: {
  attendees: Attendee[] | null;
  meetupLocation: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch66Tools;
  const [cities, setCities] = useState<Map<string, string> | null>(null);
  const [myCity, setMyCity] = useState('');
  const [myId, setMyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !attendees || attendees.length === 0) return;
      const ids = [...new Set(attendees.map((a) => a.userId))];
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled) return;
      const mineId = user?.id ?? null;
      let query = await supabase.from('profiles')
        .select('id,city,visibility').in('id', ids).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', ids).limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map = new Map<string, string>();
      for (const row of (query.data ?? []) as any[]) {
        // A private profile's city stays unknown to others;
        // my own row still counts for myself.
        if (row.visibility === 'private' && row.id !== mineId) continue;
        map.set(row.id as string, (row.city as string | null) ?? '');
      }
      setCities(map);
      setMyId(mineId);
      if (mineId && map.has(mineId)) {
        setMyCity(map.get(mineId) ?? '');
      } else if (mineId) {
        const { data } = await supabase.from('profiles')
          .select('city').eq('id', mineId).maybeSingle();
        if (!cancelled) {
          setMyCity((data?.city as string | undefined) ?? '');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [attendees]);

  const summary = useMemo(() => summarizeAttendeeRegionMatch({
    attendees: (attendees ?? []).map((attendee) => ({
      userId: attendee.userId,
      displayName: attendee.displayName || attendee.username,
      city: cities?.get(attendee.userId) ?? '',
      interests: attendee.interests,
      mine: attendee.userId === myId,
    })),
    myCity,
    meetupLocation,
    myInterests,
  }), [attendees, cities, myCity, myId, meetupLocation, myInterests]);
  if (attendees === null || cities === null || summary.quiet) return null;
  return (
    <section className="batch66-panel" aria-label={text.matchTitle}>
      <h4 className="batch66-title">{text.matchTitle}</h4>
      <p className="batch66-note">
        {text.matchSummary
          .replace('{matched}', String(summary.matched))
          .replace('{attendees}', String(summary.attendees))}
        {summary.sameCity > 0 && (
          <> · {text.matchSameCity.replace(
            '{count}', String(summary.sameCity))}</>
        )}
        {summary.meetupRegion > 0 && (
          <> · {text.matchMeetupRegion.replace(
            '{count}', String(summary.meetupRegion))}</>
        )}
        {summary.unknownCity > 0 && (
          <> · {text.matchUnknown.replace(
            '{count}', String(summary.unknownCity))}</>
        )}
      </p>
      <ul className="batch66-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch66-row-card">
            <strong>
              {row.displayName || text.matchUnknownName}
              {' · '}{row.city}
              {row.sameCity && <> · {text.matchSameBadge}</>}
              {row.meetupRegion && <> · {text.matchRegionBadge}</>}
            </strong>
            {row.sharedInterests.length > 0 && (
              <span>{text.matchShared.replace(
                '{topics}',
                row.sharedInterests.map(topicLabel).join(' · '))}</span>
            )}
            {onOpenMember && (
              <span className="batch66-actions">
                <button type="button" className="batch66-action"
                  onClick={() => onOpenMember(row.userId)}>
                  {text.matchProfile}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch66-note">{text.matchNote}</p>
    </section>
  );
}

export function BoardReviewsPanel({
  posts, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  onOpenPost: (postId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch66Tools;
  const summary = useMemo(() => summarizeBoardReviews({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch66-panel" aria-label={text.reviewsTitle}>
      <h4 className="batch66-title">{text.reviewsTitle}</h4>
      <p className="batch66-note">
        {text.reviewsSummary
          .replace('{reviews}', String(summary.reviews))
          .replace('{authors}', String(summary.authors))}
        {summary.last30d > 0 && (
          <> · {text.reviewsLast30.replace(
            '{count}', String(summary.last30d))}</>
        )}
        {summary.withPhoto > 0 && (
          <> · {text.reviewsWithPhoto.replace(
            '{count}', String(summary.withPhoto))}</>
        )}
        {summary.detailed > 0 && (
          <> · {text.reviewsDetailed.replace(
            '{count}', String(summary.detailed))}</>
        )}
        {summary.mine > 0 && (
          <> · {text.reviewsMine.replace(
            '{count}', String(summary.mine))}</>
        )}
      </p>
      <ul className="batch66-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch66-row-button"
              onClick={() => onOpenPost(row.id)}>
              <strong>
                {row.displayName || text.reviewsUnknownName}
                {row.mine && <> · {text.reviewsMineBadge}</>}
                {row.hasPhoto && <> · {text.reviewsPhotoBadge}</>}
              </strong>
              <span>{formatDateTime(row.createdAt, locale)}</span>
              {row.excerpt && <span>{row.excerpt}</span>}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch66-note">{text.reviewsNote}</p>
    </section>
  );
}

export function StreakHighlightsPanel({
  checkins, participants,
}: {
  checkins: ChallengeCheckin[] | null;
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch66Tools;
  const summary = useMemo(() => summarizeStreakHighlights({
    checkins: checkins ?? [],
    participants: participants ?? [],
  }), [checkins, participants]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch66-panel" aria-label={text.streakTitle}>
      <h4 className="batch66-title">{text.streakTitle}</h4>
      <p className="batch66-note">
        {text.streakSummary
          .replace('{members}', String(summary.members))
          .replace('{longest}', String(summary.longest))}
        {summary.withStreak3Plus > 0 && (
          <> · {text.streak3Plus.replace(
            '{count}', String(summary.withStreak3Plus))}</>
        )}
        {summary.checkedToday > 0 && (
          <> · {text.streakToday.replace(
            '{count}', String(summary.checkedToday))}</>
        )}
        {summary.myLongest > 0 && (
          <> · {text.streakMine
            .replace('{current}', String(summary.myCurrent))
            .replace('{longest}', String(summary.myLongest))}</>
        )}
      </p>
      <ul className="batch66-lines">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            {text.streakRow
              .replace('{name}', row.displayName || text.streakUnknownName)
              .replace('{longest}', String(row.longest))
              .replace('{days}', String(row.checkinDays))}
            {row.current > 0 && (
              <> · {text.streakRowCurrent.replace(
                '{count}', String(row.current))}</>
            )}
            {row.mine && <> · {text.streakMineBadge}</>}
          </li>
        ))}
      </ul>
      <p className="batch66-note">{text.streakNote}</p>
    </section>
  );
}

export function MyGroupMeetupsPanel() {
  const { copy, locale } = useLocale();
  const text = copy.batch66Tools;
  const [summary, setSummary] = useState<MyGroupMeetups | null>(null);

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
      const groupIds = [...new Set(
        rows.map((row) => row.community_id as string))];
      if (groupIds.length === 0) {
        setSummary(summarizeMyGroupMeetups({ groups: [], meetups: [] }));
        return;
      }
      const [communities, events, rsvps] = await Promise.all([
        supabase.from('communities').select('id,name')
          .in('id', groupIds).limit(1000),
        (async () => {
          let query = await supabase.from('community_events')
            .select('id,community_id,title,starts_at,created_by,is_seed')
            .in('community_id', groupIds)
            .gte('starts_at', new Date().toISOString()).limit(10000);
          if (query.error) {
            query = await supabase.from('community_events')
              .select('id,community_id,title,starts_at,created_by')
              .in('community_id', groupIds)
              .gte('starts_at', new Date().toISOString())
              .limit(10000) as typeof query;
          }
          return query;
        })(),
        supabase.from('event_rsvps').select('event_id,status')
          .eq('user_id', user.id).limit(10000),
      ]);
      if (cancelled || communities.error || events.error) return;
      const nameById = new Map(((communities.data ?? []) as any[]).map(
        (row) => [row.id as string, (row.name as string) ?? '']));
      const statusByEvent = new Map<string, string>();
      if (!rsvps.error) {
        for (const row of ((rsvps.data ?? []) as any[])) {
          statusByEvent.set(
            row.event_id as string, (row.status as string) ?? '');
        }
      }
      setSummary(summarizeMyGroupMeetups({
        groups: rows.map((row) => ({
          id: row.community_id as string,
          name: nameById.get(row.community_id as string) ?? '',
          role: (row.role as string) ?? '',
          status: (row.status as string) ?? '',
        })),
        meetups: ((events.data ?? []) as any[]).map((row) => ({
          id: row.id as string,
          communityId: row.community_id as string,
          title: (row.title as string) ?? '',
          startsAt: row.starts_at as string,
          myStatus: statusByEvent.get(row.id as string) ?? '',
          hosting: row.created_by === user.id,
          seed: row.is_seed === true,
        })),
      }));
    })();
    return () => { cancelled = true; };
  }, []);

  if (summary === null || summary.quiet) return null;
  return (
    <section className="batch66-panel" aria-label={text.myMeetupsTitle}>
      <h4 className="batch66-title">{text.myMeetupsTitle}</h4>
      <p className="batch66-note">
        {text.myMeetupsSummary
          .replace('{groups}', String(summary.groups))
          .replace('{upcoming}', String(summary.upcoming30d))}
        {summary.next7d > 0 && (
          <> · {text.myMeetupsNext7.replace(
            '{count}', String(summary.next7d))}</>
        )}
        {summary.myGoing > 0 && (
          <> · {text.myMeetupsGoing.replace(
            '{count}', String(summary.myGoing))}</>
        )}
        {summary.myWaitlisted > 0 && (
          <> · {text.myMeetupsWaitlisted.replace(
            '{count}', String(summary.myWaitlisted))}</>
        )}
        {summary.hosting > 0 && (
          <> · {text.myMeetupsHosting.replace(
            '{count}', String(summary.hosting))}</>
        )}
        {summary.quietGroups > 0 && (
          <> · {text.myMeetupsQuietGroups.replace(
            '{count}', String(summary.quietGroups))}</>
        )}
      </p>
      {summary.nextMeetup && (
        <p className="batch66-note">
          {text.myMeetupsNext
            .replace('{title}', summary.nextMeetup.title)
            .replace('{group}', summary.nextMeetup.groupName)
            .replace(
              '{when}',
              formatDateTime(summary.nextMeetup.startsAt, locale))}
        </p>
      )}
      <ul className="batch66-lines">
        {summary.rows.map((row) => (
          <li key={row.groupId}>
            {text.myMeetupsRow
              .replace('{group}', row.groupName)
              .replace('{upcoming}', String(row.upcoming))}
            {row.next7d > 0 && (
              <> · {text.myMeetupsRowNext7.replace(
                '{count}', String(row.next7d))}</>
            )}
            {row.myGoing > 0 && (
              <> · {text.myMeetupsRowGoing.replace(
                '{count}', String(row.myGoing))}</>
            )}
            {row.nextStartsAt && (
              <> · {formatDateTime(row.nextStartsAt, locale)}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch66-note">{text.myMeetupsNote}</p>
    </section>
  );
}
