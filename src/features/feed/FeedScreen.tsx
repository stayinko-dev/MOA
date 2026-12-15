import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShortsScreen } from '../shorts/ShortsScreen';
import { validateVideoFile, VIDEO_TYPES, MAX_VIDEO_SECONDS } from '../shorts/shortsApi';
import { useLocale } from '../../i18n/locale';
import {
  getHomeFeed, publishPost, toggleLike, getComments, addComment, deleteComment,
  updatePost, deletePost, toggleSave, POST_TOPICS, MAX_POST_PHOTOS,
  type FeedPost, type PostVisibility, type PostComment,
} from './feedApi';
import { ProfileScreen } from '../profile/ProfileScreen';
import { ReportDialog, type ReportTarget } from '../safety/ReportDialog';
import { blockMember } from '../safety/safetyApi';
import { MeetupsScreen } from '../meetups/MeetupsScreen';
import { GroupsScreen } from '../meetups/GroupsScreen';
import { MemberProfileScreen } from '../follow/MemberProfileScreen';
import { getMyFollowingIds } from '../follow/followApi';
import { compressPhoto, MAX_PHOTO_BYTES } from './photo';
import { NotificationsScreen } from '../notifications/NotificationsScreen';
import { ExploreScreen } from '../explore/ExploreScreen';
import { ChallengesScreen } from '../challenges/ChallengesScreen';
import { MessagesScreen, type MessageTarget } from '../social/MessagesScreen';
import { claimPendingInvite, getUnreadMessageCount } from '../social/socialApi';
import { relativeTime } from '../../lib/datetime';
import { getSponsoredPostIds } from '../monetization/monetizationApi';
import { getMeetups, type Meetup } from '../meetups/meetupsApi';
import { getChallenges, type Challenge } from '../challenges/challengesApi';
import { completeOnboarding, getFirstActivity, getMyProfile, type FirstActivityState, type MyProfile } from '../profile/profileApi';
import { OnboardingScreen } from '../onboarding/OnboardingScreen';
import { EmptyState } from '../../components/EmptyState';
import {
  checklistComplete, firstConnectionChecklist, needsOnboarding,
  parsePendingOnboarding, pendingOnboardingKey,
} from '../onboarding/onboarding';
import { formatDateTime, formatDay } from '../../lib/datetime';
import {
  recommendMeetups, popularChallenges as rankChallenges,
  meetupRecommendationReasons, challengeRecommendationReasons,
  type RecommendationReason,
} from './homeDashboard';
import {
  getNotificationPost, getUnreadNotificationCount, type AppNotification,
} from '../notifications/notificationsApi';
import { LazyImage } from '../../components/LazyImage';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import {
  currentConnection, initialVisibleCount, isSlowConnection, nextVisibleCount,
} from '../ops/performance';

type Tab = 'home' | 'explore' | 'community' | 'profile';
type CommunitySub = 'meetups' | 'groups' | 'challenges' | 'shorts' | 'feed';
type FeedScope = 'all' | 'following';

const TAB_ICON_PATHS: Record<Tab | 'create', string[]> = {
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9.5 21v-6h5v6'],
  explore: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm20 20-3.8-3.8'],
  create: ['M12 5v14', 'M5 12h14'],
  community: ['M8 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M3 21v-2a4 4 0 0 1 3-3.9', 'M16.5 3.1a4 4 0 0 1 0 7.8'],
  profile: ['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1'],
};

function TabIcon({ tab }: { tab: Tab | 'create' }) {
  return (
    <svg className="feed-tab-icon" viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TAB_ICON_PATHS[tab].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}


function PostCard({ post, locale, copy, sponsored, imagePriority, onToggleLike, onOpen, onReport, onBlock, onOpenAuthor,
  onEdit, onDelete, onToggleSave, onShare }: {
  sponsored?: boolean;
  imagePriority?: boolean;
  post: FeedPost;
  locale: string;
  copy: ReturnType<typeof useLocale>['copy'];
  onToggleLike: (post: FeedPost) => void;
  onOpen?: (post: FeedPost) => void;
  onReport?: (target: ReportTarget) => void;
  onBlock?: (post: FeedPost) => void;
  onOpenAuthor?: (post: FeedPost) => void;
  onEdit?: (post: FeedPost) => void;
  onDelete?: (post: FeedPost) => void;
  onToggleSave?: (post: FeedPost) => void;
  onShare?: (post: FeedPost) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const canModerate = !post.sample && !post.mine && !!post.authorId;
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const author = (
    <>
      <span className="feed-avatar" aria-hidden="true">{post.displayName.slice(0, 1).toUpperCase()}</span>
      <span className="feed-author">
        <strong>{post.displayName}</strong>
        <span>@{post.username} · {relativeTime(post.createdAt, locale)}</span>
      </span>
    </>
  );
  return (
    <article className="feed-card">
      <header className="feed-card-head">
        {onOpenAuthor && !post.sample && post.authorId ? (
          <button type="button" className="feed-author-button"
            aria-label={copy.follow.viewProfile.replace('{name}', post.displayName)}
            onClick={() => onOpenAuthor(post)}>
            {author}
          </button>
        ) : author}
        {post.sample && <span className="feed-sample-badge">{copy.feed.sampleBadge}</span>}
        {sponsored && !post.sample && (
          <span className="feed-sponsored-badge">{copy.feed.sponsoredBadge}</span>
        )}
        {post.edited && !post.sample && (
          <span className="feed-edited-badge">{copy.feed.edited}</span>
        )}
        {post.mine && !post.sample && (onEdit || onDelete) && (
          <span className="feed-post-menu-wrap">
            <button type="button" className="feed-post-menu-button"
              aria-label={copy.feed.postMenu} aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}>
              ···
            </button>
            {menuOpen && (
              <span className="feed-post-menu" role="menu">
                {onEdit && (
                  <button type="button" role="menuitem"
                    onClick={() => { setMenuOpen(false); onEdit(post); }}>
                    {copy.feed.editPost}
                  </button>
                )}
                {onDelete && (
                  <button type="button" role="menuitem" className="is-danger"
                    onClick={() => { setMenuOpen(false); onDelete(post); }}>
                    {copy.feed.deletePost}
                  </button>
                )}
              </span>
            )}
          </span>
        )}
        {canModerate && onReport && (
          <span className="safety-actions">
            <button type="button" className="safety-action"
              onClick={() => onReport({
                targetType: 'post', targetId: post.id,
                snapshot: { body: post.body, username: post.username, authorId: post.authorId },
              })}>
              {copy.safety.reportPost}
            </button>
            <button type="button" className="safety-action"
              onClick={() => onReport({
                targetType: 'profile', targetId: post.authorId,
                snapshot: { username: post.username, displayName: post.displayName },
              })}>
              {copy.safety.reportProfile}
            </button>
            {onBlock && (
              <button type="button" className="safety-action" onClick={() => onBlock(post)}>
                {copy.safety.block}
              </button>
            )}
          </span>
        )}
      </header>
      {post.imageUrls.length > 0 && (
        <div className={post.imageUrls.length > 1 ? 'feed-gallery is-multi' : 'feed-gallery'}>
          {post.imageUrls.map((url, index) => (
            <LazyImage key={`${url}-${index}`} className="feed-photo" src={url} alt=""
              priority={Boolean(imagePriority && index === 0)}
              onClick={onOpen ? () => onOpen(post) : undefined} />
          ))}
          {post.imageUrls.length > 1 && (
            <span className="feed-gallery-count">{post.imageUrls.length}</span>
          )}
        </div>
      )}
      <p className="feed-body" onClick={onOpen ? () => onOpen(post) : undefined}>{post.body}</p>
      {post.topics.length > 0 && (
        <ul className="feed-topics">{post.topics.map((t) => <li key={t}>{topicLabel(t)}</li>)}</ul>
      )}
      <footer className="feed-meta">
        <button
          type="button"
          className={post.likedByMe ? 'feed-like is-liked' : 'feed-like'}
          aria-pressed={post.likedByMe}
          aria-label={copy.feed.likes}
          onClick={() => onToggleLike(post)}
        >
          {post.likedByMe ? '♥' : '♡'} {post.likeCount}
        </button>
        <button type="button" className="feed-like" aria-label={copy.feed.comments}
          onClick={onOpen ? () => onOpen(post) : undefined}>
          💬 {post.commentCount}
        </button>
        {!post.sample && onShare && (
          <button type="button" className="feed-like" aria-label={copy.feed.sharePost}
            onClick={() => onShare(post)}>
            ↗
          </button>
        )}
        {!post.sample && onToggleSave && (
          <button type="button"
            className={post.savedByMe ? 'feed-like feed-save is-saved' : 'feed-like feed-save'}
            aria-pressed={post.savedByMe}
            aria-label={post.savedByMe ? copy.feed.unsavePost : copy.feed.savePost}
            onClick={() => onToggleSave(post)}>
            {post.savedByMe ? '🔖' : '🏷️'}
          </button>
        )}
      </footer>
    </article>
  );
}

function guardMessage(copy: any, error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message === 'profile-missing') return copy.feed.profileMissing;
  if (message === 'personal-data' || message.includes('personal data')) return copy.feed.personalDataError;
  if (message === 'rate-limited' || message.includes('rate limit')) return copy.feed.rateLimitError;
  if (message.includes('suspended')) return copy.feed.suspendedError;
  return fallback;
}

