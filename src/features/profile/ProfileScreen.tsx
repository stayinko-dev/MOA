import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { POST_TOPICS, getSavedPosts, togglePin, toggleSave, type FeedPost } from '../feed/feedApi';
import { sortProfilePosts } from '../feed/feedTools';
import {
  getMyPosts, getMyProfile, updateMyProfile, uploadAvatar,
  type MyPost, type MyProfile, type ProfileVisibility,
} from './profileApi';
import { DeleteAccountSection } from './DeleteAccountSection';
import { DataRightsSection } from './DataRightsSection';
import { AccountSecurityPanel, BackupGuidePanel } from '../batch/Batch30Panels';
import { GrowthPanel } from '../social/GrowthPanel';
import {
  listBlockedMembers, unblockMember, type BlockedMember,
} from '../safety/safetyApi';
import { SafetyPanel } from '../safety/SafetyPanel';
import { getFollowCounts } from '../follow/followApi';
import { relativeTime } from '../../lib/datetime';
import {
  getMyChallengeBadges, type ChallengeBadge,
} from '../challenges/challengesApi';
import { TrustPanel } from '../trust/TrustPanel';
import {
  FollowListPanel, InterestChips, ProfileCompletenessCard,
} from './ProfileTools';
import { normalizePrimaryInterest } from './profileUnit';
import { SPOKEN_LANGUAGES, isSpokenLanguage } from '../direction/direction169';
import { HelpSupportSection, MyActivitySummary, MyMenu } from './MyTools';
import { ThemeSettingsPanel } from '../batch/ThemeSettingsPanel';
import { KeyboardSettingsPanel } from '../batch/Batch28Panels';
import {
  MemberRecommendPanel, MyCommentsPanel, MySchedulePanel,
} from '../batch/BatchPanels';
import {
  FollowingActivityPanel, RecentlyViewedPanel, SavedCollectionsPanel,
} from '../batch/Batch2Panels';
import type { ActivityItem, RecentItem } from '../batch/batch2Tools';
import { ReviewCollectionPanel } from '../batch/Batch3Panels';
import { ProfileShareCard } from '../batch/Batch4Panels';
import { ChallengeReminderCard } from '../batch/Batch6Panels';
import { MyMediaPanels } from '../batch/Batch8Panels';
import { ActivityCalendarPanel } from '../batch/Batch9Panels';
import { AnnualReportPanel } from '../batch/Batch35Panels';
const CompletenessDetailPanel = lazy(() => import('../batch/Batch44Panels')
  .then((m) => ({ default: m.CompletenessDetailPanel })));
const ContributionBadgesPanel = lazy(() => import('../batch/Batch47Panels')
  .then((m) => ({ default: m.ContributionBadgesPanel })));

// Batch unit 56: comment activity loads with my comments.
const MyCommentActivityPanel = lazy(() => import('../batch/Batch56Panels')
  .then((m) => ({ default: m.MyCommentActivityPanel })));

// Batch unit 57: saved posts summary above the collections.
const SavedWeeklyPanel = lazy(() => import('../batch/Batch57Panels')
  .then((m) => ({ default: m.SavedWeeklyPanel })));

// Batch unit 58: attendance boost under my attendance.
const AttendanceBoostPanel = lazy(() => import('../batch/Batch58Panels')
  .then((m) => ({ default: m.AttendanceBoostPanel })));

// Batch unit 61: my post reactions above my post list.
const MyPostReactionsPanel = lazy(() => import('../batch/Batch61Panels')
  .then((m) => ({ default: m.MyPostReactionsPanel })));
// Batch unit 62: my group activity above my post list.
const MyGroupActivityPanel = lazy(() => import('../batch/Batch62Panels')
  .then((m) => ({ default: m.MyGroupActivityPanel })));
// Batch unit 63: my following activity above my post list.
const MyFollowingActivityPanel = lazy(() => import('../batch/Batch63Panels')
  .then((m) => ({ default: m.MyFollowingActivityPanel })));
// Batch unit 66: my group meetups under my group activity.
const MyGroupMeetupsPanel = lazy(() => import('../batch/Batch66Panels')
  .then((m) => ({ default: m.MyGroupMeetupsPanel })));
// Batch unit 67: my interest activity under my following activity.
const MyInterestActivityPanel = lazy(() => import('../batch/Batch67Panels')
  .then((m) => ({ default: m.MyInterestActivityPanel })));
