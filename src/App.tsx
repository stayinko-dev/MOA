import { lazy, Suspense, useEffect, useState } from 'react';
import { LocaleProvider, useLocale } from './i18n/locale';
import { AuthProvider, useAuth } from './features/auth/AuthProvider';
import { AuthScreen } from './features/auth/AuthScreen';
import { getSupabaseClient, supabaseConfig } from './lib/supabase/client';
import { Toast } from './components/ui/Toast';
import { ProfileSettings } from './features/profile/ProfileSettings';
import { ProfilePage } from './features/profile/ProfilePage';
import { loadUnreadActivityCount } from './features/activities/activityApi';
import { getSafeDeepLinkParams } from './lib/navigation/deepLinks';

const CommunitiesPage = lazy(() => import('./features/communities/CommunitiesPage').then((module) => ({ default: module.CommunitiesPage })));
const ExplorePage = lazy(() => import('./features/explore/ExplorePage').then((module) => ({ default: module.ExplorePage })));
const ChallengesPage = lazy(() => import('./features/challenges/ChallengesPage').then((module) => ({ default: module.ChallengesPage })));
const CommunityRoom = lazy(() => import('./features/communities/CommunityRoom').then((module) => ({ default: module.CommunityRoom })));
const ActivitiesPage = lazy(() => import('./features/activities/ActivitiesPage').then((module) => ({ default: module.ActivitiesPage })));
const PublicProfilePage = lazy(() => import('./features/profile/PublicProfilePage').then((module) => ({ default: module.PublicProfilePage })));
const ModerationDashboard = lazy(() => import('./features/admin/ModerationDashboard').then((module) => ({ default: module.ModerationDashboard })));
const HomeFeed = lazy(() => import('./features/feed/HomeFeed').then((module) => ({ default: module.HomeFeed })));

