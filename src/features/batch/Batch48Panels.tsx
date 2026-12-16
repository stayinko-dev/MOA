import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import {
  buildGroupOnboardingChecklist, parseOnboardingState,
  planChallengeGoal, toggleOnboardingStep,
  type OnboardingDeviceState, type PlaceFavoritesDigest,
} from './batch48Tools';

/**
 * Batch unit 48 panels, no migration:
 * 1. Place favorites digest inside the batch 18 favorites
 *    panel: this week at favorite places, the next meetup,
 *    quiet favorites, and repeat places to add. The
 *    favorite list itself stays on this device.
 * 2. Group new-member onboarding checklist: real signals
 *    (announcements, my board post, my RSVP) plus manual
 *    ticks kept on this device; dismissible, and steps the
 *    group cannot offer yet never count against the member.
 * 3. Challenge goal helper in the create form: duration
 *    presets, total days, 80% target with miss allowance,
 *    and whether the daily goal is measurable. Guidance
 *    only — nothing is applied without a tap.
 */

export function PlaceFavoritesDigestPanel({
  digest, onAddPlace, onOpenMeetup,
}: {
  digest: PlaceFavoritesDigest;
  onAddPlace: (label: string) => void;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch48Tools;
  if (digest.favoriteCount === 0 && digest.suggestions.length === 0) {
    return null;
  }
  return (
    <div className="batch48-place-digest">
      {digest.favoriteCount > 0 && (
        <>
          <p className="batch48-note">
            {text.placeDigestSummary
              .replace('{week}', String(digest.thisWeekAtFavorites))
              .replace('{upcoming}', String(digest.upcomingAtFavorites))}
          </p>
          {digest.nextMeetup ? (
            <button type="button" className="batch48-next"
              onClick={() => onOpenMeetup(digest.nextMeetup!.id)}>
              <span className="batch48-next-place">
                {digest.nextMeetup.place}
              </span>
              <strong>{digest.nextMeetup.title}</strong>
              <span>
                {formatDateTime(
                  digest.nextMeetup.startsAt, locale, viewerTimeZone())}
              </span>
            </button>
          ) : (
            <p className="batch48-note">{text.placeDigestNone}</p>
          )}
          {digest.quietFavorites.length > 0 && (
            <p className="batch48-note">
              {text.placeDigestQuiet.replace(
                '{places}', digest.quietFavorites.join(', '))}
            </p>
          )}
        </>
      )}
      {digest.suggestions.length > 0 && (
        <>
          <p className="feed-field-label">{text.placeSuggestTitle}</p>
          <div className="feed-chips" role="group"
            aria-label={text.placeSuggestTitle}>
            {digest.suggestions.map((place) => (
              <button key={place.key} type="button" className="feed-chip"
                aria-label={text.placeSuggestAdd.replace(
                  '{place}', place.label)}
                onClick={() => onAddPlace(place.label)}>
                ★ {place.label}
                <span className="batch48-suggest-count">
                  {text.placeSuggestCount.replace(
                    '{count}', String(place.upcomingCount))}
                </span>
              </button>
            ))}
          </div>
          <p className="batch48-note">{text.placeSuggestNote}</p>
        </>
      )}
    </div>
  );
}

const ONBOARDING_KEY = 'moa-batch48-group-onboarding-';

function readOnboarding(groupId: string): OnboardingDeviceState {
  try {
    return parseOnboardingState(
      window.localStorage.getItem(ONBOARDING_KEY + groupId));
  } catch {
    return { checked: [], dismissed: false };
  }
}

function writeOnboarding(groupId: string, state: OnboardingDeviceState) {
  try {
    window.localStorage.setItem(
      ONBOARDING_KEY + groupId, JSON.stringify(state));
  } catch {
    // Device storage unavailable; state lives for this session.
  }
}

export function GroupOnboardingPanel({
  groupId, groupName, joinedAt, announcementCount,
  unreadAnnouncements, myBoardPostCount, upcomingMeetupCount,
  myRsvpCount,
}: {
  groupId: string;
  groupName: string;
  joinedAt: string | null;
  announcementCount: number;
  unreadAnnouncements: number;
  myBoardPostCount: number;
  upcomingMeetupCount: number;
  myRsvpCount: number;
}) {
  const { copy } = useLocale();
  const text = copy.batch48Tools;
  const [state, setState] = useState<OnboardingDeviceState>(
    () => readOnboarding(groupId));
  const checklist = useMemo(() => buildGroupOnboardingChecklist({
    member: true,
    joinedAt,
    announcementCount,
    unreadAnnouncements,
    myBoardPostCount,
    upcomingMeetupCount,
    myRsvpCount,
    manualChecked: state.checked,
  }), [
    joinedAt, announcementCount, unreadAnnouncements,
    myBoardPostCount, upcomingMeetupCount, myRsvpCount, state.checked,
  ]);
  if (state.dismissed || !checklist.isNewMember) return null;

  const update = (next: OnboardingDeviceState) => {
    writeOnboarding(groupId, next);
    setState(next);
  };

  return (
    <section className="meetup-section batch48-onboarding"
      aria-label={text.onboardingTitle}>
      <div className="batch48-head">
        <h3>{text.onboardingTitle}</h3>
        <button type="button" className="feed-chip"
          onClick={() => update({ ...state, dismissed: true })}>
          {text.onboardingDismiss}
        </button>
      </div>
      <p className="batch48-note">
        {checklist.allDone
          ? text.onboardingAllDone.replace('{group}', groupName)
          : text.onboardingSummary
            .replace('{group}', groupName)
            .replace('{done}', String(checklist.doneCount))
            .replace('{total}', String(checklist.totalCount))}
      </p>
      <div className="batch48-progress" role="progressbar"
        aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={checklist.percent}
        aria-label={text.onboardingTitle}>
        <span style={{ width: `${checklist.percent}%` }} />
      </div>
      <ul className="batch48-steps">
        {checklist.steps.map((step) => (
          <li key={step.id}
            className={step.state === 'done'
              ? 'batch48-step is-done'
              : step.state === 'unavailable'
                ? 'batch48-step is-unavailable' : 'batch48-step'}>
            <span aria-hidden="true">
              {step.state === 'done' ? '✓'
                : step.state === 'unavailable' ? '—' : '○'}
            </span>
            <span className="batch48-step-text">
              <strong>{text.onboardingSteps[step.id]}</strong>
              <small>
                {step.state === 'unavailable'
                  ? text.onboardingUnavailable[step.id]
                  : text.onboardingHints[step.id]}
              </small>
            </span>
            {step.manual && step.state !== 'unavailable' && (
              <button type="button" className="feed-chip"
                aria-pressed={state.checked.includes(step.id)}
                onClick={() => update(
                  toggleOnboardingStep(state, step.id))}>
                {state.checked.includes(step.id)
                  ? text.onboardingUntick : text.onboardingTick}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="batch48-note">{text.onboardingNote}</p>
    </section>
  );
}

export function ChallengeGoalHelperPanel({
  startsOn, endsOn, dailyGoal, onPickEndsOn,
}: {
  startsOn: string;
  endsOn: string;
  dailyGoal: string;
  onPickEndsOn: (endsOn: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch48Tools;
  const plan = useMemo(() => planChallengeGoal({
    startsOn, endsOn, dailyGoal,
  }), [startsOn, endsOn, dailyGoal]);
  if (plan.presets.length === 0) return null;
  return (
    <div className="batch48-goal">
      <p className="feed-field-label">{text.goalTitle}</p>
      <div className="feed-chips" role="group" aria-label={text.goalTitle}>
        {plan.presets.map((preset) => (
          <button key={preset.days} type="button"
            aria-pressed={endsOn === preset.endsOn}
            className={endsOn === preset.endsOn
              ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => onPickEndsOn(preset.endsOn)}>
            {text.goalPreset.replace('{days}', String(preset.days))}
          </button>
        ))}
      </div>
      {plan.totalDays !== null && plan.level && (
        <p className="batch48-note">
          {text.goalSummary
            .replace('{days}', String(plan.totalDays))
            .replace('{weeks}', String(plan.weeks ?? 0))
            .replace('{level}', text.goalLevels[plan.level])}
          {' '}
          {text.goalTarget
            .replace('{target}', String(plan.target80 ?? 0))
            .replace('{miss}', String(plan.missAllowance ?? 0))}
        </p>
      )}
      {plan.tips.map((tip) => (
        <p key={tip} className="batch48-note">
          {text.goalTips[tip]}
        </p>
      ))}
      <p className="batch48-note">{text.goalNote}</p>
    </div>
  );
}
