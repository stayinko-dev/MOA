import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { toggleLike } from '../feed/feedApi';
import { getShorts, type ShortPost } from './shortsApi';
import './shorts.css';

/**
 * Vertical full-screen Shorts feed. Scroll-snapped cards; the card that is
 * mostly visible plays (muted by default), the rest pause. Sample entries
 * have no video file and show a labeled poster instead of pretending to play.
 */
export function ShortsScreen() {
  const { copy } = useLocale();
  const [shorts, setShorts] = useState<ShortPost[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [muted, setMuted] = useState(true);
  const [pausedId, setPausedId] = useState<string | null>(null);
  const [likeError, setLikeError] = useState(false);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const pendingLikes = useRef(new Set<string>());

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

  // Autoplay the mostly-visible video, pause everything else.
  useEffect(() => {
    if (!shorts) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const video = entry.target as HTMLVideoElement;
        if (entry.intersectionRatio >= 0.6) {
          video.muted = muted;
          void video.play().catch(() => { /* autoplay refusal: tap to play */ });
        } else {
          video.pause();
        }
      });
    }, { threshold: [0, 0.6, 1] });
    videoRefs.current.forEach((video) => observer.observe(video));
    return () => observer.disconnect();
  }, [shorts, muted]);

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

  function applyLike(postId: string, liked: boolean) {
    setShorts((prev) => (prev ?? []).map((s) => (
      s.id === postId
        ? { ...s, likedByMe: liked, likeCount: Math.max(0, s.likeCount + (liked ? 1 : -1)) }
        : s
    )));
  }

  async function handleToggleLike(short: ShortPost) {
    if (pendingLikes.current.has(short.id)) return;
    const next = !short.likedByMe;
    setLikeError(false);
    applyLike(short.id, next);
    if (short.sample) return;
    pendingLikes.current.add(short.id);
    try {
      await toggleLike(short.id, short.likedByMe);
    } catch {
      applyLike(short.id, short.likedByMe);
      setLikeError(true);
    } finally {
      pendingLikes.current.delete(short.id);
    }
  }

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
        <button
          type="button"
          className="shorts-mute"
          aria-pressed={!muted}
          onClick={() => setMuted((prev) => !prev)}
        >
          {muted ? copy.shorts.unmute : copy.shorts.mute}
        </button>
      </div>
      {isSample && <p className="shorts-sample-note">{copy.shorts.sampleNote}</p>}
      {likeError && <p className="shorts-like-error" role="alert">{copy.feed.likeError}</p>}

      <div className="shorts-feed">
        {shorts.map((short) => (
          <article key={short.id} className="shorts-card">
            {short.videoUrl ? (
              <video
                ref={(el) => {
                  if (el) videoRefs.current.set(short.id, el);
                  else videoRefs.current.delete(short.id);
                }}
                className="shorts-video"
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
                </p>
                <p className="shorts-body">{short.body}</p>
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
                <span className="shorts-action is-static" aria-label={copy.feed.comments}>
                  <span aria-hidden="true">💬</span>
                  {short.commentCount}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="shorts-hint">{copy.shorts.hint}</p>
    </section>
  );
}
