import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getHomeFeed, publishPost, toggleLike, POST_TOPICS,
  type FeedPost, type PostVisibility,
} from './feedApi';
import { ProfileScreen } from '../profile/ProfileScreen';

type Tab = 'home' | 'meetups' | 'shorts' | 'profile';

function relativeTime(iso: string, locale: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.round(diff / 60_000));
  const rtf = new Intl.RelativeTimeFormat(locale === 'ko' ? 'ko' : 'en', { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  return rtf.format(-Math.round(hours / 24), 'day');
}

function PostCard({ post, locale, copy, onToggleLike }: {
  post: FeedPost;
  locale: string;
  copy: ReturnType<typeof useLocale>['copy'];
  onToggleLike: (post: FeedPost) => void;
}) {
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;
  return (
    <article className="feed-card">
      <header className="feed-card-head">
        <span className="feed-avatar" aria-hidden="true">{post.displayName.slice(0, 1).toUpperCase()}</span>
        <div className="feed-author">
          <strong>{post.displayName}</strong>
          <span>@{post.username} · {relativeTime(post.createdAt, locale)}</span>
        </div>
        {post.sample && <span className="feed-sample-badge">{copy.feed.sampleBadge}</span>}
      </header>
      {post.imageUrl && <img className="feed-photo" src={post.imageUrl} alt="" loading="lazy" />}
      <p className="feed-body">{post.body}</p>
      {post.topics.length > 0 && (
        <ul className="feed-topics">{post.topics.map((t) => <li key={t}>{topicLabel(t)}</li>)}</ul>
      )}
      <footer className="feed-meta">
        <button
          type="button"
          className={post.likedByMe ? 'feed-like is-liked' : 'feed-like'}
          aria-pressed={post.likedByMe}
          aria-label={copy.feed.likes}
          onClick={() => onToggleLike(post)}
        >
          {post.likedByMe ? '♥' : '♡'} {post.likeCount}
        </button>
        <span aria-label={copy.feed.comments}>💬 {post.commentCount}</span>
      </footer>
    </article>
  );
}

export function FeedScreen({ onLogout }: { onLogout: () => void }) {
  const { copy, locale } = useLocale();
  const [tab, setTab] = useState<Tab>('home');
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [likeError, setLikeError] = useState(false);
  const pendingLikes = useRef(new Set<string>());

  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftTopics, setDraftTopics] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [publishing, setPublishing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setPosts(null); setFailed(false);
    try {
      const result = await getHomeFeed();
      setPosts(result.posts); setIsSample(result.sample);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    (posts ?? []).forEach((p) => p.topics.forEach((t) => set.add(t)));
    return [...set];
  }, [posts]);

  const visible = useMemo(
    () => (posts ?? []).filter((p) => topic === 'all' || p.topics.includes(topic)),
    [posts, topic],
  );

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  function applyLike(postId: string, liked: boolean) {
    setPosts((prev) => (prev ?? []).map((p) => (
      p.id === postId
        ? { ...p, likedByMe: liked, likeCount: Math.max(0, p.likeCount + (liked ? 1 : -1)) }
        : p
    )));
  }

  async function handleToggleLike(post: FeedPost) {
    if (pendingLikes.current.has(post.id)) return;
    const next = !post.likedByMe;
    setLikeError(false);
    applyLike(post.id, next);
    if (post.sample) return;
    pendingLikes.current.add(post.id);
    try {
      await toggleLike(post.id, post.likedByMe);
    } catch {
      applyLike(post.id, post.likedByMe);
      setLikeError(true);
    } finally {
      pendingLikes.current.delete(post.id);
    }
  }

  function toggleDraftTopic(t: string) {
    setDraftTopics((prev) => (
      prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 3 ? prev : [...prev, t]
    ));
  }

  async function handlePublish() {
    if (!draft.trim() || publishing) return;
    setPublishing(true); setComposeError(null);
    try {
      await publishPost({
        body: draft,
        topics: draftTopics,
        visibility,
        language: locale === 'ko' ? 'ko' : 'en',
      });
      setDraft(''); setDraftTopics([]); setVisibility('public');
      setComposing(false); setTopic('all'); setTab('home');
      await load();
    } catch (error) {
      setComposeError(
        error instanceof Error && error.message === 'profile-missing'
          ? copy.feed.profileMissing
          : copy.feed.publishError,
      );
    } finally {
      setPublishing(false);
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'home', label: copy.feed.navHome },
    { id: 'meetups', label: copy.feed.navMeetups },
    { id: 'shorts', label: copy.feed.navShorts },
    { id: 'profile', label: copy.feed.navProfile },
  ];

  return (
    <div className="feed-shell">
      <header className="feed-header">
        <strong className="feed-brand">{copy.brand}</strong>
        <span className="feed-header-title">{copy.feed.title}</span>
        <button type="button" className="feed-post-button" onClick={() => setComposing(true)}>
          {copy.feed.post}
        </button>
        <button type="button" className="feed-logout" onClick={onLogout}>{copy.header.logout}</button>
      </header>

      <main className="feed-main">
        {composing ? (
          <section className="feed-composer">
            <button type="button" className="feed-back" onClick={() => setComposing(false)}>
              ‹ {copy.feed.back}
            </button>
            <h2>{copy.feed.writeTitle}</h2>
            <p className="feed-composer-subtitle">{copy.feed.writeSubtitle}</p>
            <textarea
              className="feed-editor"
              value={draft}
              maxLength={500}
              autoFocus
              placeholder={copy.feed.writePlaceholder}
              aria-label={copy.feed.writeTitle}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p className="feed-char-count">{draft.length}/500</p>

            <p className="feed-field-label">{copy.feed.topicLabel}</p>
            <div className="feed-chips feed-topic-picker">
              {POST_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={draftTopics.includes(t)}
                  className={draftTopics.includes(t) ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => toggleDraftTopic(t)}
                >
                  {topicLabel(t)}
                </button>
              ))}
            </div>

            <p className="feed-field-label">{copy.feed.visibilityLabel}</p>
            <div className="feed-visibility" role="group" aria-label={copy.feed.visibilityLabel}>
              {(['public', 'followers'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={visibility === value}
                  className={visibility === value ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setVisibility(value)}
                >
                  {value === 'public' ? copy.feed.visibilityPublic : copy.feed.visibilityFollowers}
                </button>
              ))}
            </div>

            {composeError && <p className="feed-compose-error" role="alert">{composeError}</p>}

            <button
              type="button"
              className="feed-publish"
              disabled={!draft.trim() || publishing}
              onClick={() => void handlePublish()}
            >
              {publishing ? copy.feed.publishing : copy.feed.publish}
            </button>
          </section>
        ) : tab === 'profile' ? (
          <ProfileScreen />
        ) : tab !== 'home' ? (
          <section className="feed-coming-soon">
            <h2>{tabs.find((t) => t.id === tab)?.label}</h2>
            <p>{copy.feed.comingSoon}</p>
          </section>
        ) : (
          <>
            <div className="feed-chips" role="tablist" aria-label={copy.feed.title}>
              <button type="button" role="tab" aria-selected={topic === 'all'}
                className={topic === 'all' ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setTopic('all')}>{copy.feed.allTopics}</button>
              {topics.map((t) => (
                <button key={t} type="button" role="tab" aria-selected={topic === t}
                  className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setTopic(t)}>{topicLabel(t)}</button>
              ))}
            </div>

            {isSample && posts && <p className="feed-sample-note">{copy.feed.sampleNote}</p>}
            {likeError && <p className="feed-compose-error" role="alert">{copy.feed.likeError}</p>}

            {failed ? (
              <section className="feed-error" role="alert">
                <p>{copy.feed.loadError}</p>
                <button type="button" onClick={() => void load()}>{copy.feed.retry}</button>
              </section>
            ) : posts === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.feed.loading}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-photo" />
                    <div className="feed-skeleton-line" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : visible.length === 0 ? (
              <p className="feed-empty">{copy.feed.empty}</p>
            ) : (
              <div className="feed-list">
                {visible.map((post) => (
                  <PostCard key={post.id} post={post} locale={locale} copy={copy}
                    onToggleLike={(p) => void handleToggleLike(p)} />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <nav className="feed-bottom-nav" aria-label={copy.primaryNavigation}>
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            className={tab === t.id ? 'is-on' : ''} onClick={() => { setTab(t.id); setComposing(false); }}>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
