import { useEffect, useState, type FormEvent } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadCreatorDiscovery, type CreatorCard } from './creatorDiscoveryApi';
import { joinCommunity, loadCommunities, type Community, type CommunityJoinPolicy } from '../communities/communitiesApi';
import { loadFeedPosts, toggleFollow, type FeedPost } from '../feed/feedApi';
import '../../styles/creator-discovery.css';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Person = { id: string; username: string; display_name: string; bio: string; city: string | null; country_code: string | null; interests: string[] };
type Tab = 'people' | 'posts' | 'communities';
type Props = { client: Client; userId: string; onGoHome: () => void; onOpenCommunities: () => void; onOpenProfile: () => void; onOpenShorts?: () => void; onOpenMemberProfile?: (memberId: string) => void };
const topics = ['Language Exchange', 'Travel', 'Cooking', 'Restaurants', 'Beauty', 'Fitness', 'Help', 'Housing'];
const filterTerm = (term: string) => term.trim().replace(/[\\%_]/g, '\\$&');
function errorMessage(error: unknown, resource: Tab, fallback: string): string {
  const cause = error as { code?: string; message?: string; name?: string };
  const label = resource === 'people' ? 'People' : resource === 'posts' ? 'Post' : 'Community';
  if (cause?.code === '42501') return `${label} access is not enabled in the development database yet. Apply the reviewed MOA database migrations, then try again.`;
  if (cause?.code === '42P01' || cause?.code === 'PGRST205' || cause?.code === 'PGRST202') return `${label} tables or functions are not installed in this Supabase project yet. Apply the reviewed migrations first.`;
  if (cause?.name === 'TypeError' && /fetch|network/i.test(cause.message ?? '')) return 'Could not reach MOA. Check your internet connection and try again.';
  return cause?.message || fallback;
}


