import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate, formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityMember, EventReview, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeCheckinTimePattern, summarizeMemberJoinTrend,
  summarizeMyFollowingActivity, summarizeMyRegionMeetups,
  summarizeReviewAuthors, summarizeTopicNewPosts,
  type MyFollowingActivity,
} from './batch63Tools';

/**
 * Batch unit 63 panels, six units, no migration:
 * 1. Feed new posts by topic in the home news section.
 * 2. Explore my-region meetups under new meetups.
 * 3. Meetup review authors under the review trust panel.
 * 4. Group member join trend above the roster.
 * 5. Challenge check-in time pattern under participant regions.
 * 6. My following activity above my post list.
 */

export function TopicNewPostsPanel({
  posts, interests, topicLabel, onOpenPost,
}: {
  posts: FeedPost[] | null;
  interests: string[];
  topicLabel: (topic: string) => string;
  onOpenPost: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch63Tools;
  const summary = useMemo(() => summarizeTopicNewPosts({
    posts: posts ?? [],
    interests,
  }), [posts, interests]);
  if (posts === null || summary.quiet) return null;
  const byId = new Map(posts.map((post) => [post.id, post]));
  return (
    <section className="batch63-panel" aria-label={text.topicTitle}>
      <h4 className="batch63-title">{text.topicTitle}</h4>
      <p className="batch63-note">
        {text.topicSummary
          .replace('{total}', String(summary.total7d))
          .replace('{topics}', String(summary.topics))}
        {summary.today > 0 && (
          <> · {text.topicToday.replace('{count}', String(summary.today))}</>
        )}
        {summary.authors7d > 0 && (
          <> · {text.topicAuthors.replace(
            '{count}', String(summary.authors7d))}</>
        )}
        {summary.myInterestTopics > 0 && (
          <> · {text.topicMine.replace(
            '{count}', String(summary.myInterestTopics))}</>
        )}
      </p>
      <ul className="batch63-rows">
        {summary.rows.map((row) => (
          <li key={row.topic}>
            <button type="button" className="batch63-row-button"
              onClick={() => {
                const post = byId.get(row.latestPostId);
                if (post) onOpenPost(post);
              }}>
              <strong>
                {topicLabel(row.topic)}
                {row.mine && <> · {text.topicMineBadge}</>}
              </strong>
              <span>
                {text.topicRow
                  .replace('{count}', String(row.posts7d))
                  .replace('{authors}', String(row.authors7d))}
                {row.postsToday > 0 && (
                  <> · {text.topicRowToday.replace(
                    '{count}', String(row.postsToday))}</>
                )}
                {row.reactions7d > 0 && (
                  <> · {text.topicRowReactions.replace(
                    '{count}', String(row.reactions7d))}</>
                )}
                {' · '}{text.topicRowPrevious.replace(
                  '{count}', String(row.previous7d))}
              </span>
              {row.latestAuthor && (
                <span>{text.topicRowLatest.replace(
                  '{name}', row.latestAuthor)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch63-note">{text.topicNote}</p>
    </section>
  );
}

export function MyRegionMeetupsPanel({
  meetups, myCity, favoriteRegions, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  myCity: string;
  favoriteRegions: string[];
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch63Tools;
  const summary = useMemo(() => summarizeMyRegionMeetups({
    meetups: meetups ?? [],
    myCity,
    favoriteRegions,
  }), [meetups, myCity, favoriteRegions]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch63-panel" aria-label={text.regionTitle}>
      <h4 className="batch63-title">{text.regionTitle}</h4>
      <p className="batch63-note">
        {text.regionSummary.replace('{total}', String(summary.total))}
        {summary.within7d > 0 && (
          <> · {text.regionWeek.replace(
            '{count}', String(summary.within7d))}</>
        )}
        {summary.free > 0 && (
          <> · {text.regionFree.replace('{count}', String(summary.free))}</>
        )}
        {summary.going > 0 && (
          <> · {text.regionGoing.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.regions > 1 && (
          <> · {text.regionKinds.replace(
            '{count}', String(summary.regions))}</>
        )}
      </p>
      <ul className="batch63-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch63-row-button"
              onClick={() => onOpenMeetup(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {row.region}
                {' · '}{row.source === 'mine'
                  ? text.regionMineBadge : text.regionFavoriteBadge}
                {row.topic ? ` · ${topicLabel(row.topic)}` : ''}
                {' · '}{formatDateTime(row.startsAt, locale)}
              </span>
              <span>
                {text.regionRowGoing.replace(
                  '{count}', String(row.goingCount))}
                {row.free ? ` · ${text.regionFreeBadge}` : ''}
                {row.seatsLeft !== null && row.seatsLeft > 0
                  ? ` · ${text.regionSeats.replace(
                    '{count}', String(row.seatsLeft))}` : ''}
                {row.rsvpedByMe ? ` · ${text.regionJoinedBadge}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch63-note">{text.regionNote}</p>
    </section>
  );
}

export function ReviewAuthorsPanel({
  reviews, onOpenMember,
}: {
  reviews: EventReview[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch63Tools;
  const summary = useMemo(() => summarizeReviewAuthors({
    reviews: reviews ?? [],
  }), [reviews]);
  if (reviews === null || summary.quiet) return null;
  return (
    <section className="batch63-panel" aria-label={text.authorsTitle}>
      <h4 className="batch63-title">{text.authorsTitle}</h4>
      <p className="batch63-note">
        {text.authorsSummary
          .replace('{reviews}', String(summary.reviews))
          .replace('{authors}', String(summary.authors))}
        {summary.average !== null && (
          <> · {text.authorsAverage.replace(
            '{average}', summary.average.toFixed(1))}</>
        )}
        {summary.withText > 0 && (
          <> · {text.authorsWithText.replace(
            '{count}', String(summary.withText))}</>
        )}
        {summary.positive > 0 && (
          <> · {text.authorsPositive.replace(
            '{count}', String(summary.positive))}</>
        )}
        {summary.recent30d > 0 && (
          <> · {text.authorsRecent.replace(
            '{count}', String(summary.recent30d))}</>
        )}
      </p>
      <ul className="batch63-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch63-row-button"
              disabled={!onOpenMember}
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>
                {row.displayName}
                {row.mine && <> · {text.authorsMineBadge}</>}
              </strong>
              <span>
                {text.authorsRow
                  .replace('{count}', String(row.reviews))
                  .replace('{average}', row.average.toFixed(1))}
                {row.withText > 0 && (
                  <> · {text.authorsRowText.replace(
                    '{count}', String(row.withText))}</>
                )}
                {row.latestAt && (
                  <> · {formatDate(row.latestAt, locale)}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch63-note">{text.authorsNote}</p>
    </section>
  );
}

export function MemberJoinTrendPanel({
  members, onOpenMember,
}: {
  members: CommunityMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch63Tools;
  const summary = useMemo(() => summarizeMemberJoinTrend({
    members: members ?? [],
  }), [members]);
  if (members === null || summary.quiet) return null;
  const weekLabel = (weeksAgo: number) => weeksAgo === 0
    ? text.joinWeekNow
    : text.joinWeekAgo.replace('{count}', String(weeksAgo));
  return (
    <section className="batch63-panel" aria-label={text.joinTitle}>
      <h4 className="batch63-title">{text.joinTitle}</h4>
      <p className="batch63-note">
        {text.joinSummary
          .replace('{active}', String(summary.activeMembers))
          .replace('{joined}', String(summary.joined30d))}
        {' · '}{text.joinPrevious.replace(
          '{count}', String(summary.previous30d))}
        {summary.joined7d > 0 && (
          <> · {text.joinWeek.replace(
            '{count}', String(summary.joined7d))}</>
        )}
        {summary.unknownDates > 0 && (
          <> · {text.joinUnknown.replace(
            '{count}', String(summary.unknownDates))}</>
        )}
      </p>
      <ul className="batch63-lines">
        {summary.weeks.map((week) => (
          <li key={week.weeksAgo}>
            {text.joinWeekRow
              .replace('{week}', weekLabel(week.weeksAgo))
              .replace('{count}', String(week.count))}
          </li>
        ))}
      </ul>
      {summary.newest.length > 0 && (
        <ul className="batch63-rows">
          {summary.newest.map((row) => (
            <li key={row.userId}>
              <button type="button" className="batch63-row-button"
                disabled={!onOpenMember}
                onClick={() => onOpenMember?.(row.userId)}>
                <strong>{row.displayName}</strong>
                <span>{text.joinNewestRow.replace(
                  '{date}', formatDate(row.joinedAt, locale))}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch63-note">{text.joinNote}</p>
    </section>
  );
}

export function CheckinTimePatternPanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch63Tools;
  const summary = useMemo(() => summarizeCheckinTimePattern({
    checkins: checkins ?? [],
  }), [checkins]);
  if (checkins === null || summary.quiet) return null;
  const bucketLabel = {
    morning: text.timeMorning,
    afternoon: text.timeAfternoon,
    evening: text.timeEvening,
    night: text.timeNight,
  } as const;
  return (
    <section className="batch63-panel" aria-label={text.timeTitle}>
      <h4 className="batch63-title">{text.timeTitle}</h4>
      <p className="batch63-note">
        {text.timeSummary
          .replace('{total}', String(summary.total))
          .replace('{members}', String(summary.members))}
        {summary.peak && (
          <> · {text.timePeak
            .replace('{bucket}', bucketLabel[summary.peak])
            .replace('{share}', String(summary.peakSharePercent))}</>
        )}
        {summary.today > 0 && (
          <> · {text.timeToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.myTotal > 0 && summary.myPeak && (
          <> · {text.timeMine
            .replace('{count}', String(summary.myTotal))
            .replace('{bucket}', bucketLabel[summary.myPeak])}</>
        )}
      </p>
      <ul className="batch63-lines">
        {summary.buckets.map((row) => (
          <li key={row.bucket}>
            {text.timeRow
              .replace('{bucket}', bucketLabel[row.bucket])
              .replace('{count}', String(row.count))
              .replace('{share}', String(row.sharePercent))}
          </li>
        ))}
      </ul>
      <p className="batch63-note">{text.timeNote}</p>
    </section>
  );
}

export function MyFollowingActivityPanel({
  onOpenMember,
}: {
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch63Tools;
  const [summary, setSummary] = useState<MyFollowingActivity | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const follows = await supabase.from('follows')
        .select('followed_id')
        .eq('follower_id', user.id)
        .eq('status', 'active')
        .limit(10000);
      if (cancelled || follows.error) return;
      const ids = [...new Set(((follows.data ?? []) as any[])
        .map((row) => row.followed_id as string).filter(Boolean))];
      if (ids.length === 0) {
        setSummary(summarizeMyFollowingActivity({
          followingIds: [], names: {}, posts: [], comments: [],
        }));
        return;
      }
      const since30 = new Date(
        Date.now() - 30 * 86_400_000).toISOString();
      const [profiles, postRows, commentRows] = await Promise.all([
        supabase.from('profiles')
          .select('id,display_name,username')
          .in('id', ids).limit(10000),
        // Activity volume only; bodies are never selected.
        supabase.from('posts').select('user_id,created_at')
          .in('user_id', ids).gte('created_at', since30).limit(10000),
        supabase.from('comments').select('user_id,created_at')
          .in('user_id', ids).gte('created_at', since30).limit(10000),
      ]);
      if (cancelled || postRows.error || commentRows.error) return;
      const names: Record<string, string> = {};
      if (!profiles.error) {
        for (const row of ((profiles.data ?? []) as any[])) {
          names[row.id as string] =
            (row.display_name as string | null)
            || (row.username as string | null) || '';
        }
      }
      const mapRows = (rows: any[] | null) => (rows ?? []).map((row) => ({
        userId: row.user_id as string,
        createdAt: (row.created_at as string | null) ?? '',
      }));
      setSummary(summarizeMyFollowingActivity({
        followingIds: ids,
        names,
        posts: mapRows(postRows.data as any[] | null),
        comments: mapRows(commentRows.data as any[] | null),
      }));
    })();
    return () => { cancelled = true; };
  }, []);

  if (summary === null || summary.quiet) return null;
  return (
    <section className="batch63-panel" aria-label={text.followingTitle}>
      <h4 className="batch63-title">{text.followingTitle}</h4>
      <p className="batch63-note">
        {text.followingSummary
          .replace('{following}', String(summary.following))
          .replace('{active}', String(summary.active30d))}
        {summary.active7d > 0 && (
          <> · {text.followingWeek.replace(
            '{count}', String(summary.active7d))}</>
        )}
        {summary.posts7d > 0 && (
          <> · {text.followingPosts.replace(
            '{count}', String(summary.posts7d))}</>
        )}
        {summary.comments7d > 0 && (
          <> · {text.followingComments.replace(
            '{count}', String(summary.comments7d))}</>
        )}
        {summary.quietFollowing > 0 && (
          <> · {text.followingQuiet.replace(
            '{count}', String(summary.quietFollowing))}</>
        )}
      </p>
      <ul className="batch63-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch63-row-button"
              disabled={!onOpenMember}
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>{row.displayName || text.followingUnknownName}</strong>
              <span>
                {text.followingRow
                  .replace('{posts}', String(row.posts30d))
                  .replace('{comments}', String(row.comments30d))}
                {row.latestAt && (
                  <> · {formatDate(row.latestAt, locale)}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch63-note">{text.followingNote}</p>
    </section>
  );
}