// Batch unit 68: my comment reactions under comment activity.
const MyCommentReactionPanel = lazy(() => import('../batch/Batch68Panels')
  .then((m) => ({ default: m.MyCommentReactionPanel })));
// Batch unit 69: saved topics above the saved collections.
const SavedTopicsPanel = lazy(() => import('../batch/Batch69Panels')
  .then((m) => ({ default: m.SavedTopicsPanel })));
// Batch unit 70: my post topics under my interest activity.
const MyPostTopicsPanel = lazy(() => import('../batch/Batch70Panels')
  .then((m) => ({ default: m.MyPostTopicsPanel })));
// Batch unit 71: my follower week under my post topics.
const MyFollowerWeekPanel = lazy(() => import('../batch/Batch71Panels')
  .then((m) => ({ default: m.MyFollowerWeekPanel })));
const MyMeetupWeekPanel = lazy(() => import('../batch/Batch72Panels')
  .then((m) => ({ default: m.MyMeetupWeekPanel })));
// Batch unit 73: my comment week under comment reactions.
const MyCommentWeekPanel = lazy(() => import('../batch/Batch73Panels')
  .then((m) => ({ default: m.MyCommentWeekPanel })));
// Batch unit 75: my post month under my meetup week.
const MyPostMonthPanel = lazy(() => import('../batch/Batch75Panels')
  .then((m) => ({ default: m.MyPostMonthPanel })));
// Batch unit 76: my meetup month under my post month.
const MyMeetupMonthPanel = lazy(() => import('../batch/Batch76Panels')
  .then((m) => ({ default: m.MyMeetupMonthPanel })));
// Batch unit 77: my challenge month under my meetup month.
const MyChallengeMonthPanel = lazy(() => import('../batch/Batch77Panels')
  .then((m) => ({ default: m.MyChallengeMonthPanel })));
// Batch unit 78: my group month under my challenge month.
const MyGroupMonthPanel = lazy(() => import('../batch/Batch78Panels')
  .then((m) => ({ default: m.MyGroupMonthPanel })));
// Batch unit 79: my comment month under my comment week.
const MyCommentMonthPanel = lazy(() => import('../batch/Batch79Panels')
  .then((m) => ({ default: m.MyCommentMonthPanel })));
// Batch unit 80: my follower month under my follower week.
const MyFollowerMonthPanel = lazy(() => import('../batch/Batch80Panels')
  .then((m) => ({ default: m.MyFollowerMonthPanel })));
// Batch unit 83: my post weekly trend under my post month.
const MyPostWeeklyTrendPanel = lazy(() => import('../batch/Batch83Panels')
  .then((m) => ({ default: m.MyPostWeeklyTrendPanel })));
// Batch unit 84: my meetup weekly trend under my meetup week.
const MyMeetupWeeklyTrendPanel = lazy(() => import('../batch/Batch84Panels')
  .then((m) => ({ default: m.MyMeetupWeeklyTrendPanel })));
// Batch unit 85: my comment weekly trend under comment month.
const MyCommentWeeklyTrendPanel = lazy(() => import('../batch/Batch85Panels')
  .then((m) => ({ default: m.MyCommentWeeklyTrendPanel })));
// Batch unit 86: my challenge weekly trend under challenge month.
const McwPanel = lazy(() => import('../batch/Batch86Panels')
  .then((m) => ({ default: m.McwPanel })));
// Batch unit 87: my group weekly trend under my group month.
const MgwPanel = lazy(() => import('../batch/Batch87Panels')
  .then((m) => ({ default: m.MgwPanel })));
// Batch unit 90: my follower weekly trend under follower month.
const FwtPanel = lazy(() => import('../batch/Batch90Panels')
  .then((m) => ({ default: m.FwtPanel })));
// Batch unit 91: my post hashtags under my post topics.
const MphsPanel = lazy(() => import('../batch/Batch91Panels')
  .then((m) => ({ default: m.MphsPanel })));
// Batch unit 92: my comment hashtags under comment weekly trend.
const MchsPanel = lazy(() => import('../batch/Batch92Panels')
  .then((m) => ({ default: m.MchsPanel })));
// Batch unit 93: my meetup hashtags under comment hashtags.
const MmhsPanel = lazy(() => import('../batch/Batch93Panels')
  .then((m) => ({ default: m.MmhsPanel })));
// Batch unit 94: my challenge hashtags under meetup hashtags.
const MchhsPanel = lazy(() => import('../batch/Batch94Panels')
  .then((m) => ({ default: m.MchhsPanel })));
