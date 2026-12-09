import { useEffect, useMemo, useState } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadActivities, loadUnreadActivityCount, markActivityRead, markAllActivitiesRead, type ActivityItem } from './activityApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; userId: string; onGoHome: () => void; onOpenCommunities: () => void; onOpenExplore: () => void; onOpenProfile: () => void; onOpenMemberProfile: (memberId: string) => void; onUnreadChange: (count: number) => void };
type Filter = 'all' | 'unread';

function description(item: ActivityItem) {
  const messages = {
    follow: 'started following you.', follow_request: 'requested to follow you.', follow_accepted: 'accepted your follow request.',
    post_like: 'liked your post.', post_comment: 'commented on your post.',
    community_join_request: 'requested to join your community.', community_join_approved: 'approved your community request.',
    community_join_declined: 'could not approve your community request.', event_rsvp: 'is going to your event.',
  } satisfies Record<ActivityItem['notification_type'], string>;
  return messages[item.notification_type];
}

export function ActivitiesPage({ client, userId, onGoHome, onOpenCommunities, onOpenExplore, onOpenProfile, onOpenMemberProfile, onUnreadChange }: Props) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function refresh() {
    setLoading(true); setError('');
    try {
      const [result, unread] = await Promise.all([loadActivities(client, userId), loadUnreadActivityCount(client, userId)]);
      setItems(result);
      setUnreadCount(unread);
      onUnreadChange(unread);
    } catch (cause) { setError((cause as { message?: string })?.message || 'Notifications could not be loaded. Apply and validate the development notifications migration first.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, userId]);
  const visible = useMemo(() => filter === 'unread' ? items.filter((item) => !item.read_at) : items, [filter, items]);

  async function openActivity(item: ActivityItem) {
    setError('');
    if (!item.read_at) {
      try {
        await markActivityRead(client, item.id, userId);
        setItems((current) => current.map((row) => row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row));
        setUnreadCount((current) => {
          const next = Math.max(0, current - 1);
          onUnreadChange(next);
          return next;
        });
      } catch (cause) { setError((cause as { message?: string })?.message || 'This notification could not be marked read.'); return; }
    }
    if (item.target_type === 'post') {
      const url = new URL(window.location.href);
      url.searchParams.set('post', item.target_id);
      window.history.replaceState({}, '', url.toString());
      onGoHome();
    } else if (item.target_type === 'community' || item.target_type === 'event') onOpenCommunities();
    else onOpenMemberProfile(item.target_id);
  }

  async function markAllRead() {
    setBusy(true); setError('');
    try {
      await markAllActivitiesRead(client, userId);
      setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })));
      setUnreadCount(0);
      onUnreadChange(0);
    } catch (cause) { setError((cause as { message?: string })?.message || 'Notifications could not be updated.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="activities-screen">
      <main className="activities-main">
        <header className="activities-heading"><div><span className="home-feed-eyebrow">YOUR MOA</span><h1>Notifications</h1><p>Updates from people and communities you follow.</p></div>{unreadCount > 0 && <button type="button" disabled={busy} onClick={() => void markAllRead()}>{busy ? 'Saving…' : 'Mark all read'}</button>}</header>
        <div className="activities-tabs" role="tablist" aria-label="Filter notifications">{(['all', 'unread'] as const).map((value) => <button key={value} role="tab" aria-selected={filter === value} className={filter === value ? 'is-active' : ''} type="button" onClick={() => setFilter(value)}>{value === 'all' ? 'All' : `Unread${unreadCount > 0 ? ` · ${unreadCount}` : ''}`}</button>)}</div>
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => void refresh()}>Retry</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading notifications…</div> : visible.length ? <div className="activities-list">{visible.map((item) => <button className={`activity-item${item.read_at ? '' : ' is-unread'}`} key={item.id} type="button" onClick={() => void openActivity(item)} aria-label={`${item.actor_name} ${description(item)}`}><span className="activity-avatar">{item.actor_name.slice(0, 1).toUpperCase()}</span><span className="activity-copy"><span><strong>{item.actor_name}</strong> {description(item)}</span><small>@{item.actor_username} · {new Date(item.created_at).toLocaleString('en-US')}</small></span>{!item.read_at && <span className="activity-unread-dot" aria-label="Unread" />}</button>)}</div> : <section className="activities-empty"><span aria-hidden="true">♧</span><h2>{filter === 'unread' ? 'You are all caught up.' : 'Nothing new yet.'}</h2><p>When someone connects with you, updates will appear here.</p></section>}
      </main>
      <nav className="home-feed-bottom-nav" aria-label="Primary navigation"><button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button><button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button><button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button><button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button></nav>
    </div>
  );
}
