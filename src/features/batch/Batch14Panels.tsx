import { useState } from 'react';
import { useLocale } from '../../i18n/locale';
import type { ChallengeCheckin } from '../challenges/challengesApi';
import type {
  Attendee, CommunityMember, CommunityPost,
} from '../meetups/meetupsApi';
import {
  buildWelcomeMessage, filterPhotosByMember, groupPhotosByDate,
  newGroupMembers, photoMemberCounts, summarizeAttendeeInterests,
  summarizePhotoCollection, welcomeCoversNewMembers, welcomeNames,
} from './batch14Tools';

/**
 * Batch unit 14 panels, no migration:
 * 1. Shared attendee interests on the meetup detail: topics
 *    two or more going attendees chose, from the interests
 *    already on their public profiles.
 * 2. Group welcome: a card for the member who just joined,
 *    and a manager panel that posts the welcome as an
 *    existing board announcement for members who joined in
 *    the last 7 days. Nothing is sent automatically.
 * 3. Challenge photo collection: member filter chips, date
 *    groups, and a summary over the photo check-ins already
 *    loaded for the detail.
 */

const COMMON_LIMIT = 6;

export function AttendeeCommonInterestsPanel({ attendees, topicLabel }: {
  attendees: Attendee[];
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch14Tools;
  const summary = summarizeAttendeeInterests(attendees);
  if (summary.total < 2 || summary.withInterests === 0) return null;
  const shown = summary.common.slice(0, COMMON_LIMIT);
  return (
    <div className="attendee-common" aria-label={text.commonTitle}>
      <p className="attendee-common-title">{text.commonTitle}</p>
      {shown.length === 0 ? (
        <p className="attendee-common-note">{text.commonEmpty}</p>
      ) : (
        <>
          <ul className="attendee-common-list">
            {shown.map((row) => (
              <li key={row.topic} className="attendee-common-chip">
                <strong>{topicLabel(row.topic)}</strong>
                <span>
                  {text.commonCount.replace('{count}', String(row.count))}
                  {' · '}{row.sharePercent}%
                </span>
              </li>
            ))}
          </ul>
          <p className="attendee-common-note">
            {text.commonNote.replace(
              '{count}', String(summary.withInterests))}
          </p>
        </>
      )}
    </div>
  );
}

export function GroupWelcomeCard({ groupName, nextMeetupLabel, onOpenChat, onDismiss }: {
  groupName: string;
  /** Formatted next meetup date, or null when none is scheduled. */
  nextMeetupLabel: string | null;
  onOpenChat?: () => void;
  onDismiss: () => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch14Tools;
  return (
    <section className="group-welcome-card" aria-label={text.welcomeCardTitle}>
      <p className="group-welcome-kicker">{text.welcomeCardTitle}</p>
      <p className="group-welcome-body">
        {text.welcomeCardBody.replace('{group}', groupName)}
      </p>
      <p className="group-welcome-note">
        {nextMeetupLabel
          ? text.welcomeCardNext.replace('{date}', nextMeetupLabel)
          : text.welcomeCardNoNext}
      </p>
      <div className="group-welcome-actions">
        {onOpenChat && (
          <button type="button" className="group-welcome-chat"
            onClick={onOpenChat}>
            {text.welcomeCardChat}
          </button>
        )}
        <button type="button" className="home-inline-link"
          onClick={onDismiss}>
          {text.welcomeCardDismiss}
        </button>
      </div>
    </section>
  );
}

export function GroupWelcomeManagerPanel({ groupName, members, posts, onPostWelcome }: {
  groupName: string;
  members: CommunityMember[] | null;
  posts: CommunityPost[] | null;
  /** Post the welcome text as a board announcement. */
  onPostWelcome: (body: string) => Promise<void>;
}) {
  const { copy } = useLocale();
  const text = copy.batch14Tools;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (!members) return null;
  const fresh = newGroupMembers(members);
  if (fresh.length === 0) return null;
  const covered = welcomeCoversNewMembers(posts ?? [], fresh);
  const names = welcomeNames(fresh, text.welcomeNamesMore);

  async function handlePost() {
    if (busy) return;
    setBusy(true); setNote(null); setFailed(false);
    try {
      await onPostWelcome(
        buildWelcomeMessage(text.welcomeTemplate, groupName, names));
      setNote(text.welcomePosted);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="group-welcome-manager"
      aria-label={text.welcomeManagerTitle}>
      <h3>{text.welcomeManagerTitle}</h3>
      <p className="group-welcome-note">{text.welcomeManagerNote}</p>
      <p className="group-welcome-names">
        {text.welcomeNewMembers.replace('{names}', names)}
      </p>
      {covered && !note ? (
        <p className="group-welcome-note" role="status">
          {text.welcomeAlready}
        </p>
      ) : (
        <button type="button" className="feed-publish"
          disabled={busy || Boolean(note)}
          onClick={() => void handlePost()}>
          {busy ? text.welcomePosting : text.welcomePost}
        </button>
      )}
      {note && <p className="meetup-join-note" role="status">{note}</p>}
      {failed && (
        <p className="feed-compose-error" role="alert">{text.welcomeError}</p>
      )}
    </section>
  );
}

const MEMBER_CHIP_LIMIT = 8;

export function ChallengePhotoCollection({ photos, formatDate, photoOpenLabel, photoAltLabel, onOpenPhoto }: {
  photos: ChallengeCheckin[];
  formatDate: (value: string) => string;
  photoOpenLabel: (name: string) => string;
  photoAltLabel: (name: string) => string;
  /** Open the viewer over this exact list at this index. */
  onOpenPhoto: (list: ChallengeCheckin[], index: number) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch14Tools;
  const [memberFilter, setMemberFilter] = useState<string | null>(null);
  const stats = summarizePhotoCollection(photos);
  const memberCounts = photoMemberCounts(photos);
  const mine = memberCounts.find((row) => row.mine);
  const filtered = filterPhotosByMember(photos, memberFilter);
  const groups = groupPhotosByDate(filtered);
  // A filter for a member whose photos disappeared (reload)
  // falls back to the whole collection instead of a dead end.
  const activeFilter = memberFilter
    && memberCounts.some((row) => row.userId === memberFilter)
    ? memberFilter : null;
  const shownGroups = activeFilter === memberFilter
    ? groups : groupPhotosByDate(photos);
  const shownList = activeFilter === memberFilter ? filtered : photos;

  return (
    <div className="challenge-photo-collection">
      <p className="challenge-photo-summary">
        {text.photoSummary
          .replace('{total}', String(stats.total))
          .replace('{authors}', String(stats.authors))
          .replace('{days}', String(stats.days))}
      </p>
      {memberCounts.length > 1 && (
        <div className="feed-chips challenge-photo-filters"
          role="tablist" aria-label={text.photoFilterAll}>
          <button type="button" role="tab"
            aria-selected={activeFilter === null}
            className={activeFilter === null ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setMemberFilter(null)}>
            {text.photoFilterAll}
          </button>
          {mine && (
            <button type="button" role="tab"
              aria-selected={activeFilter === mine.userId}
              className={activeFilter === mine.userId
                ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setMemberFilter(mine.userId)}>
              {text.photoFilterMine}
            </button>
          )}
          {memberCounts
            .filter((row) => !row.mine)
            .slice(0, MEMBER_CHIP_LIMIT)
            .map((row) => (
              <button key={row.userId} type="button" role="tab"
                aria-selected={activeFilter === row.userId}
                className={activeFilter === row.userId
                  ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setMemberFilter(row.userId)}>
                {text.photoMemberCount
                  .replace('{name}', row.displayName)
                  .replace('{count}', String(row.count))}
              </button>
            ))}
        </div>
      )}
      {shownList.length === 0 ? (
        <p className="feed-empty">{text.photoFilteredEmpty}</p>
      ) : shownGroups.map((group) => (
        <div key={group.date} className="challenge-photo-date-group">
          <p className="challenge-photo-date">
            {formatDate(group.date)}
            {' · '}
            {text.photoDateCount.replace(
              '{count}', String(group.photos.length))}
          </p>
          <ul className="challenge-photo-grid">
            {group.photos.map((checkin) => (
              <li key={checkin.id}>
                <button type="button" className="challenge-photo-tile"
                  aria-label={photoOpenLabel(checkin.displayName)}
                  onClick={() => onOpenPhoto(
                    shownList,
                    shownList.findIndex((photo) => photo.id === checkin.id),
                  )}>
                  <img src={checkin.photoUrl ?? ''} loading="lazy"
                    decoding="async"
                    alt={photoAltLabel(checkin.displayName)} />
                  <span>
                    {checkin.displayName} · {formatDate(checkin.checkinDate)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
