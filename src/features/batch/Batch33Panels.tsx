import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { regionOfLocation } from '../explore/exploreBrowse';
import type { FeedPost } from '../feed/feedApi';
import type { Challenge } from '../challenges/challengesApi';
import type { Group, Meetup } from '../meetups/meetupsApi';
import {
  buildInterestDigest, buildRegionCards, buildWeekStrip,
  summarizeRegionCards,
} from './batch33Tools';

/**
 * Batch unit 33 panels, no migration:
 * 1. Home week strip: the next seven days with the meetups
 *    home already loaded; tap a day to see its meetups.
 * 2. Explore region cards: a map substitute built from real
 *    counts per region (no coordinates are stored), with the
 *    member's city and favorite regions pinned first.
 * 3. Interest weekly digest: last-seven-days movement inside
 *    the member's declared interests, from loaded rows only.
 */

function weekdayLabel(weekday: number, locale: string): string {
  // 2026-12-13 is a Sunday; offset from it for a stable label.
  return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
    weekday: 'short',
  }).format(new Date(2026, 11, 13 + weekday));
}

export function WeekStripPanel({ meetups, onOpenMeetup }: {
  meetups: Meetup[] | null;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch33Tools;
  const strip = useMemo(() => buildWeekStrip(meetups), [meetups]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  if (meetups === null) return null;
  const selected = strip.days.find((day) => day.dateKey === selectedKey)
    ?? strip.days.find((day) => day.meetups.length > 0)
    ?? strip.days[0];
  return (
    <section className="home-section" aria-label={text.weekTitle}>
      <h2 className="home-section-title">{text.weekTitle}</h2>
      <p className="batch33-note">
        {strip.totalReal === 0
          ? text.weekQuiet
          : text.weekSummary
            .replace('{count}', String(strip.totalReal))
            .replace('{days}', String(strip.busyDays))}
        {strip.myTotal > 0 && (
          <> · {text.weekMine.replace('{count}', String(strip.myTotal))}</>
        )}
      </p>
      <div className="batch33-week" role="group" aria-label={text.weekTitle}>
        {strip.days.map((day) => (
          <button key={day.dateKey} type="button"
            aria-pressed={selected?.dateKey === day.dateKey}
            aria-label={text.weekDayLabel
              .replace('{date}', day.dateKey)
              .replace('{count}', String(day.meetups.length))}
            className={[
              'batch33-week-day',
              day.isToday ? 'is-today' : '',
              selected?.dateKey === day.dateKey ? 'is-on' : '',
              day.myCount > 0 ? 'has-mine' : '',
            ].filter(Boolean).join(' ')}
            onClick={() => setSelectedKey(day.dateKey)}>
            <span className="batch33-week-weekday">
              {day.isToday ? text.weekToday : weekdayLabel(day.weekday, locale)}
            </span>
            <strong>{day.dayOfMonth}</strong>
            <span className="batch33-week-count">
              {day.meetups.length > 0 ? day.meetups.length : '·'}
            </span>
          </button>
        ))}
      </div>
      {selected && selected.meetups.length > 0 ? (
        <div className="home-card-list">
          {selected.meetups.map((meetup) => (
            <button key={meetup.id} type="button" className="home-card"
              onClick={() => onOpenMeetup(meetup.id)}>
              <span className="home-card-main">
                <strong>{meetup.title}</strong>
                <span>
                  {formatDateTime(meetup.startsAt, locale)}
                  {meetup.location ? ` · ${meetup.location}` : ''}
                  {(meetup.sample || meetup.seed)
                    ? ` · ${copy.feed.sampleBadge}` : ''}
                  {(meetup.mine || meetup.rsvpedByMe) && !meetup.sample
                    ? ` · ${text.weekGoing}` : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="feed-empty">{text.weekDayEmpty}</p>
      )}
      {strip.hasSample && (
        <p className="feed-sample-note">{copy.feed.sampleNote}</p>
      )}
    </section>
  );
}

export function RegionCardsPanel({
  meetups, favoriteRegions, myCity, browseRegion,
  onPickRegion, onToggleFavorite, topicLabel,
}: {
  meetups: Meetup[] | null;
  favoriteRegions: string[];
  myCity: string;
  browseRegion: string;
  onPickRegion: (region: string) => void;
  onToggleFavorite: (region: string) => void;
  topicLabel: (topic: string) => string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch33Tools;
  const cards = useMemo(() => buildRegionCards({
    meetups: (meetups ?? []).map((meetup) => ({
      ...meetup,
      region: regionOfLocation(meetup.location),
    })),
    favoriteRegions,
    myRegion: regionOfLocation(myCity),
  }), [meetups, favoriteRegions, myCity]);
  if (meetups === null || cards.length === 0) return null;
  const summary = summarizeRegionCards(cards);
  return (
    <>
      <p className="explore-browse-hint">
        {text.regionCardsHint
          .replace('{regions}', String(summary.regions))
          .replace('{count}', String(summary.meetups))}
      </p>
      <div className="batch33-region-cards">
        {cards.map((card) => {
          const active = browseRegion === card.region;
          return (
            <article key={card.region}
              className={active
                ? 'batch33-region-card is-on' : 'batch33-region-card'}>
              <div className="batch33-region-head">
                <strong>{card.region}</strong>
                {(card.mine || card.favorite) && (
                  <span className="batch33-region-badge">
                    {card.mine ? text.regionMine : text.regionFavorite}
                  </span>
                )}
                <button type="button" aria-pressed={card.favorite}
                  className={card.favorite
                    ? 'explore-favorite-star is-on' : 'explore-favorite-star'}
                  aria-label={(card.favorite
                    ? copy.batch5Tools.favoriteRemove
                    : copy.batch5Tools.favoriteAdd)
                    .replace('{name}', card.region)}
                  onClick={() => onToggleFavorite(card.region)}>
                  {card.favorite ? '★' : '☆'}
                </button>
              </div>
              <p className="batch33-region-meta">
                {text.regionMeetups.replace(
                  '{count}', String(card.meetupCount))}
                {card.thisWeekCount > 0 && (
                  <> · {text.regionThisWeek.replace(
                    '{count}', String(card.thisWeekCount))}</>
                )}
                {card.goingTotal > 0 && (
                  <> · {text.regionGoing.replace(
                    '{count}', String(card.goingTotal))}</>
                )}
                {card.freeCount > 0 && (
                  <> · {text.regionFree.replace(
                    '{count}', String(card.freeCount))}</>
                )}
                {card.hasSample && <> · {copy.feed.sampleBadge}</>}
              </p>
              {card.topTopics.length > 0 && (
                <p className="batch33-region-topics">
                  {card.topTopics.map((item) =>
                    `${topicLabel(item.topic)} ${item.count}`).join(' · ')}
                </p>
              )}
              {card.nextMeetup && (
                <p className="batch33-region-next">
                  {text.regionNext}: {card.nextMeetup.title} ·{' '}
                  {formatDateTime(card.nextMeetup.startsAt, locale)}
                </p>
              )}
              <button type="button" aria-pressed={active}
                className={active ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => onPickRegion(active ? 'all' : card.region)}>
                {active ? text.regionShowAll : text.regionShow}
              </button>
            </article>
          );
        })}
      </div>
    </>
  );
}

export function InterestDigestPanel({
  interests, posts, meetups, challenges, groups, topicLabel,
  onPickInterest,
}: {
  interests: string[] | null;
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onPickInterest: (interest: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch33Tools;
  const digest = useMemo(() => buildInterestDigest({
    interests: interests ?? [],
    posts,
    meetups,
    challenges,
    groups,
  }), [interests, posts, meetups, challenges, groups]);
  if (!interests || interests.length === 0) return null;
  if (posts === null || meetups === null
    || challenges === null || groups === null) return null;
  return (
    <section className="home-section" aria-label={text.digestTitle}>
      <h2 className="home-section-title">{text.digestTitle}</h2>
      <p className="batch33-note">
        {digest.quiet
          ? text.digestQuiet
          : text.digestSummary
            .replace('{active}', String(digest.activeInterests))
            .replace('{posts}', String(digest.totalNewPosts))
            .replace('{meetups}', String(digest.totalUpcomingMeetups))}
      </p>
      <ul className="batch33-digest">
        {digest.rows.map((row) => (
          <li key={row.interest}
            className={row.quiet ? 'is-quiet' : undefined}>
            <button type="button" className="batch33-digest-main"
              onClick={() => onPickInterest(row.interest)}>
              <strong>{topicLabel(row.interest)}</strong>
              <span>
                {row.quiet ? text.digestRowQuiet : [
                  row.newPosts > 0 && text.digestPosts
                    .replace('{count}', String(row.newPosts)),
                  row.reactions > 0 && text.digestReactions
                    .replace('{count}', String(row.reactions)),
                  row.upcomingMeetups > 0 && text.digestMeetups
                    .replace('{count}', String(row.upcomingMeetups)),
                  row.activeChallenges > 0 && text.digestChallenges
                    .replace('{count}', String(row.activeChallenges)),
                  row.newGroups > 0 && text.digestGroups
                    .replace('{count}', String(row.newGroups)),
                ].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
