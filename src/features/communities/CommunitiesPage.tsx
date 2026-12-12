import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { createCommunity, createCommunityInvite, joinCommunity, leaveCommunity, loadCommunities, redeemCommunityInvite, resolveCommunityRequest, type Community, type CommunityInviteRequest, type CommunityJoinPolicy } from './communitiesApi';
import { useDialogAccessibility } from '../../components/useDialogAccessibility';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; userId: string; onBack: () => void; onOpenExplore: () => void; onOpenProfile: () => void; onOpenShorts?: () => void; onOpenRoom: (communityId: string) => void };
const topics = ['Language Exchange', 'Travel', 'Cooking', 'Food', 'Beauty', 'Fitness', 'Help', 'Housing'];

function newCommunityInviteRequest(): CommunityInviteRequest {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return { requestId: crypto.randomUUID(), token: Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('') };
}

function messageFor(error: unknown) {
  const cause = error as { code?: string; message?: string };
  if (cause?.code === 'MOA_IDEMPOTENCY_CONFLICT') return 'This request ID already belongs to a different community. Reload the community list before creating another.';
  if (cause?.code === 'MOA_COMMUNITY_COVER_UPLOAD') return cause.message || 'The community was saved, but the cover upload failed. Retry to finish uploading it.';
  if (cause?.code === '42501') return 'Community permissions are not enabled in the development database yet. Review and apply the prepared communities migration first.';
  if (cause?.code === '42P01' || cause?.code === 'PGRST205' || cause?.code === 'PGRST202') return 'Community tables or invite functions are not installed in this Supabase project yet.';
  return cause?.message || 'The community action could not be completed. Try again.';
}

function policyLabel(policy: CommunityJoinPolicy) {
  if (policy === 'open') return 'Open to everyone';
  if (policy === 'approval') return 'Host approval';
  return 'Invite only';
}

