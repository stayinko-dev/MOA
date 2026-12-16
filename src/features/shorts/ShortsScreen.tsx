import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import { useLocale } from '../../i18n/locale';
import { relativeTime } from '../../lib/datetime';
import {
  addComment, deleteComment, getComments, toggleLike, toggleSave,
  type PostComment,
} from '../feed/feedApi';
import { ReportDialog, type ReportTarget } from '../safety/ReportDialog';
import {
  captionPreview, getShorts, parseStoredMuted, serializeMuted,
  SHORTS_MUTED_KEY, type ShortPost,
} from './shortsApi';
import {
  parseShortsHistory, recordShortWatch, serializeShortsHistory,
  shortProgressPercent, shortsResumeTarget, visibleShortsHistory,
  SHORTS_HISTORY_KEY, type ShortWatchEntry,
} from '../batch/batch45Tools';
import './shorts.css';

/**
 * Vertical full-screen Shorts feed. Scroll-snapped cards; the card that is
 * mostly visible plays (muted by default, remembered per device), the rest
 * pause. A Short is an ordinary video post, so comments, saving, sharing
 * and reporting reuse the feed/safety flows and their RLS unchanged.
 * Sample entries have no video file and show a labeled poster instead of
 * pretending to play; their save/share/report actions stay disabled.
 */
