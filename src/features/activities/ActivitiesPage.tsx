import { useEffect, useMemo, useState } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import {
  loadActivities,
  loadJoinedCommunities,
  loadUpcomingEvents,
  loadUnreadActivityCount,
  markActivityRead,
  markAllActivitiesRead,
  type ActivityItem,
  type JoinedCommunityActivity,
  type UpcomingEventActivity,
} from './activityApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = {
  client: Client;
  userId: string;
  onGoHome: () => void;
  onOpenCommunities: () => void;
  onOpenCommunityRoom: (communityId: string) => void;
  onOpenExplore: () => void;
  onOpenProfile: () => void;
  onOpenShorts?: () => void;
  onOpenMemberProfile: (memberId: string) => void;
  onUnreadChange: (count: number) => void;
};
type Filter = 'all' | 'unread';
type Section = 'notifications' | 'communities' | 'events';

function activityErrorMessage(error: unknown, fallback: string): string {
  const cause = error as { code?: string; message?: string; name?: string };
  if (cause?.code === '42501') return 'Activity permissions are not enabled in the development database yet. Apply the reviewed migrations, then try again.';
  if (cause?.code === '42P01' || cause?.code === 'PGRST205' || cause?.code === 'PGRST202') return 'Activity tables or functions are not installed in this Supabase project yet. Apply the reviewed migrations first.';
  if (cause?.name === 'TypeError' && /fetch|network/i.test(cause.message ?? '')) return 'Could not reach MOA. Check your internet connection and try again.';
  return cause?.message || fallback;
}
function description(item: ActivityItem) {
  const messages = {
    follow: 'started following you.', follow_request: 'requested to follow you.', follow_accepted: 'accepted your follow request.',
    post_like: 'liked your post.', post_comment: 'commented on your post.',
    community_join_request: 'requested to join your community.', community_join_approved: 'approved your community request.',
    community_join_declined: 'could not approve your community request.', event_rsvp: 'is going to your event.',
  } satisfies Record<ActivityItem['notification_type'], string>;
  return messages[item.notification_type];
}

function roleLabel(role: JoinedCommunityActivity['role']) {
  return role === 'host' ? 'Host' : role === 'moderator' ? 'Moderator' : 'Member';
}

