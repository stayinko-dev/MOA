import { useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDateTime } from '../../lib/datetime';
import { getSupabaseClient } from '../../lib/supabase/client';
import type { ParticipantProgress } from '../challenges/challengeTools';
import type { FeedPost } from '../feed/feedApi';
import { followMember, getMyFollowingIds } from '../follow/followApi';
import type {
  CommunityMember, Group, Meetup,
} from '../meetups/meetupsApi';
import type { ProfileVisibility } from '../profile/profileApi';
import type { ConversationSummary } from '../social/socialApi';
import {
  summarizeGroupsByCategory, summarizeMemberFollowPicks,
  summarizeMessageWeek, summarizeParticipantInterests,
  summarizePlaceRegions, summarizePopularTopicsWeek,
  type MemberFollowPicks,
} from './batch65Tools';

/**
 * Batch unit 65 panels, six units, no migration:
 * 1. Feed popular topics this week in the home news section.
 * 2. Explore groups by category under challenges by category.
 * 3. Meetup place regions under the host's other meetups.
 * 4. Group member follow picks under member anniversaries.
 * 5. Challenge participant interests under participant regions.
 * 6. My message week under the unread cleanup panel.
 */

export function PopularTopicsWeekPanel({
  posts, interests, topicLabel, onOpenPost,
}: {
  posts: FeedPost[] | null;
  interests: string[];
  topicLabel: (topic: string) => string;
  onOpenPost: (post: FeedPost) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch65Tools;
  const summary = useMemo(() => summarizePopularTopicsWeek({
    posts: posts ?? [],
    interests,
  }), [posts, interests]);
  if (posts === null || summary.quiet) return null;
  const byId = new Map(posts.map((post) => [post.id, post]));
  return (
    <section className="batch65-panel" aria-label={text.topicsTitle}>
      <h4 className="batch65-title">{text.topicsTitle}</h4>
      <p className="batch65-note">
        {text.topicsSummary
          .replace('{posts}', String(summary.posts))
          .replace('{kinds}', String(summary.kinds))}
        {' · '}{text.topicsPrevious.replace(
          '{count}', String(summary.previousPosts))}
        {summary.rising > 0 && (
          <> · {text.topicsRising.replace(
            '{count}', String(summary.rising))}</>
        )}
        {summary.authors > 0 && (
          <> · {text.topicsAuthors.replace(
            '{count}', String(summary.authors))}</>
        )}
      </p>
      <ul className="batch65-rows">
        {summary.rows.map((row) => (
          <li key={row.topic}>
            <button type="button" className="batch65-row-button"
              onClick={() => {
                const post = byId.get(row.latestPostId);
                if (post) onOpenPost(post);
              }}>
              <strong>
                {topicLabel(row.topic)}
                {row.mine && <> · {text.topicsMineBadge}</>}
                {row.rising && <> · {text.topicsRisingBadge}</>}
              </strong>
              <span>
                {text.topicsRow
                  .replace('{count}', String(row.posts))
                  .replace('{authors}', String(row.authors))}
                {' · '}{text.topicsRowPrevious.replace(
                  '{count}', String(row.previousPosts))}
                {row.reactions > 0 && (
                  <> · {text.topicsRowReactions.replace(
                    '{count}', String(row.reactions))}</>
                )}
              </span>
              {row.latestAuthor && (
                <span>{text.topicsRowLatest.replace(
                  '{name}', row.latestAuthor)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="batch65-note">{text.topicsNote}</p>
    </section>
  );
}

export function GroupsByCategoryPanel({
  groups, topicLabel, onOpenGroup, onPickTopic,
}: {
  groups: Group[] | null;
  topicLabel: (topic: string) => string;
  onOpenGroup: (groupId: string) => void;
  onPickTopic: (topic: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch65Tools;
  const summary = useMemo(() => summarizeGroupsByCategory({
    groups: groups ?? [],
  }), [groups]);
  if (groups === null || summary.quiet) return null;
  return (
    <section className="batch65-panel" aria-label={text.groupsTitle}>
      <h4 className="batch65-title">{text.groupsTitle}</h4>
      <p className="batch65-note">
        {text.groupsSummary
          .replace('{groups}', String(summary.groups))
          .replace('{kinds}', String(summary.kinds))}
        {summary.openJoin > 0 && (
          <> · {text.groupsOpen.replace(
            '{count}', String(summary.openJoin))}</>
        )}
        {summary.upcoming > 0 && (
          <> · {text.groupsUpcoming.replace(
            '{count}', String(summary.upcoming))}</>
        )}
      </p>
      <ul className="batch65-rows">
        {summary.rows.map((row) => (
          <li key={row.topic} className="batch65-row-card">
            <strong>{topicLabel(row.topic)}</strong>
            <span>
              {text.groupsRow
                .replace('{groups}', String(row.groups))
                .replace('{open}', String(row.openJoin))}
              {row.upcoming > 0 && (
                <> · {text.groupsRowUpcoming.replace(
                  '{count}', String(row.upcoming))}</>
              )}
              {row.new30d > 0 && (
                <> · {text.groupsRowNew.replace(
                  '{count}', String(row.new30d))}</>
              )}
              {row.joined > 0 && (
                <> · {text.groupsRowJoined.replace(
                  '{count}', String(row.joined))}</>
              )}
            </span>
            <span className="batch65-actions">
              <button type="button" className="batch65-action"
                onClick={() => onPickTopic(row.topic)}>
                {text.groupsPickTopic}
              </button>
              {row.topGroupId && (
                <button type="button" className="batch65-action"
                  onClick={() => onOpenGroup(row.topGroupId)}>
                  {text.groupsTop.replace('{name}', row.topGroupName)}
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="batch65-note">{text.groupsNote}</p>
    </section>
  );
}

export function PlaceRegionsPanel({
  meetups, thisLocation, onOpenMeetup,
}: {
  meetups: Meetup[] | null;
  thisLocation: string | null;
  onOpenMeetup: (meetupId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch65Tools;
  const summary = useMemo(() => summarizePlaceRegions({
    meetups: meetups ?? [],
    thisLocation,
  }), [meetups, thisLocation]);
  if (meetups === null || summary.quiet) return null;
  return (
    <section className="batch65-panel" aria-label={text.placesTitle}>
      <h4 className="batch65-title">{text.placesTitle}</h4>
      <p className="batch65-note">
        {text.placesSummary
          .replace('{meetups}', String(summary.located))
          .replace('{kinds}', String(summary.kinds))}
        {summary.going > 0 && (
          <> · {text.placesGoing.replace(
            '{count}', String(summary.going))}</>
        )}
        {summary.unlocated > 0 && (
          <> · {text.placesUnlocated.replace(
            '{count}', String(summary.unlocated))}</>
        )}
        {summary.thisRegion && (
          <> · {text.placesThis.replace(
            '{region}', summary.thisRegion)}</>
        )}
      </p>
      <ul className="batch65-rows">
        {summary.rows.map((row) => (
          <li key={row.region}>
            <button type="button" className="batch65-row-button"
              onClick={() => onOpenMeetup(row.nextMeetupId)}>
              <strong>
                {row.region}
                {row.mine && <> · {text.placesMineBadge}</>}
              </strong>
              <span>
                {text.placesRow
                  .replace('{meetups}', String(row.meetups))
                  .replace('{places}', String(row.places))}
                {row.going > 0 && (
                  <> · {text.placesRowGoing.replace(
                    '{count}', String(row.going))}</>
                )}
              </span>
              <span>
                {text.placesNext
                  .replace('{title}', row.nextTitle)
                  .replace(
                    '{when}', formatDateTime(row.nextStartsAt, locale))}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="batch65-note">{text.placesNote}</p>
    </section>
  );
}

export function MemberFollowPanel({
  members, onOpenMember,
}: {
  members: CommunityMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch65Tools;
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const [summary, setSummary] = useState<MemberFollowPicks | null>(null);
  const [followed, setFollowed] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!members || members.length === 0) return;
      try {
        const followingIds = await getMyFollowingIds();
        if (cancelled) return;
        setSummary(summarizeMemberFollowPicks({
          members,
          myInterests: members.find((member) => member.mine)
            ?.interests ?? [],
          followingIds,
        }));
      } catch {
        // Following state unreadable: show nothing rather than
        // recommending people I may already follow.
      }
    })();
    return () => { cancelled = true; };
  }, [members]);

  if (members === null || summary === null || summary.quiet) return null;

  async function handleFollow(userId: string) {
    setBusy(userId);
    setFailed(false);
    try {
      const visibility = (members ?? [])
        .find((member) => member.userId === userId)?.visibility;
      await followMember(
        userId, (visibility ?? 'public') as ProfileVisibility);
      setFollowed((prev) => new Set(prev).add(userId));
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  const roleLabel = (role: string) => (role === 'host'
    ? text.memberFollowHost
    : role === 'moderator'
      ? text.memberFollowModerator
      : text.memberFollowMember);

  return (
    <section className="batch65-panel" aria-label={text.memberFollowTitle}>
      <h4 className="batch65-title">{text.memberFollowTitle}</h4>
      <p className="batch65-note">
        {text.memberFollowSummary
          .replace('{candidates}', String(summary.candidates))
          .replace('{members}', String(summary.members))}
        {summary.alreadyFollowing > 0 && (
          <> · {text.memberFollowAlready.replace(
            '{count}', String(summary.alreadyFollowing))}</>
        )}
        {summary.withShared > 0 && (
          <> · {text.memberFollowShared.replace(
            '{count}', String(summary.withShared))}</>
        )}
      </p>
      <ul className="batch65-rows">
        {summary.rows.map((row) => (
          <li key={row.userId} className="batch65-row-card">
            <strong>
              {row.displayName || text.memberFollowUnknownName}
              {' · '}{roleLabel(row.role)}
            </strong>
            <span>
              {row.sharedInterests.length > 0
                ? text.memberFollowRowShared.replace(
                  '{topics}',
                  row.sharedInterests.map(topicLabel).join(' · '))
                : text.memberFollowRowInterests.replace(
                  '{count}', String(row.interests))}
              {row.city && (
                <> · {text.memberFollowRowCity.replace(
                  '{city}', row.city)}</>
              )}
            </span>
            <span className="batch65-actions">
              {onOpenMember && (
                <button type="button" className="batch65-action"
                  onClick={() => onOpenMember(row.userId)}>
                  {text.memberFollowProfile}
                </button>
              )}
              <button type="button" className="batch65-action"
                disabled={busy === row.userId || followed.has(row.userId)}
                onClick={() => void handleFollow(row.userId)}>
                {followed.has(row.userId)
                  ? text.memberFollowDone : text.memberFollowButton}
              </button>
            </span>
          </li>
        ))}
      </ul>
      {failed && (
        <p className="batch65-note" role="alert">
          {text.memberFollowFailed}
        </p>
      )}
      <p className="batch65-note">{text.memberFollowNote}</p>
    </section>
  );
}

export function ParticipantInterestsPanel({
  participants,
}: {
  participants: ParticipantProgress[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch65Tools;
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const [interests, setInterests] = useState<
    Record<string, string[]> | null>(null);
  const [myInterests, setMyInterests] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabaseClient();
      if (!supabase || !participants || participants.length === 0) return;
      const ids = [...new Set(participants.map((p) => p.userId))];
      const mineId = participants.find((p) => p.mine)?.userId;
      let query = await supabase.from('profiles')
        .select('id,interests,visibility').in('id', ids).limit(1000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,interests').in('id', ids).limit(1000) as typeof query;
      }
      if (cancelled || query.error) return;
      const map: Record<string, string[]> = {};
      for (const row of (query.data ?? []) as any[]) {
        // A private profile's interests are not aggregated for
        // others; my own row still counts for myself.
        if (row.visibility === 'private' && row.id !== mineId) continue;
        map[row.id as string] = Array.isArray(row.interests)
          ? row.interests.filter(
            (item: unknown): item is string => typeof item === 'string')
          : [];
      }
      setInterests(map);
      if (mineId) setMyInterests(map[mineId] ?? []);
    })();
    return () => { cancelled = true; };
  }, [participants]);

  const summary = useMemo(() => summarizeParticipantInterests({
    participants: participants ?? [],
    interests: interests ?? {},
    myInterests,
  }), [participants, interests, myInterests]);
  if (participants === null || interests === null || summary.quiet) {
    return null;
  }
  return (
    <section className="batch65-panel" aria-label={text.participantTitle}>
      <h4 className="batch65-title">{text.participantTitle}</h4>
      <p className="batch65-note">
        {text.participantSummary
          .replace('{participants}', String(summary.participants))
          .replace('{known}', String(summary.known))
          .replace('{kinds}', String(summary.kinds))}
        {summary.sharedWithMe > 0 && (
          <> · {text.participantShared.replace(
            '{count}', String(summary.sharedWithMe))}</>
        )}
      </p>
      <ul className="batch65-lines">
        {summary.rows.map((row) => (
          <li key={row.topic}>
            {text.participantRow
              .replace('{topic}', topicLabel(row.topic))
              .replace('{count}', String(row.participants))
              .replace('{share}', String(row.sharePercent))}
            {row.mine && <> · {text.participantMineBadge}</>}
            {row.checkins > 0 && (
              <> · {text.participantRowCheckins.replace(
                '{count}', String(row.checkins))}</>
            )}
            {row.completed > 0 && (
              <> · {text.participantRowCompleted.replace(
                '{count}', String(row.completed))}</>
            )}
          </li>
        ))}
      </ul>
      <p className="batch65-note">{text.participantNote}</p>
    </section>
  );
}

export function MessageWeekPanel({
  conversations,
}: {
  conversations: ConversationSummary[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch65Tools;
  const summary = useMemo(() => summarizeMessageWeek({
    conversations: conversations ?? [],
  }), [conversations]);
  if (conversations === null || summary.quiet) return null;
  return (
    <section className="batch65-panel" aria-label={text.messageTitle}>
      <h4 className="batch65-title">{text.messageTitle}</h4>
      <p className="batch65-note">
        {text.messageSummary.replace('{count}', String(summary.active7d))}
        {' · '}{text.messagePrevious.replace(
          '{count}', String(summary.previous7d))}
        {summary.direct7d > 0 && (
          <> · {text.messageDirect.replace(
            '{count}', String(summary.direct7d))}</>
        )}
        {summary.group7d > 0 && (
          <> · {text.messageGroup.replace(
            '{count}', String(summary.group7d))}</>
        )}
        {summary.today > 0 && (
          <> · {text.messageToday.replace(
            '{count}', String(summary.today))}</>
        )}
        {summary.mineLast7d > 0 && (
          <> · {text.messageMineLast.replace(
            '{count}', String(summary.mineLast7d))}</>
        )}
        {summary.unread > 0 && (
          <> · {text.messageUnread
            .replace('{count}', String(summary.unread))
            .replace(
              '{conversations}', String(summary.unreadConversations))}</>
        )}
      </p>
      <p className="batch65-note">{text.messageNote}</p>
    </section>
  );
}