function AuthenticatedPreview() {
  const { session, logout } = useAuth();
  const { copy, locale } = useLocale();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [communitiesOpen, setCommunitiesOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [roomCommunityId, setRoomCommunityId] = useState<string | null>(null);
  const [activitiesOpen, setActivitiesOpen] = useState(false);
  const [viewedMemberId, setViewedMemberId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const isAdmin = session?.user.app_metadata?.role === 'admin';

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
    setChallengesOpen(false);
    setActivitiesOpen(false);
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
    setChallengesOpen(false);
    setActivitiesOpen(false);
    setRoomCommunityId(null);
    setViewedMemberId(memberId);
  }, [session?.user.id, isAdmin]);


  async function handleLogout() {
    try { window.sessionStorage.removeItem('moa-admin-demo-session'); } catch { /* Ignore unavailable browser storage. */ }
    const error = await logout();
    setLogoutError(error?.message ?? null);
  }

  return (
    <div className="cloud-preview">
      <header className="cloud-session-bar">
        <div><strong>{session?.user.email}</strong><span>{isAdmin ? (locale === 'en' ? 'Supabase admin account' : 'Supabase 관리자 계정') : (locale === 'en' ? 'Supabase account' : 'Supabase 계정')}</span></div>
        <p>{isAdmin ? '관리자 도구는 개발 데이터베이스를 사용합니다.' : (locale === 'en' ? 'Posts, media, and communities are saved to your MOA development account.' : '게시물·미디어·커뮤니티는 개발 계정에 저장되며, 기존 미리보기의 일부 동작은 브라우저에만 저장될 수 있습니다.')}</p>
        {!isAdmin && <button className="cloud-notification-button" type="button" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} onClick={() => { setActivitiesOpen(true); setProfileOpen(false); setCommunitiesOpen(false); setExploreOpen(false); setChallengesOpen(false); setRoomCommunityId(null); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>{unreadCount > 0 && <span>{unreadCount > 99 ? '99+' : unreadCount}</span>}</button>}
        {!isAdmin && <button className="cloud-profile-button" type="button" onClick={() => {
          setActivitiesOpen(false); setChallengesOpen(false);
          if (profileEditing) setProfileEditing(false);
          else if (profileOpen) setProfileEditing(true);
          else setProfileOpen(true);
        }}>{profileEditing ? 'Back to profile' : profileOpen ? 'Edit profile' : 'Profile'}</button>}
        <button type="button" onClick={() => void handleLogout()}>{copy.header.logout}</button>
      </header>
      {logoutError && <Toast>{logoutError}</Toast>}
      {!viewedMemberId && !activitiesOpen && profileOpen && !profileEditing && session && <ProfilePage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onEditProfile={() => setProfileEditing(true)}
        onGoHome={() => { setRoomCommunityId(null); setProfileOpen(false); }}
        onOpenCommunities={() => { setRoomCommunityId(null); setProfileOpen(false); setCommunitiesOpen(true); }}
        onOpenExplore={() => { setRoomCommunityId(null); setProfileOpen(false); setExploreOpen(true); }}
      />}
      {!viewedMemberId && !activitiesOpen && profileOpen && profileEditing && session && <ProfileSettings userId={session.user.id} email={session.user.email} onBack={() => setProfileEditing(false)} />}
      {!viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !communitiesOpen && !exploreOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading your feed…</main>}><HomeFeed
        client={getSupabaseClient()!}
        userId={session.user.id}
        displayName={session.user.user_metadata?.display_name || session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'MOA member'}
        onOpenCommunities={() => setCommunitiesOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenExplore={() => setExploreOpen(true)}
        onOpenMemberProfile={setViewedMemberId}
      /></Suspense>}
      {!viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !roomCommunityId && communitiesOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading communities…</main>}><CommunitiesPage
          client={getSupabaseClient()!}
          userId={session.user.id}
          onBack={() => setCommunitiesOpen(false)}
          onOpenExplore={() => { setCommunitiesOpen(false); setExploreOpen(true); }}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenRoom={(communityId) => { setCommunitiesOpen(false); setRoomCommunityId(communityId); }}
        /></Suspense>}
      {!viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && roomCommunityId && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading community room…</main>}><CommunityRoom client={getSupabaseClient()!} communityId={roomCommunityId} userId={session.user.id} onBack={() => { setRoomCommunityId(null); setCommunitiesOpen(true); }} /></Suspense>}
      {!viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !communitiesOpen && !challengesOpen && exploreOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading Explore…</main>}><ExplorePage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onGoHome={() => setExploreOpen(false)}
        onOpenCommunities={() => { setExploreOpen(false); setCommunitiesOpen(true); }}
        onOpenProfile={() => { setExploreOpen(false); setProfileOpen(true); }}
        onOpenChallenges={() => { setExploreOpen(false); setChallengesOpen(true); }}
        onOpenMemberProfile={setViewedMemberId}
      /></Suspense>}
      {!viewedMemberId && !activitiesOpen && !profileOpen && !isAdmin && !communitiesOpen && challengesOpen && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading challenges…</main>}><ChallengesPage
        client={getSupabaseClient()!}
        userId={session.user.id}
        onBack={() => { setChallengesOpen(false); setExploreOpen(true); }}
        onGoHome={() => { setChallengesOpen(false); setExploreOpen(false); }}
        onOpenCommunities={() => { setChallengesOpen(false); setCommunitiesOpen(true); }}
        onOpenExplore={() => { setChallengesOpen(false); setExploreOpen(true); }}
        onOpenProfile={() => { setChallengesOpen(false); setProfileOpen(true); }}
      /></Suspense>}
      {viewedMemberId && session && !isAdmin && <Suspense fallback={<main className="home-feed-loading" role="status">Loading profile…</main>}><PublicProfilePage client={getSupabaseClient()!} viewerId={session.user.id} memberId={viewedMemberId} onBack={() => setViewedMemberId(null)} onGoHome={() => { setViewedMemberId(null); setActivitiesOpen(false); setCommunitiesOpen(false); setExploreOpen(false); }} onOpenCommunities={() => { setViewedMemberId(null); setActivitiesOpen(false); setCommunitiesOpen(true); }} onOpenExplore={() => { setViewedMemberId(null); setActivitiesOpen(false); setExploreOpen(true); }} onOpenProfile={() => { setViewedMemberId(null); setActivitiesOpen(false); setProfileOpen(true); }} /></Suspense>}
      {!viewedMemberId && activitiesOpen && !isAdmin && session && <Suspense fallback={<main className="home-feed-loading" role="status">Loading notifications…</main>}><ActivitiesPage client={getSupabaseClient()!} userId={session.user.id} onGoHome={() => setActivitiesOpen(false)} onOpenCommunities={() => { setActivitiesOpen(false); setCommunitiesOpen(true); }} onOpenExplore={() => { setActivitiesOpen(false); setExploreOpen(true); }} onOpenProfile={() => { setActivitiesOpen(false); setProfileOpen(true); }} onOpenMemberProfile={setViewedMemberId} onUnreadChange={setUnreadCount} /></Suspense>}
      {isAdmin && <Suspense fallback={<main className="home-feed-loading" role="status">Loading moderation tools…</main>}><ModerationDashboard client={getSupabaseClient()!} /></Suspense>}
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

