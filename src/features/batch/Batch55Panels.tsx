import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import { localDateString, type Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityPost, EventReview,
} from '../meetups/meetupsApi';
import {
  rulesAckKey, summarizeAttendeeReviewTrust,
  summarizeComposePhotoGuide, summarizeFollowerActivitySummary,
  summarizePhotoPostCollection, summarizeRulesConsent,
  summarizeWeeklyChallenges, type ComposePhotoCheckKey,
} from './batch55Tools';

/**
 * Batch unit 55 panels, six units, no migration:
 * 1. Photo-post collection under the feed topic collections.
 * 2. Weekly challenges under explore free meetups.
 * 3. Attendee review trust under the review highlights.
 * 4. Rules consent guide under the group rules; the
 *    acknowledgement is device-only and never blocks.
 * 5. Follower activity summary under the home follower card.
 * 6. Compose photo guide under the photo picker.
 */

export function PhotoPostCollectionPanel({
  posts, topicLabel, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onOpenPost: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch55Tools;
  const summary = useMemo(() => summarizePhotoPostCollection({
    posts: (posts ?? []).map((post) => ({
      ...post, imageCount: post.imageUrls.length,
    })),
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  const byId = new Map(posts.map((post) => [post.id, post]));
  return (
    <section className="batch55-panel" aria-label={text.photoTitle}>
      <h4 className="batch55-title">{text.photoTitle}</h4>
      <p className="batch55-note">
        {text.photoSummary
          .replace('{count}', String(summary.photoPosts))
          .replace('{percent}', String(summary.sharePercent))
          .replace('{photos}', String(summary.photosTotal))}
        {summary.recent7d > 0 && (
          <> · {text.photoRecent.replace(
            '{count}', String(summary.recent7d))}</>
        )}
        {' · '}{text.photoAuthors.replace(
          '{count}', String(summary.authors))}
        {summary.multiPhotoPosts > 0 && (
          <> · {text.photoMulti.replace(
            '{count}', String(summary.multiPhotoPosts))}</>
        )}
        {' · '}{text.photoReactions.replace(
          '{count}', String(summary.reactions))}
      </p>
      <span className="batch55-bar" aria-hidden="true">
        <span style={{ width: `${summary.sharePercent}%` }} />
      </span>
      {summary.topTopics.length > 0 && (
        <p className="batch55-note">
          {summary.topTopics.map((row) => (
            `${topicLabel(row.topic)} ${row.count}`)).join(' · ')}
        </p>
      )}
      <ul className="batch55-rows">
        {summary.rows.map((row) => {
          const post = byId.get(row.id);
          return (
            <li key={row.id}>
              <button type="button" className="batch55-row-button"
                onClick={() => { if (post) onOpenPost(post); }}>
                <strong>
                  {row.authorName}
                  {row.mine && <> · {text.photoMine}</>}
                </strong>
                {row.snippet && <span>{row.snippet}</span>}
                <span>
                  {text.photoRow
                    .replace('{photos}', String(row.imageCount))
                    .replace('{reactions}', String(row.reactions))}
                  {row.topics.length > 0 && (
                    <> · {row.topics.map(topicLabel).join(' · ')}</>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="batch55-note">{text.photoNote}</p>
    </section>
  );
}

export function WeeklyChallengesPanel({
  challenges, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenChallenge: (challenge: Challenge) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch55Tools;
  const summary = useMemo(() => summarizeWeeklyChallenges({
    challenges: challenges ?? [],
    today: localDateString(),
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  const byId = new Map(
    challenges.map((challenge) => [challenge.id, challenge]));
  const whenLabel = (row: (typeof summary.rows)[number]) => (
    row.kind === 'starting'
      ? row.startsInDays === 0
        ? text.weeklyRowStartingToday
        : text.weeklyRowStarting.replace(
          '{count}', String(row.startsInDays))
      : row.kind === 'ending'
        ? row.endsInDays === 0
          ? text.weeklyRowEndingToday
          : text.weeklyRowEnding.replace(
            '{count}', String(row.endsInDays))
        : text.weeklyRowActive.replace(
          '{count}', String(row.endsInDays)));
  return (
    <section className="batch55-panel" aria-label={text.weeklyTitle}>
      <h4 className="batch55-title">{text.weeklyTitle}</h4>
      <p className="batch55-note">
        {text.weeklySummary
          .replace('{count}', String(summary.overlapping))
          .replace('{participants}', String(summary.participantsTotal))}
        {summary.starting7d > 0 && (
          <> · {text.weeklyStarting.replace(
            '{count}', String(summary.starting7d))}</>
        )}
        {summary.ending7d > 0 && (
          <> · {text.weeklyEnding.replace(
            '{count}', String(summary.ending7d))}</>
        )}
        {summary.activeNow > 0 && (
          <> · {text.weeklyActive.replace(
            '{count}', String(summary.activeNow))}</>
        )}
        {summary.joined > 0 && (
          <> · {text.weeklyJoined.replace(
            '{count}', String(summary.joined))}</>
        )}
        {' · '}{text.weeklyTopics.replace(
          '{count}', String(summary.topics))}
      </p>
      <ul className="batch55-rows">
        {summary.rows.map((row) => {
          const challenge = byId.get(row.id);
          return (
            <li key={row.id}>
              <button type="button" className="batch55-row-button"
                onClick={() => {
                  if (challenge) onOpenChallenge(challenge);
                }}>
                <strong>{row.title}</strong>
                <span>
                  {topicLabel(row.topic)} · {whenLabel(row)}
                  {(row.joined || row.mine) && (
                    <> · {text.weeklyRowJoined}</>
                  )}
                </span>
                <span>
                  {text.weeklyRowMeta
                    .replace('{days}', String(row.totalDays))
                    .replace(
                      '{participants}', String(row.participantCount))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="batch55-note">{text.weeklyNote}</p>
    </section>
  );
}

export function AttendeeReviewTrustPanel({
  reviews, attendees,
}: {
  reviews: EventReview[] | null;
  attendees: Attendee[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch55Tools;
  const summary = useMemo(() => summarizeAttendeeReviewTrust({
    reviews: reviews ?? [],
    attendeeIds: (attendees ?? []).map((attendee) => attendee.userId),
  }), [reviews, attendees]);
  if (reviews === null || attendees === null || summary.quiet) {
    return null;
  }
  const levelLine = {
    none: text.trustLevelNone,
    early: text.trustLevelEarly,
    growing: text.trustLevelGrowing,
    strong: text.trustLevelStrong,
  }[summary.level];
  return (
    <section className="batch55-panel" aria-label={text.trustTitle}>
      <h4 className="batch55-title">{text.trustTitle}</h4>
      <p className="batch55-note">
        {text.trustSummary
          .replace('{reviews}', String(summary.reviews))
          .replace('{reviewers}', String(summary.reviewers))}
        {' · '}{text.trustCoverage
          .replace('{attendees}', String(summary.attendees))
          .replace('{matched}', String(summary.attendeeReviewers))
          .replace('{percent}', String(summary.coveragePercent))}
      </p>
      <span className="batch55-bar" aria-hidden="true">
        <span style={{ width: `${summary.coveragePercent}%` }} />
      </span>
      <p className="batch55-note">
        {text.trustWritten.replace(
          '{percent}', String(summary.writtenPercent))}
        {' · '}{text.trustPositive.replace(
          '{percent}', String(summary.positivePercent))}
        {summary.ratingSpread !== null && (
          <> · {text.trustSpread.replace(
            '{count}', String(summary.ratingSpread))}</>
        )}
        {summary.unmatchedReviews > 0 && (
          <> · {text.trustUnmatched.replace(
            '{count}', String(summary.unmatchedReviews))}</>
        )}
        {summary.recent30d > 0 && (
          <> · {text.trustRecent.replace(
            '{count}', String(summary.recent30d))}</>
        )}
        {' · '}{levelLine}
      </p>
      <p className="batch55-note">{text.trustNote}</p>
    </section>
  );
}

export function RulesConsentPanel({
  groupId, announcements,
}: {
  groupId: string;
  announcements: CommunityPost[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch55Tools;
  const [ackedPostedAt, setAckedPostedAt] = useState<string | null>(
    () => {
      try {
        return window.localStorage.getItem(rulesAckKey(groupId));
      } catch {
        return null;
      }
    });
  const summary = useMemo(() => summarizeRulesConsent({
    announcements, ackedPostedAt,
  }), [announcements, ackedPostedAt]);
  if (announcements === null) return null;
  const acknowledge = () => {
    if (!summary.postedAt) return;
    try {
      window.localStorage.setItem(
        rulesAckKey(groupId), summary.postedAt);
    } catch {
      // Device storage unavailable; the in-memory state still updates.
    }
    setAckedPostedAt(summary.postedAt);
  };
  return (
    <section className="batch55-panel" aria-label={text.rulesTitle}>
      <h4 className="batch55-title">{text.rulesTitle}</h4>
      {summary.state === 'noRules' ? (
        <p className="batch55-note">{text.rulesNoRules}</p>
      ) : (
        <>
          <p className="batch55-note">
            {text.rulesSummary
              .replace('{count}', String(summary.lineCount))
              .replace('{date}', summary.postedAt
                ? formatDate(summary.postedAt, locale)
                : '')}
            {summary.ageDays !== null && summary.ageDays > 0 && (
              <> · {text.rulesAge.replace(
                '{count}', String(summary.ageDays))}</>
            )}
          </p>
          <p className="batch55-note">
            {summary.state === 'acked'
              ? text.rulesAcked
              : summary.state === 'updated'
                ? text.rulesUpdated
                : text.rulesPending}
          </p>
          {summary.state !== 'acked' && (
            <div className="batch55-actions">
              <button type="button" className="feed-chip"
                onClick={acknowledge}>
                {text.rulesAck}
              </button>
            </div>
          )}
        </>
      )}
      <p className="batch55-note">{text.rulesNote}</p>
    </section>
  );
}

export function FollowerActivitySummaryPanel({
  posts, onOpenAuthor,
}: {
  posts: FeedPost[] | null;
  onOpenAuthor: (authorId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch55Tools;
  const [followers, setFollowers] = useState<
    { userId: string; createdAt: string; status: string }[] | null
  >(null);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [myUserId, setMyUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      setMyUserId(user.id);
      const [followerRows, followingRows] = await Promise.all([
        supabase.from('follows')
          .select('follower_id,created_at,status')
          .eq('followed_id', user.id)
          .limit(10000),
        supabase.from('follows')
          .select('followed_id')
          .eq('follower_id', user.id)
          .eq('status', 'active')
          .limit(10000),
      ]);
      if (cancelled || followerRows.error) return;
      setFollowers((followerRows.data ?? []).map((row: any) => ({
        userId: row.follower_id as string,
        createdAt: row.created_at ?? '',
        status: row.status ?? 'active',
      })));
      if (!followingRows.error) {
        setFollowingIds((followingRows.data ?? []).map(
          (row: any) => row.followed_id as string));
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const summary = useMemo(() => summarizeFollowerActivitySummary({
    followers: followers ?? [],
    followingIds,
    posts: posts ?? [],
    myUserId,
  }), [followers, followingIds, posts, myUserId]);
  if (posts === null || followers === null || summary.quiet) return null;
  return (
    <section className="batch55-panel" aria-label={text.followerTitle}>
      <h4 className="batch55-title">{text.followerTitle}</h4>
      <p className="batch55-note">
        {text.followerSummary
          .replace('{followers}', String(summary.followers))
          .replace('{mutual}', String(summary.mutual))
          .replace('{percent}', String(summary.mutualPercent))}
        {summary.newFollowers7d > 0 && (
          <> · {text.followerNew.replace(
            '{count}', String(summary.newFollowers7d))}</>
        )}
        {summary.pendingRequests > 0 && (
          <> · {text.followerPending.replace(
            '{count}', String(summary.pendingRequests))}</>
        )}
      </p>
      <p className="batch55-note">
        {text.followerPosts
          .replace('{count}', String(summary.followerPosts7d))
          .replace('{prev}', String(summary.followerPostsPrev7d))}
        {' · '}{text.followerActive.replace(
          '{count}', String(summary.activeFollowers7d))}
        {summary.quietFollowers > 0 && (
          <> · {text.followerQuiet.replace(
            '{count}', String(summary.quietFollowers))}</>
        )}
        {' · '}{text.followerReactions.replace(
          '{count}', String(summary.reactions7d))}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch55-rows">
          {summary.rows.map((row) => (
            <li key={row.userId}>
              <button type="button" className="batch55-row-button"
                onClick={() => onOpenAuthor(row.userId)}>
                <strong>
                  {row.displayName}
                  {row.mutual && <> · {text.followerMutual}</>}
                </strong>
                <span>
                  {text.followerRow
                    .replace('{posts}', String(row.posts7d))
                    .replace('{reactions}', String(row.reactions7d))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="batch55-note">{text.followerNote}</p>
    </section>
  );
}

export function ComposePhotoGuidePanel({
  photos, draftLength, topicCount, hasLocation, maxPhotos,
}: {
  photos: { sizeBytes: number; rotation: number; crop: string }[];
  draftLength: number;
  topicCount: number;
  hasLocation: boolean;
  maxPhotos: number;
}) {
  const { copy } = useLocale();
  const text = copy.batch55Tools;
  const guide = useMemo(() => summarizeComposePhotoGuide({
    photos, draftLength, topicCount, hasLocation, maxPhotos,
  }), [photos, draftLength, topicCount, hasLocation, maxPhotos]);
  if (guide.count === 0) return null;
  const checkLabel: Record<ComposePhotoCheckKey, string> = {
    cover: text.guideCheckCover,
    caption: text.guideCheckCaption,
    topics: text.guideCheckTopics,
    variety: text.guideCheckVariety,
    location: text.guideCheckLocation,
  };
  const levelLine = {
    none: text.guideLevelNone,
    starting: text.guideLevelStarting,
    good: text.guideLevelGood,
    ready: text.guideLevelReady,
  }[guide.level];
  const tips: string[] = [];
  if (guide.count === 1 && guide.remaining > 0) {
    tips.push(text.guideTipAddMore);
  }
  if (draftLength < 20) tips.push(text.guideTipCaption);
  if (topicCount === 0) tips.push(text.guideTipTopics);
  if (guide.mixedCrops) tips.push(text.guideTipMixedCrops);
  return (
    <section className="batch55-panel" aria-label={text.guideTitle}>
      <h4 className="batch55-title">{text.guideTitle}</h4>
      <p className="batch55-note">
        {text.guideSummary
          .replace('{count}', String(guide.count))
          .replace('{max}', String(maxPhotos))
          .replace('{percent}', String(guide.scorePercent))}
        {' · '}{text.guideSize.replace(
          '{size}', String(guide.totalSizeMb))}
        {guide.editedCount > 0 && (
          <> · {text.guideEdited.replace(
            '{count}', String(guide.editedCount))}</>
        )}
        {' · '}{levelLine}
      </p>
      <span className="batch55-bar" aria-hidden="true">
        <span style={{ width: `${guide.scorePercent}%` }} />
      </span>
      <ul className="batch55-lines">
        {guide.checks.map((check) => (
          <li key={check.key}>
            {check.done ? '✓' : '○'} {checkLabel[check.key]}
          </li>
        ))}
        {tips.map((tip) => <li key={tip}>{tip}</li>)}
      </ul>
      <p className="batch55-note">{text.guideNote}</p>
    </section>
  );
}
