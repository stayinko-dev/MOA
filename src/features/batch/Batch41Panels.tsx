import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { followMember, unfollowMember } from '../follow/followApi';
import { getNewMemberWelcome } from './batch41Api';
import {
  detectScheduleConflicts, emptyResultRecommendations,
  newMemberCardDismissed, NEW_MEMBER_DISMISS_KEY,
  type EmptyRecCandidate, type EmptyRecPick, type NewMemberPick,
  type ScheduleConflictItem,
} from './batch41Tools';

/**
 * Batch unit 41 panels, no migration:
 * 1. Home new-member welcome card: real public members who
 *    joined in the last 14 days, with follow and profile
 *    entry. Hidden when nobody new joined or after a
 *    device dismissal; it never greets the viewer.
 * 2. Explore empty-result recommendations: closest real
 *    meetups/challenges/groups with reasons, from rows
 *    explore home already loaded.
 * 3. My schedule conflict notice: confirmed meetups whose
 *    start times sit within two hours, with the honest
 *    note that no end time is stored.
 */

export function NewMembersWelcomeCard({ topicLabel, onOpenMember }: {
  topicLabel: (topic: string) => string;
  onOpenMember: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch41Tools;
  const [members, setMembers] = useState<NewMemberPick[] | null>(null);
  const [following, setFollowing] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return newMemberCardDismissed(
        window.localStorage.getItem(NEW_MEMBER_DISMISS_KEY));
    } catch { return false; }
  });
  useEffect(() => {
    if (dismissed) return;
    let cancelled = false;
    getNewMemberWelcome()
      .then((result) => {
        if (cancelled) return;
        setMembers(result.members);
        setFollowing(Object.fromEntries(
          result.members.map(
            (member) => [member.id, result.followingIds.has(member.id)])));
      })
      .catch(() => { if (!cancelled) setMembers([]); });
    return () => { cancelled = true; };
  }, [dismissed]);

  async function toggle(member: NewMemberPick) {
    if (busyId) return;
    const isFollowing = !!following[member.id];
    setBusyId(member.id);
    setError(null);
    setFollowing((prev) => ({ ...prev, [member.id]: !isFollowing }));
    try {
      if (isFollowing) await unfollowMember(member.id);
      else await followMember(member.id, 'public');
    } catch {
      setFollowing((prev) => ({ ...prev, [member.id]: isFollowing }));
      setError(text.newMemberFollowError);
    } finally {
      setBusyId(null);
    }
  }

  if (dismissed || !members || members.length === 0) return null;
  return (
    <section className="home-section" aria-label={text.newMemberTitle}>
      <div className="home-section-head">
        <h2 className="home-section-title">{text.newMemberTitle}</h2>
        <button
          type="button" className="home-inline-link"
          onClick={() => {
            setDismissed(true);
            try {
              window.localStorage.setItem(
                NEW_MEMBER_DISMISS_KEY, new Date().toISOString());
            } catch { /* private mode: dismissal lasts this session */ }
          }}
        >
          {text.newMemberDismiss}
        </button>
      </div>
      <p className="batch41-note">{text.newMemberNote}</p>
      {error && <p className="feed-compose-error" role="alert">{error}</p>}
      <ul className="batch-list">
        {members.map((member) => {
          const reasons = [
            member.daysAgo === 0
              ? text.newMemberToday
              : text.newMemberDaysAgo.replace(
                '{count}', String(member.daysAgo)),
            member.sharedInterests.length > 0
              ? text.newMemberShared.replace(
                '{topics}',
                member.sharedInterests.map(topicLabel).join(', '))
              : null,
            member.sameCity
              ? text.newMemberSameCity.replace('{city}', member.city)
              : null,
          ].filter(Boolean).join(' · ');
          const isFollowing = !!following[member.id];
          return (
            <li key={member.id} className="batch-row">
              <span className="feed-avatar" aria-hidden="true">
                {member.displayName.slice(0, 1).toUpperCase()}
              </span>
              <span className="batch-row-main">
                <button
                  type="button" className="batch-row-name"
                  onClick={() => onOpenMember(member.id)}
                >
                  <strong>{member.displayName}</strong>
                  <small>@{member.username}</small>
                </button>
                <small>{reasons}</small>
              </span>
              <button
                type="button"
                className={isFollowing ? 'batch-follow is-on' : 'batch-follow'}
                disabled={busyId === member.id}
                aria-pressed={isFollowing}
                onClick={() => void toggle(member)}
              >
                {isFollowing ? copy.follow.following : copy.follow.follow}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ExploreEmptyRecs({ candidates, query, topics, region, onOpen }: {
  candidates: EmptyRecCandidate[];
  query: string;
  topics: string[];
  region: string;
  onOpen: (pick: EmptyRecPick) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch41Tools;
  const picks = useMemo(() => emptyResultRecommendations({
    candidates, query, topics, region,
  }), [candidates, query, topics, region]);
  if (picks.length === 0) return null;
  const kindLabel = (pick: EmptyRecPick) => pick.kind === 'meetup'
    ? text.emptyRecMeetup
    : pick.kind === 'challenge' ? text.emptyRecChallenge
      : text.emptyRecGroup;
  return (
    <div className="batch41-empty-recs">
      <p className="explore-term-label">{text.emptyRecTitle}</p>
      <div className="home-card-list">
        {picks.map((pick) => (
          <button
            key={`${pick.kind}:${pick.id}`} type="button"
            className="home-card" onClick={() => onOpen(pick)}
          >
            <span className="home-card-main">
              <span className="home-card-kicker">{kindLabel(pick)}</span>
              <strong>{pick.title}</strong>
              {pick.startsAt && (
                <span>{formatDateTime(pick.startsAt, locale)}</span>
              )}
              <span className="home-card-reason">
                {pick.reasons
                  .map((reason) => text.emptyRecReasons[reason])
                  .join(' · ')}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ScheduleConflictNotice({ items }: {
  items: ScheduleConflictItem[];
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch41Tools;
  const conflicts = useMemo(
    () => detectScheduleConflicts(items), [items]);
  if (conflicts.length === 0) return null;
  return (
    <div className="batch41-conflicts" role="status">
      <strong>{text.conflictTitle.replace(
        '{count}', String(conflicts.length))}</strong>
      <ul>
        {conflicts.map((conflict) => (
          <li key={`${conflict.first.id}:${conflict.second.id}`}>
            {text.conflictLine
              .replace('{first}', conflict.first.title)
              .replace('{second}', conflict.second.title)
              .replace(
                '{gap}',
                conflict.gapMinutes === 0
                  ? text.conflictSameTime
                  : text.conflictGap.replace(
                    '{count}', String(conflict.gapMinutes)))}
            {' · '}
            {formatDateTime(conflict.first.at, locale)}
          </li>
        ))}
      </ul>
      <p className="batch41-note">{text.conflictNote}</p>
    </div>
  );
}
