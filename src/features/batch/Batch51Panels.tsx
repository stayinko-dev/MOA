import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { CommunityPost, Meetup } from '../meetups/meetupsApi';
import type { BoardCategory } from '../meetups/groupDetail';
import { getTrustStats } from '../trust/trustApi';
import type { TrustStats } from '../trust/trust';
import {
  buildWeekendCuration, summarizeGroupCategoryActivity,
  summarizeHostTrust, type WeekendReason,
} from './batch51Tools';

/**
 * Batch unit 51 panels, no migration:
 * 1. Home weekend curation: the coming weekend's real
 *    meetups ranked with reasons, from rows home loaded.
 * 2. Host trust card: level + guidance from the same
 *    member_trust_stats counts the trust panel shows; hides
 *    while the RPC is unavailable instead of inventing a
 *    level from zeros.
 * 3. Group category activity: last 30 days per board
 *    category against the 30 before, announcements counted
 *    separately; tapping a row filters the board.
 */

export function WeekendCurationPanel({
  meetups, interests, myCity, onOpenMeetup, topicLabel,
}: {
  meetups: Meetup[] | null;
  interests: string[];
  myCity: string;
  onOpenMeetup: (meetup: Meetup) => void;
  topicLabel: (topic: string) => string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch51Tools;
  const curation = useMemo(() => buildWeekendCuration({
    meetups: meetups ?? [],
    interests,
    myCity,
  }), [meetups, interests, myCity]);
  if (meetups === null) return null;

  const reasonLabel = (reason: WeekendReason, pick: {
    seatsLeft: number | null; meetup: { goingCount: number };
  }): string => ({
    going: text.weekendReasonGoing,
    interest: text.weekendReasonInterest,
    nearby: text.weekendReasonNearby,
    free: text.weekendReasonFree,
    seats: text.weekendReasonSeats.replace(
      '{count}', String(pick.seatsLeft ?? 0)),
    popular: text.weekendReasonPopular.replace(
      '{count}', String(pick.meetup.goingCount)),
  })[reason];

  return (
    <div className="batch51-weekend">
      <h4 className="batch51-title">{text.weekendTitle}</h4>
      {curation.total === 0 ? (
        <p className="feed-empty">{text.weekendEmpty}</p>
      ) : (
        <>
          <p className="batch51-note">
            {text.weekendSummary
              .replace('{label}', curation.window.thisWeekend
                ? text.weekendThis : text.weekendNext)
              .replace('{count}', String(curation.total))
              .replace('{saturday}', String(curation.saturdayCount))
              .replace('{sunday}', String(curation.sundayCount))}
            {curation.freeCount > 0 && (
              <> · {text.weekendFree.replace(
                '{count}', String(curation.freeCount))}</>
            )}
            {curation.goingTotal > 0 && (
              <> · {text.weekendGoing.replace(
                '{count}', String(curation.goingTotal))}</>
            )}
            {curation.fullCount > 0 && (
              <> · {text.weekendFull.replace(
                '{count}', String(curation.fullCount))}</>
            )}
          </p>
          <ul className="batch51-rows">
            {curation.picks.map((pick) => {
              const meetup = meetups.find(
                (row) => row.id === pick.meetup.id);
              if (!meetup) return null;
              return (
                <li key={pick.meetup.id}>
                  <button type="button" className="batch51-row"
                    onClick={() => onOpenMeetup(meetup)}>
                    <span className="batch51-row-main">
                      <strong>{meetup.title}</strong>
                      <span>
                        {pick.day === 'saturday'
                          ? text.weekendSaturday : text.weekendSunday}
                        {' · '}
                        {formatDateTime(
                          meetup.startsAt, locale, meetup.timezone)}
                        {meetup.location ? ` · ${meetup.location}` : ''}
                        {' · '}{topicLabel(meetup.topic)}
                      </span>
                      {pick.reasons.length > 0 && (
                        <span className="batch51-reasons">
                          {pick.reasons.map((reason) => (
                            <span key={reason} className="batch51-chip">
                              {reasonLabel(reason, pick)}
                            </span>
                          ))}
                          {pick.full && (
                            <span className="batch51-chip">
                              {text.weekendFullBadge}
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="batch51-note">{text.weekendNote}</p>
        </>
      )}
    </div>
  );
}

export function HostTrustCardPanel({ userId }: { userId: string | null }) {
  const { copy } = useLocale();
  const text = copy.batch51Tools;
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
  const card = summarizeHostTrust(stats);
  const levelLabel = {
    new: text.hostLevelNew,
    first: text.hostLevelFirst,
    steady: text.hostLevelSteady,
    proven: text.hostLevelProven,
  }[card.level];
  const guidance = {
    checkDetails: text.hostGuidanceCheck,
    growing: text.hostGuidanceGrowing,
    steady: text.hostGuidanceSteady,
    proven: text.hostGuidanceProven,
  }[card.guidance];

  return (
    <section className="batch51-host-trust"
      aria-label={text.hostTrustTitle}>
      <div className="batch51-host-head">
        <h4 className="batch51-title">{text.hostTrustTitle}</h4>
        <span className={`batch51-level batch51-level-${card.level}`}>
          {levelLabel}
        </span>
      </div>
      <p className="batch51-note">
        {text.hostSummary
          .replace('{hosted}', String(card.hostedCount))
          .replace('{reviews}', String(card.reviewCount))}
        {card.reviewAverage !== null && card.reviewCount > 0 && (
          <> · {text.hostReviewAverage.replace(
            '{average}', card.reviewAverage.toFixed(1))}</>
        )}
        {card.activeMember && <> · {text.hostActiveMember}</>}
      </p>
      <p className="batch51-note">{guidance}</p>
    </section>
  );
}

export function GroupCategoryActivityPanel({
  posts, onPickCategory,
}: {
  posts: CommunityPost[] | null;
  onPickCategory?: (category: BoardCategory) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch51Tools;
  const summary = useMemo(() => summarizeGroupCategoryActivity({
    posts: posts ?? [],
  }), [posts]);
  if (posts === null) return null;

  return (
    <section className="batch51-category">
      <h4 className="batch51-title">{text.categoryTitle}</h4>
      {summary.quiet ? (
        <p className="feed-empty">{text.categoryQuiet}</p>
      ) : (
        <>
          <p className="batch51-note">
            {text.categorySummary
              .replace('{count}', String(summary.total30d))
              .replace('{authors}', String(summary.authors30d))
              .replace('{announcements}',
                String(summary.announcements30d))}
            {summary.busiest && (
              <> · {text.categoryBusiest.replace(
                '{category}',
                copy.groupDetail.categories[summary.busiest])}</>
            )}
          </p>
          <ul className="batch51-rows">
            {summary.rows.map((row) => (
              <li key={row.category}>
                <button type="button" className="batch51-row"
                  disabled={!onPickCategory}
                  onClick={() => onPickCategory?.(row.category)}>
                  <span className="batch51-row-main">
                    <strong>
                      {copy.groupDetail.categories[row.category]}
                    </strong>
                    <span>
                      {text.categoryPosts.replace(
                        '{count}', String(row.posts30d))}
                      {' · '}{text.categoryShare.replace(
                        '{percent}', String(row.sharePercent))}
                      {row.authors30d > 0 && (
                        <> · {text.categoryAuthors.replace(
                          '{count}', String(row.authors30d))}</>
                      )}
                      {row.photoPosts30d > 0 && (
                        <> · {text.categoryPhotos.replace(
                          '{count}', String(row.photoPosts30d))}</>
                      )}
                      {' · '}{(row.trend > 0
                        ? text.categoryTrendUp.replace(
                          '{count}', String(row.trend))
                        : row.trend < 0
                          ? text.categoryTrendDown.replace(
                            '{count}', String(row.trend))
                          : text.categoryTrendSame)}
                      {row.latestAt && (
                        <> · {text.categoryLatest.replace(
                          '{date}',
                          formatDateTime(
                            row.latestAt, locale, viewerTimeZone()))}</>
                      )}
                    </span>
                    <span className="batch51-bar" aria-hidden="true">
                      <span style={{ width: `${row.sharePercent}%` }} />
                    </span>
                  </span>
                  {onPickCategory && <span aria-hidden="true">›</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="batch51-note">{text.categoryNote}</p>
        </>
      )}
    </section>
  );
}
