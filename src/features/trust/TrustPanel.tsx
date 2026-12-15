import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getTrustStats } from './trustApi';
import { noShowLevel, visibleTrustItems, type TrustStats } from './trust';

/**
 * Positive trust history for a member: meetups hosted/attended, review
 * average as a host, completed challenges. Zero values stay hidden and
 * the whole panel disappears when there is nothing real to show yet
 * (including before the trust migration is applied). A no-show notice
 * only ever renders when the RPC returned the count, which it does
 * solely for the member themselves (and admins).
 */
export function TrustPanel({ userId, title }: {
  userId: string | null;
  title?: string;
}) {
  const { copy } = useLocale();
  const t = copy.trust;
  const [stats, setStats] = useState<TrustStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStats(null);
    if (!userId) return;
    getTrustStats(userId)
      .then((next) => { if (!cancelled) setStats(next); })
      .catch(() => { if (!cancelled) setStats(null); });
    return () => { cancelled = true; };
  }, [userId]);

  if (!stats) return null;
  const items = visibleTrustItems(stats);
  const level = noShowLevel(stats.noShowCount);
  if (items.length === 0 && level === 'none') return null;

  const values: Record<string, { value: string; label: string }> = {
    hosted: { value: String(stats.hostedCount), label: t.hosted },
    attended: { value: String(stats.attendedCount), label: t.attended },
    reviews: {
      value: `★ ${stats.reviewAverage?.toFixed(1)}`,
      label: t.reviews.replace('{count}', String(stats.reviewCount)),
    },
    challenges: { value: String(stats.completedChallenges), label: t.challenges },
  };

  return (
    <section className="trust-panel" aria-label={title ?? t.title}>
      <h3 className="profile-posts-title">{title ?? t.title}</h3>
      {items.length > 0 && (
        <dl className="profile-counts trust-counts">
          {items.map((key) => (
            <div key={key}>
              <dd>{values[key].value}</dd>
              <dt>{values[key].label}</dt>
            </div>
          ))}
        </dl>
      )}
      {level !== 'none' && (
        <p className="meetup-join-note" role="status">
          {(level === 'limited' ? t.noShowLimited : t.noShowCaution)
            .replace('{count}', String(stats.noShowCount))}
        </p>
      )}
    </section>
  );
}