// Batch unit 95: my group hashtags under my challenge hashtags.
const MghsPanel = lazy(() => import('../batch/Batch95Panels')
  .then((m) => ({ default: m.MghsPanel })));
// Batch unit 96: my notification hashtags under my group hashtags.
const MnhsPanel = lazy(() => import('../batch/Batch96Panels')
  .then((m) => ({ default: m.MnhsPanel })));
// Batch unit 97: my message hashtags under notification hashtags.
const MmshsPanel = lazy(() => import('../batch/Batch97Panels')
  .then((m) => ({ default: m.MmshsPanel })));
// Batch unit 98: my follower hashtags under message hashtags.
const MfhsPanel = lazy(() => import('../batch/Batch98Panels')
  .then((m) => ({ default: m.MfhsPanel })));
import { MyAttendancePanel } from '../batch/Batch10Panels';
import { InterestChangePanel } from '../batch/Batch13Panels';
import { MyContributionPanel } from '../batch/Batch16Panels';


type FormState = {
  displayName: string;
  username: string;
  bio: string;
  city: string;
  language: 'en' | 'ko';
  interests: string[];
  primaryInterest: string | null;
  visibility: ProfileVisibility;
};

function toForm(profile: MyProfile): FormState {
  return {
    displayName: profile.displayName,
    username: profile.username,
    bio: profile.bio,
    city: profile.city,
    language: profile.language,
    interests: profile.interests,
    primaryInterest: profile.primaryInterest,
    visibility: profile.visibility,
  };
}

