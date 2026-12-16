import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { Attendee, Group, Meetup } from '../meetups/meetupsApi';
import { getMyComments } from './batchApi';
import type { MyCommentRow } from './batchTools';
import {
  groupMeetupsSeenKey, parseSeenMeetupIds, serializeSeenMeetupIds,
  summarizeAttendeeCommonRegions, summarizeChallengeRankingBoost,
  summarizeClosingSoonMeetups, summarizeGroupNewMeetups,
  summarizeMyCommentActivity, summarizeRecommendedGroups,
  type GroupRecommendReason,
} from './batch56Tools';

/**
 * Batch unit 56 panels, six units, no migration:
 * 1. Recommended groups under the home group news.
 * 2. Closing-soon meetups under explore weekly challenges.
 * 3. Attendee common regions under the attendee pairs.
 * 4. Group new-meetup alert card above upcoming meetups;
 *    seen state is device-only, first visit is a baseline.
 * 5. Challenge ranking boost above the participant ranking.
 * 6. My comment activity summary under my comments.
 */

export function RecommendedGroupsPanel({
  groups, interests, topicLabel, onOpenGroup,
}: {
  groups: Group[] | null;
  interests: string[];
  topicLabel: (topic: string) => string;
  onOpenGroup: (groupId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch56Tools;
  const summary = useMemo(() => summarizeRecommendedGroups({
    groups: groups ?? [], interests,
  }), [groups, interests]);
  if (groups === null || summary.quiet) return null;
  const reasonLabel: Record<GroupRecommendReason, string> = {
    interest: text.recReasonInterest,
    upcoming: text.recReasonUpcoming,
    open: text.recReasonOpen,
    new: text.recReasonNew,
    active: text.recReasonActive,
  };
  return (
    <section className="batch56-panel" aria-label={text.recTitle}>
      <h4 className="batch56-title">{text.recTitle}</h4>
      <p className="batch56-note">
        {text.recSummary.replace('{count}', String(summary.candidates))}
        {summary.interestMatches > 0 && (
          <> · {text.recInterest.replace(
            '{count}', String(summary.interestMatches))}</>
        )}
        {summary.withUpcoming > 0 && (
          <> · {text.recUpcoming.replace(
            '{count}', String(summary.withUpcoming))}</>
        )}
        {summary.openJoin > 0 && (
          <> · {text.recOpen.replace(
            '{count}', String(summary.openJoin))}</>
        )}
        {summary.newGroups30d > 0 && (
          <> · {text.recNew.replace(
            '{count}', String(summary.newGroups30d))}</>
        )}
      </p>
      <ul className="batch56-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch56-row-button"
              onClick={() => onOpenGroup(row.id)}>
              <strong>{row.name}</strong>
              <span>
                {text.recRowMeta
                  .replace('{topic}', topicLabel(row.topic))
                  .replace('{upcoming}', String(row.upcomingCount))}
                {row.memberCount !== null && (
                  <> · {text.recMembers.replace(
                    '{count}', String(row.memberCount))}</>
                )}
              </span>
              <span>
                {row.reasons.map((reason) => reasonLabel[reason])
                  .join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch56-note">{text.recNote}</p>
    </section>
  );
}

export function ClosingSoonPanel({
  meetups, topicLabel, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  topicLabel: (topic: string) => string;
  onOpenMeetup: (meetup: Meetup) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch56Tools;
  const summary = useMemo(() => summarizeClosingSoonMeetups({
    meetups: meetups ?? [],
  }), [meetups]);
  if (meetups === null || summary.quiet) return null;
  const byId = new Map(meetups.map((meetup) => [meetup.id, meetup]));
  return (
    <section className="batch56-panel" aria-label={text.closingTitle}>
      <h4 className="batch56-title">{text.closingTitle}</h4>
      <p className="batch56-note">
        {text.closingSummary.replace('{count}', String(summary.closing))}
        {summary.nearFull > 0 && (
          <> · {text.closingNearFull.replace(
            '{count}', String(summary.nearFull))}</>
        )}
        {summary.waitlisted > 0 && (
          <> · {text.closingWaitlisted.replace(
            '{count}', String(summary.waitlisted))}</>
        )}
        {summary.starting48h > 0 && (
          <> · {text.closingStarting.replace(
            '{count}', String(summary.starting48h))}</>
        )}
        {summary.free > 0 && (
          <> · {text.closingFree.replace(
            '{count}', String(summary.free))}</>
        )}
      </p>
      <ul className="batch56-rows">
        {summary.rows.map((row) => {
          const meetup = byId.get(row.id);
          return (
            <li key={row.id}>
              <button type="button" className="batch56-row-button"
                onClick={() => { if (meetup) onOpenMeetup(meetup); }}>
                <strong>{row.title}</strong>
                <span>
                  {text.closingRowMeta
                    .replace('{topic}', topicLabel(row.topic))
                    .replace('{group}', row.communityName)
                    .replace('{going}', String(row.goingCount))}
                  {' · '}{formatDateTime(
                    row.startsAt, locale, meetup?.timezone)}
                </span>
                <span>
                  {row.seatsLeft !== null && row.seatsLeft > 0
                    ? text.closingSeats.replace(
                      '{count}', String(row.seatsLeft))
                    : row.seatsLeft === 0
                      ? text.closingFull.replace(
                        '{count}', String(row.waitlistCount))
                      : row.hoursLeft <= 48
                        ? text.closingHours.replace(
                          '{count}', String(row.hoursLeft))
                        : text.closingDays.replace(
                          '{count}', String(Math.ceil(row.hoursLeft / 24)))}
                  {row.fillPercent !== null && (
                    <> · {text.closingFill.replace(
                      '{percent}', String(row.fillPercent))}</>
                  )}
                  {row.free && <> · {text.closingFreeBadge}</>}
                  {row.rsvpedByMe && <> · {text.closingJoined}</>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="batch56-note">{text.closingNote}</p>
    </section>
  );
}

export function AttendeeRegionsPanel({
  attendees,
}: {
  attendees: Attendee[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch56Tools;
  const [cities, setCities] = useState<Map<string, string> | null>(null);
  const [myCity, setMyCity] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !attendees || attendees.length === 0) return;
      const ids = [...new Set(attendees.map((a) => a.userId))];
      const [rows, mine] = await Promise.all([
        supabase.from('profiles').select('id,city').in('id', ids)
          .limit(1000),
        (async () => {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) return null;
          const { data } = await supabase.from('profiles')
            .select('city').eq('id', user.id).maybeSingle();
          return (data?.city as string | undefined) ?? '';
        })(),
      ]);
      if (cancelled || rows.error) return;
      setCities(new Map((rows.data ?? []).map((row: any) => [
        row.id as string, (row.city as string | null) ?? '',
      ])));
      if (mine !== null) setMyCity(mine);
    })();
    return () => { cancelled = true; };
  }, [attendees]);

  const summary = useMemo(() => summarizeAttendeeCommonRegions({
    attendees: (attendees ?? []).map((attendee) => ({
      userId: attendee.userId,
      displayName: attendee.displayName || attendee.username,
      city: cities?.get(attendee.userId) ?? '',
    })),
    myCity,
  }), [attendees, cities, myCity]);
  if (attendees === null || cities === null || summary.quiet) return null;
  return (
    <section className="batch56-panel" aria-label={text.regionTitle}>
      <h4 className="batch56-title">{text.regionTitle}</h4>
      <p className="batch56-note">
        {text.regionSummary
          .replace('{known}', String(summary.knownCity))
          .replace('{attendees}', String(summary.attendees))
          .replace('{regions}', String(summary.regions))}
        {summary.sharedRegionMembers > 0 && (
          <> · {text.regionShared.replace(
            '{count}', String(summary.sharedRegionMembers))}</>
        )}
        {summary.sharedPairs > 0 && (
          <> · {text.regionPairs.replace(
            '{count}', String(summary.sharedPairs))}</>
        )}
        {summary.sameAsMe > 0 && (
          <> · {text.regionSameAsMe.replace(
            '{count}', String(summary.sameAsMe))}</>
        )}
        {summary.unknownCity > 0 && (
          <> · {text.regionUnknown.replace(
            '{count}', String(summary.unknownCity))}</>
        )}
      </p>
      <ul className="batch56-rows">
        {summary.rows.map((row) => (
          <li key={row.city} className="batch56-row-card">
            <strong>
              {row.city}
              {row.mine && <> · {text.regionMine}</>}
            </strong>
            <span>
              {text.regionRow
                .replace('{count}', String(row.count))
                .replace('{percent}', String(row.sharePercent))}
              {row.names.length > 0 && (
                <> · {row.names.join(' · ')}</>
              )}
            </span>
            <span className="batch56-bar" aria-hidden="true">
              <span style={{ width: `${row.sharePercent}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="batch56-note">{text.regionNote}</p>
    </section>
  );
}

export function GroupNewMeetupsPanel({
  groupId, meetups, onOpenMeetup,
}: {
  groupId: string;
  meetups: Meetup[] | null;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch56Tools;
  const [seenIds, setSeenIds] = useState<string[] | null>(() => {
    try {
      return parseSeenMeetupIds(
        window.localStorage.getItem(groupMeetupsSeenKey(groupId)));
    } catch {
      return null;
    }
  });
  const summary = useMemo(() => summarizeGroupNewMeetups({
    meetups: meetups ?? [], seenIds,
  }), [meetups, seenIds]);

  // First visit: baseline only, so existing meetups are not "new".
  useEffect(() => {
    if (meetups === null || seenIds !== null) return;
    const ids = meetups.filter((meetup) => !meetup.past)
      .map((meetup) => meetup.id);
    try {
      window.localStorage.setItem(
        groupMeetupsSeenKey(groupId), serializeSeenMeetupIds(ids));
    } catch {
      // Device storage unavailable; baseline lasts for this session.
    }
    setSeenIds(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meetups === null, seenIds === null, groupId]);

  if (meetups === null || summary.quiet) return null;
  const markSeen = () => {
    const ids = meetups.filter((meetup) => !meetup.past)
      .map((meetup) => meetup.id);
    try {
      window.localStorage.setItem(
        groupMeetupsSeenKey(groupId), serializeSeenMeetupIds(ids));
    } catch {
      // Device storage unavailable; in-memory state still updates.
    }
    setSeenIds(ids);
  };
  return (
    <section className="batch56-panel" aria-label={text.groupNewTitle}>
      <h4 className="batch56-title">{text.groupNewTitle}</h4>
      <p className="batch56-note">
        {!summary.baselineReady
          ? text.groupNewFirstVisit
          : summary.newCount > 0
            ? text.groupNewSummary.replace(
              '{count}', String(summary.newCount))
            : text.groupNewNone}
        {' · '}{text.groupNewUpcoming.replace(
          '{count}', String(summary.upcoming))}
        {summary.thisWeek > 0 && (
          <> · {text.groupNewWeek.replace(
            '{count}', String(summary.thisWeek))}</>
        )}
        {summary.rsvped > 0 && (
          <> · {text.groupNewRsvped.replace(
            '{count}', String(summary.rsvped))}</>
        )}
      </p>
      <ul className="batch56-rows">
        {summary.rows.map((row) => (
          <li key={row.id}>
            <button type="button" className="batch56-row-button"
              onClick={() => onOpenMeetup(row.id)}>
              <strong>
                {row.title}
                {row.isNew && <> · {text.groupNewBadge}</>}
              </strong>
              <span>
                {formatDateTime(row.startsAt, locale)}
                {row.location ? ` · ${row.location}` : ''}
                {' · '}{text.groupNewGoing.replace(
                  '{count}', String(row.goingCount))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {summary.newCount > 0 && (
        <div className="batch56-actions">
          <button type="button" className="feed-chip" onClick={markSeen}>
            {text.groupNewMarkSeen}
          </button>
        </div>
      )}
      <p className="batch56-note">{text.groupNewNote}</p>
    </section>
  );
}

export function ChallengeRankingBoostPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch56Tools;
  const summary = useMemo(() => summarizeChallengeRankingBoost({
    participants: participants ?? [],
  }), [participants]);
  if (participants === null || summary.quiet) return null;
  return (
    <section className="batch56-panel" aria-label={text.rankingTitle}>
      <h4 className="batch56-title">{text.rankingTitle}</h4>
      <p className="batch56-note">
        {text.rankingSummary
          .replace('{participants}', String(summary.participants))
          .replace('{percent}', String(summary.averageProgress))}
        {summary.completed > 0 && (
          <> · {text.rankingCompleted.replace(
            '{count}', String(summary.completed))}</>
        )}
        {summary.notStarted > 0 && (
          <> · {text.rankingNotStarted.replace(
            '{count}', String(summary.notStarted))}</>
        )}
        {' · '}{text.rankingTop.replace(
          '{count}', String(summary.topCheckins))}
        {summary.tiedAtTop > 1 && (
          <> · {text.rankingTiedTop.replace(
            '{count}', String(summary.tiedAtTop))}</>
        )}
        {summary.longestStreak > 0 && (
          <> · {text.rankingStreak.replace(
            '{count}', String(summary.longestStreak))}</>
        )}
      </p>
      {summary.myRank !== null && (
        <p className="batch56-note">
          {text.rankingMine
            .replace('{rank}', String(summary.myRank))
            .replace('{count}', String(summary.myCheckins ?? 0))}
          {' · '}{summary.gapToNextRank !== null
            ? text.rankingGap.replace(
              '{count}', String(summary.gapToNextRank))
            : text.rankingFirst}
        </p>
      )}
      <ul className="batch56-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch56-row-card">
            <strong>
              {row.rank}. {row.displayName}
              {row.tied && <> · {text.rankingTied}</>}
            </strong>
            <span>
              {text.rankingRow
                .replace('{count}', String(row.checkinCount))
                .replace('{percent}', String(row.progress))}
            </span>
            <span className="batch56-bar" aria-hidden="true">
              <span style={{ width: `${row.progress}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <p className="batch56-note">{text.rankingNote}</p>
    </section>
  );
}

export function MyCommentActivityPanel() {
  const { copy } = useLocale();
  const text = copy.batch56Tools;
  const [rows, setRows] = useState<MyCommentRow[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyComments()
      .then((next) => { if (!cancelled) setRows(next); })
      .catch(() => { if (!cancelled) setRows([]); });
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeMyCommentActivity({
    comments: rows ?? [],
  }), [rows]);
  if (rows === null || summary.quiet) return null;
  return (
    <section className="batch56-panel" aria-label={text.commentTitle}>
      <h4 className="batch56-title">{text.commentTitle}</h4>
      <p className="batch56-note">
        {text.commentSummary
          .replace('{total}', String(summary.total))
          .replace('{posts}', String(summary.postsTouched))}
        {' · '}{text.commentWeek
          .replace('{count}', String(summary.comments7d))
          .replace('{prev}', String(summary.commentsPrev7d))}
        {' · '}{text.commentMonth.replace(
          '{count}', String(summary.comments30d))}
      </p>
      <p className="batch56-note">
        {text.commentReplies
          .replace('{count}', String(summary.replies))
          .replace('{percent}', String(summary.replyPercent))}
        {' · '}{text.commentActiveDays.replace(
          '{count}', String(summary.activeDays30d))}
        {summary.longestStreakDays > 1 && (
          <> · {text.commentStreak.replace(
            '{count}', String(summary.longestStreakDays))}</>
        )}
        {' · '}{text.commentAverage.replace(
          '{count}', String(summary.averageLength))}
        {summary.mostOnOnePost > 1 && (
          <> · {text.commentMost.replace(
            '{count}', String(summary.mostOnOnePost))}</>
        )}
      </p>
      <p className="batch56-note">
        {text.commentNote.replace('{count}', String(rows.length))}
      </p>
    </section>
  );
}
