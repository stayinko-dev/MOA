import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type {
  Challenge, ChallengeCheckin,
} from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type {
  Attendee, CommunityPost, EventReview, Meetup,
} from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  summarizeAttendeeReviews, summarizeBoardAuthors,
  summarizeChallengeCategoryRank, summarizeCheckinTextHighlights,
  summarizeMyCommentReactions, summarizeMyGroupWeek,
} from './batch68Tools';

/**
 * Batch unit 68 panels, six units, no migration:
 * 1. Home my-group meetups this week under my week schedule.
 * 2. Explore challenge category ranking under meetup regions.
 * 3. Meetup attendee review summary under the rating trend.
 * 4. Group board author summary under board reviews.
 * 5. Challenge check-in text highlights above cheer highlights.
 * 6. My comment reaction summary under comment activity.
 */

export function MyGroupWeekPanel({
  meetups, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  onOpenMeetup?: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch68Tools;
  const summary = useMemo(() => summarizeMyGroupWeek({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch68-panel" aria-label={text.groupWeekTitle}>
      <h4 className="batch68-title">{text.groupWeekTitle}</h4>
      <p className="batch68-note">
        {text.groupWeekSummary
          .replace('{groups}', String(summary.groups))
          .replace('{meetups}', String(summary.meetups))}
        {summary.going > 0 && (
          <> · {text.groupWeekGoing.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.myGoing > 0 && (
          <> · {text.groupWeekMine.replace(
            '{count}', String(summary.myGoing))}</>
        )}
        {summary.free > 0 && (
          <> · {text.groupWeekFree.replace(
            '{count}', String(summary.free))}</>
        )}
        {summary.today > 0 && (
          <> · {text.groupWeekToday.replace(
            '{count}', String(summary.today))}</>
        )}
      </p>
      <ul className="batch68-rows">
        {summary.rows.map((row) => (
          <li key={row.communityId}>
            <button type="button" className="batch68-row-button"
              onClick={() => onOpenMeetup?.(row.nextMeetupId)}>
              <strong>{row.communityName}</strong>
              <span>
                {text.groupWeekRow
                  .replace('{meetups}', String(row.meetups))
                  .replace('{going}', String(row.going))}
                {row.myGoing > 0 && (
                  <> · {text.groupWeekRowMine.replace(
                    '{count}', String(row.myGoing))}</>
                )}
                {row.free > 0 && (
                  <> · {text.groupWeekRowFree.replace(
                    '{count}', String(row.free))}</>
                )}
              </span>
              <span>{text.groupWeekNext
                .replace('{title}', row.nextTitle)
                .replace(
                  '{when}', formatDateTime(row.nextStartsAt, locale))}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch68-note">{text.groupWeekNote}</p>
    </section>
  );
}

export function ChallengeCategoryRankPanel({
  challenges, topicLabel, onPickTopic, onOpenChallenge,
}: {
  challenges: Challenge[] | null;
  topicLabel: (topic: string) => string;
  onPickTopic?: (topic: string) => void;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch68Tools;
  const summary = useMemo(() => summarizeChallengeCategoryRank({
    challenges: challenges ?? [],
  }), [challenges]);
  if (challenges === null || summary.quiet) return null;
  return (
    <section className="batch68-panel"
      aria-label={text.categoryRankTitle}>
      <h4 className="batch68-title">{text.categoryRankTitle}</h4>
      <p className="batch68-note">
        {text.categoryRankSummary
          .replace('{categories}', String(summary.categories))
          .replace('{challenges}', String(summary.challenges))}
        {summary.participants > 0 && (
          <> · {text.categoryRankParticipants.replace(
            '{count}', String(summary.participants))}</>
        )}
        {summary.active > 0 && (
          <> · {text.categoryRankActive.replace(
            '{count}', String(summary.active))}</>
        )}
        {summary.joined > 0 && (
          <> · {text.categoryRankJoined.replace(
            '{count}', String(summary.joined))}</>
        )}
      </p>
      <ul className="batch68-rows">
        {summary.rows.map((row, index) => (
          <li key={row.topic} className="batch68-row-card">
            <strong>{index + 1}. {topicLabel(row.topic)}</strong>
            <span>
              {text.categoryRankRow
                .replace('{challenges}', String(row.challenges))
                .replace('{participants}', String(row.participants))}
              {row.active > 0 && (
                <> · {text.categoryRankRowActive.replace(
                  '{count}', String(row.active))}</>
              )}
              {row.upcoming > 0 && (
                <> · {text.categoryRankRowUpcoming.replace(
                  '{count}', String(row.upcoming))}</>
              )}
              {row.ending7d > 0 && (
                <> · {text.categoryRankRowEnding.replace(
                  '{count}', String(row.ending7d))}</>
              )}
            </span>
            <span>{text.categoryRankTop.replace(
              '{title}', row.topTitle)}</span>
            <span className="batch68-actions">
              {onPickTopic && (
                <button type="button" className="batch68-action"
                  onClick={() => onPickTopic(row.topic)}>
                  {topicLabel(row.topic)}
                </button>
              )}
              {onOpenChallenge && (
                <button type="button" className="batch68-action"
                  onClick={() => onOpenChallenge(row.topChallengeId)}>
                  {row.topTitle}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch68-note">{text.categoryRankNote}</p>
    </section>
  );
}

export function AttendeeReviewPanel({
  attendees, reviews, onOpenMember,
}: {
  attendees: Attendee[] | null;
  reviews: EventReview[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch68Tools;
  const summary = useMemo(() => summarizeAttendeeReviews({
    attendees: attendees ?? [],
    reviews: reviews ?? [],
  }), [attendees, reviews]);
  if (attendees === null || reviews === null
    || summary.quiet) return null;
  return (
    <section className="batch68-panel"
      aria-label={text.attendeeReviewTitle}>
      <h4 className="batch68-title">{text.attendeeReviewTitle}</h4>
      <p className="batch68-note">
        {text.attendeeReviewSummary
          .replace('{reviewed}', String(summary.reviewedAttendees))
          .replace('{attendees}', String(summary.attendees))
          .replace('{percent}', String(summary.coveragePercent))}
        {summary.average !== null && (
          <> · {text.attendeeReviewAverage.replace(
            '{average}', String(summary.average))}</>
        )}
        {summary.positive > 0 && (
          <> · {text.attendeeReviewPositive.replace(
            '{count}', String(summary.positive))}</>
        )}
        {summary.withText > 0 && (
          <> · {text.attendeeReviewText.replace(
            '{count}', String(summary.withText))}</>
        )}
        {summary.otherReviews > 0 && (
          <> · {text.attendeeReviewOther.replace(
            '{count}', String(summary.otherReviews))}</>
        )}
        {summary.mineReviewed && <> · {text.attendeeReviewMine}</>}
      </p>
      {summary.rows.length > 0 && (
        <ul className="batch68-rows">
          {summary.rows.map((row) => (
            <li key={`${row.userId}-${row.createdAt}`}
              className="batch68-row-card">
              <strong>
                {row.displayName || text.attendeeReviewUnknownName}
              </strong>
              <span>
                {text.attendeeReviewRow.replace(
                  '{rating}', String(row.rating))}
                {row.withText && (
                  <> · {text.attendeeReviewRowText}</>
                )}
              </span>
              {onOpenMember && !row.mine && (
                <span className="batch68-actions">
                  <button type="button" className="batch68-action"
                    onClick={() => onOpenMember(row.userId)}>
                    {text.boardAuthorProfile}
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="batch68-note">{text.attendeeReviewNote}</p>
    </section>
  );
}

export function BoardAuthorPanel({
  posts, categoryLabel, onOpenMember,
}: {
  posts: CommunityPost[] | null;
  categoryLabel: (category: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch68Tools;
  const summary = useMemo(() => summarizeBoardAuthors({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null || summary.quiet) return null;
  return (
    <section className="batch68-panel"
      aria-label={text.boardAuthorTitle}>
      <h4 className="batch68-title">{text.boardAuthorTitle}</h4>
      <p className="batch68-note">
        {text.boardAuthorSummary
          .replace('{authors}', String(summary.authors))
          .replace('{posts}', String(summary.posts))}
        {summary.posts30d > 0 && (
          <> · {text.boardAuthorRecent.replace(
            '{count}', String(summary.posts30d))}</>
        )}
        {summary.announcements > 0 && (
          <> · {text.boardAuthorAnnouncements.replace(
            '{count}', String(summary.announcements))}</>
        )}
        {summary.photoPosts > 0 && (
          <> · {text.boardAuthorPhotos.replace(
            '{count}', String(summary.photoPosts))}</>
        )}
        {summary.topSharePercent > 0 && (
          <> · {text.boardAuthorTopShare.replace(
            '{percent}', String(summary.topSharePercent))}</>
        )}
      </p>
      <ul className="batch68-rows">
        {summary.rows.map((row, index) => (
          <li key={row.userId} className="batch68-row-card">
            <strong>
              {index + 1}. {row.displayName
                || text.boardAuthorUnknownName}
              {row.mine && <> · {text.boardAuthorMineBadge}</>}
            </strong>
            <span>
              {text.boardAuthorRow.replace(
                '{posts}', String(row.posts))}
              {row.posts30d > 0 && (
                <> · {text.boardAuthorRowRecent.replace(
                  '{count}', String(row.posts30d))}</>
              )}
              {row.photoPosts > 0 && (
                <> · {text.boardAuthorRowPhotos.replace(
                  '{count}', String(row.photoPosts))}</>
              )}
              {row.categories.length > 0 && (
                <> · {row.categories.map(categoryLabel).join(' · ')}</>
              )}
            </span>
            {onOpenMember && !row.mine && (
              <span className="batch68-actions">
                <button type="button" className="batch68-action"
                  onClick={() => onOpenMember(row.userId)}>
                  {text.boardAuthorProfile}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="batch68-note">{text.boardAuthorNote}</p>
    </section>
  );
}

export function CheckinTextPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers?: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch68Tools;
  const summary = useMemo(() => summarizeCheckinTextHighlights({
    checkins: checkins ?? [],
    cheers,
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  const kindLabel = {
    longest: text.checkinTextLongest,
    mostCheered: text.checkinTextMostCheered,
    latest: text.checkinTextLatest,
  };
  return (
    <section className="batch68-panel"
      aria-label={text.checkinTextTitle}>
      <h4 className="batch68-title">{text.checkinTextTitle}</h4>
      <p className="batch68-note">
        {text.checkinTextSummary
          .replace('{withText}', String(summary.withText))
          .replace('{checkins}', String(summary.checkins))
          .replace('{percent}', String(summary.withTextPercent))}
        {summary.authors > 0 && (
          <> · {text.checkinTextAuthors.replace(
            '{count}', String(summary.authors))}</>
        )}
        {summary.averageLength > 0 && (
          <> · {text.checkinTextAverage.replace(
            '{count}', String(summary.averageLength))}</>
        )}
        {summary.recent7d > 0 && (
          <> · {text.checkinTextRecent.replace(
            '{count}', String(summary.recent7d))}</>
        )}
        {summary.photoAndText > 0 && (
          <> · {text.checkinTextPhoto.replace(
            '{count}', String(summary.photoAndText))}</>
        )}
      </p>
      <ul className="batch68-rows">
        {summary.highlights.map((row) => (
          <li key={row.checkinId} className="batch68-row-card">
            <strong>
              {kindLabel[row.kind]} · {row.displayName
                || text.checkinTextUnknownName}
            </strong>
            <span>“{row.body}”</span>
            <span>
              {row.checkinDate}
              {row.cheers > 0 && (
                <> · {text.checkinTextCheers.replace(
                  '{count}', String(row.cheers))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch68-note">{text.checkinTextNote}</p>
    </section>
  );
}

type ReplyRow = {
  id: string; parentId: string | null; userId: string;
  mine: boolean; createdAt: string;
};

export function MyCommentReactionPanel() {
  const { copy } = useLocale();
  const text = copy.batch68Tools;
  const [mine, setMine] = useState<MyCommentRow[] | null>(null);
  const [replies, setReplies] = useState<ReplyRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then(async (rows) => {
        if (cancelled) return;
        setMine(rows);
        const supabase = getSupabaseClient();
        if (!supabase || rows.length === 0) {
          if (!cancelled) setReplies([]);
          return;
        }
        const { data: sessionData } = await supabase.auth.getSession();
        const myId = sessionData.session?.user.id ?? '';
        const { data, error } = await supabase
          .from('comments')
          .select('id,parent_id,user_id,created_at')
          .in('parent_id', rows.map((row) => row.id))
          .order('created_at', { ascending: false })
          .limit(500);
        if (cancelled) return;
        setReplies(error || !data ? [] : (data as any[]).map((row) => ({
          id: row.id ?? '',
          parentId: row.parent_id ?? null,
          userId: row.user_id ?? '',
          mine: row.user_id === myId,
          createdAt: row.created_at ?? '',
        })));
      })
      .catch(() => {
        if (!cancelled) {
          setMine([]);
          setReplies([]);
        }
      });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMyCommentReactions({
    myComments: mine ?? [],
    replies: replies ?? [],
  }), [mine, replies]);
  if (mine === null || replies === null || summary.quiet) return null;
  return (
    <section className="batch68-panel"
      aria-label={text.commentReactionTitle}>
      <h4 className="batch68-title">{text.commentReactionTitle}</h4>
      <p className="batch68-note">
        {text.commentReactionSummary
          .replace('{replies}', String(summary.replies))
          .replace('{replied}', String(summary.repliedComments))
          .replace('{total}', String(summary.myComments))
          .replace('{percent}', String(summary.coveragePercent))}
        {summary.repliers > 0 && (
          <> · {text.commentReactionRepliers.replace(
            '{count}', String(summary.repliers))}</>
        )}
        {summary.replies7d > 0 && (
          <> · {text.commentReactionWeek.replace(
            '{count}', String(summary.replies7d))}</>
        )}
        {summary.replies30d > 0 && (
          <> · {text.commentReactionMonth.replace(
            '{count}', String(summary.replies30d))}</>
        )}
        {summary.averagePerReplied > 0 && (
          <> · {text.commentReactionAverage.replace(
            '{count}', String(summary.averagePerReplied))}</>
        )}
      </p>
      {summary.topComment && summary.topComment.body !== '' ? (
        <p className="batch68-note">{text.commentReactionTop
          .replace('{body}', summary.topComment.body)
          .replace('{count}', String(summary.topComment.replies))}</p>
      ) : summary.replies === 0 ? (
        <p className="batch68-note">{text.commentReactionNone}</p>
      ) : null}
      <p className="batch68-note">{text.commentReactionNote}</p>
    </section>
  );
}
