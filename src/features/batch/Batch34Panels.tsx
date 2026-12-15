import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import type { Challenge } from '../challenges/challengesApi';
import type {
  CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import {
  buildChallengeSeason, buildGroupMonthlyRecap,
} from './batch34Tools';

/**
 * Batch unit 34 panels, no migration:
 * 1. Group monthly recap: this month vs last month from the
 *    posts, meetups, and members the group detail loaded.
 * 2. Challenge season / cohort guide: season derived from the
 *    start month, cohort from same-topic order, next cohort
 *    when one is scheduled. The label is derived, not stored,
 *    and the panel says so.
 * (The review-collection enhancement lives in Batch3Panels,
 * where the collection already renders.)
 */

function monthLabel(monthKey: string, locale: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
    year: 'numeric', month: 'long',
  }).format(new Date(year ?? 2026, (month ?? 1) - 1, 1));
}

function deltaText(delta: number, copy: {
  recapDeltaUp: string; recapDeltaDown: string; recapDeltaSame: string;
}): string {
  if (delta > 0) return copy.recapDeltaUp.replace('{count}', String(delta));
  if (delta < 0) {
    return copy.recapDeltaDown.replace('{count}', String(-delta));
  }
  return copy.recapDeltaSame;
}

export function GroupMonthlyRecapPanel({ posts, meetups, members }: {
  posts: CommunityPost[] | null;
  meetups: Meetup[] | null;
  members: CommunityMember[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch34Tools;
  const recap = useMemo(() => buildGroupMonthlyRecap({
    posts, meetups, members,
  }), [posts, meetups, members]);
  if (posts === null && meetups === null) return null;
  const { current, previous } = recap;
  const rows: { label: string; value: string }[] = [
    {
      label: text.recapPosts,
      value: `${current.posts} (${deltaText(recap.postsDelta, text)})`,
    },
    {
      label: text.recapMeetups,
      value: `${current.meetups} (${deltaText(recap.meetupsDelta, text)})`,
    },
    { label: text.recapAuthors, value: String(current.authors) },
    { label: text.recapNewMembers, value: String(current.newMembers) },
    { label: text.recapPhotoPosts, value: String(current.photoPosts) },
    { label: text.recapGoing, value: String(current.goingTotal) },
  ];
  return (
    <section className="meetup-section" aria-label={text.recapTitle}>
      <h3>{text.recapTitle}</h3>
      <p className="batch34-note">
        {current.quiet
          ? text.recapQuiet
            .replace('{month}', monthLabel(current.monthKey, locale))
          : text.recapSummary
            .replace('{month}', monthLabel(current.monthKey, locale))
            .replace('{posts}', String(current.posts))
            .replace('{meetups}', String(current.meetups))
            .replace('{members}', String(current.newMembers))}
      </p>
      {!current.quiet && (
        <ul className="batch34-recap">
          {rows.map((row) => (
            <li key={row.label}>
              <span>{row.label}</span>
              <strong>{row.value}</strong>
            </li>
          ))}
        </ul>
      )}
      {current.topCategory && current.topCategory.count > 0 && (
        <p className="batch34-note">
          {text.recapTopCategory
            .replace(
              '{category}',
              copy.groupDetail.categories[
                current.topCategory.category as
                  keyof typeof copy.groupDetail.categories
              ] ?? current.topCategory.category)
            .replace('{count}', String(current.topCategory.count))}
        </p>
      )}
      <p className="batch34-note">
        {text.recapPrevious
          .replace('{month}', monthLabel(previous.monthKey, locale))
          .replace('{posts}', String(previous.posts))
          .replace('{meetups}', String(previous.meetups))}
      </p>
    </section>
  );
}

export function ChallengeSeasonPanel({ challenge, challenges, onOpenChallenge }: {
  challenge: Challenge;
  challenges: Challenge[] | null;
  onOpenChallenge?: (challengeId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch34Tools;
  const season = useMemo(() => buildChallengeSeason({
    challenge, challenges,
  }), [challenge, challenges]);
  if (!season || challenge.seed) return null;
  const seasonLabel = new Intl.DateTimeFormat(
    locale === 'ko' ? 'ko-KR' : 'en-US',
    { year: 'numeric', month: 'long' },
  ).format(new Date(season.year, season.month - 1, 1));
  return (
    <section className="meetup-section" aria-label={text.seasonTitle}>
      <h3>{text.seasonTitle}</h3>
      <p className="batch34-note">
        {text.seasonSummary
          .replace('{season}', seasonLabel)
          .replace('{cohort}', String(season.cohort))
          .replace('{total}', String(season.cohortTotal))}
      </p>
      <p className="batch34-note">
        {season.phase === 'upcoming'
          ? text.seasonUpcoming
            .replace('{days}', String(season.daysAway))
            .replace('{total}', String(season.totalDays))
          : season.phase === 'active'
            ? text.seasonActive
              .replace('{day}', String(season.dayOfRun ?? 1))
              .replace('{total}', String(season.totalDays))
            : text.seasonEnded
              .replace('{days}', String(season.daysAway))}
      </p>
      {season.nextCohort ? (
        <p className="batch34-note">
          {text.seasonNext
            .replace('{title}', season.nextCohort.title)
            .replace('{date}', season.nextCohort.startsOn)
            .replace('{count}', String(season.nextCohort.participantCount))}
          {onOpenChallenge && (
            <>
              {' '}
              <button type="button" className="feed-chip"
                onClick={() => onOpenChallenge(season.nextCohort!.id)}>
                {text.seasonNextOpen}
              </button>
            </>
          )}
        </p>
      ) : (
        <p className="batch34-note">{text.seasonNoNext}</p>
      )}
      <p className="batch34-note">{text.seasonDerivedNote}</p>
    </section>
  );
}
