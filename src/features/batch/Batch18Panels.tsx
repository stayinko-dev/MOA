import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { Challenge } from '../challenges/challengesApi';
import { localDateString } from '../challenges/challengesApi';
import type { FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';
import {
  favoritePlaceMeetups, projectChallengeGoal,
  summarizeFollowerActivity, summarizePlaces, toggleFavoritePlace,
} from './batch18Tools';
import { buildPlaceFavoritesDigest } from './batch48Tools';
import { PlaceFavoritesDigestPanel } from './Batch48Panels';

/**
 * Batch unit 18 panels, no migration:
 * 1. Follower activity card on home: my active follower ids
 *    (readable under "follows read") matched against the
 *    posts home already loaded; "new" is a device-only
 *    last-seen stamp, not a server notification.
 * 2. Meetup place favorites above the meetup list: place
 *    labels from loaded meetups, favorites kept on this
 *    device only, upcoming meetups at favorite places open
 *    the existing detail.
 * 3. Challenge goal projection on the detail for joined
 *    members: pace-based projected finish from my loaded
 *    check-in count; no check-ins means no projection.
 */

const FOLLOWER_SEEN_KEY = 'moa-batch18-follower-seen-at';
const PLACE_FAVORITES_KEY = 'moa-batch18-place-favorites';

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Device storage unavailable; the panel still works in-session.
  }
}

export function FollowerActivityCard({ posts, onOpenPost }: {
  posts: FeedPost[] | null;
  onOpenPost: (postId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch18Tools;
  const [followerIds, setFollowerIds] = useState<string[] | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(
    () => readStored(FOLLOWER_SEEN_KEY),
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      setMyUserId(user.id);
      const { data, error } = await supabase
        .from('follows')
        .select('follower_id')
        .eq('followed_id', user.id)
        .eq('status', 'active');
      if (cancelled || error) return;
      setFollowerIds(
        (data ?? []).map((row: any) => row.follower_id as string),
      );
    })();
    return () => { cancelled = true; };
  }, []);

  const summary = useMemo(() => summarizeFollowerActivity({
    posts: (posts ?? []).map((post) => ({
      id: post.id,
      authorId: post.authorId,
      displayName: post.displayName || post.username,
      body: post.body,
      createdAt: post.createdAt,
      sample: post.sample,
    })),
    followerIds: followerIds ?? [],
    myUserId,
    lastSeenAt,
  }), [posts, followerIds, myUserId, lastSeenAt]);

  if (!posts || followerIds === null || summary.totalCount === 0) {
    return null;
  }

  return (
    <section className="ops-panel" aria-label={text.followerTitle}>
      <h3>
        {text.followerTitle}
        {summary.newCount > 0 && (
          <> · {text.followerNew.replace(
            '{count}', String(summary.newCount))}</>
        )}
      </h3>
      <p className="ops-panel-note">
        {text.followerNote
          .replace('{followers}', String(summary.followerCount))
          .replace('{active}', String(summary.activeFollowers))}
      </p>
      <div className="home-card-list">
        {summary.posts.map((post) => (
          <button key={post.id} type="button" className="home-card"
            onClick={() => onOpenPost(post.id)}>
            <span className="home-card-main">
              <span className="home-card-kicker">
                {post.displayName}
                {post.isNew && <> · {text.followerNewBadge}</>}
              </span>
              <strong>{post.body}</strong>
              <span>
                {formatDateTime(post.createdAt, locale, viewerTimeZone())}
              </span>
            </span>
          </button>
        ))}
      </div>
      {summary.newCount > 0 && (
        <button type="button" className="feed-chip"
          onClick={() => {
            const stamp = new Date().toISOString();
            writeStored(FOLLOWER_SEEN_KEY, stamp);
            setLastSeenAt(stamp);
          }}>
          {text.followerMarkSeen}
        </button>
      )}
    </section>
  );
}

