import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import type { Challenge } from '../challenges/challengesApi';
import { localDateString } from '../challenges/challengesApi';
import {
  buildRosterShareText, parseRestDates, summarizeStreakRest,
  toggleRestDate, type RosterSharePerson,
} from './batch29Tools';

/**
 * Batch unit 29 panels, no migration:
 * 1. Roster sharing on the meetup detail for participants:
 *    going display names as plain text via Web Share or
 *    copy; the waitlist travels as a count only.
 * 2. Challenge streak rest days on the detail for joined
 *    members: credits earned from counted check-ins, rest
 *    dates kept on this device only, protected streak shown
 *    next to the untouched server streak.
 * Group announcement read state lives in GroupsScreen with
 * the same device-only rule (batch29Tools).
 */

export function RosterSharePanel({ title, whenText, location,
  going, waitlistedCount }: {
  title: string;
  whenText: string;
  location: string | null;
  going: RosterSharePerson[];
  waitlistedCount: number;
}) {
  const { copy } = useLocale();
  const text = copy.batch29Tools;
  const [note, setNote] = useState<string | null>(null);
  const shareText = useMemo(() => buildRosterShareText({
    title,
    whenText,
    location,
    going,
    waitlistedCount,
    labels: {
      heading: text.rosterHeading,
      when: text.rosterWhen,
      place: text.rosterPlace,
      going: text.rosterGoing,
      waitlisted: text.rosterWaitlisted,
      footer: text.rosterFooter,
    },
  }), [title, whenText, location, going, waitlistedCount, text]);

  async function handleShare() {
    setNote(null);
    try {
      if (navigator.share) {
        await navigator.share({ title, text: shareText });
        setNote(text.rosterShared);
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setNote(text.rosterCopied);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setNote(text.rosterShareError);
    }
  }

  async function handleCopy() {
    setNote(null);
    try {
      await navigator.clipboard.writeText(shareText);
      setNote(text.rosterCopied);
    } catch {
      setNote(text.rosterShareError);
    }
  }

  return (
    <div className="host-tools-actions">
      <button type="button" className="feed-chip"
        onClick={() => void handleShare()}>
        {text.rosterShare}
      </button>
      <button type="button" className="feed-chip"
        onClick={() => void handleCopy()}>
        {text.rosterCopy}
      </button>
      <span className="meetup-field-hint">{text.rosterNote}</span>
      {note && <span className="meetup-join-note" role="status">{note}</span>}
    </div>
  );
}

const REST_KEY_PREFIX = 'moa-batch29-rest-';

function readRestDates(challengeId: string): string[] {
  try {
    return parseRestDates(
      window.localStorage.getItem(REST_KEY_PREFIX + challengeId));
  } catch {
    return [];
  }
}

export function StreakRestPanel({ challenge, checkedDates }: {
  challenge: Challenge;
  /** My counted check-in dates; null while loading/failed. */
  checkedDates: string[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch29Tools;
  const [restDates, setRestDates] = useState<string[]>(
    () => readRestDates(challenge.id),
  );
  const summary = useMemo(() => (checkedDates === null ? null
    : summarizeStreakRest({
      startsOn: challenge.startsOn,
      endsOn: challenge.endsOn,
      phase: challenge.phase,
      checkedDates,
      restDates,
      today: localDateString(),
    })), [challenge, checkedDates, restDates]);

  if (!challenge.joined || challenge.seed || !summary
    || challenge.phase === 'upcoming') {
    return null;
  }

  const toggle = (day: string) => {
    const next = toggleRestDate(restDates, day);
    try {
      window.localStorage.setItem(
        REST_KEY_PREFIX + challenge.id, JSON.stringify(next));
    } catch {
      // Device storage unavailable; keep it for this session.
    }
    setRestDates(next);
  };

  return (
    <section className="ops-panel" aria-label={text.restTitle}>
      <h3>{text.restTitle}</h3>
      <p className="ops-panel-note">
        {text.restSummary
          .replace('{protected}', String(summary.protectedStreak))
          .replace('{raw}', String(summary.rawStreak))
          .replace('{available}', String(summary.availableCredits))
          .replace('{used}', String(summary.usedCredits))}
      </p>
      <p className="ops-panel-note">{text.restNote}</p>
      {summary.availableCredits === 0 && summary.usedCredits === 0
        && challenge.phase === 'active' && (
        <p className="ops-panel-note">{text.restEarnHint}</p>
      )}
      <div className="host-tools-actions">
        {summary.canRestYesterday && (
          <button type="button" className="feed-chip"
            onClick={() => toggle(summary.yesterday)}>
            {text.restUseYesterday.replace(
              '{date}', summary.yesterday)}
          </button>
        )}
        {summary.canRestToday && (
          <button type="button" className="feed-chip"
            onClick={() => toggle(summary.today)}>
            {text.restUseToday}
          </button>
        )}
        {summary.validRestDates.map((day) => (
          <button key={day} type="button" className="feed-chip is-on"
            aria-pressed="true"
            aria-label={text.restUndoLabel.replace('{date}', day)}
            onClick={() => toggle(day)}>
            {text.restDay.replace('{date}', day)}
          </button>
        ))}
      </div>
    </section>
  );
}
