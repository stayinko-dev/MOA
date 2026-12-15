import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import type { Challenge } from '../challenges/challengesApi';
import { localDateString } from '../challenges/challengesApi';
import type { CommunityPost, Meetup } from '../meetups/meetupsApi';
import type { Attendee, EventReview } from '../meetups/meetupsApi';
import { getInviteLink, shareLink } from '../social/socialApi';
import {
  challengeInvitePlan, fillChallengeInviteText, groupPopularPosts,
  summarizeReviewPrompt, type ChallengeInviteTemplateKind,
  type GroupPopularReason,
} from './batch17Tools';

/**
 * Batch unit 17 panels, no migration:
 * 1. Post-meetup review prompt inside the reviews section:
 *    coverage from loaded attendees/reviews, quick phrases
 *    into the existing review form, and a message nudge for
 *    attendees who have not reviewed yet.
 * 2. Group popular posts above the group board, scored from
 *    stored signals only (the board has no likes) with the
 *    basis disclosed; tapping scrolls to the post.
 * 3. Challenge together-invite: milestone progress, urgency,
 *    and honest share templates over the existing invite
 *    link. Ended/seed challenges explain instead of sharing.
 */

export function ReviewPromptPanel({
  meetup, attendees, reviews, myUserId,
  onPickPhrase, onMessageMember,
}: {
  meetup: Meetup;
  attendees: Attendee[] | null;
  reviews: EventReview[] | null;
  myUserId: string | null;
  onPickPhrase: (phrase: string) => void;
  onMessageMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch17Tools;
  const summary = useMemo(() => summarizeReviewPrompt({
    past: meetup.past,
    sample: meetup.sample,
    seed: meetup.seed,
    startsAt: meetup.startsAt,
    iAmGoing: meetup.rsvpedByMe,
    myUserId,
    attendees: (attendees ?? []).map((row) => ({
      userId: row.userId,
      displayName: row.displayName || row.username,
    })),
    reviews: reviews ?? [],
  }), [meetup, attendees, reviews, myUserId]);
  if (!summary.eligible || attendees === null || reviews === null) {
    return null;
  }
  return (
    <div className="ops-panel" aria-label={text.reviewPromptTitle}>
      <h3>{text.reviewPromptTitle}</h3>
      <p className="ops-panel-note">
        {summary.allReviewed
          ? text.reviewPromptAllDone
          : summary.myReviewDone
            ? text.reviewPromptMineDone
            : summary.fresh && summary.daysSince !== null
              ? text.reviewPromptFresh.replace(
                '{days}', String(summary.daysSince))
              : text.reviewPromptLater}
      </p>
      {summary.coveragePercent !== null && (
        <p className="ops-panel-note">
          {text.reviewPromptCoverage
            .replace('{reviewed}', String(summary.reviewedCount))
            .replace('{total}', String(summary.attendeeCount))
            .replace('{percent}', String(summary.coveragePercent))}
          {summary.averageRating !== null && (
            <> · ★ {summary.averageRating.toFixed(1)}</>
          )}
        </p>
      )}
      {!summary.myReviewDone && (
        <>
          <p className="feed-field-label">{text.reviewPromptPhrases}</p>
          <div className="feed-chips" role="group"
            aria-label={text.reviewPromptPhrases}>
            {text.reviewPhrases.map((phrase) => (
              <button key={phrase} type="button" className="feed-chip"
                onClick={() => onPickPhrase(phrase)}>
                {phrase}
              </button>
            ))}
          </div>
        </>
      )}
      {summary.pendingAttendees.length > 0 && (
        <>
          <p className="ops-panel-note">{text.reviewPromptPending}</p>
          <ul className="meetup-members">
            {summary.pendingAttendees.map((person) => (
              <li key={person.userId}>
                <span className="meetup-member-name">
                  {person.displayName}
                </span>
                {onMessageMember && (
                  <button type="button" className="feed-chip"
                    aria-label={`${text.reviewPromptNudge} ${person.displayName}`}
                    onClick={() => onMessageMember(person.userId)}>
                    {text.reviewPromptNudge}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const REASON_KEYS: Record<GroupPopularReason, string> = {
  pinned: 'groupPopularReasonPinned',
  announcement: 'groupPopularReasonAnnouncement',
  photo: 'groupPopularReasonPhoto',
  review: 'groupPopularReasonReview',
  question: 'groupPopularReasonQuestion',
  recent: 'groupPopularReasonRecent',
};

export function GroupPopularPostsPanel({ posts, onOpenPost }: {
  posts: CommunityPost[] | null;
  onOpenPost: (postId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch17Tools;
  const summary = useMemo(() => groupPopularPosts(
    (posts ?? []).map((post) => ({
      id: post.id,
      body: post.body,
      displayName: post.displayName || post.username,
      createdAt: post.createdAt,
      kind: post.kind,
      pinnedAt: post.pinnedAt,
      category: post.category,
      hasPhoto: Boolean(post.photoUrl || post.photoPath),
    })),
  ), [posts]);
  if (!posts || summary.posts.length === 0) return null;
  return (
    <section className="ops-panel" aria-label={text.groupPopularTitle}>
      <h3>{text.groupPopularTitle}</h3>
      <p className="ops-panel-note">{text.groupPopularNote}</p>
      <div className="home-card-list">
        {summary.posts.map((post) => (
          <button key={post.id} type="button" className="home-card"
            onClick={() => onOpenPost(post.id)}>
            <span className="home-card-main">
              <span className="home-card-kicker">
                {post.reasons
                  .map((reason) => text[
                    REASON_KEYS[reason] as keyof typeof text
                  ] as string)
                  .join(' · ')}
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

const TEMPLATE_KEYS: Record<ChallengeInviteTemplateKind, {
  label: string;
  text: string;
}> = {
  friendly: {
    label: 'challengeInviteTemplateFriendly',
    text: 'challengeShareFriendly',
  },
  goal: {
    label: 'challengeInviteTemplateGoal',
    text: 'challengeShareGoal',
  },
  streak: {
    label: 'challengeInviteTemplateStreak',
    text: 'challengeShareStreak',
  },
  together: {
    label: 'challengeInviteTemplateTogether',
    text: 'challengeShareTogether',
  },
};

export function ChallengeInvitePanel({ challenge, dateRangeText }: {
  challenge: Challenge;
  dateRangeText: string;
}) {
  const { copy } = useLocale();
  const text = copy.batch17Tools;
  const plan = useMemo(() => challengeInvitePlan({
    phase: challenge.phase,
    seed: challenge.seed,
    participantCount: challenge.participantCount,
    startsOn: challenge.startsOn,
    endsOn: challenge.endsOn,
    joined: challenge.joined,
    myStreak: challenge.myStreak,
    today: localDateString(),
  }), [challenge]);
  const [template, setTemplate] =
    useState<ChallengeInviteTemplateKind>('friendly');
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const activeTemplate = plan.templates.includes(template)
    ? template
    : 'friendly';

  const shareText = () => fillChallengeInviteText(
    text[TEMPLATE_KEYS[activeTemplate].text as keyof typeof text] as string,
    {
      name: challenge.title,
      when: dateRangeText,
      goal: challenge.dailyGoal,
      count: challenge.participantCount,
      streak: challenge.myStreak > 0 ? challenge.myStreak : null,
    },
  );

  async function handleShare() {
    if (busy || !plan.canInvite) return;
    setBusy(true); setNote(null);
    try {
      const url = await getInviteLink(null);
      const how = await shareLink({
        title: challenge.title, text: shareText(), url,
      });
      if (how === 'copied') setNote(text.challengeInviteCopied);
    } catch (error) {
      setNote(
        error instanceof Error && error.message === 'social-unavailable'
          ? text.challengeInviteUnavailable
          : text.challengeInviteError,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (busy || !plan.canInvite) return;
    setBusy(true); setNote(null);
    try {
      const url = await getInviteLink(null);
      await navigator.clipboard.writeText(url);
      setNote(text.challengeInviteCopied);
    } catch (error) {
      setNote(
        error instanceof Error && error.message === 'social-unavailable'
          ? text.challengeInviteUnavailable
          : text.challengeInviteError,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ops-panel" aria-label={text.challengeInviteTitle}>
      <h3>{text.challengeInviteTitle}</h3>
      <p className="ops-panel-note">
        {plan.nextMilestone !== null
          && plan.remainingToMilestone !== null
          ? text.challengeInviteMilestone
            .replace('{count}', String(challenge.participantCount))
            .replace('{remaining}', String(plan.remainingToMilestone))
            .replace('{milestone}', String(plan.nextMilestone))
          : text.challengeInviteMilestoneDone.replace(
            '{count}', String(challenge.participantCount))}
      </p>
      {plan.milestoneProgressPercent !== null && plan.canInvite && (
        <div className="challenge-progress-bar" role="progressbar"
          aria-label={text.challengeInviteTitle}
          aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={Math.round(plan.milestoneProgressPercent)}>
          <span style={{ width: `${plan.milestoneProgressPercent}%` }} />
        </div>
      )}
      {plan.urgency === 'starts-soon' && plan.daysToStart !== null && (
        <p className="ops-panel-note">
          {text.challengeInviteStartsSoon.replace(
            '{days}', String(plan.daysToStart))}
        </p>
      )}
      {plan.urgency === 'last-days' && plan.daysLeft !== null && (
        <p className="ops-panel-note">
          {text.challengeInviteLastDays.replace(
            '{days}', String(plan.daysLeft))}
        </p>
      )}
      {!plan.canInvite ? (
        <p className="ops-panel-note">
          {plan.seed
            ? text.challengeInviteSeed
            : text.challengeInviteEnded}
        </p>
      ) : (
        <>
          <div className="feed-chips" role="radiogroup"
            aria-label={text.challengeInviteTitle}>
            {plan.templates.map((kind) => (
              <button key={kind} type="button" role="radio"
                aria-checked={activeTemplate === kind}
                className={
                  activeTemplate === kind ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setTemplate(kind)}>
                {text[
                  TEMPLATE_KEYS[kind].label as keyof typeof text
                ] as string}
              </button>
            ))}
          </div>
          <p className="ops-panel-note">{shareText()}</p>
          <div className="growth-actions">
            <button type="button" className="feed-chip is-on"
              disabled={busy} onClick={() => void handleShare()}>
              {text.challengeInviteShare}
            </button>
            <button type="button" className="feed-chip"
              disabled={busy} onClick={() => void handleCopy()}>
              {text.challengeInviteCopy}
            </button>
          </div>
        </>
      )}
      {note && <p className="profile-saved" role="status">{note}</p>}
    </section>
  );
}