export function ExplorePage({ client, userId, onGoHome, onOpenCommunities, onOpenProfile, onOpenShorts = () => {}, onOpenMemberProfile }: Props) {
  const [tab, setTab] = useState<Tab>('people');
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [creators, setCreators] = useState<CreatorCard[]>([]);
  const [creatorsLoading, setCreatorsLoading] = useState(true);
  const [creatorsError, setCreatorsError] = useState('');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [followState, setFollowState] = useState<Record<string, 'active' | 'pending' | null>>({});
  const [membershipState, setMembershipState] = useState<Record<string, 'active' | 'pending' | null>>({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<{ label: string; run: () => void } | null>(null);
  const [searched, setSearched] = useState(false);

  async function refreshCreators() {
    setCreatorsLoading(true);
    setCreatorsError('');
    try {
      const results = await loadCreatorDiscovery(client, userId);
      setCreators(results);
      setFollowState((current) => ({ ...current, ...Object.fromEntries(results.map((creator) => [creator.id, creator.follow_status])) }));
    } catch (cause) {
      setCreatorsError(errorMessage(cause, 'people', 'Creators could not be loaded. Please try again.'));
    } finally { setCreatorsLoading(false); }
  }

  useEffect(() => { void refreshCreators(); }, [client, userId]);

  async function search(term = draft, selectedTab = tab) {
    const clean = term.trim();
    setDraft(term);
    setQuery(clean);
    setTab(selectedTab);
    setSearched(true);
    setError('');
    setRetryAction(null);
    setLoading(true);
    setPeople([]); setPosts([]); setCommunities([]);
    if (!clean) { setLoading(false); return; }
    const pattern = `%${filterTerm(clean)}%`;
    try {
      if (selectedTab === 'people') {
        const [byName, byHandle] = await Promise.all([
          client.from('profiles').select('id,username,display_name,bio,city,country_code,interests').ilike('display_name', pattern).limit(25),
          client.from('profiles').select('id,username,display_name,bio,city,country_code,interests').ilike('username', pattern).limit(25),
        ]);
        if (byName.error || byHandle.error) throw byName.error ?? byHandle.error;
        const matches = [...new Map([...(byName.data ?? []), ...(byHandle.data ?? [])].filter((row) => row.id !== userId).map((row) => [row.id, row as Person])).values()];
        setPeople(matches);
        if (matches.length) {
          const { data: follows, error: followsError } = await client.from('follows').select('followed_id,status').eq('follower_id', userId).in('followed_id', matches.map((person) => person.id));
          if (followsError) throw followsError;
          setFollowState(Object.fromEntries((follows ?? []).map((row) => [row.followed_id, row.status as 'active' | 'pending'])));
        }
      } else if (selectedTab === 'posts') {
        const [byText, byTopic] = await Promise.all([
          client.from('posts').select('id').ilike('body', pattern).order('created_at', { ascending: false }).limit(40),
          client.from('post_topics').select('post_id').ilike('topic', pattern).limit(40),
        ]);
        if (byText.error || byTopic.error) throw byText.error ?? byTopic.error;
        const ids = [...new Set([...(byText.data ?? []).map((row) => row.id), ...(byTopic.data ?? []).map((row) => row.post_id)])];
        setPosts(await loadFeedPosts(client, userId, { postIds: ids }));
      } else {
        setCommunities(await loadCommunities(client, userId, clean));
      }
    } catch (cause) {
      setError(errorMessage(cause, selectedTab, 'Search failed. Please try again.'));
    } finally { setLoading(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await search(draft, tab);
  }

  async function follow(person: { id: string }) {
    setBusy(`follow:${person.id}`);
    setError('');
    setRetryAction(null);
    try {
      const status = await toggleFollow(client, userId, person.id, !followState[person.id]);
      setFollowState((state) => ({ ...state, [person.id]: status }));
    } catch (cause) {
      setError(errorMessage(cause, 'people', 'Follow could not be updated.'));
      setRetryAction({ label: 'Retry follow', run: () => { void follow(person); } });
    }
    finally { setBusy(null); }
  }

  async function join(community: Community) {
    setBusy(`join:${community.id}`);
    setError('');
    setRetryAction(null);
    try {
      const status = await joinCommunity(client, community.id, userId, community.join_policy as CommunityJoinPolicy);
      setMembershipState((state) => ({ ...state, [community.id]: status }));
    } catch (cause) {
      setError(errorMessage(cause, 'communities', 'Community membership could not be updated.'));
      setRetryAction({ label: 'Retry join', run: () => { void join(community); } });
    }
    finally { setBusy(null); }
  }

  const count = tab === 'people' ? people.length : tab === 'posts' ? posts.length : communities.length;

  return (
    <div className="explore-screen">
      <main className="explore-main">
        <header className="explore-heading"><div><span className="home-feed-eyebrow">FIND YOUR PEOPLE</span><h1>Explore</h1><p>Discover people, posts, and communities through shared interests.</p></div></header>
        <form className="explore-search" onSubmit={(event) => void submit(event)}>
          <label><span aria-hidden="true">⌕</span><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={tab === 'people' ? 'Search people by name or username' : tab === 'posts' ? 'Search posts or topics' : 'Search communities or topics'} aria-label={`Search ${tab}`} /></label>
          <button type="submit" aria-label="Submit search" disabled={loading}>{loading ? '…' : '↵'}</button>
        </form>
        <div className="explore-tabs" role="tablist" aria-label="Search category">
          {(['people', 'posts', 'communities'] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? 'is-active' : ''} onClick={() => { setTab(item); if (draft.trim()) void search(draft, item); }}>{item === 'people' ? 'People' : item === 'posts' ? 'Posts' : 'Communities'}</button>)}
        </div>

        {tab === 'posts' && <div className="explore-topic-chips" aria-label="Popular topics">{topics.map((topicName) => <button key={topicName} type="button" onClick={() => void search(topicName, 'posts')}>{topicName}</button>)}</div>}
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => retryAction ? retryAction.run() : void search(query, tab)}>{retryAction?.label ?? 'Retry search'}</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Searching…</div> : !searched ? (
          <>
            {tab === 'people' && <section className="creator-discovery" aria-label="Creator discovery">
              <header><div><span className="home-feed-eyebrow">SHARE WHAT YOU LOVE</span><h2>Active creators</h2><p>People sharing public posts about what they love.</p></div></header>
              {creatorsError && <div className="home-feed-alert" role="alert"><span>{creatorsError}</span><button type="button" onClick={() => void refreshCreators()}>Retry</button></div>}
              {creatorsLoading ? <div className="home-feed-loading" role="status">Finding creators…</div> : creators.length ? <div className="creator-discovery-list">{creators.map((creator) => <article className="explore-creator" key={creator.id} aria-label={`${creator.display_name} creator profile`}>
                {creator.avatar_url ? <img className="explore-creator-avatar" src={creator.avatar_url} alt="" loading="lazy" /> : <div className="explore-creator-avatar is-placeholder" aria-hidden="true">{creator.display_name.slice(0, 1).toUpperCase()}</div>}
                <div className="explore-creator-copy"><button className="explore-person-link" type="button" onClick={() => onOpenMemberProfile?.(creator.id)} aria-label={`Open ${creator.display_name} profile`}>{creator.display_name}</button><span>@{creator.username}</span><p>{creator.bio || 'Sharing recent posts on MOA.'}</p><small>{creator.recent_post_count} recent {creator.recent_post_count === 1 ? 'post' : 'posts'}{creator.interests.length ? ` · ${creator.interests.slice(0, 2).join(' · ')}` : ''}</small></div>
                <button className="explore-person-follow" type="button" disabled={busy === `follow:${creator.id}`} aria-pressed={followState[creator.id] === 'active'} onClick={() => void follow(creator)}>{followState[creator.id] === 'active' ? 'Following' : followState[creator.id] === 'pending' ? 'Requested' : 'Follow'}</button>
              </article>)}</div> : !creatorsError && <p className="creator-discovery-empty">Public creators will appear here as they share posts.</p>}
            </section>}
            <section className="explore-empty"><span aria-hidden="true">✳</span><h2>Start with what you love.</h2><p>Search a person, topic, or community to find your next connection.</p><div>{topics.slice(0, 4).map((topicName) => <button key={topicName} type="button" onClick={() => void search(topicName, 'posts')}>{topicName}</button>)}</div></section>
          </>
        ) : !query ? <section className="explore-empty"><h2>Type a word to search.</h2><p>Press Enter or tap the arrow to see matching {tab}.</p></section> : count === 0 ? <section className="explore-empty"><h2>No {tab} found for “{query}”.</h2><p>Try another word or choose a popular topic.</p></section> : (
          <section className="explore-results" aria-live="polite"><p className="explore-result-count">{count} {tab} matching “{query}”</p>
            {tab === 'people' && people.map((person) => <article className="explore-person" key={person.id}><div className="profile-page-post-avatar">{(person.display_name || person.username || 'M').slice(0, 1).toUpperCase()}</div><div className="explore-person-copy"><button className="explore-person-link" type="button" onClick={() => onOpenMemberProfile?.(person.id)}>{person.display_name || person.username}</button><span>@{person.username}{person.city ? ` · ${person.city}` : ''}</span>{person.bio && <p>{person.bio}</p>}{person.interests?.length > 0 && <small>{person.interests.slice(0, 3).join(' · ')}</small>}</div><button type="button" disabled={busy === `follow:${person.id}`} aria-pressed={!!followState[person.id]} onClick={() => void follow(person)}>{followState[person.id] === 'active' ? 'Following' : followState[person.id] === 'pending' ? 'Requested' : 'Follow'}</button></article>)}
            {tab === 'posts' && posts.map((post) => <article className="explore-post" key={post.id}><header><div className="profile-page-post-avatar">{post.author.name.slice(0, 1).toUpperCase()}</div><div><strong>{post.author.name}</strong><span>{post.author.handle} · {post.createdAt}</span></div><span className="home-feed-topic">{post.category}</span></header><h2>{post.title}</h2><p>{post.note}</p>{post.imageUrl && <img src={post.imageUrl} alt="Post attachment" loading="lazy" />}{post.videoUrl && <video src={post.videoUrl} controls playsInline preload="metadata" aria-label={`${post.title} video`} />}<small>♡ {post.likes}　◯ {post.comments.length}</small></article>)}
            {tab === 'communities' && communities.map((community) => <article className="explore-community" key={community.id}><div><span className="home-feed-topic">{community.topic}</span><h2>{community.name}</h2><p>{community.description || 'A community around a shared interest.'}</p><small>Hosted by {community.creator_name}</small></div><button type="button" disabled={busy === `join:${community.id}` || community.join_policy === 'invite' || !!community.membership} onClick={() => void join(community)}>{membershipState[community.id] === 'active' || community.membership?.status === 'active' ? 'Joined' : membershipState[community.id] === 'pending' || community.membership?.status === 'pending' ? 'Requested' : community.join_policy === 'approval' ? 'Request to join' : community.join_policy === 'invite' ? 'Invite only' : 'Join'}</button></article>)}
          </section>
        )}
      </main>
      <nav className="home-feed-bottom-nav" aria-label="Primary navigation"><button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button><button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button><button type="button" onClick={onOpenShorts}><span aria-hidden="true">▶</span><small>Shorts</small></button><button className="is-active" type="button" aria-current="page"><span aria-hidden="true">⌕</span><small>Explore</small></button><button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button></nav>
    </div>
  );
}


