import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import { localDateString } from '../challenges/challengesApi';
import type { Challenge } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type {
  Attendee, CommunityMember, CommunityPost, Group, Meetup,
} from '../meetups/meetupsApi';
import {
  GREETING_OPENED_KEY, parseGreetingOpened, rankGreetingCandidates,
  recordGreetingOpened, summarizeCalendarPace, summarizeCategoryDetail,
  summarizeQuestionBoost, summarizeRankingBreadth, summarizeWeeklyBoost,
  type GreetingOpened,
} from './batch52Tools';

/**
 * Batch unit 52 panels, six units, no migration:
 * 1. Question boost under the daily question (loaded feed rows).
 * 2. Category detail summary in explore (shown lists only).
 * 3. Greeting starters on the meetup attendee list, with a
 *    device-only "conversation opened" record.
 * 4. Ranking breadth under the group member ranking.
 * 5. Calendar pace under the challenge streak calendar.
 * 6. Weekly boost inside the home weekly summary.
 */

export function QuestionBoostPanel({ posts }: { posts: FeedPost[] | null }) {
  const { copy } = useLocale();
  const text = copy.batch52Tools;
  const boost = useMemo(
    () => summarizeQuestionBoost({ posts: posts ?? [] }), [posts]);
  if (posts === null) return null;
  const stateLine = {
    none: text.questionStateNone,
    first: text.questionStateFirst,
    active: text.questionStateActive,
    answered: text.questionStateAnswered,
  }[boost.state];
  return (
    <div className="batch52-panel">
      <p className="batch52-note">
        {text.questionSummary
          .replace('{count}', String(boost.answersToday))
          .replace('{authors}', String(boost.authorsToday))
          .replace('{reactions}', String(boost.reactionsToday))}
        {boost.answersYesterday > 0 && (
          <> · {text.questionYesterday.replace(
            '{count}', String(boost.answersYesterday))}</>
        )}
        {boost.latestAuthor && (
          <> · {text.questionLatest.replace('{name}', boost.latestAuthor)}</>
        )}
      </p>
      <p className="batch52-note">
        {stateLine}
        {boost.myAnswerDays7d > 0 && (
          <> {text.questionMyDays.replace(
            '{count}', String(boost.myAnswerDays7d))}</>
        )}
      </p>
      <p className="batch52-note">{text.questionNote}</p>
    </div>
  );
}

