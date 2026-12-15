import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import type { Challenge } from '../challenges/challengesApi';
import type {
  CommunityMember, CommunityPost, Meetup,
} from '../meetups/meetupsApi';
import {
  newGroupMembers, welcomeCoversNewMembers, welcomeNames,
} from './batch14Tools';
import {
  buildCelebrationShareText, buildMeetupChangeNotice,
  buildWelcomeTemplateMessage, celebrationCard,
  latestMeetupChange, meetupChangeError,
  MEETUP_CHANGE_REASONS, WELCOME_TEMPLATE_IDS,
  type MeetupChangeKind, type MeetupChangeReason,
  type WelcomeTemplateId,
} from './batch37Tools';

/**
 * Batch unit 37 panels, no migration:
 * 1. Meetup change notice: managers post a cancel or
 *    postpone announcement with a reason; a host postpone
 *    also moves the real start time first. Members see the
 *    latest change as a banner. There is no status column,
 *    so a cancel does not auto-cancel RSVPs and the panel
 *    says so instead of pretending.
 * 2. Welcome templates: managers pick one of four editable
 *    templates filled with the real new members, preview,
 *    and post through the existing welcome announcement.
 * 3. Celebration share card: only for a member whose real
 *    check-ins complete a non-seed challenge.
 */

