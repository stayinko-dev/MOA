import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { formatDate, relativeTime } from '../../lib/datetime';
import {
  autoBalanceTeams, buildIntroCards, collectMeetupAlbum,
  filterMeetupAlbum, parseTeamAssignments, pruneTeamAssignments,
  summarizeIntroCards, summarizeMeetupAlbum, summarizeTeamBattle,
  teamStorageKey, type AlbumFilter, type AlbumPost,
  type IntroMember, type TeamAssignments, type TeamParticipant,
  type TeamSide,
} from './batch32Tools';

/**
 * Batch unit 32 panels, no migration:
 * 1. Challenge team battle: the A/B split is device-only;
 *    scores come from real participant progress. It never
 *    changes the server ranking or badges.
 * 2. Meetup photo album: all board photos in one grid with
 *    before/after-start filters and an enlarged view.
 * 3. Group member intro cards: active members with the
 *    intro fields their profile visibility allows this
 *    viewer to see.
 */

export function TeamBattlePanel({ challengeId, participants }: {
  challengeId: string;
  participants: TeamParticipant[] | null;
}) {
  const { copy } = useLocale();
  const text = copy.batch32Tools;
  const [assignments, setAssignments] = useState<TeamAssignments>({});

  useEffect(() => {
    try {
      setAssignments(parseTeamAssignments(
        localStorage.getItem(teamStorageKey(challengeId))));
    } catch {
      setAssignments({});
    }
  }, [challengeId]);

  if (participants === null) return null;

  function save(next: TeamAssignments) {
    const clean = pruneTeamAssignments(next, participants ?? []);
    setAssignments(clean);
    try {
      localStorage.setItem(
        teamStorageKey(challengeId), JSON.stringify(clean));
    } catch { /* device-only convenience */ }
  }

  function assign(userId: string, side: TeamSide | null) {
    const next = { ...assignments };
    if (side === null) delete next[userId];
    else next[userId] = side;
    save(next);
  }

  const battle = summarizeTeamBattle(participants, assignments);
  const assignedCount = battle.a.members.length
    + battle.b.members.length;
  const leaderText = battle.leader === null ? text.teamLeaderNone
    : battle.leader === 'tie' ? text.teamLeaderTie
      : (battle.leader === 'a' ? text.teamA : text.teamB)
        + ' ' + text.teamLeader;

  const teamBlock = (side: TeamSide) => {
    const team = side === 'a' ? battle.a : battle.b;
    return (
      <div className="batch32-team">
        <h4>{side === 'a' ? text.teamA : text.teamB}</h4>
        <p className="batch32-team-score">
          {text.teamScore.replace('{count}', String(team.score))}
        </p>
        <p className="meetup-field-hint">
          {text.teamMeta
            .replace('{members}', String(team.members.length))
            .replace('{average}', String(team.averageProgress))
            .replace('{completers}', String(team.completers))}
        </p>
        {team.members.length === 0 ? (
          <p className="feed-empty">{text.teamEmpty}</p>
        ) : (
          <ul className="batch32-team-members">
            {team.members.map((member) => (
              <li key={member.userId}>
                <span>
                  {member.displayName || member.username}
                  {member.mine && <> · {text.teamYou}</>}
                </span>
                <span>{member.checkinCount}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <section className="meetup-section batch32-card"
      aria-labelledby="batch32-team-title">
      <h3 id="batch32-team-title">{text.teamTitle}</h3>
      <p className="meetup-field-hint">{text.teamNote}</p>
      {participants.length < 2 ? (
        <p className="feed-empty">{text.teamTooFew}</p>
      ) : (
        <>
          <p role="status">
            {assignedCount === 0
              ? text.teamNotStarted : leaderText}
          </p>
          <div className="batch32-teams">
            {teamBlock('a')}
            {teamBlock('b')}
          </div>
          <div className="batch32-actions">
            <button type="button" className="feed-chip"
              onClick={() => save(autoBalanceTeams(participants))}>
              {text.teamAutoBalance}
            </button>
            {assignedCount > 0 && (
              <button type="button" className="feed-chip"
                onClick={() => save({})}>
                {text.teamClear}
              </button>
            )}
          </div>
          <h4>{text.teamAssignTitle}</h4>
          <ul className="batch32-assign">
            {participants.map((participant) => {
              const side = assignments[participant.userId] ?? null;
              const name = participant.displayName
                || participant.username;
              return (
                <li key={participant.userId}>
                  <span>
                    {name}
                    {participant.mine && <> · {text.teamYou}</>}
                    <small>
                      {text.teamCheckins.replace(
                        '{count}', String(participant.checkinCount))}
                    </small>
                  </span>
                  <span className="batch32-assign-buttons"
                    role="group"
                    aria-label={text.teamAssignLabel
                      .replace('{name}', name)}>
                    {(['a', 'b'] as const).map((option) => (
                      <button key={option} type="button"
                        className="feed-chip"
                        aria-pressed={side === option}
                        onClick={() => assign(
                          participant.userId,
                          side === option ? null : option)}>
                        {option === 'a' ? text.teamA : text.teamB}
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
          {battle.unassigned.length > 0 && assignedCount > 0 && (
            <p className="meetup-field-hint">
              {text.teamUnassigned.replace(
                '{count}', String(battle.unassigned.length))}
            </p>
          )}
        </>
      )}
    </section>
  );
}

const ALBUM_PAGE = 9;

export function MeetupAlbumPanel({ posts, startsAt }: {
  posts: AlbumPost[] | null;
  startsAt: string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch32Tools;
  const [filter, setFilter] = useState<AlbumFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(
    null);

  if (posts === null) return null;
  const photos = collectMeetupAlbum(posts, startsAt);
  const summary = summarizeMeetupAlbum(photos);
  const visible = filterMeetupAlbum(photos, filter);
  const shown = showAll ? visible : visible.slice(0, ALBUM_PAGE);
  const selected = visible.find(
    (photo) => photo.postId === selectedPostId) ?? null;
  const filters: { key: AlbumFilter; label: string; count: number }[] = [
    { key: 'all', label: text.albumAll, count: summary.total },
    { key: 'after', label: text.albumAfter, count: summary.afterStart },
    { key: 'before', label: text.albumBefore, count: summary.beforeStart },
  ];

  return (
    <section className="meetup-section batch32-card"
      aria-labelledby="batch32-album-title">
      <h3 id="batch32-album-title">{text.albumTitle}</h3>
      <p className="meetup-field-hint">{text.albumNote}</p>
      {photos.length === 0 ? (
        <p className="feed-empty">{text.albumEmpty}</p>
      ) : (
        <>
          <p className="meetup-field-hint">
            {text.albumSummary
              .replace('{photos}', String(summary.total))
              .replace('{authors}', String(summary.authors))}
          </p>
          <div className="batch32-actions" role="group"
            aria-label={text.albumTitle}>
            {filters.map((item) => (
              <button key={item.key} type="button" className="feed-chip"
                aria-pressed={filter === item.key}
                onClick={() => {
                  setFilter(item.key);
                  setShowAll(false);
                  setSelectedPostId(null);
                }}>
                {item.label} · {item.count}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="feed-empty">{text.albumFilterEmpty}</p>
          ) : (
            <div className="group-gallery">
              {shown.map((photo) => (
                <button key={photo.postId} type="button"
                  className="group-gallery-item"
                  aria-pressed={selectedPostId === photo.postId}
                  aria-label={text.albumOpen
                    .replace('{name}', photo.authorLabel || text.albumTitle)}
                  onClick={() => setSelectedPostId(
                    selectedPostId === photo.postId
                      ? null : photo.postId)}>
                  <img src={photo.url} alt="" loading="lazy"
                    decoding="async" />
                </button>
              ))}
            </div>
          )}
          {selected && (
            <figure className="my-media-selected">
              <img src={selected.url}
                alt={text.albumOpen.replace(
                  '{name}', selected.authorLabel || text.albumTitle)}
                decoding="async" />
              <figcaption>
                <span>{selected.authorLabel}</span>
                <span>{relativeTime(selected.createdAt, locale)}</span>
                <span>
                  {selected.afterStart
                    ? text.albumAfter : text.albumBefore}
                </span>
                {selected.body && <p>{selected.body}</p>}
              </figcaption>
            </figure>
          )}
          {visible.length > ALBUM_PAGE && (
            <button type="button" className="feed-chip my-media-more"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}>
              {showAll ? text.albumShowLess
                : text.albumShowMore.replace(
                  '{count}', String(visible.length - ALBUM_PAGE))}
            </button>
          )}
        </>
      )}
    </section>
  );
}

const INTRO_PAGE = 6;

export function MemberIntroCardsPanel({ members, onOpenMember }: {
  members: IntroMember[] | null;
  onOpenMember?: (userId: string) => void;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch32Tools;
  const [showAll, setShowAll] = useState(false);

  if (members === null) return null;
  const cards = buildIntroCards(members);
  const summary = summarizeIntroCards(cards);
  const shown = showAll ? cards : cards.slice(0, INTRO_PAGE);
  const roleLabel = (role: IntroMember['role']) =>
    role === 'host' ? copy.meetups.roleHost
      : role === 'moderator' ? copy.meetups.roleModerator
        : copy.meetups.roleMember;
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[
      topic as keyof typeof copy.feed.topicLabels] ?? topic;

  return (
    <section className="meetup-section batch32-card"
      aria-labelledby="batch32-intro-title">
      <h3 id="batch32-intro-title">{text.introTitle}</h3>
      <p className="meetup-field-hint">{text.introNote}</p>
      {cards.length === 0 ? (
        <p className="feed-empty">{text.introEmpty}</p>
      ) : (
        <>
          <p className="meetup-field-hint">
            {text.introSummary
              .replace('{total}', String(summary.total))
              .replace('{withIntro}', String(summary.withIntro))}
          </p>
          <ul className="batch32-intro-cards">
            {shown.map((card) => (
              <li key={card.userId} className="batch32-intro-card">
                <div className="batch32-intro-head">
                  {card.avatarUrl ? (
                    <img src={card.avatarUrl} alt="" loading="lazy"
                      decoding="async" />
                  ) : (
                    <span className="batch32-intro-initial"
                      aria-hidden="true">
                      {(card.name || '?').slice(0, 1)}
                    </span>
                  )}
                  <span className="batch32-intro-name">
                    <strong>{card.name || text.introNoName}</strong>
                    {card.username && <small>@{card.username}</small>}
                  </span>
                  <span className="meetup-open-badge">
                    {roleLabel(card.role)}
                  </span>
                </div>
                {card.bio && <p>{card.bio}</p>}
                {(card.city || card.joinedAt) && (
                  <p className="meetup-field-hint">
                    {card.city}
                    {card.city && card.joinedAt && ' · '}
                    {card.joinedAt && text.introJoined.replace(
                      '{date}', formatDate(card.joinedAt, locale))}
                  </p>
                )}
                {card.interests.length > 0 && (
                  <div className="batch32-actions">
                    {card.interests.map((interest) => (
                      <span key={interest} className="feed-chip">
                        {topicLabel(interest)}
                      </span>
                    ))}
                  </div>
                )}
                {!card.hasIntro && (
                  <p className="meetup-field-hint">
                    {card.introHidden
                      ? text.introHidden : text.introBlank}
                  </p>
                )}
                {onOpenMember && card.name && (
                  <button type="button" className="feed-chip"
                    onClick={() => onOpenMember(card.userId)}>
                    {text.introOpenProfile}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {cards.length > INTRO_PAGE && (
            <button type="button" className="feed-chip my-media-more"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}>
              {showAll ? text.introShowLess
                : text.introShowMore.replace(
                  '{count}', String(cards.length - INTRO_PAGE))}
            </button>
          )}
        </>
      )}
    </section>
  );
}
