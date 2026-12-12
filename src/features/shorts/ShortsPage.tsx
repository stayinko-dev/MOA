import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { ReportDialog } from '../moderation/ReportDialog';
import { useDialogAccessibility } from '../../components/useDialogAccessibility';
import type { FeedPost } from '../feed/feedApi';
import { addPostComment, setPostLike, setPostSaved, toggleFollow } from '../feed/feedApi';
import { loadShorts, type ShortVideo } from './shortsApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = {
  client: Client; userId: string; onGoHome: () => void; onOpenCommunities: () => void;
  onOpenExplore: () => void; onOpenProfile: () => void; onOpenMemberProfile: (memberId: string) => void;
};

function explain(error: unknown) {
  const cause = error as { code?: string; message?: string; name?: string };
  if (cause?.code === '42501') return 'Video access is not enabled in the development database yet. Apply the reviewed MOA feed migrations, then try again.';
  if (cause?.code === '42P01' || cause?.code === 'PGRST205') return 'Video posts are not installed in this Supabase project yet.';
  if (cause?.name === 'TypeError' && /fetch|network/i.test(cause.message ?? '')) return 'Could not reach MOA. Check your internet connection and try again.';
  return cause?.message || 'Short videos could not be loaded. Please try again.';
}

export function ShortsPage({ client, userId, onGoHome, onOpenCommunities, onOpenExplore, onOpenProfile, onOpenMemberProfile }: Props) {
  const [shorts, setShorts] = useState<ShortVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [commentRequestIds, setCommentRequestIds] = useState<Record<string, string>>({});
  const [commentErrors, setCommentErrors] = useState<Record<string, string>>({});
  const [reportPostId, setReportPostId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const selectedPost = shorts.find((post) => post.id === commentPostId);
  const reportPost = shorts.find((post) => post.id === reportPostId);
  const commentDialogRef = useDialogAccessibility<HTMLElement>(() => setCommentPostId(null), Boolean(commentPostId && busy === `comment:${commentPostId}`), Boolean(selectedPost));

  async function refresh() {
    setLoading(true); setError(''); setRetryAction(null);
    try { setShorts(await loadShorts(client, userId)); }
    catch (cause) { setError(explain(cause)); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, userId]);

  useEffect(() => {
    const root = feedRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
          void video.play().catch(() => undefined);
        } else video.pause();
      }
    }, { root, threshold: [0, 0.65, 1] });
    for (const video of videoRefs.current.values()) observer.observe(video);
    return () => observer.disconnect();
  }, [shorts]);

  async function like(post: ShortVideo) {
    setBusy(`like:${post.id}`); setError(''); setRetryAction(null);
    try {
      const enabled = !post.isLiked;
      const count = await setPostLike(client, post.id, userId, enabled);
      setShorts((current) => current.map((item) => item.id === post.id ? { ...item, isLiked: enabled, likes: count } : item));
    } catch (cause) { setError(explain(cause)); setRetryAction(() => () => { void like(post); }); }
    finally { setBusy(null); }
  }

  async function save(post: ShortVideo) {
    setBusy(`save:${post.id}`); setError(''); setRetryAction(null);
    try {
      const enabled = !post.isSaved;
      await setPostSaved(client, post.id, userId, enabled);
      setShorts((current) => current.map((item) => item.id === post.id ? { ...item, isSaved: enabled } : item));
      setNotice(enabled ? 'Saved to your profile.' : 'Removed from saved videos.');
    } catch (cause) { setError(explain(cause)); setRetryAction(() => () => { void save(post); }); }
    finally { setBusy(null); }
  }

  async function follow(post: ShortVideo) {
    setBusy(`follow:${post.id}`); setError(''); setRetryAction(null);
    try {
      const status = await toggleFollow(client, userId, post.author.id, !post.follow_status);
      setShorts((current) => current.map((item) => item.author.id === post.author.id ? { ...item, follow_status: status } : item));
    } catch (cause) { setError(explain(cause)); setRetryAction(() => () => { void follow(post); }); }
    finally { setBusy(null); }
  }

  async function publishComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!commentPostId || !commentDrafts[commentPostId]?.trim()) return;
    const postId = commentPostId;
    const text = commentDrafts[postId];
    const requestId = commentRequestIds[postId] ?? crypto.randomUUID();
    setCommentRequestIds((current) => ({ ...current, [postId]: requestId }));
    setBusy(`comment:${postId}`); setCommentErrors((current) => ({ ...current, [postId]: '' })); setError(''); setRetryAction(null);
    try {
      const comment = await addPostComment(client, postId, userId, text, requestId);
      setShorts((current) => current.map((post) => post.id === postId ? { ...post, comments: [...post.comments, comment] } : post));
      setCommentDrafts((current) => ({ ...current, [postId]: '' }));
      setCommentRequestIds((current) => ({ ...current, [postId]: crypto.randomUUID() }));
      setCommentErrors((current) => ({ ...current, [postId]: '' }));
    } catch (cause) { setCommentErrors((current) => ({ ...current, [postId]: explain(cause) })); }
    finally { setBusy(null); }
  }

  async function share(post: FeedPost) {
    const url = new URL(import.meta.env.BASE_URL || '/', window.location.origin);
    url.searchParams.set('post', post.id);
    setError(''); setRetryAction(null);
    try {
      if (navigator.share) await navigator.share({ title: post.title, text: post.note, url: url.toString() });
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url.toString());
      else throw new Error('Sharing is unavailable in this browser.');
      setNotice('Video link copied or shared.');
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError(explain(cause));
      setRetryAction(() => () => { void share(post); });
    }
  }

  return (
    <div className="shorts-screen">
      <header className="shorts-heading"><div><span className="home-feed-eyebrow">A MOMENT IN MOTION</span><h1>Shorts</h1><p>Quick videos from people who share your interests.</p></div><button type="button" aria-label="Refresh shorts" onClick={() => void refresh()} disabled={loading}>↻</button></header>
      {error && <div className="home-feed-alert shorts-alert" role="alert"><span>{error}</span><button type="button" onClick={() => retryAction ? retryAction() : void refresh()}>{retryAction ? 'Retry action' : 'Retry'}</button></div>}
      {notice && <div className="community-success shorts-notice" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}>×</button></div>}
      {loading ? <div className="home-feed-loading" role="status">Finding short videos…</div> : shorts.length ? <div className="shorts-feed" ref={feedRef} aria-label="Short video feed">
        {shorts.map((post) => <article className="shorts-card" key={post.id} aria-label={`${post.title} by ${post.author.name}`}>
          <video ref={(video) => { if (video) videoRefs.current.set(post.id, video); else videoRefs.current.delete(post.id); }} src={post.videoUrl} controls playsInline loop muted preload="metadata" aria-label={`${post.title} video`} />
          <div className="shorts-gradient" aria-hidden="true" />
          <div className="shorts-caption"><span className="home-feed-topic">{post.category}</span><button type="button" className="shorts-author" onClick={() => onOpenMemberProfile(post.author.id)} aria-label={`Open ${post.author.name} profile`}><span className="shorts-avatar" aria-hidden="true">{post.author.name.slice(0, 1).toUpperCase()}</span><strong>{post.author.name}</strong><small>{post.author.handle}</small></button><h2>{post.title}</h2>{post.note && <p>{post.note}</p>}</div>
          <div className="shorts-actions" aria-label={`${post.title} actions`}>
            {!post.isMine && <button type="button" disabled={busy === `follow:${post.id}`} aria-label={`${post.follow_status ? post.follow_status === 'pending' ? 'Requested' : 'Following' : 'Follow'} ${post.author.name}`} onClick={() => void follow(post)}><span aria-hidden="true">{post.follow_status === 'active' ? '✓' : '+'}</span><small>{post.follow_status === 'active' ? 'Following' : post.follow_status === 'pending' ? 'Requested' : 'Follow'}</small></button>}
            <button type="button" disabled={busy === `like:${post.id}`} aria-label={`${post.isLiked ? 'Unlike' : 'Like'} post, ${post.likes} likes`} aria-pressed={post.isLiked} onClick={() => void like(post)}><span aria-hidden="true">{post.isLiked ? '♥' : '♡'}</span><small>{post.likes}</small></button>
            <button type="button" aria-label={`Comments, ${post.comments.length}`} onClick={() => setCommentPostId(post.id)}><span aria-hidden="true">◯</span><small>{post.comments.length}</small></button>
            <button type="button" disabled={busy === `save:${post.id}`} aria-label={post.isSaved ? 'Unsave video' : 'Save video'} aria-pressed={post.isSaved} onClick={() => void save(post)}><span aria-hidden="true">{post.isSaved ? '▣' : '▢'}</span><small>{post.isSaved ? 'Saved' : 'Save'}</small></button>
            <button type="button" aria-label="Share video" onClick={() => void share(post)}><span aria-hidden="true">↗</span><small>Share</small></button>
            {!post.isMine && <button type="button" aria-label="Report video" onClick={() => setReportPostId(post.id)}><span aria-hidden="true">⋯</span><small>More</small></button>}
          </div>
        </article>)}
      </div> : <section className="shorts-empty"><span aria-hidden="true">▶</span><h2>No public shorts yet.</h2><p>When people share public videos, they’ll show up here.</p><button type="button" onClick={onOpenExplore}>Explore people and topics</button></section>}
      <nav className="home-feed-bottom-nav" aria-label="Primary navigation"><button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button><button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button><button className="is-active" type="button" aria-current="page"><span aria-hidden="true">▶</span><small>Shorts</small></button><button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button><button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button></nav>
      {selectedPost && <div className="home-feed-modal-backdrop shorts-comments-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommentPostId(null); }}>
        <section ref={commentDialogRef} className="home-feed-composer shorts-comments-dialog" role="dialog" aria-modal="true" aria-labelledby="shorts-comments-title" tabIndex={-1}>
          <header><div><span className="home-feed-eyebrow">SHORTS CONVERSATION</span><h2 id="shorts-comments-title">Comments on {selectedPost.title}</h2></div><button type="button" aria-label="Close comments" onClick={() => setCommentPostId(null)}>×</button></header>
          <div className="shorts-comment-list">{selectedPost.comments.length ? selectedPost.comments.map((comment) => <article key={comment.id}><strong>{comment.author}</strong><p>{comment.text}</p><small>{comment.time}</small></article>) : <p>No comments yet. Start the conversation.</p>}</div>
          <form onSubmit={(event) => void publishComment(event)}><label><span className="sr-only">Write a comment</span><textarea aria-label="Write a comment" maxLength={2000} rows={2} value={commentDrafts[selectedPost.id] ?? ''} onChange={(event) => { setCommentDrafts((current) => ({ ...current, [selectedPost.id]: event.target.value })); setCommentRequestIds((current) => ({ ...current, [selectedPost.id]: crypto.randomUUID() })); setCommentErrors((current) => ({ ...current, [selectedPost.id]: '' })); }} placeholder="Add a thoughtful comment…" /></label>{commentErrors[selectedPost.id] && <p role="alert">{commentErrors[selectedPost.id]}</p>}<button type="submit" disabled={busy === `comment:${selectedPost.id}` || !commentDrafts[selectedPost.id]?.trim()}>{busy === `comment:${selectedPost.id}` ? 'Sending…' : commentErrors[selectedPost.id] ? 'Retry comment' : 'Send comment'}</button></form>
        </section>
      </div>}
      {reportPost && <ReportDialog client={client} targetType="post" targetId={reportPost.id} onClose={() => setReportPostId(null)} onSubmitted={() => { setReportPostId(null); setNotice('Thanks. Your report was sent for review.'); }} />}
    </div>
  );
}