export function ProfileScreen({
  onLogout, onOpenMember, onOpenNotifications,
  onOpenRecent, onOpenSavedPost, onOpenActivity, onOpenChallenge,
}: {
  onLogout?: () => void;
  /** Open a recommended member's profile. */
  onOpenMember?: (userId: string) => void;
  /** Open notification settings (MY settings group). */
  onOpenNotifications?: () => void;
  /** Reopen a recently viewed post/meetup/group. */
  onOpenRecent?: (item: RecentItem) => void;
  /** Open a saved post from its collection. */
  onOpenSavedPost?: (post: FeedPost) => void;
  /** Open a followed member's activity target. */
  onOpenActivity?: (item: ActivityItem) => void;
  /** Open a challenge from today's check-in reminder. */
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [posts, setPosts] = useState<MyPost[] | null>(null);
  const [postsTab, setPostsTab] = useState<'posts' | 'photos'>('posts');
  const [loadFailed, setLoadFailed] = useState(false);
  const [postsFailed, setPostsFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [blocked, setBlocked] = useState<BlockedMember[] | null>(null);
  const [blockedFailed, setBlockedFailed] = useState(false);
  const [counts, setCounts] = useState<{ followerCount: number; followingCount: number } | null>(null);
  const [savedPosts, setSavedPosts] = useState<FeedPost[] | null>(null);
  const [savedFailed, setSavedFailed] = useState(false);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [badges, setBadges] = useState<ChallengeBadge[] | null>(null);
  const [followList, setFollowList] = useState<'followers' | 'following' | null>(null);
  const [primaryPreparing, setPrimaryPreparing] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setProfile(null); setLoadFailed(false); setPostsFailed(false);
    try {
      setProfile(await getMyProfile());
    } catch {
      setLoadFailed(true);
      return;
    }
    try {
      setPosts(await getMyPosts());
    } catch {
      setPosts([]);
      setPostsFailed(true);
    }
    try {
      setSavedPosts(await getSavedPosts());
    } catch {
      setSavedPosts([]);
      setSavedFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    listBlockedMembers().then(setBlocked).catch(() => {
      setBlocked([]);
      setBlockedFailed(true);
    });
  }, []);

  // Completion badges are derived from check-in rows; before the
  // challenges migration this resolves to an empty list.
  useEffect(() => {
    getMyChallengeBadges().then(setBadges).catch(() => setBadges([]));
  }, []);

  // My own counts are exact under the "follows read" policy. A failure
  // only hides the counts row; the profile itself stays usable.
  useEffect(() => {
    if (!profile) return;
    let cancelled = false;
    getFollowCounts(profile.id)
      .then((next) => { if (!cancelled) setCounts(next); })
      .catch(() => { if (!cancelled) setCounts(null); });
    return () => { cancelled = true; };
  }, [profile?.id]);

  async function handleUnsave(post: FeedPost) {
    setSavedError(null);
    setSavedPosts((prev) => (prev ?? []).filter((item) => item.id !== post.id));
    try {
      await toggleSave(post.id, true);
    } catch {
      setSavedPosts((prev) => [post, ...(prev ?? [])]);
      setSavedError(copy.feed.saveError);
    }
  }

  async function handleTogglePin(post: MyPost) {
    setPinError(null);
    const pinned = !!post.pinnedAt;
    const apply = (pinnedAt: string | null) => setPosts((prev) => (prev ?? []).map(
      (item) => (item.id === post.id ? { ...item, pinnedAt } : item)));
    apply(pinned ? null : new Date().toISOString());
    try {
      await togglePin(post.id, pinned);
    } catch (error) {
      apply(post.pinnedAt);
      const message = error instanceof Error ? error.message : '';
      setPinError(message === 'pin-limit'
        ? copy.feedTools.pinLimit
        : message === 'pin-unavailable'
          ? copy.feedTools.pinUnavailable
          : copy.feedTools.pinError);
    }
  }

  async function handleUnblock(member: BlockedMember) {
    await unblockMember(member.id);
    setBlocked((prev) => (prev ?? []).filter((m) => m.id !== member.id));
  }

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  function startEditing() {
    if (!profile) return;
    setForm(toForm(profile));
    setSaveError(null);
    setSavedNote(false);
    setEditing(true);
  }

  function toggleInterest(topic: string) {
    setForm((prev) => {
      if (!prev) return prev;
      const has = prev.interests.includes(topic);
      if (!has && prev.interests.length >= 10) return prev;
      const interests = has
        ? prev.interests.filter((t) => t !== topic)
        : [...prev.interests, topic];
      return {
        ...prev,
        interests,
        primaryInterest: normalizePrimaryInterest(prev.primaryInterest, interests),
      };
    });
  }

  async function handleSave() {
    if (!form || saving) return;
    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(form.username.trim())) {
      setSaveError(copy.profile.usernameInvalid);
      return;
    }
    setSaving(true); setSaveError(null);
    try {
      const updated = await updateMyProfile(form);
      setProfile(updated);
      // Pre-migration the featured pick cannot persist yet; say so
      // instead of silently dropping it.
      setPrimaryPreparing(!!form.primaryInterest && !updated.primaryInterest);
      setEditing(false);
      setSavedNote(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setSaveError(
        message === 'username-taken' ? copy.profile.usernameTaken
          : message === 'username-invalid' ? copy.profile.usernameInvalid
            : message === 'profile-missing' ? copy.profile.profileMissing
              : /fetch|network|load failed/i.test(message) ? copy.profile.saveNetworkError
              : copy.profile.saveError,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handlePhoto(file: File | undefined) {
    if (!file || uploading) return;
    setUploading(true); setPhotoError(null);
    try {
      const avatarUrl = await uploadAvatar(file);
      setProfile((prev) => (prev ? { ...prev, avatarUrl } : prev));
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setPhotoError(message === 'avatar-too-large' ? copy.profile.photoTooLarge : message === 'avatar-not-image' ? copy.profile.photoNotImage : copy.profile.photoError);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  if (loadFailed) {
    return (
      <section className="feed-error" role="alert">
        <p>{copy.profile.loadError}</p>
        <button type="button" onClick={() => void load()}>{copy.profile.retry}</button>
      </section>
    );
  }

  if (!profile) {
    return (
      <div className="feed-skeleton" role="status" aria-label={copy.profile.loading}>
        <div className="feed-skeleton-card">
          <div className="feed-skeleton-line short" />
          <div className="feed-skeleton-line" />
          <div className="feed-skeleton-line" />
        </div>
      </div>
    );
  }

  const initial = (profile.displayName || profile.username || 'M').slice(0, 1).toUpperCase();
  const visibilityLabel = profile.visibility === 'public'
    ? copy.profile.visibilityPublic
    : profile.visibility === 'followers'
      ? copy.profile.visibilityFollowers
      : copy.profile.visibilityPrivate;

  return (
    <section className="profile-screen">
      <header className="profile-head">
        {profile.avatarUrl
          ? <img className="profile-avatar" src={profile.avatarUrl} alt="" loading="lazy" decoding="async" />
          : <span className="profile-avatar profile-avatar-fallback" aria-hidden="true">{initial}</span>}
        <div className="profile-identity">
          <h2>{profile.displayName || profile.username}</h2>
          <p>@{profile.username}</p>
        </div>
        {!editing && (
          <button type="button" className="profile-edit-button" onClick={startEditing}>
            {copy.profile.edit}
          </button>
        )}
      </header>

      {counts && (
        <dl className="profile-counts">
          <div>
            <dd>
              <button
                type="button"
                className="profile-count-button"
                aria-pressed={followList === 'followers'}
                onClick={() => setFollowList(
                  followList === 'followers' ? null : 'followers')}
              >
                {counts.followerCount}
              </button>
            </dd>
            <dt>{copy.follow.followers}</dt>
          </div>
          <div>
            <dd>
              <button
                type="button"
                className="profile-count-button"
                aria-pressed={followList === 'following'}
                onClick={() => setFollowList(
                  followList === 'following' ? null : 'following')}
              >
                {counts.followingCount}
              </button>
            </dd>
            <dt>{copy.follow.followingLabel}</dt>
          </div>
        </dl>
      )}

      {!editing && followList && (
        <FollowListPanel
          userId={profile.id}
          kind={followList}
          onOpenMember={onOpenMember}
        />
      )}

      {!editing && (
        <ProfileCompletenessCard profile={profile} onEdit={startEditing} />
      )}
      {!editing && (
        <Suspense fallback={null}>
          <CompletenessDetailPanel profile={profile} onEdit={startEditing} />
        </Suspense>
      )}
      {primaryPreparing && !editing && (
        <p className="profile-saved" role="status">
          {copy.profileTools.primaryPreparing}
        </p>
      )}

      {!editing && <TrustPanel userId={profile.id} />}

      {savedNote && !editing && <p className="profile-saved" role="status">{copy.profile.saved}</p>}

      {editing && form ? (
        <form
          className="profile-form"
          onSubmit={(event) => { event.preventDefault(); void handleSave(); }}
        >
          <div className="profile-photo-row">
            <span className="feed-field-label">{copy.profile.photo}</span>
            <button
              type="button"
              className="feed-chip"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
            >
              {uploading ? copy.profile.uploadingPhoto : copy.profile.changePhoto}
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              aria-label={copy.profile.changePhoto}
              onChange={(event) => void handlePhoto(event.target.files?.[0])}
            />
          </div>
          {photoError && <p className="feed-compose-error" role="alert">{photoError}</p>}

          <label className="profile-field">
            <span>{copy.profile.displayName}</span>
            <input
              value={form.displayName}
              maxLength={60}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </label>

          <label className="profile-field">
            <span>{copy.profile.username}</span>
            <input
              value={form.username}
              maxLength={30}
              autoCapitalize="none"
              autoCorrect="off"
              onChange={(e) => setForm({ ...form, username: e.target.value })}
            />
            <small>{copy.profile.usernameHint}</small>
          </label>

          <label className="profile-field">
            <span>{copy.profile.bio}</span>
            <textarea
              value={form.bio}
              maxLength={300}
              rows={3}
              placeholder={copy.profile.bioPlaceholder}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </label>

          <label className="profile-field">
            <span>{copy.profile.city}</span>
            <input
              value={form.city}
              maxLength={60}
              placeholder={copy.profile.cityPlaceholder}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </label>

          <p className="feed-field-label">{copy.profile.language}</p>
          <div className="feed-visibility" role="group" aria-label={copy.profile.language}>
            {(['en', 'ko'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={form.language === value}
                className={form.language === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setForm({ ...form, language: value })}
              >
                {value === 'en' ? copy.profile.languageEn : copy.profile.languageKo}
              </button>
            ))}
          </div>

          <p className="feed-field-label">{copy.direction169.spokenLanguages}</p>
          <div className="feed-chips feed-topic-picker">
            {SPOKEN_LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                aria-pressed={form.interests.includes(lang)}
                className={form.interests.includes(lang) ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => toggleInterest(lang)}
              >
                {lang.replace('Speaks ', '')}
              </button>
            ))}
          </div>

          <p className="feed-field-label">{copy.profile.interests}</p>
          <div className="feed-chips feed-topic-picker">
            {POST_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                aria-pressed={form.interests.includes(topic)}
                className={form.interests.includes(topic) ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => toggleInterest(topic)}
              >
                {topicLabel(topic)}
              </button>
            ))}
          </div>

          <p className="feed-field-label">{copy.profileTools.primaryInterest}</p>
          <p className="feed-sample-note">{copy.profileTools.primaryInterestHint}</p>
          <div className="feed-chips feed-topic-picker" role="group"
            aria-label={copy.profileTools.primaryInterest}>
            <button
              type="button"
              aria-pressed={form.primaryInterest === null}
              className={form.primaryInterest === null ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setForm({ ...form, primaryInterest: null })}
            >
              {copy.profileTools.primaryNone}
            </button>
            {form.interests.map((topic) => (
              <button
                key={topic}
                type="button"
                aria-pressed={form.primaryInterest === topic}
                className={form.primaryInterest === topic ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setForm({ ...form, primaryInterest: topic })}
              >
                {topicLabel(topic)}
              </button>
            ))}
          </div>

          <p className="feed-field-label">{copy.profile.visibility}</p>
          <div className="feed-visibility" role="group" aria-label={copy.profile.visibility}>
            {(['public', 'followers', 'private'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={form.visibility === value}
                className={form.visibility === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setForm({ ...form, visibility: value })}
              >
                {value === 'public'
                  ? copy.profile.visibilityPublic
                  : value === 'followers'
                    ? copy.profile.visibilityFollowers
                    : copy.profile.visibilityPrivate}
              </button>
            ))}
          </div>

          {saveError && <p className="feed-compose-error" role="alert">{saveError}</p>}

          <div className="profile-form-actions">
            <button
              type="button"
              className="profile-cancel"
              disabled={saving}
              onClick={() => setEditing(false)}
            >
              {copy.profile.cancel}
            </button>
            <button type="submit" className="feed-publish" disabled={saving}>
              {saving ? copy.profile.saving : copy.profile.save}
            </button>
          </div>
        </form>
      ) : (
        <>
          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          <dl className="profile-facts">
            {profile.city && (
              <div><dt>{copy.profile.city}</dt><dd>{profile.city}</dd></div>
            )}
            <div>
              <dt>{copy.profile.language}</dt>
              <dd>{profile.language === 'ko' ? copy.profile.languageKo : copy.profile.languageEn}</dd>
            </div>
            {profile.interests.some(isSpokenLanguage) && (
              <div>
                <dt>{copy.direction169.spokenLanguages}</dt>
                <dd>{profile.interests.filter(isSpokenLanguage)
                  .map((l) => l.replace('Speaks ', '')).join(' · ')}</dd>
              </div>
            )}
            <div><dt>{copy.profile.visibility}</dt><dd>{visibilityLabel}</dd></div>
          </dl>
          <InterestChips
            interests={profile.interests}
            primaryInterest={profile.primaryInterest}
          />

          <InterestChangePanel
            interests={profile.interests}
            topicLabel={topicLabel}
          />

          <MyMenu />

          <h3 id="my-activity" className="profile-posts-title">
            {copy.myTools.activityTitle}
          </h3>
          <MyActivitySummary input={{
            postCount: postsFailed ? null : posts?.length ?? null,
            savedCount: savedFailed ? null : savedPosts?.length ?? null,
            badgeCount: badges?.length ?? null,
            followerCount: counts?.followerCount ?? null,
            followingCount: counts?.followingCount ?? null,
            blockedCount: blockedFailed ? null : blocked?.length ?? null,
          }} />

          <h3 className="profile-posts-title">{copy.challenges.badgesTitle}</h3>
          {badges === null ? (
            <p className="feed-empty" role="status">{copy.profile.loading}</p>
          ) : badges.length === 0 ? (
            <p className="feed-empty">{copy.challenges.badgesEmpty}</p>
          ) : (
            <ul className="challenge-badges">
              {badges.map((badge) => (
                <li key={badge.challengeId} className="challenge-badge-card">
                  <span aria-hidden="true">🏆</span>
                  <span>
                    <strong>{badge.title}</strong>
                    <small>
                      {topicLabel(badge.topic)}
                      {' · '}{copy.challenges.badgeDays.replace(
                        '{count}', String(badge.totalDays))}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <ChallengeReminderCard onOpenChallenge={onOpenChallenge} />

          <MySchedulePanel />

          <MemberRecommendPanel onOpenMember={onOpenMember} />

          <MyCommentsPanel />

          <Suspense fallback={null}>
            <MyCommentActivityPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyCommentReactionPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyCommentWeekPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyCommentMonthPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyCommentWeeklyTrendPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MchsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MmhsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MchhsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MghsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MnhsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MmshsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MfhsPanel />
          </Suspense>

          <ReviewCollectionPanel
            onOpenMeetup={(eventId, title) => onOpenRecent?.({
              kind: 'meetup', id: eventId, title, detail: '', viewedAt: '',
            })}
          />

          <RecentlyViewedPanel onOpenRecent={onOpenRecent} />

          <FollowingActivityPanel
            onOpenActivity={onOpenActivity}
            onOpenMember={onOpenMember}
          />

          <ProfileShareCard
            username={profile.username}
            displayName={profile.displayName}
            visibility={profile.visibility}
          />

          <GrowthPanel userId={profile.id} onOpenMember={onOpenMember} />

          <ActivityCalendarPanel />

          <AnnualReportPanel />

          <MyAttendancePanel />

          <Suspense fallback={null}>
            <AttendanceBoostPanel />
          </Suspense>

          <MyMediaPanels />

          <MyContributionPanel posts={posts} topicLabel={topicLabel} />

          <Suspense fallback={null}>
            <ContributionBadgesPanel posts={posts} />
          </Suspense>

          <Suspense fallback={null}>
            <MyPostReactionsPanel posts={posts} />
          </Suspense>

          <Suspense fallback={null}>
            <MyGroupActivityPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyGroupMeetupsPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyFollowingActivityPanel onOpenMember={onOpenMember} />
          </Suspense>

          <Suspense fallback={null}>
            <MyInterestActivityPanel
              interests={profile.interests}
              posts={posts}
              topicLabel={topicLabel}
            />
          </Suspense>

          <Suspense fallback={null}>
            <MyPostTopicsPanel posts={posts} topicLabel={topicLabel} />
          </Suspense>

          <Suspense fallback={null}>
            <MphsPanel posts={posts} />
          </Suspense>

          <Suspense fallback={null}>
            <MyFollowerWeekPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyFollowerMonthPanel />
          </Suspense>

          <Suspense fallback={null}>
            <FwtPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyMeetupWeekPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyMeetupWeeklyTrendPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyPostMonthPanel posts={posts} topicLabel={topicLabel} />
          </Suspense>

          <Suspense fallback={null}>
            <MyPostWeeklyTrendPanel
              posts={posts} topicLabel={topicLabel} />
          </Suspense>

          <Suspense fallback={null}>
            <MyMeetupMonthPanel />
          </Suspense>

          <Suspense fallback={null}>
            <MyChallengeMonthPanel topicLabel={topicLabel} />
          </Suspense>

          <Suspense fallback={null}>
            <McwPanel topicLabel={topicLabel} />
          </Suspense>

          <Suspense fallback={null}>
            <MyGroupMonthPanel topicLabel={topicLabel} />
          </Suspense>

          <Suspense fallback={null}>
            <MgwPanel topicLabel={topicLabel} />
          </Suspense>

          <h3 className="profile-posts-title">{copy.profile.myPosts}</h3>
          <div className="feed-chips" role="tablist" aria-label={copy.profile.myPosts}>
            {(['posts', 'photos'] as const).map((t) => (
              <button key={t} type="button" role="tab" aria-selected={postsTab === t}
                className={postsTab === t ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setPostsTab(t)}>
                {t === 'posts' ? copy.profile.postsTab : copy.profile.photosTab}
              </button>
            ))}
          </div>
          {pinError && <p className="feed-compose-error" role="alert">{pinError}</p>}
          {postsFailed ? (
            <p className="feed-empty">{copy.profile.postsError}</p>
          ) : posts === null ? (
            <p className="feed-empty" role="status">{copy.profile.loading}</p>
          ) : posts.length === 0 ? (
            <p className="feed-empty">{copy.profile.noPosts}</p>
          ) : postsTab === 'photos' ? (
            sortProfilePosts(posts).flatMap((post) => post.imageUrls).length === 0 ? (
              <p className="feed-empty">{copy.profile.noPhotos}</p>
            ) : (
              <div className="profile-photo-grid">
                {sortProfilePosts(posts).flatMap((post) => post.imageUrls.map((url, i) => (
                  <img key={`${post.id}-${i}`} src={url} alt="" loading="lazy" decoding="async" />
                )))}
              </div>
            )
          ) : (
            <div className="feed-list">
              {sortProfilePosts(posts).map((post) => (
                <article key={post.id} className="feed-card">
                  <header className="feed-card-head">
                    <span className="feed-author">
                      <span>{relativeTime(post.createdAt, locale)}</span>
                    </span>
                    {post.pinnedAt && (
                      <span className="feed-pinned-badge">{copy.feedTools.pinnedBadge}</span>
                    )}
                    <button type="button" className="feed-pin-button"
                      aria-pressed={!!post.pinnedAt}
                      onClick={() => void handleTogglePin(post)}>
                      {post.pinnedAt ? copy.feedTools.unpin : copy.feedTools.pin}
                    </button>
                  </header>
                  {post.imageUrls.length > 0 && (
                    <div className={post.imageUrls.length > 1 ? 'feed-gallery is-multi' : 'feed-gallery'}>
                      {post.imageUrls.map((url, index) => (
                        <img key={`${url}-${index}`} className="feed-photo" src={url} alt="" loading="lazy" decoding="async" />
                      ))}
                      {post.imageUrls.length > 1 && (
                        <span className="feed-gallery-count">{post.imageUrls.length}</span>
                      )}
                    </div>
                  )}
                  <p className="feed-body">{post.body}</p>
                  {post.topics.length > 0 && (
                    <ul className="feed-topics">
                      {post.topics.map((t) => <li key={t}>{topicLabel(t)}</li>)}
                    </ul>
                  )}
                  <footer className="feed-meta">
                    <span aria-label={copy.feed.likes}>♡ {post.likeCount}</span>
                    <span aria-label={copy.feed.comments}>💬 {post.commentCount}</span>
                  </footer>
                </article>
              ))}
            </div>
          )}

          <h3 className="profile-posts-title">{copy.profile.savedPosts}</h3>
          {savedError && <p className="feed-compose-error" role="alert">{savedError}</p>}
          {savedFailed ? (
            <p className="feed-empty">{copy.profile.savedPostsError}</p>
          ) : savedPosts === null ? (
            <p className="feed-empty" role="status">{copy.profile.loading}</p>
          ) : savedPosts.length === 0 ? (
            <p className="feed-empty">{copy.profile.noSavedPosts}</p>
          ) : (
            <>
            <Suspense fallback={null}>
              <SavedWeeklyPanel
                posts={savedPosts}
                topicLabel={topicLabel}
              />
            </Suspense>
            <Suspense fallback={null}>
              <SavedTopicsPanel
                posts={savedPosts}
                topicLabel={topicLabel}
                onOpenPost={onOpenSavedPost}
              />
            </Suspense>
            <SavedCollectionsPanel
              posts={savedPosts}
              onUnsave={(post) => void handleUnsave(post)}
              onOpenPost={onOpenSavedPost}
            />
            </>
          )}

          <h3 id="my-settings" className="profile-posts-title">
            {copy.myTools.settingsTitle}
          </h3>
          <p className="feed-sample-note">{copy.myTools.settingsNote}</p>
          <div className="my-settings-list">
            <button type="button" className="my-settings-row" onClick={startEditing}>
              <span>
                <strong>{copy.myTools.settingsEditProfile}</strong>
                <small>{copy.myTools.settingsEditHint}</small>
              </span>
              <span aria-hidden="true">›</span>
            </button>
            {onOpenNotifications && (
              <button type="button" className="my-settings-row"
                onClick={onOpenNotifications}>
                <span>
                  <strong>{copy.myTools.settingsNotifications}</strong>
                  <small>{copy.myTools.settingsNotificationsHint}</small>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            )}
          </div>
          <ThemeSettingsPanel />
          <KeyboardSettingsPanel />

          <SafetyPanel
            blocked={blocked}
            blockedFailed={blockedFailed}
            onUnblock={handleUnblock}
          />

          <DataRightsSection />
          <BackupGuidePanel />
          <AccountSecurityPanel visibility={profile.visibility} />

          {onLogout && (
            <button type="button" className="profile-logout" onClick={onLogout}>
              {copy.header.logout}
            </button>
          )}
          <DeleteAccountSection username={profile.username} />

          <h3 id="my-help" className="profile-posts-title">
            {copy.myTools.helpTitle}
          </h3>
          <HelpSupportSection />

          <h3 className="profile-posts-title">{copy.profile.policyTitle}</h3>
          <p className="profile-policy-links">
            <a href={`${import.meta.env.BASE_URL}terms.html`} target="_blank" rel="noreferrer">{copy.profile.policyTerms}</a>
            {' · '}
            <a href={`${import.meta.env.BASE_URL}privacy.html`} target="_blank" rel="noreferrer">{copy.profile.policyPrivacy}</a>
            {' · '}
            <a href={`${import.meta.env.BASE_URL}community-policy.html`} target="_blank" rel="noreferrer">{copy.profile.policyCommunity}</a>
          </p>

        </>
      )}
    </section>
  );
}
