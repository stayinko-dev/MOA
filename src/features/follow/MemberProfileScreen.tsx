import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  followMember, getMemberProfile, unfollowMember,
  type FollowStatus, type MemberProfileResult,
} from './followApi';
import { blockMember, unblockMember } from '../safety/safetyApi';
import { AchievementsList } from '../social/GrowthPanel';
import { TrustPanel } from '../trust/TrustPanel';
import { formatDate, formatDateTime, relativeTime } from '../../lib/datetime';
import { FollowListPanel, InterestChips } from '../profile/ProfileTools';
import type { MemberActivityTab } from '../profile/profileUnit';
import { ReportDialog } from '../safety/ReportDialog';
import {
  buildProfileLink, fillProfileShareText, isShareableUsername,
} from '../batch/batch4Tools';
import { profileActions } from '../batch/batch11Tools';
import { shareLink } from '../social/socialApi';


/**
 * Another member's profile: photo, name, username, bio, interests, counts,
 * follow/unfollow, and their posts. A profile hidden by RLS (private,
 * followers-only, or a block in either direction) renders a neutral
 * unavailable state; if I blocked them, unblocking is offered instead.
 */
export function MemberProfileScreen({ userId, onBack, onFollowChange, onBlocked, onMessage, onOpenMember }: {
  userId: string;
  onBack: () => void;
  /** Open another member from the follower/following list. */
  onOpenMember?: (userId: string) => void;
  /** Start a 1:1 conversation with this member. */
  onMessage?: (userId: string) => void;
  /** Fired after a follow/unfollow lands, so the feed filter can refresh. */
  onFollowChange?: () => void;
  /** Fired after blocking, so the feed can drop their posts. */
  onBlocked?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const [result, setResult] = useState<MemberProfileResult | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [followList, setFollowList] = useState<'followers' | 'following' | null>(null);
  const [activityTab, setActivityTab] = useState<MemberActivityTab>('posts');
  // Batch unit 11: profile share / report / block confirm.
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockConfirm, setBlockConfirm] = useState(false);

  const load = useCallback(async () => {
    setResult(null); setLoadFailed(false); setActionError(null);
    try {
      setResult(await getMemberProfile(userId));
    } catch {
      setLoadFailed(true);
    }
  }, [userId]);

  useEffect(() => { void load(); }, [load]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  async function handleToggleFollow() {
    if (!result?.profile || result.isMe || followBusy) return;
    const previous = result.followStatus;
    const next: FollowStatus = previous === 'none'
      ? (result.profile.visibility === 'private' ? 'pending' : 'active')
      : 'none';
    setFollowBusy(true); setActionError(null);
    // Optimistic, rolled back on failure like feed likes.
    setResult((prev) => (prev ? {
      ...prev,
      followStatus: next,
      followerCount: prev.followerCount === null ? null
        : Math.max(0, prev.followerCount
          + (next === 'active' ? 1 : 0) - (previous === 'active' ? 1 : 0)),
    } : prev));
    try {
      if (previous === 'none') {
        await followMember(userId, result.profile.visibility);
      } else {
        await unfollowMember(userId);
      }
      onFollowChange?.();
    } catch (error) {
      setResult((prev) => (prev ? {
        ...prev,
        followStatus: previous,
        followerCount: prev.followerCount === null ? null
          : Math.max(0, prev.followerCount
            + (previous === 'active' ? 1 : 0) - (next === 'active' ? 1 : 0)),
      } : prev));
      setActionError(
        error instanceof Error && error.message === 'blocked'
          ? copy.follow.blockedFollowError
          : copy.follow.followError,
      );
    } finally {
      setFollowBusy(false);
    }
  }

  async function handleShareProfile() {
    if (!result?.profile) return;
    const link = buildProfileLink(window.location.href, result.profile.username);
    if (!link) {
      setShareNote(copy.batch11Tools.profileShareError);
      return;
    }
    setShareNote(null);
    try {
      const outcome = await shareLink({
        title: copy.brand,
        text: fillProfileShareText(copy.batch4Tools.shareText, {
          name: result.profile.displayName,
          username: result.profile.username,
          link,
        }),
        url: link,
      });
      if (outcome === 'copied') {
        setShareNote(copy.batch11Tools.profileShareCopied);
      }
    } catch {
      setShareNote(copy.batch11Tools.profileShareError);
    }
  }

  async function handleBlock() {
    if (followBusy) return;
    setBlockConfirm(false);
    setFollowBusy(true); setActionError(null);
    try {
      await blockMember(userId);
      onBlocked?.(userId);
      onFollowChange?.();
      await load();
    } catch {
      setActionError(copy.safety.blockError);
    } finally {
      setFollowBusy(false);
    }
  }

  async function handleUnblock() {
    if (followBusy) return;
    setFollowBusy(true); setActionError(null);
    try {
      await unblockMember(userId);
      await load();
    } catch {
      setActionError(copy.safety.unblockError);
    } finally {
      setFollowBusy(false);
    }
  }

  const backButton = (
    <button type="button" className="feed-back" onClick={onBack}>
      <span aria-hidden="true">‹</span> {copy.feed.back}
    </button>
  );

  if (loadFailed) {
    return (
      <section className="member-screen">
        {backButton}
        <section className="feed-error" role="alert">
          <p>{copy.follow.loadError}</p>
          <button type="button" onClick={() => void load()}>{copy.feed.retry}</button>
        </section>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="member-screen">
        {backButton}
        <div className="feed-skeleton" role="status" aria-label={copy.follow.loading}>
          <div className="feed-skeleton-card">
            <div className="feed-skeleton-line short" />
            <div className="feed-skeleton-line" />
            <div className="feed-skeleton-line" />
          </div>
        </div>
      </section>
    );
  }

  if (!result.profile) {
    return (
      <section className="member-screen">
        {backButton}
        <section className="member-unavailable">
          <h2>{copy.follow.unavailableTitle}</h2>
          <p>{result.blockedByMe ? copy.follow.blockedNote : copy.follow.unavailableBody}</p>
          {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
          {result.blockedByMe && (
            <button type="button" className="feed-chip" disabled={followBusy}
              onClick={() => void handleUnblock()}>
              {copy.safety.unblock}
            </button>
          )}
        </section>
      </section>
    );
  }

  const { profile } = result;
  const initial = (profile.displayName || profile.username || 'M').slice(0, 1).toUpperCase();
  const followLabel = result.followStatus === 'active'
    ? copy.follow.following
    : result.followStatus === 'pending'
      ? copy.follow.requested
      : copy.follow.follow;

  return (
    <section className="member-screen profile-screen">
      {backButton}
      <header className="profile-head">
        {profile.avatarUrl
          ? <img className="profile-avatar" src={profile.avatarUrl} alt="" loading="lazy" decoding="async" />
          : <span className="profile-avatar profile-avatar-fallback" aria-hidden="true">{initial}</span>}
        <div className="profile-identity">
          <h2>{profile.displayName || profile.username}</h2>
          <p>@{profile.username}</p>
        </div>
        {!result.isMe && (
          <button
            type="button"
            className={result.followStatus === 'none' ? 'follow-button' : 'follow-button is-following'}
            aria-pressed={result.followStatus !== 'none'}
            disabled={followBusy}
            onClick={() => void handleToggleFollow()}
          >
            {followBusy ? copy.follow.working : followLabel}
          </button>
        )}
      </header>

      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {profile.bio && <p className="profile-bio">{profile.bio}</p>}
      {profile.city && (
        <dl className="profile-facts">
          <div><dt>{copy.profile.city}</dt><dd>{profile.city}</dd></div>
        </dl>
      )}
      <InterestChips
        interests={profile.interests}
        primaryInterest={profile.primaryInterest}
      />

      <dl className="profile-counts">
        <div>
          <dd>
{result.followerCount === null ? (
              <span className="profile-count-preparing">{copy.follow.countsPreparing}</span>
            ) : (
              <button
                type="button"
                className="profile-count-button"
                aria-pressed={followList === 'followers'}
                onClick={() => setFollowList(
                  followList === 'followers' ? null : 'followers')}
              >
                {result.followerCount}
              </button>
            )}
          </dd>
          <dt>{copy.follow.followers}</dt>
        </div>
        <div>
          <dd>
{result.followingCount === null ? (
              <span className="profile-count-preparing">{copy.follow.countsPreparing}</span>
            ) : (
              <button
                type="button"
                className="profile-count-button"
                aria-pressed={followList === 'following'}
                onClick={() => setFollowList(
                  followList === 'following' ? null : 'following')}
              >
                {result.followingCount}
              </button>
            )}
          </dd>
          <dt>{copy.follow.followingLabel}</dt>
        </div>
      </dl>

      {followList && result.followerCount !== null && (
        <FollowListPanel userId={userId} kind={followList} onOpenMember={onOpenMember} />
      )}

      {(() => {
        const actions = profileActions({
          isMe: result.isMe,
          shareableUsername: isShareableUsername(profile.username),
          hasMessageHandler: Boolean(onMessage),
        });
        return (
          <>
            <p className="member-actions">
              {actions.canMessage && (
                <button type="button" className="feed-chip is-on"
                  onClick={() => onMessage?.(userId)}>
                  {copy.social.messageButton}
                </button>
              )}
              {actions.canShare && (
                <button type="button" className="feed-chip"
                  onClick={() => void handleShareProfile()}>
                  {copy.batch11Tools.profileShare}
                </button>
              )}
              {actions.canReport && (
                <button type="button" className="safety-action"
                  onClick={() => setReportOpen(true)}>
                  {copy.safety.reportProfile}
                </button>
              )}
              {actions.canBlock && !blockConfirm && (
                <button type="button" className="safety-action"
                  disabled={followBusy}
                  onClick={() => setBlockConfirm(true)}>
                  {copy.safety.block}
                </button>
              )}
            </p>
            {shareNote && (
              <p className="feed-sample-note" role="status">{shareNote}</p>
            )}
            {actions.canBlock && blockConfirm && (
              <section className="member-block-confirm" role="alert">
                <p>{copy.batch11Tools.profileBlockConfirm}</p>
                <p className="member-actions">
                  <button type="button" className="safety-action"
                    disabled={followBusy}
                    onClick={() => void handleBlock()}>
                    {copy.batch11Tools.profileBlockConfirmAction}
                  </button>
                  <button type="button" className="feed-chip"
                    disabled={followBusy}
                    onClick={() => setBlockConfirm(false)}>
                    {copy.safety.cancel}
                  </button>
                </p>
              </section>
            )}
            {reportOpen && actions.canReport && (
              <ReportDialog
                target={{
                  targetType: 'profile',
                  targetId: userId,
                  snapshot: {
                    username: profile.username,
                    displayName: profile.displayName,
                  },
                }}
                onClose={() => setReportOpen(false)}
              />
            )}
          </>
        );
      })()}

      <TrustPanel userId={userId} />

      <AchievementsList userId={userId} />

      <h3 className="profile-posts-title">{copy.profileTools.activityTitle}</h3>
      <div className="feed-chips" role="tablist" aria-label={copy.profileTools.activityTitle}>
        {([
          ['posts', copy.profileTools.activityPosts],
          ['meetups', copy.profileTools.activityMeetups],
          ['challenges', copy.profileTools.activityChallenges],
        ] as [MemberActivityTab, string][]).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activityTab === tab}
            className={activityTab === tab ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setActivityTab(tab)}
          >
            {label}
          </button>
        ))}
      </div>

      {activityTab === 'meetups' ? (
        result.activityFailed ? (
          <p className="feed-empty">{copy.profileTools.activityError}</p>
        ) : result.meetups.length === 0 ? (
          <p className="feed-empty">{copy.profileTools.activityMeetupsEmpty}</p>
        ) : (
          <ul className="profile-activity-rows">
            {result.meetups.map((meetup) => (
              <li key={meetup.id} className="profile-activity-row">
                <span>
                  <strong>{meetup.title}</strong>
                  <span>
                    {formatDateTime(meetup.startsAt, locale)}
                    {meetup.location ? ` · ${meetup.location}` : ''}
                  </span>
                </span>
                <span className="profile-follow-state">
                  {meetup.role === 'host'
                    ? copy.profileTools.roleHost
                    : meetup.role === 'waitlisted'
                      ? copy.profileTools.roleWaitlisted
                      : copy.profileTools.roleGoing}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : activityTab === 'challenges' ? (
        result.activityFailed ? (
          <p className="feed-empty">{copy.profileTools.activityError}</p>
        ) : result.challenges.length === 0 ? (
          <p className="feed-empty">{copy.profileTools.activityChallengesEmpty}</p>
        ) : (
          <ul className="profile-activity-rows">
            {result.challenges.map((challenge) => (
              <li key={challenge.id} className="profile-activity-row">
                <span>
                  <strong>{challenge.title}</strong>
                  <span>
                    {topicLabel(challenge.topic)}
                    {' · '}{formatDate(challenge.startsOn, locale)}
                    {' – '}{formatDate(challenge.endsOn, locale)}
                  </span>
                </span>
                <span className="profile-follow-state">
                  {challenge.role === 'creator'
                    ? copy.profileTools.roleCreator
                    : copy.profileTools.roleParticipant}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : result.postsFailed ? (
        <p className="feed-empty">{copy.follow.postsError}</p>
      ) : result.posts.length === 0 ? (
        <p className="feed-empty">{copy.follow.noMemberPosts}</p>
      ) : (
        <div className="feed-list">
          {result.posts.map((post) => (
            <article key={post.id} className="feed-card">
              <header className="feed-card-head">
                <span className="feed-author">
                  <span>{relativeTime(post.createdAt, locale)}</span>
                </span>
                {post.pinnedAt && (
                  <span className="feed-pinned-badge">{copy.feedTools.pinnedBadge}</span>
                )}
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
    </section>
  );
}
