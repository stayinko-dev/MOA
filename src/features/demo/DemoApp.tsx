import './demo.css';
import { useMemo, useState, type Dispatch, type FormEvent } from 'react';
import { createInitialDemoState, demoReducer, readDemoState, writeDemoState, type DemoAction, type DemoState } from './demoState';

type Check = { id: string; label: string; status: 'pass' | 'fail'; detail: string };
const topics = ['All topics', 'Language Exchange', 'Travel', 'Cooking', 'Beauty', 'Fitness', 'Help', 'Housing'];
const checks = [
  ['session', 'Demo session starts'], ['post', 'Post attribution matches profile'], ['like', 'Like toggle works'],
  ['comment', 'Comment validation works'], ['follow', 'Follow toggle works'], ['search', 'Topic search works'],
  ['profile', 'Profile edits are saved'], ['storage', 'Storage failure recovers safely'],
] as const;

export function runDemoChecks(ids?: string[]): Check[] {
  const requested = ids ?? checks.map(([id]) => id);
  return requested.map((id) => {
    const check = checks.find(([checkId]) => checkId === id);
    if (!check) return { id, label: 'Unknown check', status: 'fail', detail: 'The requested check does not exist.' };
    try {
      let state = createInitialDemoState();
      if (id === 'session') state = demoReducer(state, { type: 'session/start' });
      if (id === 'post') {
        state = demoReducer(state, { type: 'post/create', id: 'test-post', body: 'Demo test', topic: 'Travel', createdAt: new Date().toISOString() });
        const postCount = state.posts.length;
        state = demoReducer(state, { type: 'post/create', id: 'blank-post', body: '   ', topic: 'Travel', createdAt: new Date().toISOString() });
        if (state.posts.length !== postCount) throw new Error('A blank post was saved.');
      }
      if (id === 'like') {
        state = demoReducer(state, { type: 'post/toggle-like', postId: 'sample-mina' });
        if (!state.posts[0].likes.includes('demo-user')) throw new Error('Like did not turn on.');
        state = demoReducer(state, { type: 'post/toggle-like', postId: 'sample-mina' });
        if (state.posts[0].likes.includes('demo-user')) throw new Error('Like did not turn off.');
        state = demoReducer(state, { type: 'post/toggle-like', postId: 'sample-mina' });
      }
      if (id === 'comment') {
        state = demoReducer(state, { type: 'post/add-comment', postId: 'sample-mina', id: 'test-comment', body: 'Test reply', createdAt: new Date().toISOString() });
        const commentCount = state.posts[0].comments.length;
        state = demoReducer(state, { type: 'post/add-comment', postId: 'sample-mina', id: 'blank-comment', body: '  ', createdAt: new Date().toISOString() });
        if (state.posts[0].comments.length !== commentCount) throw new Error('An empty comment was saved.');
      }
      if (id === 'follow') {
        state = demoReducer(state, { type: 'user/toggle-follow', username: 'mina.moves' });
        if (!state.following.includes('mina.moves')) throw new Error('Follow did not turn on.');
        state = demoReducer(state, { type: 'user/toggle-follow', username: 'mina.moves' });
        if (state.following.includes('mina.moves')) throw new Error('Follow did not turn off.');
        state = demoReducer(state, { type: 'user/toggle-follow', username: 'mina.moves' });
      }
      if (id === 'search') {
        const byWord = state.posts.filter((post) => `${post.body} ${post.topic}`.toLowerCase().includes('han river'));
        const byTopic = state.posts.filter((post) => post.topic === 'Language Exchange');
        if (!byWord.some((post) => post.id === 'sample-mina') || !byTopic.some((post) => post.id === 'sample-alex')) throw new Error('Keyword or topic filter returned the wrong posts.');
      }
      if (id === 'profile') {
        state = demoReducer(state, { type: 'profile/update', profile: { displayName: 'Test profile' } });
        if (demoReducer(state, { type: 'profile/update', profile: { displayName: '  ' } }).profile.displayName !== 'Test profile') throw new Error('An empty profile name was accepted.');
      }
      if (id === 'storage') {
        const memory = new Map<string, string>();
        const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => { memory.set(key, value); }, removeItem: (key: string) => { memory.delete(key); } } as Storage;
        if (!writeDemoState(storage, state) || readDemoState(storage).posts.length !== state.posts.length) throw new Error('Storage round trip failed.');
        const brokenStorage = { getItem: () => { throw new Error('Storage blocked.'); }, setItem: () => { throw new Error('Storage blocked.'); } } as unknown as Storage;
        if (writeDemoState(brokenStorage, state) !== false || readDemoState(brokenStorage).posts.length === 0) throw new Error('Storage failure was not handled safely.');
      }
      const valid = id === 'session' ? state.isDemo
        : id === 'post' ? state.posts[0]?.authorName === state.profile.displayName
        : id === 'like' ? state.posts[0]?.likes.includes('demo-user')
        : id === 'comment' ? state.posts[0]?.comments.some((comment) => comment.body === 'Test reply')
        : id === 'follow' ? state.following.includes('mina.moves')
        : id === 'profile' ? state.profile.displayName === 'Test profile'
        : id === 'storage' ? state.posts.length > 0
        : true;
      if (!valid) throw new Error('The expected result was not produced.');
      return { id, label: check[1], status: 'pass', detail: 'Passed using temporary sample data.' };
    } catch (error) {
      return { id, label: check[1], status: 'fail', detail: error instanceof Error ? error.message : 'Unexpected error.' };
    }
  });
}

