import { Suspense, lazy, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate } from '../../lib/datetime';
import {
  fillInviteShareText, getAchievements, getInviteLink, getMyInvite,
  getRecommendations, shareLink,
  type Achievement, type InviteShareDetails, type InviteShareKind,
  type MyInvite, type Recommendations,
} from './socialApi';
import {
  SEEN_ACHIEVEMENTS_KEY, diffCelebration, groupAchievements,
  parseSeenAchievements, serializeSeenAchievements, summarizeLevel,
} from './achievementTools';
const FollowReasonChips = lazy(() => import('../batch/Batch44Panels')
  .then((m) => ({ default: m.FollowReasonChips })));
import { InvitePerformanceCard } from '../batch/Batch19Panels';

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
      <AchievementsList userId={userId} celebrate />
      <RecommendationsPanel onOpenMember={onOpenMember} />
    </>
  );
}

function InvitePanel() {
  const { copy, locale } = useLocale();
  const s = copy.social;
  const t = copy.inviteTools;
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
        title: copy.brand, text: t.shareFriend, url: invite.link,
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
          {invite.history !== null && (
            <InvitePerformanceCard history={invite.history} />
          )}
          <h4 className="growth-subtitle">{t.historyTitle}</h4>
          {invite.history === null ? (
            <p className="feed-empty">{t.historyUnavailable}</p>
          ) : invite.history.total === 0 ? (
            <p className="feed-empty">{t.historyEmpty}</p>
          ) : (
            <>
              <dl className="profile-facts invite-history-facts">
                <div><dt>{t.historyTotal}</dt><dd>{invite.history.total}</dd></div>
                <div><dt>{t.history7d}</dt><dd>{invite.history.last7d}</dd></div>
                <div><dt>{t.history30d}</dt><dd>{invite.history.last30d}</dd></div>
                <div>
                  <dt>{t.historyCommunity}</dt>
                  <dd>{invite.history.communityLinked}</dd>
                </div>
                <div><dt>{t.historyFriend}</dt><dd>{invite.history.friendOnly}</dd></div>
              </dl>
              {invite.historyTruncated && (
                <p className="feed-sample-note">{t.historyTruncated}</p>
              )}
              {invite.recent.length > 0 && (
                <>
                  <h4 className="growth-subtitle">{t.recentTitle}</h4>
                  <ul className="conversation-list">
                    {invite.recent.map((entry) => (
                      <li key={entry.userId} className="conversation-row is-static">
                        {entry.avatarUrl
                          ? <img className="feed-avatar conversation-avatar" src={entry.avatarUrl} alt="" loading="lazy" decoding="async" />
                          : (
                            <span className="feed-avatar conversation-avatar" aria-hidden="true">
                              {(entry.displayName || entry.username || 'M').slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        <span className="conversation-main">
                          <strong>
                            {entry.displayName || entry.username || 'MOAFANS'}
                            {entry.username && (
                              <span className="conversation-kind"> @{entry.username}</span>
                            )}
                          </strong>
                          <span>
                            {entry.viaCommunity ? t.viaCommunity : t.viaFriend}
                            {' · '}
                            {t.joinedOn.replace(
                              '{date}', formatDate(entry.joinedAt, locale),
                            )}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Achievements for a member (own profile and member profiles): level
 * card, category groups with progress bars, and — on my own profile
 * only — a one-time celebration banner for achievements earned since
 * this device last looked (seen ids live in localStorage; there is no
 * server notification without new schema).
 */
export function AchievementsList({ userId, celebrate = false }: {
  userId: string;
  celebrate?: boolean;
}) {
  const { copy } = useLocale();
  const s = copy.social;
  const t = copy.achievementTools;
  const [achievements, setAchievements] = useState<Achievement[] | null>(null);
  const [celebrating, setCelebrating] = useState<Achievement[]>([]);

  useEffect(() => {
    let cancelled = false;
    getAchievements(userId)
      .then((list) => {
        if (cancelled) return;
        setAchievements(list);
        if (celebrate && list.length > 0) {
          try {
            const raw = localStorage.getItem(SEEN_ACHIEVEMENTS_KEY);
            const diff = diffCelebration(
              list, parseSeenAchievements(raw, userId),
            );
            localStorage.setItem(
              SEEN_ACHIEVEMENTS_KEY,
              serializeSeenAchievements(raw, userId, diff.nextSeen),
            );
            if (diff.celebrate.length > 0) setCelebrating(diff.celebrate);
          } catch {
            // Device storage unavailable: skip the banner, keep the list.
          }
        }
      })
      .catch(() => { if (!cancelled) setAchievements([]); });
    return () => { cancelled = true; };
  }, [userId, celebrate]);

  const level = achievements && achievements.length > 0
    ? summarizeLevel(achievements)
    : null;

  return (
    <section className="growth-section">
      <h3 className="profile-posts-title">{s.achievementsTitle}</h3>
      {celebrating.length > 0 && (
        <div className="achievement-celebration" role="status">
          <strong>{t.celebrateTitle}</strong>
          <p>
            {t.celebrateBody.replace(
              '{names}',
              celebrating.map((a) => s.achievements[a.id]).join(' · '),
            )}
          </p>
          <button type="button" className="feed-chip is-on"
            onClick={() => setCelebrating([])}>
            {t.celebrateDismiss}
          </button>
        </div>
      )}
      {achievements === null ? (
        <p className="feed-empty" role="status">{copy.profile.loading}</p>
      ) : achievements.length === 0 || !level ? (
        <p className="feed-empty">{s.achievementsEmpty}</p>
      ) : (
        <>
          <div className="achievement-level">
            <div className="achievement-level-head">
              <strong>
                {t.levelLabel.replace('{level}', String(level.level))}
              </strong>
              <span>
                {t.levelScore
                  .replace('{score}', String(level.score))
                  .replace('{max}', String(level.maxScore))}
              </span>
            </div>
            <div
              className="achievement-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(level.progressToNext * 100)}
              aria-label={t.levelLabel.replace('{level}', String(level.level))}
            >
              <span style={{ width: `${Math.round(level.progressToNext * 100)}%` }} />
            </div>
            <p className="achievement-level-note">
              {t.earnedCount
                .replace('{earned}', String(level.earnedCount))
                .replace('{total}', String(level.totalCount))}
              {' · '}
              {level.remainingToNext === null
                ? t.topLevel
                : t.nextLevel
                  .replace('{points}', String(level.remainingToNext))
                  .replace('{level}', String(level.level + 1))}
            </p>
            <p className="feed-sample-note">{t.levelNote}</p>
          </div>
          {groupAchievements(achievements).map((group) => (
            <div key={group.category}>
              <h4 className="growth-subtitle">{t.categories[group.category]}</h4>
              <ul className="challenge-badges">
                {group.items.map((achievement) => (
                  <li
                    key={achievement.id}
                    className={achievement.earned
                      ? 'challenge-badge-card'
                      : 'challenge-badge-card is-locked'}
                  >
                    <span aria-hidden="true">{achievement.earned ? '🏆' : '☆'}</span>
                    <span className="achievement-card-main">
                      <strong>{s.achievements[achievement.id]}</strong>
                      <small>
                        {achievement.earned
                          ? s.achievementEarned
                          : `${s.achievementProgress
                            .replace('{current}', String(achievement.current))
                            .replace('{target}', String(achievement.target))} · ${t.remaining
                            .replace(
                              '{count}',
                              String(achievement.target - achievement.current),
                            )}`}
                      </small>
                      {!achievement.earned && (
                        <span
                          className="achievement-progress is-small"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={achievement.target}
                          aria-valuenow={achievement.current}
                          aria-label={s.achievements[achievement.id]}
                        >
                          <span style={{
                            width: `${Math.round(
                              100 * achievement.current / achievement.target,
                            )}%`,
                          }} />
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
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
                        ? <img className="feed-avatar conversation-avatar" src={member.avatarUrl} alt="" loading="lazy" decoding="async" />
                        : (
                          <span className="feed-avatar conversation-avatar" aria-hidden="true">
                            {(member.displayName || 'M').slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      <span className="conversation-main">
                        <strong>{member.displayName} <span className="conversation-kind">@{member.username}</span></strong>
                        <Suspense fallback={null}>
                          <FollowReasonChips
                            sharedInterests={member.sharedInterests}
                            sameCity={member.sameCity}
                            city={member.city}
                            primaryInterest={member.primaryInterest}
                          />
                        </Suspense>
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
                      ? <img className="feed-avatar conversation-avatar" src={community.coverUrl} alt="" loading="lazy" decoding="async" />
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
 * Share an invite link for a meetup, group, or challenge. The link
 * always carries my referral code, so a signup through it is recorded
 * as my invite. Meetup/group links also carry the community id, so
 * after signup the invitee joins under the community's existing join
 * policy; a challenge has no community to join through, so its
 * details travel in the share copy instead. Sample/seed rows pass
 * `sample` and get an honest disabled note rather than a dead link.
 */
export function InviteShareButton({ kind, communityId, details, sample = false }: {
  kind: Exclude<InviteShareKind, 'friend'>;
  communityId?: string | null;
  details: InviteShareDetails;
  sample?: boolean;
}) {
  const { copy } = useLocale();
  const s = copy.social;
  const t = copy.inviteTools;
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const label = kind === 'meetup'
    ? t.inviteMeetup
    : kind === 'group' ? t.inviteGroup : t.inviteChallenge;
  const template = kind === 'meetup'
    ? t.shareMeetup
    : kind === 'group' ? t.shareGroup : t.shareChallenge;

  async function handleShare() {
    if (busy) return;
    if (sample) {
      setNote(t.sampleUnavailable);
      return;
    }
    setBusy(true); setNote(null);
    try {
      const url = await getInviteLink(communityId);
      const how = await shareLink({
        title: details.name,
        text: fillInviteShareText(template, details),
        url,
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
        aria-disabled={sample || undefined}
        onClick={() => void handleShare()}>
        {label}
      </button>
      {note && <p className="profile-saved" role="status">{note}</p>}
    </>
  );
}

/**
 * Share an invite link into one community (meetup/group detail).
 * Kept as the community-shaped wrapper over InviteShareButton.
 */
export function CommunityInviteButton({
  communityId, communityName, kind = 'group', details, sample = false,
}: {
  communityId: string;
  communityName: string;
  kind?: 'meetup' | 'group';
  details?: InviteShareDetails;
  sample?: boolean;
}) {
  return (
    <InviteShareButton
      kind={kind}
      communityId={communityId}
      details={details ?? { name: communityName }}
      sample={sample}
    />
  );
}
