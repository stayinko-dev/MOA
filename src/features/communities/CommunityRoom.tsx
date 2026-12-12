import { useEffect, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { ReportDialog } from '../moderation/ReportDialog';
import { cancelCommunityEventRsvp, createCommunityEvent, createCommunityPost, loadCommunityRoom, setCommunityEventRsvp, type CommunityRoomData, type RoomEvent } from './communityRoomApi';
import { useDialogAccessibility } from '../../components/useDialogAccessibility';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; communityId: string; userId: string; onBack: () => void };
type RoomTab = 'discussion' | 'events' | 'members';
type RequestId = ReturnType<Crypto['randomUUID']>;

function formatDate(value: string, timezone: string) {
  try { return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(value)); }
  catch { return new Date(value).toLocaleString('en-US'); }
}

function localDateTimeInput() {
  const date = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

function explain(error: unknown) {
  const value = error as { code?: string; message?: string };
  if (value?.code === '42501') return 'This room action is missing a development database permission. Review and apply the community room migration in the development project first.';
  if (value?.code === 'PGRST202') return 'The RSVP function is not installed in the development project yet.';
  return value?.message || 'The room could not be updated. Please try again.';
}

export function CommunityRoom({ client, communityId, userId, onBack }: Props) {
  const [room, setRoom] = useState<CommunityRoomData | null>(null);
  const [tab, setTab] = useState<RoomTab>('discussion');
  const [draft, setDraft] = useState('');
  const [postRequestId, setPostRequestId] = useState(() => crypto.randomUUID());
  const [eventTitle, setEventTitle] = useState('');
  const [eventStartsAt, setEventStartsAt] = useState(localDateTimeInput());
  const [eventLocation, setEventLocation] = useState('');
  const [eventCapacity, setEventCapacity] = useState('');
  const [eventRequestId, setEventRequestId] = useState(() => crypto.randomUUID());
  const [eventDialogOpen, setEventDialogOpen] = useState(false);
  const [eventError, setEventError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [notice, setNotice] = useState('');
  const eventDialogRef = useDialogAccessibility<HTMLElement>(closeEventDialog, busy, eventDialogOpen);
  const [reportTarget, setReportTarget] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError('');
    setRetryAction(null);
    try { setRoom(await loadCommunityRoom(client, communityId, userId)); }
    catch (cause) { setError(explain(cause)); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, communityId, userId]);

  async function submitPost(body: string, requestId: RequestId) {
    setBusy(true); setError(''); setRetryAction(null); setNotice('');
    try {
      await createCommunityPost(client, communityId, userId, body, requestId);
      setDraft(''); setPostRequestId(crypto.randomUUID()); setNotice('Your post was added to the room.');
      await refresh();
    } catch (cause) {
      setError(explain(cause));
      setRetryAction(() => () => { void submitPost(body, requestId); });
    }
    finally { setBusy(false); }
  }

  async function submitEvent(draft: { title: string; startsAt: string; location: string; capacity: number | null }, requestId: RequestId) {
    setBusy(true); setError(''); setRetryAction(null); setEventError(''); setNotice('');
    try {
      await createCommunityEvent(client, communityId, userId, draft, requestId);
      setEventDialogOpen(false); setEventTitle(''); setEventLocation(''); setEventCapacity(''); setEventStartsAt(localDateTimeInput());
      setEventRequestId(crypto.randomUUID());
      setNotice('Your event is now on the schedule.');
      await refresh();
    } catch (cause) { setEventError(explain(cause)); }
    finally { setBusy(false); }
  }

  function publishPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitPost(draft, postRequestId);
  }

  function publishEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitEvent({
      title: eventTitle, startsAt: eventStartsAt, location: eventLocation,
      capacity: eventCapacity.trim() ? Number(eventCapacity) : null,
    }, eventRequestId);
  }

  function updateEventField(update: () => void) {
    update();
    setEventRequestId(crypto.randomUUID());
    setEventError('');
  }

  function openEventDialog() {
    setEventError('');
    setEventDialogOpen(true);
  }

  function closeEventDialog() {
    if (busy) return;
    setEventDialogOpen(false);
    setEventError('');
  }

  async function toggleRsvp(event: RoomEvent) {
    setBusy(true); setError(''); setRetryAction(null); setNotice('');
    try {
      if (event.my_status === 'going' || event.my_status === 'waitlisted') {
        await cancelCommunityEventRsvp(client, event.id);
        setNotice('Your RSVP was cancelled.');
      } else {
        const status = await setCommunityEventRsvp(client, event.id);
        setNotice(status === 'going' ? 'You are going.' : 'The event is full. You are on the waitlist.');
      }
      await refresh();
    } catch (cause) {
      setError(explain(cause));
      setRetryAction(() => () => { void toggleRsvp(event); });
    }
    finally { setBusy(false); }
  }

  const manager = room?.role === 'host' || room?.role === 'moderator';

  return (
    <div className="room-screen">
      <main className="room-main">
        <header className="room-heading"><button className="communities-back" type="button" onClick={onBack} aria-label="Back to communities">←</button><div><span className="home-feed-eyebrow">{room?.community.topic || 'MOA COMMUNITY'}</span><h1>{room?.community.name || 'Community room'}</h1><p>{room?.community.description}</p></div><span className="room-role">{room?.role || 'Member'}</span></header>
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => retryAction ? retryAction() : void refresh()}>{retryAction ? 'Retry action' : 'Retry'}</button></div>}
        {notice && <div className="community-success" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}>×</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading the community room…</div> : room && <>
          <div className="room-summary"><span>{room.members.length} active members</span><span>{room.posts.length} recent posts</span><span>{room.events.length} events</span></div>
          <div className="room-tabs" role="tablist" aria-label="Community room sections">
            {(['discussion', 'events', 'members'] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? 'is-active' : ''} onClick={() => setTab(item)}>{item === 'discussion' ? 'Discussion' : item === 'events' ? 'Events' : 'Members'}</button>)}
          </div>

          {tab === 'discussion' && <>
            <form className="room-post-composer" onSubmit={publishPost}><label htmlFor="room-post">Share with this community</label><textarea id="room-post" value={draft} onChange={(event) => { setDraft(event.target.value); setPostRequestId(crypto.randomUUID()); setError(''); setRetryAction(null); }} maxLength={5000} rows={3} placeholder="Ask a question, share a tip, or start a conversation…" /><footer><span>{draft.length}/5000</span><button type="submit" disabled={busy || !draft.trim()}>{busy ? 'Posting…' : 'Post'}</button></footer></form>
            {room.posts.length ? <div className="room-post-list">{room.posts.map((post) => <article className="room-post" key={post.id}><header><div className="profile-page-post-avatar">{post.author.slice(0, 1).toUpperCase()}</div><div><strong>{post.author}</strong><span>@{post.username} · {new Date(post.created_at).toLocaleString('en-US')}</span></div>{post.user_id !== userId && <button className="home-feed-report" type="button" onClick={() => setReportTarget(post.id)}>Report</button>}</header><p>{post.body}</p></article>)}</div> : <section className="communities-empty"><span aria-hidden="true">◎</span><h2>Start the conversation.</h2><p>Be the first to share a question or useful tip with this community.</p></section>}
          </>}

          {tab === 'events' && <>
            <div className="room-section-heading"><div><h2>Community events</h2><p>Plan a meetup with people who share this interest.</p></div>{manager && <button type="button" onClick={openEventDialog}>Create event</button>}</div>
            {room.events.length ? <div className="room-event-list">{room.events.map((event) => <article className="room-event" key={event.id}><div className="room-event-date"><strong>{new Intl.DateTimeFormat('en-US', { day: '2-digit', timeZone: event.timezone }).format(new Date(event.starts_at))}</strong><span>{new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: event.timezone }).format(new Date(event.starts_at))}</span></div><div className="room-event-copy"><h3>{event.title}</h3><p>{formatDate(event.starts_at, event.timezone)} · {event.location || 'Location to be shared'}</p><small>{event.going}{event.capacity ? ` / ${event.capacity}` : ''} going{event.waitlisted ? ` · ${event.waitlisted} waitlisted` : ''}</small></div><button type="button" disabled={busy} aria-pressed={event.my_status === 'going' || event.my_status === 'waitlisted'} onClick={() => void toggleRsvp(event)}>{event.my_status === 'going' ? 'Going · Cancel' : event.my_status === 'waitlisted' ? 'Waitlisted · Cancel' : 'RSVP'}</button></article>)}</div> : <section className="communities-empty"><span aria-hidden="true">◷</span><h2>No events scheduled.</h2><p>Check back for the next gathering.</p>{manager && <button type="button" onClick={openEventDialog}>Create an event</button>}</section>}
          </>}

          {tab === 'members' && <div className="room-member-list">{room.members.map((member) => <article className="room-member" key={member.user_id}><div className="profile-page-post-avatar">{member.name.slice(0, 1).toUpperCase()}</div><div><strong>{member.name}</strong><span>@{member.username}</span></div><small>{member.role}</small></article>)}</div>}
        </>}
      </main>

      {eventDialogOpen && <div className="home-feed-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEventDialog(); }}><section ref={eventDialogRef} className="home-feed-composer" role="dialog" aria-modal="true" aria-labelledby="room-event-title" tabIndex={-1}><header><div><span className="home-feed-eyebrow">GET TOGETHER</span><h2 id="room-event-title">Create an event</h2></div><button type="button" aria-label="Close event form" onClick={closeEventDialog} disabled={busy}>×</button></header><form onSubmit={publishEvent} aria-busy={busy}><fieldset className="home-feed-composer-fields" disabled={busy}><label>Event title<input required minLength={2} maxLength={100} value={eventTitle} onChange={(event) => updateEventField(() => setEventTitle(event.target.value))} placeholder="e.g. Saturday coffee and sketching" /></label><label>Date and time<input type="datetime-local" min={localDateTimeInput()} required value={eventStartsAt} onChange={(event) => updateEventField(() => setEventStartsAt(event.target.value))} /></label><label>Location<input maxLength={200} value={eventLocation} onChange={(event) => updateEventField(() => setEventLocation(event.target.value))} placeholder="Cafe, park, or online" /></label><label>Capacity (optional)<input type="number" min="1" max="10000" value={eventCapacity} onChange={(event) => updateEventField(() => setEventCapacity(event.target.value))} placeholder="No limit" /></label></fieldset>{busy && <div className="home-feed-publish-status" role="status" aria-live="polite"><strong>Creating your event…</strong><progress aria-label="Event creation in progress" /><small>Keep this window open while the event is saved.</small></div>}{eventError && <p className="home-feed-composer-error" role="alert">{eventError}</p>}<footer><span>Shown in your local time zone.</span><button type="submit" disabled={busy}>{busy ? 'Creating…' : eventError ? 'Retry event' : 'Create event'}</button></footer></form></section></div>}
      {reportTarget && <ReportDialog client={client} targetType="community_post" targetId={reportTarget} onClose={() => setReportTarget(null)} onSubmitted={() => { setReportTarget(null); setNotice('Thanks. Your report was sent for review.'); }} />}
    </div>
  );
}