export function ShortsScreen() {
  const { copy, locale } = useLocale();
  const [shorts, setShorts] = useState<ShortPost[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      return parseStoredMuted(window.localStorage.getItem(SHORTS_MUTED_KEY));
    } catch {
      return true;
    }
  });
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [expandedCaptions, setExpandedCaptions] = useState<Set<string>>(new Set());
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState<string | null>(null);
  const [commentsFor, setCommentsFor] = useState<ShortPost | null>(null);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [commentsFailed, setCommentsFailed] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const cardRefs = useRef(new Map<string, HTMLElement>());
  // Batch unit 45: watch history / continue watching, device only.
  const [history, setHistory] = useState<ShortWatchEntry[]>(() => {
    try {
      return parseShortsHistory(
        window.localStorage.getItem(SHORTS_HISTORY_KEY));
    } catch { return []; }
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const historyRef = useRef(history);
  historyRef.current = history;
  const saveHistory = useCallback((next: ShortWatchEntry[]) => {
    setHistory(next);
    try {
      window.localStorage.setItem(
        SHORTS_HISTORY_KEY, serializeShortsHistory(next));
    } catch { /* private mode: history lasts for this session */ }
  }, []);
  const noteWatch = useCallback((
    id: string, positionSec?: number, durationSec?: number,
  ) => {
    saveHistory(recordShortWatch(historyRef.current, {
      id, watchedAt: Date.now(), positionSec, durationSec,
    }));
  }, [saveHistory]);
  const pendingLikes = useRef(new Set<string>());
  const pendingSaves = useRef(new Set<string>());
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetOpen = commentsFor !== null;
  useFocusTrap(sheetRef, sheetOpen, () => setCommentsFor(null));

  const load = useCallback(async () => {
    setShorts(null); setFailed(false);
    try {
      const result = await getShorts();
      setShorts(result.shorts); setIsSample(result.sample);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  // Remember the sound default on this device only.
  useEffect(() => {
    try {
      window.localStorage.setItem(SHORTS_MUTED_KEY, serializeMuted(muted));
    } catch {
      // Private mode etc.: the toggle still works for this session.
    }
    videoRefs.current.forEach((video) => { video.muted = muted; });
  }, [muted]);

  // Autoplay the mostly-visible video, pause everything else. While the
  // comment sheet or report dialog is open, everything stays paused.
  useEffect(() => {
    if (!shorts) return;
    if (sheetOpen || reportTarget) {
      videoRefs.current.forEach((video) => video.pause());
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target as HTMLVideoElement;
        const shortId = video.dataset.shortId;
        if (entry.intersectionRatio >= 0.6) {
          video.muted = muted;
          void video.play().catch(() => { /* autoplay refusal: tap to play */ });
          if (shortId) {
            noteWatch(shortId, video.currentTime,
              Number.isFinite(video.duration) ? video.duration : undefined);
          }
        } else {
          video.pause();
          if (shortId && video.currentTime > 0) {
            noteWatch(shortId, video.currentTime,
              Number.isFinite(video.duration) ? video.duration : undefined);
          }
        }
      });
    }, { threshold: [0, 0.6, 1] });
    videoRefs.current.forEach((video) => observer.observe(video));
    return () => observer.disconnect();
  }, [shorts, muted, sheetOpen, reportTarget, noteWatch]);

  function togglePlay(short: ShortPost) {
    const video = videoRefs.current.get(short.id);
    if (!video) return;
    if (video.paused) {
      video.muted = muted;
      void video.play().catch(() => {});
      setPausedId(null);
    } else {
      video.pause();
      setPausedId(short.id);
    }
  }

  function patchShort(postId: string, patch: Partial<ShortPost>) {
    setShorts((prev) => (prev ?? []).map((s) => (
      s.id === postId ? { ...s, ...patch } : s
    )));
    setCommentsFor((prev) => (prev && prev.id === postId ? { ...prev, ...patch } : prev));
  }

  async function handleToggleLike(short: ShortPost) {
    if (pendingLikes.current.has(short.id)) return;
    const next = !short.likedByMe;
    setActionError(null);
    patchShort(short.id, {
      likedByMe: next,
      likeCount: Math.max(0, short.likeCount + (next ? 1 : -1)),
    });
    if (short.sample) return;
    pendingLikes.current.add(short.id);
    try {
      await toggleLike(short.id, short.likedByMe);
    } catch {
      patchShort(short.id, { likedByMe: short.likedByMe, likeCount: short.likeCount });
      setActionError(copy.feed.likeError);
    } finally {
      pendingLikes.current.delete(short.id);
    }
  }

  async function handleToggleSave(short: ShortPost) {
    if (short.sample || pendingSaves.current.has(short.id)) return;
    const next = !short.savedByMe;
    setActionError(null); setActionNote(null);
    patchShort(short.id, { savedByMe: next });
    pendingSaves.current.add(short.id);
    try {
      await toggleSave(short.id, short.savedByMe);
      if (next) setActionNote(copy.shorts.saved);
    } catch {
      patchShort(short.id, { savedByMe: short.savedByMe });
      setActionError(copy.feed.saveError);
    } finally {
      pendingSaves.current.delete(short.id);
    }
  }

  async function handleShare(short: ShortPost) {
    if (short.sample) return;
    // No per-Short route yet, so share the app link with the caption,
    // matching the feed share flow.
    const url = `${window.location.origin}${window.location.pathname}`;
    const text = short.body.slice(0, 120);
    setActionError(null); setActionNote(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: copy.brand, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setActionNote(copy.shorts.shareCopied);
    } catch (error) {
      // Dismissing the share sheet is not an error.
      if (error instanceof Error && error.name === 'AbortError') return;
      setActionError(copy.shorts.shareError);
    }
  }

  const loadComments = useCallback(async (postId: string) => {
    setComments(null); setCommentsFailed(false);
    try {
      setComments(await getComments(postId));
    } catch {
      setCommentsFailed(true);
    }
  }, []);

  function openComments(short: ShortPost) {
    setCommentsFor(short);
    setCommentDraft(''); setReplyTo(null); setCommentError(null);
    if (short.sample) setComments([]);
    else void loadComments(short.id);
  }

  function adjustCommentCount(postId: string, delta: number) {
    setShorts((prev) => (prev ?? []).map((s) => (
      s.id === postId
        ? { ...s, commentCount: Math.max(0, s.commentCount + delta) }
        : s
    )));
    setCommentsFor((prev) => (prev && prev.id === postId
      ? { ...prev, commentCount: Math.max(0, prev.commentCount + delta) }
      : prev));
  }

  async function handleAddComment() {
    if (!commentsFor || commentsFor.sample || !commentDraft.trim() || commentBusy) return;
    setCommentBusy(true); setCommentError(null);
    try {
      await addComment(commentsFor.id, commentDraft, replyTo?.id ?? null);
      setCommentDraft(''); setReplyTo(null);
      adjustCommentCount(commentsFor.id, 1);
      await loadComments(commentsFor.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setCommentError(
        message === 'personal-data' || message.includes('personal data')
          ? copy.feed.personalDataError
          : message === 'rate-limited' || message.includes('rate limit')
            ? copy.feed.rateLimitError
            : message.includes('suspended')
              ? copy.feed.suspendedError
              : copy.feed.commentError,
      );
    } finally {
      setCommentBusy(false);
    }
  }

  async function handleDeleteComment(comment: PostComment) {
    if (!commentsFor || commentBusy) return;
    setCommentBusy(true); setCommentError(null);
    try {
      await deleteComment(comment.id);
      // Deleting a top-level comment cascades to its replies in the DB.
      const removed = 1 + comment.replies.length;
      setComments((prev) => (prev ?? [])
        .filter((c) => c.id !== comment.id)
        .map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== comment.id) })));
      adjustCommentCount(commentsFor.id, -removed);
    } catch {
      setCommentError(copy.feed.commentDeleteError);
    } finally {
      setCommentBusy(false);
    }
  }

  const jumpToShort = (entry: ShortWatchEntry) => {
    setHistoryOpen(false);
    setResumeDismissed(true);
    cardRefs.current.get(entry.id)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const video = videoRefs.current.get(entry.id);
    if (video && entry.positionSec > 1
      && (!Number.isFinite(video.duration)
        || entry.positionSec < video.duration)) {
      try { video.currentTime = entry.positionSec; } catch { /* seek best-effort */ }
    }
  };

  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;

  if (failed) {
    return (
      <section className="shorts-state" role="alert">
        <h2 className="shorts-title">{copy.shorts.title}</h2>
        <p>{copy.shorts.loadError}</p>
        <button type="button" className="shorts-retry" onClick={() => void load()}>
          {copy.shorts.retry}
        </button>
      </section>
    );
  }

  if (shorts === null) {
    return (
      <section className="shorts-state" role="status" aria-label={copy.shorts.loading}>
        <h2 className="shorts-title">{copy.shorts.title}</h2>
        <div className="shorts-skeleton" />
        <p>{copy.shorts.loading}</p>
      </section>
    );
  }

  return (
    <section className="shorts-screen">
      <div className="shorts-head">
        <h2 className="shorts-title">{copy.shorts.title}</h2>
        <span className="shorts-head-actions">
          <button
            type="button"
            className="shorts-mute"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((prev) => !prev)}
          >
            {copy.batch45Tools.historyToggle}
          </button>
          <button
            type="button"
            className="shorts-mute"
            aria-pressed={!muted}
            onClick={() => setMuted((prev) => !prev)}
          >
            {muted ? copy.shorts.unmute : copy.shorts.mute}
          </button>
        </span>
      </div>
      {isSample && <p className="shorts-sample-note">{copy.shorts.sampleNote}</p>}
      {(() => {
        const resume = resumeDismissed || isSample ? null
          : shortsResumeTarget(history, shorts.map((s) => s.id));
        const watched = visibleShortsHistory(
          history, shorts.map((s) => s.id));
        return (
          <>
            {resume && (
              <div className="batch45-resume" role="status">
                <span>
                  <strong>{copy.batch45Tools.resumeTitle}</strong>
                  {' '}{copy.batch45Tools.resumeLine}
                </span>
                <span className="batch45-resume-actions">
                  <button type="button" className="batch45-resume-go"
                    onClick={() => jumpToShort(resume)}>
                    {copy.batch45Tools.resumeButton}
                  </button>
                  <button type="button" className="batch45-resume-skip"
                    onClick={() => setResumeDismissed(true)}>
                    {copy.batch45Tools.resumeDismiss}
                  </button>
                </span>
              </div>
            )}
            {historyOpen && (
              <section className="batch45-history"
                aria-label={copy.batch45Tools.historyTitle}>
                <div className="batch45-history-head">
                  <h3>{copy.batch45Tools.historyTitle}</h3>
                  {history.length > 0 && (
                    <button type="button" className="batch45-history-clear"
                      onClick={() => saveHistory([])}>
                      {copy.batch45Tools.historyClear}
                    </button>
                  )}
                </div>
                {watched.length === 0 ? (
                  <p className="batch45-note">
                    {copy.batch45Tools.historyEmpty}</p>
                ) : (
                  <ul className="batch45-history-list">
                    {watched.map((entry) => {
                      const short = shorts.find((s) => s.id === entry.id);
                      if (!short) return null;
                      const percent = shortProgressPercent(entry);
                      return (
                        <li key={entry.id}>
                          <button type="button"
                            className="batch45-history-item"
                            onClick={() => jumpToShort(entry)}>
                            <span>
                              <strong>{short.displayName}</strong>
                              {' '}{short.body.slice(0, 60)}
                            </span>
                            <span className="batch45-history-meta">
                              {percent !== null
                                ? copy.batch45Tools.watchedProgress
                                  .replace('{percent}', String(percent))
                                : copy.batch45Tools.watchedBadge}
                              {' · '}{relativeTime(
                                new Date(entry.watchedAt).toISOString(),
                                locale)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="batch45-note">
                  {copy.batch45Tools.historyNote}</p>
              </section>
            )}
          </>
        );
      })()}
      {actionError && <p className="shorts-like-error" role="alert">{actionError}</p>}
      {actionNote && <p className="shorts-action-note" role="status">{actionNote}</p>}

      <div className="shorts-feed">
        {shorts.map((short) => {
          const expanded = expandedCaptions.has(short.id);
          const caption = captionPreview(short.body, expanded);
          return (
            <article key={short.id} className="shorts-card"
              ref={(el) => {
                if (el) cardRefs.current.set(short.id, el);
                else cardRefs.current.delete(short.id);
              }}>
              {short.videoUrl ? (
                <video
                  ref={(el) => {
                    if (el) videoRefs.current.set(short.id, el);
                    else videoRefs.current.delete(short.id);
                  }}
                  className="shorts-video"
                  data-short-id={short.id}
                  src={short.videoUrl}
                  muted={muted}
                  loop
                  playsInline
                  preload="metadata"
                  aria-label={copy.shorts.videoLabel}
                  onClick={() => togglePlay(short)}
                />
              ) : (
                <img className="shorts-video" src={short.posterUrl ?? ''} alt="" loading="lazy" decoding="async" />
              )}
              {short.videoUrl && pausedId === short.id && (
                <span className="shorts-paused" aria-hidden="true">▶</span>
              )}
              <div className="shorts-overlay">
                <div className="shorts-overlay-main">
                  <p className="shorts-author">
                    <strong>{short.displayName}</strong>
                    <span>@{short.username}</span>
                    {short.sample && (
                      <span className="shorts-sample-badge">{copy.feed.sampleBadge}</span>
                    )}
                    {!short.sample
                      && history.some((entry) => entry.id === short.id) && (
                      <span className="batch45-watched-badge">
                        {copy.batch45Tools.watchedBadge}
                      </span>
                    )}
                  </p>
                  <p className="shorts-body">
                    {caption.text}
                    {(caption.truncated || expanded) && short.body.trim().length > 96 && (
                      <button
                        type="button"
                        className="shorts-caption-toggle"
                        aria-expanded={expanded}
                        onClick={() => setExpandedCaptions((prev) => {
                          const next = new Set(prev);
                          if (next.has(short.id)) next.delete(short.id);
                          else next.add(short.id);
                          return next;
                        })}
                      >
                        {expanded ? copy.shorts.captionLess : copy.shorts.captionMore}
                      </button>
                    )}
                  </p>
                  {short.topics.length > 0 && (
                    <ul className="shorts-topics">
                      {short.topics.map((t) => <li key={t}>{topicLabel(t)}</li>)}
                    </ul>
                  )}
                  {short.sample && <p className="shorts-poster-note">{copy.shorts.posterNote}</p>}
                </div>
                <div className="shorts-actions">
                  <button
                    type="button"
                    className={short.likedByMe ? 'shorts-action is-liked' : 'shorts-action'}
                    aria-pressed={short.likedByMe}
                    aria-label={copy.feed.likes}
                    onClick={() => void handleToggleLike(short)}
                  >
                    <span aria-hidden="true">{short.likedByMe ? '♥' : '♡'}</span>
                    {short.likeCount}
                  </button>
                  <button
                    type="button"
                    className="shorts-action"
                    aria-label={copy.feed.comments}
                    onClick={() => openComments(short)}
                  >
                    <span aria-hidden="true">💬</span>
                    {short.commentCount}
                  </button>
                  <button
                    type="button"
                    className={short.savedByMe ? 'shorts-action is-saved' : 'shorts-action'}
                    aria-pressed={short.savedByMe}
                    aria-label={short.savedByMe ? copy.shorts.unsave : copy.shorts.save}
                    disabled={short.sample}
                    title={short.sample ? copy.shorts.sampleActionNote : undefined}
                    onClick={() => void handleToggleSave(short)}
                  >
                    <span aria-hidden="true">{short.savedByMe ? '🔖' : '🏷️'}</span>
                  </button>
                  <button
                    type="button"
                    className="shorts-action"
                    aria-label={copy.shorts.share}
                    disabled={short.sample}
                    title={short.sample ? copy.shorts.sampleActionNote : undefined}
                    onClick={() => void handleShare(short)}
                  >
                    <span aria-hidden="true">↗</span>
                  </button>
                  {!short.sample && !short.mine && (
                    <button
                      type="button"
                      className="shorts-action"
                      aria-label={copy.safety.reportPost}
                      onClick={() => setReportTarget({
                        targetType: 'post',
                        targetId: short.id,
                        snapshot: {
                          body: short.body, username: short.username,
                          authorId: short.authorId, mediaType: 'video',
                        },
                      })}
                    >
                      <span aria-hidden="true">⚑</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <p className="shorts-hint">{copy.shorts.hint}</p>

      {commentsFor && (
        <div className="shorts-sheet-overlay">
          <div
            className="shorts-sheet"
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={copy.shorts.commentsTitle}
            tabIndex={-1}
          >
            <div className="shorts-sheet-head">
              <h3>{copy.shorts.commentsTitle} · {commentsFor.commentCount}</h3>
              <button
                type="button"
                className="shorts-sheet-close"
                aria-label={copy.shorts.closeComments}
                onClick={() => setCommentsFor(null)}
              >
                ✕
              </button>
            </div>
            {commentsFor.sample ? (
              <p className="feed-empty">{copy.feed.sampleCommentNote}</p>
            ) : commentsFailed ? (
              <>
                <p className="feed-empty" role="alert">{copy.feed.commentLoadError}</p>
                <button
                  type="button"
                  className="shorts-retry"
                  onClick={() => void loadComments(commentsFor.id)}
                >
                  {copy.shorts.retry}
                </button>
              </>
            ) : comments === null ? (
              <p className="feed-empty" role="status">{copy.feed.loading}</p>
            ) : comments.length === 0 ? (
              <p className="feed-empty">{copy.feed.commentEmpty}</p>
            ) : (
              <ul className="feed-comment-list shorts-comment-list">
                {comments.map((comment) => (
                  <li key={comment.id} className="feed-comment-group">
                    {[comment, ...comment.replies].map((item, index) => (
                      <div
                        key={item.id}
                        className={index > 0 ? 'feed-comment is-reply' : 'feed-comment'}
                      >
                        <span className="feed-avatar" aria-hidden="true">
                          {item.displayName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="feed-comment-main">
                          <p className="feed-comment-head">
                            <strong>{item.displayName}</strong>
                            <span>@{item.username} · {relativeTime(item.createdAt, locale)}</span>
                          </p>
                          <p className="feed-comment-body">{item.body}</p>
                          <button
                            type="button"
                            className="feed-comment-reply"
                            onClick={() => setReplyTo(comment)}
                          >
                            {copy.feed.reply}
                          </button>
                        </div>
                        {item.mine ? (
                          <button
                            type="button"
                            className="feed-comment-delete"
                            disabled={commentBusy}
                            onClick={() => void handleDeleteComment(item)}
                          >
                            {copy.feed.commentDelete}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="safety-action"
                            onClick={() => setReportTarget({
                              targetType: 'comment',
                              targetId: item.id,
                              snapshot: {
                                body: item.body, username: item.username,
                                authorId: item.authorId,
                              },
                            })}
                          >
                            {copy.safety.reportComment}
                          </button>
                        )}
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            )}
            {commentError && (
              <p className="feed-compose-error" role="alert">{commentError}</p>
            )}
            {!commentsFor.sample && (
              <div className="feed-comment-form">
                {replyTo && (
                  <p className="feed-replying-to">
                    {copy.feed.replyingTo.replace('{name}', replyTo.displayName)}
                    <button type="button" onClick={() => setReplyTo(null)}>
                      {copy.feed.cancelReply}
                    </button>
                  </p>
                )}
                <textarea
                  className="feed-comment-editor"
                  value={commentDraft}
                  maxLength={1000}
                  placeholder={replyTo ? copy.feed.replyPlaceholder : copy.feed.commentPlaceholder}
                  aria-label={copy.feed.addComment}
                  onChange={(event) => setCommentDraft(event.target.value)}
                />
                <button
                  type="button"
                  className="feed-comment-submit"
                  disabled={!commentDraft.trim() || commentBusy}
                  onClick={() => void handleAddComment()}
                >
                  {commentBusy ? copy.feed.commentPosting : copy.feed.commentPost}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {reportTarget && (
        <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
      )}
    </section>
  );
}
