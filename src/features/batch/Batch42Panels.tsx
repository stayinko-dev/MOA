import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { localDateString, type Challenge } from '../challenges/challengesApi';
import type {
  Attendee, CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import {
  buildAttendeeInterestPairs, buildHandoverNote, challengeRetryPlan,
  summarizeHandoverReadiness,
} from './batch42Tools';

/**
 * Batch unit 42 panels, no migration:
 * 1. Meetup attendee interest pairs: who shares what with
 *    whom, as conversation starters under the batch-14
 *    common-interest summary.
 * 2. Group operator handover guide: manager-only readiness
 *    checklist and a copyable note. The host role itself
 *    cannot be transferred in the app yet, and the panel
 *    says so instead of pretending otherwise.
 * 3. Challenge retry guide: ended challenges show my real
 *    result, the next edition when one exists, and the
 *    creator-only duplicate path with its real dates.
 */

export function AttendeeInterestPairsPanel({ attendees, topicLabel, onOpenMember }: {
  attendees: Attendee[];
  topicLabel: (topic: string) => string;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch42Tools;
  const summary = useMemo(
    () => buildAttendeeInterestPairs(attendees), [attendees]);
  if (summary.totalPairs === 0) return null;
  const name = (person: Attendee) => onOpenMember ? (
    <button
      type="button" className="batch42-pair-name"
      onClick={() => onOpenMember(person.userId)}
    >
      {person.displayName || person.username}
    </button>
  ) : <span>{person.displayName || person.username}</span>;
  return (
    <div className="batch42-pairs" aria-label={text.pairTitle}>
      <p className="attendee-common-title">{text.pairTitle}</p>
      <ul className="batch42-pair-list">
        {summary.pairs.map((pair) => (
          <li
            key={`${pair.first.userId}:${pair.second.userId}`}
            className="batch42-pair"
          >
            <span className="batch42-pair-people">
              {name(pair.first as Attendee)}
              {' · '}
              {name(pair.second as Attendee)}
            </span>
            <span className="batch42-pair-topics">
              {text.pairShared.replace(
                '{topics}',
                pair.sharedTopics.slice(0, 3).map(topicLabel).join(', '))}
              {pair.sharedTopics.length > 3 && (
                <> {text.pairMore.replace(
                  '{count}', String(pair.sharedTopics.length - 3))}</>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="attendee-common-note">
        {text.pairNote
          .replace('{pairs}', String(summary.totalPairs))
          .replace('{people}', String(summary.matchedAttendees))}
      </p>
    </div>
  );
}

export function GroupHandoverPanel({ groupName, members, posts, meetups }: {
  groupName: string;
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  meetups: Meetup[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch42Tools;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const readiness = useMemo(() => (
    members && posts && meetups
      ? summarizeHandoverReadiness({ members, posts, meetups })
      : null
  ), [members, posts, meetups]);
  if (!readiness) return null;

  async function copyNote() {
    if (!readiness) return;
    setCopyFailed(false);
    const note = buildHandoverNote({
      groupName,
      readiness,
      labels: text.handoverNote,
      nextMeetupWhenText: readiness.nextMeetupStartsAt
        ? formatDateTime(readiness.nextMeetupStartsAt, locale)
        : null,
    });
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
    } catch {
      setCopyFailed(true);
    }
  }

  const checkLabel = (key: string, count: number, done: boolean) => {
    const template = text.handoverChecks[
      key as keyof typeof text.handoverChecks];
    return (done ? template.done : template.todo)
      .replace('{count}', String(count));
  };

  return (
    <section className="batch42-handover" aria-label={text.handoverTitle}>
      <div className="batch42-handover-head">
        <h3>{text.handoverTitle}</h3>
        <button
          type="button" className="home-inline-link"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? text.handoverClose : text.handoverOpen}
        </button>
      </div>
      <p className="batch42-note">
        {text.handoverSummary
          .replace('{done}', String(readiness.doneCount))
          .replace('{total}', String(readiness.totalCount))}
      </p>
      {open && (
        <>
          <ul className="batch42-check-list">
            {readiness.checks.map((check) => (
              <li key={check.key} className={check.done ? 'is-done' : ''}>
                <span aria-hidden="true">{check.done ? '✓' : '○'}</span>
                {checkLabel(check.key, check.count, check.done)}
              </li>
            ))}
          </ul>
          <p className="batch42-note">{text.handoverHostNote}</p>
          <button
            type="button" className="feed-publish"
            onClick={() => void copyNote()}
          >
            {copied ? text.handoverCopied : text.handoverCopy}
          </button>
          {copyFailed && (
            <p className="feed-compose-error" role="alert">
              {text.handoverCopyError}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function ChallengeRetryPanel({ challenge, challenges, formatDate, onOpenChallenge, onDuplicate, duplicateBusy }: {
  challenge: Challenge;
  challenges: Challenge[] | null;
  formatDate: (value: string) => string;
  onOpenChallenge: (challengeId: string) => void;
  onDuplicate: () => void;
  duplicateBusy: boolean;
}) {
  const { copy } = useLocale();
  const text = copy.batch42Tools;
  const plan = useMemo(() => challengeRetryPlan({
    challenge,
    challenges: challenges ?? [],
    today: localDateString(),
  }), [challenge, challenges]);
  if (plan.state === 'not-ended' || plan.state === 'seed') return null;
  const stateText = plan.state === 'completed'
    ? text.retryCompleted
    : plan.state === 'missed'
      ? text.retryMissed
        .replace('{done}', String(plan.myCheckinCount))
        .replace('{total}', String(plan.totalDays))
        .replace('{short}', String(plan.shortBy))
      : text.retryNotJoined;
  return (
    <section className="batch42-retry" aria-label={text.retryTitle}>
      <h3>{text.retryTitle}</h3>
      <p className="batch42-note">{stateText}</p>
      {plan.nextEdition ? (
        <>
          <p className="batch42-note">
            {text.retryNextExists
              .replace('{title}', plan.nextEdition.title)
              .replace('{start}', formatDate(plan.nextEdition.startsOn))
              .replace('{end}', formatDate(plan.nextEdition.endsOn))}
          </p>
          <button
            type="button" className="feed-publish"
            onClick={() => onOpenChallenge(plan.nextEdition!.id)}
          >
            {text.retryOpenNext}
          </button>
        </>
      ) : plan.canDuplicate && plan.duplicateDates ? (
        <>
          <p className="batch42-note">
            {text.retryDuplicateGuide
              .replace('{start}', formatDate(plan.duplicateDates.startsOn))
              .replace('{end}', formatDate(plan.duplicateDates.endsOn))}
          </p>
          <button
            type="button" className="feed-publish"
            disabled={duplicateBusy}
            onClick={onDuplicate}
          >
            {text.retryDuplicate}
          </button>
        </>
      ) : (
        <p className="batch42-note">{text.retryAskCreator}</p>
      )}
    </section>
  );
}
