import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { getSupabaseClient, supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { ProfileSettings } from './features/profile/ProfileSettings';
import { ProfilePage } from './features/profile/ProfilePage';
import { addPostComment, createFeedPost, loadFeedPosts, setPostLike, setPostSaved, toggleFollow } from './features/feed/feedApi';
import { HomeFeed } from './features/feed/HomeFeed';

const CommunitiesPage = lazy(() => import('./features/communities/CommunitiesPage').then((module) => ({ default: module.CommunitiesPage })));
const ExplorePage = lazy(() => import('./features/explore/ExplorePage').then((module) => ({ default: module.ExplorePage })));
const CommunityRoom = lazy(() => import('./features/communities/CommunityRoom').then((module) => ({ default: module.CommunityRoom })));

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const { copy, locale } = useLocale();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [adminPreviewReady, setAdminPreviewReady] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [communitiesOpen, setCommunitiesOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [roomCommunityId, setRoomCommunityId] = useState<string | null>(null);
  const [legacyPreviewOpen, setLegacyPreviewOpen] = useState(false);
  const prototypeFrame = useRef<HTMLIFrameElement>(null);
  const isAdmin = session?.user.app_metadata?.role === 'admin';

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('invite')) return;
    setLegacyPreviewOpen(false);
    setExploreOpen(false);
    setRoomCommunityId(null);
    setCommunitiesOpen(true);
  }, []);

  useEffect(() => {
    if (!session || isAdmin || !legacyPreviewOpen) return;
    const client = getSupabaseClient();
    if (!client) return;
    const frame = prototypeFrame.current;
    const send = (message: Record<string, unknown>) => frame?.contentWindow?.postMessage({ source: 'moa-host', ...message }, window.location.origin);
    const loadPosts = async () => {
      const mapped = await loadFeedPosts(client, session.user.id);
      send({ type: 'posts:loaded', posts: mapped });
    };
    const loadConnections = async () => {
      const [{ data: followerRows, error: followersError }, { data: followingRows, error: followingError }] = await Promise.all([
        client.from('follows').select('follower_id,followed_id').eq('followed_id', session.user.id).eq('status', 'active'),
        client.from('follows').select('follower_id,followed_id,status').eq('follower_id', session.user.id),
      ]);
      if (followersError || followingError) throw followersError ?? followingError;
      const activeFollowing = (followingRows ?? []).filter((row) => row.status === 'active');
      const ids = [...new Set([...(followerRows ?? []).map((row) => row.follower_id), ...activeFollowing.map((row) => row.followed_id)])];
      const { data: profiles, error: profilesError } = ids.length
        ? await client.from('profiles').select('id,username,display_name').in('id', ids)
        : { data: [], error: null };
      if (profilesError) throw profilesError;
      const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
      const mapConnection = (id: string) => {
        const profile = profileById.get(id);
        return profile ? { id, name: profile.display_name || profile.username, username: profile.username } : null;
      };
      send({
        type: 'connections:loaded',
        followers: (followerRows ?? []).map((row) => mapConnection(row.follower_id)).filter(Boolean),
        following: activeFollowing.map((row) => mapConnection(row.followed_id)).filter(Boolean),
        followStatus: Object.fromEntries((followingRows ?? []).map((row) => [row.followed_id, row.status])),
      });
    };
    const loadProfile = async () => {
      const { data: profile, error } = await client.from('profiles').select('id,username,display_name,bio,interests').eq('id', session.user.id).maybeSingle();
      if (error) throw error;
      if (!profile) throw new Error('Your MOA profile has not been created yet.');
      send({ type: 'profile:loaded', profile });
    };
    const onMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame?.contentWindow) return;
      const message = event.data;
      if (!message || message.source !== 'moa-prototype') return;
      if (message.type === 'ready' || message.type === 'host-ready') {
        const user = session.user;
        send({ type: 'auth', user: { id: user.id, email: user.email, name: user.user_metadata?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'MOA member', handle: user.user_metadata?.username || user.email?.split('@')[0] || 'member' } });
        void loadPosts().catch((error) => send({ type: 'posts:error', error: error.message || 'Could not load posts.' }));
        void loadConnections().catch((error) => send({ type: 'connections:error', error: error.message || 'Could not load your connections.' }));
        void loadProfile().catch((error) => send({ type: 'profile:error', error: error.message || 'Could not load your profile.' }));
      }
      if (message.type === 'post:create') {
        const { title, note, category, file, requestId } = message;
        try {
          if (typeof title !== 'string' || typeof note !== 'string' || typeof category !== 'string') throw new Error('Add a title, post text, and topic.');
          const savedPost = await createFeedPost(client, session.user.id, { title, body: note, topic: category, file: file instanceof File ? file : null });
          send({ type: 'post:created', requestId, post: savedPost });
        } catch (error) {
          send({ type: 'post:error', requestId, error: error instanceof Error ? error.message : 'Post could not be saved.' });
        }
      }
      if (message.type === 'post:delete') {
        const { postId, requestId } = message;
        try {
          if (typeof postId !== 'string' || !/^[0-9a-f-]{36}$/i.test(postId)) throw new Error('This post ID is not valid.');
          const { data: mediaRows, error: mediaQueryError } = await client.from('post_media').select('storage_path').eq('post_id', postId).eq('user_id', session.user.id);
          if (mediaQueryError) throw mediaQueryError;
          const paths = (mediaRows ?? []).map((item) => item.storage_path);
          if (paths.length) {
            const { error: storageError } = await client.storage.from('moa-media').remove(paths);
            if (storageError) throw storageError;
          }
          const { error: deleteError } = await client.from('posts').delete().eq('id', postId).eq('user_id', session.user.id);
          if (deleteError) throw deleteError;
          send({ type: 'post:deleted', requestId, postId });
        } catch (error) {
          send({ type: 'post:error', requestId, error: error instanceof Error ? error.message : 'Post could not be deleted.' });
        }
      }
      if (message.type === 'post:like' || message.type === 'post:save') {
        const { postId, enabled, requestId } = message;
        try {
          if (typeof postId !== 'string' || !/^[0-9a-f-]{36}$/i.test(postId)) throw new Error('This post ID is not valid.');
          if (typeof enabled !== 'boolean') throw new Error('Choose whether to enable this action.');
          let likes = 0;
          if (message.type === 'post:like') {
            likes = await setPostLike(client, postId, session.user.id, enabled);
          } else await setPostSaved(client, postId, session.user.id, enabled);
          send({ type: 'post:interaction', requestId, postId, kind: message.type === 'post:like' ? 'like' : 'save', enabled, likes });
        } catch (error) {
          send({ type: 'post:error', requestId, error: error instanceof Error ? error.message : 'The interaction could not be saved.' });
        }
      }
      if (message.type === 'post:comment') {
        const { postId, body, requestId } = message;
        try {
          if (typeof postId !== 'string' || !/^[0-9a-f-]{36}$/i.test(postId) || typeof body !== 'string') throw new Error('Write a comment with up to 2,000 characters.');
          const comment = await addPostComment(client, postId, session.user.id, body);
          send({ type: 'post:commented', requestId, postId, comment });
        } catch (error) {
          send({ type: 'post:error', requestId, error: error instanceof Error ? error.message : 'The comment could not be saved.' });
        }
      }
      if (message.type === 'follow:set') {
        const { targetId, enabled, requestId } = message;
        try {
          if (typeof targetId !== 'string' || !/^[0-9a-f-]{36}$/i.test(targetId) || targetId === session.user.id) throw new Error('This account cannot be followed.');
          const status = await toggleFollow(client, session.user.id, targetId, Boolean(enabled));
          const { count, error: countError } = await client.from('follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', session.user.id).eq('status', 'active');
          if (countError) throw countError;
          send({ type: 'follow:updated', requestId, targetId, status, followingCount: count ?? 0 });
        } catch (error) {
          send({ type: 'post:error', requestId, error: error instanceof Error ? error.message : 'Follow status could not be updated.' });
        }
      }
      if (message.type === 'profile:save') {
        const { requestId, displayName, bio, interests } = message;
        try {
          if (typeof displayName !== 'string' || !displayName.trim() || displayName.trim().length > 50) throw new Error('Your name must be between 1 and 50 characters.');
          if (typeof bio !== 'string' || bio.length > 500) throw new Error('Your bio must be 500 characters or fewer.');
          if (!Array.isArray(interests) || interests.length > 10 || interests.some((item: unknown) => typeof item !== 'string' || !item.trim() || item.length > 60)) throw new Error('Choose up to 10 valid interests.');
          const { data: profile, error: updateError } = await client.from('profiles').update({ display_name: displayName.trim(), bio: bio.trim(), interests: interests.map((item: string) => item.trim()), updated_at: new Date().toISOString() }).eq('id', session.user.id).select('id,username,display_name,bio,interests').single();
          if (updateError) throw updateError;
          send({ type: 'profile:saved', requestId, profile });
        } catch (error) {
          send({ type: 'profile:error', requestId, error: error instanceof Error ? error.message : 'Profile could not be saved.' });
        }
      }
    };
    window.addEventListener('message', onMessage);
    frame?.contentWindow?.postMessage({ source: 'moa-host', type: 'host-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [session, isAdmin, legacyPreviewOpen]);

  useEffect(() => {
    try {
      if (isAdmin) window.sessionStorage.setItem('moa-admin-demo-session', '1');
      else window.sessionStorage.removeItem('moa-admin-demo-session');
    } catch { /* The parent session still controls access to the preview. */ }
    setAdminPreviewReady(true);
  }, [isAdmin]);

  async function handleLogout() {
    try { window.sessionStorage.removeItem('moa-admin-demo-session'); } catch { /* Ignore unavailable browser storage. */ }
    const error = await logout();
    setLogoutError(error?.message ?? null);
  }

  return (
    <div className="cloud-preview">
      <header className="cloud-session-bar">
        <div><strong>{session?.user.email}</strong><span>{isAdmin ? (locale === 'en' ? 'Supabase admin account' : 'Supabase 관리자 계정') : (locale === 'en' ? 'Supabase account' : 'Supabase 계정')}</span></div>
        <p>{isAdmin ? (locale === 'en' ? 'Admin preview uses sample data.' : '관리자 미리보기에는 샘플 데이터가 표시됩니다.') : (locale === 'en' ? 'Posts, media, and communities save to your development account; older preview interactions may stay in this browser.' : '게시물·미디어·커뮤니티는 개발 계정에 저장되며, 기존 미리보기의 일부 동작은 브라우저에만 저장될 수 있습니다.')}</p>
        {legacyPreviewOpen && !isAdmin && !profileOpen && <button className="cloud-home-button" type="button" onClick={() => setLegacyPreviewOpen(false)}>New Home</button>}
        <button className="cloud-profile-button" type="button" onClick={() => {
          if (profileEditing) setProfileEditing(false);
          else if (profileOpen) setProfileEditing(true);
          else setProfileOpen(true);
        }}>{profileEditing ? 'Back to profile' : profileOpen ? 'Edit profile' : 'Profile'}</button>
        <button type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
      </header>
      {logoutError && <Toast>{logoutError}</Toast>}
      {profileOpen && !profileEditing && session && <ProfilePage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onEditProfile={() => setProfileEditing(true)}
        onGoHome={() => { setRoomCommunityId(null); setProfileOpen(false); }}
        onOpenCommunities={() => { setRoomCommunityId(null); setProfileOpen(false); setCommunitiesOpen(true); }}
        onOpenExplore={() => { setRoomCommunityId(null); setProfileOpen(false); setExploreOpen(true); }}
      />}
      {profileOpen && profileEditing && session && <ProfileSettings userId={session.user.id} email={session.user.email} onBack={() => setProfileEditing(false)} />}
      {!profileOpen && !isAdmin && !legacyPreviewOpen && !communitiesOpen && !exploreOpen && session && <HomeFeed
        client={getSupabaseClient()!}
        userId={session.user.id}
        displayName={session.user.user_metadata?.display_name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'MOA member'}
        onOpenCommunities={() => setCommunitiesOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenExplore={() => setExploreOpen(true)}
      />}
      {!profileOpen && !isAdmin && !legacyPreviewOpen && !roomCommunityId && communitiesOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading communities…</main>}><CommunitiesPage
          client={getSupabaseClient()!}
          userId={session.user.id}
          onBack={() => setCommunitiesOpen(false)}
          onOpenExplore={() => { setCommunitiesOpen(false); setExploreOpen(true); }}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenRoom={(communityId) => { setCommunitiesOpen(false); setRoomCommunityId(communityId); }}
        /></Suspense>}
      {!profileOpen && !isAdmin && !legacyPreviewOpen && roomCommunityId && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading community room…</main>}><CommunityRoom client={getSupabaseClient()!} communityId={roomCommunityId} userId={session.user.id} onBack={() => { setRoomCommunityId(null); setCommunitiesOpen(true); }} /></Suspense>}
      {!profileOpen && !isAdmin && !legacyPreviewOpen && !communitiesOpen && exploreOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading Explore…</main>}><ExplorePage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onGoHome={() => setExploreOpen(false)}
        onOpenCommunities={() => { setExploreOpen(false); setCommunitiesOpen(true); }}
        onOpenProfile={() => { setExploreOpen(false); setProfileOpen(true); }}
        onOpenLegacy={() => { setExploreOpen(false); setLegacyPreviewOpen(true); }}
      /></Suspense>}
      {!profileOpen && (isAdmin || legacyPreviewOpen) && (!isAdmin || adminPreviewReady) && <iframe ref={prototypeFrame} onLoad={() => prototypeFrame.current?.contentWindow?.postMessage({ source: 'moa-host', type: 'host-ready' }, window.location.origin)} className="moa-prototype-frame" title={isAdmin ? 'MOA admin dashboard preview' : 'MOA existing features preview'} src={isAdmin ? `${import.meta.env.BASE_URL}admin-demo.html?source=supabase` : `${import.meta.env.BASE_URL}moa-prototype.html?v=13&tab=moim`} />}
    </div>
  );
}

function AppContent() {
  const { status, session } = useAuth();
  const { copy } = useLocale();
  if (status === 'loading') return <main className="auth-layout"><p role="status">{copy.auth.loading}</p></main>;
  if (status !== 'signedIn' || !session) return <AuthScreen />;
  if (!supabaseConfig.configured) return <AuthScreen />;
  return <AuthenticatedPreview />;
}

export default function App() {
  return <LocaleProvider><AuthProvider><AppContent /></AuthProvider></LocaleProvider>;
}
