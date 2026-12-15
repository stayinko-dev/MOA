import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, relativeTime } from '../../lib/datetime';
import {
  getMyCommentMentions, type FeedPost,
} from '../feed/feedApi';
import type { AppNotification } from '../notifications/notificationsApi';
import {
  buildCollectionShare, scheduledBucket, shiftedScheduledAt,
  sortScheduledPosts, summarizeDraft,
  type CommentMentionRow, type ShareableSavedPost,
} from './batch38Tools';

/**
 * Batch unit 38 panels: draft/scheduled management in the
 * composer, the derived comment-mention inbox in
 * notifications, and saved-collection sharing in MY.
 * Nothing here invents server state: overdue scheduled
 * posts say automatic publishing may be behind, the
 * mention inbox says it is derived from comments, and
 * collection sharing says only a text list goes out.
 */

export function ScheduledDraftManager({
  draftBody, draftTopics, locationTag, scheduledLocal,
  scheduledPosts, busyId, onPublishNow, onReschedule, onCancel,
}: {
  draftBody: string;
  draftTopics: string[];
  locationTag: string;
  scheduledLocal: string;
  scheduledPosts: FeedPost[];
  busyId: string | null;
  onPublishNow: (post: FeedPost) => void;
  onReschedule: (post: FeedPost, scheduledAt: string) => void;
  onCancel: (post: FeedPost) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch38Tools;
  const summary = summarizeDraft({
    body: draftBody, topics: draftTopics, locationTag, scheduledLocal,
  });
  const sorted = sortScheduledPosts(scheduledPosts);
  const hasOverdue = sorted.some((post) => post.scheduledAt
    && scheduledBucket(post.scheduledAt) === 'overdue');

  return (
    <section className="feed-scheduled batch38-manager"
      aria-label={text.managerTitle}>
      <h3>{text.managerTitle}</h3>
      {summary.meaningful ? (
        <p className="batch38-draft-summary">
          {text.draftSummary
            .replace('{chars}', String(summary.chars))
            .replace('{topics}', String(summary.topicCount))}
          {summary.hasLocation ? ` · ${text.draftWithLocation}` : ''}
          {summary.hasSchedule ? ` · ${text.draftWithSchedule}` : ''}
        </p>
      ) : (
        <p className="batch38-draft-summary">{text.draftEmpty}</p>
      )}
      {sorted.length > 0 && (
        <>
          <p className="batch38-scheduled-title">
            {copy.composeTools.scheduledTitle} {sorted.length}
          </p>
          {hasOverdue && (
            <p className="feed-sample-note" role="status">
              {text.scheduledOverdueNote}
            </p>
          )}
          <ul className="feed-scheduled-list">
            {sorted.map((post) => {
              const bucket = post.scheduledAt
                ? scheduledBucket(post.scheduledAt) : 'overdue';
              const plusHour = post.scheduledAt
                ? shiftedScheduledAt(post.scheduledAt, 1) : null;
              const plusDay = post.scheduledAt
                ? shiftedScheduledAt(post.scheduledAt, 24) : null;
              const busy = busyId === post.id;
              return (
                <li key={post.id} className="batch38-scheduled-item">
                  <span>
                    <strong>
                      {post.scheduledAt
                        ? formatDateTime(post.scheduledAt, locale) : ''}
                      {' · '}
                      {text.scheduledBuckets[bucket]}
                    </strong>
                    <span>{post.body.slice(0, 80)}</span>
                  </span>
                  <span className="batch38-scheduled-actions">
                    <button type="button" className="home-inline-link"
                      disabled={busy}
                      onClick={() => onPublishNow(post)}>
                      {text.publishNow}
                    </button>
                    <button type="button" className="home-inline-link"
                      disabled={busy || !plusHour}
                      onClick={() => plusHour
                        && onReschedule(post, plusHour)}>
                      {text.pushOneHour}
                    </button>
                    <button type="button" className="home-inline-link"
                      disabled={busy || !plusDay}
                      onClick={() => plusDay
                        && onReschedule(post, plusDay)}>
                      {text.pushOneDay}
                    </button>
                    <button type="button" className="home-inline-link"
                      disabled={busy}
                      onClick={() => onCancel(post)}>
                      {copy.composeTools.scheduledCancel}
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

export function MentionInboxPanel({ onOpen }: {
  onOpen: (notification: AppNotification) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch38Tools;
  const [items, setItems] = useState<CommentMentionRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyCommentMentions()
      .then((next) => { if (!cancelled) setItems(next); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  // Nothing to show and nothing broken: keep the
  // notifications screen as it was.
  if (!failed && items !== null && items.length === 0) return null;

  return (
    <section className="batch38-mention-inbox"
      aria-label={text.mentionInboxTitle}>
      <h3>{text.mentionInboxTitle}</h3>
      <p className="feed-sample-note">{text.mentionInboxNote}</p>
      {failed ? (
        <p className="feed-empty" role="alert">{text.mentionInboxError}</p>
      ) : items === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : (
        <ul className="batch-list">
          {items.map((item) => (
            <li key={item.id} className="batch-row">
              <button
                type="button" className="batch38-mention-row"
                onClick={() => onOpen({
                  id: `comment-mention-${item.id}`,
                  type: 'mention',
                  actorId: item.authorId,
                  actorName: item.displayName,
                  actorUsername: item.username,
                  postId: item.postId,
                  commentId: item.id,
                  eventId: null,
                  communityId: null,
                  challengeId: null,
                  targetLabel: item.body.slice(0, 80),
                  read: true,
                  createdAt: item.createdAt,
                })}
              >
                <strong>
                  {text.mentionFrom.replace('{name}', item.displayName)}
                </strong>
                <span>{item.body.slice(0, 100)}</span>
                <small>{relativeTime(item.createdAt, locale)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CollectionShareButton({ collectionName, posts }: {
  collectionName: string;
  posts: ShareableSavedPost[];
}) {
  const { copy } = useLocale();
  const text = copy.batch38Tools;
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const share = buildCollectionShare({
    collectionName,
    posts,
    headerTemplate: text.collectionShareHeader,
    lineTemplate: text.collectionShareLine,
    excludedTemplate: text.collectionShareExcluded,
  });

  async function handleShare() {
    setNote(null); setFailed(false);
    try {
      if (navigator.share) {
        await navigator.share({
          title: text.collectionShare, text: share.text,
        });
        return;
      }
      await navigator.clipboard.writeText(share.text);
      setNote(text.collectionShareCopied);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(share.text);
        setNote(text.collectionShareCopied);
      } catch {
        setFailed(true);
      }
    }
  }

  return (
    <div className="batch38-collection-share">
      <p className="feed-sample-note">{text.collectionShareNote}</p>
      <button
        type="button" className="feed-chip"
        disabled={share.included === 0}
        onClick={() => void handleShare()}
      >
        {text.collectionShare}
        {share.included > 0 ? ` (${share.included})` : ''}
      </button>
      {share.included === 0 && (
        <span className="batch38-share-empty">
          {text.collectionShareEmpty}
        </span>
      )}
      {note && <span role="status">{note}</span>}
      {failed && (
        <span className="feed-compose-error" role="alert">
          {text.collectionShareError}
        </span>
      )}
    </div>
  );
}
