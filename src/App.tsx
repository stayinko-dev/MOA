import { lazy, Suspense, useEffect, useState } from 'react';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { getSupabaseClient, supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { loadUnreadActivityCount } from './features/activities/activityApi';
import { getSafeDeepLinkParams } from './lib/navigation/deepLinks';
import { AppErrorBoundary } from './components/AppErrorBoundary';

const AuthScreen = lazy(() => import('./features/auth/AuthScreen').then((module) => ({ default: module.AuthScreen })));
const ProfileSettings = lazy(() => import('./features/profile/ProfileSettings').then((module) => ({ default: module.ProfileSettings })));
const ProfilePage = lazy(() => import('./features/profile/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const CommunitiesPage = lazy(() => import('./features/communities/CommunitiesPage').then((module) => ({ default: module.CommunitiesPage })));
const ExplorePage = lazy(() => import('./features/explore/ExplorePage').then((module) => ({ default: module.ExplorePage })));
const CommunityRoom = lazy(() => import('./features/communities/CommunityRoom').then((module) => ({ default: module.CommunityRoom })));
const ActivitiesPage = lazy(() => import('./features/activities/ActivitiesPage').then((module) => ({ default: module.ActivitiesPage })));
const PublicProfilePage = lazy(() => import('./features/profile/PublicProfilePage').then((module) => ({ default: module.PublicProfilePage })));
const ModerationDashboard = lazy(() => import('./features/admin/ModerationDashboard').then((module) => ({ default: module.ModerationDashboard })));
const HomeFeed = lazy(() => import('./features/feed/HomeFeed').then((module) => ({ default: module.HomeFeed })));
const ShortsPage = lazy(() => import('./features/shorts/ShortsPage').then((module) => ({ default: module.ShortsPage })));

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const { copy, locale } = useLocale();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [communitiesOpen, setCommunitiesOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [roomCommunityId, setRoomCommunityId] = useState<string | null>(null);
  const [activitiesOpen, setActivitiesOpen] = useState(false);
  const [shortsOpen, setShortsOpen] = useState(false);
  const [viewedMemberId, setViewedMemberId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const isAdmin = session?.user.app_metadata?.role === 'admin';

  function openShorts() {
    setShortsOpen(true);
    setProfileOpen(false); setProfileEditing(false); setCommunitiesOpen(false); setExploreOpen(false);
    setRoomCommunityId(null); setActivitiesOpen(false); setViewedMemberId(null);
  }

  useEffect(() => {
    let active = true;
    const client = getSupabaseClient();
    if (!client || !session || isAdmin) { setUnreadCount(0); return; }
    void loadUnreadActivityCount(client, session.user.id).then((count) => { if (active) setUnreadCount(count); }).catch(() => { if (active) setUnreadCount(0); });
    return () => { active = false; };
  }, [session, isAdmin]);

  useEffect(() => {
    if (!getSafeDeepLinkParams(window.location.search).has('invite')) return;
    setExploreOpen(false);
    setActivitiesOpen(false);
    setShortsOpen(false);
    setRoomCommunityId(null);
    setCommunitiesOpen(true);
  }, []);

  useEffect(() => {
    if (!session || isAdmin) return;
    const memberId = getSafeDeepLinkParams(window.location.search).get('member');
    if (!memberId) return;
    if (memberId === session.user.id) { setProfileOpen(true); return; }
    setCommunitiesOpen(false);
    setExploreOpen(false);
    setActivitiesOpen(false);
    setShortsOpen(false);
    setRoomCommunityId(null);
    setViewedMemberId(memberId);
  }, [session?.user.id, isAdmin]);


  async function handleLogout() {
    const error = await logout();
    setLogoutError(error?.message ?? null);
  }

  return (
    <div className="cloud-preview">
      <header className="cloud-session-bar">
        <div><strong>{session?.user.email}</strong><span>{isAdmin ? (locale === 'en' ? 'Supabase admin account' : 'Supabase 관리자 계정') : (locale === 'en' ? 'Supabase account' : 'Supabase 계정')}</span></div>
        <p>{isAdmin ? '관리자 도구는 개발 데이터베이스를 사용합니다.' : (locale === 'en' ? 'Posts, media, and communities are saved to your MOA development account.' : '게시물·미디어·커뮤니티는 개발 계정에 저장되며, 기존 미리보기의 일부 동작은 브라우저에만 저장될 수 있습니다.')}</p>
        {!isAdmin && <button className="cloud-notification-button" type="button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={() => { setActivitiesOpen(true); setProfileOpen(false); setCommunitiesOpen(false); setExploreOpen(false); setShortsOpen(false); setRoomCommunityId(null); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>{unreadCount > 0 && <span>{unreadCount > 99 ? '99+' : unreadCount}</span>}</button>}
        {!isAdmin && <button className="cloud-profile-button" type="button" onClick={() => {
          setActivitiesOpen(false);
          setShortsOpen(false);
          if (profileEditing) setProfileEditing(false);
          else if (profileOpen) setProfileEditing(true);
          else setProfileOpen(true);
        }}>{profileEditing ? 'Back to profile' : profileOpen ? 'Edit profile' : 'Profile'}</button>}
        <button type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
      </header>
      {logoutError && <Toast>{logoutError}</Toast>}
      {!shortsOpen && !viewedMemberId && !activitiesOpen && profileOpen && !profileEditing && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading profile…</main>}><ProfilePage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onEditProfile={() => setProfileEditing(true)}
        onGoHome={() => { setRoomCommunityId(null); setProfileOpen(false); }}
        onOpenCommunities={() => { setRoomCommunityId(null); setProfileOpen(false); setCommunitiesOpen(true); }}
        onOpenExplore={() => { setRoomCommunityId(null); setProfileOpen(false); setExploreOpen(true); }}
        onOpenShorts={openShorts}
      /></Suspense>}
      {!shortsOpen && !viewedMemberId && !activitiesOpen && profileOpen && profileEditing && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading profile settings…</main>}><ProfileSettings userId={session.user.id} email={session.user.email} onBack={() => setProfileEditing(false)} /></Suspense>}
      {!shortsOpen && !viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !communitiesOpen && !exploreOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading your feed…</main>}><HomeFeed
        client={getSupabaseClient()!}
        userId={session.user.id}
        displayName={session.user.user_metadata?.display_name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'MOA member'}
        onOpenCommunities={() => setCommunitiesOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenExplore={() => setExploreOpen(true)}
        onOpenShorts={openShorts}
        onOpenMemberProfile={setViewedMemberId}
      /></Suspense>}
      {!shortsOpen && !viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !roomCommunityId && communitiesOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading communities…</main>}><CommunitiesPage
          client={getSupabaseClient()!}
          userId={session.user.id}
          onBack={() => setCommunitiesOpen(false)}
          onOpenExplore={() => { setCommunitiesOpen(false); setExploreOpen(true); }}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenShorts={openShorts}
          onOpenRoom={(communityId) => { setCommunitiesOpen(false); setRoomCommunityId(communityId); }}
        /></Suspense>}
      {!shortsOpen && !viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && roomCommunityId && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading community room…</main>}><CommunityRoom client={getSupabaseClient()!} communityId={roomCommunityId} userId={session.user.id} onBack={() => { setRoomCommunityId(null); setCommunitiesOpen(true); }} /></Suspense>}
      {!shortsOpen && !viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !communitiesOpen && exploreOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading Explore…</main>}><ExplorePage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onGoHome={() => setExploreOpen(false)}
        onOpenCommunities={() => { setExploreOpen(false); setCommunitiesOpen(true); }}
        onOpenProfile={() => { setExploreOpen(false); setProfileOpen(true); }}
        onOpenShorts={openShorts}
        onOpenMemberProfile={setViewedMemberId}
      /></Suspense>}
      {!shortsOpen && viewedMemberId && session && !isAdmin && <Suspense fallback={<main className="home-feed-loading" role="status">Loading profile…</main>}><PublicProfilePage client={getSupabaseClient()!} viewerId={session.user.id} memberId={viewedMemberId} onBack={() => setViewedMemberId(null)} onGoHome={() => { setViewedMemberId(null); setActivitiesOpen(false); setCommunitiesOpen(false); setExploreOpen(false); }} onOpenCommunities={() => { setViewedMemberId(null); setActivitiesOpen(false); setCommunitiesOpen(true); }} onOpenExplore={() => { setViewedMemberId(null); setActivitiesOpen(false); setExploreOpen(true); }} onOpenProfile={() => { setViewedMemberId(null); setActivitiesOpen(false); setProfileOpen(true); }} onOpenShorts={openShorts} /></Suspense>}
      {!shortsOpen && !viewedMemberId && activitiesOpen && !isAdmin && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading notifications…</main>}><ActivitiesPage client={getSupabaseClient()!} userId={session.user.id} onGoHome={() => setActivitiesOpen(false)} onOpenCommunities={() => { setActivitiesOpen(false); setCommunitiesOpen(true); }} onOpenCommunityRoom={(communityId) => { setActivitiesOpen(false); setCommunitiesOpen(false); setRoomCommunityId(communityId); }} onOpenExplore={() => { setActivitiesOpen(false); setExploreOpen(true); }} onOpenProfile={() => { setActivitiesOpen(false); setProfileOpen(true); }} onOpenShorts={openShorts} onOpenMemberProfile={setViewedMemberId} onUnreadChange={setUnreadCount} /></Suspense>}
      {!isAdmin && shortsOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading Shorts…</main>}><ShortsPage client={getSupabaseClient()!} userId={session.user.id} onGoHome={() => setShortsOpen(false)} onOpenCommunities={() => { setShortsOpen(false); setCommunitiesOpen(true); }} onOpenExplore={() => { setShortsOpen(false); setExploreOpen(true); }} onOpenProfile={() => { setShortsOpen(false); setProfileOpen(true); }} onOpenMemberProfile={(memberId) => { setShortsOpen(false); setViewedMemberId(memberId); }} /></Suspense>}
      {isAdmin && <Suspense fallback={<main className="home-feed-loading" role="status">Loading moderation tools…</main>}><ModerationDashboard client={getSupabaseClient()!} /></Suspense>}
    </div>
  );
}

function AppContent() {
  const { status, session } = useAuth();
  const { copy } = useLocale();
  if (status === 'loading') return <main className="auth-layout"><p role="status">{copy.auth.loading}</p></main>;
  if (status !== 'signedIn' || !session) return <Suspense fallback={<main className="auth-layout"><p role="status">Loading sign in…</p></main>}><AuthScreen /></Suspense>;
  if (!supabaseConfig.configured) return <Suspense fallback={<main className="auth-layout"><p role="status">Loading sign in…</p></main>}><AuthScreen /></Suspense>;
  return <AuthenticatedPreview />;
}

export default function App() {
  return <AppErrorBoundary><LocaleProvider><AuthProvider><AppContent /></AuthProvider></LocaleProvider></AppErrorBoundary>;
}

