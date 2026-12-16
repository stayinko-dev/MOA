import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate, formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, CommunityPost,
} from '../meetups/meetupsApi';
import type { MyPost } from '../profile/profileApi';
import {
  summarizeAttendeeRoles, summarizeBoardPhotoCollection,
  summarizeCheerHighlights, summarizeFollowingFresh,
  summarizeMyPostReactions, summarizeWeekendChallenges,
} from './batch61Tools';

/**
 * Batch unit 61 panels, six units, no migration:
 * 1. Home following new posts in the home news section.
 * 2. Explore weekend challenges under today's meetups.
 * 3. Meetup attendee roles in the attendee section.
 * 4. Group board photo collection above the gallery.
 * 5. Challenge cheer highlights above the cheer summary.
 * 6. My post reactions above my post list.
 */

export function FollowingFreshPanel({
  posts, onOpenPost,
}: {
  posts: FeedPost[] | null;
  onOpenPost: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch61Tools;
  const [followingIds, setFollowingIds] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const { data, error } = await supabase.from('follows')
        .select('followed_id')
        .eq('follower_id', user.id)
        .eq('status', 'active')
        .limit(10000);
      if (cancelled || error) return;
      setFollowingIds((data ?? []).map(
        (row: any) => row.followed_id as string));
    })();
    return () => { cancelled = true; };
  }, []);

  const summary = useMemo(() => summarizeFollowingFresh({
    posts: posts ?? [],
    followingIds: followingIds ?? [],
  }), [posts, followingIds]);
  if (posts === null || followingIds === null || summary.quiet) {
    return null;
  }
  const byId = new Map(posts.map((post) => [post.id, post]));
  return (
    <section className="batch61-panel" aria-label={text.followingTitle}>
      <h4 className="batch61-title">{text.followingTitle}</h4>
      <p className="batch61-note">
        {text.followingSummary.replace('{total}', String(summary.total7d))
          .replace('{authors}', String(summary.authors7d))}
        {summary.today > 0 && (
          <> · {text.followingToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.photo7d > 0 && (
          <> · {text.followingPhoto.replace(
            '{count}', String(summary.photo7d))}</>
        )}
        {summary.reactions7d > 0 && (
          <> · {text.followingReactions.replace(
            '{count}', String(summary.reactions7d))}</>
        )}
        {' · '}{text.followingPrevious.replace(
          '{count}', String(summary.previous7d))}
      </p>
      <ul className="batch61-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch61-row-button"
              onClick={() => {
                const post = byId.get(row.id);
                if (post) onOpenPost(post);
              }}>
              <strong>{row.displayName}</strong>
              <span>{row.excerpt}</span>
              {row.reactions > 0 && (
                <span>{text.followingRowReactions.replace(
                  '{count}', String(row.reactions))}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch61-note">{text.followingNote}</p>
    </section>
  );
}

export function WeekendChallengesPanel({
  challenges, topicLabel, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onOpenChallenge: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch61Tools;
  const summary = useMemo(() => summarizeWeekendChallenges({
    challenges: challenges ?? [],
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  const kindLabel = {
    starting: text.weekendStartingBadge,
    ending: text.weekendEndingBadge,
    running: text.weekendRunningBadge,
  } as const;
  return (
    <section className="batch61-panel" aria-label={text.weekendTitle}>
      <h4 className="batch61-title">{text.weekendTitle}</h4>
      <p className="batch61-note">
        {text.weekendSummary.replace('{total}', String(summary.total))}
        {summary.starting > 0 && (
          <> · {text.weekendStarting.replace(
            '{count}', String(summary.starting))}</>
        )}
        {summary.ending > 0 && (
          <> · {text.weekendEnding.replace(
            '{count}', String(summary.ending))}</>
        )}
        {summary.participants > 0 && (
          <> · {text.weekendParticipants.replace(
            '{count}', String(summary.participants))}</>
        )}
        {summary.joined > 0 && (
          <> · {text.weekendJoined.replace(
            '{count}', String(summary.joined))}</>
        )}
      </p>
      <ul className="batch61-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch61-row-button"
              onClick={() => onOpenChallenge(row.id)}>
              <strong>{row.title}</strong>
              <span>
                {kindLabel[row.kind]}
                {row.topic ? ` · ${topicLabel(row.topic)}` : ''}
                {' · '}{formatDate(row.startsOn, locale)}
                {' – '}{formatDate(row.endsOn, locale)}
                {' · '}{text.weekendRowParticipants.replace(
                  '{count}', String(row.participantCount))}
                {row.joined ? ` · ${text.weekendJoinedBadge}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch61-note">{text.weekendNote}</p>
    </section>
  );
}

export function AttendeeRolesPanel({
  attendees, members, waitlistCount,
}: {
  attendees: Attendee[] | null;
  members: CommunityMember[] | null;
  waitlistCount: number;
}) {
  const { copy } = useLocale();
  const text = copy.batch61Tools;
  const summary = useMemo(() => summarizeAttendeeRoles({
    attendees: attendees ?? [],
    members,
    waitlistCount,
  }), [attendees, members, waitlistCount]);
  if (attendees === null || summary.quiet) return null;
  return (
    <section className="batch61-panel" aria-label={text.rolesTitle}>
      <h4 className="batch61-title">{text.rolesTitle}</h4>
      <p className="batch61-note">
        {text.rolesSummary.replace('{going}', String(summary.going))}
        {summary.hosts > 0 && (
          <> · {text.rolesHosts.replace(
            '{count}', String(summary.hosts))}</>
        )}
        {summary.moderators > 0 && (
          <> · {text.rolesModerators.replace(
            '{count}', String(summary.moderators))}</>
        )}
        {summary.members > 0 && (
          <> · {text.rolesMembers.replace(
            '{count}', String(summary.members))}</>
        )}
        {summary.unknown > 0 && (
          <> · {text.rolesUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.waitlisted > 0 && (
          <> · {text.rolesWaitlisted.replace(
            '{count}', String(summary.waitlisted))}</>
        )}
      </p>
      {summary.managers > 0 && (
        <p className="batch61-note">
          {text.rolesManagers.replace(
            '{count}', String(summary.managers))
            .replace('{share}', String(summary.managerSharePercent))}
        </p>
      )}
      <p className="batch61-note">{text.rolesNote}</p>
    </section>
  );
}

export function BoardPhotoCollectionPanel({
  posts, categoryLabel, onOpenPhoto,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onOpenPhoto: (postId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch61Tools;
  const summary = useMemo(() => summarizeBoardPhotoCollection({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch61-panel" aria-label={text.galleryTitle}>
      <h4 className="batch61-title">{text.galleryTitle}</h4>
      <p className="batch61-note">
        {text.gallerySummary.replace('{total}', String(summary.total))
          .replace('{authors}', String(summary.authors))}
        {summary.last30d > 0 && (
          <> · {text.galleryRecent.replace(
            '{count}', String(summary.last30d))}</>
        )}
        {summary.announcements > 0 && (
          <> · {text.galleryAnnouncements.replace(
            '{count}', String(summary.announcements))}</>
        )}
        {summary.topAuthorSharePercent > 0 && (
          <> · {text.galleryTopAuthor.replace(
            '{share}', String(summary.topAuthorSharePercent))}</>
        )}
      </p>
      {summary.categories.length > 1 && (
        <p className="batch61-note">
          {summary.categories.map((row) => text.galleryCategory
            .replace('{category}', categoryLabel(row.category))
            .replace('{count}', String(row.count))).join(' · ')}
        </p>
      )}
      <ul className="batch61-rows">
        {summary.rows.map((row) => (
          <li key={row.postId}>
            <button type="button" className="batch61-photo-button"
              onClick={() => onOpenPhoto(row.postId)}>
              <img src={row.photoUrl} alt="" loading="lazy"
                decoding="async" />
              <span>
                <strong>{row.displayName}</strong>
                <span>
                  {formatDateTime(row.createdAt, locale)}
                  {' · '}{categoryLabel(row.category)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch61-note">{text.galleryNote}</p>
    </section>
  );
}

export function CheerHighlightsPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch61Tools;
  const summary = useMemo(() => summarizeCheerHighlights({
    checkins: checkins ?? [],
    cheers,
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  const kindLabel = {
    newest: text.cheerKindNewest,
    mostCheered: text.cheerKindMostCheered,
    detailed: text.cheerKindDetailed,
  } as const;
  return (
    <section className="batch61-panel" aria-label={text.cheerTitle}>
      <h4 className="batch61-title">{text.cheerTitle}</h4>
      <p className="batch61-note">
        {text.cheerSummary.replace('{total}', String(summary.total))}
        {summary.last7d > 0 && (
          <> · {text.cheerWeek.replace(
            '{count}', String(summary.last7d))
            .replace('{members}', String(summary.cheerers7d))}</>
        )}
        {summary.cheeredCheckins > 0 && (
          <> · {text.cheerCoverage.replace(
            '{count}', String(summary.cheeredCheckins))
            .replace('{share}', String(summary.coveragePercent))}</>
        )}
      </p>
      <ul className="batch61-rows">
        {summary.rows.map((row) => (
          <li key={`${row.kind}-${row.cheerId}`}
            className="batch61-row-card">
            <strong>{kindLabel[row.kind]} · {row.displayName}</strong>
            <span>{row.excerpt}</span>
            {row.checkinCheers > 1 && (
              <span>{text.cheerRowCount.replace(
                '{count}', String(row.checkinCheers))}</span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch61-note">{text.cheerNote}</p>
    </section>
  );
}

export function MyPostReactionsPanel({
  posts,
}: {
  posts: MyPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch61Tools;
  const summary = useMemo(() => summarizeMyPostReactions({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch61-panel" aria-label={text.reactionsTitle}>
      <h4 className="batch61-title">{text.reactionsTitle}</h4>
      <p className="batch61-note">
        {text.reactionsSummary
          .replace('{posts}', String(summary.posts))
          .replace('{reactions}', String(summary.reactions))
          .replace('{average}', String(summary.average))}
        {' · '}{text.reactionsSplit
          .replace('{likes}', String(summary.likes))
          .replace('{comments}', String(summary.comments))}
      </p>
      <ul className="batch61-lines">
        <li>
          {text.reactionsRecent
            .replace('{count}', String(summary.last30dReactions))
            .replace('{prev}', String(summary.previous30dReactions))}
        </li>
        {summary.photoAverage > 0 && summary.textAverage > 0 && (
          <li>
            {text.reactionsPhotoText
              .replace('{photo}', String(summary.photoAverage))
              .replace('{text}', String(summary.textAverage))}
          </li>
        )}
        {summary.zeroReaction > 0 && (
          <li>{text.reactionsZero.replace(
            '{count}', String(summary.zeroReaction))}</li>
        )}
        {summary.best && (
          <li>
            {text.reactionsBest
              .replace('{reactions}', String(summary.best.reactions))
              .replace('{likes}', String(summary.best.likes))
              .replace('{comments}', String(summary.best.comments))}
            {' — '}{summary.best.excerpt}
          </li>
        )}
      </ul>
      <p className="batch61-note">{text.reactionsNote}</p>
    </section>
  );
}
