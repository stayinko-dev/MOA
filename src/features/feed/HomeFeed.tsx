import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { ReportDialog } from '../moderation/ReportDialog';
import type { ReportTargetType } from '../moderation/reportApi';
import { addPostComment, createFeedPost, deleteFeedPost, loadFeedPage, loadFeedPosts, loadFeedProfile, setPostLike, setPostSaved, toggleFollow, type FeedCursor, type FeedPost, type FeedPostProgressStage } from './feedApi';
import { getSafeDeepLinkParams } from '../../lib/navigation/deepLinks';
import { useDialogAccessibility } from '../../components/useDialogAccessibility';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; userId: string; displayName: string; onOpenCommunities: () => void; onOpenProfile: () => void; onOpenExplore: () => void; onOpenShorts?: () => void; onOpenMemberProfile?: (memberId: string) => void };
const topics = ['All', 'Language Exchange', 'Travel', 'Cooking', 'Food', 'Beauty', 'Fitness', 'Help', 'Housing'];

function errorMessage(error: unknown): string {
  const cause = error as { code?: string; message?: string };
  if (cause?.code === 'MOA_IDEMPOTENCY_CONFLICT') return cause.message || 'This request conflicts with an existing post. Reload before trying again.';
  if (cause?.code === 'MOA_POST_MEDIA_UPLOAD') return cause.message || 'Your post was saved, but the media upload did not finish. Retry this same draft.';
  if (cause?.code === '42501') return 'Your development database is missing the access permission for this feed action. Apply the reviewed feed migration in the development project first.';
  if (cause?.code === '42P01' || cause?.code === 'PGRST205') return 'The MOA feed tables are not installed in this Supabase project yet.';
  return cause?.message || 'Something went wrong. Please try again.';
}

