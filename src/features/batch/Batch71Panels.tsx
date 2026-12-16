import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeInterestRank, summarizeCheckinWeeklyTrend,
  summarizeGroupMemberActivityTrend, summarizeMeetupCategoryRank,
  summarizeMyFollowerWeek, summarizePhotoAuthors,
} from './batch71Tools';

/**
 * Batch unit 71 panels, six units, no migration:
 * 1. Feed photo authors under the photo collection.
 * 2. Explore meetup category ranking under group regions.
 * 3. Attendee interest ranking in the attendee section.
 * 4. Group member activity trend under member follow picks.
 * 5. Challenge check-in weekly trend under activity ranking.
 * 6. My follower weekly summary under my post topics.
 */

export function PhotoAuthorsPanel({
  posts, onOpenMember,
}: {
  posts: FeedPost[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch71Tools;
  const summary = useMemo(
    () => summarizePhotoAuthors({ posts: posts ?? [] }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch71-panel" aria-label={text.photoAuthorTitle}>
      <h4 className="batch71-title">{text.photoAuthorTitle}</h4>
      <p className="batch71-note">
        {text.photoAuthorSummary
          .replace('{posts}', String(summary.photoPosts))
          .replace('{photos}', String(summary.photos))
          .replace('{authors}', String(summary.authors))}
        {summary.last7d > 0 && (
          <> · {text.photoAuthorRecent.replace(
            '{count}', String(summary.last7d))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.photoAuthorTop.replace(
            '{percent}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch71-rows">
        {summary.rows.map((row, index) => (
          <li key={row.authorId}>
            <button type="button" className="batch71-row-button"
              onClick={() => onOpenMember?.(row.authorId)}>
              <strong>{index + 1}. {row.displayName}</strong>
              <span>
                {text.photoAuthorRow
                  .replace('{posts}', String(row.photoPosts))
                  .replace('{photos}', String(row.photos))
                  .replace('{reactions}', String(row.reactions))
                  .replace('{share}', String(row.sharePercent))}
                {row.multiPhoto > 0 && (
                  <> · {text.photoAuthorRowMulti.replace(
                    '{count}', String(row.multiPhoto))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch71-note">{text.photoAuthorNote}</p>
    </section>
  );
}

export function MeetupCategoryRankPanel({
  meetups, topicLabel, onPickTopic, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch71Tools;
  const summary = useMemo(
    () => summarizeMeetupCategoryRank({ meetups: meetups ?? [] }),
    [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch71-panel"
      aria-label={text.meetupCategoryTitle}>
      <h4 className="batch71-title">{text.meetupCategoryTitle}</h4>
      <p className="batch71-note">
        {text.meetupCategorySummary
          .replace('{meetups}', String(summary.meetups))
          .replace('{kinds}', String(summary.kinds))
          .replace('{going}', String(summary.going))}
        {summary.waitlisted > 0 && (
          <> · {text.meetupCategoryWait.replace(
            '{count}', String(summary.waitlisted))}</>
        )}
      </p>
      <ul className="batch71-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch71-row-card">
            <strong>{index + 1}. {topicLabel(row.topic)}</strong>
            <span>
              {text.meetupCategoryRow
                .replace('{meetups}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{avg}', String(row.avgGoing))}
              {row.waitlisted > 0 && (
                <> · {text.meetupCategoryRowWait.replace(
                  '{count}', String(row.waitlisted))}</>
              )}
              {row.free > 0 && (
                <> · {text.meetupCategoryRowFree.replace(
                  '{count}', String(row.free))}</>
              )}
              {row.soon7d > 0 && (
                <> · {text.meetupCategoryRowSoon.replace(
                  '{count}', String(row.soon7d))}</>
              )}
              {row.seatsLeft !== null && (
                <> · {text.meetupCategoryRowSeats.replace(
                  '{count}', String(row.seatsLeft))}</>
              )}
            </span>
            <span>{text.meetupCategoryNext
              .replace('{title}', row.nextTitle)}</span>
            <span className="batch71-actions">
              {onPickTopic && (
                <button type="button" className="batch71-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenMeetup && (
                <button type="button" className="batch71-action"
                  onClick={() => onOpenMeetup(row.nextId)}>
                  {row.nextTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch71-note">{text.meetupCategoryNote}</p>
    </section>
  );
}

export function AttendeeInterestRankPanel({
  attendees, myInterests, topicLabel,
}: {
  attendees: Attendee[] | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch71Tools;
  const summary = useMemo(() => summarizeAttendeeInterestRank({
    attendees: attendees ?? [],
    myInterests,
  }), [attendees, myInterests]);
  if (attendees === null || summary.quiet) return null;
  return (
    <section className="batch71-panel"
      aria-label={text.attendeeInterestTitle}>
      <h4 className="batch71-title">{text.attendeeInterestTitle}</h4>
      <p className="batch71-note">
        {text.attendeeInterestSummary
          .replace('{withInterests}', String(summary.withInterests))
          .replace('{attendees}', String(summary.attendees))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sharedKinds > 0 && (
          <> · {text.attendeeInterestShared.replace(
            '{count}', String(summary.sharedKinds))}</>
        )}
      </p>
      <ul className="batch71-lines">
        {summary.rows.map((row, index) => (
          <li key={row.interest}>
            {index + 1}. {topicLabel(row.interest)} ·{' '}
            {text.attendeeInterestRow
              .replace('{attendees}', String(row.attendees))
              .replace('{share}', String(row.sharePercent))
              .replace('{pairs}', String(row.pairs))}
            {row.mine && <> · {text.attendeeInterestMine}</>}
          </li>
        ))}
      </ul>
      <p className="batch71-note">{text.attendeeInterestNote}</p>
    </section>
  );
}

export function GroupActivityTrendPanel({
  members, posts,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch71Tools;
  const summary = useMemo(() => summarizeGroupMemberActivityTrend({
    members: members ?? [],
    posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null || summary.quiet) return null;
  const direction = summary.direction === 'up'
    ? text.groupTrendUp
    : summary.direction === 'down' ? text.groupTrendDown
      : summary.direction === 'flat' ? text.groupTrendFlat
        : text.groupTrendUnknown;
  return (
    <section className="batch71-panel" aria-label={text.groupTrendTitle}>
      <h4 className="batch71-title">{text.groupTrendTitle}</h4>
      <p className="batch71-note">
        {text.groupTrendSummary
          .replace('{posts}', String(summary.posts28d))
          .replace('{prior}', String(summary.postsPrior28d))
          .replace('{authors}', String(summary.authors28d))}
        {summary.joins28d > 0 && (
          <> · {text.groupTrendJoins.replace(
            '{count}', String(summary.joins28d))}</>
        )}
        {' · '}{direction}
      </p>
      <ul className="batch71-lines">
        {summary.weeks.map((week) => (
          <li key={week.weeksAgo}>
            {week.weeksAgo === 0
              ? text.groupTrendThisWeek
              : text.groupTrendWeeksAgo.replace(
                '{weeks}', String(week.weeksAgo))}
            {' · '}
            {text.groupTrendRow
              .replace('{posts}', String(week.posts))
              .replace('{authors}', String(week.authors))
              .replace('{joins}', String(week.joins))}
          </li>
        ))}
      </ul>
      <p className="batch71-note">{text.groupTrendNote}</p>
    </section>
  );
}

export function CheckinWeeklyTrendPanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch71Tools;
  const summary = useMemo(
    () => summarizeCheckinWeeklyTrend({ checkins: checkins ?? [] }),
    [checkins]);
  if (checkins === null || summary.quiet) return null;
  const direction = summary.direction === 'up'
    ? text.checkinWeekUp
    : summary.direction === 'down' ? text.checkinWeekDown
      : summary.direction === 'flat' ? text.checkinWeekFlat
        : text.checkinWeekUnknown;
  return (
    <section className="batch71-panel" aria-label={text.checkinWeekTitle}>
      <h4 className="batch71-title">{text.checkinWeekTitle}</h4>
      <p className="batch71-note">
        {text.checkinWeekSummary
          .replace('{checkins}', String(summary.checkins28d))
          .replace('{prior}', String(summary.checkinsPrior28d))
          .replace('{members}', String(summary.members28d))}
        {summary.photo28d > 0 && (
          <> · {text.checkinWeekPhoto.replace(
            '{count}', String(summary.photo28d))}</>
        )}
        {' · '}{direction}
      </p>
      <ul className="batch71-lines">
        {summary.weeks.map((week) => (
          <li key={week.weeksAgo}>
            {week.weeksAgo === 0
              ? text.checkinWeekThisWeek
              : text.checkinWeekWeeksAgo.replace(
                '{weeks}', String(week.weeksAgo))}
            {' · '}
            {text.checkinWeekRow
              .replace('{checkins}', String(week.checkins))
              .replace('{members}', String(week.members))
              .replace('{photos}', String(week.photoCheckins))}
            {summary.bestWeeksAgo === week.weeksAgo
              && week.checkins > 0 && (
              <> · {text.checkinWeekBest}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch71-note">{text.checkinWeekNote}</p>
    </section>
  );
}

export function MyFollowerWeekPanel() {
  const { copy } = useLocale();
  const text = copy.batch71Tools;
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

  const summary = useMemo(() => summarizeMyFollowerWeek({
    followers,
    followingIds,
  }), [followers, followingIds]);
  if (followers === null || summary.quiet) return null;
  const direction = summary.direction === 'up'
    ? text.followerWeekUp
    : summary.direction === 'down' ? text.followerWeekDown
      : summary.direction === 'flat' ? text.followerWeekFlat
        : text.followerWeekUnknown;
  return (
    <section className="batch71-panel" aria-label={text.followerWeekTitle}>
      <h4 className="batch71-title">{text.followerWeekTitle}</h4>
      <p className="batch71-note">
        {text.followerWeekSummary
          .replace('{new7d}', String(summary.new7d))
          .replace('{prior}', String(summary.prior7d))
          .replace('{total}', String(summary.total))}
        {' · '}{direction}
      </p>
      <ul className="batch71-lines">
        {summary.today > 0 && (
          <li>{text.followerWeekToday.replace(
            '{count}', String(summary.today))}</li>
        )}
        {summary.mutual > 0 && (
          <li>
            {text.followerWeekMutual.replace(
              '{count}', String(summary.mutual))}
            {summary.mutualNew7d > 0 && (
              <> · {text.followerWeekMutualNew.replace(
                '{count}', String(summary.mutualNew7d))}</>
            )}
          </li>
        )}
        {summary.pending > 0 && (
          <li>{text.followerWeekPending.replace(
            '{count}', String(summary.pending))}</li>
        )}
      </ul>
      <p className="batch71-note">{text.followerWeekNote}</p>
    </section>
  );
}
