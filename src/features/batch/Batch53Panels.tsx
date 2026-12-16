import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { Challenge, ChallengeCheckin } from '../challenges/challengesApi';
import type { CheerComment } from '../challenges/challengeDetail';
import type { FeedPost } from '../feed/feedApi';
import type {
  CommunityPost, Group, Meetup,
} from '../meetups/meetupsApi';
import type { ConversationSummary } from '../social/socialApi';
import {
  HOME_LAST_VISIT_KEY, PREP_CHECKS_KEY, PREP_CHECK_IDS,
  parsePrepChecks, rankSearchTopics, summarizeAnnouncementCollection,
  summarizeMeetupPrep, summarizeNewPosts, summarizeParticipantCheers,
  summarizeUnreadCleanup, togglePrepCheck,
  type PrepCheckId, type PrepChecks,
} from './batch53Tools';

/**
 * Batch unit 53 panels, six units, no migration:
 * 1. New-post card in the home news section (device baseline).
 * 2. Search topics worth finding, under explore popular chips.
 * 3. Meetup prep checklist on the meetup detail.
 * 4. Announcement collection summary above group announcements.
 * 5. Participant cheer coverage under the cheer summary.
 * 6. Unread cleanup above the conversation list.
 */

export function NewPostsPanel({
  posts, interests, onOpenPost,
}: {
  posts: FeedPost[] | null;
  interests: string[];
  onOpenPost: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch53Tools;
  const [lastVisitAt, setLastVisitAt] = useState<string | null>(() => {
    try {
      const stored = window.localStorage.getItem(HOME_LAST_VISIT_KEY);
      if (!stored) {
        // First visit: baseline starts now so old posts do not
        // arrive as a pile of "new" badges.
        window.localStorage.setItem(
          HOME_LAST_VISIT_KEY, new Date().toISOString());
      }
      return stored;
    } catch {
      return null;
    }
  });
  const summary = useMemo(() => summarizeNewPosts({
    posts: (posts ?? []).map((post) => ({
      ...post, photoCount: post.imageUrls.length,
    })),
    lastVisitAt, myInterests: interests,
  }), [posts, lastVisitAt, interests]);
  if (posts === null) return null;

  const markSeen = () => {
    const now = new Date().toISOString();
    setLastVisitAt(now);
    try {
      window.localStorage.setItem(HOME_LAST_VISIT_KEY, now);
    } catch {
      // Device record is best-effort.
    }
  };
  const postById = new Map(posts.map((post) => [post.id, post]));

  return (
    <section className="batch53-panel" aria-label={text.newPostsTitle}>
      <h4 className="batch53-title">{text.newPostsTitle}</h4>
      {summary.firstVisit ? (
        <p className="batch53-note">{text.newPostsFirst}</p>
      ) : summary.quiet ? (
        <p className="batch53-note">{text.newPostsQuiet}</p>
      ) : (
        <>
          <p className="batch53-note">
            {text.newPostsSummary
              .replace('{count}', String(summary.newCount))
              .replace('{authors}', String(summary.authorCount))}
            {summary.interestCount > 0 && (
              <> · {text.newPostsInterest.replace(
                '{count}', String(summary.interestCount))}</>
            )}
            {summary.photoCount > 0 && (
              <> · {text.newPostsPhoto.replace(
                '{count}', String(summary.photoCount))}</>
            )}
            {summary.capped && <> · {text.newPostsCapped}</>}
          </p>
          <ul className="batch53-rows">
            {summary.latest.map((row) => {
              const post = postById.get(row.id);
              return (
                <li key={row.id}>
                  <button type="button" className="batch53-row-button"
                    onClick={() => { if (post) onOpenPost(post); }}>
                    <strong>{row.authorName}</strong>
                    <span>{row.snippet}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="batch53-actions">
            <button type="button" className="feed-chip"
              onClick={markSeen}>
              {text.newPostsMarkSeen}
            </button>
          </div>
        </>
      )}
      <p className="batch53-note">{text.newPostsNote}</p>
    </section>
  );
}

export function SearchTopicsPanel({
  meetups, groups, challenges, popularOrder, topicLabel, onPickTopic,
}: {
  meetups: Meetup[] | null;
  groups: Group[] | null;
  challenges: Challenge[] | null;
  popularOrder: string[];
  topicLabel: (topic: string) => string;
  onPickTopic: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch53Tools;
  const rows = useMemo(() => rankSearchTopics({
    meetups: meetups ?? [], groups: groups ?? [],
    challenges: challenges ?? [], popularOrder,
  }), [meetups, groups, challenges, popularOrder]);
  if (meetups === null || groups === null || challenges === null
    || rows.length === 0) {
    return null;
  }
  return (
    <section className="batch53-panel" aria-label={text.searchTopicsTitle}>
      <h4 className="batch53-title">{text.searchTopicsTitle}</h4>
      <ul className="batch53-rows">
        {rows.map((row) => (
          <li key={row.topic}>
            <button type="button" className="batch53-row-button"
              onClick={() => onPickTopic(row.topic)}>
              <strong>{topicLabel(row.topic)}</strong>
              <span>
                {text.searchTopicsRow
                  .replace('{meetups}', String(row.meetupsUpcoming))
                  .replace('{groups}', String(row.groups))
                  .replace('{challenges}', String(row.challengesActive))}
                {row.meetupsSoon7d > 0 && (
                  <> · {text.searchTopicsSoon.replace(
                    '{count}', String(row.meetupsSoon7d))}</>
                )}
                {row.popularRank !== null && (
                  <> · {text.searchTopicsPopular.replace(
                    '{rank}', String(row.popularRank))}</>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch53-note">{text.searchTopicsNote}</p>
    </section>
  );
}

export function MeetupPrepPanel({ meetup }: { meetup: Meetup }) {
  const { copy } = useLocale();
  const text = copy.batch53Tools;
  const [checks, setChecks] = useState<PrepChecks>(() => {
    try {
      return parsePrepChecks(
        window.localStorage.getItem(PREP_CHECKS_KEY));
    } catch {
      return {};
    }
  });
  const prep = useMemo(() => summarizeMeetupPrep({
    startsAt: meetup.startsAt,
    location: meetup.location,
    capacity: meetup.capacity,
    goingCount: meetup.goingCount,
    waitlistCount: meetup.waitlistCount,
    priceKrw: meetup.priceKrw,
    rsvpedByMe: meetup.rsvpedByMe,
    mine: meetup.mine,
    checked: checks[meetup.id] ?? [],
  }), [meetup, checks]);
  if (meetup.sample || meetup.seed || prep.hoursUntil === null
    || !(meetup.rsvpedByMe || meetup.mine || meetup.member)) {
    return null;
  }
  const checkLabel: Record<PrepCheckId, string> = {
    route: text.prepCheckRoute,
    supplies: text.prepCheckSupplies,
    calendar: text.prepCheckCalendar,
    weather: text.prepCheckWeather,
  };
  const toggle = (check: PrepCheckId) => {
    const next = togglePrepCheck(checks, meetup.id, check);
    setChecks(next);
    try {
      window.localStorage.setItem(PREP_CHECKS_KEY, JSON.stringify(next));
    } catch {
      // Device record is best-effort.
    }
  };
  return (
    <section className="batch53-panel" aria-label={text.prepTitle}>
      <h4 className="batch53-title">{text.prepTitle}</h4>
      <p className="batch53-note">
        {text.prepSummary
          .replace('{percent}', String(prep.percent))
          .replace('{going}', String(prep.goingCount))}
        {prep.hoursUntil !== null && (
          <> · {text.prepHours.replace(
            '{count}', String(prep.hoursUntil))}</>
        )}
      </p>
      <span className="batch53-bar" aria-hidden="true">
        <span style={{ width: `${prep.percent}%` }} />
      </span>
      <ul className="batch53-lines">
        {prep.startsSoon24h && <li>{text.prepSoon}</li>}
        <li>{prep.locationKnown
          ? text.prepLocationKnown : text.prepLocationUnknown}</li>
        <li>{prep.seatConfirmed
          ? text.prepSeatConfirmed : text.prepSeatWaiting}
          {prep.seatsLeft !== null && (
            <> · {text.prepSeatsLeft.replace(
              '{count}', String(prep.seatsLeft))}</>
          )}
          {prep.waitlistCount > 0 && (
            <> · {text.prepWaitlist.replace(
              '{count}', String(prep.waitlistCount))}</>
          )}
          {prep.free && <> · {text.prepFree}</>}
        </li>
        {prep.ready && <li>{text.prepReady}</li>}
      </ul>
      <div className="batch53-actions">
        {PREP_CHECK_IDS.map((check) => {
          const done = prep.doneChecks.includes(check);
          return (
            <button key={check} type="button" aria-pressed={done}
              className={done ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => toggle(check)}>
              {done ? '✓ ' : ''}{checkLabel[check]}
            </button>
          );
        })}
      </div>
      <p className="batch53-note">{text.prepNote}</p>
    </section>
  );
}

export function AnnouncementCollectionPanel({
  announcements, unreadIds,
}: {
  announcements: CommunityPost[] | null;
  unreadIds: string[];
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch53Tools;
  const summary = useMemo(() => summarizeAnnouncementCollection({
    announcements: announcements ?? [], unreadIds,
  }), [announcements, unreadIds]);
  if (announcements === null || summary.quiet) return null;
  const kindLines: [string, number][] = [
    [text.announcementKindRules, summary.byKind.rules],
    [text.announcementKindSupplies, summary.byKind.supplies],
    [text.announcementKindChange, summary.byKind.change],
    [text.announcementKindWelcome, summary.byKind.welcome],
    [text.announcementKindOther, summary.byKind.other],
  ];
  return (
    <section className="batch53-panel"
      aria-label={text.announcementsTitle}>
      <h4 className="batch53-title">{text.announcementsTitle}</h4>
      <p className="batch53-note">
        {text.announcementsSummary
          .replace('{count}', String(summary.total))
          .replace('{pinned}', String(summary.pinned))
          .replace('{recent}', String(summary.recent30d))}
        {summary.unread > 0 && (
          <> · {text.announcementsUnread.replace(
            '{count}', String(summary.unread))}</>
        )}
      </p>
      <ul className="batch53-lines">
        <li>
          {kindLines
            .filter(([, count]) => count > 0)
            .map(([label, count]) => label.replace(
              '{count}', String(count)))
            .join(' · ')}
        </li>
        <li>{text.announcementsAuthors.replace(
          '{count}', String(summary.authors))}
          {summary.photoCount > 0 && (
            <> · {text.announcementsPhoto.replace(
              '{count}', String(summary.photoCount))}</>
          )}
        </li>
        {summary.latestAt && (
          <li>{text.announcementsLatest.replace(
            '{date}',
            formatDateTime(summary.latestAt, locale, viewerTimeZone()))}
          </li>
        )}
        {summary.oldestUnreadAt && (
          <li>{text.announcementsOldestUnread.replace(
            '{date}',
            formatDateTime(
              summary.oldestUnreadAt, locale, viewerTimeZone()))}
          </li>
        )}
      </ul>
      <p className="batch53-note">{text.announcementsNote}</p>
    </section>
  );
}

export function ParticipantCheersPanel({
  checkins, cheers,
}: {
  checkins: ChallengeCheckin[] | null;
  cheers: Record<string, CheerComment[]>;
}) {
  const { copy } = useLocale();
  const text = copy.batch53Tools;
  const summary = useMemo(() => summarizeParticipantCheers({
    checkins: checkins ?? [], cheers,
  }), [checkins, cheers]);
  if (checkins === null || summary.quiet) return null;
  return (
    <section className="batch53-panel" aria-label={text.cheerTitle}>
      <h4 className="batch53-title">{text.cheerTitle}</h4>
      <p className="batch53-note">
        {text.cheerSummary
          .replace('{count}', String(summary.totalCheers))
          .replace('{covered}', String(summary.coveredParticipants))
          .replace('{participants}', String(summary.participants))
          .replace('{percent}', String(summary.coveragePercent))}
        {summary.myCheersGiven > 0 && (
          <> · {text.cheerMine.replace(
            '{count}', String(summary.myCheersGiven))}</>
        )}
      </p>
      <span className="batch53-bar" aria-hidden="true">
        <span style={{ width: `${summary.coveragePercent}%` }} />
      </span>
      <ul className="batch53-lines">
        {summary.needsCheer.length > 0 ? (
          <li>{text.cheerNeeds.replace(
            '{names}',
            summary.needsCheer.map((row) => row.displayName).join(' · '))}
          </li>
        ) : (
          <li>{text.cheerAllCovered}</li>
        )}
        {summary.topGiver && (
          <li>{text.cheerTopGiver
            .replace('{name}', summary.topGiver.displayName)
            .replace('{count}', String(summary.topGiver.count))}</li>
        )}
      </ul>
      <p className="batch53-note">{text.cheerNote}</p>
    </section>
  );
}

export function UnreadCleanupPanel({
  conversations, pinnedIds, oldestFirst, onToggleOldestFirst,
  onOpenConversation,
}: {
  conversations: ConversationSummary[] | null;
  pinnedIds: string[];
  oldestFirst: boolean;
  onToggleOldestFirst: () => void;
  onOpenConversation: (id: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch53Tools;
  const summary = useMemo(() => summarizeUnreadCleanup({
    conversations: conversations ?? [], pinnedIds,
  }), [conversations, pinnedIds]);
  if (conversations === null || summary.quiet) return null;
  return (
    <section className="batch53-panel" aria-label={text.unreadTitle}>
      <h4 className="batch53-title">{text.unreadTitle}</h4>
      <p className="batch53-note">
        {text.unreadSummary
          .replace('{conversations}', String(summary.unreadConversations))
          .replace('{count}', String(summary.unreadMessages))}
        {' · '}{text.unreadDirectGroup
          .replace('{direct}', String(summary.directUnread))
          .replace('{group}', String(summary.groupUnread))}
        {summary.pinnedUnread > 0 && (
          <> · {text.unreadPinned.replace(
            '{count}', String(summary.pinnedUnread))}</>
        )}
      </p>
      <ul className="batch53-lines">
        <li>{text.unreadAge
          .replace('{fresh}', String(summary.freshCount))
          .replace('{week}', String(summary.weekCount))
          .replace('{older}', String(summary.olderCount))}</li>
        {summary.oldest && (
          <li>{text.unreadOldest
            .replace('{name}', summary.oldest.title)
            .replace('{days}', String(summary.oldest.days))}</li>
        )}
        {summary.biggest
          && summary.biggest.id !== summary.oldest?.id && (
          <li>{text.unreadBiggest
            .replace('{name}', summary.biggest.title)
            .replace('{count}', String(summary.biggest.count))}</li>
        )}
      </ul>
      <div className="batch53-actions">
        {summary.oldest && (
          <button type="button" className="feed-chip is-on"
            onClick={() => onOpenConversation(summary.oldest!.id)}>
            {text.unreadOpenOldest}
          </button>
        )}
        <button type="button" aria-pressed={oldestFirst}
          className={oldestFirst ? 'feed-chip is-on' : 'feed-chip'}
          onClick={onToggleOldestFirst}>
          {text.unreadOldestFirst}
        </button>
      </div>
      <p className="batch53-note">{text.unreadNote}</p>
    </section>
  );
}