export function HomeFeed({ client, userId, displayName, onOpenCommunities, onOpenProfile, onOpenExplore, onOpenShorts = () => {}, onOpenMemberProfile }: Props) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [cursor, setCursor] = useState<FeedCursor | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<FeedPost | null>(null);
  const [profileName, setProfileName] = useState(displayName);
  const [topic, setTopic] = useState('All');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerError, setComposerError] = useState('');
  const [publishStage, setPublishStage] = useState<FeedPostProgressStage | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postTopic, setPostTopic] = useState('Language Exchange');
  const [file, setFile] = useState<File | null>(null);
  const [postRequestId, setPostRequestId] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentRequestIds, setCommentRequestIds] = useState<Record<string, string>>({});
  const [followStatuses, setFollowStatuses] = useState<Record<string, 'active' | 'pending' | null>>({});
  const [reportTarget, setReportTarget] = useState<{ type: ReportTargetType; id: string } | null>(null);
  const [reportNotice, setReportNotice] = useState('');
  const [shareTargetUnavailable, setShareTargetUnavailable] = useState(false);
  const viewedPosts = useRef(new Set<string>());
  const composerDialogRef = useDialogAccessibility<HTMLElement>(closeComposer, busy === 'publish', composerOpen);
  const deleteDialogRef = useDialogAccessibility<HTMLElement>(() => setConfirmDelete(null), Boolean(confirmDelete && busy === `delete:${confirmDelete.id}`), Boolean(confirmDelete));

  async function refresh() {
    setLoading(true);
    setError('');
    setRetryAction(null);
    setShareTargetUnavailable(false);
    try {
      const page = await loadFeedPage(client, userId);
      let nextPosts = page.posts;
      const sharedPostId = getSafeDeepLinkParams(window.location.search).get('post');
      if (sharedPostId && !page.posts.some((post) => post.id === sharedPostId)) {
        try {
          const sharedPosts = await loadFeedPosts(client, userId, { postIds: [sharedPostId] });
          if (sharedPosts.length) nextPosts = [...sharedPosts, ...page.posts];
          else setShareTargetUnavailable(true);
        } catch { setShareTargetUnavailable(true); }
      }
      setPosts(nextPosts);
      setCursor(page.nextCursor);
      setHasMore(!!page.nextCursor);
    }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setLoading(false); }
  }

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError('');
    setRetryAction(null);
    try {
      const page = await loadFeedPage(client, userId, { cursor });
      setPosts((current) => [...current, ...page.posts.filter((post) => !current.some((item) => item.id === post.id))]);
      setCursor(page.nextCursor);
      setHasMore(!!page.nextCursor);
    } catch (cause) {
      setError(errorMessage(cause));
      setRetryAction(() => () => { void loadMore(); });
    }
    finally { setLoadingMore(false); }
  }

  async function performDelete(post: FeedPost) {
    setBusy(`delete:${post.id}`);
    setError('');
    setRetryAction(null);
    try {
      const result = await deleteFeedPost(client, post.id, userId);
      setPosts((current) => current.filter((item) => item.id !== post.id));
      setConfirmDelete(null);
      if (result.mediaCleanupPending) {
        setError(result.cleanupRetryable
          ? 'Post deleted. Media cleanup still needs another try.'
          : 'Post deleted. Some media was retained for moderation.');
        if (result.cleanupRetryable) setRetryAction(() => () => { void performDelete(post); });
      }
    } catch (cause) {
      setError(errorMessage(cause));
      setRetryAction(() => () => { void performDelete(post); });
    }
    finally { setBusy(null); }
  }

  async function removePost() {
    if (confirmDelete) await performDelete(confirmDelete);
  }

  useEffect(() => {
    void refresh();
    void loadFeedProfile(client, userId)
      .then((profile) => setProfileName(profile?.display_name || profile?.username || displayName))
      .catch(() => setProfileName(displayName));
  }, [client, userId, displayName]);

  useEffect(() => {
    if (loading) return;
    const postId = getSafeDeepLinkParams(window.location.search).get('post');
    if (!postId) return;
    window.requestAnimationFrame(() => document.getElementById(`post-${postId}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }));
  }, [loading, posts]);

  const visiblePosts = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return posts.filter((post) => (topic === 'All' || post.category.toLocaleLowerCase() === topic.toLocaleLowerCase()) &&
      (!term || `${post.title} ${post.note} ${post.category} ${post.author.name} ${post.author.handle}`.toLocaleLowerCase().includes(term)));
  }, [posts, query, topic]);

  useEffect(() => {
    if (loading || !('IntersectionObserver' in window)) return;
    const timers = new Map<string, number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        const id = element.dataset.postId;
        if (!id || viewedPosts.current.has(id)) continue;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          if (timers.has(id)) continue;
          timers.set(id, window.setTimeout(() => {
            viewedPosts.current.add(id);
            timers.delete(id);
            void client.rpc('record_moa_post_view', { requested_post: id });
          }, 900));
        } else {
          const timer = timers.get(id);
          if (timer !== undefined) window.clearTimeout(timer);
          timers.delete(id);
        }
      }
    }, { threshold: [0, 0.6] });
    document.querySelectorAll<HTMLElement>('.home-feed-post[data-post-id]').forEach((element) => observer.observe(element));
    return () => { observer.disconnect(); timers.forEach((timer) => window.clearTimeout(timer)); };
  }, [client, loading, visiblePosts]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy('publish');
    setError(''); setRetryAction(null);
    setComposerError('');
    try {
      const post = await createFeedPost(client, userId, { title, body, topic: postTopic, file, requestId: postRequestId }, setPublishStage);
      setPosts((current) => [post, ...current]);
      setTitle(''); setBody(''); setFile(null); setComposerOpen(false);
      setPostRequestId(crypto.randomUUID());
    } catch (cause) { setComposerError(errorMessage(cause)); }
    finally { setBusy(null); setPublishStage(null); }
  }

  function openComposer() {
    setComposerError('');
    setPublishStage(null);
    setComposerOpen(true);
  }

  function closeComposer() {
    if (busy === 'publish') return;
    setComposerOpen(false);
    setComposerError('');
    setPublishStage(null);
  }

  async function toggleLike(post: FeedPost) {
    setBusy(`like:${post.id}`);
    setError('');
    setRetryAction(null);
    try {
      const enabled = !post.isLiked;
      const count = await setPostLike(client, post.id, userId, enabled);
      setPosts((current) => current.map((item) => item.id === post.id ? { ...item, isLiked: enabled, likes: count } : item));
    } catch (cause) {
      setError(errorMessage(cause));
      setRetryAction(() => () => { void toggleLike(post); });
    }
    finally { setBusy(null); }
  }

  async function toggleSave(post: FeedPost) {
    setBusy(`save:${post.id}`);
    setError('');
    setRetryAction(null);
    try {
      const enabled = !post.isSaved;
      await setPostSaved(client, post.id, userId, enabled);
      setPosts((current) => current.map((item) => item.id === post.id ? { ...item, isSaved: enabled } : item));
    } catch (cause) {
      setError(errorMessage(cause));
      setRetryAction(() => () => { void toggleSave(post); });
    }
    finally { setBusy(null); }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>, post: FeedPost) {
    event.preventDefault();
    const text = commentDrafts[post.id] ?? '';
    const requestId = commentRequestIds[post.id] ?? crypto.randomUUID();
    setCommentRequestIds((current) => ({ ...current, [post.id]: requestId }));
    await publishComment(post, text, requestId);
  }

  async function publishComment(post: FeedPost, text: string, requestId: string) {
    setBusy(`comment:${post.id}`);
    setError('');
    setRetryAction(null);
    try {
      const comment = await addPostComment(client, post.id, userId, text, requestId);
      setPosts((current) => current.map((item) => item.id === post.id ? { ...item, comments: [...item.comments, comment] } : item));
      setCommentDrafts((current) => ({ ...current, [post.id]: '' }));
      setCommentRequestIds((current) => ({ ...current, [post.id]: crypto.randomUUID() }));
    } catch (cause) {
      setError(errorMessage(cause));
      setRetryAction(() => () => { void publishComment(post, text, requestId); });
    }
    finally { setBusy(null); }
  }

  async function follow(post: FeedPost) {
    const enabled = !followStatuses[post.author.id];
    setBusy(`follow:${post.id}`);
    setError('');
    setRetryAction(null);
    try {
      const status = await toggleFollow(client, userId, post.author.id, enabled);
      setFollowStatuses((current) => ({ ...current, [post.author.id]: status }));
    } catch (cause) {
      setError(errorMessage(cause));
      setRetryAction(() => () => { void follow(post); });
    }
    finally { setBusy(null); }
  }

  async function share(post: FeedPost) {
    const url = new URL(import.meta.env.BASE_URL, window.location.origin);
    url.searchParams.set('post', post.id);
    setError('');
    setRetryAction(null);
    try {
      if (navigator.share) await navigator.share({ title: post.title, text: post.note, url: url.toString() });
      else if (navigator.clipboard) await navigator.clipboard.writeText(url.toString());
      else throw new Error('Sharing is unavailable in this browser.');
      setError('');
      setRetryAction(null);
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError(errorMessage(cause));
      setRetryAction(() => () => { void share(post); });
    }
  }

  return (
    <div className="home-feed-screen">
      <main className="home-feed-main">
        <header className="home-feed-heading">
          <div><span className="home-feed-eyebrow">MOA COMMUNITY</span><h1>Your interests,<br />your people.</h1><p>Real stories from people who love what you love.</p></div>
          <button className="home-profile-avatar" type="button" onClick={onOpenProfile} aria-label="Open your profile">{(profileName || 'M').slice(0, 1).toUpperCase()}</button>
        </header>

        <section className="home-feed-discovery" aria-label="Search and topics">
          <label className="home-feed-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search posts, people, and topics" aria-label="Search posts, people, and topics" /></label>
          <div className="home-feed-topics" role="group" aria-label="Filter posts by topic">
            {topics.map((item) => <button key={item} type="button" className={topic === item ? 'is-active' : ''} aria-pressed={topic === item} onClick={() => setTopic(item)}>{item}</button>)}
          </div>
        </section>

        <section className="home-feed-composer-prompt" aria-label="Create a post">
          <div className="home-feed-avatar">{(profileName || 'M').slice(0, 1).toUpperCase()}</div>
          <button type="button" onClick={openComposer}>Share something you love…</button>
          <button type="button" aria-label="Attach a photo or video to a new post" onClick={openComposer}>▧</button>
        </section>

        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => retryAction ? retryAction() : void refresh()}>{retryAction ? 'Retry action' : 'Reload feed'}</button></div>}
        {shareTargetUnavailable && <div className="home-feed-alert" role="status"><span>This post is unavailable or is not shared with you.</span><button type="button" onClick={onOpenExplore}>Explore posts</button></div>}
        {reportNotice && <div className="community-success" role="status">{reportNotice}<button type="button" aria-label="Dismiss report confirmation" onClick={() => setReportNotice('')}>×</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading your feed…</div> : visiblePosts.length === 0 ? (
          <section className="home-feed-empty"><span aria-hidden="true">✳</span><h2>{posts.length ? 'No posts match this search.' : 'Your feed is ready for a first post.'}</h2><p>{posts.length ? 'Try another keyword or topic.' : 'Share an interest, a place, or a small discovery.'}</p>{!posts.length && <button type="button" onClick={() => setComposerOpen(true)}>Write your first post</button>}</section>
        ) : (
          <div className="home-feed-post-list">{visiblePosts.map((post) => (
            <article className="home-feed-post" id={`post-${post.id}`} data-post-id={post.id} key={post.id}>
              <header className="home-feed-post-header">
                <div className="home-feed-avatar">{post.author.name.slice(0, 1).toUpperCase()}</div>
                <div className="home-feed-author">{onOpenMemberProfile && !post.isMine ? <button type="button" onClick={() => onOpenMemberProfile(post.author.id)}>{post.author.name}</button> : <strong>{post.author.name}</strong>}<span>{post.author.handle} · {post.createdAt}</span></div>
                {!post.isMine && <button className="home-feed-follow" type="button" disabled={busy === `follow:${post.id}`} onClick={() => void follow(post)}>{followStatuses[post.author.id] === 'pending' ? 'Requested' : followStatuses[post.author.id] === 'active' ? 'Following' : 'Follow'}</button>}
                {!post.isMine && <button className="home-feed-report" type="button" onClick={() => setReportTarget({ type: 'post', id: post.id })}>Report</button>}
                {post.isMine && <button className="home-feed-delete" type="button" onClick={() => setConfirmDelete(post)}>Delete</button>}
              </header>
              <div className="home-feed-post-copy"><span className="home-feed-topic">{post.category}</span><h2>{post.title}</h2><p>{post.note}</p></div>
              {post.imageUrl && <img className="home-feed-media" src={post.imageUrl} alt="Post attachment" loading="lazy" />}
              {post.videoUrl && <video className="home-feed-media" src={post.videoUrl} controls playsInline preload="metadata" aria-label={`${post.title} video`} />}
              <div className="home-feed-actions">
                <button type="button" aria-label={`${post.isLiked ? 'Unlike' : 'Like'} post by ${post.author.name}`} aria-pressed={post.isLiked} disabled={busy === `like:${post.id}`} onClick={() => void toggleLike(post)}><span aria-hidden="true">{post.isLiked ? '♥' : '♡'}</span> {post.likes}</button>
                <button type="button" aria-label="View comments" aria-expanded={openComments === post.id} onClick={() => setOpenComments((current) => current === post.id ? null : post.id)}><span aria-hidden="true">◯</span> {post.comments.length}</button>
                <button type="button" onClick={() => void share(post)} aria-label="Share post"><span aria-hidden="true">↗</span><span className="sr-only">Share</span></button>
                <button className="home-feed-save" type="button" aria-pressed={post.isSaved} disabled={busy === `save:${post.id}`} onClick={() => void toggleSave(post)} aria-label={post.isSaved ? 'Remove saved post' : 'Save post'}>{post.isSaved ? 'Saved' : 'Save'}</button>
              </div>
              {openComments === post.id && <section className="home-feed-comments" aria-label={`Comments on ${post.title}`}>
                {post.comments.map((comment) => <p key={comment.id}><strong>{comment.author}</strong> {comment.text} <span>{comment.time}</span>{comment.authorId !== userId && <button type="button" className="home-feed-report-comment" onClick={() => setReportTarget({ type: 'comment', id: comment.id })}>Report</button>}</p>)}
                <form onSubmit={(event) => void submitComment(event, post)}><label className="sr-only" htmlFor={`comment-${post.id}`}>Write a comment</label><input id={`comment-${post.id}`} value={commentDrafts[post.id] ?? ''} maxLength={2000} onChange={(event) => { setCommentDrafts((current) => ({ ...current, [post.id]: event.target.value })); setCommentRequestIds((current) => ({ ...current, [post.id]: crypto.randomUUID() })); setError(''); setRetryAction(null); }} placeholder="Write a comment…" /><button type="submit" disabled={!commentDrafts[post.id]?.trim() || busy === `comment:${post.id}`}>Reply</button></form>
              </section>}
            </article>
          ))}</div>
        )}
        {hasMore && !loading && <button className="home-feed-load-more" type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Load more posts'}</button>}
      </main>

      <nav className="home-feed-bottom-nav" aria-label="Primary navigation">
        <button className="is-active" type="button" aria-current="page"><span aria-hidden="true">⌂</span><small>Home</small></button>
        <button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button>
        <button type="button" onClick={onOpenShorts}><span aria-hidden="true">▶</span><small>Shorts</small></button>
        <button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button>
        <button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button>
      </nav>

      {composerOpen && <div className="home-feed-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeComposer(); }}>
        <section ref={composerDialogRef} className="home-feed-composer" role="dialog" aria-modal="true" aria-labelledby="home-feed-composer-title" tabIndex={-1}>
          <header><div><span className="home-feed-eyebrow">YOUR MOA ARCHIVE</span><h2 id="home-feed-composer-title">Write a post</h2></div><button type="button" onClick={closeComposer} disabled={busy === 'publish'} aria-label="Close post composer">×</button></header>
          <form onSubmit={(event) => void publish(event)} aria-busy={busy === 'publish'}>
            <fieldset className="home-feed-composer-fields" disabled={busy === 'publish'}>
            <label>Topic<select value={postTopic} onChange={(event) => { setPostTopic(event.target.value); setPostRequestId(crypto.randomUUID()); }}>{topics.filter((item) => item !== 'All').map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Title<input value={title} onChange={(event) => { setTitle(event.target.value); setPostRequestId(crypto.randomUUID()); }} maxLength={100} required placeholder="What did you discover?" /></label>
            <label>Your post<textarea value={body} onChange={(event) => { setBody(event.target.value); setPostRequestId(crypto.randomUUID()); }} maxLength={4800} required rows={5} placeholder="Share a story, recommendation, or moment…" /></label>
            <label className="home-feed-upload">Photo or video<input type="file" accept="image/jpeg,image/png,image/webp,image/heic,video/mp4,video/quicktime,video/webm" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setPostRequestId(crypto.randomUUID()); }} /><span>{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'Optional · images up to 10 MB, videos up to 50 MB'}</span></label>
            </fieldset>
            {busy === 'publish' && <div className="home-feed-publish-status" role="status" aria-live="polite"><strong>{!file ? 'Saving your post…' : publishStage === 'optimizing' ? 'Optimizing your photo…' : publishStage === 'uploading' ? 'Uploading your photo or video…' : publishStage === 'publishing' ? 'Finishing your post…' : 'Preparing your post…'}</strong>{file && <progress aria-label={publishStage === 'optimizing' ? 'Image optimization in progress' : publishStage === 'uploading' ? 'Media upload in progress' : 'Post publishing progress'} />}<small>{publishStage === 'optimizing' ? 'Preparing a smaller photo before upload.' : file ? 'Media uploads can take a moment. Keep this window open.' : 'Your post will appear once it is saved.'}</small></div>}
            {composerError && <p className="home-feed-composer-error" role="alert">{composerError}</p>}
            <footer><span>Posting as {profileName || 'MOA member'}</span><button type="submit" disabled={busy === 'publish' || !title.trim() || !body.trim()}>{busy === 'publish' ? 'Publishing…' : 'Publish post'}</button></footer>
          </form>
        </section>
      </div>}
      {reportTarget && <ReportDialog client={client} targetType={reportTarget.type} targetId={reportTarget.id} onClose={() => setReportTarget(null)} onSubmitted={() => { setReportTarget(null); setReportNotice('Thanks. Your report was sent for review.'); }} />}
      {confirmDelete && <div className="home-feed-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfirmDelete(null); }}>
        <section ref={deleteDialogRef} className="home-feed-composer home-feed-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-post-title" tabIndex={-1}>
          <header><div><span className="home-feed-eyebrow">YOUR POST</span><h2 id="delete-post-title">Delete this post?</h2></div><button type="button" onClick={() => setConfirmDelete(null)} disabled={busy === `delete:${confirmDelete.id}`} aria-label="Close delete confirmation">×</button></header>
          <p>This removes the post and its comments from your MOA feed.</p>
          <footer><button type="button" disabled={busy === `delete:${confirmDelete.id}`} onClick={() => setConfirmDelete(null)}>Cancel</button><button className="is-danger" type="button" disabled={busy === `delete:${confirmDelete.id}`} onClick={() => void removePost()}>{busy === `delete:${confirmDelete.id}` ? 'Deleting…' : 'Delete post'}</button></footer>
        </section>
      </div>}
    </div>
  );
}



