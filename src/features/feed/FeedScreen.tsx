import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getHomeFeed, type FeedPost } from './feedApi';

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

function PostCard({ post, locale, sampleLabel, likesLabel, commentsLabel }: {
  post: FeedPost; locale: string; sampleLabel: string; likesLabel: string; commentsLabel: string;
}) {
  return (
    <article className="feed-card">
      <header className="feed-card-head">
        <span className="feed-avatar" aria-hidden="true">{post.displayName.slice(0, 1).toUpperCase()}</span>
        <div className="feed-author">
          <strong>{post.displayName}</strong>
          <span>@{post.username} · {relativeTime(post.createdAt, locale)}</span>
        </div>
        {post.sample && <span className="feed-sample-badge">{sampleLabel}</span>}
      </header>
      {post.imageUrl && <img className="feed-photo" src={post.imageUrl} alt="" loading="lazy" />}
      <p className="feed-body">{post.body}</p>
      {post.topics.length > 0 && (
        <ul className="feed-topics">{post.topics.map((t) => <li key={t}>{t}</li>)}</ul>
      )}
      <footer className="feed-meta">
        <span aria-label={likesLabel}>♥ {post.likeCount}</span>
        <span aria-label={commentsLabel}>💬 {post.commentCount}</span>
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
        <button type="button" className="feed-logout" onClick={onLogout}>{copy.header.logout}</button>
      </header>

      <main className="feed-main">
        {tab !== 'home' ? (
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
                  onClick={() => setTopic(t)}>{t}</button>
              ))}
            </div>

            {isSample && posts && <p className="feed-sample-note">{copy.feed.sampleNote}</p>}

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
                  <PostCard key={post.id} post={post} locale={locale}
                    sampleLabel={copy.feed.sampleBadge}
                    likesLabel={copy.feed.likes} commentsLabel={copy.feed.comments} />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <nav className="feed-bottom-nav" aria-label={copy.primaryNavigation}>
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
