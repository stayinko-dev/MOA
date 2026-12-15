import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getAchievements, getCommunityInviteLink, getMyInvite,
  getRecommendations, shareLink,
  type Achievement, type MyInvite, type Recommendations,
} from './socialApi';

/**
 * Growth surfaces on the profile: friend invite link + referral count,
 * rule-based achievements, and interest-overlap recommendations.
 * Before the social-growth migration the invite section shows its
 * "opens after the update" note; achievements/recommendations only
 * read existing tables, so they work either way.
 */
export function GrowthPanel({ userId, onOpenMember }: {
  userId: string;
  onOpenMember?: (userId: string) => void;
}) {
  return (
    <>
      <InvitePanel />
      <AchievementsList userId={userId} />
      <RecommendationsPanel onOpenMember={onOpenMember} />
    </>
  );
}

function InvitePanel() {
  const { copy } = useLocale();
  const s = copy.social;
  const [invite, setInvite] = useState<MyInvite | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getMyInvite().then(setInvite).catch(() => setFailed(true));
  }, []);

  async function handleShare() {
    if (!invite?.link) return;
    setNote(null);
    try {
      const how = await shareLink({
        title: copy.brand, text: s.inviteBody, url: invite.link,
      });
      if (how === 'copied') setNote(s.linkCopied);
    } catch {
      setNote(s.shareError);
    }
  }

  async function handleCopy() {
    if (!invite?.link) return;
    setNote(null);
    try {
      await navigator.clipboard.writeText(invite.link);
      setNote(s.linkCopied);
    } catch {
      setNote(s.shareError);
    }
  }

  return (
    <section className="growth-section">
      <h3 className="profile-posts-title">{s.inviteTitle}</h3>
      <p className="feed-sample-note">{s.inviteBody}</p>
      {failed ? (
        <p className="feed-empty">{s.inviteUnavailable}</p>
      ) : invite === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : !invite.available || !invite.link ? (
        <p className="feed-empty">{s.inviteUnavailable}</p>
      ) : (
        <>
          <dl className="profile-facts">
            <div><dt>{s.inviteCode}</dt><dd>{invite.code}</dd></div>
            {invite.invitedCount !== null && (
              <div>
                <dt>{s.inviteTitle}</dt>
                <dd>{s.invitedCount.replace('{count}', String(invite.invitedCount))}</dd>
              </div>
            )}
          </dl>
          <label className="profile-field">
            <span>{s.inviteLink}</span>
            <input value={invite.link} readOnly
              onFocus={(event) => event.target.select()} />
          </label>
          <div className="growth-actions">
            <button type="button" className="feed-chip"
              onClick={() => void handleCopy()}>
              {s.copyLink}
            </button>
            <button type="button" className="feed-chip is-on"
              onClick={() => void handleShare()}>
              {s.shareInvite}
            </button>
          </div>
          {note && <p className="profile-saved" role="status">{note}</p>}
        </>
      )}
    </section>
  );
}

/** Achievements for a member (own profile and member profiles). */
export function AchievementsList({ userId }: { userId: string }) {
  const { copy } = useLocale();
  const s = copy.social;
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAchievements(userId)
      .then((list) => { if (!cancelled) setAchievements(list); })
      .catch(() => { if (!cancelled) setAchievements([]); });
    return () => { cancelled = true; };
  }, [userId]);

  return (
    <section className="growth-section">
      <h3 className="profile-posts-title">{s.achievementsTitle}</h3>
      {achievements === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : achievements.length === 0 ? (
        <p className="feed-empty">{s.achievementsEmpty}</p>
      ) : (
        <ul className="challenge-badges">
          {achievements.map((achievement) => (
            <li
              key={achievement.id}
              className={achievement.earned
                ? 'challenge-badge-card'
                : 'challenge-badge-card is-locked'}
            >
              <span aria-hidden="true">{achievement.earned ? '🏆' : '☆'}</span>
              <span>
                <strong>{s.achievements[achievement.id]}</strong>
                <small>
                  {achievement.earned
                    ? s.achievementEarned
                    : s.achievementProgress
                      .replace('{current}', String(achievement.current))
                      .replace('{target}', String(achievement.target))}
                </small>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecommendationsPanel({ onOpenMember }: {
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const s = copy.social;
  const [result, setResult] = useState<Recommendations | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getRecommendations()
      .then((next) => { if (!cancelled) setResult(next); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  return (
    <section className="growth-section">
      <h3 className="profile-posts-title">{s.recommendationsTitle}</h3>
      <p className="feed-sample-note">{s.recommendationsNote}</p>
      {failed ? (
        <p className="feed-empty">{s.recommendationsEmpty}</p>
      ) : result === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : !result.hasInterests ? (
        <p className="feed-empty">{s.recommendationsNoInterests}</p>
      ) : result.members.length === 0 && result.communities.length === 0 ? (
        <p className="feed-empty">{s.recommendationsEmpty}</p>
      ) : (
        <>
          {result.members.length > 0 && (
            <>
              <h4 className="growth-subtitle">{s.recommendedMembers}</h4>
              <ul className="conversation-list">
                {result.members.map((member) => (
                  <li key={member.id}>
                    <button
                      type="button"
                      className="conversation-row"
                      onClick={() => onOpenMember?.(member.id)}
                    >
                      {member.avatarUrl
                        ? <img className="feed-avatar conversation-avatar" src={member.avatarUrl} alt="" />
                        : (
                          <span className="feed-avatar conversation-avatar" aria-hidden="true">
                            {(member.displayName || 'M').slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      <span className="conversation-main">
                        <strong>{member.displayName} <span className="conversation-kind">@{member.username}</span></strong>
                        <span>
                          {s.sharedInterests
                            .replace('{count}', String(member.sharedInterests.length))
                            .replace('{topics}', member.sharedInterests.map(topicLabel).join(' · '))}
                          {member.sameCity && member.city
                            ? ` · ${s.sameCity} (${member.city})` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.communities.length > 0 && (
            <>
              <h4 className="growth-subtitle">{s.recommendedCommunities}</h4>
              <ul className="conversation-list">
                {result.communities.map((community) => (
                  <li key={community.id} className="conversation-row is-static">
                    {community.coverUrl
                      ? <img className="feed-avatar conversation-avatar" src={community.coverUrl} alt="" />
                      : (
                        <span className="feed-avatar conversation-avatar" aria-hidden="true">
                          {(community.name || 'M').slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    <span className="conversation-main">
                      <strong>{community.name} <span className="conversation-kind">{topicLabel(community.topic)}</span></strong>
                      <span className="home-card-reason">
                        {s.communityReason.replace('{topic}', topicLabel(community.topic))}
                      </span>
                      {community.description && <span>{community.description}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Share an invite link into one community (meetup detail). The link
 * carries my referral code; after signup the invitee joins under the
 * community's existing join policy.
 */
export function CommunityInviteButton({ communityId, communityName }: {
  communityId: string;
  communityName: string;
}) {
  const { copy } = useLocale();
  const s = copy.social;
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleShare() {
    if (busy) return;
    setBusy(true); setNote(null);
    try {
      const url = await getCommunityInviteLink(communityId);
      const how = await shareLink({
        title: communityName, text: s.inviteBody, url,
      });
      if (how === 'copied') setNote(s.linkCopied);
    } catch (error) {
      setNote(
        error instanceof Error && error.message === 'social-unavailable'
          ? s.inviteUnavailable
          : s.shareError,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="feed-chip" disabled={busy}
        onClick={() => void handleShare()}>
        {s.communityInvite}
      </button>
      {note && <p className="profile-saved" role="status">{note}</p>}
    </>
  );
}
