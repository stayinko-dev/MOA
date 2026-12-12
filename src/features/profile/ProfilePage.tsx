import { useEffect, useState } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadFeedPosts, type FeedPost } from '../feed/feedApi';
import { buildMemberShareUrl } from '../../lib/navigation/deepLinks';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Profile = {
  username: string;
  display_name: string;
  avatar_path: string | null;
  bio: string;
  country_code: string | null;
  city: string | null;
  interests: string[];
  visibility: 'public' | 'followers' | 'private';
};
type Props = {
  client: Client;
  userId: string;
  onEditProfile: () => void;
  onGoHome: () => void;
  onOpenCommunities: () => void;
  onOpenExplore: () => void;
  onOpenShorts?: () => void;
};
type ProfileTab = 'posts' | 'media' | 'saved';

function profileErrorMessage(error: unknown): string {
  const cause = error as { code?: string; message?: string; name?: string };
  if (cause?.code === '42501') return 'Profile access is not enabled in the development database yet. Apply the reviewed MOA database migrations, then try again.';
  if (cause?.code === '42P01' || cause?.code === 'PGRST205') return 'Profile data is not installed in this Supabase project yet. Apply the reviewed migrations first.';
  if (cause?.name === 'TypeError' && /fetch|network/i.test(cause.message ?? '')) return 'Could not reach MOA. Check your internet connection and try again.';
  return cause?.message || 'Your profile could not be loaded.';
}
export function ProfilePage({ client, userId, onEditProfile, onGoHome, onOpenCommunities, onOpenExplore, onOpenShorts = () => {} }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [savedPosts, setSavedPosts] = useState<FeedPost[]>([]);
  const [counts, setCounts] = useState({ followers: 0, following: 0, communities: 0 });
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [shareNotice, setShareNotice] = useState('');

  useEffect(() => {
    let current = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [profileResult, postRows, savedRows, followerResult, followingResult, communityResult] = await Promise.all([
          client.from('profiles').select('username,display_name,avatar_path,bio,country_code,city,interests,visibility').eq('id', userId).maybeSingle(),
          loadFeedPosts(client, userId, { authorId: userId }),
          loadFeedPosts(client, userId, { savedOnly: true }),
          client.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followed_id', userId).eq('status', 'active'),
          client.from('follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', userId).eq('status', 'active'),
          client.from('community_members').select('community_id', { count: 'exact', head: true }).eq('user_id', userId).eq('status', 'active'),
        ]);
        if (profileResult.error) throw profileResult.error;
        if (!profileResult.data) throw new Error('Your profile could not be found. Sign out and sign in again.');
        const failedCount = followerResult.error ?? followingResult.error ?? communityResult.error;
        if (failedCount) throw failedCount;
        if (!current) return;
        const row = profileResult.data as Profile;
        setProfile(row);
        setPosts(postRows);
        setSavedPosts(savedRows);
        setCounts({ followers: followerResult.count ?? 0, following: followingResult.count ?? 0, communities: communityResult.count ?? 0 });
        if (row.avatar_path) {
          const { data, error: avatarError } = await client.storage.from('moa-media').createSignedUrl(row.avatar_path, 3600);
          if (current && !avatarError) setAvatarUrl(data.signedUrl);
        }
      } catch (cause) {
        if (current) setError(profileErrorMessage(cause));
      } finally {
        if (current) setLoading(false);
      }
    }
    void load();
    return () => { current = false; };
  }, [client, userId, retryCount]);

  const visiblePosts = tab === 'saved' ? savedPosts : tab === 'media' ? posts.filter((post) => post.imageUrl || post.videoUrl) : posts;

  async function shareProfile() {
    if (!profile || profile.visibility !== 'public') return;
    const link = buildMemberShareUrl(userId);
    setShareNotice(''); setError('');
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile.display_name || profile.username} on MOA`, text: 'Connect through what you love.', url: link });
        setShareNotice('Profile shared.');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        setShareNotice('Profile link copied.');
      } else throw new Error('Sharing is unavailable in this browser.');
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError(cause instanceof Error ? cause.message : 'Profile link could not be shared.');
    }
  }

  return (
    <div className="profile-page-screen">
      <main className="profile-page-main">
        <header className="profile-page-heading">
          <div><span className="home-feed-eyebrow">YOUR MOA</span><h1>Profile</h1></div>
          <div className="profile-page-heading-actions">{profile?.visibility === 'public' && <button className="profile-page-share" type="button" onClick={() => void shareProfile()}>Share profile</button>}<button className="profile-page-edit" type="button" onClick={onEditProfile}>Edit profile</button></div>
        </header>

        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => setRetryCount((count) => count + 1)}>Retry</button></div>}
        {shareNotice && <div className="community-success" role="status">{shareNotice}<button type="button" aria-label="Dismiss share confirmation" onClick={() => setShareNotice('')}>×</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading your profile…</div> : profile && <>
          <section className="profile-page-card" aria-label="Your profile summary">
            <div className="profile-page-cover" />
            <div className="profile-page-identity">
              <div className="profile-page-avatar">{avatarUrl ? <img src={avatarUrl} alt="Your profile" /> : (profile.display_name || profile.username || 'M').slice(0, 1).toUpperCase()}</div>
              <div className="profile-page-names"><h2>{profile.display_name || profile.username}</h2><span>@{profile.username}</span></div>
              <button className="profile-page-edit-inline" type="button" onClick={onEditProfile}>Edit profile</button>
            </div>
            {profile.bio && <p className="profile-page-bio">{profile.bio}</p>}
            {(profile.city || profile.country_code) && <p className="profile-page-location"><span aria-hidden="true">⌖</span> {[profile.city, profile.country_code].filter(Boolean).join(', ')}</p>}
            {profile.interests?.length > 0 && <div className="profile-page-interests" aria-label="Your interests">{profile.interests.map((interest) => <span key={interest}>{interest}</span>)}</div>}
            <div className="profile-page-stats">
              <div><strong>{posts.length}</strong><span>posts</span></div>
              <div><strong>{counts.followers}</strong><span>followers</span></div>
              <div><strong>{counts.following}</strong><span>following</span></div>
              <div><strong>{counts.communities}</strong><span>communities</span></div>
            </div>
          </section>

          <div className="profile-page-tabs" role="tablist" aria-label="Profile archive">
            {(['posts', 'media', 'saved'] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? 'is-active' : ''} onClick={() => setTab(item)}>{item === 'posts' ? 'Posts' : item === 'media' ? 'Media' : 'Saved'}</button>)}
          </div>

          {visiblePosts.length ? <div className={tab === 'media' ? 'profile-page-media-grid' : 'profile-page-post-list'}>{visiblePosts.map((post) => tab === 'media' ? (
            <article className="profile-page-media-tile" key={post.id}>
              {post.imageUrl ? <img src={post.imageUrl} alt={post.title} loading="lazy" /> : <video src={post.videoUrl} muted playsInline preload="metadata" aria-label={post.title} />}
              <span>{post.title}</span>
            </article>
          ) : (
            <article className="profile-page-post" key={post.id}>
              <div className="profile-page-post-avatar">{(profile.display_name || profile.username || 'M').slice(0, 1).toUpperCase()}</div>
              <div className="profile-page-post-content"><header><strong>{profile.display_name || profile.username}</strong><span>@{profile.username} · {post.createdAt}</span></header><span className="home-feed-topic">{post.category}</span><h2>{post.title}</h2><p>{post.note}</p>
                {post.imageUrl && <img src={post.imageUrl} alt="Post attachment" loading="lazy" />}
                {post.videoUrl && <video src={post.videoUrl} controls playsInline preload="metadata" aria-label={`${post.title} video`} />}
                <small>♡ {post.likes}　◯ {post.comments.length}</small>
              </div>
            </article>
          ))}</div> : <section className="profile-page-empty"><span aria-hidden="true">✳</span><h2>{tab === 'saved' ? 'Your saved posts will show up here.' : tab === 'media' ? 'Your photos and videos will show up here.' : 'Your story starts here.'}</h2><p>Share something you love and keep it in your MOA archive.</p><button type="button" onClick={onGoHome}>Go to Home</button></section>}
        </>}
      </main>
      <nav className="home-feed-bottom-nav" aria-label="Primary navigation">
        <button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button>
        <button type="button" onClick={onOpenCommunities}><span aria-hidden="true">⌕</span><small>Communities</small></button>
        <button type="button" onClick={onOpenShorts}><span aria-hidden="true">▶</span><small>Shorts</small></button>
        <button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button>
        <button className="is-active" type="button" aria-current="page"><span aria-hidden="true">◉</span><small>Profile</small></button>
      </nav>
    </div>
  );
}


