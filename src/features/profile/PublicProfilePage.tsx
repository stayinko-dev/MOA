import { useEffect, useState } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { ReportDialog } from '../moderation/ReportDialog';
import { loadMemberProfile, setMemberBlocked, setMemberFollow, type MemberProfileData } from './publicProfileApi';
import { buildMemberShareUrl } from '../../lib/navigation/deepLinks';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client; viewerId: string; memberId: string; onBack: () => void; onGoHome: () => void; onOpenCommunities: () => void; onOpenExplore: () => void; onOpenProfile: () => void; onOpenShorts?: () => void };

export function PublicProfilePage({ client, viewerId, memberId, onBack, onGoHome, onOpenCommunities, onOpenExplore, onOpenProfile, onOpenShorts = () => {} }: Props) {
  const [data, setData] = useState<MemberProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<{ label: string; run: () => void } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportNotice, setReportNotice] = useState('');
  const [shareNotice, setShareNotice] = useState('');

  async function refresh() {
    setLoading(true); setError(''); setRetryAction(null);
    try { setData(await loadMemberProfile(client, viewerId, memberId)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'This profile could not be loaded.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, viewerId, memberId]);

  async function toggle() {
    if (!data) return;
    setBusy(true); setError(''); setRetryAction(null);
    try {
      const followStatus = await setMemberFollow(client, viewerId, memberId, !data.followStatus);
      setData({ ...data, followStatus });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Follow could not be updated.');
      setRetryAction({ label: 'Retry follow', run: () => { void toggle(); } });
    }
    finally { setBusy(false); }
  }

  async function toggleBlock() {
    setBusy(true); setError(''); setRetryAction(null);
    try {
      await setMemberBlocked(client, viewerId, memberId, !blocked);
      setBlocked(!blocked);
      if (!blocked) setData((current) => current ? { ...current, followStatus: null } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Block setting could not be updated.');
      setRetryAction({ label: blocked ? 'Retry unblock' : 'Retry block', run: () => { void toggleBlock(); } });
    }
    finally { setBusy(false); }
  }

  async function shareProfile() {
    if (!profile) return;
    const link = buildMemberShareUrl(profile.id);
    setShareNotice(''); setError(''); setRetryAction(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: `${profile.display_name || profile.username} on MOA`, text: 'Connect through what you love.', url: link });
        setShareNotice('Profile shared.');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(link);
        setShareNotice('Profile link copied.');
      } else throw new Error('Sharing is unavailable in this browser.');
      setRetryAction(null);
    } catch (cause) {
      if (cause instanceof Error && cause.name === 'AbortError') return;
      setError(cause instanceof Error ? cause.message : 'Profile link could not be shared.');
      setRetryAction({ label: 'Retry share', run: () => { void shareProfile(); } });
    }
  }

  const profile = data?.profile;
  return (
    <div className="profile-page-screen public-profile-screen">
      <main className="profile-page-main">
        <header className="public-profile-heading"><button className="communities-back" type="button" onClick={onBack} aria-label="Back">←</button><div><span className="home-feed-eyebrow">MOA MEMBER</span><h1>Profile</h1></div></header>
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => retryAction ? retryAction.run() : void refresh()}>{retryAction?.label ?? 'Retry'}</button></div>}
        {loading ? <div className="home-feed-loading" role="status">Loading profile…</div> : !profile ? <section className="profile-page-empty"><span aria-hidden="true">◉</span><h2>This profile is private or unavailable.</h2><p>Only profiles shared with you can be opened.</p><button type="button" onClick={onBack}>Go back</button></section> : <>
          {blocked ? <section className="profile-page-empty public-profile-blocked-state" role="status"><span aria-hidden="true">◉</span><h2>Member blocked</h2><p>Their profile and posts are hidden from you.</p><button className="public-profile-block" type="button" disabled={busy} onClick={() => void toggleBlock()}>{busy ? 'Saving…' : 'Unblock @' + profile.username}</button></section> : <>
            <section className="profile-page-card" aria-label={`${profile.display_name || profile.username}'s profile`}>
              <div className="profile-page-cover" />
              <div className="profile-page-identity">
                <div className="profile-page-avatar">{data.avatarUrl ? <img src={data.avatarUrl} alt={`${profile.display_name || profile.username}'s profile`} /> : (profile.display_name || profile.username).slice(0, 1).toUpperCase()}</div>
                <div className="profile-page-names"><h2>{profile.display_name || profile.username}</h2><span>@{profile.username}</span></div>
                <button className="public-profile-follow" type="button" disabled={busy} aria-pressed={data.followStatus === 'active'} onClick={() => void toggle()}>{busy ? 'Saving…' : data.followStatus === 'active' ? 'Following' : data.followStatus === 'pending' ? 'Requested' : 'Follow'}</button>
              </div>
              {profile.bio && <p className="profile-page-bio">{profile.bio}</p>}
              {(profile.city || profile.country_code) && <p className="profile-page-location"><span aria-hidden="true">⌖</span> {[profile.city, profile.country_code].filter(Boolean).join(', ')}</p>}
              {profile.interests.length > 0 && <div className="profile-page-interests" aria-label="Interests">{profile.interests.map((interest) => <span key={interest}>{interest}</span>)}</div>}
              <div className="public-profile-safety-actions"><button className="public-profile-block" type="button" disabled={busy} onClick={() => void toggleBlock()}>Block @{profile.username}</button>{profile.visibility === 'public' && <button className="public-profile-share" type="button" onClick={() => void shareProfile()}>Share profile</button>}<button className="public-profile-report" type="button" onClick={() => setReportOpen(true)}>Report profile</button></div>
            </section>
          </>}
          {reportNotice && <div className="community-success" role="status">{reportNotice}<button type="button" aria-label="Dismiss report confirmation" onClick={() => setReportNotice('')}>×</button></div>}
          {shareNotice && <div className="community-success" role="status">{shareNotice}<button type="button" aria-label="Dismiss share confirmation" onClick={() => setShareNotice('')}>×</button></div>}
          {!blocked && <section className="public-profile-posts" aria-label="Posts">
            <h2>Posts</h2>
            {data.posts.length ? data.posts.map((post) => <article className="profile-page-post" key={post.id} id={`post-${post.id}`}><div className="profile-page-post-avatar">{(profile.display_name || profile.username).slice(0, 1).toUpperCase()}</div><div className="profile-page-post-content"><header><strong>{profile.display_name || profile.username}</strong><span>@{profile.username} · {post.createdAt}</span></header><span className="home-feed-topic">{post.category}</span><h3>{post.title}</h3><p>{post.note}</p>{post.imageUrl && <img src={post.imageUrl} alt="Post attachment" loading="lazy" />}{post.videoUrl && <video src={post.videoUrl} controls playsInline preload="metadata" aria-label={`${post.title} video`} />}<small>♡ {post.likes}　◯ {post.comments.length}</small></div></article>) : <p className="public-profile-empty">No public posts yet.</p>}
          </section>}
        </>}
      </main>
      <nav className="home-feed-bottom-nav" aria-label="Primary navigation"><button type="button" onClick={onGoHome}><span aria-hidden="true">⌂</span><small>Home</small></button><button type="button" onClick={onOpenCommunities}><span aria-hidden="true">♧</span><small>Communities</small></button><button type="button" onClick={onOpenShorts}><span aria-hidden="true">▶</span><small>Shorts</small></button><button type="button" onClick={onOpenExplore}><span aria-hidden="true">⌕</span><small>Explore</small></button><button type="button" onClick={onOpenProfile}><span aria-hidden="true">◉</span><small>Profile</small></button></nav>
      {reportOpen && profile && <ReportDialog client={client} targetType="profile" targetId={profile.id} onClose={() => setReportOpen(false)} onSubmitted={() => { setReportOpen(false); setReportNotice('Thanks. Your report was sent for review.'); }} />}
    </div>
  );
}

export default PublicProfilePage;

