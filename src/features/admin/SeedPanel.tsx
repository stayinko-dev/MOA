import { useCallback, useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { recordAudit, type AdminStats } from './adminApi';
import { realCount, type SeedKind } from '../seed/seed';
import {
  createSeedChallenge, createSeedGroup, createSeedMeetup, createSeedSet,
  deleteSeedData, getSeedStatus, type SeedStatus,
} from '../seed/seedApi';

/**
 * Admin seed tool (dashboard "Seed data" tab). One tap creates the
 * labeled sample group / meetup / challenge as real rows so a fresh
 * community never opens blank; statistics here split seed rows from
 * member-created rows so growth numbers are never inflated by
 * samples. Every create/delete lands in the admin audit log.
 */
export function SeedPanel({ stats, onChanged }: {
  stats: AdminStats | null;
  onChanged?: () => void;
}) {
  const { copy, locale } = useLocale();
  const s = copy.seed;
  const [status, setStatus] = useState<SeedStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setStatus(await getSeedStatus());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function run(id: string, action: () => Promise<string>) {
    if (busy) return;
    setBusy(id); setNotice(null); setError(null);
    try {
      setNotice(await action());
      await load();
      onChanged?.();
    } catch (caught) {
      setError(caught instanceof Error && caught.message === 'seed-delete-blocked'
        ? s.deleteError
        : id === 'delete' ? s.deleteError : s.createError);
    } finally {
      setBusy(null);
    }
  }

  const creators: Record<SeedKind, () => Promise<{ id: string; created: boolean }>> = {
    group: () => createSeedGroup(locale),
    meetup: () => createSeedMeetup(locale),
    challenge: () => createSeedChallenge(locale),
  };

  const cards: { kind: SeedKind; title: string; body: string; count: number | null }[] = [
    { kind: 'group', title: s.groupCard, body: s.groupCardBody, count: status?.groups ?? null },
    { kind: 'meetup', title: s.meetupCard, body: s.meetupCardBody, count: status?.meetups ?? null },
    { kind: 'challenge', title: s.challengeCard, body: s.challengeCardBody, count: status?.challenges ?? null },
  ];

  const statItems: { label: string; value: number | null }[] = [
    { label: s.statusGroups, value: status?.groups ?? null },
    { label: s.realGroups, value: realCount(stats?.communities ?? null, status?.groups ?? null) },
    { label: s.statusMeetups, value: status?.meetups ?? null },
    { label: s.realMeetups, value: realCount(stats?.meetups ?? null, status?.meetups ?? null) },
    { label: s.statusChallenges, value: status?.challenges ?? null },
    { label: s.realChallenges, value: realCount(stats?.challenges ?? null, status?.challenges ?? null) },
  ];

  const hasSeed = [status?.groups, status?.meetups, status?.challenges]
    .some((count) => (count ?? 0) > 0);

  return (
    <section className="seed-panel" aria-label={s.title}>
      <h3 className="home-section-title">{s.title}</h3>
      <p className="feed-composer-subtitle">{s.body}</p>
      {status && !status.markingAvailable && (
        <p className="feed-sample-note" role="status">{s.markingPending}</p>
      )}
      {notice && <p className="report-done" role="status">{notice}</p>}
      {error && <p className="feed-compose-error" role="alert">{error}</p>}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{s.loadError}</p>
          <button type="button" onClick={() => void load()}>{s.retry}</button>
        </section>
      ) : status === null ? (
        <p className="feed-empty" role="status">{s.loading}</p>
      ) : (
        <>
          <div className="admin-stats seed-stats">
            {statItems.map((item) => (
              <div key={item.label} className="admin-stat">
                <strong>{item.value === null ? '—' : item.value.toLocaleString(locale)}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          <div className="seed-cards">
            {cards.map((card) => (
              <article key={card.kind} className="seed-card">
                <p className="meetup-label">{copy.feed.sampleBadge}</p>
                <h4>{card.title}</h4>
                <p>{card.body}</p>
                <button
                  type="button"
                  className="seed-card-button"
                  disabled={busy !== null || (card.count ?? 0) > 0}
                  onClick={() => void run(card.kind, async () => {
                    const result = await creators[card.kind]();
                    if (result.created) {
                      await recordAudit('seed.create', card.kind, result.id, {});
                    }
                    return result.created ? s.created : s.alreadyExists;
                  })}
                >
                  {(card.count ?? 0) > 0 ? s.exists
                    : busy === card.kind ? s.creating : s.create}
                </button>
              </article>
            ))}
          </div>

          <div className="seed-actions">
            <button
              type="button"
              className="seed-primary"
              disabled={busy !== null}
              onClick={() => void run('all', async () => {
                const results = await createSeedSet(locale);
                const created = Object.entries(results).filter(([, r]) => r.created);
                for (const [kind, result] of created) {
                  await recordAudit('seed.create', kind, result.id, {});
                }
                return created.length > 0 ? s.created : s.alreadyExists;
              })}
            >
              {busy === 'all' ? s.creating : s.createAll}
            </button>
            {hasSeed && (
              <button
                type="button"
                className="seed-danger"
                disabled={busy !== null}
                onClick={() => {
                  if (!window.confirm(s.confirmDelete)) return;
                  void run('delete', async () => {
                    const removed = await deleteSeedData();
                    await recordAudit('seed.delete', 'seed', null, { removed });
                    return s.deleted;
                  });
                }}
              >
                {busy === 'delete' ? s.deleting : s.deleteAll}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
