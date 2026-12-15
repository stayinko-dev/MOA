import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import { EXPLORE_CATEGORIES } from '../explore/exploreApi';
import type { Challenge } from '../challenges/challengesApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import {
  summarizeCategoryStats, type CategoryStatItem,
} from './batch20Tools';

/**
 * Batch unit 20 panels, no migration: per-category stats for
 * meetups, challenges, and groups from the rows already
 * loaded on each list screen. Topics map to the explore
 * categories; a topic can sit in two categories, so the
 * note says shares are of categorized items. Sample and
 * seed rows never count, and an empty summary renders
 * nothing instead of fake zeros.
 */

function CategoryStatsPanel({ title, note, items, activeLabel, peopleLabel }: {
  title: string;
  note: string;
  items: CategoryStatItem[];
  activeLabel: string;
  peopleLabel: string;
}) {
  const { copy } = useLocale();
  const text = copy.batch20Tools;
  const categoryNames = copy.explore.categories as Record<string, string>;
  const summary = useMemo(
    () => summarizeCategoryStats(items, EXPLORE_CATEGORIES),
    [items],
  );

  if (summary.categorized === 0) return null;

  return (
    <section className="ops-panel" aria-label={title}>
      <h3>{title}</h3>
      <p className="ops-panel-note">{note}</p>
      <div className="home-card-list">
        {summary.rows.map((row) => (
          <div key={row.categoryId} className="home-card">
            <span className="home-card-main">
              <span className="home-card-kicker">
                {categoryNames[row.categoryId] ?? row.categoryId}
                {' · '}
                {text.share.replace('{share}', String(row.sharePercent))}
              </span>
              <strong>
                {text.total.replace('{count}', String(row.total))}
                {' · '}
                {activeLabel.replace('{count}', String(row.active))}
              </strong>
              {row.people !== null && (
                <span>
                  {peopleLabel.replace('{count}', String(row.people))}
                </span>
              )}
              <span className="challenge-progress-bar" role="progressbar"
                aria-label={categoryNames[row.categoryId] ?? row.categoryId}
                aria-valuemin={0} aria-valuemax={100}
                aria-valuenow={Math.round(row.sharePercent)}>
                <span style={{ width: `${row.sharePercent}%` }} />
              </span>
            </span>
          </div>
        ))}
      </div>
      {summary.uncategorized > 0 && (
        <p className="ops-panel-note">
          {text.uncategorized
            .replace('{count}', String(summary.uncategorized))}
        </p>
      )}
    </section>
  );
}

export function MeetupCategoryStatsPanel({ meetups }: {
  meetups: Meetup[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch20Tools;
  const items = useMemo<CategoryStatItem[]>(
    () => (meetups ?? []).map((meetup) => ({
      topic: meetup.topic,
      active: !meetup.past,
      people: meetup.goingCount,
      sample: meetup.sample,
      seed: meetup.seed,
    })),
    [meetups],
  );
  if (!meetups) return null;
  return (
    <CategoryStatsPanel
      title={text.meetupTitle}
      note={text.meetupNote}
      items={items}
      activeLabel={text.meetupActive}
      peopleLabel={text.meetupPeople}
    />
  );
}

export function ChallengeCategoryStatsPanel({ challenges }: {
  challenges: Challenge[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch20Tools;
  const items = useMemo<CategoryStatItem[]>(
    () => (challenges ?? []).map((challenge) => ({
      topic: challenge.topic,
      active: challenge.phase === 'active',
      people: challenge.participantCount,
      seed: challenge.seed,
    })),
    [challenges],
  );
  if (!challenges) return null;
  return (
    <CategoryStatsPanel
      title={text.challengeTitle}
      note={text.challengeNote}
      items={items}
      activeLabel={text.challengeActive}
      peopleLabel={text.challengePeople}
    />
  );
}

export function GroupCategoryStatsPanel({ groups }: {
  groups: Group[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch20Tools;
  const items = useMemo<CategoryStatItem[]>(
    () => (groups ?? []).map((group) => ({
      topic: group.topic,
      active: group.status !== 'archived',
      people: group.memberCount,
      sample: group.sample,
      seed: group.seed,
    })),
    [groups],
  );
  if (!groups) return null;
  return (
    <CategoryStatsPanel
      title={text.groupTitle}
      note={text.groupNote}
      items={items}
      activeLabel={text.groupActive}
      peopleLabel={text.groupPeople}
    />
  );
}
