import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type { CommunityPost, Meetup } from '../meetups/meetupsApi';
import { ChallengePhotoCollection } from './Batch14Panels';
import {
  DEFAULT_PHOTO_FILTERS, filterChallengePhotos, photoFiltersActive,
  waitlistGuide, weeklyBoardRanking,
  type PhotoFilterOptions, type PhotoFilterPeriod,
  type PhotoFilterReview, type PhotoFilterSort,
} from './batch40Tools';

/**
 * Batch unit 40 panels, no migration:
 * 1. Waitlist guide on the meetup detail when the meetup
 *    is full, I am queued, or a seat opened over a queue.
 *    Promotion stays a manager action and the panel says
 *    so; no probability is invented.
 * 2. Group board weekly ranking above the board, from
 *    stored signals only, announcements excluded.
 * 3. Challenge photo filters (period / review / text /
 *    search / sort) layered over the existing member
 *    filter in ChallengePhotoCollection.
 */

export function WaitlistGuidePanel({ meetup }: { meetup: Meetup }) {
  const { copy } = useLocale();
  const text = copy.batch40Tools;
  const guide = useMemo(() => waitlistGuide({
    capacity: meetup.capacity,
    goingCount: meetup.goingCount,
    waitlistCount: meetup.waitlistCount,
    myPosition: meetup.myWaitlistPosition ?? null,
    waitlistedByMe: meetup.waitlistedByMe,
    rsvpedByMe: meetup.rsvpedByMe,
    past: meetup.past,
    sample: meetup.sample,
    seed: meetup.seed,
    startsAt: meetup.startsAt,
  }), [meetup]);
  if (guide.state === 'hidden' || guide.capacity === null) return null;
  return (
    <section className="ops-panel batch40-waitlist"
      aria-label={text.waitlistTitle}>
      <h3>{text.waitlistTitle}</h3>
      <p className="ops-panel-note">
        {text.waitlistSummary
          .replace('{going}', String(guide.goingCount))
          .replace('{capacity}', String(guide.capacity))
          .replace('{waiting}', String(guide.waitlistCount))}
      </p>
      {guide.state === 'full-open' && guide.joinPosition !== null && (
        <p className="batch40-note">
          {text.waitlistFullNote.replace(
            '{position}', String(guide.joinPosition))}
        </p>
      )}
      {guide.state === 'waitlisted' && guide.myPosition !== null && (
        <>
          <p className="batch40-note" role="status">
            {text.waitlistMineNote
              .replace('{position}', String(guide.myPosition))
              .replace('{ahead}', String(guide.ahead ?? 0))
              .replace('{behind}', String(guide.behind ?? 0))}
            {' '}
            {guide.band === 'next-up' ? text.waitlistBandNextUp
              : guide.band === 'near' ? text.waitlistBandNear
                : text.waitlistBandDeep}
          </p>
          {guide.spotsNeeded !== null && guide.spotsNeeded > 0 ? (
            <p className="batch40-note">
              {text.waitlistSpotsNeeded.replace(
                '{count}', String(guide.spotsNeeded))}
            </p>
          ) : (
            <p className="batch40-note">{text.waitlistSeatReady}</p>
          )}
        </>
      )}
      {guide.state === 'seat-open' && (
        <p className="batch40-note" role="status">
          {text.waitlistSeatOpenNote
            .replace('{seats}', String(guide.seatsLeft ?? 0))
            .replace('{waiting}', String(guide.waitlistCount))}
        </p>
      )}
      {guide.startsSoon && (
        <p className="batch40-note">{text.waitlistStartsSoon}</p>
      )}
      <ol className="batch40-steps">
        <li>{text.waitlistStepOrder}</li>
        <li>{text.waitlistStepPromote}</li>
        <li>{text.waitlistStepLeave}</li>
      </ol>
    </section>
  );
}

