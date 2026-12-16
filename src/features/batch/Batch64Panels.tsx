import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import { followMember, getMyFollowingIds } from '../follow/followApi';
import type {
  Attendee, CommunityPost,
} from '../meetups/meetupsApi';
import type { AppNotification } from '../notifications/notificationsApi';
import type { ProfileVisibility } from '../profile/profileApi';
import {
  summarizeAttendeeFollowPicks, summarizeBoardQuestions,
  summarizeChallengesByCategory, summarizeMonthActivity,
  summarizeNotificationWeek, summarizePhotoCheckinTime,
  type AttendeeFollowPicks,
} from './batch64Tools';

/**
 * Batch unit 64 panels, six units, no migration:
 * 1. Home this-month activity in the home news section.
 * 2. Explore challenges by category under my-region meetups.
 * 3. Meetup attendee follow picks in the attendee section.
 * 4. Group board questions above the board.
 * 5. Challenge photo check-in time under check-in time.
 * 6. My notification week under the category summary.
 */

export function MonthActivityPanel({
  posts, interests, topicLabel, onOpenPost,
}: {
  posts: FeedPost[] | null;
  interests: string[];
  topicLabel: (topic: string) => string;
  onOpenPost: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch64Tools;
  const summary = useMemo(() => summarizeMonthActivity({
    posts: (posts ?? []).map((post) => ({
      ...post, imageCount: post.imageUrls.length,
    })),
    interests,
  }), [posts, interests]);
  if (posts === null || summary.quiet) return null;
  const byId = new Map(posts.map((post) => [post.id, post]));
  return (
    <section className="batch64-panel" aria-label={text.monthTitle}>
      <h4 className="batch64-title">{text.monthTitle}</h4>
      <p className="batch64-note">
        {text.monthSummary
          .replace('{posts}', String(summary.posts))
          .replace('{authors}', String(summary.authors))}
        {' · '}{text.monthPrevious.replace(
          '{count}', String(summary.previousPosts))}
        {summary.reactions > 0 && (
          <> · {text.monthReactions.replace(
            '{count}', String(summary.reactions))}</>
        )}
        {summary.photoPosts > 0 && (
          <> · {text.monthPhoto.replace(
            '{count}', String(summary.photoPosts))}</>
        )}
        {summary.activeDays > 0 && (
          <> · {text.monthDays.replace(
            '{count}', String(summary.activeDays))}</>
        )}
        {summary.today > 0 && (
          <> · {text.monthToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.myPosts > 0 && (
          <> · {text.monthMine.replace(
            '{count}', String(summary.myPosts))}</>
        )}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch64-rows">
          {summary.rows.map((row) => (
            <li key={row.topic}>
              <button type="button" className="batch64-row-button"
                onClick={() => {
                  const post = byId.get(row.latestPostId);
                  if (post) onOpenPost(post);
                }}>
                <strong>
                  {topicLabel(row.topic)}
                  {row.mine && <> · {text.monthMineBadge}</>}
                </strong>
                <span>
                  {text.monthRow
                    .replace('{count}', String(row.posts))
                    .replace('{authors}', String(row.authors))}
                  {row.reactions > 0 && (
                    <> · {text.monthRowReactions.replace(
                      '{count}', String(row.reactions))}</>
                  )}
                </span>
                {row.latestAuthor && (
                  <span>{text.monthRowLatest.replace(
                    '{name}', row.latestAuthor)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch64-note">{text.monthNote}</p>
    </section>
  );
}

export function ChallengesByCategoryPanel({
  challenges, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch64Tools;
  const summary = useMemo(() => summarizeChallengesByCategory({
    challenges: challenges ?? [],
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch64-panel" aria-label={text.categoryTitle}>
      <h4 className="batch64-title">{text.categoryTitle}</h4>
      <p className="batch64-note">
        {text.categorySummary
          .replace('{challenges}', String(summary.challenges))
          .replace('{categories}', String(summary.categories))}
        {summary.participants > 0 && (
          <> · {text.categoryParticipants.replace(
            '{count}', String(summary.participants))}</>
        )}
        {summary.joined > 0 && (
          <> · {text.categoryJoined.replace(
            '{count}', String(summary.joined))}</>
        )}
        {summary.starting7d > 0 && (
          <> · {text.categoryStarting.replace(
            '{count}', String(summary.starting7d))}</>
        )}
      </p>
      <ul className="batch64-rows">
        {summary.rows.map((row) => (
          <li key={row.topic}>
            <button type="button" className="batch64-row-button"
              onClick={() => onOpenChallenge(row.topChallengeId)}>
              <strong>{topicLabel(row.topic)}</strong>
              <span>
                {text.categoryRow
                  .replace('{count}', String(row.challenges))
                  .replace('{participants}', String(row.participants))}
                {row.active > 0 && (
                  <> · {text.categoryRowActive.replace(
                    '{count}', String(row.active))}</>
                )}
                {row.upcoming > 0 && (
                  <> · {text.categoryRowUpcoming.replace(
                    '{count}', String(row.upcoming))}</>
                )}
                {row.ending7d > 0 && (
                  <> · {text.categoryRowEnding.replace(
                    '{count}', String(row.ending7d))}</>
                )}
                {row.joined > 0 && (
                  <> · {text.categoryRowJoined.replace(
                    '{count}', String(row.joined))}</>
                )}
              </span>
              {row.topChallengeTitle && (
                <span>{text.categoryRowTop.replace(
                  '{title}', row.topChallengeTitle)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch64-note">{text.categoryNote}</p>
    </section>
  );
}

export function AttendeeFollowPanel({
  attendees, myUserId, myInterests, topicLabel, onOpenMember,
}: {
  attendees: Attendee[] | null;
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch64Tools;
  const [summary, setSummary] = useState<AttendeeFollowPicks | null>(null);
  const [visibility, setVisibility] = useState<
    Record<string, ProfileVisibility>>({});
  const [followed, setFollowed] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!attendees || attendees.length === 0) return;
      try {
        const followingIds = await getMyFollowingIds();
        if (cancelled) return;
        setSummary(summarizeAttendeeFollowPicks({
          attendees, myUserId, myInterests, followingIds,
        }));
        const supabase = getSupabaseClient();
        if (!supabase) return;
        const ids = attendees.map((attendee) => attendee.userId);
        const profiles = await supabase.from('profiles')
          .select('id,visibility').in('id', ids).limit(10000);
        if (cancelled || profiles.error) return;
        const map: Record<string, ProfileVisibility> = {};
        for (const row of ((profiles.data ?? []) as any[])) {
          if (['public', 'followers', 'private'].includes(row.visibility)) {
            map[row.id as string] = row.visibility as ProfileVisibility;
          }
        }
        setVisibility(map);
      } catch {
        // Following state unreadable: show nothing rather than
        // recommending people I may already follow.
      }
    })();
    return () => { cancelled = true; };
  }, [attendees, myUserId, myInterests]);

  if (attendees === null || summary === null || summary.quiet) return null;

  async function handleFollow(userId: string) {
    setBusy(userId);
    setFailed(false);
    try {
      await followMember(userId, visibility[userId] ?? 'public');
      setFollowed((prev) => new Set(prev).add(userId));
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="batch64-panel" aria-label={text.followTitle}>
      <h4 className="batch64-title">{text.followTitle}</h4>
      <p className="batch64-note">
        {text.followSummary
          .replace('{candidates}', String(summary.candidates))
          .replace('{attendees}', String(summary.attendees))}
        {summary.alreadyFollowing > 0 && (
          <> · {text.followAlready.replace(
            '{count}', String(summary.alreadyFollowing))}</>
        )}
        {summary.withShared > 0 && (
          <> · {text.followShared.replace(
            '{count}', String(summary.withShared))}</>
        )}
      </p>
      <ul className="batch64-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch64-row-card">
            <strong>{row.displayName || text.followUnknownName}</strong>
            <span>
              {row.sharedInterests.length > 0
                ? text.followRowShared.replace(
                  '{topics}',
                  row.sharedInterests.map(topicLabel).join(' · '))
                : text.followRowInterests.replace(
                  '{count}', String(row.interests))}
            </span>
            <span className="batch64-actions">
              {onOpenMember && (
                <button type="button" className="batch64-action"
                  onClick={() => onOpenMember(row.userId)}>
                  {text.followProfile}
                </button>
              )}
              <button type="button" className="batch64-action"
                disabled={busy === row.userId || followed.has(row.userId)}
                onClick={() => void handleFollow(row.userId)}>
                {followed.has(row.userId)
                  ? text.followDone : text.followButton}
              </button>
            </span>
          </li>
        ))}
      </ul>
      {failed && (
        <p className="batch64-note" role="alert">{text.followFailed}</p>
      )}
      <p className="batch64-note">{text.followNote}</p>
    </section>
  );
}

export function BoardQuestionsPanel({
  posts, onOpenPost,
}: {
  posts: CommunityPost[] | null;
  onOpenPost: (postId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch64Tools;
  const summary = useMemo(() => summarizeBoardQuestions({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch64-panel" aria-label={text.questionsTitle}>
      <h4 className="batch64-title">{text.questionsTitle}</h4>
      <p className="batch64-note">
        {text.questionsSummary
          .replace('{questions}', String(summary.questions))
          .replace('{authors}', String(summary.authors))}
        {summary.recent7d > 0 && (
          <> · {text.questionsRecent.replace(
            '{count}', String(summary.recent7d))}</>
        )}
        {summary.withPhoto > 0 && (
          <> · {text.questionsPhoto.replace(
            '{count}', String(summary.withPhoto))}</>
        )}
        {summary.myQuestions > 0 && (
          <> · {text.questionsMine.replace(
            '{count}', String(summary.myQuestions))}</>
        )}
      </p>
      <ul className="batch64-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch64-row-button"
              onClick={() => onOpenPost(row.id)}>
              <strong>
                {row.excerpt || text.questionsNoText}
                {row.mine && <> · {text.questionsMineBadge}</>}
              </strong>
              <span>
                {row.displayName}
                {' · '}{formatDateTime(row.createdAt, locale)}
                {row.withPhoto ? ` · ${text.questionsPhotoBadge}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch64-note">{text.questionsNote}</p>
    </section>
  );
}

export function PhotoCheckinTimePanel({
  checkins,
}: {
  checkins: ChallengeCheckin[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch64Tools;
  const summary = useMemo(() => summarizePhotoCheckinTime({
    checkins: checkins ?? [],
  }), [checkins]);
  if (checkins === null || summary.quiet) return null;
  const bucketLabel = {
    morning: text.photoMorning,
    afternoon: text.photoAfternoon,
    evening: text.photoEvening,
    night: text.photoNight,
  } as const;
  return (
    <section className="batch64-panel" aria-label={text.photoTitle}>
      <h4 className="batch64-title">{text.photoTitle}</h4>
      <p className="batch64-note">
        {text.photoSummary
          .replace('{photos}', String(summary.photoCheckins))
          .replace('{share}', String(summary.photoSharePercent))}
        {summary.peak && (
          <> · {text.photoPeak
            .replace('{bucket}', bucketLabel[summary.peak])
            .replace('{share}', String(summary.peakSharePercent))}</>
        )}
        {summary.members > 0 && (
          <> · {text.photoMembers.replace(
            '{count}', String(summary.members))}</>
        )}
        {summary.today > 0 && (
          <> · {text.photoToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.myPhotoCheckins > 0 && summary.myPeak && (
          <> · {text.photoMine
            .replace('{count}', String(summary.myPhotoCheckins))
            .replace('{bucket}', bucketLabel[summary.myPeak])}</>
        )}
      </p>
      <ul className="batch64-lines">
        {summary.buckets.map((row) => (
          <li key={row.bucket}>
            {text.photoRow
              .replace('{bucket}', bucketLabel[row.bucket])
              .replace('{count}', String(row.count))
              .replace('{share}', String(row.sharePercent))}
          </li>
        ))}
      </ul>
      <p className="batch64-note">{text.photoNote}</p>
    </section>
  );
}

export function NotificationWeekPanel({
  items,
}: {
  items: AppNotification[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch64Tools;
  const summary = useMemo(() => summarizeNotificationWeek({
    notifications: items ?? [],
  }), [items]);
  if (items === null || summary.quiet) return null;
  const kindLabel = {
    like: text.weekLike,
    comment: text.weekComment,
    follow: text.weekFollow,
    meetup: text.weekMeetup,
    challenge: text.weekChallenge,
    other: text.weekOther,
  } as const;
  return (
    <section className="batch64-panel" aria-label={text.weekTitle}>
      <h4 className="batch64-title">{text.weekTitle}</h4>
      <p className="batch64-note">
        {text.weekSummary.replace('{total}', String(summary.total7d))}
        {' · '}{text.weekPrevious.replace(
          '{count}', String(summary.previous7d))}
        {summary.unread7d > 0 && (
          <> · {text.weekUnread.replace(
            '{count}', String(summary.unread7d))}</>
        )}
        {summary.today > 0 && (
          <> · {text.weekToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.actors7d > 0 && (
          <> · {text.weekActors.replace(
            '{count}', String(summary.actors7d))}</>
        )}
        {summary.activeDays > 0 && (
          <> · {text.weekDays.replace(
            '{count}', String(summary.activeDays))}</>
        )}
      </p>
      <ul className="batch64-lines">
        {summary.rows.map((row) => (
          <li key={row.kind}>
            {text.weekRow
              .replace('{kind}', kindLabel[row.kind])
              .replace('{count}', String(row.count))}
            {row.unread > 0 && (
              <> · {text.weekRowUnread.replace(
                '{count}', String(row.unread))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch64-note">{text.weekNote}</p>
    </section>
  );
}
