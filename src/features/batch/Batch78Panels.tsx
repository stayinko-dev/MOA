import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { ParticipantProgress } from '../challenges/challengeTools';
import { regionOfLocation } from '../explore/exploreBrowse';
import type {
  Attendee, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeRegionTrend, summarizeBoardAuthorTrend,
  summarizeHomeMyMeetupMonth, summarizeMyGroupMonth,
  summarizeParticipantRegionTrend, summarizeRegionCategoryRank,
} from './batch78Tools';

/**
 * Batch unit 78 panels, six units, no migration:
 * 1. Home my meetups this month under review to-dos.
 * 2. Explore meetup region x category ranking under the
 *    challenge category trend.
 * 3. Attendee region trend under attendee region ranking.
 * 4. Board author trend under board authors.
 * 5. Participant region trend under participant region ranking.
 * 6. My group month under my challenge month.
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

export function HomeMyMeetupMonthPanel({
  meetups, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch78Tools;
  const summary = useMemo(() => summarizeHomeMyMeetupMonth({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  const dateLabel = (value: string) => new Intl.DateTimeFormat(
    locale === 'ko' ? 'ko-KR' : 'en-US',
    { month: 'short', day: 'numeric', weekday: 'short' },
  ).format(new Date(value));
  const statusLabel = (status: string) => status === 'hosting'
    ? text.homeMonthHosting
    : status === 'waitlisted' ? text.homeMonthWaitlisted
      : text.homeMonthGoing;
  return (
    <section className="batch78-panel" aria-label={text.homeMonthTitle}>
      <h4 className="batch78-title">{text.homeMonthTitle}</h4>
      <p className="batch78-note">
        {text.homeMonthSummary
          .replace('{meetups}', String(summary.meetupsMonth))
          .replace('{prior}', String(summary.priorMeetups))
          .replace('{groups}', String(summary.groups))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.upcoming > 0 && (
          <> · {text.homeMonthUpcoming.replace(
            '{count}', String(summary.upcoming))}</>
        )}
        {summary.past > 0 && (
          <> · {text.homeMonthPast.replace(
            '{count}', String(summary.past))}</>
        )}
        {summary.weekend > 0 && (
          <> · {text.homeMonthWeekend.replace(
            '{count}', String(summary.weekend))}</>
        )}
      </p>
      <ul className="batch78-rows">
        {summary.rows.map((row) => (
          <li key={row.id} className="batch78-row-card">
            <strong>
              {row.title}
              {' · '}{statusLabel(row.status)}
            </strong>
            <span>
              {dateLabel(row.startsAt)}
              {row.communityName && <> · {row.communityName}</>}
              {row.topic && <> · {topicLabel(row.topic)}</>}
              {row.goingCount > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.goingCount))}</>
              )}
            </span>
            {onOpenMeetup && (
              <span className="batch78-actions">
                <button type="button" className="batch78-action"
                  onClick={() => onOpenMeetup(row.id)}>
                  {text.openMeetup}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch78-note">{text.homeMonthNote}</p>
    </section>
  );
}

export function RegionCategoryRankPanel({
  meetups, topicLabel, onPickRegion, onPickTopic, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickRegion?: (region: string) => void;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch78Tools;
  const summary = useMemo(() => summarizeRegionCategoryRank({
    meetups: (meetups ?? []).map((meetup) => ({
      ...meetup,
      region: regionOfLocation(meetup.location),
    })),
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch78-panel"
      aria-label={text.regionCategoryTitle}>
      <h4 className="batch78-title">{text.regionCategoryTitle}</h4>
      <p className="batch78-note">
        {text.regionCategorySummary
          .replace('{meetups}', String(summary.meetups))
          .replace('{pairs}', String(summary.pairs))
          .replace('{regions}', String(summary.regions))
          .replace('{topics}', String(summary.topics))}
        {summary.demand > 0 && (
          <> · {text.regionCategoryDemand.replace(
            '{count}', String(summary.demand))}</>
        )}
        {summary.unplaced > 0 && (
          <> · {text.regionCategoryUnplaced.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch78-rows">
        {summary.rows.map((row, index) => (
          <li key={`${row.region}-${row.topic}`}
            className="batch78-row-card">
            <strong>
              {index + 1}. {row.region} · {topicLabel(row.topic)}
              {' · '}{row.sharePercent}%
            </strong>
            <span>
              {text.regionCategoryRow
                .replace('{meetups}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{waitlisted}', String(row.waitlisted))}
              {row.free > 0 && (
                <> · {text.regionCategoryFree.replace(
                  '{count}', String(row.free))}</>
              )}
              {row.next7d > 0 && (
                <> · {text.regionCategoryNext7d.replace(
                  '{count}', String(row.next7d))}</>
              )}
            </span>
            <span className="batch78-actions">
              {onPickRegion && (
                <button type="button" className="batch78-action"
                  onClick={() => onPickRegion(row.region)}>
                  {text.openRegion}
                </button>
              )}
              {onPickTopic && (
                <button type="button" className="batch78-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {text.openTopic}
                </button>
              )}
              {onOpenMeetup && row.representativeId && (
                <button type="button" className="batch78-action"
                  onClick={() => onOpenMeetup(row.representativeId)}>
                  {row.representativeTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch78-note">{text.regionCategoryNote}</p>
    </section>
  );
}

export function AttendeeRegionTrendPanel({
  meetupId, attendees,
}: {
  meetupId: string;
  attendees: Attendee[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch78Tools;
  const [myId, setMyId] = useState<string | null>(null);
  const [rsvpDates, setRsvpDates] = useState<
    { userId: string; createdAt: string }[] | null>(null);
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
  const cities = useDeclaredCities(
    (attendees ?? []).map((attendee) => attendee.userId), myId);
  const summary = useMemo(() => summarizeAttendeeRegionTrend({
    attendees: (attendees ?? []).map((attendee) => ({
      userId: attendee.userId,
      city: cities?.get(attendee.userId) ?? '',
      mine: attendee.userId === myId,
    })),
    rsvpDates: rsvpDates ?? [],
  }), [attendees, cities, myId, rsvpDates]);
  if (attendees === null || cities === null || rsvpDates === null
    || summary.quiet) return null;
  return (
    <section className="batch78-panel"
      aria-label={text.attendeeRegionTrendTitle}>
      <h4 className="batch78-title">{text.attendeeRegionTrendTitle}</h4>
      <p className="batch78-note">
        {text.attendeeRegionTrendSummary
          .replace('{recent}', String(summary.recentAttendees))
          .replace('{earlier}', String(summary.earlierAttendees))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownDate > 0 && (
          <> · {text.unknownDate.replace(
            '{count}', String(summary.unknownDate))}</>
        )}
      </p>
      <ul className="batch78-rows">
        {summary.rows.map((row, index) => (
          <li key={row.city} className="batch78-row-card">
            <strong>
              {index + 1}. {row.city}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.attendeeRegionTrendRow
                .replace('{recent}', String(row.recent))
                .replace('{recentShare}', String(row.recentSharePercent))
                .replace('{earlier}', String(row.earlier))
                .replace(
                  '{earlierShare}', String(row.earlierSharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch78-note">{text.attendeeRegionTrendNote}</p>
    </section>
  );
}

export function BoardAuthorTrendPanel({
  posts, onOpenPost, onOpenMember,
}: {
  posts: CommunityPost[] | null;
  onOpenPost?: (postId: string) => void;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch78Tools;
  const summary = useMemo(
    () => summarizeBoardAuthorTrend({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch78-panel"
      aria-label={text.boardAuthorTrendTitle}>
      <h4 className="batch78-title">{text.boardAuthorTrendTitle}</h4>
      <p className="batch78-note">
        {text.boardAuthorTrendSummary
          .replace('{posts}', String(summary.posts28d))
          .replace('{prior}', String(summary.priorPosts28d))
          .replace('{authors}', String(summary.authors28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.newAuthors28d > 0 && (
          <> · {text.boardAuthorTrendNew.replace(
            '{count}', String(summary.newAuthors28d))}</>
        )}
        {summary.returningAuthors28d > 0 && (
          <> · {text.boardAuthorTrendReturning.replace(
            '{count}', String(summary.returningAuthors28d))}</>
        )}
        {summary.topAuthorSharePercent > 0 && (
          <> · {text.boardAuthorTrendTopShare.replace(
            '{share}', String(summary.topAuthorSharePercent))}</>
        )}
        {summary.announcements28d > 0 && (
          <> · {text.boardAuthorTrendAnnouncements.replace(
            '{count}', String(summary.announcements28d))}</>
        )}
      </p>
      <ul className="batch78-rows">
        {summary.rows.map((row, index) => (
          <li key={row.userId} className="batch78-row-card">
            <strong>
              {index + 1}. {row.displayName || text.unnamedAuthor}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.mineBadge}</>}
            </strong>
            <span>
              {text.boardAuthorTrendRow
                .replace('{posts}', String(row.posts28d))
                .replace('{prior}', String(row.priorPosts28d))
                .replace('{categories}', String(row.categories))}
              {row.photoPosts28d > 0 && (
                <> · {text.boardAuthorTrendPhotos.replace(
                  '{count}', String(row.photoPosts28d))}</>
              )}
            </span>
            <span className="batch78-actions">
              {onOpenMember && (
                <button type="button" className="batch78-action"
                  onClick={() => onOpenMember(row.userId)}>
                  {text.openAuthor}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch78-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <ul className="batch78-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.boardAuthorTrendWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{posts}', String(week.posts))
              .replace('{authors}', String(week.authors))}
          </li>
        ))}
      </ul>
      <p className="batch78-note">{text.boardAuthorTrendNote}</p>
    </section>
  );
}

export function ParticipantRegionTrendPanel({
  participants, checkins,
}: {
  participants: ParticipantProgress[] | null;
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch78Tools;
  const myId = (participants ?? []).find((p) => p.mine)?.userId ?? null;
  const cities = useDeclaredCities(
    (participants ?? []).map((p) => p.userId), myId);
  const summary = useMemo(() => summarizeParticipantRegionTrend({
    participants: participants ?? [],
    cities: cities ? Object.fromEntries(cities) : {},
    checkins: checkins ?? [],
  }), [participants, cities, checkins]);
  if (participants === null || checkins === null || cities === null
    || summary.quiet) return null;
  return (
    <section className="batch78-panel"
      aria-label={text.participantRegionTrendTitle}>
      <h4 className="batch78-title">
        {text.participantRegionTrendTitle}
      </h4>
      <p className="batch78-note">
        {text.participantRegionTrendSummary
          .replace('{recent}', String(summary.checkinsRecent))
          .replace('{prior}', String(summary.checkinsPrior))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch78-rows">
        {summary.rows.map((row, index) => (
          <li key={row.city} className="batch78-row-card">
            <strong>
              {index + 1}. {row.city}
              {' · '}{directionLabel(text, row.direction)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.participantRegionTrendRow
                .replace('{participants}', String(row.participants))
                .replace('{recent}', String(row.checkinsRecent))
                .replace('{prior}', String(row.checkinsPrior))
                .replace('{active}', String(row.activeRecent))
                .replace('{progress}', String(row.averageProgress))}
              {row.completed > 0 && (
                <> · {text.participantRegionTrendCompleted.replace(
                  '{count}', String(row.completed))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch78-note">{text.participantRegionTrendNote}</p>
    </section>
  );
}

export function MyGroupMonthPanel({
  topicLabel,
}: {
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch78Tools;
  const [data, setData] = useState<{
    groups: {
      id: string; name: string; topic: string;
      status: string; seed: boolean;
    }[];
    meetups: {
      id: string; communityId: string; startsAt: string;
      myStatus: string; hosting: boolean; seed: boolean;
    }[];
    boardPosts: {
      id: string; communityId: string; createdAt: string;
      kind: string; mine: boolean;
    }[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const memberships = await supabase.from('community_members')
          .select('community_id,status')
          .eq('user_id', user.id)
          .eq('status', 'active')
          .limit(10000);
        if (cancelled || memberships.error) return;
        const groupIds = [...new Set(
          ((memberships.data ?? []) as any[])
            .map((row) => row.community_id as string)
            .filter(Boolean))];
        if (groupIds.length === 0) {
          setData({ groups: [], meetups: [], boardPosts: [] });
          return;
        }
        let groupQuery = await supabase.from('communities')
          .select('id,name,topic,status,is_seed')
          .in('id', groupIds)
          .limit(10000);
        if (groupQuery.error) {
          groupQuery = await supabase.from('communities')
            .select('id,name,topic,status')
            .in('id', groupIds)
            .limit(10000) as typeof groupQuery;
        }
        if (cancelled || groupQuery.error) return;
        const now = new Date();
        const since = new Date(
          now.getFullYear(), now.getMonth() - 1, 1).toISOString();
        const until = new Date(
          now.getFullYear(), now.getMonth() + 1, 1).toISOString();
        let eventQuery = await supabase.from('community_events')
          .select('id,community_id,starts_at,created_by,is_seed')
          .in('community_id', groupIds)
          .gte('starts_at', since)
          .lt('starts_at', until)
          .limit(10000);
        if (eventQuery.error) {
          eventQuery = await supabase.from('community_events')
            .select('id,community_id,starts_at,created_by')
            .in('community_id', groupIds)
            .gte('starts_at', since)
            .lt('starts_at', until)
            .limit(10000) as typeof eventQuery;
        }
        if (cancelled || eventQuery.error) return;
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
        let postQuery = await supabase.from('community_posts')
          .select('id,community_id,user_id,created_at,kind')
          .in('community_id', groupIds)
          .gte('created_at', since)
          .lt('created_at', until)
          .limit(10000);
        if (postQuery.error) {
          postQuery = await supabase.from('community_posts')
            .select('id,community_id,user_id,created_at')
            .in('community_id', groupIds)
            .gte('created_at', since)
            .lt('created_at', until)
            .limit(10000) as typeof postQuery;
        }
        if (cancelled || postQuery.error) return;
        setData({
          groups: ((groupQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            name: (row.name as string) ?? '',
            topic: (row.topic as string) ?? '',
            status: (row.status as string) ?? '',
            seed: row.is_seed === true
              || /^\[(Sample|샘플)\]/.test((row.name as string) ?? ''),
          })),
          meetups: ((eventQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            communityId: row.community_id as string,
            startsAt: (row.starts_at as string) ?? '',
            myStatus: statusByEvent.get(row.id as string) ?? '',
            hosting: row.created_by === user.id,
            seed: row.is_seed === true,
          })),
          boardPosts: ((postQuery.data ?? []) as any[]).map((row) => ({
            id: row.id as string,
            communityId: row.community_id as string,
            createdAt: (row.created_at as string) ?? '',
            kind: (row.kind as string) ?? '',
            mine: row.user_id === user.id,
          })),
        });
      } catch {
        // My group rows unreadable: show nothing rather than a
        // month summary built on missing rows.
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMyGroupMonth({
    groups: data?.groups ?? null,
    meetups: data?.meetups ?? null,
    boardPosts: data?.boardPosts ?? null,
  }), [data]);
  if (data === null || summary.quiet) return null;
  return (
    <section className="batch78-panel"
      aria-label={text.myGroupMonthTitle}>
      <h4 className="batch78-title">{text.myGroupMonthTitle}</h4>
      <p className="batch78-note">
        {text.myGroupMonthSummary
          .replace('{groups}', String(summary.groups))
          .replace('{active}', String(summary.activeGroups))
          .replace('{meetups}', String(summary.meetupsMonth))
          .replace('{posts}', String(summary.boardPostsMonth))}
        {' · '}{directionLabel(text, summary.direction)}
        {(summary.priorMeetups > 0 || summary.priorBoardPosts > 0) && (
          <> · {text.myGroupMonthPrior
            .replace('{meetups}', String(summary.priorMeetups))
            .replace('{posts}', String(summary.priorBoardPosts))}</>
        )}
        {summary.myMeetupsMonth > 0 && (
          <> · {text.myGroupMonthMineMeetups.replace(
            '{count}', String(summary.myMeetupsMonth))}</>
        )}
        {summary.myBoardPostsMonth > 0 && (
          <> · {text.myGroupMonthMinePosts.replace(
            '{count}', String(summary.myBoardPostsMonth))}</>
        )}
      </p>
      <ul className="batch78-lines">
        {summary.rows.map((row) => (
          <li key={row.id}>
            {row.name}
            {row.topic && <> · {topicLabel(row.topic)}</>}
            {' · '}{text.myGroupMonthRow
              .replace('{meetups}', String(row.meetupsMonth))
              .replace('{posts}', String(row.boardPostsMonth))}
            {row.myMeetupsMonth > 0 && (
              <> · {text.myGroupMonthMineMeetups.replace(
                '{count}', String(row.myMeetupsMonth))}</>
            )}
            {row.myBoardPostsMonth > 0 && (
              <> · {text.myGroupMonthMinePosts.replace(
                '{count}', String(row.myBoardPostsMonth))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch78-note">{text.myGroupMonthNote}</p>
    </section>
  );
}