export function CategoryDetailSummaryPanel({
  meetups, groups, challenges, posts, topicLabel,
}: {
  meetups: Meetup[];
  groups: Group[];
  challenges: Challenge[];
  posts: FeedPost[];
  topicLabel: (topic: string) => string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch52Tools;
  const summary = useMemo(() => summarizeCategoryDetail({
    meetups, groups, challenges, posts,
  }), [meetups, groups, challenges, posts]);
  const sectionLabel = {
    meetups: text.categorySectionMeetups,
    groups: text.categorySectionGroups,
    challenges: text.categorySectionChallenges,
    posts: text.categorySectionPosts,
  };
  return (
    <section className="batch52-panel" aria-label={text.categoryTitle}>
      <h4 className="batch52-title">{text.categoryTitle}</h4>
      {summary.quiet ? (
        <p className="feed-empty">{text.categoryQuiet}</p>
      ) : (
        <>
          <p className="batch52-note">
            {text.categorySummary
              .replace('{meetups}', String(summary.meetups))
              .replace('{groups}', String(summary.groups))
              .replace('{challenges}', String(summary.challenges))
              .replace('{posts}', String(summary.posts))}
          </p>
          <ul className="batch52-lines">
            {summary.nextMeetupAt && (
              <li>{text.categoryNext.replace(
                '{date}',
                formatDateTime(
                  summary.nextMeetupAt, locale, viewerTimeZone()))}
                {summary.freeMeetups > 0 && (
                  <> · {text.categoryFree.replace(
                    '{count}', String(summary.freeMeetups))}</>
                )}
                {summary.goingTotal > 0 && (
                  <> · {text.categoryGoing.replace(
                    '{count}', String(summary.goingTotal))}</>
                )}
                {summary.cappedMeetups > 0 && (
                  <> · {text.categorySeats.replace(
                    '{count}', String(summary.seatsLeft))}</>
                )}
              </li>
            )}
            {summary.knownGroupMembers > 0 && (
              <li>{text.categoryMembers.replace(
                '{count}', String(summary.knownGroupMembers))}
                {summary.groupsWithUnknownMembers > 0 && (
                  <> · {text.categoryMembersUnknown.replace(
                    '{count}',
                    String(summary.groupsWithUnknownMembers))}</>
                )}
              </li>
            )}
            {summary.activeChallengeParticipants > 0 && (
              <li>{text.categoryParticipants.replace(
                '{count}', String(summary.activeChallengeParticipants))}</li>
            )}
            {summary.postReactions > 0 && (
              <li>{text.categoryReactions.replace(
                '{count}', String(summary.postReactions))}</li>
            )}
            {summary.busiestTopic && (
              <li>{text.categoryBusiest.replace(
                '{topic}', topicLabel(summary.busiestTopic))}</li>
            )}
            {summary.emptySections.length > 0 && (
              <li>{text.categoryEmptySections.replace(
                '{sections}',
                summary.emptySections
                  .map((section) => sectionLabel[section]).join(' · '))}</li>
            )}
          </ul>
          <p className="batch52-note">{text.categoryNote}</p>
        </>
      )}
    </section>
  );
}

export function GreetingStartersPanel({
  meetupId, meetupTitle, meetupTopic, attendees, myUserId,
  myInterests, topicLabel, onMessageMember,
}: {
  meetupId: string;
  meetupTitle: string;
  meetupTopic: string;
  attendees: Attendee[];
  myUserId: string | null;
  myInterests: string[];
  topicLabel: (topic: string) => string;
  onMessageMember: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch52Tools;
  const [opened, setOpened] = useState<GreetingOpened>(() => {
    try {
      return parseGreetingOpened(
        window.localStorage.getItem(GREETING_OPENED_KEY));
    } catch {
      return {};
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const candidates = useMemo(() => rankGreetingCandidates({
    attendees, myUserId, myInterests, meetupTopic,
  }), [attendees, myUserId, myInterests, meetupTopic]);
  if (candidates.length === 0) return null;
  const openedHere = new Set(opened[meetupId] ?? []);

  const greetingLine = (candidate: (typeof candidates)[number]) => {
    const name = candidate.displayName || candidate.username;
    if (candidate.sharedTopics.length > 0) {
      return text.greetingLineShared
        .replace('{name}', name)
        .replace('{topic}', topicLabel(candidate.sharedTopics[0]))
        .replace('{title}', meetupTitle);
    }
    return text.greetingLinePlain
      .replace('{name}', name)
      .replace('{title}', meetupTitle);
  };

  const openConversation = (userId: string) => {
    const next = recordGreetingOpened(opened, meetupId, userId);
    setOpened(next);
    try {
      window.localStorage.setItem(
        GREETING_OPENED_KEY, JSON.stringify(next));
    } catch {
      // Device record is best-effort; the conversation still opens.
    }
    onMessageMember(userId);
  };

  const copyLine = async (candidate: (typeof candidates)[number]) => {
    try {
      await navigator.clipboard.writeText(greetingLine(candidate));
      setCopiedId(candidate.userId);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <section className="batch52-panel" aria-label={text.greetingTitle}>
      <h4 className="batch52-title">{text.greetingTitle}</h4>
      <p className="batch52-note">{text.greetingNote}</p>
      <ul className="batch52-rows">
        {candidates.map((candidate) => (
          <li key={candidate.userId} className="batch52-row-card">
            <span className="batch52-row-main">
              <strong>
                {candidate.displayName || candidate.username}
                {openedHere.has(candidate.userId) && (
                  <> · {text.greetingOpened}</>
                )}
              </strong>
              <span>
                {candidate.sharedTopics.length > 0
                  ? text.greetingShared.replace(
                    '{topics}',
                    candidate.sharedTopics.map(topicLabel).join(' · '))
                  : candidate.topicMatch
                    ? text.greetingTopicMatch.replace(
                      '{topic}', topicLabel(meetupTopic))
                    : text.greetingNoSignal}
              </span>
              <span className="batch52-quote">
                {greetingLine(candidate)}
              </span>
            </span>
            <span className="batch52-actions">
              <button type="button" className="feed-chip"
                onClick={() => void copyLine(candidate)}>
                {copiedId === candidate.userId
                  ? text.greetingCopied : text.greetingCopy}
              </button>
              <button type="button" className="feed-chip is-on"
                onClick={() => openConversation(candidate.userId)}>
                {text.greetingOpen}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RankingBreadthPanel({
  members, posts,
}: {
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch52Tools;
  const breadth = useMemo(() => summarizeRankingBreadth({
    members: members ?? [], posts: posts ?? [],
  }), [members, posts]);
  if (members === null || posts === null) return null;
  const levelLine = {
    quiet: text.rankingLevelQuiet,
    narrow: text.rankingLevelNarrow,
    broad: text.rankingLevelBroad,
  }[breadth.level];
  return (
    <section className="batch52-panel" aria-label={text.rankingTitle}>
      <h4 className="batch52-title">{text.rankingTitle}</h4>
      <p className="batch52-note">
        {text.rankingSummary
          .replace('{authors}', String(breadth.authors30d))
          .replace('{members}', String(breadth.activeMembers))
          .replace('{percent}', String(breadth.authorSharePercent))}
      </p>
      <span className="batch52-bar" aria-hidden="true">
        <span style={{ width: `${breadth.authorSharePercent}%` }} />
      </span>
      <ul className="batch52-lines">
        <li>{levelLine}</li>
        {breadth.boardPosts30d > 0 && (
          <li>{text.rankingPosts
            .replace('{count}', String(breadth.boardPosts30d))
            .replace('{percent}', String(breadth.topAuthorSharePercent))}
            {breadth.photoPosts30d > 0 && (
              <> · {text.rankingPhotos.replace(
                '{count}', String(breadth.photoPosts30d))}</>
            )}
            {breadth.announcements30d > 0 && (
              <> · {text.rankingAnnouncements.replace(
                '{count}', String(breadth.announcements30d))}</>
            )}
          </li>
        )}
        <li>{text.rankingQuiet.replace(
          '{count}', String(breadth.quietMembers))}
          {breadth.newMembers30d > 0 && (
            <> · {text.rankingNew.replace(
              '{count}', String(breadth.newMembers30d))}</>
          )}
        </li>
        {breadth.myPostRank !== null && (
          <li>{text.rankingMine
            .replace('{count}', String(breadth.myPosts30d))
            .replace('{rank}', String(breadth.myPostRank))}</li>
        )}
      </ul>
      <p className="batch52-note">{text.rankingNote}</p>
    </section>
  );
}

export function CalendarPacePanel({
  startsOn, endsOn, checkedDates,
}: {
  startsOn: string;
  endsOn: string;
  checkedDates: string[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch52Tools;
  const pace = useMemo(() => summarizeCalendarPace({
    startsOn, endsOn,
    checkedDates: checkedDates ?? [],
    today: localDateString(),
  }), [startsOn, endsOn, checkedDates]);
  if (checkedDates === null || pace.totalDays === 0) return null;
  // copy.batch12Tools.weekdays is Sunday-first; pace is Monday-first.
  const sundayFirst = copy.batch12Tools.weekdays;
  const mondayFirst = [...sundayFirst.slice(1), sundayFirst[0]];
  return (
    <section className="batch52-panel" aria-label={text.calendarTitle}>
      <h4 className="batch52-title">{text.calendarTitle}</h4>
      {pace.state === 'notStarted' ? (
        <p className="batch52-note">{text.calendarNotStarted.replace(
          '{count}', String(pace.totalDays))}</p>
      ) : (
        <>
          <p className="batch52-note">
            {text.calendarSummary
              .replace('{checked}', String(pace.checkedDays))
              .replace('{elapsed}', String(pace.elapsedDays))
              .replace('{percent}', String(pace.ratePercent))}
          </p>
          <span className="batch52-bar" aria-hidden="true">
            <span style={{ width: `${pace.ratePercent}%` }} />
          </span>
          <ul className="batch52-lines">
            {pace.state === 'complete' ? (
              <li>{text.calendarComplete}</li>
            ) : pace.state === 'ended' ? (
              <li>{text.calendarEnded
                .replace('{checked}', String(pace.checkedDays))
                .replace('{total}', String(pace.totalDays))}</li>
            ) : (
              <>
                <li>{pace.neededFor80 === 0
                  ? text.calendar80Done
                  : pace.canReach80
                    ? text.calendar80Needed.replace(
                      '{count}', String(pace.neededFor80))
                    : text.calendar80Hard}</li>
                <li>{text.calendarProjected
                  .replace('{count}', String(pace.projectedTotal))
                  .replace('{total}', String(pace.totalDays))}
                  {pace.daysAfterToday > 0 && (
                    <> · {text.calendarDaysLeft.replace(
                      '{count}', String(pace.daysAfterToday))}</>
                  )}
                </li>
              </>
            )}
            {pace.bestWeekday !== null && (
              <li>{text.calendarBestWeekday.replace(
                '{weekday}', mondayFirst[pace.bestWeekday])}</li>
            )}
          </ul>
        </>
      )}
      <p className="batch52-note">{text.calendarNote}</p>
    </section>
  );
}

export function WeeklyBoostPanel({
  posts, meetups, challenges,
}: {
  posts: FeedPost[] | null;
  meetups: Meetup[] | null;
  challenges: Challenge[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch52Tools;
  const boost = useMemo(() => summarizeWeeklyBoost({
    posts: posts ?? [], meetups: meetups ?? [],
    challenges: challenges ?? [],
  }), [posts, meetups, challenges]);
  if (posts === null || meetups === null || challenges === null) {
    return null;
  }
  const trend = (value: number) => (value > 0
    ? text.weeklyTrendUp.replace('{count}', String(value))
    : value < 0
      ? text.weeklyTrendDown.replace('{count}', String(value))
      : text.weeklyTrendSame);
  return (
    <div className="batch52-panel">
      <h4 className="batch52-title">{text.weeklyTitle}</h4>
      {boost.quiet && boost.myPostsLastWeek === 0 ? (
        <p className="batch52-note">{text.weeklyQuiet}</p>
      ) : (
        <ul className="batch52-lines">
          <li>{text.weeklyPosts
            .replace('{count}', String(boost.myPostsThisWeek))
            .replace('{last}', String(boost.myPostsLastWeek))}
            {' · '}{trend(boost.postsTrend)}
            {boost.activeDaysThisWeek > 0 && (
              <> · {text.weeklyActiveDays.replace(
                '{count}', String(boost.activeDaysThisWeek))}</>
            )}
          </li>
          <li>{text.weeklyReactions
            .replace('{count}', String(boost.reactionsThisWeek))
            .replace('{last}', String(boost.reactionsLastWeek))}
            {' · '}{trend(boost.reactionsTrend)}
            {boost.bestPostReactions > 0 && (
              <> · {text.weeklyBest.replace(
                '{count}', String(boost.bestPostReactions))}</>
            )}
          </li>
          {boost.meetupsNextWeek > 0 && (
            <li>{text.weeklyNextMeetups.replace(
              '{count}', String(boost.meetupsNextWeek))}</li>
          )}
          {boost.checkinsWaitingToday > 0 && (
            <li>{text.weeklyCheckinsWaiting.replace(
              '{count}', String(boost.checkinsWaitingToday))}</li>
          )}
        </ul>
      )}
      <p className="batch52-note">{text.weeklyNote}</p>
    </div>
  );
}