export function FeedScreen({ onLogout }: { onLogout: () => void }) {
  const { copy, locale } = useLocale();
  const [tab, setTab] = useState<Tab | 'notifications' | 'messages'>('home');
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [messageTarget, setMessageTarget] = useState<MessageTarget | null>(null);
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [sponsoredIds, setSponsoredIds] = useState<Set<string>>(new Set());
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [likeError, setLikeError] = useState(false);
  const pendingLikes = useRef(new Set<string>());

  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftTopics, setDraftTopics] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [publishing, setPublishing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [draftPhotos, setDraftPhotos] = useState<{ blob: Blob; previewUrl: string }[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [draftVideo, setDraftVideo] = useState<{ file: File; previewUrl: string } | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [commentsFailed, setCommentsFailed] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [safetyNote, setSafetyNote] = useState<string | null>(null);
  const [safetyError, setSafetyError] = useState<string | null>(null);
  const [scope, setScope] = useState<FeedScope>('all');
  // Incremental rendering: only the first page of cards (and their
  // images) enters the DOM; scrolling near the end adds the next.
  const [visibleCount, setVisibleCount] = useState(() => initialVisibleCount(Number.MAX_SAFE_INTEGER));
  const feedSentinelRef = useRef<HTMLDivElement | null>(null);
  const slowConnection = isSlowConnection(currentConnection());
  const [memberId, setMemberId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<FeedPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedNote, setFeedNote] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const pendingSaves = useRef(new Set<string>());
  const [followingStale, setFollowingStale] = useState(false);
  const [meetupFocusId, setMeetupFocusId] = useState<string | null>(null);
  const [challengeFocusId, setChallengeFocusId] = useState<string | null>(null);
  const [communitySub, setCommunitySub] = useState<CommunitySub>('meetups');
  const [createOpen, setCreateOpen] = useState(false);
  const deleteDialogRef = useRef<HTMLElement>(null);
  const createSheetRef = useRef<HTMLElement>(null);
  useFocusTrap(deleteDialogRef, Boolean(deleteTarget), () => setDeleteTarget(null));
  useFocusTrap(createSheetRef, createOpen, () => setCreateOpen(false));
  const [meetupCreateNonce, setMeetupCreateNonce] = useState(0);
  const [challengeCreateNonce, setChallengeCreateNonce] = useState(0);
  const [groupCreateNonce, setGroupCreateNonce] = useState(0);
  const [groupFocusId, setGroupFocusId] = useState<string | null>(null);
  const [homeInterests, setHomeInterests] = useState<string[] | null>(null);
  const [homeCity, setHomeCity] = useState('');
  const [homeMeetups, setHomeMeetups] = useState<Meetup[] | null>(null);
  const [homeMeetupsSample, setHomeMeetupsSample] = useState(false);
  const [homeChallenges, setHomeChallenges] = useState<Challenge[] | null>(null);
  const [myProfile, setMyProfile] = useState<MyProfile | null>(null);
  const [firstActivity, setFirstActivity] = useState<FirstActivityState | null>(null);
  const [onboardingDoneLocally, setOnboardingDoneLocally] = useState(false);
  // First-visitor welcome card on home; dismissing is remembered on
  // this device (Instagram/Facebook first-run card pattern).
  const [welcomeDismissed, setWelcomeDismissed] = useState(() => {
    try {
      return localStorage.getItem('moa-welcome-dismissed-v1') === '1';
    } catch {
      return false;
    }
  });
  const dismissWelcome = () => {
    setWelcomeDismissed(true);
    try {
      localStorage.setItem('moa-welcome-dismissed-v1', '1');
    } catch { /* private mode: hide for this session only */ }
  };
  const startWriting = () => {
    setComposing(true); setSelectedId(null); setMemberId(null);
  };

  const goCommunity = useCallback((sub: CommunitySub) => {
    setCommunitySub(sub); setTab('community');
    setComposing(false); setSelectedId(null); setMemberId(null); setCreateOpen(false);
  }, []);

  // Home dashboard data: existing meetup/challenge/profile reads only,
  // no schema or admin change. Each section fails soft to its empty state.
  useEffect(() => {
    let cancelled = false;
    getMyProfile().then((profile) => {
      if (cancelled) return;
      setMyProfile(profile);
      setHomeInterests(profile.interests); setHomeCity(profile.city);
      // Pre-migration skip memory: timestamps may not persist yet.
      try {
        setOnboardingDoneLocally(
          localStorage.getItem(`moa-onboarding-done-${profile.id}`) === '1');
        // Local-first onboarding retry: picks saved on this device
        // after a server failure apply immediately and sync quietly.
        const pending = parsePendingOnboarding(
          localStorage.getItem(pendingOnboardingKey(profile.id)));
        if (pending) {
          setOnboardingDoneLocally(true);
          setHomeInterests(pending.interests); setHomeCity(pending.city);
          completeOnboarding(pending).then((saved) => {
            try { localStorage.removeItem(pendingOnboardingKey(profile.id)); } catch { /* ignore */ }
            if (!cancelled) {
              setMyProfile(saved);
              setHomeInterests(saved.interests); setHomeCity(saved.city);
            }
          }).catch(() => undefined); // keep pending for the next load
        }
      } catch { /* private mode: profile state still gates */ }
    }).catch(() => { if (!cancelled) setHomeInterests([]); });
    getFirstActivity().then((activity) => {
      if (!cancelled) setFirstActivity(activity);
    }).catch(() => undefined);
    getMeetups().then((result) => {
      if (cancelled) return;
      setHomeMeetups(result.meetups); setHomeMeetupsSample(result.sample);
    }).catch(() => { if (!cancelled) setHomeMeetups([]); });
    getChallenges().then((result) => {
      if (!cancelled) setHomeChallenges(result.challenges);
    }).catch(() => { if (!cancelled) setHomeChallenges([]); });
    return () => { cancelled = true; };
  }, []);

  const recommendedMeetups = useMemo(
    () => recommendMeetups(homeMeetups ?? [], homeInterests ?? [], homeCity),
    [homeMeetups, homeInterests, homeCity],
  );

  const popularChallenges = useMemo(
    () => rankChallenges(homeChallenges ?? [], homeInterests ?? []),
    [homeChallenges, homeInterests],
  );

  const checklist = firstConnectionChecklist({
    hasInterests: (homeInterests?.length ?? 0) > 0,
    joinedMeetup: firstActivity?.joinedMeetup
      ?? (homeMeetups ?? []).some((m) => !m.sample && (m.rsvpedByMe || m.mine)),
    wrotePost: firstActivity?.wrotePost
      ?? (posts ?? []).some((post) => !post.sample && post.mine),
    joinedChallenge: firstActivity?.joinedChallenge
      ?? (homeChallenges ?? []).some((c) => c.joined || c.mine),
  });
  const showOnboarding = !!myProfile && !onboardingDoneLocally
    && needsOnboarding(myProfile);

  const selected = (posts ?? []).find((p) => p.id === selectedId) ?? null;

  const loadComments = useCallback(async (postId: string) => {
    setComments(null); setCommentsFailed(false);
    try {
      setComments(await getComments(postId));
    } catch {
      setCommentsFailed(true);
    }
  }, []);

  function openPost(post: FeedPost) {
    setSelectedId(post.id);
    setCommentDraft(''); setCommentError(null); setReplyTo(null);
    if (!post.sample) void loadComments(post.id);
    else setComments([]);
  }

  function adjustCommentCount(postId: string, delta: number) {
    setPosts((prev) => (prev ?? []).map((p) => (
      p.id === postId ? { ...p, commentCount: Math.max(0, p.commentCount + delta) } : p
    )));
  }

  async function handleAddComment() {
    if (!selected || selected.sample || !commentDraft.trim() || commentBusy) return;
    setCommentBusy(true); setCommentError(null);
    try {
      await addComment(selected.id, commentDraft, replyTo?.id ?? null);
      setCommentDraft(''); setReplyTo(null);
      adjustCommentCount(selected.id, 1);
      await loadComments(selected.id);
    } catch (error) {
      setCommentError(guardMessage(copy, error, copy.feed.commentError));
    } finally {
      setCommentBusy(false);
    }
  }

  async function handleDeleteComment(comment: PostComment) {
    if (!selected || commentBusy) return;
    setCommentBusy(true); setCommentError(null);
    try {
      await deleteComment(comment.id);
      // Deleting a top-level comment cascades to its replies in the DB.
      const removed = 1 + comment.replies.length;
      setComments((prev) => (prev ?? [])
        .filter((c) => c.id !== comment.id)
        .map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== comment.id) })));
      adjustCommentCount(selected.id, -removed);
    } catch {
      setCommentError(copy.feed.commentDeleteError);
    } finally {
      setCommentBusy(false);
    }
  }

  async function handleBlockAuthor(authorId: string) {
    setSafetyNote(null); setSafetyError(null);
    try {
      await blockMember(authorId);
      setPosts((prev) => (prev ?? []).filter((p) => p.authorId !== authorId));
      setComments((prev) => (prev ?? []).filter((c) => c.authorId !== authorId));
      setSelectedId((prev) => {
        const current = (posts ?? []).find((p) => p.id === prev);
        return current && current.authorId === authorId ? null : prev;
      });
      setSafetyNote(copy.safety.blockDone);
    } catch {
      setSafetyError(copy.safety.blockError);
    }
  }

  const load = useCallback(async (nextScope: FeedScope) => {
    setPosts(null); setFailed(false);
    try {
      const result = nextScope === 'following'
        ? await getHomeFeed(await getMyFollowingIds())
        : await getHomeFeed();
      setPosts(result.posts); setIsSample(result.sample);
      // Sponsored disclosure labels; empty until the monetization
      // migration is applied and an admin approves a request.
      void getSponsoredPostIds(result.posts.filter((p) => !p.sample).map((p) => p.id))
        .then(setSponsoredIds).catch(() => undefined);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load('all'); }, [load]);

  function handleScope(nextScope: FeedScope) {
    if (nextScope === scope) return;
    setScope(nextScope);
    void load(nextScope);
  }

  function openExplorePost(post: FeedPost) {
    setPosts((prev) => ((prev ?? []).some((p) => p.id === post.id)
      ? prev : [post, ...(prev ?? [])]));
    goCommunity('feed');
    openPost(post);
  }

  function openAuthor(authorId: string, mine: boolean) {
    if (!authorId) return;
    if (mine) {
      setMemberId(null); setSelectedId(null); setComposing(false); setTab('profile');
      return;
    }
    setMemberId(authorId);
  }

  function closeMember() {
    setMemberId(null);
    // Follow/block changes made on the member profile apply to the
    // following feed once we return to it.
    if (followingStale && scope === 'following') void load('following');
    setFollowingStale(false);
  }

  function handleMemberBlocked(blockedId: string) {
    setPosts((prev) => (prev ?? []).filter((p) => p.authorId !== blockedId));
    setComments((prev) => (prev ?? []).filter((c) => c.authorId !== blockedId));
    setSafetyNote(copy.safety.blockDone);
    setFollowingStale(true);
  }

  const topics = useMemo(() => {
    const set = new Set<string>();
    (posts ?? []).forEach((p) => p.topics.forEach((t) => set.add(t)));
    return [...set];
  }, [posts]);

  const visible = useMemo(
    () => (posts ?? []).filter((p) => topic === 'all' || p.topics.includes(topic)),
    [posts, topic],
  );
  const windowedVisible = visible.slice(0, visibleCount);

  useEffect(() => {
    setVisibleCount(initialVisibleCount(Number.MAX_SAFE_INTEGER));
  }, [topic, scope]);

  useEffect(() => {
    const sentinel = feedSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((current) => nextVisibleCount(current, visible.length));
      }
    }, { rootMargin: '600px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visible.length, tab, communitySub]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  const reasonLabel = (reasons: RecommendationReason[]) => reasons.map((reason) => (
    reason.kind === 'interest'
      ? copy.home.reasonInterest.replace('{topic}', topicLabel(reason.topic))
      : copy.home.reasonSameArea.replace('{city}', reason.city)
  )).join(' · ');

  const refreshUnread = useCallback(async () => {
    try {
      setUnreadNotifications(await getUnreadNotificationCount());
    } catch {
      // Badge is best-effort; keep the last known count.
    }
    setUnreadMessages(await getUnreadMessageCount());
  }, []);

  // Invite link captured before signup: record the referral (and join
  // the invited community under its join policy) once signed in.
  useEffect(() => {
    let cancelled = false;
    claimPendingInvite()
      .then((result) => {
        if (cancelled) return;
        if (result.joinStatus === 'active') setFeedNote(copy.social.inviteCommunityJoined);
        else if (result.joinStatus === 'pending') setFeedNote(copy.social.inviteCommunityPending);
        else if (result.claimed) setFeedNote(copy.social.inviteJoined);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
    // copy only picks the note language; claiming must run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { void refreshUnread(); }, [refreshUnread, tab]);

  async function openNotification(notification: AppNotification) {
    if (notification.type === 'follow' && notification.actorId) {
      setSelectedId(null); setComposing(false);
      setMemberId(notification.actorId);
      return;
    }
    if (notification.type === 'rsvp'
      || notification.type === 'community_approved'
      || notification.type === 'community_rejected'
      || notification.type === 'meetup_reminder') {
      setSelectedId(null); setComposing(false); setMemberId(null);
      if (notification.eventId) setMeetupFocusId(notification.eventId);
      goCommunity('meetups');
      return;
    }
    if (notification.challengeId) {
      setSelectedId(null); setComposing(false); setMemberId(null);
      setChallengeFocusId(notification.challengeId);
      goCommunity('challenges');
      return;
    }
    if (notification.postId) {
      const existing = (posts ?? []).find((post) => post.id === notification.postId);
      const post = existing ?? await getNotificationPost(notification.postId);
      if (post) {
        if (!existing) setPosts((prev) => [post, ...(prev ?? [])]);
        setComposing(false); setMemberId(null); goCommunity('feed');
        openPost(post);
        return;
      }
    }
    // No target to open (e.g. the post is gone); stay on the list
    // after marking read.
  }

  function applyLike(postId: string, liked: boolean) {
    setPosts((prev) => (prev ?? []).map((p) => (
      p.id === postId
        ? { ...p, likedByMe: liked, likeCount: Math.max(0, p.likeCount + (liked ? 1 : -1)) }
        : p
    )));
  }

  async function handleToggleLike(post: FeedPost) {
    if (pendingLikes.current.has(post.id)) return;
    const next = !post.likedByMe;
    setLikeError(false);
    applyLike(post.id, next);
    if (post.sample) return;
    pendingLikes.current.add(post.id);
    try {
      await toggleLike(post.id, post.likedByMe);
    } catch {
      applyLike(post.id, post.likedByMe);
      setLikeError(true);
    } finally {
      pendingLikes.current.delete(post.id);
    }
  }

  function startEditPost(post: FeedPost) {
    setEditingPost(post);
    setDraft(post.body);
    setDraftTopics(post.topics.slice(0, 3));
    setVisibility(post.visibility);
    setComposeError(null);
    setSelectedId(null); setMemberId(null);
    setComposing(true);
  }

  function cancelCompose() {
    setComposing(false);
    setEditingPost(null);
    setDraft(''); setDraftTopics([]); setVisibility('public');
    clearDraftPhotos(); clearDraftVideo();
  }

  async function handleDeletePost() {
    if (!deleteTarget || deleting) return;
    setDeleting(true); setSafetyError(null);
    try {
      await deletePost(deleteTarget.id);
      setPosts((prev) => (prev ?? []).filter((post) => post.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      setFeedNote(copy.feed.postDeleted);
    } catch {
      setSafetyError(copy.feed.deleteError);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleToggleSave(post: FeedPost) {
    if (pendingSaves.current.has(post.id)) return;
    const next = !post.savedByMe;
    const apply = (saved: boolean) => setPosts((prev) => (prev ?? []).map((item) => (
      item.id === post.id ? { ...item, savedByMe: saved } : item
    )));
    apply(next);
    pendingSaves.current.add(post.id);
    try {
      await toggleSave(post.id, post.savedByMe);
      if (next) setFeedNote(copy.feed.savedPost);
    } catch {
      apply(post.savedByMe);
      setSafetyError(copy.feed.saveError);
    } finally {
      pendingSaves.current.delete(post.id);
    }
  }

  async function handleShare(post: FeedPost) {
    // No per-post route yet, so share the app link with the post text.
    // Reposting is out of scope for this unit.
    const url = `${window.location.origin}${window.location.pathname}`;
    const text = post.body.slice(0, 120);
    try {
      if (navigator.share) {
        await navigator.share({ title: copy.brand, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setFeedNote(copy.feed.shareCopied);
    } catch (error) {
      // Dismissing the share sheet is not an error.
      if (error instanceof Error && error.name === 'AbortError') return;
      setSafetyError(copy.feed.shareError);
    }
  }

  function toggleDraftTopic(t: string) {
    setDraftTopics((prev) => (
      prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 3 ? prev : [...prev, t]
    ));
  }

  async function handlePickPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setComposeError(null);
    const picked = [...files];
    if (draftPhotos.length + picked.length > MAX_POST_PHOTOS) {
      setComposeError(copy.feed.photoTooMany);
      return;
    }
    setPhotoBusy(true);
    try {
      const compressed: { blob: Blob; previewUrl: string }[] = [];
      for (const file of picked) {
        if (!file.type.startsWith('image/')) throw new Error('photo-not-image');
        if (file.size > MAX_PHOTO_BYTES) throw new Error('photo-too-large');
        const blob = await compressPhoto(file);
        compressed.push({ blob, previewUrl: URL.createObjectURL(blob) });
      }
      setDraftPhotos((prev) => [...prev, ...compressed]);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setComposeError(
        message === 'photo-not-image' ? copy.feed.photoNotImage
          : message === 'photo-too-large' ? copy.feed.photoTooLarge
            : copy.feed.photoProcessError,
      );
    } finally {
      setPhotoBusy(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  function removeDraftPhoto(index: number) {
    setDraftPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handlePickVideo(files: FileList | null) {
    const file = files?.[0];
    if (videoInputRef.current) videoInputRef.current.value = '';
    if (!file) return;
    setComposeError(null);
    const invalid = validateVideoFile(file);
    if (invalid) {
      setComposeError(invalid === 'video-too-large' ? copy.shorts.videoTooLarge : copy.shorts.videoType);
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    try {
      const duration = await new Promise<number>((resolve, reject) => {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => resolve(probe.duration);
        probe.onerror = () => reject(new Error('video-metadata'));
        probe.src = previewUrl;
      });
      if (!Number.isFinite(duration) || duration > MAX_VIDEO_SECONDS) {
        URL.revokeObjectURL(previewUrl);
        setComposeError(copy.shorts.videoTooLong);
        return;
      }
    } catch {
      URL.revokeObjectURL(previewUrl);
      setComposeError(copy.shorts.videoType);
      return;
    }
    setDraftVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return { file, previewUrl };
    });
  }

  function clearDraftVideo() {
    setDraftVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }

  function clearDraftPhotos() {
    draftPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    setDraftPhotos([]);
  }

  async function handlePublish() {
    if (!draft.trim() || publishing || photoBusy) return;
    if (editingPost) {
      setPublishing(true); setComposeError(null);
      try {
        await updatePost(editingPost.id, {
          body: draft, topics: draftTopics, visibility,
        });
        setPosts((prev) => (prev ?? []).map((post) => (
          post.id === editingPost.id
            ? { ...post, body: draft.trim(), topics: draftTopics, visibility, edited: true }
            : post
        )));
        cancelCompose();
      } catch {
        setComposeError(copy.feed.editError);
      } finally {
        setPublishing(false);
      }
      return;
    }
    setPublishing(true); setComposeError(null);
    const uploadTotal = draftPhotos.length + (draftVideo ? 1 : 0);
    setUploadProgress(uploadTotal > 0 ? { done: 0, total: uploadTotal } : null);
    let publishedVideo = false;
    try {
      await publishPost({
        body: draft,
        topics: draftTopics,
        visibility,
        language: locale === 'ko' ? 'ko' : 'en',
        photos: draftPhotos.map((photo) => photo.blob),
        video: draftVideo ? {
          blob: draftVideo.file,
          contentType: draftVideo.file.type,
          extension: VIDEO_TYPES[draftVideo.file.type] ?? 'mp4',
        } : null,
        onUploadProgress: (done, total) => setUploadProgress({ done, total }),
      });
      publishedVideo = !!draftVideo;
      setDraft(''); setDraftTopics([]); setVisibility('public'); clearDraftPhotos();
      setComposing(false); setTopic('all'); goCommunity('feed'); setScope('all');
      await load('all');
    } catch (error) {
      setComposeError(guardMessage(copy, error, copy.feed.publishError));
    } finally {
      setPublishing(false);
      setUploadProgress(null);
    }
    // A published video lands in the Shorts tab instead of the home feed.
    if (publishedVideo) { clearDraftVideo(); goCommunity('shorts'); }
  }

  const communitySubs: { id: CommunitySub; label: string }[] = [
    { id: 'meetups', label: copy.feed.navMeetups },
    { id: 'groups', label: copy.groups.nav },
    { id: 'challenges', label: copy.challenges.nav },
    { id: 'shorts', label: copy.feed.navShorts },
    { id: 'feed', label: copy.home.feedTab },
  ];

  return (
    <div className="feed-shell">
      <header className="feed-header">
        <strong className="feed-brand">{copy.brand}</strong>
        <span className="feed-header-actions">
        <button type="button" className="feed-bell-button"
          aria-label={unreadMessages > 0
            ? `${copy.social.messagesTitle} · ${copy.social.unread.replace('{count}', String(unreadMessages))}`
            : copy.social.messagesTitle}
          aria-current={tab === 'messages' ? 'page' : undefined}
          onClick={() => { setTab('messages'); setMessageTarget(null); setComposing(false); setSelectedId(null); setMemberId(null); }}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m22 2-7 20-4-9-9-4z" />
            <path d="M22 2 11 13" />
          </svg>
          {unreadMessages > 0 && (
            <span className="feed-bell-badge" aria-hidden="true">
              {unreadMessages > 99 ? '99+' : unreadMessages}
            </span>
          )}
        </button>
        <button type="button" className="feed-bell-button"
          aria-label={unreadNotifications > 0
            ? `${copy.header.notifications} · ${copy.notifications.badge.replace('{count}', String(unreadNotifications))}`
            : copy.header.notifications}
          aria-current={tab === 'notifications' ? 'page' : undefined}
          onClick={() => { setTab('notifications'); setComposing(false); setSelectedId(null); setMemberId(null); }}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
          {unreadNotifications > 0 && (
            <span className="feed-bell-badge" aria-hidden="true">
              {unreadNotifications > 99 ? '99+' : unreadNotifications}
            </span>
          )}
        </button>
        </span>
      </header>

      <main id="main-content" tabIndex={-1} className="feed-main">
        {safetyNote && <p className="profile-saved" role="status">{safetyNote}</p>}
        {feedNote && <p className="profile-saved" role="status">{feedNote}</p>}
        {safetyError && <p className="feed-compose-error" role="alert">{safetyError}</p>}
        {showOnboarding && myProfile ? (
          <OnboardingScreen profile={myProfile} onDone={(saved) => {
            setMyProfile(saved);
            setHomeInterests(saved.interests); setHomeCity(saved.city);
            setOnboardingDoneLocally(true);
            try { localStorage.setItem(`moa-onboarding-done-${saved.id}`, '1'); } catch { /* ignore */ }
            setTab('home');
          }} />
        ) : memberId ? (
          <MemberProfileScreen
            userId={memberId}
            onBack={closeMember}
            onFollowChange={() => setFollowingStale(true)}
            onBlocked={handleMemberBlocked}
            onMessage={(userId) => {
              setMemberId(null);
              setMessageTarget({ kind: 'direct', userId });
              setTab('messages');
            }}
          />
        ) : selected ? (
          <section className="feed-detail">
            <button type="button" className="feed-back" onClick={() => setSelectedId(null)}>
              ‹ {copy.feed.back}
            </button>
            <PostCard post={selected} locale={locale} copy={copy} sponsored={sponsoredIds.has(selected.id)}
              onToggleLike={(p) => void handleToggleLike(p)}
              onReport={setReportTarget}
              onBlock={(p) => void handleBlockAuthor(p.authorId)}
              onOpenAuthor={(p) => openAuthor(p.authorId, p.mine)}
              onEdit={startEditPost}
              onDelete={setDeleteTarget}
              onToggleSave={(p) => void handleToggleSave(p)}
              onShare={(p) => void handleShare(p)} />

            <h3 className="feed-comments-title">{copy.feed.comments}</h3>
            {selected.sample ? (
              <p className="feed-sample-note">{copy.feed.sampleCommentNote}</p>
            ) : commentsFailed ? (
              <section className="feed-error" role="alert">
                <p>{copy.feed.commentLoadError}</p>
                <button type="button" onClick={() => void loadComments(selected.id)}>{copy.feed.retry}</button>
              </section>
            ) : comments === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.feed.loading}>
                {[0, 1].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : comments.length === 0 ? (
              <p className="feed-empty">{copy.feed.commentEmpty}</p>
            ) : (
              <ul className="feed-comment-list">
                {comments.map((comment) => (
                  <li key={comment.id} className="feed-comment-group">
                    {[comment, ...comment.replies].map((item, index) => (
                      <div key={item.id}
                        className={index > 0 ? 'feed-comment is-reply' : 'feed-comment'}>
                        <span className="feed-avatar" aria-hidden="true">
                          {item.displayName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="feed-comment-main">
                          <p className="feed-comment-head">
                            <button type="button" className="feed-comment-author"
                              aria-label={copy.follow.viewProfile.replace('{name}', item.displayName)}
                              onClick={() => openAuthor(item.authorId, item.mine)}>
                              <strong>{item.displayName}</strong>
                              <span>@{item.username} · {relativeTime(item.createdAt, locale)}</span>
                            </button>
                          </p>
                          <p className="feed-comment-body">{item.body}</p>
                          <button type="button" className="feed-comment-reply"
                            onClick={() => setReplyTo(comment)}>
                            {copy.feed.reply}
                          </button>
                        </div>
                        {item.mine ? (
                          <button type="button" className="feed-comment-delete"
                            disabled={commentBusy}
                            onClick={() => void handleDeleteComment(item)}>
                            {copy.feed.commentDelete}
                          </button>
                        ) : (
                          <span className="safety-actions">
                            <button type="button" className="safety-action"
                              onClick={() => setReportTarget({
                                targetType: 'comment', targetId: item.id,
                                snapshot: { body: item.body, username: item.username, authorId: item.authorId },
                              })}>
                              {copy.safety.reportComment}
                            </button>
                            <button type="button" className="safety-action"
                              onClick={() => void handleBlockAuthor(item.authorId)}>
                              {copy.safety.block}
                            </button>
                          </span>
                        )}
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            )}

            {commentError && <p className="feed-compose-error" role="alert">{commentError}</p>}

            {!selected.sample && (
              <div className="feed-comment-form">
                {replyTo && (
                  <p className="feed-replying-to">
                    {copy.feed.replyingTo.replace('{name}', replyTo.displayName)}
                    <button type="button" onClick={() => setReplyTo(null)}>
                      {copy.feed.cancelReply}
                    </button>
                  </p>
                )}
                <textarea
                  className="feed-comment-editor"
                  value={commentDraft}
                  maxLength={1000}
                  placeholder={replyTo ? copy.feed.replyPlaceholder : copy.feed.commentPlaceholder}
                  aria-label={copy.feed.addComment}
                  onChange={(event) => setCommentDraft(event.target.value)}
                />
                <button type="button" className="feed-comment-submit"
                  disabled={!commentDraft.trim() || commentBusy}
                  onClick={() => void handleAddComment()}>
                  {commentBusy ? copy.feed.commentPosting : copy.feed.commentPost}
                </button>
              </div>
            )}
          </section>
        ) : composing ? (
          <section className="feed-composer">
            <button type="button" className="feed-back" onClick={cancelCompose}>
              ‹ {copy.feed.back}
            </button>
            <h2>{editingPost ? copy.feed.editTitle : copy.feed.writeTitle}</h2>
            {!editingPost && (
              <p className="feed-composer-subtitle">{copy.feed.writeSubtitle}</p>
            )}
            <textarea
              className="feed-editor"
              value={draft}
              maxLength={500}
              autoFocus
              placeholder={copy.feed.writePlaceholder}
              aria-label={copy.feed.writeTitle}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p className="feed-char-count">{draft.length}/500</p>

            {!editingPost && (<>
            <p className="feed-field-label">{copy.feed.photoLabel}</p>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              aria-label={copy.feed.addPhoto}
              onChange={(event) => void handlePickPhotos(event.target.files)}
            />
            {draftPhotos.length > 0 && (
              <div className="feed-photo-previews">
                {draftPhotos.map((photo, index) => (
                  <figure key={photo.previewUrl} className="feed-photo-preview">
                    <img src={photo.previewUrl} alt="" />
                    <button type="button" className="feed-photo-remove"
                      aria-label={copy.feed.removePhoto}
                      disabled={publishing}
                      onClick={() => removeDraftPhoto(index)}>
                      ×
                    </button>
                  </figure>
                ))}
              </div>
            )}
            <button type="button" className="feed-add-photo"
              disabled={photoBusy || publishing || draftPhotos.length >= MAX_POST_PHOTOS}
              onClick={() => photoInputRef.current?.click()}>
              {photoBusy ? copy.feed.photoProcessing : copy.feed.addPhoto}
              {` (${draftPhotos.length}/${MAX_POST_PHOTOS})`}
            </button>
            <p className="feed-photo-hint">{copy.feed.photoHint}</p>

            <p className="feed-field-label">{copy.shorts.videoLabel}</p>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              hidden
              aria-label={copy.shorts.addVideo}
              onChange={(event) => void handlePickVideo(event.target.files)}
            />
            {draftVideo && (
              <figure className="feed-video-preview">
                <video src={draftVideo.previewUrl} controls muted playsInline preload="metadata" />
                <button type="button" className="feed-photo-remove"
                  aria-label={copy.shorts.removeVideo}
                  disabled={publishing}
                  onClick={clearDraftVideo}>
                  ×
                </button>
              </figure>
            )}
            <button type="button" className="feed-add-photo"
              disabled={publishing}
              onClick={() => videoInputRef.current?.click()}>
              {draftVideo ? copy.shorts.changeVideo : copy.shorts.addVideo}
            </button>
            <p className="feed-photo-hint">{copy.shorts.videoHint}</p>
            </>)}

            <p className="feed-field-label">{copy.feed.topicLabel}</p>
            <div className="feed-chips feed-topic-picker">
              {POST_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={draftTopics.includes(t)}
                  className={draftTopics.includes(t) ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => toggleDraftTopic(t)}
                >
                  {topicLabel(t)}
                </button>
              ))}
            </div>

            <p className="feed-field-label">{copy.feed.visibilityLabel}</p>
            <div className="feed-visibility" role="group" aria-label={copy.feed.visibilityLabel}>
              {(['public', 'followers'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={visibility === value}
                  className={visibility === value ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setVisibility(value)}
                >
                  {value === 'public' ? copy.feed.visibilityPublic : copy.feed.visibilityFollowers}
                </button>
              ))}
            </div>

            {composeError && <p className="feed-compose-error" role="alert">{composeError}</p>}

            <button
              type="button"
              className="feed-publish"
              disabled={!draft.trim() || publishing || photoBusy}
              onClick={() => void handlePublish()}
            >
              {publishing
                ? editingPost
                  ? copy.feed.savingChanges
                  : uploadProgress
                    ? `${copy.shorts.uploading} ${uploadProgress.done}/${uploadProgress.total}`
                    : copy.feed.publishing
                : editingPost ? copy.feed.saveChanges : copy.feed.publish}
            </button>
          </section>
        ) : tab === 'messages' ? (
          <MessagesScreen
            target={messageTarget}
            onUnreadChange={setUnreadMessages}
            onOpenMember={(userId) => setMemberId(userId)} />
        ) : tab === 'notifications' ? (
          <NotificationsScreen
            onOpen={(notification) => void openNotification(notification)}
            onUnreadChange={setUnreadNotifications}
            onOpenMeetup={(meetupId) => { setMeetupFocusId(meetupId); goCommunity('meetups'); }}
            onOpenChallenge={(challengeId) => {
              setChallengeFocusId(challengeId); goCommunity('challenges');
            }} />
        ) : tab === 'profile' ? (
          <ProfileScreen onLogout={onLogout}
            onOpenMember={(userId) => setMemberId(userId)} />
        ) : tab === 'explore' ? (
          <ExploreScreen
            onOpenPost={openExplorePost}
            onOpenMember={(member) => openAuthor(member.id, member.mine)}
            onOpenMeetup={(meetup) => { setMeetupFocusId(meetup.id); goCommunity('meetups'); }}
            onOpenChallenge={(challenge) => { setChallengeFocusId(challenge.id); goCommunity('challenges'); }}
            onOpenGroup={(group) => { setGroupFocusId(group.id); goCommunity('groups'); }}
            onCreate={(kind) => {
              if (kind === 'meetup') { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }
              else if (kind === 'group') { setGroupCreateNonce((n) => n + 1); setGroupFocusId(null); goCommunity('groups'); }
              else { setChallengeCreateNonce((n) => n + 1); goCommunity('challenges'); }
            }} />
        ) : tab === 'community' ? (
          <>
            <div className="feed-chips community-subtabs" role="tablist" aria-label={copy.home.community}>
              {communitySubs.map((sub) => (
                <button key={sub.id} type="button" role="tab"
                  aria-selected={communitySub === sub.id}
                  className={communitySub === sub.id ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setCommunitySub(sub.id)}>{sub.label}</button>
              ))}
            </div>
            {communitySub === 'meetups' ? (
              <MeetupsScreen key={`meetups-${meetupCreateNonce}`}
                focusMeetupId={meetupFocusId}
                startCreating={meetupCreateNonce > 0}
                onOpenGroup={(communityId) => { setGroupFocusId(communityId); goCommunity('groups'); }}
                onOpenGroupChat={(communityId) => {
                  setMessageTarget({ kind: 'community', communityId });
                  setTab('messages');
                }} />
            ) : communitySub === 'groups' ? (
              <GroupsScreen key={`groups-${groupCreateNonce}`}
                focusGroupId={groupFocusId}
                startCreating={groupCreateNonce > 0}
                onOpenMeetup={(meetupId) => { setMeetupFocusId(meetupId); goCommunity('meetups'); }}
                onOpenGroupChat={(communityId) => {
                  setMessageTarget({ kind: 'community', communityId });
                  setTab('messages');
                }} />
            ) : communitySub === 'challenges' ? (
              <ChallengesScreen key={`challenges-${challengeCreateNonce}`}
                focusChallengeId={challengeFocusId}
                startCreating={challengeCreateNonce > 0} />
            ) : communitySub === 'shorts' ? (
              <ShortsScreen />
            ) : (
          <>
            <div className="feed-filter-bar">
              <div className="feed-chips feed-scope" role="group" aria-label={copy.follow.scopeFollowing}>
                {(['all', 'following'] as const).map((value) => (
                  <button key={value} type="button" aria-pressed={scope === value}
                    className={scope === value ? 'feed-chip is-on' : 'feed-chip'}
                    onClick={() => handleScope(value)}>
                    {value === 'all' ? copy.follow.scopeAll : copy.follow.scopeFollowing}
                  </button>
                ))}
              </div>
              <span className="feed-filter-divider" aria-hidden="true" />
              <div className="feed-chips feed-topics-row" role="tablist" aria-label={copy.feed.title}>
                <button type="button" role="tab" aria-selected={topic === 'all'}
                  className={topic === 'all' ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setTopic('all')}>{copy.feed.allTopics}</button>
                {topics.map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={topic === t}
                    className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
                    onClick={() => setTopic(t)}>{topicLabel(t)}</button>
                ))}
              </div>
            </div>

            {isSample && posts && (
              <p className="feed-sample-note">{copy.feed.sampleNote}{' '}
                {copy.emptyState.sampleCta}{' '}
                <button type="button" className="home-inline-link"
                  onClick={startWriting}>{copy.emptyState.writePost}</button>
              </p>
            )}
            {likeError && <p className="feed-compose-error" role="alert">{copy.feed.likeError}</p>}
            {slowConnection && (
              <p className="feed-sample-note" role="status">{copy.performance.slowNetwork}</p>
            )}

            {failed ? (
              <section className="feed-error" role="alert">
                <p>{scope === 'following' ? copy.follow.followingLoadError : copy.feed.loadError}</p>
                <button type="button" onClick={() => void load(scope)}>{copy.feed.retry}</button>
              </section>
            ) : posts === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.feed.loading}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-photo" />
                    <div className="feed-skeleton-line" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : visible.length === 0 ? (
              <EmptyState
                title={scope === 'following' && topic === 'all'
                  ? copy.emptyState.followingTitle
                  : copy.emptyState.feedTitle}
                body={scope === 'following' && topic === 'all'
                  ? copy.emptyState.followingBody
                  : copy.emptyState.feedBody}
                actionLabel={copy.emptyState.writePost}
                onAction={startWriting}
                secondaryLabel={copy.emptyState.exploreMeetups}
                onSecondary={() => goCommunity('meetups')}
              />
            ) : (
              <>
              <div className="feed-list">
                {windowedVisible.map((post, index) => (
                  <PostCard key={post.id} post={post} locale={locale} copy={copy} sponsored={sponsoredIds.has(post.id)}
                    imagePriority={index === 0}
                    onToggleLike={(p) => void handleToggleLike(p)} onOpen={openPost}
                    onReport={setReportTarget}
                    onBlock={(p) => void handleBlockAuthor(p.authorId)}
                    onOpenAuthor={(p) => openAuthor(p.authorId, p.mine)}
                    onEdit={startEditPost}
                    onDelete={setDeleteTarget}
                    onToggleSave={(p) => void handleToggleSave(p)}
                    onShare={(p) => void handleShare(p)} />
                ))}
              </div>
              {visibleCount < visible.length && (
                <>
                  <div ref={feedSentinelRef} aria-hidden="true" />
                  <button type="button" className="feed-load-more"
                    onClick={() => setVisibleCount((current) => nextVisibleCount(current, visible.length))}>
                    {copy.performance.loadMore}
                  </button>
                </>
              )}
              </>
            )}
          </>
            )}
          </>
        ) : (
          <div className="home-dashboard">
            {!welcomeDismissed && (
              <section className="welcome-card" aria-label={copy.welcome.eyebrow}>
                <button type="button" className="welcome-dismiss"
                  aria-label={copy.welcome.dismiss} onClick={dismissWelcome}>
                  ×
                </button>
                <p className="meetup-label">{copy.welcome.eyebrow}</p>
                <h2>{copy.welcome.title}</h2>
                <p>{copy.welcome.body}</p>
                <div className="welcome-actions">
                  <button type="button" className="welcome-primary"
                    onClick={() => goCommunity('meetups')}>
                    {copy.welcome.meetups}
                  </button>
                  <button type="button" className="welcome-secondary"
                    onClick={startWriting}>
                    {copy.welcome.write}
                  </button>
                </div>
              </section>
            )}
            {!checklistComplete(checklist) && (
              <section className="home-section onboarding-checklist"
                aria-label={copy.home.checklistTitle}>
                <h2 className="home-section-title">{copy.home.checklistTitle}</h2>
                <p className="onboarding-hint">{copy.home.checklistBody}</p>
                <ul className="onboarding-checklist-items">
                  {checklist.map((item) => (
                    <li key={item.id} className={item.done ? 'is-done' : ''}>
                      <span aria-hidden="true">{item.done ? '✓' : '○'}</span>
                      <button type="button" className="home-inline-link"
                        disabled={item.done}
                        onClick={() => {
                          if (item.id === 'interests') setTab('profile');
                          else if (item.id === 'meetup') goCommunity('meetups');
                          else if (item.id === 'challenge') goCommunity('challenges');
                          else { setComposing(true); setSelectedId(null); setMemberId(null); }
                        }}>
                        {item.id === 'interests' ? copy.home.checklistInterests
                          : item.id === 'meetup' ? copy.home.checklistMeetup
                          : item.id === 'post' ? copy.home.checklistPost
                          : copy.home.checklistChallenge}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="home-section" aria-label={copy.home.myInterests}>
              <h2 className="home-section-title">{copy.home.myInterests}</h2>
              {homeInterests === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : homeInterests.length === 0 ? (
                <p className="feed-empty">{copy.home.noInterests}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => setTab('profile')}>{copy.home.pickInterests}</button>
                </p>
              ) : (
                <div className="feed-chips">
                  {homeInterests.map((t) => (
                    <button key={t} type="button" className="feed-chip"
                      onClick={() => setTab('explore')}>{topicLabel(t)}</button>
                  ))}
                </div>
              )}
            </section>

            <section className="home-section" aria-label={copy.home.recommendedMeetups}>
              <div className="home-section-head">
                <h2 className="home-section-title">{copy.home.recommendedMeetups}</h2>
                <button type="button" className="home-inline-link"
                  onClick={() => goCommunity('meetups')}>{copy.home.seeAll}</button>
              </div>
              {homeMeetupsSample && recommendedMeetups.length > 0 && (
                <p className="feed-sample-note">{copy.feed.sampleNote}{' '}
                  {copy.emptyState.sampleCta}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                    {copy.home.createFirstMeetup}</button>
                </p>
              )}
              {homeMeetups === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : recommendedMeetups.length === 0 ? (
                <p className="feed-empty">{copy.home.noMeetups}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => setTab('explore')}>
                    {copy.home.exploreMeetups}</button>{' · '}
                  <button type="button" className="home-inline-link"
                    onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                    {copy.home.createFirstMeetup}</button>
                </p>
              ) : (
                <div className="home-card-list">
                  {recommendedMeetups.map((m) => (
                    <button key={m.id} type="button" className="home-card"
                      onClick={() => { setMeetupFocusId(m.id); goCommunity('meetups'); }}>
                      {m.coverUrl && <LazyImage className="home-card-cover" src={m.coverUrl} alt="" />}
                      <span className="home-card-main">
                        <strong>{m.title}</strong>
                        <span>{formatDateTime(m.startsAt, locale, m.timezone)}
                          {m.location ? ` · ${m.location}` : ''}</span>
                        <span>{topicLabel(m.topic)}
                          {m.goingCount > 0 ? ` · ${copy.home.going.replace('{count}', String(m.goingCount))}` : ''}
                          {(m.sample || m.seed) ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                        {meetupRecommendationReasons(m, homeInterests ?? [], homeCity).length > 0 && (
                          <span className="home-card-reason">
                            {reasonLabel(meetupRecommendationReasons(m, homeInterests ?? [], homeCity))}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="home-section" aria-label={copy.home.popularChallenges}>
              <div className="home-section-head">
                <h2 className="home-section-title">{copy.home.popularChallenges}</h2>
                <button type="button" className="home-inline-link"
                  onClick={() => goCommunity('challenges')}>{copy.home.seeAll}</button>
              </div>
              {homeChallenges === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : popularChallenges.length === 0 ? (
                <p className="feed-empty">{copy.home.noChallenges}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => { setChallengeCreateNonce((n) => n + 1); goCommunity('challenges'); }}>
                    {copy.home.createFirstChallenge}</button>
                </p>
              ) : (
                <div className="home-card-list">
                  {popularChallenges.map((c) => (
                    <button key={c.id} type="button" className="home-card"
                      onClick={() => { setChallengeFocusId(c.id); goCommunity('challenges'); }}>
                      {c.coverUrl && <LazyImage className="home-card-cover" src={c.coverUrl} alt="" />}
                      <span className="home-card-main">
                        <strong>{c.title}</strong>
                        <span>{formatDay(c.startsOn, locale)} – {formatDay(c.endsOn, locale)}</span>
                        <span>{topicLabel(c.topic)}
                          {c.participantCount > 0 ? ` · ${copy.home.participants.replace('{count}', String(c.participantCount))}` : ''}
                          {c.seed ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                        {challengeRecommendationReasons(c, homeInterests ?? []).length > 0 && (
                          <span className="home-card-reason">
                            {reasonLabel(challengeRecommendationReasons(c, homeInterests ?? []))}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="home-section" aria-label={copy.home.communityNews}>
              <div className="home-section-head">
                <h2 className="home-section-title">{copy.home.communityNews}</h2>
                <button type="button" className="home-inline-link"
                  onClick={() => goCommunity('feed')}>{copy.home.seeAll}</button>
              </div>
              {isSample && posts && (
                <p className="feed-sample-note">{copy.feed.sampleNote}{' '}
                  {copy.emptyState.sampleCta}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={startWriting}>{copy.emptyState.writePost}</button>
                </p>
              )}
              {failed ? (
                <section className="feed-error" role="alert">
                  <p>{copy.feed.loadError}</p>
                  <button type="button" onClick={() => void load(scope)}>{copy.feed.retry}</button>
                </section>
              ) : posts === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : posts.length === 0 ? (
                <EmptyState
                  title={copy.emptyState.feedTitle}
                  body={copy.emptyState.feedBody}
                  actionLabel={copy.emptyState.writePost}
                  onAction={startWriting}
                />
              ) : (
                <div className="feed-list">
                  {posts.slice(0, 3).map((post) => (
                    <PostCard key={post.id} post={post} locale={locale} copy={copy}
                      sponsored={sponsoredIds.has(post.id)}
                      onToggleLike={(p) => void handleToggleLike(p)} onOpen={openPost}
                      onReport={setReportTarget}
                      onBlock={(p) => void handleBlockAuthor(p.authorId)}
                      onOpenAuthor={(p) => openAuthor(p.authorId, p.mine)}
                      onEdit={startEditPost}
                      onDelete={setDeleteTarget}
                      onToggleSave={(p) => void handleToggleSave(p)}
                      onShare={(p) => void handleShare(p)} />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      {deleteTarget && (
        <div className="auth-modal-backdrop" role="presentation">
          <section className="auth-modal" ref={deleteDialogRef} role="alertdialog" aria-modal="true"
            aria-label={copy.feed.deleteTitle} tabIndex={-1}>
            <h3>{copy.feed.deleteTitle}</h3>
            <p>{copy.feed.deleteBody}</p>
            <div className="auth-modal-actions">
              <button type="button" className="button" disabled={deleting}
                onClick={() => setDeleteTarget(null)}>
                {copy.feed.deleteCancel}
              </button>
              <button type="button" className="button button--primary" disabled={deleting}
                onClick={() => void handleDeletePost()}>
                {deleting ? copy.feed.deleting : copy.feed.deleteConfirm}
              </button>
            </div>
          </section>
        </div>
      )}

      {reportTarget && (
        <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
      )}

      {createOpen && (
        <div className="auth-modal-backdrop" role="presentation"
          onClick={() => setCreateOpen(false)}>
          <section className="auth-modal create-sheet" ref={createSheetRef} role="dialog" aria-modal="true"
            aria-label={copy.home.create} tabIndex={-1}
            onClick={(event) => event.stopPropagation()}>
            <h3>{copy.home.create}</h3>
            <div className="create-sheet-options">
              <button type="button" className="create-sheet-option"
                onClick={() => { setCreateOpen(false); setComposing(true); setMemberId(null); setSelectedId(null); }}>
                {copy.home.createPost}
              </button>
              <button type="button" className="create-sheet-option"
                onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                {copy.home.createMeetup}
              </button>
              <button type="button" className="create-sheet-option"
                onClick={() => { setGroupCreateNonce((n) => n + 1); setGroupFocusId(null); goCommunity('groups'); }}>
                {copy.home.createGroup}
              </button>
              <button type="button" className="create-sheet-option"
                onClick={() => { setChallengeCreateNonce((n) => n + 1); goCommunity('challenges'); }}>
                {copy.home.createChallenge}
              </button>
              <button type="button" className="create-sheet-option is-cancel"
                onClick={() => setCreateOpen(false)}>
                {copy.home.createCancel}
              </button>
            </div>
          </section>
        </div>
      )}

      <nav className="feed-bottom-nav" aria-label={copy.primaryNavigation}>
        {([
          { id: 'home' as const, label: copy.feed.navHome },
          { id: 'explore' as const, label: copy.explore.nav },
        ]).map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            className={tab === t.id ? 'is-on' : ''}
            onClick={() => { setTab(t.id); setComposing(false); setSelectedId(null); setMemberId(null); }}>
            <TabIcon tab={t.id} />
            <span className="feed-tab-label">{t.label}</span>
          </button>
        ))}
        <button type="button" className="feed-create-tab" aria-label={copy.home.create}
          aria-haspopup="dialog" aria-expanded={createOpen}
          onClick={() => setCreateOpen(true)}>
          <span className="feed-create-icon"><TabIcon tab="create" /></span>
          <span className="feed-tab-label">{copy.home.create}</span>
        </button>
        {([
          { id: 'community' as const, label: copy.home.community },
          { id: 'profile' as const, label: copy.home.my },
        ]).map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            className={tab === t.id ? 'is-on' : ''}
            onClick={() => { setTab(t.id); setComposing(false); setSelectedId(null); setMemberId(null); }}>
            <TabIcon tab={t.id} />
            <span className="feed-tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
