import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getFollowList, type FollowListEntry } from '../follow/followApi';
import {
  orderedInterests, profileCompleteness,
  type CompletenessKey, type ProfileCompletenessInput,
} from './profileUnit';

/** Interest chips with the featured interest first and badged. */
export function InterestChips({ interests, primaryInterest }: {
  interests: string[];
  primaryInterest: string | null;
}) {
  const { copy } = useLocale();
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const ordered = orderedInterests(interests, primaryInterest);
  if (ordered.length === 0) return null;
  return (
    <ul className="feed-topics profile-interests">
      {ordered.map((topic) => (
        <li
          key={topic}
          className={topic === primaryInterest ? 'profile-interest-primary' : undefined}
        >
          {topicLabel(topic)}
          {topic === primaryInterest && (
            <span className="profile-primary-badge">
              {copy.profileTools.primaryBadge}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Completeness meter for my own profile. Missing items are buttons
 * into the editor; a complete profile shows one quiet line instead.
 */
export function ProfileCompletenessCard({ profile, onEdit }: {
  profile: ProfileCompletenessInput;
  onEdit: () => void;
}) {
  const { copy } = useLocale();
  const result = profileCompleteness(profile);
  const missingLabel: Record<CompletenessKey, string> = {
    photo: copy.profileTools.missingPhoto,
    displayName: copy.profileTools.missingDisplayName,
    bio: copy.profileTools.missingBio,
    city: copy.profileTools.missingCity,
    interests: copy.profileTools.missingInterests,
    primaryInterest: copy.profileTools.missingPrimaryInterest,
  };
  return (
    <section className="profile-completeness" aria-label={copy.profileTools.completenessTitle}>
      <div className="profile-completeness-head">
        <h3>{copy.profileTools.completenessTitle}</h3>
        <span>
          {copy.profileTools.completenessLine.replace(
            '{percent}', String(result.percent))}
        </span>
      </div>
      <div
        className="profile-completeness-bar"
        role="progressbar"
        aria-valuenow={result.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={copy.profileTools.completenessTitle}
      >
        <span style={{ width: `${result.percent}%` }} />
      </div>
      {result.complete ? (
        <p className="feed-sample-note">{copy.profileTools.completenessDone}</p>
      ) : (
        <>
          <p className="feed-sample-note">{copy.profileTools.completenessHint}</p>
          <div className="feed-chips">
            {result.missing.map((key) => (
              <button key={key} type="button" className="feed-chip" onClick={onEdit}>
                {missingLabel[key]}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Follower/following list panel. Rows open that member's profile when
 * the parent provides a handler; without one they stay plain rows.
 */
export function FollowListPanel({ userId, kind, onOpenMember }: {
  userId: string;
  kind: 'followers' | 'following';
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const [entries, setEntries] = useState<FollowListEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  useEffect(() => {
    let cancelled = false;
    setEntries(null); setFailed(false);
    getFollowList(userId, kind)
      .then((next) => { if (!cancelled) setEntries(next); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [userId, kind]);

  return (
    <section className="profile-follow-list">
      <h3 className="profile-posts-title">
        {kind === 'followers'
          ? copy.profileTools.followersTitle
          : copy.profileTools.followingTitle}
      </h3>
      {failed ? (
        <p className="feed-empty" role="alert">{copy.profileTools.followListError}</p>
      ) : entries === null ? (
        <p className="feed-empty" role="status">{copy.profileTools.followListLoading}</p>
      ) : entries.length === 0 ? (
        <p className="feed-empty">{copy.profileTools.followListEmpty}</p>
      ) : (
        <ul className="profile-follow-rows">
          {entries.map((entry) => {
            const initial = (entry.displayName || entry.username || 'M')
              .slice(0, 1).toUpperCase();
            const body = (
              <>
                {entry.avatarUrl
                  ? <img className="profile-follow-avatar" src={entry.avatarUrl} alt="" loading="lazy" decoding="async" />
                  : (
                    <span className="profile-follow-avatar profile-avatar-fallback" aria-hidden="true">
                      {initial}
                    </span>
                  )}
                <span className="profile-follow-identity">
                  <strong>{entry.displayName || entry.username}</strong>
                  <span>
                    @{entry.username}
                    {entry.primaryInterest
                      ? ` · ${topicLabel(entry.primaryInterest)}`
                      : ''}
                  </span>
                </span>
                {!entry.isMe && entry.following && (
                  <span className="profile-follow-state">{copy.follow.following}</span>
                )}
              </>
            );
            return (
              <li key={entry.id}>
                {onOpenMember && !entry.isMe ? (
                  <button
                    type="button"
                    className="profile-follow-row"
                    onClick={() => onOpenMember(entry.id)}
                  >
                    {body}
                  </button>
                ) : (
                  <span className="profile-follow-row">{body}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
