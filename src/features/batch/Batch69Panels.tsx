import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, Meetup,
} from '../meetups/meetupsApi';
import {
  summarizeAttendeeComments, summarizeCheckinPhotoAuthors,
  summarizeGroupRegionRank, summarizeHashtagAuthors,
  summarizeMeetupTopicRank, summarizeSavedTopics,
} from './batch69Tools';

/**
 * Batch unit 69 panels, six units, no migration:
 * 1. Feed hashtag authors under trending hashtags.
 * 2. Explore meetup topic ranking under challenge topics.
 * 3. Meetup attendee comment activity under attendee
 *    activity.
 * 4. Group member region ranking under member regions.
 * 5. Challenge check-in photo authors under check-in text
 *    highlights.
 * 6. My saved topics above the saved collections.
 */

export function HashtagAuthorsPanel({
  posts, onOpenMember, onPickHashtag,
}: {
  posts: FeedPost[] | null;
  onOpenMember?: (userId: string) => void;
  onPickHashtag?: (tag: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch69Tools;
  const summary = useMemo(() => summarizeHashtagAuthors({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch69-panel"
      aria-label={text.hashtagAuthorTitle}>
      <h4 className="batch69-title">{text.hashtagAuthorTitle}</h4>
      <p className="batch69-note">
        {text.hashtagAuthorSummary
          .replace('{posts}', String(summary.taggedPosts))
          .replace('{authors}', String(summary.authors))
          .replace('{tags}', String(summary.tags))}
        {summary.myTagged > 0 && (
          <> · {text.hashtagAuthorMine.replace(
            '{count}', String(summary.myTagged))}</>
        )}
      </p>
      <ul className="batch69-rows">
        {summary.rows.map((row) => (
          <li key={row.authorId} className="batch69-row-card">
            <strong>{row.displayName || row.username}</strong>
            <span>
              {text.hashtagAuthorRow
                .replace('{posts}', String(row.posts))
                .replace('{tags}', String(row.tags))
                .replace('{reactions}', String(row.reactions))
                .replace('{tag}', row.topTag)}
            </span>
            <span className="batch69-actions">
              {onOpenMember && (
                <button type="button" className="batch69-action"
                  onClick={() => onOpenMember(row.authorId)}>
                  {row.displayName || row.username}
                </button>
              )}
              {onPickHashtag && row.topTag && (
                <button type="button" className="batch69-action"
                  onClick={() => onPickHashtag(row.topTag)}>
                  #{row.topTag}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch69-note">{text.hashtagAuthorNote}</p>
    </section>
  );
}

export function MeetupTopicRankPanel({
  meetups, topicLabel, onPickTopic, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch69Tools;
  const summary = useMemo(() => summarizeMeetupTopicRank({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch69-panel"
      aria-label={text.meetupTopicTitle}>
      <h4 className="batch69-title">{text.meetupTopicTitle}</h4>
      <p className="batch69-note">
        {text.meetupTopicSummary
          .replace('{meetups}', String(summary.meetups))
          .replace('{topics}', String(summary.topics))}
        {summary.going > 0 && (
          <> · {text.meetupTopicGoing.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.free > 0 && (
          <> · {text.meetupTopicFree.replace(
            '{count}', String(summary.free))}</>
        )}
      </p>
      <ul className="batch69-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch69-row-card">
            <strong>{index + 1}. {topicLabel(row.topic)}</strong>
            <span>
              {text.meetupTopicRow
                .replace('{meetups}', String(row.meetups))
                .replace('{going}', String(row.going))
                .replace('{groups}', String(row.groups))}
              {row.free > 0 && (
                <> · {text.meetupTopicRowFree.replace(
                  '{count}', String(row.free))}</>
              )}
              {row.soon7d > 0 && (
                <> · {text.meetupTopicRowSoon.replace(
                  '{count}', String(row.soon7d))}</>
              )}
              {row.seatsLeft !== null && row.seatsLeft > 0 && (
                <> · {text.meetupTopicRowSeats.replace(
                  '{count}', String(row.seatsLeft))}</>
              )}
            </span>
            <span>{text.meetupTopicNext
              .replace('{title}', row.nextTitle)
              .replace(
                '{when}', formatDateTime(row.nextStartsAt, locale))}</span>
            <span className="batch69-actions">
              {onPickTopic && (
                <button type="button" className="batch69-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenMeetup && (
                <button type="button" className="batch69-action"
                  onClick={() => onOpenMeetup(row.nextMeetupId)}>
                  {row.nextTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch69-note">{text.meetupTopicNote}</p>
    </section>
  );
}

export function AttendeeCommentsPanel({
  attendees, onOpenMember,
}: {
  attendees: Attendee[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch69Tools;
  const [comments, setComments] = useState<{
    userId: string; postId: string;
    parentId: string | null; createdAt: string;
  }[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !attendees || attendees.length === 0) return;
      const ids = [...new Set(attendees.map((a) => a.userId))];
      const since = new Date(
        Date.now() - 30 * 86_400_000).toISOString();
      const rows = await supabase.from('comments')
        .select('user_id,post_id,parent_id,created_at')
        .in('user_id', ids).gte('created_at', since)
        .limit(10000);
      if (cancelled || rows.error || !rows.data) return;
      setComments((rows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        postId: row.post_id ?? '',
        parentId: row.parent_id ?? null,
        createdAt: row.created_at ?? '',
      })));
    })();
    return () => { cancelled = true; };
  }, [attendees]);

  const summary = useMemo(() => summarizeAttendeeComments({
    attendees: attendees ?? [],
    comments: comments ?? [],
  }), [attendees, comments]);
  if (attendees === null || comments === null
    || summary.quiet) return null;
  return (
    <section className="batch69-panel"
      aria-label={text.attendeeCommentTitle}>
      <h4 className="batch69-title">{text.attendeeCommentTitle}</h4>
      <p className="batch69-note">
        {text.attendeeCommentSummary
          .replace('{commenters}', String(summary.commenters))
          .replace('{attendees}', String(summary.attendees))
          .replace('{comments}', String(summary.comments))}
        {summary.replies > 0 && (
          <> · {text.attendeeCommentReplies.replace(
            '{count}', String(summary.replies))}</>
        )}
        {summary.posts > 0 && (
          <> · {text.attendeeCommentPosts.replace(
            '{count}', String(summary.posts))}</>
        )}
        {summary.active7d > 0 && (
          <> · {text.attendeeCommentActive7d.replace(
            '{count}', String(summary.active7d))}</>
        )}
      </p>
      <ul className="batch69-rows">
        {summary.rows.map((row) => (
          <li key={row.userId}>
            <button type="button" className="batch69-row-button"
              onClick={() => onOpenMember?.(row.userId)}>
              <strong>{row.displayName}</strong>
              <span>
                {text.attendeeCommentRow
                  .replace('{comments}', String(row.comments))
                  .replace('{replies}', String(row.replies))
                  .replace('{posts}', String(row.posts))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch69-note">{text.attendeeCommentNote}</p>
    </section>
  );
}

export function GroupRegionRankPanel({
  members,
}: {
  members: CommunityMember[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch69Tools;
  const summary = useMemo(() => summarizeGroupRegionRank({
    members: members ?? [],
  }), [members]);
  if (members === null || summary.quiet) return null;
  return (
    <section className="batch69-panel"
      aria-label={text.regionRankTitle}>
      <h4 className="batch69-title">{text.regionRankTitle}</h4>
      <p className="batch69-note">
        {text.regionRankSummary
          .replace('{known}', String(summary.known))
          .replace('{kinds}', String(summary.kinds))}
        {summary.unknown > 0 && (
          <> · {text.regionRankUnknown.replace(
            '{count}', String(summary.unknown))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.regionRankTop.replace(
            '{percent}', String(summary.topSharePercent))}</>
        )}
        {summary.myRegion && summary.myRank !== null && (
          <> · {text.regionRankMine
            .replace('{region}', summary.myRegion)
            .replace('{rank}', String(summary.myRank))}</>
        )}
      </p>
      <ul className="batch69-lines">
        {summary.rows.map((row, index) => (
          <li key={row.region}>
            {index + 1}. {row.region} ·{' '}
            {text.regionRankRow
              .replace('{members}', String(row.members))
              .replace('{share}', String(row.sharePercent))}
            {row.new30d > 0 && (
              <> · {text.regionRankRowNew.replace(
                '{count}', String(row.new30d))}</>
            )}
            {row.managers > 0 && (
              <> · {text.regionRankRowManagers.replace(
                '{count}', String(row.managers))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch69-note">{text.regionRankNote}</p>
    </section>
  );
}

export function CheckinPhotoAuthorsPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch69Tools;
  const summary = useMemo(() => summarizeCheckinPhotoAuthors({
    checkins: checkins ?? [],
    cheerCounts: Object.fromEntries(
      Object.entries(cheers).map(
        ([id, rows]) => [id, rows.length])),
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch69-panel"
      aria-label={text.photoAuthorTitle}>
      <h4 className="batch69-title">{text.photoAuthorTitle}</h4>
      <p className="batch69-note">
        {text.photoAuthorSummary
          .replace('{photos}', String(summary.photos))
          .replace('{authors}', String(summary.authors))}
        {summary.cheeredPhotos > 0 && (
          <> · {text.photoAuthorCheered.replace(
            '{count}', String(summary.cheeredPhotos))}</>
        )}
        {summary.myPhotos > 0 && (
          <> · {text.photoAuthorMine.replace(
            '{count}', String(summary.myPhotos))}</>
        )}
      </p>
      <ul className="batch69-lines">
        {summary.rows.map((row, index) => (
          <li key={row.userId}>
            {index + 1}. {row.displayName} ·{' '}
            {text.photoAuthorRow
              .replace('{photos}', String(row.photos))
              .replace('{cheers}', String(row.cheers))}
          </li>
        ))}
      </ul>
      <p className="batch69-note">{text.photoAuthorNote}</p>
    </section>
  );
}

export function SavedTopicsPanel({
  posts, topicLabel, onOpenPost,
}: {
  posts: FeedPost[] | null;
  topicLabel: (topic: string) => string;
  onOpenPost?: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch69Tools;
  const summary = useMemo(() => summarizeSavedTopics({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch69-panel"
      aria-label={text.savedTopicTitle}>
      <h4 className="batch69-title">{text.savedTopicTitle}</h4>
      <p className="batch69-note">
        {text.savedTopicSummary
          .replace('{saved}', String(summary.saved))
          .replace('{withTopic}', String(summary.withTopic))
          .replace('{kinds}', String(summary.kinds))}
        {summary.noTopic > 0 && (
          <> · {text.savedTopicNoTopic.replace(
            '{count}', String(summary.noTopic))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.savedTopicTop.replace(
            '{percent}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch69-rows">
        {summary.rows.map((row) => (
          <li key={row.topic}>
            <button type="button" className="batch69-row-button"
              onClick={() => {
                const post = (posts ?? []).find(
                  (item) => item.id === row.latestPostId);
                if (post) onOpenPost?.(post);
              }}>
              <strong>{topicLabel(row.topic)}</strong>
              <span>
                {text.savedTopicRow
                  .replace('{posts}', String(row.posts))
                  .replace('{share}', String(row.sharePercent))
                  .replace('{authors}', String(row.authors))}
                {row.photoPosts > 0 && (
                  <> · {text.savedTopicRowPhoto.replace(
                    '{count}', String(row.photoPosts))}</>
                )}
                {row.reactions > 0 && (
                  <> · {text.savedTopicRowReactions.replace(
                    '{count}', String(row.reactions))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch69-note">{text.savedTopicNote}</p>
    </section>
  );
}