export function CommunitiesPage({ client, userId, onBack, onOpenExplore, onOpenProfile, onOpenShorts = () => {}, onOpenRoom }: Props) {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [topic, setTopic] = useState('All');
  const [queryDraft, setQueryDraft] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createConflict, setCreateConflict] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [createTopic, setCreateTopic] = useState('Language Exchange');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [joinPolicy, setJoinPolicy] = useState<CommunityJoinPolicy>('open');
  const [cover, setCover] = useState<File | null>(null);
  const [createRequestId, setCreateRequestId] = useState(() => crypto.randomUUID());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [inviteLinks, setInviteLinks] = useState<Record<string, string>>({});
  const inviteLinksRef = useRef<Record<string, string>>({});
  const inviteRequests = useRef<Record<string, CommunityInviteRequest>>({});
  const [inviteNotice, setInviteNotice] = useState('');
  const inviteProcessed = useRef(false);
  const createDialogRef = useDialogAccessibility<HTMLElement>(closeCreateComposer, busyId === 'create', composerOpen);

  async function refresh(search = query, selectedTopic = topic) {
    setLoading(true); setError(''); setRetryAction(null);
    try { setCommunities(await loadCommunities(client, userId, search, selectedTopic)); }
    catch (cause) { setError(messageFor(cause)); }
    finally { setLoading(false); }
  }

  async function redeemInvite(token: string) {
    setLoading(true); setError(''); setRetryAction(null);
    try {
      await redeemCommunityInvite(client, token);
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('invite');
      window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
      setInviteNotice('Invitation accepted. You are now a community member.');
      await refresh();
    } catch (cause) {
      setError(messageFor(cause));
      setRetryAction(() => () => { void redeemInvite(token); });
      try { setCommunities(await loadCommunities(client, userId)); } catch { /* Keep the invitation error visible. */ }
    } finally { setLoading(false); }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('invite');
    if (!token || inviteProcessed.current) { void refresh(); return; }
    inviteProcessed.current = true;
    void redeemInvite(token);
  }, [client, userId]);

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return communities.filter((community) => (topic === 'All' || community.topic.toLocaleLowerCase() === topic.toLocaleLowerCase()) &&
      (!search || `${community.name} ${community.description} ${community.topic} ${community.creator_name}`.toLocaleLowerCase().includes(search)));
  }, [communities, query, topic]);
  const hasCommunityFilter = Boolean(query.trim() || topic !== 'All');

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(queryDraft);
    await refresh(queryDraft, topic);
  }

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyId('create'); setError(''); setRetryAction(null); setCreateError('');
    try {
      await createCommunity(client, userId, { name, description, topic: createTopic, visibility, join_policy: visibility === 'private' ? 'invite' : joinPolicy, cover }, createRequestId);
      setName(''); setDescription(''); setCover(null); setComposerOpen(false); setCreateError('');
      setCreateRequestId(crypto.randomUUID());
      await refresh();
    } catch (cause) {
      setCreateError(messageFor(cause));
      setCreateConflict((cause as { code?: string })?.code === 'MOA_IDEMPOTENCY_CONFLICT');
    }
    finally { setBusyId(null); }
  }

  function openCreateComposer() {
    setCreateError('');
    setCreateConflict(false);
    setComposerOpen(true);
  }

  async function recoverCreateConflict() {
    setComposerOpen(false);
    setCreateError('');
    setCreateConflict(false);
    setCreateRequestId(crypto.randomUUID());
    await refresh();
  }

  function closeCreateComposer() {
    if (busyId === 'create') return;
    setComposerOpen(false);
    setCreateError('');
  }

  async function join(community: Community) {
    setBusyId(community.id); setError(''); setRetryAction(null);
    try {
      const status = await joinCommunity(client, community.id, userId, community.join_policy);
      setCommunities((current) => current.map((item) => item.id === community.id
        ? { ...item, membership: { community_id: item.id, role: 'member', status } }
        : item));
    } catch (cause) { setError(messageFor(cause)); setRetryAction(() => () => { void join(community); }); }
    finally { setBusyId(null); }
  }

  async function leave(community: Community) {
    const membership = community.membership;
    if (!membership) return;
    setBusyId(community.id); setError(''); setRetryAction(null);
    try {
      await leaveCommunity(client, community.id, userId, membership.role);
      setCommunities((current) => current.map((item) => item.id === community.id ? { ...item, membership: null } : item));
    } catch (cause) { setError(messageFor(cause)); setRetryAction(() => () => { void leave(community); }); }
    finally { setBusyId(null); }
  }

  async function invite(community: Community) {
    setBusyId(`invite:${community.id}`); setError(''); setRetryAction(null);
    try {
      let link = inviteLinksRef.current[community.id];
      if (!link) {
        const request = inviteRequests.current[community.id] ?? newCommunityInviteRequest();
        inviteRequests.current[community.id] = request;
        const token = await createCommunityInvite(client, community.id, request);
        const url = new URL(import.meta.env.BASE_URL, window.location.origin);
        url.searchParams.set('invite', token);
        link = url.toString();
        inviteLinksRef.current[community.id] = link;
        setInviteLinks((current) => ({ ...current, [community.id]: link }));
        delete inviteRequests.current[community.id];
      }
      if (navigator.share) {
        await navigator.share({ title: `Join ${community.name} on MOA`, text: 'You are invited to join this MOA community.', url: link });
        setInviteNotice('Invitation is ready to share.');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        setInviteNotice('Invitation link copied.');
      } else setInviteNotice('Invitation link created. Copy it from the community card.');
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError(messageFor(cause));
      setRetryAction(() => () => { void invite(community); });
    } finally { setBusyId(null); }
  }

  async function resolveRequest(community: Community, requesterId: string, status: 'active' | 'rejected') {
    setBusyId(`request:${community.id}:${requesterId}`); setError(''); setRetryAction(null);
    try {
      await resolveCommunityRequest(client, community.id, requesterId, status);
      setCommunities((current) => current.map((item) => item.id === community.id
        ? { ...item, pending_requests: item.pending_requests.filter((request) => request.user_id !== requesterId) }
        : item));
    } catch (cause) { setError(messageFor(cause)); setRetryAction(() => () => { void resolveRequest(community, requesterId, status); }); }
    finally { setBusyId(null); }
  }

  async function copyInvite(communityId: string) {
    const link = inviteLinks[communityId];
    if (!link) return;
    setError(''); setRetryAction(null);
    try { await navigator.clipboard.writeText(link); setInviteNotice('Invitation link copied.'); }
    catch (cause) {
      setError(messageFor(cause));
      setRetryAction(() => () => { void copyInvite(communityId); });
    }
  }

  return (
    <div className="communities-screen">
      <main className="communities-main">
        <header className="communities-heading">
          <button className="communities-back" type="button" onClick={onBack} aria-label="Back to Home">←</button>
          <div><span className="home-feed-eyebrow">FIND YOUR PEOPLE</span><h1>Communities</h1><p>Small groups built around what you love.</p></div>
          <button className="communities-create-button" type="button" onClick={openCreateComposer}>Create a community <span aria-hidden="true">↗</span></button>
        </header>

        <form className="communities-search" onSubmit={(event) => void submitSearch(event)} role="search">
          <label htmlFor="community-search"><span aria-hidden="true">⌕</span><input id="community-search" aria-label="Search communities or topics" value={queryDraft} onChange={(event) => setQueryDraft(event.target.value)} placeholder="Search communities or topics" /></label>
          <button type="submit" aria-label="Search communities or topics">↵</button>
        </form>

        <div className="communities-topic-list" role="group" aria-label="Filter communities by topic">
          {['All', ...topics].map((item) => <button key={item} type="button" className={topic === item ? 'is-active' : ''} aria-pressed={topic === item} onClick={() => { setTopic(item); void refresh(query, item); }}>{item}</button>)}
        </div>

        {inviteNotice && <div className="community-success" role="status">{inviteNotice}<button type="button" onClick={() => setInviteNotice('')} aria-label="Dismiss message">×</button></div>}
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => retryAction ? retryAction() : void refresh()}>{retryAction ? 'Retry action' : 'Reload communities'}</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading communities…</div> : filtered.length === 0 ? (
          <section className="communities-empty"><span aria-hidden="true">◎</span><h2>{hasCommunityFilter ? 'No communities match your search.' : 'Start the first community.'}</h2><p>{hasCommunityFilter ? 'Try another keyword or topic.' : 'Create a small space where people can share, ask, and meet.'}</p><button type="button" onClick={openCreateComposer}>Create a community</button></section>
        ) : <div className="communities-grid">{filtered.map((community) => {
          const member = community.membership;
          const host = member?.role === 'host';
          const status = member?.status;
          const isManager = status === 'active' && (member?.role === 'host' || member?.role === 'moderator');
          return <article className="community-card" key={community.id}>
            {community.cover_url ? <img className="community-cover" src={community.cover_url} alt={`${community.name} cover`} loading="lazy" /> : <div className="community-cover community-cover-fallback"><span>{community.topic.slice(0, 1)}</span></div>}
            <div className="community-card-content">
              <div className="community-card-meta"><span className="home-feed-topic">{community.topic}</span><span className="community-policy">{community.visibility === 'private' ? 'Private' : policyLabel(community.join_policy)}</span></div>
              <h2>{community.name}</h2>
              <p>{community.description || 'A community for sharing ideas, experiences, and recommendations.'}</p>
              <div className="community-card-footer"><span>By {community.creator_name}</span>
                {status === 'active' ? <div className="community-member-actions"><button className="community-room-button" type="button" onClick={() => onOpenRoom(community.id)}>Open room</button>{host ? <button className="community-joined-button" type="button" disabled={busyId === `invite:${community.id}`} onClick={() => void invite(community)}>{busyId === `invite:${community.id}` ? 'Creating link…' : 'Invite'}</button> : <button className="community-joined-button" type="button" disabled={busyId === community.id} onClick={() => void leave(community)}>Leave</button>}</div> : status === 'pending' ? <span className="community-membership-status">Request sent</span> : community.join_policy === 'invite' ? <span className="community-membership-status">Invite only</span> : <button className="community-join-button" type="button" disabled={busyId === community.id} onClick={() => void join(community)}>{busyId === community.id ? 'Joining…' : community.join_policy === 'approval' ? 'Request to join' : 'Join'}</button>}
              </div>
              {host && inviteLinks[community.id] && <div className="community-invite-row"><input aria-label="Community invitation link" readOnly value={inviteLinks[community.id]} /><button type="button" onClick={() => void copyInvite(community.id)}>Copy</button></div>}
              {isManager && community.pending_requests.length > 0 && <section className="community-requests" aria-label={`Join requests for ${community.name}`}><h3>Join requests <span>{community.pending_requests.length}</span></h3>{community.pending_requests.map((request) => <div className="community-request-row" key={request.user_id}><div><strong>{request.name}</strong><span>@{request.username}</span></div><button type="button" disabled={busyId === `request:${community.id}:${request.user_id}`} onClick={() => void resolveRequest(community, request.user_id, 'active')}>Approve</button><button className="community-request-decline" type="button" disabled={busyId === `request:${community.id}:${request.user_id}`} onClick={() => void resolveRequest(community, request.user_id, 'rejected')}>Decline</button></div>)}</section>}
            </div>
          </article>;
        })}</div>}
      </main>

      <nav className="home-feed-bottom-nav" aria-label="Primary navigation">
        <button type="button" onClick={onBack}><span aria-hidden="true">⌂</span><small>Home</small></button>
        <button className="is-active" type="button" aria-current="page"><span aria-hidden="true">⌕</span><small>Communities</small></button>
        <button type="button" onClick={onOpenShorts}><span aria-hidden="true">▶</span><small>Shorts</small></button>
        <button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button>
        <button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button>
      </nav>

      {composerOpen && <div className="home-feed-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeCreateComposer(); }}>
        <section ref={createDialogRef} className="home-feed-composer community-composer" role="dialog" aria-modal="true" aria-labelledby="community-create-title" tabIndex={-1}>
          <header><div><span className="home-feed-eyebrow">START A SHARED INTEREST</span><h2 id="community-create-title">Create a community</h2></div><button type="button" onClick={closeCreateComposer} disabled={busyId === 'create'} aria-label="Close community form">×</button></header>
          <form onSubmit={(event) => void submitCreate(event)} aria-busy={busyId === 'create'}>
            <fieldset className="home-feed-composer-fields" disabled={busyId === 'create'}>
            <label>Community name<input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="e.g. Weekend Seoul Walks" /></label>
            <label>Topic<select value={createTopic} onChange={(event) => setCreateTopic(event.target.value)}>{topics.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={3} placeholder="What will members share or do together?" /></label>
            <label>Access<select value={visibility} onChange={(event) => { const value = event.target.value as 'public' | 'private'; setVisibility(value); if (value === 'private') setJoinPolicy('invite'); }}>{<><option value="public">Public community</option><option value="private">Private · invite only</option></>}</select></label>
            {visibility === 'public' && <label>Joining<select value={joinPolicy} onChange={(event) => setJoinPolicy(event.target.value as CommunityJoinPolicy)}><option value="open">Anyone can join</option><option value="approval">Host approves requests</option><option value="invite">Invite only</option></select></label>}
            <label className="home-feed-upload">Cover image<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={(event) => setCover(event.target.files?.[0] ?? null)} /><span>{cover ? `${cover.name} · ${(cover.size / 1024 / 1024).toFixed(1)} MB` : 'Optional · JPEG, PNG, WebP, or HEIC up to 10 MB'}</span></label>
            </fieldset>
            {busyId === 'create' && <div className="home-feed-publish-status" role="status" aria-live="polite"><strong>Creating your community…</strong><progress aria-label="Community creation in progress" /><small>Keep this window open while your community is saved.</small></div>}
            {createError && <p className="home-feed-composer-error" role="alert">{createError}</p>}
            {createConflict && <button type="button" onClick={() => void recoverCreateConflict()}>Reload communities and close</button>}
            <footer><span>You'll be the community host.</span><button type="submit" disabled={busyId === 'create' || name.trim().length < 2}>{busyId === 'create' ? 'Creating…' : 'Create community'}</button></footer>
          </form>
        </section>
      </div>}
    </div>
  );
}


