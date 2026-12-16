import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import { followMember, getMyFollowingIds } from '../follow/followApi';
import type {
  CommunityMember, EventReview, Meetup,
} from '../meetups/meetupsApi';
import type { MyPost, ProfileVisibility } from '../profile/profileApi';
import {
  summarizeAuthorActivity, summarizeMeetupRegionRank,
  summarizeMemberRoles, summarizeMyInterestActivity,
  summarizeParticipantFollowPicks, summarizeReviewRatingTrend,
  type ParticipantFollowPicks,
} from './batch67Tools';

/**
 * Batch unit 67 panels, six units, no migration:
 * 1. Feed author activity under comment-heavy posts.
 * 2. Explore meetup region ranking under group activity.
 * 3. Meetup review rating trend under review authors.
 * 4. Group member roles above the member list.
 * 5. Challenge participant follow picks under streaks.
 * 6. My interest activity under my following activity.
 */

export function AuthorActivityPanel({
  posts, topicLabel, onOpenMember,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch67Tools;
  const summary = useMemo(() => summarizeAuthorActivity({
    posts: (posts ?? []).map((post) => ({
      id: post.id, authorId: post.authorId,
      displayName: post.displayName, createdAt: post.createdAt,
      likeCount: post.likeCount, commentCount: post.commentCount,
      topics: post.topics, imageCount: post.imageUrls.length,
      mine: post.mine, sample: post.sample,
      scheduledAt: post.scheduledAt,
    })),
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch67-panel" aria-label={text.authorTitle}>
      <h4 className="batch67-title">{text.authorTitle}</h4>
      <p className="batch67-note">
        {text.authorSummary
          .replace('{authors}', String(summary.authors))
          .replace('{posts}', String(summary.posts30d))}
        {summary.postsPrev30d > 0 && (
          <> · {text.authorPrev.replace(
            '{count}', String(summary.postsPrev30d))}</>
        )}
        {summary.active7d > 0 && (
          <> · {text.authorActive7.replace(
            '{count}', String(summary.active7d))}</>
        )}
        {summary.reactions30d > 0 && (
          <> · {text.authorReactions.replace(
            '{count}', String(summary.reactions30d))}</>
        )}
        {summary.photoPosts30d > 0 && (
          <> · {text.authorPhotos.replace(
            '{count}', String(summary.photoPosts30d))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.authorTopShare.replace(
            '{percent}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch67-rows">
        {summary.rows.map((row, index) => (
          <li key={row.authorId} className="batch67-row-card">
            <strong>
              {index + 1}. {row.displayName || text.authorUnknownName}
              {row.mine && <> · {text.authorMineBadge}</>}
            </strong>
            <span>
              {text.authorRow
                .replace('{posts}', String(row.posts30d))
                .replace('{reactions}', String(row.reactions))}
              {row.posts7d > 0 && (
                <> · {text.authorRow7.replace(
                  '{count}', String(row.posts7d))}</>
              )}
              {row.photoPosts > 0 && (
                <> · {text.authorRowPhotos.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
              {row.topics.length > 0 && (
                <> · {row.topics.map(topicLabel).join(' · ')}</>
              )}
            </span>
            {onOpenMember && !row.mine && (
              <span className="batch67-actions">
                <button type="button" className="batch67-action"
                  onClick={() => onOpenMember(row.authorId)}>
                  {text.authorProfile}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch67-note">{text.authorNote}</p>
    </section>
  );
}

export function MeetupRegionRankPanel({
  meetups, onPickRegion,
}: {
  meetups: Meetup[] | null;
  onPickRegion?: (region: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch67Tools;
  const summary = useMemo(() => summarizeMeetupRegionRank({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch67-panel" aria-label={text.regionTitle}>
      <h4 className="batch67-title">{text.regionTitle}</h4>
      <p className="batch67-note">
        {text.regionSummary
          .replace('{regions}', String(summary.regions))
          .replace('{meetups}', String(summary.located))}
        {summary.going > 0 && (
          <> · {text.regionGoing.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.unlocated > 0 && (
          <> · {text.regionUnlocated.replace(
            '{count}', String(summary.unlocated))}</>
        )}
      </p>
      <ul className="batch67-rows">
        {summary.rows.map((row, index) => (
          <li key={row.region}>
            <button type="button" className="batch67-row-button"
              onClick={() => onPickRegion?.(row.region)}>
              <strong>{index + 1}. {row.region}</strong>
              <span>
                {text.regionRow
                  .replace('{meetups}', String(row.meetups))
                  .replace('{going}', String(row.going))}
                {row.free > 0 && (
                  <> · {text.regionRowFree.replace(
                    '{count}', String(row.free))}</>
                )}
                {row.next7d > 0 && (
                  <> · {text.regionRowNext7.replace(
                    '{count}', String(row.next7d))}</>
                )}
                {row.topics > 0 && (
                  <> · {text.regionRowTopics.replace(
                    '{count}', String(row.topics))}</>
                )}
              </span>
              <span>{text.regionNext.replace(
                '{when}', formatDateTime(row.nextStartsAt, locale))}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch67-note">{text.regionNote}</p>
    </section>
  );
}

export function ReviewRatingTrendPanel({
  reviews,
}: {
  reviews: EventReview[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch67Tools;
  const summary = useMemo(() => summarizeReviewRatingTrend({
    reviews: reviews ?? [],
  }), [reviews]);
  if (reviews === null || summary.quiet) return null;
  const directionLabel = summary.direction === 'up'
    ? text.trendUp
    : summary.direction === 'down' ? text.trendDown
      : summary.direction === 'flat' ? text.trendFlat
        : text.trendUnknown;
  return (
    <section className="batch67-panel" aria-label={text.trendTitle}>
      <h4 className="batch67-title">{text.trendTitle}</h4>
      <p className="batch67-note">
        {text.trendSummary
          .replace('{total}', String(summary.total))
          .replace(
            '{average}',
            summary.average === null ? '-' : String(summary.average))}
        {' · '}{directionLabel}
        {summary.delta !== null && summary.delta !== 0 && (
          <> ({summary.delta > 0 ? '+' : ''}{summary.delta})</>
        )}
      </p>
      <ul className="batch67-lines">
        <li>
          {text.trendRecent
            .replace('{count}', String(summary.recent30d.reviews))
            .replace(
              '{average}',
              summary.recent30d.average === null
                ? '-' : String(summary.recent30d.average))}
          {summary.recent30d.positive > 0 && (
            <> · {text.trendPositive.replace(
              '{count}', String(summary.recent30d.positive))}</>
          )}
          {summary.recent30d.withText > 0 && (
            <> · {text.trendWithText.replace(
              '{count}', String(summary.recent30d.withText))}</>
          )}
        </li>
        <li>
          {text.trendPrev
            .replace('{count}', String(summary.prev30d.reviews))
            .replace(
              '{average}',
              summary.prev30d.average === null
                ? '-' : String(summary.prev30d.average))}
        </li>
        {summary.older.reviews > 0 && (
          <li>
            {text.trendOlder
              .replace('{count}', String(summary.older.reviews))
              .replace(
                '{average}',
                summary.older.average === null
                  ? '-' : String(summary.older.average))}
          </li>
        )}
        <li>
          {summary.distribution
            .filter((row) => row.count > 0)
            .map((row) => text.trendStars
              .replace('{rating}', String(row.rating))
              .replace('{count}', String(row.count)))
            .join(' · ')}
        </li>
      </ul>
      <p className="batch67-note">{text.trendNote}</p>
    </section>
  );
}

export function MemberRolesPanel({
  members,
}: {
  members: CommunityMember[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch67Tools;
  const summary = useMemo(() => summarizeMemberRoles({
    members: members ?? [],
  }), [members]);
  if (members === null || summary.quiet) return null;
  const myRoleLabel = summary.myRole === 'host'
    ? text.rolesHost
    : summary.myRole === 'moderator' ? text.rolesModerator
      : summary.myRole ? text.rolesMember : null;
  return (
    <section className="batch67-panel" aria-label={text.rolesTitle}>
      <h4 className="batch67-title">{text.rolesTitle}</h4>
      <p className="batch67-note">
        {text.rolesSummary
          .replace('{active}', String(summary.active))
          .replace('{managers}', String(summary.managers))}
        {summary.pending > 0 && (
          <> · {text.rolesPending.replace(
            '{count}', String(summary.pending))}</>
        )}
        {summary.newActive30d > 0 && (
          <> · {text.rolesNew.replace(
            '{count}', String(summary.newActive30d))}</>
        )}
        {myRoleLabel && (
          <> · {text.rolesMine.replace('{role}', myRoleLabel)}</>
        )}
      </p>
      <ul className="batch67-lines">
        <li>{text.rolesRow
          .replace('{hosts}', String(summary.hosts))
          .replace('{moderators}', String(summary.moderators))
          .replace('{members}', String(summary.members))}</li>
        <li>
          {text.rolesManagerShare.replace(
            '{percent}', String(summary.managerSharePercent))}
          {summary.membersPerManager !== null && (
            <> · {text.rolesPerManager.replace(
              '{count}', String(summary.membersPerManager))}</>
          )}
          {summary.rejected > 0 && (
            <> · {text.rolesRejected.replace(
              '{count}', String(summary.rejected))}</>
          )}
        </li>
      </ul>
      <p className="batch67-note">{text.rolesNote}</p>
    </section>
  );
}

export function ParticipantFollowPanel({
  participants, topicLabel,
}: {
  participants: ParticipantProgress[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch67Tools;
  const [summary, setSummary] = useState<ParticipantFollowPicks | null>(
    null);
  const [visibility, setVisibility] = useState<
    Record<string, ProfileVisibility>>({});
  const [followed, setFollowed] = useState<ReadonlySet<string>>(
    new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!participants || participants.length === 0) return;
      try {
        const followingIds = await getMyFollowingIds();
        const supabase = getSupabaseClient();
        if (!supabase || cancelled) return;
        const { data: { user } } = await supabase.auth.getUser();
        if (!user || cancelled) return;
        const ids = [...new Set([
          ...participants.map((p) => p.userId), user.id,
        ])];
        const profiles = await supabase.from('profiles')
          .select('id,interests,visibility')
          .in('id', ids).limit(10000);
        if (cancelled || profiles.error) return;
        const interestsById = new Map<string, string[]>();
        const visibilityMap: Record<string, ProfileVisibility> = {};
        for (const row of ((profiles.data ?? []) as any[])) {
          // Private profiles' interests stay unknown to others;
          // my own row still counts for myself.
          if (row.visibility === 'private' && row.id !== user.id) {
            interestsById.set(row.id as string, []);
          } else {
            interestsById.set(
              row.id as string,
              Array.isArray(row.interests)
                ? row.interests.filter(Boolean) : []);
          }
          if (['public', 'followers', 'private']
            .includes(row.visibility)) {
            visibilityMap[row.id as string] =
              row.visibility as ProfileVisibility;
          }
        }
        setVisibility(visibilityMap);
        setSummary(summarizeParticipantFollowPicks({
          participants: participants.map((participant) => ({
            ...participant,
            interests: interestsById.get(participant.userId) ?? [],
          })),
          followingIds,
          myInterests: interestsById.get(user.id) ?? [],
        }));
      } catch {
        // Following state unreadable: show nothing rather than
        // recommending people I may already follow.
      }
    })();
    return () => { cancelled = true; };
  }, [participants]);

  if (participants === null || summary === null || summary.quiet) {
    return null;
  }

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
    <section className="batch67-panel" aria-label={text.followTitle}>
      <h4 className="batch67-title">{text.followTitle}</h4>
      <p className="batch67-note">
        {text.followSummary
          .replace('{candidates}', String(summary.candidates))
          .replace('{participants}', String(summary.participants))}
        {summary.alreadyFollowing > 0 && (
          <> · {text.followAlready.replace(
            '{count}', String(summary.alreadyFollowing))}</>
        )}
        {summary.withShared > 0 && (
          <> · {text.followShared.replace(
            '{count}', String(summary.withShared))}</>
        )}
      </p>
      <ul className="batch67-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch67-row-card">
            <strong>
              {row.displayName || text.followUnknownName}
              {row.isCreator && <> · {text.followCreatorBadge}</>}
              {row.completed && <> · {text.followCompletedBadge}</>}
            </strong>
            <span>
              {row.sharedInterests.length > 0
                ? text.followRowShared.replace(
                  '{topics}',
                  row.sharedInterests.map(topicLabel).join(' · '))
                : text.followRowCheckins.replace(
                  '{count}', String(row.checkinCount))}
              {row.streak > 0 && (
                <> · {text.followRowStreak.replace(
                  '{count}', String(row.streak))}</>
              )}
            </span>
            <span className="batch67-actions">
              <button type="button" className="batch67-action"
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
        <p className="batch67-note" role="alert">{text.followFailed}</p>
      )}
      <p className="batch67-note">{text.followNote}</p>
    </section>
  );
}

export function MyInterestActivityPanel({
  interests, posts, topicLabel,
}: {
  interests: string[];
  posts: MyPost[] | null;
  topicLabel: (topic: string) => string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch67Tools;
  const summary = useMemo(() => summarizeMyInterestActivity({
    interests,
    posts: (posts ?? []).map((post) => ({
      id: post.id, createdAt: post.createdAt,
      likeCount: post.likeCount, commentCount: post.commentCount,
      topics: post.topics, imageCount: post.imageUrls.length,
    })),
  }), [interests, posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch67-panel" aria-label={text.myInterestTitle}>
      <h4 className="batch67-title">{text.myInterestTitle}</h4>
      <p className="batch67-note">
        {text.myInterestSummary
          .replace('{active}', String(summary.activeInterests))
          .replace('{interests}', String(summary.interests))}
        {summary.postsWithInterest > 0 && (
          <> · {text.myInterestPosts.replace(
            '{count}', String(summary.postsWithInterest))}</>
        )}
        {summary.posts30d > 0 && (
          <> · {text.myInterestRecent.replace(
            '{count}', String(summary.posts30d))}</>
        )}
        {summary.reactions > 0 && (
          <> · {text.myInterestReactions.replace(
            '{count}', String(summary.reactions))}</>
        )}
      </p>
      <ul className="batch67-lines">
        {summary.rows.filter((row) => row.posts > 0).map((row) => (
          <li key={row.interest}>
            {text.myInterestRow
              .replace('{interest}', topicLabel(row.interest))
              .replace('{posts}', String(row.posts))
              .replace('{reactions}', String(row.reactions))}
            {row.posts30d > 0 && (
              <> · {text.myInterestRowRecent.replace(
                '{count}', String(row.posts30d))}</>
            )}
            {row.photoPosts > 0 && (
              <> · {text.myInterestRowPhotos.replace(
                '{count}', String(row.photoPosts))}</>
            )}
            {row.lastAt && (
              <> · {formatDateTime(row.lastAt, locale)}</>
            )}
          </li>
        ))}
      </ul>
      {summary.quietInterests.length > 0 && (
        <p className="batch67-note">
          {text.myInterestQuiet.replace(
            '{interests}',
            summary.quietInterests.map(topicLabel).join(' · '))}
        </p>
      )}
      <p className="batch67-note">{text.myInterestNote}</p>
    </section>
  );
}
