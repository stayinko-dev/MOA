import { useLocale } from '../../i18n/locale';
import type { ProfileCompletenessInput } from '../profile/profileUnit';
import {
  explainFollowRecommendation, profileCompletenessDetail, roleBadge,
  summarizeMyRoles, type RoleBadgeKey,
} from './batch44Tools';

/**
 * Batch unit 44 panels, no migration:
 * 1. Profile completeness detail under the existing meter:
 *    weighted level, the one next step worth most, and
 *    strengths already earned. Tapping the next step opens
 *    the same profile editor.
 * 2. Follow recommendation reasons as ordered chips:
 *    featured-interest match, shared interests, same city.
 *    Declared profile fields only.
 * 3. One role badge for my groups/meetups plus a summary
 *    line, so host/moderator/member/pending read the same
 *    everywhere.
 */

export function CompletenessDetailPanel({ profile, onEdit }: {
  profile: ProfileCompletenessInput;
  onEdit: () => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch44Tools;
  const detail = profileCompletenessDetail(profile);
  const levelLabel = detail.level === 'complete' ? text.levelComplete
    : detail.level === 'almost' ? text.levelAlmost
      : detail.level === 'growing' ? text.levelGrowing
        : text.levelStarting;
  const nextLabel = detail.nextKey === 'photo' ? copy.profileTools.missingPhoto
    : detail.nextKey === 'displayName' ? copy.profileTools.missingDisplayName
      : detail.nextKey === 'bio' ? copy.profileTools.missingBio
        : detail.nextKey === 'city' ? copy.profileTools.missingCity
          : detail.nextKey === 'interests' ? copy.profileTools.missingInterests
            : detail.nextKey === 'primaryInterest'
              ? copy.profileTools.missingPrimaryInterest : null;
  const strengthLabel = (key: string) => key === 'richBio'
    ? text.strengthRichBio
    : key === 'manyInterests' ? text.strengthManyInterests
      : text.strengthFeaturedPhoto;
  return (
    <section className="batch44-completeness" aria-label={text.detailTitle}>
      <div className="batch44-completeness-head">
        <strong>{levelLabel}</strong>
        <span>
          {text.weightedLine.replace(
            '{percent}', String(detail.weightedPercent))}
        </span>
      </div>
      {detail.strengths.length > 0 && (
        <div className="feed-chips">
          {detail.strengths.map((key) => (
            <span key={key} className="batch44-strength-chip">
              {strengthLabel(key)}
            </span>
          ))}
        </div>
      )}
      {nextLabel ? (
        <button type="button" className="batch44-next-step" onClick={onEdit}>
          {text.nextStep
            .replace('{item}', nextLabel)
            .replace('{gain}', String(detail.nextGain))}
        </button>
      ) : (
        <p className="feed-sample-note">{text.detailDone}</p>
      )}
      <p className="batch44-note">{text.detailNote}</p>
    </section>
  );
}

export function FollowReasonChips({ sharedInterests, sameCity, city,
  primaryInterest }: {
  sharedInterests: string[];
  sameCity: boolean;
  city: string;
  primaryInterest: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch44Tools;
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const explanation = explainFollowRecommendation({
    sharedInterests, sameCity, city, primaryInterest,
  });
  if (explanation.reasons.length === 0) return null;
  return (
    <span className="batch44-reasons">
      {explanation.reasons.map((reason) => (
        <span
          key={reason.kind}
          className={`batch44-reason-chip is-${reason.kind}`}
        >
          {reason.kind === 'featuredShared'
            ? text.reasonFeatured.replace(
              '{topic}', topicLabel(reason.topics[0]))
            : reason.kind === 'sharedInterests'
              ? text.reasonShared
                .replace('{count}', String(reason.count))
                .replace(
                  '{topics}', reason.topics.map(topicLabel).join(' · '))
              : reason.city
                ? text.reasonSameCityNamed.replace('{city}', reason.city)
                : text.reasonSameCity}
        </span>
      ))}
    </span>
  );
}

export function RoleBadgeChip({ role, status }: {
  role: string | null;
  status: string | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch44Tools;
  const badge = roleBadge(role, status);
  const label: Record<RoleBadgeKey, string> = {
    host: text.roleHost,
    moderator: text.roleModerator,
    member: text.roleMember,
    pending: text.rolePending,
    guest: text.roleGuest,
  };
  const hint = badge.key === 'host' ? text.roleHostHint
    : badge.key === 'moderator' ? text.roleModeratorHint
      : badge.key === 'pending' ? text.rolePendingHint : null;
  return (
    <span
      className={`batch44-role-badge is-${badge.key}`}
      title={hint ?? undefined}
      aria-label={hint ? `${label[badge.key]}. ${hint}` : label[badge.key]}
    >
      {label[badge.key]}
    </span>
  );
}

export function MyRoleSummaryLine({ rows }: {
  rows: { role: string | null; status: string | null }[];
}) {
  const { copy } = useLocale();
  const text = copy.batch44Tools;
  const summary = summarizeMyRoles(rows);
  if (summary.total === 0) return null;
  const parts: string[] = [];
  if (summary.host > 0) {
    parts.push(text.summaryHost.replace('{count}', String(summary.host)));
  }
  if (summary.moderator > 0) {
    parts.push(text.summaryModerator.replace(
      '{count}', String(summary.moderator)));
  }
  if (summary.member > 0) {
    parts.push(text.summaryMember.replace(
      '{count}', String(summary.member)));
  }
  if (summary.pending > 0) {
    parts.push(text.summaryPending.replace(
      '{count}', String(summary.pending)));
  }
  return (
    <p className="batch44-role-summary">
      {text.summaryLine.replace('{parts}', parts.join(' · '))}
    </p>
  );
}