export function FavoritePlacesPanel({ meetups, onOpenMeetup }: {
  meetups: Meetup[];
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch18Tools;
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(readStored(PLACE_FAVORITES_KEY) ?? '[]');
      return Array.isArray(parsed)
        ? parsed.filter((item) => typeof item === 'string')
        : [];
    } catch {
      return [];
    }
  });

  const rows = useMemo(() => meetups.map((meetup) => ({
    id: meetup.id,
    title: meetup.title,
    startsAt: meetup.startsAt,
    location: meetup.location,
    past: meetup.past,
    sample: meetup.sample,
    seed: meetup.seed,
  })), [meetups]);
  const places = useMemo(
    () => summarizePlaces(rows, favorites), [rows, favorites],
  );
  const favoriteMeetups = useMemo(
    () => favoritePlaceMeetups(rows, favorites), [rows, favorites],
  );
  // Batch unit 48: digest over the same device favorite list.
  const digest = useMemo(() => buildPlaceFavoritesDigest({
    meetups: rows, favoriteKeys: favorites,
  }), [rows, favorites]);
  if (places.length === 0 && favorites.length === 0) return null;

  const toggle = (label: string) => {
    const next = toggleFavoritePlace(favorites, label);
    writeStored(PLACE_FAVORITES_KEY, JSON.stringify(next));
    setFavorites(next);
  };

  return (
    <section className="ops-panel" aria-label={text.placeTitle}>
      <h3>{text.placeTitle}</h3>
      <p className="ops-panel-note">{text.placeNote}</p>
      <ul className="meetup-members">
        {places.slice(0, 8).map((place) => (
          <li key={place.key}>
            <span className="meetup-member-name">
              {place.favorite ? '★ ' : ''}{place.label}
              {' · '}{text.placeUpcoming.replace(
                '{count}', String(place.upcomingCount))}
            </span>
            <button type="button"
              className={place.favorite ? 'feed-chip is-on' : 'feed-chip'}
              aria-pressed={place.favorite}
              aria-label={`${place.favorite
                ? text.placeUnfavorite : text.placeFavorite} ${place.label}`}
              onClick={() => toggle(place.label)}>
              {place.favorite ? text.placeUnfavorite : text.placeFavorite}
            </button>
          </li>
        ))}
      </ul>
      <PlaceFavoritesDigestPanel
        digest={digest}
        onAddPlace={(label) => toggle(label)}
        onOpenMeetup={onOpenMeetup}
      />
      {favorites.length > 0 && (
        <>
          <p className="feed-field-label">{text.placeFavMeetupsTitle}</p>
          {favoriteMeetups.length === 0 ? (
            <p className="ops-panel-note">{text.placeNoFavMeetups}</p>
          ) : (
            <div className="home-card-list">
              {favoriteMeetups.slice(0, 3).map((meetup) => (
                <button key={meetup.id} type="button" className="home-card"
                  onClick={() => onOpenMeetup(meetup.id)}>
                  <span className="home-card-main">
                    <span className="home-card-kicker">
                      {meetup.location}
                    </span>
                    <strong>{meetup.title}</strong>
                    <span>
                      {formatDateTime(
                        meetup.startsAt, locale, viewerTimeZone())}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function ChallengeProjectionPanel({ challenge }: {
  challenge: Challenge;
}) {
  const { copy } = useLocale();
  const text = copy.batch18Tools;
  const projection = useMemo(() => projectChallengeGoal({
    phase: challenge.phase,
    startsOn: challenge.startsOn,
    endsOn: challenge.endsOn,
    totalDays: challenge.totalDays,
    myCheckinCount: challenge.myCheckinCount,
    checkedInToday: challenge.checkedInToday,
    today: localDateString(),
  }), [challenge]);
  if (!challenge.joined || projection.status === 'upcoming') return null;

  return (
    <section className="ops-panel" aria-label={text.projectionTitle}>
      <h3>{text.projectionTitle}</h3>
      <p className="ops-panel-note">
        {projection.status === 'completed'
          ? text.projectionCompleted
          : projection.status === 'ended'
            ? text.projectionEnded
              .replace('{done}', String(projection.doneCount))
              .replace('{total}', String(projection.totalDays))
            : projection.status === 'no-pace'
              ? text.projectionNoPace
              : (projection.status === 'on-track'
                ? text.projectionOnTrack
                : text.projectionAtRisk)
                .replace('{projected}', String(projection.projectedFinal))
                .replace('{total}', String(projection.totalDays))
                .replace('{percent}', String(projection.projectedPercent))}
      </p>
      {projection.projectedPercent !== null
        && projection.status !== 'completed' && (
        <div className="challenge-progress-bar" role="progressbar"
          aria-label={text.projectionTitle}
          aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={Math.round(projection.projectedPercent)}>
          <span style={{ width: `${projection.projectedPercent}%` }} />
        </div>
      )}
      {projection.projectedGoalDate && (
        <p className="ops-panel-note">
          {text.projectionGoalDate.replace(
            '{date}', projection.projectedGoalDate)}
        </p>
      )}
      {(projection.status === 'at-risk'
        || projection.status === 'no-pace')
        && projection.neededPerDay !== null && (
        <p className="ops-panel-note">
          {text.projectionNeeded
            .replace('{perDay}', String(projection.neededPerDay))
            .replace('{needed}', String(projection.neededCount))}
        </p>
      )}
      {projection.status !== 'ended' && (
        <p className="ops-panel-note">
          {text.projectionPace
            .replace('{elapsed}', String(projection.elapsedDays))
            .replace('{done}', String(projection.doneCount))
            .replace('{remaining}', String(projection.remainingDays))}
        </p>
      )}
    </section>
  );
}