export function ActivitiesPage({ client, userId, onGoHome, onOpenCommunities, onOpenCommunityRoom, onOpenExplore, onOpenProfile, onOpenShorts = () => {}, onOpenMemberProfile, onUnreadChange }: Props) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [communities, setCommunities] = useState<JoinedCommunityActivity[]>([]);
  const [events, setEvents] = useState<UpcomingEventActivity[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [section, setSection] = useState<Section>('notifications');
  const [loading, setLoading] = useState(true);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [sectionError, setSectionError] = useState('');

  async function refresh() {
    setLoading(true); setError(''); setRetryAction(null);
    try {
      const [result, unread] = await Promise.all([loadActivities(client, userId), loadUnreadActivityCount(client, userId)]);
      setItems(result);
      setUnreadCount(unread);
      onUnreadChange(unread);
    } catch (cause) {
      setError(activityErrorMessage(cause, 'Notifications could not be loaded. Apply and validate the development notifications migration first.'));
      setRetryAction(() => () => { void refresh(); });
    }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, userId]);
  const visible = useMemo(() => filter === 'unread' ? items.filter((item) => !item.read_at) : items, [filter, items]);

  async function showSection(next: Section) {
    setSection(next);
    setSectionError('');
    if (next === 'notifications') return;

    setSectionLoading(true);
    try {
      if (next === 'communities') setCommunities(await loadJoinedCommunities(client, userId));
      else setEvents(await loadUpcomingEvents(client, userId));
    } catch (cause) {
      setSectionError(activityErrorMessage(cause, 'Your activity could not be loaded. Apply and validate the development community migrations first.'));
    } finally { setSectionLoading(false); }
  }

  async function openActivity(item: ActivityItem) {
    setError(''); setRetryAction(null);
    if (!item.read_at) {
      try {
        await markActivityRead(client, item.id, userId);
        setItems((current) => current.map((row) => row.id === item.id ? { ...row, read_at: new Date().toISOString() } : row));
        setUnreadCount((current) => {
          const next = Math.max(0, current - 1);
          onUnreadChange(next);
          return next;
        });
      } catch (cause) {
        setError(activityErrorMessage(cause, 'This notification could not be marked read.'));
        setRetryAction(() => () => { void openActivity(item); });
        return;
      }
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
    setBusy(true); setError(''); setRetryAction(null);
    try {
      await markAllActivitiesRead(client, userId);
      setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })));
      setUnreadCount(0);
      onUnreadChange(0);
    } catch (cause) {
      setError(activityErrorMessage(cause, 'Notifications could not be updated.'));
      setRetryAction(() => () => { void markAllRead(); });
    }
    finally { setBusy(false); }
  }

  const title = section === 'notifications' ? 'Notifications' : section === 'communities' ? 'Your communities' : 'Upcoming events';
  const subtitle = section === 'notifications'
    ? 'Updates from people and communities you follow.'
    : section === 'communities' ? 'The communities you have joined.' : 'Events you have RSVP’d to.';

  return (
    <div className="activities-screen">
      <main className="activities-main">
        <header className="activities-heading"><div><span className="home-feed-eyebrow">YOUR MOA</span><h1>{title}</h1><p>{subtitle}</p></div>{section === 'notifications' && unreadCount > 0 && <button type="button" disabled={busy} onClick={() => void markAllRead()}>{busy ? 'Saving…' : 'Mark all read'}</button>}</header>
        <div className="activities-tabs" role="tablist" aria-label="Your activity">
          {(['notifications', 'communities', 'events'] as const).map((value) => <button key={value} role="tab" aria-selected={section === value} className={section === value ? 'is-active' : ''} type="button" onClick={() => void showSection(value)}>{value === 'notifications' ? `Notifications${unreadCount ? ` · ${unreadCount > 99 ? '99+' : unreadCount}` : ''}` : value === 'communities' ? 'Communities' : 'Events'}</button>)}
        </div>
        {section === 'notifications' && <>
          <div className="activities-filter-tabs" role="tablist" aria-label="Filter notifications">{(['all', 'unread'] as const).map((value) => <button key={value} role="tab" aria-selected={filter === value} className={filter === value ? 'is-active' : ''} type="button" onClick={() => setFilter(value)}>{value === 'all' ? 'All' : `Unread${unreadCount > 0 ? ` · ${unreadCount > 99 ? '99+' : unreadCount}` : ''}`}</button>)}</div>
          {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => { if (retryAction) retryAction(); else void refresh(); }}>Retry</button></div>}
          {loading ? <div className="home-feed-loading" role="status">Loading notifications…</div> : visible.length ? <div className="activities-list">{visible.map((item) => <button className={`activity-item${item.read_at ? '' : ' is-unread'}`} key={item.id} type="button" onClick={() => void openActivity(item)} aria-label={`${item.actor_name} ${description(item)}`}><span className="activity-avatar">{item.actor_name.slice(0, 1).toUpperCase()}</span><span className="activity-copy"><span><strong>{item.actor_name}</strong> {description(item)}</span><small>@{item.actor_username} · {new Date(item.created_at).toLocaleString('en-US')}</small></span>{!item.read_at && <span className="activity-unread-dot" aria-label="Unread" />}</button>)}</div> : <section className="activities-empty"><span aria-hidden="true">♧</span><h2>{filter === 'unread' ? 'You are all caught up.' : 'Nothing new yet.'}</h2><p>When someone connects with you, updates will appear here.</p></section>}
        </>}
        {section !== 'notifications' && <>
          {sectionError && <div className="home-feed-alert" role="alert"><span>{sectionError}</span><button type="button" onClick={() => void showSection(section)}>Retry</button></div>}
          {sectionLoading ? <div className="home-feed-loading" role="status">Loading {section}…</div> : section === 'communities' ? communities.length ? <div className="activity-collection-list">{communities.map((community) => <button className="activity-collection-card" key={community.id} type="button" onClick={() => onOpenCommunityRoom(community.id)}><span className="activity-collection-icon" aria-hidden="true">♧</span><span className="activity-collection-copy"><strong>{community.name}</strong><small>{community.topic} · {roleLabel(community.role)}</small></span><span aria-hidden="true">→</span></button>)}</div> : !sectionError && <section className="activities-empty"><span aria-hidden="true">♧</span><h2>No communities yet.</h2><p>Join a community to keep up with its conversations and events.</p><button type="button" onClick={onOpenCommunities}>Explore communities</button></section> : events.length ? <div className="activity-collection-list">{events.map((event) => <button className="activity-collection-card activity-event-card" key={event.id} type="button" onClick={() => onOpenCommunityRoom(event.community_id)}><span className="activity-collection-icon" aria-hidden="true">◷</span><span className="activity-collection-copy"><strong>{event.title}</strong><small>{event.community_name} · {new Date(event.starts_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}{event.location ? ` · ${event.location}` : ''}</small></span><span className={`activity-rsvp-badge${event.rsvp_status === 'waitlisted' ? ' is-waitlisted' : ''}`}>{event.rsvp_status === 'going' ? 'Going' : 'Waitlist'}</span></button>)}</div> : !sectionError && <section className="activities-empty"><span aria-hidden="true">◷</span><h2>No upcoming events.</h2><p>Your event RSVPs will show here with the community and local start time.</p><button type="button" onClick={onOpenCommunities}>Find an event</button></section>}
        </>}
      </main>
      <nav className="home-feed-bottom-nav" aria-label="Primary navigation"><button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button><button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button><button type="button" onClick={onOpenShorts}><span aria-hidden="true">▶</span><small>Shorts</small></button><button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button><button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button></nav>
    </div>
  );
}

