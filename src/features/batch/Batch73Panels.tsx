import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { PostComment } from '../feed/feedApi';
import type {
  CommunityMember, EventReview, Meetup,
} from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  summarizeCheckinPhotoTrend, summarizeFeedCommentAuthors,
  summarizeGroupInterestRank, summarizeMeetupRegionTrend,
  summarizeMyCommentWeek, summarizeReviewRegions,
} from './batch73Tools';

/**
 * Batch unit 73 panels, six units, no migration:
 * 1. Feed comment authors under the new-comment highlight.
 * 2. Explore meetup region trend under group topic ranking.
 * 3. Meetup review regions under attendee reviews.
 * 4. Group member interest ranking under member interests.
 * 5. Challenge check-in photo trend under photo authors.
 * 6. My comment week under my comment reactions.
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

export function FeedCommentAuthorsPanel({
  comments, onOpenMember,
}: {
  comments: PostComment[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch73Tools;
  const summary = useMemo(() => summarizeFeedCommentAuthors({
    comments: comments ?? [],
  }), [comments]);
  if (comments === null || summary.quiet) return null;
  return (
    <section className="batch73-panel" aria-label={text.commentAuthorsTitle}>
      <h4 className="batch73-title">{text.commentAuthorsTitle}</h4>
      <p className="batch73-note">
        {text.commentAuthorsSummary
          .replace('{total}', String(summary.total))
          .replace('{authors}', String(summary.authors))
          .replace('{replies}', String(summary.replies))}
        {summary.recent7d > 0 && (
          <> · {text.commentAuthorsRecent.replace(
            '{count}', String(summary.recent7d))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.commentAuthorsTop.replace(
            '{share}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch73-rows">
        {summary.rows.map((row, index) => (
          <li key={row.userId}>
            <button type="button" className="batch73-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {index + 1}. {row.displayName || row.username}
                {row.mine && <> · {text.commentAuthorsMine}</>}
              </strong>
              <span>
                {text.commentAuthorsRow
                  .replace('{comments}', String(row.comments))
                  .replace('{share}', String(row.sharePercent))
                  .replace('{replies}', String(row.replies))
                  .replace('{received}', String(row.repliesReceived))}
                {row.averageLength > 0 && (
                  <> · {text.commentAuthorsLength.replace(
                    '{count}', String(row.averageLength))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch73-note">{text.commentAuthorsNote}</p>
    </section>
  );
}

export function MeetupRegionTrendPanel({
  meetups, onPickRegion, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  onPickRegion?: (region: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch73Tools;
  const summary = useMemo(() => summarizeMeetupRegionTrend({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch73-panel" aria-label={text.regionTrendTitle}>
      <h4 className="batch73-title">{text.regionTrendTitle}</h4>
      <p className="batch73-note">
        {text.regionTrendSummary
          .replace('{next}', String(summary.next28d))
          .replace('{following}', String(summary.following28d))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.regionTrendUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
      </p>
      <ul className="batch73-rows">
        {summary.rows.map((row) => (
          <li key={row.region}>
            <div className="batch73-row-card">
              <strong>
                {row.region} · {directionLabel(text, row.direction)}
              </strong>
              <span>
                {text.regionTrendRow
                  .replace('{next}', String(row.next28d))
                  .replace('{following}', String(row.following28d))
                  .replace('{share}', String(row.sharePercent))}
                {row.going > 0 && (
                  <> · {text.regionTrendGoing.replace(
                    '{count}', String(row.going))}</>
                )}
                {row.free > 0 && (
                  <> · {text.regionTrendFree.replace(
                    '{count}', String(row.free))}</>
                )}
              </span>
              <span className="batch73-actions">
                <button type="button" className="batch73-action"
                  onClick={() => onPickRegion?.(row.region)}>
                  {text.regionTrendPick}
                </button>
                <button type="button" className="batch73-action"
                  onClick={() => onOpenMeetup?.(row.nextMeetupId)}>
                  {row.nextMeetupTitle}
                </button>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <p className="batch73-note">{text.regionTrendNote}</p>
    </section>
  );
}

/** Declared cities for review authors. A private profile's
 *  city stays unknown to others; my own row still counts. */
