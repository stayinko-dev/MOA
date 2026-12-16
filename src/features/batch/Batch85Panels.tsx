import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, CommunityPost, Group, Meetup,
} from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  summarizeAttendeeRegionRankTrend, summarizeCheckinPhotoRank,
  summarizeGroupTopicRegionTrend, summarizeMemberInterestRankTrend,
  summarizeMyCommentWeeklyTrend, summarizePhotoHashtagSummary,
  type MyCommentWeekLabel, type RankMovement, type TrendDirection,
} from './batch85Tools';

/**
 * Batch unit 85 panels, six units, no migration:
 * 1. Feed photo hashtags under photo topics.
 * 2. Explore group topic x region trend under the
 *    challenge category x region ranking.
 * 3. Attendee region rank trend under region trend.
 * 4. Member interest rank trend under interest trend.
 * 5. Check-in photo ranking under photo trend.
 * 6. My comment weekly trend under comment month.
 */

function directionLabel(
  text: { trendUp: string; trendDown: string; trendFlat: string;
    trendNew: string },
  direction: TrendDirection,
): string {
  return direction === 'up' ? text.trendUp
    : direction === 'down' ? text.trendDown
      : direction === 'new' ? text.trendNew : text.trendFlat;
}

function movementLabel(
  text: { rankUp: string; rankDown: string; rankSame: string;
    rankNew: string },
  movement: RankMovement,
  rank: number,
  priorRank: number | null,
): string {
  if (movement === 'new' || priorRank === null) return text.rankNew;
  if (movement === 'same') return text.rankSame;
  const diff = String(Math.abs(priorRank - rank));
  return movement === 'up'
    ? text.rankUp.replace('{count}', diff)
    : text.rankDown.replace('{count}', diff);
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

export function PhotoHashtagSummaryPanel({
  posts, onPickHashtag, onOpenPost,
}: {
  posts: FeedPost[] | null;
  onPickHashtag?: (tag: string) => void;
  onOpenPost?: (postId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch85Tools;
  const summary = useMemo(
    () => summarizePhotoHashtagSummary({ posts: posts ?? [] }),
    [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch85-panel"
      aria-label={text.photoHashtagTitle}>
      <h4 className="batch85-title">{text.photoHashtagTitle}</h4>
      <p className="batch85-note">
        {text.photoHashtagSummary
          .replace('{posts}', String(summary.taggedPhotoPosts))
          .replace('{photos}', String(summary.photos))
          .replace('{kinds}', String(summary.kinds))
          .replace('{authors}', String(summary.authors))}
        {summary.recent7d > 0 && (
          <> · {text.photoHashtagRecent.replace(
            '{count}', String(summary.recent7d))}</>
        )}
        {summary.untaggedPhotoPosts > 0 && (
          <> · {text.photoHashtagUntagged.replace(
            '{count}', String(summary.untaggedPhotoPosts))}</>
        )}
      </p>
      <ul className="batch85-rows">
        {summary.rows.map((row) => (
          <li key={row.tag} className="batch85-row-card">
            <strong>#{row.tag}</strong>
            <span>
              {text.photoHashtagRow
                .replace('{posts}', String(row.photoPosts))
                .replace('{photos}', String(row.photos))
                .replace('{authors}', String(row.authors))
                .replace('{share}', String(row.sharePercent))}
              {row.reactions > 0 && (
                <> · {text.reactionsCount.replace(
                  '{count}', String(row.reactions))}</>
              )}
              {row.recent7d > 0 && (
                <> · {text.photoHashtagRecent.replace(
                  '{count}', String(row.recent7d))}</>
              )}
              {row.multiPhoto > 0 && (
                <> · {text.photoHashtagMulti.replace(
                  '{count}', String(row.multiPhoto))}</>
              )}
            </span>
            <span className="batch85-actions">
              {onPickHashtag && (
                <button type="button" className="batch85-action"
                  onClick={() => onPickHashtag(row.tag)}>
                  #{row.tag}
                </button>
              )}
              {onOpenPost && row.latestPostId && (
                <button type="button" className="batch85-action"
                  onClick={() => onOpenPost(row.latestPostId)}>
                  {text.openLatestPost}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch85-note">{text.photoHashtagNote}</p>
    </section>
  );
}

export function GroupTopicRegionTrendPanel({
  groups, meetups, topicLabel, onPickTopic, onPickRegion, onOpenGroup,
}: {
  groups: Group[] | null;
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onPickRegion?: (region: string) => void;
  onOpenGroup?: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch85Tools;
  const summary = useMemo(() => summarizeGroupTopicRegionTrend({
    groups: groups ?? [],
    meetups: meetups ?? [],
  }), [groups, meetups]);
  if (groups === null || meetups === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch85-panel"
      aria-label={text.groupTopicRegionTrendTitle}>
      <h4 className="batch85-title">
        {text.groupTopicRegionTrendTitle}
      </h4>
      <p className="batch85-note">
        {text.groupTopicRegionTrendSummary
          .replace('{next}', String(summary.next28d))
          .replace('{following}', String(summary.following28d))
          .replace('{pairs}', String(summary.pairs))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.unplaced > 0 && (
          <> · {text.unplacedCount.replace(
            '{count}', String(summary.unplaced))}</>
        )}
      </p>
      <ul className="batch85-rows">
        {summary.rows.map((row) => (
          <li key={`${row.topic}-${row.region}`}
            className="batch85-row-card">
            <strong>
              {topicLabel(row.topic)} · {row.region}
              {' · '}{directionLabel(text, row.direction)}
            </strong>
            <span>
              {text.groupTopicRegionTrendRow
                .replace('{next}', String(row.next28d))
                .replace('{following}', String(row.following28d))
                .replace('{groups}', String(row.groups))
                .replace('{share}', String(row.sharePercent))}
              {row.going > 0 && (
                <> · {text.goingCount.replace(
                  '{count}', String(row.going))}</>
              )}
              {row.openJoin > 0 && (
                <> · {text.openJoinCount.replace(
                  '{count}', String(row.openJoin))}</>
              )}
              {row.myGroups > 0 && (
                <> · {text.myGroupsCount.replace(
                  '{count}', String(row.myGroups))}</>
              )}
            </span>
            <span className="batch85-actions">
              {onPickTopic && (
                <button type="button" className="batch85-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onPickRegion && (
                <button type="button" className="batch85-action"
                  onClick={() => onPickRegion(row.region)}>
                  {row.region}
                </button>
              )}
              {onOpenGroup && row.representativeGroupId && (
                <button type="button" className="batch85-action"
                  onClick={() => onOpenGroup(
                    row.representativeGroupId)}>
                  {row.representativeGroupName}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch85-note">
        {text.groupTopicRegionTrendNote}
      </p>
    </section>
  );
}

export function AttendeeRegionRankTrendPanel({
  meetupId, attendees,
}: {
  meetupId: string;
  attendees: Attendee[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch85Tools;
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
  const summary = useMemo(() => summarizeAttendeeRegionRankTrend({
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
    <section className="batch85-panel"
      aria-label={text.attendeeRegionRankTrendTitle}>
      <h4 className="batch85-title">
        {text.attendeeRegionRankTrendTitle}
      </h4>
      <p className="batch85-note">
        {text.attendeeRegionRankTrendSummary
          .replace('{recent}', String(summary.recentAttendees))
          .replace('{earlier}', String(summary.earlierAttendees))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownDate > 0 && (
          <> · {text.unknownDatesCount.replace(
            '{count}', String(summary.unknownDate))}</>
        )}
      </p>
      <ul className="batch85-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch85-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.city}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myRegion}</>}
            </strong>
            <span>
              {text.attendeeRegionRankTrendRow
                .replace('{recent}', String(row.recent))
                .replace('{recentShare}', String(row.recentSharePercent))
                .replace('{earlier}', String(row.earlier))
                .replace(
                  '{earlierShare}', String(row.earlierSharePercent))}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch85-note">
        {text.attendeeRegionRankTrendNote}
      </p>
    </section>
  );
}

export function MemberInterestRankTrendPanel({
  members, posts, topicLabel,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch85Tools;
  const summary = useMemo(() => summarizeMemberInterestRankTrend({
    members: members ?? [],
    posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) return null;
  return (
    <section className="batch85-panel"
      aria-label={text.memberInterestRankTrendTitle}>
      <h4 className="batch85-title">
        {text.memberInterestRankTrendTitle}
      </h4>
      <p className="batch85-note">
        {text.memberInterestRankTrendSummary
          .replace('{recent}', String(summary.recentMembers))
          .replace('{earlier}', String(summary.earlierMembers))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.unknownCount.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.unknownJoinDate > 0 && (
          <> · {text.unknownDatesCount.replace(
            '{count}', String(summary.unknownJoinDate))}</>
        )}
      </p>
      <ul className="batch85-rows">
        {summary.rows.map((row) => (
          <li key={row.interest} className="batch85-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{topicLabel(row.interest)}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.myInterest}</>}
            </strong>
            <span>
              {text.memberInterestRankTrendRow
                .replace('{recent}', String(row.recentMembers))
                .replace('{recentShare}', String(row.recentSharePercent))
                .replace('{earlier}', String(row.earlierMembers))
                .replace(
                  '{earlierShare}', String(row.earlierSharePercent))}
              {row.activeAuthors28d > 0 && (
                <> · {text.memberInterestRankTrendActive.replace(
                  '{count}', String(row.activeAuthors28d))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch85-note">
        {text.memberInterestRankTrendNote}
      </p>
    </section>
  );
}

export function CheckinPhotoRankPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch85Tools;
  const summary = useMemo(() => summarizeCheckinPhotoRank({
    checkins: checkins ?? [],
    cheers: Object.values(cheers).flat().map((cheer) => ({
      id: cheer.id, checkinId: cheer.checkinId,
    })),
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch85-panel"
      aria-label={text.checkinPhotoRankTitle}>
      <h4 className="batch85-title">{text.checkinPhotoRankTitle}</h4>
      <p className="batch85-note">
        {text.checkinPhotoRankSummary
          .replace('{photos}', String(summary.photoCheckins))
          .replace('{prior}', String(summary.priorPhotoCheckins))
          .replace('{authors}', String(summary.authors))}
        {' · '}{directionLabel(text, summary.direction)}
      </p>
      <ul className="batch85-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch85-row-card">
            <strong>
              {text.rankLabel.replace('{rank}', String(row.rank))}
              {' '}{row.displayName}
              {' · '}{movementLabel(
                text, row.movement, row.rank, row.priorRank)}
              {row.mine && <> · {text.me}</>}
            </strong>
            <span>
              {text.checkinPhotoRankRow
                .replace('{photos}', String(row.photoCheckins))
                .replace('{prior}', String(row.priorPhotoCheckins))
                .replace('{checkins}', String(row.checkins))
                .replace('{share}', String(row.photoSharePercent))}
              {row.cheers > 0 && (
                <> · {text.cheersCount.replace(
                  '{count}', String(row.cheers))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch85-note">{text.checkinPhotoRankNote}</p>
    </section>
  );
}

export function MyCommentWeeklyTrendPanel() {
  const { copy } = useLocale();
  const text = copy.batch85Tools;
  const [comments, setComments] = useState<MyCommentRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then((rows) => { if (!cancelled) setComments(rows); })
      .catch(() => {
        // My comments unreadable: show nothing rather than a
        // trend built on missing rows.
      });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(
    () => summarizeMyCommentWeeklyTrend({ comments }), [comments]);
  if (comments === null || summary.quiet) return null;
  const weekLabel = (label: MyCommentWeekLabel) =>
    label === 'thisWeek' ? text.weekThis
      : label === 'weeksAgo1' ? text.weekAgo1
        : label === 'weeksAgo2' ? text.weekAgo2 : text.weekAgo3;
  return (
    <section className="batch85-panel"
      aria-label={text.myCommentWeekTrendTitle}>
      <h4 className="batch85-title">{text.myCommentWeekTrendTitle}</h4>
      <p className="batch85-note">
        {text.myCommentWeekTrendSummary
          .replace('{comments}', String(summary.comments28d))
          .replace('{prior}', String(summary.priorComments28d))
          .replace('{posts}', String(summary.posts28d))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.replies28d > 0 && (
          <> · {text.myCommentWeekTrendReplies.replace(
            '{count}', String(summary.replies28d))}</>
        )}
        {summary.activeDays28d > 0 && (
          <> · {text.myCommentWeekTrendDays.replace(
            '{count}', String(summary.activeDays28d))}</>
        )}
        {summary.averageLength > 0 && (
          <> · {text.myCommentWeekTrendLength.replace(
            '{count}', String(summary.averageLength))}</>
        )}
        {summary.today > 0 && (
          <> · {text.myCommentWeekTrendToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.bestWeek && (
          <> · {text.myCommentWeekTrendBest.replace(
            '{week}', weekLabel(summary.bestWeek))}</>
        )}
      </p>
      <ul className="batch85-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {weekLabel(week.label)}
            {' · '}{text.myCommentWeekTrendRow
              .replace('{comments}', String(week.comments))
              .replace('{posts}', String(week.posts))}
            {week.replies > 0 && (
              <> · {text.myCommentWeekTrendReplies.replace(
                '{count}', String(week.replies))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch85-note">{text.myCommentWeekTrendNote}</p>
    </section>
  );
}
