import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { relativeTime } from '../../lib/datetime';
import type { FeedPost } from '../feed/feedApi';
import {
  clearRecentlyViewed, getFollowingActivity, getRecentlyViewed,
  getSavedCollectionsState, removeRecentlyViewed,
  saveSavedCollectionsState, type FollowingActivityResult,
} from './batch2Api';
import { CollectionShareButton } from './Batch38Panels';
import { CollectionCleanupPanel } from './Batch49Panels';
import {
  addCustomCollection, assignToCollection, buildSavedCollections,
  filterActivity, filterRecent,
  type ActivityItem, type ActivityKind, type CollectionAssignments,
  type CustomCollection, type RecentItem, type RecentKind,
} from './batch2Tools';

/**
 * Batch unit 2 panels for MY: recently viewed (device copy),
 * saved collections (topic/photo auto groups plus device
 * collections), and following activity. Failures show an honest
 * note instead of fake content.
 */

export function RecentlyViewedPanel({ onOpenRecent }: {
  onOpenRecent?: (item: RecentItem) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch2Tools;
  const [items, setItems] = useState<RecentItem[] | null>(null);
  const [kind, setKind] = useState<RecentKind | 'all'>('all');
  useEffect(() => {
    let cancelled = false;
    getRecentlyViewed()
      .then((next) => { if (!cancelled) setItems(next); })
      .catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, []);
  const visible = filterRecent(items ?? [], kind);
  const kindLabel = (value: RecentKind) => (value === 'post'
    ? text.recentPost : value === 'meetup' ? text.recentMeetup : text.recentGroup);

  async function handleRemove(item: RecentItem) {
    setItems(await removeRecentlyViewed(item.kind, item.id));
  }
  async function handleClear() {
    await clearRecentlyViewed();
    setItems([]);
  }

  return (
    <section aria-label={text.recentTitle}>
      <h3 className="profile-posts-title">{text.recentTitle}</h3>
      <p className="feed-sample-note">{text.recentNote}</p>
      {items === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : items.length === 0 ? (
        <p className="feed-empty">{text.recentEmpty}</p>
      ) : (
        <>
          <div className="feed-chips" role="tablist" aria-label={text.recentTitle}>
            {(['all', 'post', 'meetup', 'group'] as const).map((value) => (
              <button
                key={value} type="button" role="tab"
                aria-selected={kind === value}
                className={kind === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setKind(value)}
              >
                {value === 'all' ? text.recentAll : kindLabel(value)}
              </button>
            ))}
            <button type="button" className="feed-chip" onClick={() => void handleClear()}>
              {text.recentClear}
            </button>
          </div>
          {visible.length === 0 ? (
            <p className="feed-empty">{text.recentEmpty}</p>
          ) : (
            <ul className="batch-list">
              {visible.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="batch-row">
                  <span className="batch-row-main">
                    <button
                      type="button" className="batch-row-name"
                      onClick={() => onOpenRecent?.(item)}
                    >
                      <strong>{item.title}</strong>
                    </button>
                    <small>
                      {kindLabel(item.kind)}
                      {item.detail ? ` · ${item.detail}` : ''}
                      {item.viewedAt
                        ? ` · ${relativeTime(item.viewedAt, locale)}` : ''}
                    </small>
                  </span>
                  <button
                    type="button" className="batch-remove"
                    aria-label={`${text.recentRemove}: ${item.title}`}
                    onClick={() => void handleRemove(item)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

export function SavedCollectionsPanel({ posts, onUnsave, onOpenPost }: {
  posts: FeedPost[];
  onUnsave: (post: FeedPost) => void;
  onOpenPost?: (post: FeedPost) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch2Tools;
  const [custom, setCustom] = useState<CustomCollection[]>([]);
  const [assignments, setAssignments] = useState<CollectionAssignments>({});
  const [selectedId, setSelectedId] = useState('all');
  const [newName, setNewName] = useState('');
  useEffect(() => {
    let cancelled = false;
    getSavedCollectionsState()
      .then((state) => {
        if (cancelled) return;
        setCustom(state.custom);
        setAssignments(state.assignments);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const collections = useMemo(
    () => buildSavedCollections(posts, custom, assignments),
    [posts, custom, assignments],
  );
  const selected = collections.find((entry) => entry.id === selectedId)
    ?? collections[0];
  const visibleIds = new Set(selected?.postIds ?? []);
  const visible = posts.filter((post) => visibleIds.has(post.id));
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const collectionLabel = (kind: string, name: string) => {
    if (kind === 'all') return text.savedAll;
    if (kind === 'photo') return text.savedPhoto;
    if (kind === 'untopiced') return text.savedUntopiced;
    if (kind === 'topic') return topicLabel(name);
    return name;
  };

  function persist(nextCustom: CustomCollection[], nextAssignments: CollectionAssignments) {
    setCustom(nextCustom);
    setAssignments(nextAssignments);
    void saveSavedCollectionsState({
      custom: nextCustom, assignments: nextAssignments,
    });
  }

  function handleCreate() {
    const id = `c${Date.now().toString(36)}`;
    const next = addCustomCollection(custom, newName, id);
    if (next === custom) return;
    persist(next, assignments);
    setNewName('');
    setSelectedId(`custom:${id}`);
  }

  return (
    <div>
      <p className="feed-sample-note">{text.savedCollectionsNote}</p>
      <div className="feed-chips" role="tablist" aria-label={copy.profile.savedPosts}>
        {collections.map((collection) => (
          <button
            key={collection.id} type="button" role="tab"
            aria-selected={selected?.id === collection.id}
            className={selected?.id === collection.id ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setSelectedId(collection.id)}
          >
            {collectionLabel(collection.kind, collection.name)}
            {' '}{collection.postIds.length}
          </button>
        ))}
      </div>
      <form
        className="batch2-collection-form"
        onSubmit={(event) => { event.preventDefault(); handleCreate(); }}
      >
        <input
          value={newName}
          maxLength={40}
          placeholder={text.savedCollectionPlaceholder}
          aria-label={text.savedCollectionPlaceholder}
          onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit" className="feed-chip" disabled={!newName.trim()}>
          {text.savedCollectionCreate}
        </button>
      </form>
      <CollectionCleanupPanel
        posts={posts}
        custom={custom}
        assignments={assignments}
        onPersist={persist}
        topicLabel={topicLabel}
      />
      {selected && visible.length > 0 && (
        <CollectionShareButton
          collectionName={collectionLabel(selected.kind, selected.name)}
          posts={visible}
        />
      )}
      {visible.length === 0 ? (
        <p className="feed-empty">{text.savedEmptyCollection}</p>
      ) : (
        <div className="feed-list">
          {visible.map((post) => (
            <article key={post.id} className="feed-card">
              <header className="feed-card-head">
                <span className="feed-avatar" aria-hidden="true">
                  {post.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="feed-author">
                  <strong>{post.displayName}</strong>
                  <span>@{post.username} · {relativeTime(post.createdAt, locale)}</span>
                </span>
              </header>
              {post.imageUrls.length > 0 && (
                <div className={post.imageUrls.length > 1 ? 'feed-gallery is-multi' : 'feed-gallery'}>
                  {post.imageUrls.map((url, index) => (
                    <img key={`${url}-${index}`} className="feed-photo" src={url} alt="" loading="lazy" decoding="async" />
                  ))}
                </div>
              )}
              <button
                type="button" className="batch2-open-post"
                onClick={() => onOpenPost?.(post)}
              >
                <span className="feed-body">{post.body}</span>
              </button>
              {post.topics.length > 0 && (
                <ul className="feed-topics">
                  {post.topics.map((topic) => <li key={topic}>{topicLabel(topic)}</li>)}
                </ul>
              )}
              <footer className="feed-meta">
                <span aria-label={copy.feed.likes}>♡ {post.likeCount}</span>
                <span aria-label={copy.feed.comments}>💬 {post.commentCount}</span>
                {custom.length > 0 && (
                  <label className="batch2-assign">
                    <span>{text.savedAssign}</span>
                    <select
                      value={assignments[post.id] ?? ''}
                      aria-label={`${text.savedAssign}: ${post.body.slice(0, 40)}`}
                      onChange={(event) => persist(
                        custom,
                        assignToCollection(
                          assignments, post.id, event.target.value || null,
                        ),
                      )}
                    >
                      <option value="">{text.savedAssignNone}</option>
                      {custom.map((entry) => (
                        <option key={entry.id} value={entry.id}>{entry.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  type="button" className="feed-like feed-save is-saved"
                  aria-pressed="true" aria-label={copy.feed.unsavePost}
                  onClick={() => onUnsave(post)}
                >
                  🔖
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function FollowingActivityPanel({ onOpenActivity, onOpenMember }: {
  onOpenActivity?: (item: ActivityItem) => void;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch2Tools;
  const [result, setResult] = useState<FollowingActivityResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [kind, setKind] = useState<ActivityKind | 'all'>('all');
  useEffect(() => {
    let cancelled = false;
    getFollowingActivity()
      .then((next) => { if (!cancelled) setResult(next); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);
  const visible = filterActivity(result?.items ?? [], kind);
  const verb = (value: ActivityKind) => (value === 'post'
    ? text.activityPost
    : value === 'meetup' ? text.activityMeetup
      : value === 'group' ? text.activityGroup : text.activityChallenge);

  return (
    <section aria-label={text.activityTitle}>
      <h3 className="profile-posts-title">{text.activityTitle}</h3>
      {result === null && !failed ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : failed ? (
        <p className="feed-empty">{copy.batchTools.loadError}</p>
      ) : result && result.followingCount === 0 ? (
        <p className="feed-empty">{text.activityNoFollowing}</p>
      ) : result && result.items.length === 0 ? (
        <p className="feed-empty">{text.activityEmpty}</p>
      ) : (
        <>
          {result && result.failedSources > 0 && (
            <p className="feed-sample-note">{text.activityPartial}</p>
          )}
          <div className="feed-chips" role="tablist" aria-label={text.activityTitle}>
            {(['all', 'post', 'meetup', 'group', 'challenge'] as const).map((value) => (
              <button
                key={value} type="button" role="tab"
                aria-selected={kind === value}
                className={kind === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setKind(value)}
              >
                {value === 'all' ? text.activityAll : verb(value)}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="feed-empty">{text.activityEmpty}</p>
          ) : (
            <ul className="batch-list">
              {visible.map((item) => (
                <li key={`${item.kind}-${item.id}-${item.actorId}`} className="batch-row">
                  <span className="feed-avatar" aria-hidden="true">
                    {item.actorName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="batch-row-main">
                    <button
                      type="button" className="batch-row-name"
                      onClick={() => onOpenMember?.(item.actorId)}
                    >
                      <strong>{item.actorName}</strong>
                      <small>@{item.actorUsername}</small>
                    </button>
                    <button
                      type="button" className="batch2-activity-title"
                      onClick={() => onOpenActivity?.(item)}
                    >
                      {verb(item.kind)} · {item.title}
                    </button>
                    <small>{relativeTime(item.at, locale)}</small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