function useDeclaredCities(ids: string[], myId: string | null) {
  const [cities, setCities] = useState<Record<string, string> | null>(null);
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
      const map: Record<string, string> = {};
      for (const row of (query.data ?? []) as any[]) {
        if (row.visibility === 'private' && row.id !== myId) continue;
        map[row.id as string] = (row.city as string | null) ?? '';
      }
      setCities(map);
    })();
    return () => { cancelled = true; };
  }, [key, myId]);
  return cities;
}

export function ReviewRegionsPanel({
  reviews, meetupLocation,
}: {
  reviews: EventReview[] | null;
  meetupLocation: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch73Tools;
  const ids = useMemo(
    () => [...new Set((reviews ?? []).map((review) => review.userId))],
    [reviews]);
  const myId = reviews?.find((review) => review.mine)?.userId ?? null;
  const cities = useDeclaredCities(ids, myId);
  const summary = useMemo(() => summarizeReviewRegions({
    reviews: reviews ?? [],
    cities: cities ?? {},
    meetupLocation,
  }), [reviews, cities, meetupLocation]);
  if (reviews === null || cities === null || summary.quiet) return null;
  return (
    <section className="batch73-panel" aria-label={text.reviewRegionsTitle}>
      <h4 className="batch73-title">{text.reviewRegionsTitle}</h4>
      <p className="batch73-note">
        {text.reviewRegionsSummary
          .replace('{known}', String(summary.known))
          .replace('{reviews}', String(summary.reviews))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.reviewRegionsUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.sameRegionReviews > 0 && (
          <> · {text.reviewRegionsSame.replace(
            '{count}', String(summary.sameRegionReviews))}</>
        )}
      </p>
      <ul className="batch73-lines">
        {summary.rows.map((row) => (
          <li key={row.city}>
            {text.reviewRegionsRow
              .replace('{city}', row.city)
              .replace('{reviews}', String(row.reviews))
              .replace('{share}', String(row.sharePercent))
              .replace('{rating}', String(row.averageRating))}
            {row.positive > 0 && (
              <> · {text.reviewRegionsPositive.replace(
                '{count}', String(row.positive))}</>
            )}
            {row.withText > 0 && (
              <> · {text.reviewRegionsText.replace(
                '{count}', String(row.withText))}</>
            )}
            {row.meetupRegion && <> · {text.reviewRegionsMeetup}</>}
          </li>
        ))}
      </ul>
      <p className="batch73-note">{text.reviewRegionsNote}</p>
    </section>
  );
}

export function GroupInterestRankPanel({
  members, myInterests, topicLabel,
}: {
  members: CommunityMember[] | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch73Tools;
  const summary = useMemo(() => summarizeGroupInterestRank({
    members: members ?? [],
    myInterests,
  }), [members, myInterests]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch73-panel" aria-label={text.interestRankTitle}>
      <h4 className="batch73-title">{text.interestRankTitle}</h4>
      <p className="batch73-note">
        {text.interestRankSummary
          .replace('{members}', String(summary.membersWithInterests))
          .replace('{active}', String(summary.activeMembers))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sharedMembers > 0 && (
          <> · {text.interestRankShared.replace(
            '{count}', String(summary.sharedMembers))}</>
        )}
      </p>
      <ul className="batch73-lines">
        {summary.rows.map((row, index) => (
          <li key={row.interest}>
            {index + 1}. {text.interestRankRow
              .replace('{interest}', topicLabel(row.interest))
              .replace('{members}', String(row.members))
              .replace('{share}', String(row.sharePercent))}
            {row.managers > 0 && (
              <> · {text.interestRankManagers.replace(
                '{count}', String(row.managers))}</>
            )}
            {row.new30d > 0 && (
              <> · {text.interestRankNew.replace(
                '{count}', String(row.new30d))}</>
            )}
            {row.sharedWithMe > 0 && (
              <> · {text.interestRankWithMe.replace(
                '{count}', String(row.sharedWithMe))}</>
            )}
            {row.pairs > 0 && (
              <> · {text.interestRankPairs.replace(
                '{count}', String(row.pairs))}</>
            )}
            {row.mine && <> · {text.interestRankMine}</>}
          </li>
        ))}
      </ul>
      <p className="batch73-note">{text.interestRankNote}</p>
    </section>
  );
}

export function CheckinPhotoTrendPanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch73Tools;
  const summary = useMemo(() => summarizeCheckinPhotoTrend({
    checkins: checkins ?? [],
  }), [checkins]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch73-panel" aria-label={text.photoTrendTitle}>
      <h4 className="batch73-title">{text.photoTrendTitle}</h4>
      <p className="batch73-note">
        {text.photoTrendSummary
          .replace('{photos}', String(summary.photos28d))
          .replace('{prior}', String(summary.photosPrior28d))
          .replace('{share}', String(summary.sharePercent))}
        {' · '}{directionLabel(text, summary.direction)}
        {summary.authors28d > 0 && (
          <> · {text.photoTrendAuthors.replace(
            '{count}', String(summary.authors28d))}</>
        )}
        {summary.myPhotos28d > 0 && (
          <> · {text.photoTrendMine.replace(
            '{count}', String(summary.myPhotos28d))}</>
        )}
      </p>
      <ul className="batch73-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.photoTrendWeek
              .replace('{week}', weekLabel(text, week.label))
              .replace('{photos}', String(week.photos))
              .replace('{checkins}', String(week.checkins))}
          </li>
        ))}
      </ul>
      <p className="batch73-note">{text.photoTrendNote}</p>
    </section>
  );
}

