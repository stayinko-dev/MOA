import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getGroups, createGroup, createGroupMeetup, getMeetups, requestMembership,
  getCommunityMembers, updateMembership, getCommunityPosts,
  createCommunityPost, deleteCommunityPost, removeCommunityMember,
  setCommunityPostPinned, duplicateGroup, setGroupArchived, MEETUP_TOPICS,
  type Group, type Meetup, type CommunityMember, type CommunityPost,
} from './meetupsApi';
import { ReportDialog } from '../safety/ReportDialog';
import { EmptyState } from '../../components/EmptyState';
import { CommunityInviteButton } from '../social/GrowthPanel';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import {
  canAdministerGroup, canChangeMemberRole, canRemoveMember,
  duplicateGroupName, isArchivedGroup, sortAnnouncements, summarizeGroup,
} from './groupTools';

/**
 * Groups are the persistent space; meetups are dated events inside a
 * group. This screen lists groups and, in the detail, keeps members,
 * announcements, the board, and upcoming/past meetups together so the
 * group lives on after a meetup ends (reviews stay on the past meetup).
 */
export function GroupsScreen({ focusGroupId, startCreating = false, onOpenMeetup, onOpenGroupChat }: {
  focusGroupId?: string | null;
  startCreating?: boolean;
  onOpenMeetup?: (meetupId: string) => void;
  onOpenGroupChat?: (communityId: string) => void;
} = {}) {
  const { copy, locale } = useLocale();
  const g = copy.groups;
  const m = copy.meetups;
  const gt = copy.groupTools;
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const [creating, setCreating] = useState(startCreating);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [draftTopic, setDraftTopic] = useState<string>(MEETUP_TOPICS[0]);
  const [joinPolicy, setJoinPolicy] = useState<'open' | 'approval'>('open');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const selected = (groups ?? []).find((x) => x.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setGroups(null); setFailed(false);
    try {
      const result = await getGroups();
      setGroups(result.groups); setIsSample(result.sample);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (focusGroupId && groups?.some((x) => x.id === focusGroupId)) {
      setSelectedId(focusGroupId);
    }
  }, [focusGroupId, groups]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    (groups ?? []).forEach((x) => { if (x.topic) set.add(x.topic); });
    return [...set];
  }, [groups]);

  const visible = useMemo(
    () => (groups ?? []).filter((x) => topic === 'all' || x.topic === topic),
    [groups, topic],
  );

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  async function handleCreateGroup() {
    if (saving) return;
    if (name.trim().length < 2) { setCreateError(g.createInvalid); return; }
    setSaving(true); setCreateError(null);
    try {
      const id = await createGroup({
        name, description, topic: draftTopic, joinPolicy, coverFile,
      });
      setName(''); setDescription(''); setJoinPolicy('open');
      setCoverFile(null); setCoverPreview(null);
      setCreating(false); setTopic('all'); setNote(g.groupCreated);
      await load();
      setSelectedId(id);
    } catch (error) {
      setCreateError(
        error instanceof Error && error.message === 'profile-missing'
          ? copy.feed.profileMissing
          : g.createError,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleJoin(group: Group) {
    setActionError(null); setNote(null);
    try {
      const status = await requestMembership({ communityId: group.id, joinPolicy: group.joinPolicy });
      setGroups((prev) => (prev ?? []).map((x) => (
        x.id === group.id
          ? { ...x, myStatus: status, member: status === 'active' ? true : x.member }
          : x
      )));
      setNote(status === 'pending' ? m.requestSent : null);
    } catch {
      setActionError(m.requestError);
    }
  }

  if (creating) {
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back" onClick={() => setCreating(false)}>
          ‹ {copy.feed.back}
        </button>
        <h2 className="meetup-title">{g.createTitle}</h2>
        <p className="feed-composer-subtitle">{g.createSubtitle}</p>
        <label className="profile-field">
          <span>{g.fieldName}</span>
          <input value={name} maxLength={80} autoFocus placeholder={g.namePlaceholder}
            onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{g.fieldDescription}</span>
          <textarea value={description} rows={4} maxLength={1000}
            placeholder={g.descriptionPlaceholder}
            onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.cover}</span>
          <input type="file" accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setCoverFile(file);
              setCoverPreview(file ? URL.createObjectURL(file) : null);
            }} />
        </label>
        {coverPreview
          ? <img className="meetup-cover-preview" src={coverPreview} alt="" />
          : <p className="meetup-field-hint">{m.coverHint}</p>}
        <p className="feed-field-label">{m.joinPolicy}</p>
        <div className="feed-chips feed-topic-picker" role="radiogroup" aria-label={m.joinPolicy}>
          {(['open', 'approval'] as const).map((policy) => (
            <button key={policy} type="button" role="radio" aria-checked={joinPolicy === policy}
              className={joinPolicy === policy ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setJoinPolicy(policy)}>
              {policy === 'open' ? m.joinOpen : m.joinApproval}
            </button>
          ))}
        </div>
        <p className="meetup-field-hint">
          {joinPolicy === 'open' ? m.joinOpenNote : m.joinApprovalNote}
        </p>
        <p className="feed-field-label">{m.fieldTopic}</p>
        <div className="feed-chips feed-topic-picker">
          {MEETUP_TOPICS.map((t) => (
            <button key={t} type="button" aria-pressed={draftTopic === t}
              className={draftTopic === t ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setDraftTopic(t)}>
              {topicLabel(t)}
            </button>
          ))}
        </div>
        {createError && <p className="feed-compose-error" role="alert">{createError}</p>}
        <button type="button" className="feed-publish" disabled={saving}
          onClick={() => void handleCreateGroup()}>
          {saving ? g.creating : g.create}
        </button>
      </section>
    );
  }

  if (selected) {
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back"
          onClick={() => { setSelectedId(null); setNote(null); setActionError(null); }}>
          ‹ {g.backToGroups}
        </button>
        {selected.coverUrl && <img className="meetup-cover" src={selected.coverUrl} alt="" />}
        <p className="meetup-label">
          {topicLabel(selected.topic)}
          {selected.member && <> · {g.joinedBadge}</>}
          {!selected.member && !selected.sample && !isArchivedGroup(selected.status) && (
            <> · {selected.joinPolicy === 'approval' ? m.approvalBadge : m.openBadge}</>
          )}
          {selected.sample && <> · {copy.feed.sampleBadge}</>}
          {isArchivedGroup(selected.status) && <> · {gt.archivedBadge}</>}
        </p>
        <h2 className="meetup-title">{selected.name}</h2>
        {isArchivedGroup(selected.status) && (
          <p className="feed-sample-note">{gt.archivedNote}</p>
        )}
        <p className="meetup-meta">
          {selected.memberCount !== null && selected.memberCount > 0 && (
            <>{g.membersCount.replace('{count}', String(selected.memberCount))} · </>
          )}
          {selected.upcomingCount > 0
            ? g.upcomingCount.replace('{count}', String(selected.upcomingCount))
            : g.noUpcoming}
        </p>
        {selected.description && <p className="profile-bio">{selected.description}</p>}
        {selected.sample && <p className="feed-sample-note">{g.sampleNote}</p>}
        {note && <p className="meetup-join-note" role="status">{note}</p>}
        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
        {!selected.member && !selected.sample && (
          <button type="button" className="feed-publish"
            disabled={selected.myStatus === 'pending'}
            onClick={() => void handleJoin(selected)}>
            {selected.myStatus === 'pending'
              ? m.requestPending
              : selected.joinPolicy === 'approval' ? m.requestJoin : g.join}
          </button>
        )}
        {!selected.sample && (
          <div className="growth-actions meetup-social-actions">
            {selected.member && onOpenGroupChat && (
              <button type="button" className="feed-chip is-on"
                onClick={() => onOpenGroupChat(selected.id)}>
                {copy.social.groupChat}
              </button>
            )}
            <CommunityInviteButton communityId={selected.id} communityName={selected.name} />
          </div>
        )}
        {!selected.sample && (
          <GroupSections
            group={selected}
            onOpenMeetup={onOpenMeetup}
            onMeetupCreated={() => { setNote(g.meetupCreated); void load(); }}
            onDuplicated={(id) => {
              setNote(gt.duplicated);
              void load().then(() => setSelectedId(id));
            }}
            onArchiveChanged={(archived) => {
              setGroups((prev) => (prev ?? []).map((x) => (
                x.id === selected.id
                  ? { ...x, status: archived ? 'archived' as const : 'active' as const }
                  : x
              )));
            }}
          />
        )}
        {!selected.sample && !selected.mine && (
          <button type="button" className="safety-action meetup-report"
            onClick={() => setReportOpen(true)}>
            {g.reportGroup}
          </button>
        )}
        {reportOpen && (
          <ReportDialog
            target={{
              targetType: 'community',
              targetId: selected.id,
              snapshot: {
                groupId: selected.id, name: selected.name,
                topic: selected.topic, description: selected.description,
              },
            }}
            onClose={() => setReportOpen(false)}
          />
        )}
      </section>
    );
  }

  return (
    <section className="meetups-screen">
      <div className="meetups-head">
        <div>
          <p className="meetup-label">{g.eyebrow}</p>
          <h2 className="meetup-title">{g.title}</h2>
        </div>
        <button type="button" className="feed-post-button" onClick={() => setCreating(true)}>
          {g.create}
        </button>
      </div>
      <p className="feed-composer-subtitle">{g.subtitle}</p>

      <div className="feed-chips" role="tablist" aria-label={m.fieldTopic}>
        <button type="button" role="tab" aria-selected={topic === 'all'}
          className={topic === 'all' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setTopic('all')}>{copy.feed.allTopics}</button>
        {topics.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={topic === t}
            className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setTopic(t)}>{topicLabel(t)}</button>
        ))}
      </div>

      {isSample && groups && (
        <p className="feed-sample-note">{g.sampleNote}{' '}
          {copy.emptyState.sampleCta}{' '}
          <button type="button" className="home-inline-link"
            onClick={() => setCreating(true)}>{g.create}</button>
        </p>
      )}
      {note && <p className="meetup-join-note" role="status">{note}</p>}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{g.loadError}</p>
          <button type="button" onClick={() => void load()}>{copy.feed.retry}</button>
        </section>
      ) : groups === null ? (
        <div className="feed-skeleton" role="status" aria-label={g.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-line" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          title={copy.emptyState.groupsTitle}
          body={copy.emptyState.groupsBody}
          actionLabel={g.create}
          onAction={() => setCreating(true)}
        />
      ) : (
        <div className="meetup-list">
          {visible.map((x) => (
            <article key={x.id} className="meetup-card"
              onClick={() => { setSelectedId(x.id); setNote(null); setActionError(null); }}>
              {x.coverUrl && <img className="meetup-card-cover" src={x.coverUrl} alt="" loading="lazy" decoding="async" />}
              <p className="meetup-label">
                {topicLabel(x.topic)}
                {x.member && <> · {g.joinedBadge}</>}
                {(x.sample || x.seed) && <> · {copy.feed.sampleBadge}</>}
                {isArchivedGroup(x.status) && <> · {gt.archivedBadge}</>}
              </p>
              <h3>{x.name}</h3>
              {x.description && <p className="meetup-meta">{x.description}</p>}
              <p className="meetup-meta">
                {x.memberCount !== null && x.memberCount > 0 && (
                  <>{g.membersCount.replace('{count}', String(x.memberCount))} · </>
                )}
                {x.nextStartsAt
                  ? g.nextMeetup.replace('{date}', formatDateTime(x.nextStartsAt, locale, viewerTimeZone()))
                  : g.noUpcoming}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Group detail sections: upcoming/past meetups (past ones carry the
 * reviews), announcements, board, and members with manager controls.
 * Managers create the next meetup here, optionally as a weekly series.
 */
function GroupSections({ group, onOpenMeetup, onMeetupCreated, onDuplicated, onArchiveChanged }: {
  group: Group;
  onOpenMeetup?: (meetupId: string) => void;
  onMeetupCreated: () => void;
  onDuplicated: (groupId: string) => void;
  onArchiveChanged: (archived: boolean) => void;
}) {
  const { copy, locale } = useLocale();
  const g = copy.groups;
  const m = copy.meetups;
  const gt = copy.groupTools;
  const isManager = group.myRole === 'host' || group.myRole === 'moderator';
  const isHost = canAdministerGroup(group.myRole);
  const archived = isArchivedGroup(group.status);
  const [toolBusy, setToolBusy] = useState(false);
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [members, setMembers] = useState<CommunityMember[] | null>(null);
  const [membersFailed, setMembersFailed] = useState(false);
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);
  const [postsFailed, setPostsFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [creatingMeetup, setCreatingMeetup] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState('');
  const [place, setPlace] = useState('');
  const [capacity, setCapacity] = useState('');
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [savingMeetup, setSavingMeetup] = useState(false);
  const [meetupError, setMeetupError] = useState<string | null>(null);

  const loadMeetups = useCallback(async () => {
    try {
      const result = await getMeetups();
      setMeetups(result.sample ? [] : result.meetups.filter((x) => x.communityId === group.id));
    } catch {
      setMeetups([]);
    }
  }, [group.id]);

  const loadMembers = useCallback(async () => {
    try {
      setMembers(await getCommunityMembers(group.id));
      setMembersFailed(false);
    } catch {
      setMembersFailed(true);
    }
  }, [group.id]);

  const loadPosts = useCallback(async () => {
    try {
      setPosts(await getCommunityPosts(group.id));
      setPostsFailed(false);
    } catch {
      setPostsFailed(true);
    }
  }, [group.id]);

  useEffect(() => {
    void loadMeetups();
    void loadMembers();
    if (group.member) void loadPosts();
  }, [loadMeetups, loadMembers, loadPosts, group.member]);

  async function handleMembership(
    userId: string,
    patch: { status?: 'active' | 'rejected'; role?: 'moderator' | 'member' },
  ) {
    setActionError(null);
    try {
      await updateMembership(group.id, userId, patch);
      await loadMembers();
    } catch {
      setActionError(m.actionError);
    }
  }

  async function handlePost(kind: 'post' | 'announcement') {
    const body = kind === 'announcement' ? announcementDraft : draft;
    if (posting || !body.trim()) return;
    setPosting(true); setActionError(null);
    try {
      await createCommunityPost(group.id, body, kind);
      if (kind === 'announcement') setAnnouncementDraft(''); else setDraft('');
      await loadPosts();
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'announcements-unavailable'
          ? g.announcementsUnavailable
          : m.boardPostError,
      );
    } finally {
      setPosting(false);
    }
  }

  async function handleDeletePost(postId: string) {
    setActionError(null);
    try {
      await deleteCommunityPost(postId);
      await loadPosts();
    } catch {
      setActionError(m.actionError);
    }
  }

  async function handlePin(post: CommunityPost) {
    setActionError(null);
    try {
      await setCommunityPostPinned(post.id, !post.pinnedAt);
      await loadPosts();
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'pin-unavailable'
          ? gt.pinUnavailable
          : gt.pinError,
      );
    }
  }

  async function handleRemoveMember(person: CommunityMember) {
    const name = person.displayName || person.username;
    if (!window.confirm(gt.removeConfirm.replace('{name}', name))) return;
    setActionError(null);
    try {
      await removeCommunityMember(group.id, person.userId);
      await loadMembers();
    } catch {
      setActionError(gt.removeError);
    }
  }

  async function handleDuplicate() {
    if (toolBusy) return;
    setToolBusy(true); setActionError(null);
    try {
      const id = await duplicateGroup(group, duplicateGroupName(group.name, gt.duplicateSuffix));
      onDuplicated(id);
    } catch {
      setActionError(gt.duplicateError);
    } finally {
      setToolBusy(false);
    }
  }

  async function handleArchiveToggle() {
    if (toolBusy) return;
    if (!archived && !window.confirm(gt.archiveConfirm)) return;
    setToolBusy(true); setActionError(null);
    try {
      await setGroupArchived(group.id, !archived);
      onArchiveChanged(!archived);
    } catch {
      setActionError(gt.archiveError);
    } finally {
      setToolBusy(false);
    }
  }

  async function handleCreateMeetup() {
    if (savingMeetup) return;
    const startsAt = when ? new Date(when) : null;
    if (title.trim().length < 2 || !startsAt || Number.isNaN(startsAt.getTime())) {
      setMeetupError(m.createInvalid);
      return;
    }
    const cap = capacity.trim() ? Number(capacity) : null;
    if (cap !== null && (!Number.isInteger(cap) || cap <= 0)) {
      setMeetupError(m.createInvalid);
      return;
    }
    setSavingMeetup(true); setMeetupError(null);
    try {
      await createGroupMeetup(group.id, {
        title,
        description,
        startsAt: startsAt.toISOString(),
        timezone: viewerTimeZone(),
        location: place,
        capacity: cap,
        repeatWeeks,
      });
      setTitle(''); setDescription(''); setWhen(''); setPlace(''); setCapacity('');
      setRepeatWeeks(1); setCreatingMeetup(false);
      await loadMeetups();
      onMeetupCreated();
    } catch (error) {
      setMeetupError(
        error instanceof Error && error.message === 'not-manager'
          ? g.managerOnly
          : error instanceof Error && error.message === 'profile-missing'
            ? copy.feed.profileMissing
            : m.createError,
      );
    } finally {
      setSavingMeetup(false);
    }
  }

  const upcoming = (meetups ?? []).filter((x) => !x.past);
  const past = (meetups ?? []).filter((x) => x.past);
  const announcements = sortAnnouncements(
    (posts ?? []).filter((x) => x.kind === 'announcement'),
  );
  const stats = summarizeGroup({
    members: members ?? [], meetups: meetups ?? [], posts: posts ?? [],
  });
  const boardPosts = (posts ?? []).filter((x) => x.kind !== 'announcement');
  const pending = (members ?? []).filter((x) => x.status === 'pending');
  const active = (members ?? []).filter((x) => x.status === 'active');
  const roleLabel = (role: CommunityMember['role']) =>
    role === 'host' ? m.roleHost : role === 'moderator' ? m.roleModerator : m.roleMember;

  const meetupRow = (x: Meetup) => (
    <li key={x.id}>
      <button type="button" className="group-meetup-row"
        onClick={() => onOpenMeetup?.(x.id)}>
        <span>
          <strong>{x.title}</strong>
          <small>
            {formatDateTime(x.startsAt, locale, x.timezone)}
            {x.location && <> · {x.location}</>}
            {x.seriesId && <> · {g.seriesBadge}</>}
            {x.rsvpedByMe && <> · {m.youAreGoing}</>}
          </small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
    </li>
  );

  const postRow = (post: CommunityPost) => (
    <li key={post.id}>
      <p className="meetup-review-head">
        <strong>{post.displayName || post.username}</strong>
        {post.kind === 'announcement' && (
          <span className="meetup-open-badge">{g.announcementBadge}</span>
        )}
        {post.pinnedAt && (
          <span className="meetup-open-badge">{gt.pinnedBadge}</span>
        )}
        <span>{formatDateTime(post.createdAt, locale, viewerTimeZone())}</span>
        {isManager && post.kind === 'announcement' && !archived && (
          <button type="button" className="safety-action"
            onClick={() => void handlePin(post)}>
            {post.pinnedAt ? gt.unpin : gt.pin}
          </button>
        )}
        {(post.mine || isManager) && (
          <button type="button" className="safety-action"
            onClick={() => void handleDeletePost(post.id)}>
            {m.deletePost}
          </button>
        )}
      </p>
      <p>{post.body}</p>
    </li>
  );

  return (
    <div className="meetup-sections">
      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {group.member && (
        <section className="meetup-section">
          <h3>{gt.stats}</h3>
          <div className="group-stats">
            {([
              [gt.statMembers, stats.activeMembers],
              [gt.statPending, stats.pendingMembers],
              [gt.statModerators, stats.moderators],
              [gt.statUpcoming, stats.upcomingMeetups],
              [gt.statPast, stats.pastMeetups],
              [gt.statBoardPosts, stats.boardPosts],
              [gt.statAnnouncements, stats.announcements],
              [gt.statPinned, stats.pinnedAnnouncements],
            ] as const).map(([label, value]) => (
              <div key={label} className="group-stat">
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="meetup-section">
        <h3>{g.upcomingMeetups}</h3>
        {meetups === null ? (
          <p className="feed-empty" role="status">{m.loadingSection}</p>
        ) : upcoming.length === 0 ? (
          <p className="feed-empty">{g.meetupsEmpty}</p>
        ) : (
          <ul className="group-meetup-list">{upcoming.map(meetupRow)}</ul>
        )}
        {isManager && !archived && !creatingMeetup && (
          <button type="button" className="feed-publish"
            onClick={() => setCreatingMeetup(true)}>
            {g.createMeetup}
          </button>
        )}
        {isManager && !archived && creatingMeetup && (
          <div className="group-meetup-form">
            <h4>{g.createMeetupTitle}</h4>
            <label className="profile-field">
              <span>{m.fieldTitle}</span>
              <input value={title} maxLength={100} placeholder={m.titlePlaceholder}
                onChange={(e) => setTitle(e.target.value)} />
            </label>
            <label className="profile-field">
              <span>{m.fieldDescription}</span>
              <textarea value={description} rows={3} maxLength={1000}
                placeholder={m.descriptionPlaceholder}
                onChange={(e) => setDescription(e.target.value)} />
            </label>
            <label className="profile-field">
              <span>{m.fieldWhen}</span>
              <input type="datetime-local" value={when}
                onChange={(e) => setWhen(e.target.value)} />
            </label>
            <label className="profile-field">
              <span>{m.fieldPlace}</span>
              <input value={place} maxLength={120} placeholder={m.placePlaceholder}
                onChange={(e) => setPlace(e.target.value)} />
            </label>
            <label className="profile-field">
              <span>{m.fieldCapacity}</span>
              <input value={capacity} inputMode="numeric" placeholder={m.capacityPlaceholder}
                onChange={(e) => setCapacity(e.target.value.replace(/[^0-9]/g, ''))} />
            </label>
            <p className="feed-field-label">{g.repeatLabel}</p>
            <div className="feed-chips feed-topic-picker" role="radiogroup" aria-label={g.repeatLabel}>
              {[1, 4, 8, 12].map((weeks) => (
                <button key={weeks} type="button" role="radio" aria-checked={repeatWeeks === weeks}
                  className={repeatWeeks === weeks ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setRepeatWeeks(weeks)}>
                  {weeks === 1 ? g.repeatOnce : g.repeatWeeks.replace('{count}', String(weeks))}
                </button>
              ))}
            </div>
            <p className="meetup-field-hint">{g.repeatHint}</p>
            {meetupError && <p className="feed-compose-error" role="alert">{meetupError}</p>}
            <button type="button" className="feed-publish" disabled={savingMeetup}
              onClick={() => void handleCreateMeetup()}>
              {savingMeetup ? m.creating : m.create}
            </button>
            <button type="button" className="feed-chip"
              onClick={() => setCreatingMeetup(false)}>
              {copy.home.createCancel}
            </button>
          </div>
        )}
      </section>

      <section className="meetup-section">
        <h3>{g.pastMeetups}</h3>
        {meetups === null ? (
          <p className="feed-empty" role="status">{m.loadingSection}</p>
        ) : past.length === 0 ? (
          <p className="feed-empty">{g.pastEmpty}</p>
        ) : (
          <ul className="group-meetup-list">{past.map(meetupRow)}</ul>
        )}
      </section>

      {group.member && (
        <section className="meetup-section">
          <h3>{g.announcements}</h3>
          {isManager && !archived && (
            <div className="meetup-board-form">
              <textarea value={announcementDraft} rows={3} maxLength={5000}
                placeholder={g.announcementPlaceholder}
                onChange={(e) => setAnnouncementDraft(e.target.value)} />
              <button type="button" className="feed-publish"
                disabled={posting || !announcementDraft.trim()}
                onClick={() => void handlePost('announcement')}>
                {g.announcementPost}
              </button>
            </div>
          )}
          {postsFailed ? (
            <p className="feed-empty" role="alert">{m.boardError}</p>
          ) : posts === null ? (
            <p className="feed-empty" role="status">{m.loadingSection}</p>
          ) : announcements.length === 0 ? (
            <p className="feed-empty">{g.announcementEmpty}</p>
          ) : (
            <ul className="meetup-board">{announcements.map(postRow)}</ul>
          )}
        </section>
      )}

      {group.member && (
        <section className="meetup-section">
          <h3>{m.board}</h3>
          {!archived && (
          <div className="meetup-board-form">
            <textarea value={draft} rows={3} maxLength={5000}
              placeholder={m.boardPlaceholder}
              onChange={(e) => setDraft(e.target.value)} />
            <button type="button" className="feed-publish" disabled={posting || !draft.trim()}
              onClick={() => void handlePost('post')}>
              {m.boardPost}
            </button>
          </div>
          )}
          {postsFailed ? (
            <p className="feed-empty" role="alert">{m.boardError}</p>
          ) : posts === null ? (
            <p className="feed-empty" role="status">{m.loadingSection}</p>
          ) : boardPosts.length === 0 ? (
            <p className="feed-empty">{m.boardEmpty}</p>
          ) : (
            <ul className="meetup-board">{boardPosts.map(postRow)}</ul>
          )}
        </section>
      )}

      <section className="meetup-section">
        <h3>{m.members}{active.length > 0 && <> · {active.length}</>}</h3>
        {membersFailed ? (
          <p className="feed-empty" role="alert">{m.membersError}</p>
        ) : members === null ? (
          <p className="feed-empty" role="status">{m.loadingSection}</p>
        ) : (
          <>
            {isManager && pending.length > 0 && (
              <>
                <p className="meetup-label">{m.pendingRequests} · {pending.length}</p>
                <ul className="meetup-members">
                  {pending.map((person) => (
                    <li key={person.userId}>
                      <span className="meetup-member-name">
                        {person.displayName || person.username}
                        {person.username && <small>@{person.username}</small>}
                      </span>
                      <span className="meetup-member-actions">
                        <button type="button" className="feed-chip is-on"
                          onClick={() => void handleMembership(person.userId, { status: 'active' })}>
                          {m.approve}
                        </button>
                        <button type="button" className="feed-chip"
                          onClick={() => void handleMembership(person.userId, { status: 'rejected' })}>
                          {m.reject}
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <ul className="meetup-members">
              {active.map((person) => (
                <li key={person.userId}>
                  <span className="meetup-member-name">
                    {person.avatarUrl && <img src={person.avatarUrl} alt="" />}
                    {person.displayName || person.username}
                    {person.username && <small>@{person.username}</small>}
                    <span className="meetup-open-badge">{roleLabel(person.role)}</span>
                  </span>
                  <span className="meetup-member-actions">
                    {canChangeMemberRole(group.myRole, person.role) && (
                      <button type="button" className="safety-action"
                        onClick={() => void handleMembership(person.userId, {
                          role: person.role === 'moderator' ? 'member' : 'moderator',
                        })}>
                        {person.role === 'moderator' ? m.removeModerator : m.makeModerator}
                      </button>
                    )}
                    {canRemoveMember(group.myRole, person.role, person.mine ?? false) && (
                      <button type="button" className="safety-action"
                        onClick={() => void handleRemoveMember(person)}>
                        {gt.removeMember}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {group.member && (
        <section className="meetup-section">
          <h3>{gt.title}</h3>
          <p className="meetup-label">{gt.permissions}</p>
          <ul className="group-permissions">
            <li>{gt.hostPowers}</li>
            <li>{gt.moderatorPowers}</li>
            <li>{gt.memberPowers}</li>
          </ul>
          {isHost && (
            <div className="growth-actions meetup-social-actions">
              <button type="button" className="feed-chip" disabled={toolBusy}
                onClick={() => void handleDuplicate()}>
                {gt.duplicate}
              </button>
              <button type="button" className="feed-chip" disabled={toolBusy}
                onClick={() => void handleArchiveToggle()}>
                {archived ? gt.restore : gt.archive}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