export function MeetupChangeBanner({ meetup, posts }: {
  meetup: Meetup;
  posts: CommunityPost[] | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch37Tools;
  const change = useMemo(
    () => latestMeetupChange(posts ?? [], meetup.startsAt),
    [posts, meetup.startsAt],
  );
  if (!change || meetup.sample || meetup.seed) return null;
  const reasonLabel = text.changeReasons[change.reason];
  return (
    <section className="meetup-section batch37-change-banner"
      role="status" aria-label={text.changeBannerTitle}>
      <h3>{change.kind === 'cancel'
        ? text.changeBannerCancel : text.changeBannerPostpone}</h3>
      <p>
        {text.changeBannerReason.replace('{reason}', reasonLabel)}
        {change.kind === 'postpone' && change.newStartsAt
          ? ` · ${text.changeBannerNewTime.replace(
            '{time}',
            formatDateTime(
              change.newStartsAt, locale, meetup.timezone))}`
          : ''}
      </p>
      <p className="meetup-field-hint">
        {change.kind === 'cancel'
          ? text.changeBannerCancelNote
          : text.changeBannerPostponeNote}
      </p>
    </section>
  );
}

export function MeetupChangePanel({
  meetup, onPostNotice, onReschedule,
}: {
  meetup: Meetup;
  onPostNotice: (body: string) => Promise<void>;
  /** Host-only real move; null when I cannot move it. */
  onReschedule: ((startsAtIso: string) => Promise<void>) | null;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch37Tools;
  const [kind, setKind] = useState<MeetupChangeKind>('postpone');
  const [reason, setReason] = useState<MeetupChangeReason>('weather');
  const [detail, setDetail] = useState('');
  const [newWhen, setNewWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const newStartsAt = newWhen
    ? new Date(newWhen).toISOString() : null;
  const error = meetupChangeError({
    kind, startsAt: meetup.startsAt, newStartsAt,
  });
  const headline = (kind === 'cancel'
    ? text.changeHeadlineCancel : text.changeHeadlinePostpone)
    .replace('{title}', meetup.title)
    .replace('{reason}', text.changeReasons[reason])
    .replace('{time}', formatDateTime(
      meetup.startsAt, locale, meetup.timezone))
    .replace('{newTime}', newStartsAt
      ? formatDateTime(newStartsAt, locale, meetup.timezone) : '');
  const preview = buildMeetupChangeNotice({
    kind,
    reason,
    headline,
    detail,
    originalStartsAt: meetup.startsAt,
    newStartsAt,
  });

  async function handlePost() {
    if (busy || error) return;
    setBusy(true); setNote(null); setFailed(false);
    try {
      // Move first: a postpone notice that says a new time
      // the meetup does not have would mislead attendees.
      if (kind === 'postpone' && onReschedule && newStartsAt) {
        await onReschedule(newStartsAt);
      }
      await onPostNotice(preview);
      setNote(kind === 'cancel'
        ? text.changePostedCancel
        : onReschedule
          ? text.changePostedPostponeMoved
          : text.changePostedPostponeNoticeOnly);
      setDetail('');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="meetup-section batch37-card"
      aria-label={text.changeTitle}>
      <h3>{text.changeTitle}</h3>
      <p className="meetup-field-hint">{text.changeNote}</p>
      <div className="feed-chips" role="group"
        aria-label={text.changeKindLabel}>
        {(['postpone', 'cancel'] as MeetupChangeKind[]).map((value) => (
          <button key={value} type="button"
            aria-pressed={kind === value}
            className={kind === value ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setKind(value)}>
            {value === 'postpone'
              ? text.changeKindPostpone : text.changeKindCancel}
          </button>
        ))}
      </div>
      <div className="feed-chips" role="group"
        aria-label={text.changeReasonLabel}>
        {MEETUP_CHANGE_REASONS.map((value) => (
          <button key={value} type="button"
            aria-pressed={reason === value}
            className={reason === value ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setReason(value)}>
            {text.changeReasons[value]}
          </button>
        ))}
      </div>
      {kind === 'postpone' && (
        <label className="profile-field">
          <span>{text.changeNewWhen}</span>
          <input type="datetime-local" value={newWhen}
            onChange={(e) => setNewWhen(e.target.value)} />
        </label>
      )}
      {kind === 'postpone' && !onReschedule && (
        <p className="meetup-field-hint">
          {text.changeNoticeOnlyHint}
        </p>
      )}
      {kind === 'cancel' && (
        <p className="meetup-field-hint">{text.changeCancelHint}</p>
      )}
      <label className="profile-field">
        <span>{text.changeDetailLabel}</span>
        <textarea value={detail} rows={2} maxLength={1000}
          placeholder={text.changeDetailPlaceholder}
          onChange={(e) => setDetail(e.target.value)} />
      </label>
      <p className="batch37-preview-label">{text.changePreview}</p>
      <p className="batch37-preview">{headline}
        {detail.trim() ? `\n${detail.trim()}` : ''}</p>
      {error && error !== 'past-meetup' && (
        <p className="meetup-field-hint" role="status">
          {error === 'new-time-required'
            ? text.changeErrorRequired
            : error === 'new-time-past'
              ? text.changeErrorPast : text.changeErrorSame}
        </p>
      )}
      <button type="button" className="feed-publish"
        disabled={busy || Boolean(error)}
        onClick={() => void handlePost()}>
        {busy ? text.changePosting : text.changePost}
      </button>
      {note && <p className="meetup-join-note" role="status">{note}</p>}
      {failed && (
        <p className="feed-compose-error" role="alert">
          {text.changeError}
        </p>
      )}
    </section>
  );
}

export function WelcomeTemplatePanel({
  groupName, members, posts, onPostWelcome,
}: {
  groupName: string;
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  onPostWelcome: (body: string) => Promise<void>;
}) {
  const { copy } = useLocale();
  const text = copy.batch37Tools;
  const welcomeText = copy.batch14Tools;
  const [templateId, setTemplateId] =
    useState<WelcomeTemplateId>('warm');
  const [edited, setEdited] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (!members) return null;

  const fresh = newGroupMembers(members);
  const covered = fresh.length > 0
    && welcomeCoversNewMembers(posts ?? [], fresh);
  const names = fresh.length > 0
    ? welcomeNames(fresh, welcomeText.welcomeNamesMore)
    : text.welcomeGenericNames;
  const filled = buildWelcomeTemplateMessage(
    text.welcomeTemplates[templateId], groupName, names);
  const body = edited ?? filled;

  async function handlePost() {
    if (busy || !body.trim()) return;
    setBusy(true); setNote(null); setFailed(false);
    try {
      await onPostWelcome(
        buildWelcomeTemplateMessage(body, groupName, names));
      setNote(welcomeText.welcomePosted);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="group-welcome-manager batch37-card"
      aria-label={text.welcomeTitle}>
      <h3>{text.welcomeTitle}</h3>
      <p className="group-welcome-note">{text.welcomeNote}</p>
      {fresh.length > 0 ? (
        <p className="group-welcome-names">
          {welcomeText.welcomeNewMembers.replace('{names}', names)}
        </p>
      ) : (
        <p className="group-welcome-note">{text.welcomeNoNew}</p>
      )}
      <div className="feed-chips" role="group"
        aria-label={text.welcomeTemplateLabel}>
        {WELCOME_TEMPLATE_IDS.map((value) => (
          <button key={value} type="button"
            aria-pressed={templateId === value}
            className={templateId === value
              ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => { setTemplateId(value); setEdited(null); }}>
            {text.welcomeTemplateNames[value]}
          </button>
        ))}
      </div>
      <label className="profile-field">
        <span>{text.welcomePreviewLabel}</span>
        <textarea value={body} rows={4} maxLength={5000}
          onChange={(e) => setEdited(e.target.value)} />
      </label>
      {covered && !note ? (
        <p className="group-welcome-note" role="status">
          {welcomeText.welcomeAlready}
        </p>
      ) : (
        <button type="button" className="feed-publish"
          disabled={busy || Boolean(note) || !body.trim()}
          onClick={() => void handlePost()}>
          {busy ? welcomeText.welcomePosting : welcomeText.welcomePost}
        </button>
      )}
      {note && <p className="meetup-join-note" role="status">{note}</p>}
      {failed && (
        <p className="feed-compose-error" role="alert">
          {welcomeText.welcomeError}
        </p>
      )}
    </section>
  );
}

export function CelebrationSharePanel({ challenge, rank }: {
  challenge: Challenge;
  rank: number | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch37Tools;
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const card = celebrationCard({
    seed: challenge.seed,
    completedByMe: challenge.completedByMe,
    myCheckinCount: challenge.myCheckinCount,
    totalDays: challenge.totalDays,
    myStreak: challenge.myStreak,
    participantCount: challenge.participantCount,
    rank,
  });
  if (!card.eligible) return null;

  const shareText = buildCelebrationShareText(
    text.celebrationShareText, { title: challenge.title, card });

  async function handleShare() {
    setNote(null); setFailed(false);
    try {
      if (navigator.share) {
        await navigator.share({
          title: text.celebrationTitle, text: shareText,
        });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setNote(text.celebrationCopied);
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(shareText);
        setNote(text.celebrationCopied);
      } catch {
        setFailed(true);
      }
    }
  }

  return (
    <section className="meetup-section batch37-celebration"
      aria-label={text.celebrationTitle}>
      <p className="batch37-celebration-kicker">
        {text.celebrationKicker}
      </p>
      <h3>{text.celebrationTitle}</h3>
      <p className="batch37-celebration-name">{challenge.title}</p>
      <ul className="batch37-celebration-stats">
        <li>
          <span>{text.celebrationDays}</span>
          <strong>{card.days} / {card.totalDays}</strong>
        </li>
        {card.streak > 0 && (
          <li>
            <span>{text.celebrationStreak}</span>
            <strong>{text.celebrationStreakValue
              .replace('{count}', String(card.streak))}</strong>
          </li>
        )}
        <li>
          <span>{text.celebrationParticipants}</span>
          <strong>{card.participantCount}</strong>
        </li>
        {card.rank !== null && (
          <li>
            <span>{text.celebrationRank}</span>
            <strong>{text.celebrationRankValue
              .replace('{rank}', String(card.rank))}</strong>
          </li>
        )}
      </ul>
      <p className="meetup-field-hint">{text.celebrationNote}</p>
      <button type="button" className="feed-publish"
        onClick={() => void handleShare()}>
        {text.celebrationShare}
      </button>
      {note && <p className="meetup-join-note" role="status">{note}</p>}
      {failed && (
        <p className="feed-compose-error" role="alert">
          {text.celebrationError}
        </p>
      )}
    </section>
  );
}