export function MyCommentWeekPanel() {
  const { copy } = useLocale();
  const text = copy.batch73Tools;
  const [rows, setRows] = useState<MyCommentRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then((next) => { if (!cancelled) setRows(next); })
      .catch(() => { if (!cancelled) setRows([]); });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMyCommentWeek({
    comments: rows,
  }), [rows]);
  if (rows === null || summary.quiet) return null;
  const weekdays = [
    text.weekdaySun, text.weekdayMon, text.weekdayTue, text.weekdayWed,
    text.weekdayThu, text.weekdayFri, text.weekdaySat,
  ];
  return (
    <section className="batch73-panel" aria-label={text.myCommentWeekTitle}>
      <h4 className="batch73-title">{text.myCommentWeekTitle}</h4>
      <p className="batch73-note">
        {text.myCommentWeekSummary
          .replace('{comments}', String(summary.comments7d))
          .replace('{prior}', String(summary.commentsPrior7d))
          .replace('{posts}', String(summary.posts7d))}
        {summary.replies7d > 0 && (
          <> · {text.myCommentWeekReplies.replace(
            '{count}', String(summary.replies7d))}</>
        )}
        {summary.activeDays7d > 0 && (
          <> · {text.myCommentWeekDays.replace(
            '{count}', String(summary.activeDays7d))}</>
        )}
        {summary.averageLength7d > 0 && (
          <> · {text.myCommentWeekLength.replace(
            '{count}', String(summary.averageLength7d))}</>
        )}
        {summary.busiestWeekday !== null && (
          <> · {text.myCommentWeekBusiest.replace(
            '{day}', weekdays[summary.busiestWeekday])}</>
        )}
      </p>
      <ul className="batch73-lines">
        {summary.weeks.map((week) => (
          <li key={week.label}>
            {text.myCommentWeekRow
              .replace('{week}', weekLabel(text, week.label))
              .replace('{comments}', String(week.comments))
              .replace('{replies}', String(week.replies))}
          </li>
        ))}
      </ul>
      <p className="batch73-note">{text.myCommentWeekNote}</p>
    </section>
  );
}