export function GroupWeeklyBoardPanel({ posts, onOpenPost }: {
  posts: CommunityPost[] | null;
  onOpenPost: (postId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch40Tools;
  const summary = useMemo(() => weeklyBoardRanking(
    (posts ?? []).map((post) => ({
      id: post.id,
      body: post.body,
      displayName: post.displayName || post.username,
      userId: post.userId,
      createdAt: post.createdAt,
      kind: post.kind,
      pinnedAt: post.pinnedAt,
      category: post.category,
      hasPhoto: Boolean(post.photoUrl || post.photoPath),
    })),
  ), [posts]);
  if (!posts || summary.posts.length === 0) return null;
  return (
    <section className="ops-panel" aria-label={text.weeklyBoardTitle}>
      <h3>{text.weeklyBoardTitle}</h3>
      <p className="ops-panel-note">
        {text.weeklyBoardSummary
          .replace('{posts}', String(summary.posts7d))
          .replace('{authors}', String(summary.authors7d))
          .replace('{photos}', String(summary.photoPosts7d))}
        {' · '}
        {summary.delta > 0
          ? text.weeklyBoardDeltaUp.replace(
            '{count}', String(summary.delta))
          : summary.delta < 0
            ? text.weeklyBoardDeltaDown.replace(
              '{count}', String(-summary.delta))
            : text.weeklyBoardDeltaSame}
      </p>
      <p className="ops-panel-note">{text.weeklyBoardNote}</p>
      <div className="home-card-list">
        {summary.posts.map((post) => (
          <button key={post.id} type="button" className="home-card"
            onClick={() => onOpenPost(post.id)}>
            <span className="home-card-main">
              <span className="home-card-kicker">
                {text.weeklyBoardRank.replace(
                  '{rank}', String(post.rank))}
                {post.reasons.length > 0 && (
                  <> · {post.reasons
                    .map((reason) => text.weeklyBoardReasons[reason])
                    .join(' · ')}</>
                )}
              </span>
              <strong>{post.body}</strong>
              <span>
                {post.displayName}
                {' · '}{formatDateTime(
                  post.createdAt, locale, viewerTimeZone())}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function ChallengePhotoFilterPanel({
  photos, formatDate, photoOpenLabel, photoAltLabel, onOpenPhoto,
}: {
  photos: ChallengeCheckin[];
  formatDate: (value: string) => string;
  photoOpenLabel: (name: string) => string;
  photoAltLabel: (name: string) => string;
  onOpenPhoto: (list: ChallengeCheckin[], index: number) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch40Tools;
  const [options, setOptions] = useState<PhotoFilterOptions>(
    DEFAULT_PHOTO_FILTERS);
  const filtered = useMemo(
    () => filterChallengePhotos(photos, options), [photos, options]);
  const active = photoFiltersActive(options);

  const chipRow = <T extends string>(
    label: string,
    values: readonly T[],
    labels: Record<T, string>,
    current: T,
    onPick: (value: T) => void,
  ) => (
    <>
      <p className="feed-field-label">{label}</p>
      <div className="feed-chips" role="tablist" aria-label={label}>
        {values.map((value) => (
          <button key={value} type="button" role="tab"
            aria-selected={current === value}
            className={current === value ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => onPick(value)}>
            {labels[value]}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div className="batch40-photo-filters">
      <p className="feed-field-label">{text.photoFilterTitle}</p>
      <p className="batch40-note" role="status">
        {text.photoFilterCount
          .replace('{shown}', String(filtered.length))
          .replace('{total}', String(photos.length))}
      </p>
      {chipRow<PhotoFilterPeriod>(
        text.photoFilterPeriod,
        ['all', '7d', '30d'],
        text.photoFilterPeriods,
        options.period,
        (period) => setOptions((prev) => ({ ...prev, period })),
      )}
      {chipRow<PhotoFilterReview>(
        text.photoFilterReview,
        ['all', 'approved', 'pending', 'rejected'],
        text.photoFilterReviews,
        options.review,
        (review) => setOptions((prev) => ({ ...prev, review })),
      )}
      {chipRow<PhotoFilterSort>(
        text.photoFilterSort,
        ['newest', 'oldest'],
        text.photoFilterSorts,
        options.sort,
        (sort) => setOptions((prev) => ({ ...prev, sort })),
      )}
      <div className="feed-chips" role="group"
        aria-label={text.photoFilterWithText}>
        <button type="button" aria-pressed={options.withTextOnly}
          className={options.withTextOnly ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setOptions((prev) => ({
            ...prev, withTextOnly: !prev.withTextOnly,
          }))}>
          {text.photoFilterWithText}
        </button>
        {active && (
          <button type="button" className="feed-chip"
            onClick={() => setOptions(DEFAULT_PHOTO_FILTERS)}>
            {text.photoFilterReset}
          </button>
        )}
      </div>
      <label className="profile-field">
        <span>{text.photoFilterSearchLabel}</span>
        <input value={options.query} maxLength={60}
          placeholder={text.photoFilterSearchPlaceholder}
          onChange={(event) => setOptions((prev) => ({
            ...prev, query: event.target.value,
          }))} />
      </label>
      {filtered.length === 0 ? (
        <p className="feed-empty">{text.photoFilterEmpty}</p>
      ) : (
        <ChallengePhotoCollection
          photos={filtered}
          formatDate={formatDate}
          photoOpenLabel={photoOpenLabel}
          photoAltLabel={photoAltLabel}
          onOpenPhoto={onOpenPhoto}
        />
      )}
    </div>
  );
}
