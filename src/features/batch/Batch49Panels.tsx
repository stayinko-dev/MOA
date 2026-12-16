import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import { regionOfLocation } from '../explore/exploreBrowse';
import type { FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';
import type {
  CollectionAssignments, CustomCollection,
} from './batch2Tools';
import {
  applyTopicGrouping, buildCollectionCleanup,
  buildRegionWeek, pruneAssignments, removeEmptyCollections,
} from './batch49Tools';

/**
 * Batch unit 49 panels, no migration:
 * 1. Explore region week: the next seven days per region
 *    (today/weekend/free/full, seats left, next meetup) from
 *    rows explore already loaded. Sample/seed never count.
 * 2. Feed following summary: last seven days of the loaded
 *    following posts against the week before, top authors and
 *    topics. Loaded posts only, and the panel says so.
 * 3. Saved collection cleanup: unassigned/empty/stale counts
 *    plus one-tap topic filing, empty removal, and stale
 *    pruning. Collections stay on this device; nothing is
 *    applied without a tap.
 */

export function RegionWeekPanel({
  meetups, favoriteRegions, myCity, browseRegion,
  onPickRegion, onOpenMeetup, topicLabel,
}: {
  meetups: Meetup[] | null;
  favoriteRegions: string[];
  myCity: string;
  browseRegion: string;
  onPickRegion: (region: string) => void;
  onOpenMeetup: (meetup: Meetup) => void;
  topicLabel: (topic: string) => string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch49Tools;
  const week = useMemo(() => buildRegionWeek({
    meetups: (meetups ?? []).map((meetup) => ({
      ...meetup,
      region: regionOfLocation(meetup.location),
    })),
    favoriteRegions,
    myRegion: regionOfLocation(myCity),
  }), [meetups, favoriteRegions, myCity]);
  if (meetups === null) return null;
  return (
    <div className="batch49-region-week">
      <h4 className="batch49-title">{text.regionWeekTitle}</h4>
      {week.total === 0 ? (
        <p className="explore-home-empty">{text.regionWeekEmpty}</p>
      ) : (
        <>
          <p className="batch49-note">
            {text.regionWeekSummary
              .replace('{count}', String(week.total))
              .replace('{regions}', String(week.regions))}
            {week.todayTotal > 0 && (
              <> · {text.regionWeekToday.replace(
                '{count}', String(week.todayTotal))}</>
            )}
            {week.weekendTotal > 0 && (
              <> · {text.regionWeekWeekend.replace(
                '{count}', String(week.weekendTotal))}</>
            )}
            {week.busiestRegion && (
              <> · {text.regionWeekBusiest.replace(
                '{region}', week.busiestRegion)}</>
            )}
          </p>
          <ul className="batch49-rows">
            {week.rows.slice(0, 6).map((row) => {
              const next = row.nextMeetup
                ? meetups.find((meetup) => meetup.id === row.nextMeetup!.id)
                : undefined;
              return (
                <li key={row.region} className="batch49-row">
                  <div className="batch49-row-head">
                    <strong>{row.region}</strong>
                    {(row.mine || row.favorite) && (
                      <span className="batch49-badge">
                        {row.mine
                          ? copy.batch33Tools.regionMine
                          : copy.batch33Tools.regionFavorite}
                      </span>
                    )}
                    <span className="batch49-count">
                      {text.regionWeekCount.replace(
                        '{count}', String(row.count))}
                    </span>
                  </div>
                  <p className="batch49-meta">
                    {[
                      row.todayCount > 0 && text.regionWeekToday
                        .replace('{count}', String(row.todayCount)),
                      row.weekendCount > 0 && text.regionWeekWeekend
                        .replace('{count}', String(row.weekendCount)),
                      row.freeCount > 0 && text.regionWeekFree
                        .replace('{count}', String(row.freeCount)),
                      row.fullCount > 0 && text.regionWeekFull
                        .replace('{count}', String(row.fullCount)),
                      row.seatsLeft !== null && row.seatsLeft > 0
                        && text.regionWeekSeats
                          .replace('{count}', String(row.seatsLeft)),
                      row.goingTotal > 0 && text.regionWeekGoing
                        .replace('{count}', String(row.goingTotal)),
                      row.myGoingCount > 0 && text.regionWeekMine
                        .replace('{count}', String(row.myGoingCount)),
                      row.topTopic && text.regionWeekTopic
                        .replace('{topic}', topicLabel(row.topTopic.topic))
                        .replace('{count}', String(row.topTopic.count)),
                    ].filter(Boolean).join(' · ')}
                  </p>
                  <div className="batch49-actions">
                    {next && row.nextMeetup && (
                      <button type="button" className="feed-chip"
                        onClick={() => onOpenMeetup(next)}>
                        {text.regionWeekNext}: {row.nextMeetup.title} ·{' '}
                        {formatDateTime(
                          row.nextMeetup.startsAt, locale, viewerTimeZone())}
                      </button>
                    )}
                    <button type="button"
                      aria-pressed={browseRegion === row.region}
                      className={browseRegion === row.region
                        ? 'feed-chip is-on' : 'feed-chip'}
                      onClick={() => onPickRegion(
                        browseRegion === row.region ? 'all' : row.region)}>
                      {browseRegion === row.region
                        ? copy.batch33Tools.regionShowAll
                        : copy.batch33Tools.regionShow}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

export function CollectionCleanupPanel({
  posts, custom, assignments, onPersist, topicLabel,
}: {
  posts: FeedPost[];
  custom: CustomCollection[];
  assignments: CollectionAssignments;
  onPersist: (
    custom: CustomCollection[], assignments: CollectionAssignments,
  ) => void;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch49Tools;
  const [done, setDone] = useState<string | null>(null);
  const cleanup = useMemo(() => buildCollectionCleanup({
    posts, custom, assignments,
  }), [posts, custom, assignments]);
  if (posts.length === 0 && custom.length === 0) return null;

  const handleGroup = () => {
    const result = applyTopicGrouping({
      custom,
      assignments,
      groups: cleanup.topicGroups,
      nameFor: topicLabel,
      makeId: (_topic, index) =>
        `c${Date.now().toString(36)}${index}`,
    });
    if (result.filedCount === 0 && result.createdCount === 0) {
      setDone(text.cleanupGroupNone);
      return;
    }
    onPersist(result.custom, result.assignments);
    setDone(text.cleanupGroupDone
      .replace('{count}', String(result.filedCount)));
  };
  const handleRemoveEmpty = () => {
    const result = removeEmptyCollections({ posts, custom, assignments });
    onPersist(result.custom, result.assignments);
    setDone(text.cleanupEmptyDone
      .replace('{count}', String(cleanup.emptyCollections.length)));
  };
  const handlePrune = () => {
    onPersist(custom, pruneAssignments({ posts, custom, assignments }));
    setDone(text.cleanupStaleDone
      .replace('{count}', String(cleanup.staleAssignmentCount)));
  };

  return (
    <div className="batch49-cleanup">
      <h4 className="batch49-title">{text.cleanupTitle}</h4>
      <p className="batch49-note">
        {cleanup.tidy
          ? text.cleanupTidy
          : text.cleanupSummary
            .replace('{saved}', String(cleanup.savedCount))
            .replace('{unassigned}', String(cleanup.unassignedCount))}
        {cleanup.oldCount > 0 && (
          <> · {text.cleanupOld.replace(
            '{count}', String(cleanup.oldCount))}</>
        )}
        {cleanup.untopicedCount > 0 && (
          <> · {text.cleanupUntopiced.replace(
            '{count}', String(cleanup.untopicedCount))}</>
        )}
        {cleanup.photoCount > 0 && (
          <> · {text.cleanupPhotos.replace(
            '{count}', String(cleanup.photoCount))}</>
        )}
      </p>
      {cleanup.topicGroups.length > 0 && (
        <p className="batch49-meta">
          {text.cleanupTopicGroups}: {cleanup.topicGroups.map((group) =>
            `${topicLabel(group.topic)} ${group.postIds.length}`).join(' · ')}
        </p>
      )}
      <div className="batch49-actions">
        {cleanup.topicGroups.length > 0 && (
          <button type="button" className="feed-chip" onClick={handleGroup}>
            {text.cleanupGroupAction}
          </button>
        )}
        {cleanup.emptyCollections.length > 0 && (
          <button type="button" className="feed-chip"
            onClick={handleRemoveEmpty}>
            {text.cleanupEmptyAction.replace(
              '{count}', String(cleanup.emptyCollections.length))}
          </button>
        )}
        {cleanup.staleAssignmentCount > 0 && (
          <button type="button" className="feed-chip" onClick={handlePrune}>
            {text.cleanupStaleAction.replace(
              '{count}', String(cleanup.staleAssignmentCount))}
          </button>
        )}
      </div>
      {done && <p className="batch49-note" role="status">{done}</p>}
      <p className="batch49-note">{text.cleanupNote}</p>
    </div>
  );
}
