import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type {
  Attendee, CommunityPost, Group,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeRegionRank, summarizeBoardCategoryTrend,
  summarizeGroupTopicRank, summarizeMyChallengeDeadlines,
  summarizeMyMeetupWeek, summarizeParticipantRegionRank,
} from './batch72Tools';

/**
 * Batch unit 72 panels, six units, no migration:
 * 1. My challenge deadlines under today's challenges.
 * 2. Explore group topic ranking under meetup categories.
 * 3. Attendee region ranking in the attendee section.
 * 4. Board category trend under member activity trend.
 * 5. Participant region ranking in the challenge detail.
 * 6. My meetup week summary under my follower week.
 */

/** Declared cities for the given members. A private profile's
 *  city stays unknown to others; my own row still counts. */
function useDeclaredCities(ids: string[], myId: string | null) {
  const [cities, setCities] = useState<Map<string, string> | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      const unique = [...new Set(key ? key.split(',') : [])];
      if (!supabase || unique.length === 0) return;
      let query = await supabase.from('profiles')
        .select('id,city,visibility').in('id', unique).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city').in('id', unique).limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map = new Map<string, string>();
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== myId) continue;
        map.set(row.id as string, (row.city as string | null) ?? '');
      }
      setCities(map);
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return cities;
}

export function MyChallengeDeadlinePanel({
  challenges, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch72Tools;
  const summary = useMemo(
    () => summarizeMyChallengeDeadlines({
      challenges: challenges ?? [],
    }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch72-panel" aria-label={text.deadlineTitle}>
      <h4 className="batch72-title">{text.deadlineTitle}</h4>
      <p className="batch72-note">
        {text.deadlineSummary
          .replace('{closing}', String(summary.closing))
          .replace('{progress}', String(summary.averageProgress))}
        {summary.endingToday > 0 && (
          <> · {text.deadlineToday.replace(
            '{count}', String(summary.endingToday))}</>
        )}
        {summary.endingTomorrow > 0 && (
          <> · {text.deadlineTomorrow.replace(
            '{count}', String(summary.endingTomorrow))}</>
        )}
        {summary.notCheckedToday > 0 && (
          <> · {text.deadlineOpen.replace(
            '{count}', String(summary.notCheckedToday))}</>
        )}
        {summary.streakAtRisk > 0 && (
          <> · {text.deadlineStreak.replace(
            '{count}', String(summary.streakAtRisk))}</>
        )}
      </p>
      <ul className="batch72-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch72-row-button"
              onClick={() => onOpenChallenge?.(row.id)}>
              <strong>
                {row.title}
                {row.topic && <> · {topicLabel(row.topic)}</>}
              </strong>
              <span>
                {row.daysLeft === 0
                  ? text.deadlineRowToday
                  : text.deadlineRowDays.replace(
                    '{days}', String(row.daysLeft))}
                {' · '}
                {text.deadlineRow
                  .replace('{progress}', String(row.progress))
                  .replace('{checkins}', String(row.checkinCount))
                  .replace('{total}', String(row.totalDays))
                  .replace('{participants}',
                    String(row.participantCount))}
                {' · '}
                {row.checkedInToday
                  ? text.deadlineRowDone : text.deadlineRowOpen}
                {row.streak > 0 && (
                  <> · {text.deadlineRowStreak.replace(
                    '{count}', String(row.streak))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch72-note">{text.deadlineNote}</p>
    </section>
  );
}

export function GroupTopicRankPanel({
  groups, topicLabel, onPickTopic, onOpenGroup,
}: {
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch72Tools;
  const summary = useMemo(
    () => summarizeGroupTopicRank({ groups: groups ?? [] }), [groups]);
  if (groups === null || summary.quiet) return null;
  return (
    <section className="batch72-panel" aria-label={text.groupTopicTitle}>
      <h4 className="batch72-title">{text.groupTopicTitle}</h4>
      <p className="batch72-note">
        {text.groupTopicSummary
          .replace('{groups}', String(summary.groups))
          .replace('{kinds}', String(summary.kinds))
          .replace('{upcoming}', String(summary.upcoming))}
        {summary.openJoin > 0 && (
          <> · {text.groupTopicOpen.replace(
            '{count}', String(summary.openJoin))}</>
        )}
      </p>
      <ul className="batch72-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch72-row-card">
            <strong>{index + 1}. {topicLabel(row.topic)}</strong>
            <span>
              {text.groupTopicRow
                .replace('{groups}', String(row.groups))
                .replace('{upcoming}', String(row.upcoming))
                .replace('{past}', String(row.past))}
              {row.memberKnownGroups > 0 && (
                <> · {text.groupTopicRowMembers
                  .replace('{members}', String(row.knownMembers))
                  .replace('{groups}', String(row.memberKnownGroups))}</>
              )}
              {row.openJoin > 0 && (
                <> · {text.groupTopicRowOpen.replace(
                  '{count}', String(row.openJoin))}</>
              )}
              {row.new30d > 0 && (
                <> · {text.groupTopicRowNew.replace(
                  '{count}', String(row.new30d))}</>
              )}
              {row.myGroups > 0 && (
                <> · {text.groupTopicRowMine.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span className="batch72-actions">
              {onPickTopic && (
                <button type="button" className="batch72-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenGroup && (
                <button type="button" className="batch72-action"
                  onClick={() => onOpenGroup(row.nextGroupId)}>
                  {row.nextGroupName}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch72-note">{text.groupTopicNote}</p>
    </section>
  );
}

export function AttendeeRegionRankPanel({
  attendees,
}: {
  attendees: Attendee[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch72Tools;
  const [myId, setMyId] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!cancelled) setMyId(user?.id ?? null);
    })();
    return () => { cancelled = true; };
  }, []);
  const cities = useDeclaredCities(
    (attendees ?? []).map((attendee) => attendee.userId), myId);
  const summary = useMemo(() => summarizeAttendeeRegionRank({
    attendees: (attendees ?? []).map((attendee) => ({
      userId: attendee.userId,
      city: cities?.get(attendee.userId) ?? '',
      interests: attendee.interests,
      mine: attendee.userId === myId,
    })),
    myCity: myId ? cities?.get(myId) ?? '' : '',
  }), [attendees, cities, myId]);
  if (attendees === null || cities === null || summary.quiet) return null;
  return (
    <section className="batch72-panel"
      aria-label={text.attendeeRegionTitle}>
      <h4 className="batch72-title">{text.attendeeRegionTitle}</h4>
      <p className="batch72-note">
        {text.attendeeRegionSummary
          .replace('{known}', String(summary.known))
          .replace('{attendees}', String(summary.attendees))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sameAsMe > 0 && (
          <> · {text.attendeeRegionSame.replace(
            '{count}', String(summary.sameAsMe))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.attendeeRegionUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch72-lines">
        {summary.rows.map((row, index) => (
          <li key={row.city}>
            {index + 1}. {row.city} ·{' '}
            {text.attendeeRegionRow
              .replace('{attendees}', String(row.attendees))
              .replace('{share}', String(row.sharePercent))
              .replace('{pairs}', String(row.pairs))
              .replace('{interests}', String(row.interestKinds))}
            {row.mine && <> · {text.attendeeRegionMine}</>}
          </li>
        ))}
      </ul>
      <p className="batch72-note">{text.attendeeRegionNote}</p>
    </section>
  );
}

export function BoardCategoryTrendPanel({
  posts, categoryLabel,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch72Tools;
  const summary = useMemo(
    () => summarizeBoardCategoryTrend({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  const direction = (value: string) => value === 'up'
    ? text.boardTrendUp
    : value === 'down' ? text.boardTrendDown
      : value === 'new' ? text.boardTrendNew
        : text.boardTrendFlat;
  return (
    <section className="batch72-panel" aria-label={text.boardTrendTitle}>
      <h4 className="batch72-title">{text.boardTrendTitle}</h4>
      <p className="batch72-note">
        {text.boardTrendSummary
          .replace('{posts}', String(summary.posts28d))
          .replace('{prior}', String(summary.postsPrior28d))
          .replace('{authors}', String(summary.authors28d))}
        {summary.announcements28d > 0 && (
          <> · {text.boardTrendAnnouncements.replace(
            '{count}', String(summary.announcements28d))}</>
        )}
      </p>
      <ul className="batch72-lines">
        {summary.rows.map((row, index) => (
          <li key={row.category}>
            {index + 1}. {categoryLabel(row.category)} ·{' '}
            {text.boardTrendRow
              .replace('{posts}', String(row.posts28d))
              .replace('{prior}', String(row.postsPrior28d))
              .replace('{authors}', String(row.authors28d))
              .replace('{share}', String(row.sharePercent))}
            {row.photo28d > 0 && (
              <> · {text.boardTrendRowPhoto.replace(
                '{count}', String(row.photo28d))}</>
            )}
            {' · '}{direction(row.direction)}
          </li>
        ))}
      </ul>
      <p className="batch72-note">{text.boardTrendNote}</p>
    </section>
  );
}

export function ParticipantRegionRankPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch72Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId ?? null;
  const cities = useDeclaredCities(
    (participants ?? []).map((p) => p.userId), myId);
  const summary = useMemo(() => summarizeParticipantRegionRank({
    participants: participants ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
    myCity: myId ? cities?.get(myId) ?? '' : '',
  }), [participants, cities, myId]);
  if (participants === null || cities === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch72-panel"
      aria-label={text.participantRegionTitle}>
      <h4 className="batch72-title">{text.participantRegionTitle}</h4>
      <p className="batch72-note">
        {text.participantRegionSummary
          .replace('{known}', String(summary.known))
          .replace('{participants}', String(summary.participants))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sameAsMe > 0 && (
          <> · {text.participantRegionSame.replace(
            '{count}', String(summary.sameAsMe))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.participantRegionUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch72-lines">
        {summary.rows.map((row, index) => (
          <li key={row.city}>
            {index + 1}. {row.city} ·{' '}
            {text.participantRegionRow
              .replace('{participants}', String(row.participants))
              .replace('{share}', String(row.sharePercent))
              .replace('{checkins}', String(row.checkins))
              .replace('{progress}', String(row.averageProgress))}
            {row.completed > 0 && (
              <> · {text.participantRegionRowDone.replace(
                '{count}', String(row.completed))}</>
            )}
            {row.mine && <> · {text.participantRegionMine}</>}
          </li>
        ))}
      </ul>
      <p className="batch72-note">{text.participantRegionNote}</p>
    </section>
  );
}

export function MyMeetupWeekPanel() {
  const { copy, locale } = useLocale();
  const text = copy.batch72Tools;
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
      const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const until = new Date(Date.now() + 8 * 86_400_000).toISOString();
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
    () => summarizeMyMeetupWeek({ meetups }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  const dateLabel = (value: string) => new Intl.DateTimeFormat(
    locale === 'ko' ? 'ko-KR' : 'en-US',
    { month: 'short', day: 'numeric', weekday: 'short' },
  ).format(new Date(value));
  return (
    <section className="batch72-panel" aria-label={text.myWeekTitle}>
      <h4 className="batch72-title">{text.myWeekTitle}</h4>
      <p className="batch72-note">
        {text.myWeekSummary
          .replace('{going}', String(summary.going7d))
          .replace('{prior}', String(summary.goingPrior7d))
          .replace('{groups}', String(summary.groups))}
        {summary.today > 0 && (
          <> · {text.myWeekToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.weekend > 0 && (
          <> · {text.myWeekWeekend.replace(
            '{count}', String(summary.weekend))}</>
        )}
        {summary.hosting7d > 0 && (
          <> · {text.myWeekHosting.replace(
            '{count}', String(summary.hosting7d))}</>
        )}
        {summary.waitlisted7d > 0 && (
          <> · {text.myWeekWait.replace(
            '{count}', String(summary.waitlisted7d))}</>
        )}
      </p>
      <ul className="batch72-lines">
        {summary.rows.map((row) => (
          <li key={row.id}>
            {dateLabel(row.startsAt)} · {row.title}
            {row.communityName && <> · {row.communityName}</>}
            {' · '}
            {row.hosting
              ? text.myWeekRowHosting
              : row.status === 'waitlisted'
                ? text.myWeekRowWait : text.myWeekRowGoing}
          </li>
        ))}
      </ul>
      <p className="batch72-note">{text.myWeekNote}</p>
    </section>
  );
}