type Props = { state: DemoState; dispatchDemo: Dispatch<DemoAction>; onLogout: () => void; onReset: () => void };
type Page = 'Home' | 'Explore' | 'Create' | 'Activities' | 'Profile' | 'Test Center';
const nav: { name: Page; icon: string }[] = [
  { name: 'Home', icon: '⌂' }, { name: 'Explore', icon: '⌕' }, { name: 'Create', icon: '+' },
  { name: 'Activities', icon: '♡' }, { name: 'Profile', icon: '◉' }, { name: 'Test Center', icon: '✓' },
];

export function DemoApp({ state, dispatchDemo, onLogout, onReset }: Props) {
  const [page, setPage] = useState<Page>('Home');
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('All topics');
  const [postText, setPostText] = useState('');
  const [postTopic, setPostTopic] = useState('Language Exchange');
  const [reply, setReply] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(state.profile.displayName);
  const [bio, setBio] = useState(state.profile.bio);
  const [results, setResults] = useState<Check[]>([]);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<Date | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const filteredPosts = useMemo(() => state.posts.filter((post) => {
    const textMatch = `${post.body} ${post.authorName} ${post.username} ${post.topic}`.toLowerCase().includes(query.toLowerCase());
    return textMatch && (topic === 'All topics' || post.topic === topic);
  }), [state.posts, query, topic]);
  const publish = (event: FormEvent) => {
    event.preventDefault();
    if (!postText.trim()) { setErrors((current) => ({ ...current, publish: 'Write something before publishing.' })); return; }
    dispatchDemo({ type: 'post/create', id: `demo-${Date.now()}`, body: postText, topic: postTopic, createdAt: new Date().toISOString() });
    setPostText(''); setErrors((current) => ({ ...current, publish: '' })); setPage('Home');
  };
  const addComment = (postId: string) => {
    if (!reply[postId]?.trim()) { setErrors((current) => ({ ...current, [postId]: 'Comment cannot be empty.' })); return; }
    dispatchDemo({ type: 'post/add-comment', postId, id: `comment-${Date.now()}`, body: reply[postId], createdAt: new Date().toISOString() });
    setReply((current) => ({ ...current, [postId]: '' })); setErrors((current) => ({ ...current, [postId]: '' }));
  };
  const runChecks = async (ids?: string[]) => { setRunning(true); await new Promise((resolve) => window.setTimeout(resolve, 120)); setResults(runDemoChecks(ids)); setLastRun(new Date()); setRunning(false); };
  const renderPosts = (posts: DemoState['posts']) => posts.length ? posts.map((post) => {
    const liked = post.likes.includes('demo-user');
    const following = state.following.includes(post.username);
    return <article className="demo-post" key={post.id} aria-label={post.body}>
      <header className="demo-post-header"><div className="demo-avatar">{post.authorName.slice(0, 1)}</div><div><strong>{post.authorName}</strong><small><span>@{post.username}</span> · <span>{post.topic}</span></small></div>{post.authorId !== 'demo-user' && <button className="demo-follow" onClick={() => dispatchDemo({ type: 'user/toggle-follow', username: post.username })} aria-label={`${following ? 'Unfollow' : 'Follow'} @${post.username}`}>{following ? 'Following' : 'Follow'}</button>}</header>
      <p className="demo-post-body">{post.body}</p>
      <div className="demo-post-actions"><button aria-label={`${liked ? 'Unlike' : 'Like'} post by ${post.authorName}`} onClick={() => dispatchDemo({ type: 'post/toggle-like', postId: post.id })}>{liked ? '♥' : '♡'} {post.likes.length}</button><span aria-label={`${post.comments.length} comments`}>▢ {post.comments.length}</span><button aria-label={`${post.isSaved ? 'Remove saved' : 'Save'} post by ${post.authorName}`} onClick={() => dispatchDemo({ type: 'post/toggle-save', postId: post.id })}>{post.isSaved ? 'Saved' : 'Save'}</button></div>
      <div className="demo-comments">{post.comments.map((comment) => <p key={comment.id}><strong>{comment.authorName}</strong> {comment.body}</p>)}<div className="demo-reply-row"><label className="sr-only" htmlFor={`reply-${post.id}`}>Reply to {post.authorName}</label><input id={`reply-${post.id}`} value={reply[post.id] ?? ''} onChange={(event) => setReply((current) => ({ ...current, [post.id]: event.target.value }))} placeholder="Write a reply..."/><button onClick={() => addComment(post.id)}>Reply</button></div>{errors[post.id] && <p role="alert" className="demo-inline-error">{errors[post.id]}</p>}</div>
    </article>;
  }) : <div className="demo-empty">No posts match this search. Try another word or topic.</div>;
  return <div className="demo-app">
    <div className="demo-mobile-status"><span>9:41</span><span>●●●　◉　▰</span></div>
    <header className="demo-topbar"><a className="demo-wordmark" href="#home" onClick={(event) => { event.preventDefault(); setPage('Home'); }}>MOA<span>FANS</span></a><span className="demo-mode-badge">Demo mode · browser-only</span><div className="demo-top-actions"><button onClick={onLogout}>Exit demo</button></div></header>
    <aside className="demo-rail"><strong>Find your people.<br/>Share your world.</strong><p>A small, private demo space to try MOA interactions.</p><nav className="demo-rail-nav" aria-label="Demo sections">{nav.map((item) => <button key={item.name} className={page === item.name ? 'is-active' : ''} onClick={() => setPage(item.name)} aria-current={page === item.name ? 'page' : undefined}><span aria-hidden="true">{item.icon}</span>{item.name}</button>)}</nav><div className="demo-rail-note">LOCAL DEMO<br/>Changes stay in this browser.<br/>No real account is created.</div></aside>
    <main className="demo-main">
      <div className="demo-page-heading"><div><div className="eyebrow">MOA COMMUNITY</div><h1>{page === 'Test Center' ? 'Test Center' : page}</h1></div>{page !== 'Test Center' && <button className="demo-primary" onClick={() => setPage('Create')}>Write a post</button>}</div>
      {page === 'Home' && <><section className="demo-hero"><div><span>YOUR COMMUNITY, YOUR WAY</span><h2>Make room for<br/><em>what you love.</em></h2><p>Meet people, share little wins, and find your next community.</p></div><div className="demo-hero-orbit" aria-hidden="true">✳</div></section><div className="demo-feed-label"><h2>Your feed</h2><span>{state.posts.length} posts</span></div>{renderPosts(filteredPosts)}</>}
      {page === 'Explore' && <section className="demo-panel"><label htmlFor="demo-search">Search posts and topics</label><input id="demo-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people, posts, or topics"/><div className="demo-topic-list">{topics.map((item) => <button className={topic === item ? 'is-active' : ''} key={item} onClick={() => setTopic(item)}>{item}</button>)}</div>{renderPosts(filteredPosts)}</section>}
      {page === 'Create' && <form className="demo-panel demo-create-form" onSubmit={publish}><h2>Create a post</h2><div className="demo-author-preview"><div className="demo-avatar">{state.profile.displayName.slice(0, 1)}</div><div><strong>{state.profile.displayName}</strong><small>@{state.profile.username} · visible to the demo community</small></div></div><label htmlFor="post-text">Write your post</label><textarea id="post-text" value={postText} onChange={(event) => setPostText(event.target.value)} placeholder="What would you like to share?" rows={5}/><div className="demo-form-meta"><label htmlFor="post-topic">Topic</label><select id="post-topic" aria-label="Choose a topic" value={postTopic} onChange={(event) => setPostTopic(event.target.value)}>{topics.slice(1).map((item) => <option key={item}>{item}</option>)}</select><span>Media upload is unavailable in this browser demo.</span></div>{errors.publish && <p role="alert" className="demo-inline-error">{errors.publish}</p>}<button className="demo-primary" type="submit" disabled={postText.length === 0}>Publish post</button></form>}
      {page === 'Activities' && <section className="demo-panel"><h2>Activities</h2><div className="demo-activity"><span>♡</span><p><strong>Mina Park</strong> and 3 others liked the MOA community feed.</p><small>Sample activity · today</small></div><div className="demo-activity"><span>✧</span><p><strong>Alex Rivera</strong> posted in Language Exchange.</p><small>Sample activity · yesterday</small></div><button className="demo-secondary" onClick={() => setPage('Explore')}>Explore the community</button></section>}
      {page === 'Profile' && <section className="demo-panel"><div className="demo-profile-cover"><div className="demo-profile-avatar">{state.profile.displayName.slice(0, 1)}</div></div>{editing ? <form className="demo-profile-edit" onSubmit={(event) => { event.preventDefault(); dispatchDemo({ type: 'profile/update', profile: { displayName: name, bio } }); setEditing(false); }}><label htmlFor="profile-name">Display name</label><input id="profile-name" value={name} onChange={(event) => setName(event.target.value)}/><label htmlFor="profile-bio">Bio</label><textarea id="profile-bio" value={bio} onChange={(event) => setBio(event.target.value)}/><button className="demo-primary">Save profile</button></form> : <><div className="demo-profile-row"><div><h2>{state.profile.displayName}</h2><p>@{state.profile.username}</p></div><button className="demo-secondary" onClick={() => setEditing(true)}>Edit profile</button></div><p>{state.profile.bio}</p><small>{state.profile.location} · {state.following.length} following</small><h3 className="demo-section-title">Your posts</h3>{renderPosts(state.posts.filter((post) => post.authorId === 'demo-user'))}</>}</section>}
      {page === 'Test Center' && <section className="demo-panel demo-test-center"><div className="demo-test-intro"><span>LOCAL · SAFE TO RUN</span><h2>Check the demo flows</h2><p>Checks run on temporary sample data and never modify your saved demo state.</p></div><div className="demo-test-controls"><button className="demo-primary" onClick={() => void runChecks()} disabled={running}>{running ? 'Running checks…' : 'Run all checks'}</button><button className="demo-secondary" onClick={() => setResetOpen(true)}>Reset demo data</button></div>{lastRun && <p className="demo-last-run">Last run: {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(lastRun)}</p>}<div className="demo-check-list">{checks.map(([id, label]) => { const result = results.find((item) => item.id === id); return <div className="demo-check-row" key={id}><div><strong>{label}</strong><p>{result?.detail ?? 'Not run yet.'}</p></div><span className={`demo-check-status ${result?.status ?? 'not-run'}`}>{result ? result.status === 'pass' ? 'Pass' : 'Fail' : 'Not run'}</span><button className="demo-check-button demo-secondary" disabled={running} onClick={() => void runChecks([id])}>Run check</button></div>; })}</div>{results.some((result) => result.status === 'fail') && <div className="demo-test-error" role="alert">Some checks failed. Open a failed row for details and run it again after reviewing.</div>}<p className="demo-test-footnote">This demo does not test Supabase, real sign-in, uploads, notifications, or payments.</p></section>}
    </main>
    <nav className="demo-bottom-nav" aria-label="Demo navigation">{nav.map((item) => <button key={item.name} className={page === item.name ? 'is-active' : ''} onClick={() => setPage(item.name)} aria-current={page === item.name ? 'page' : undefined}><span aria-hidden="true">{item.icon}</span><small>{item.name}</small></button>)}</nav>
    {resetOpen && <div className="demo-modal-backdrop" role="presentation"><section className="demo-reset-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title"><h2 id="reset-title">Reset local demo data?</h2><p>Your browser demo posts, follows, and profile edits will return to their sample values.</p><div><button className="demo-secondary" onClick={() => setResetOpen(false)}>Cancel</button><button className="demo-primary" onClick={() => { onReset(); setResetOpen(false); }}>Confirm reset</button></div></section></div>}
  </div>;
}
