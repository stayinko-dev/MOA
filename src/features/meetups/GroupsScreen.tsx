import {
  Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import { useLocale } from '../../i18n/locale';
import { preferredScrollBehavior } from '../../lib/display';
import {
  getGroups, createGroup, createGroupMeetup, getMeetups, requestMembership,
  getCommunityMembers, updateMembership, getCommunityPosts,
  createCommunityPost, deleteCommunityPost, removeCommunityMember,
  setCommunityPostPinned, duplicateGroup, setGroupArchived, MEETUP_TOPICS,
  type Group, type Meetup, type CommunityMember, type CommunityPost,
  type BoardCategory,
} from './meetupsApi';
import { ReportDialog } from '../safety/ReportDialog';
import { RoomSpecPanels } from './RoomSpecPanels';
import { meetupCoverUrl } from './meetupCover';
import {
  ROOM_FEATURE_KEYS, ROOM_TEMPLATES, flagsFromKeys, normalizeRoomFeatures,
  type RoomFeatureFlags, type RoomTemplateKey,
} from './roomFeatures';
import { EmptyState } from '../../components/EmptyState';
import { CommunityInviteButton } from '../social/GrowthPanel';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import {
  canAdministerGroup, canChangeMemberRole, canRemoveMember,
  duplicateGroupName, isArchivedGroup, sortAnnouncements,
} from './groupTools';
import {
  BOARD_CATEGORIES, boardCategoryCounts, filterBoardPosts, galleryPhotos,
  groupMembers, searchMembers, summarizeGroupActivity,
  type BoardCategoryFilter,
} from './groupDetail';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import { recordRecentView } from '../batch/batch2Api';
import { getGroupActivitySignals } from '../batch/batch3Api';
import {
  groupActivityScore, sortGroupsByActivity,
  type GroupActivitySignal, type GroupSortMode,
} from '../batch/batch3Tools';
import { GroupActivityPicks } from '../batch/Batch3Panels';
import { GroupNewPostBadge } from '../batch/Batch6Panels';
import { getGroupNewPostCounts, markGroupOpened } from '../batch/batch6Api';
import { GroupSchedulePanel } from '../batch/Batch10Panels';
import { GroupMemberRankingPanel } from '../batch/Batch12Panels';
import { GroupWelcomeCard } from '../batch/Batch14Panels';
import { WelcomeTemplatePanel } from '../batch/Batch37Panels';
import { GroupOpsStatsPanel } from '../batch/Batch15Panels';
import { GroupPopularPostsPanel } from '../batch/Batch17Panels';
import { GroupAttendancePanel } from '../batch/Batch19Panels';
import { GroupCategoryStatsPanel } from '../batch/Batch20Panels';
import {
  markAnnouncementsRead, parseAnnouncementReadState,
  summarizeAnnouncementReads, type AnnouncementReadState,
} from '../batch/batch29Tools';
import { GroupRulesPanel } from '../batch/Batch31Panels';
import { MemberIntroCardsPanel } from '../batch/Batch32Panels';
import { GroupMonthlyRecapPanel } from '../batch/Batch34Panels';
const GroupReportSharePanel = lazy(() => import('../batch/Batch46Panels')
  .then((m) => ({ default: m.GroupReportSharePanel })));
const GroupOnboardingPanel = lazy(() => import('../batch/Batch48Panels')
  .then((m) => ({ default: m.GroupOnboardingPanel })));
const GroupCategoryActivityPanel = lazy(
  () => import('../batch/Batch51Panels')
    .then((m) => ({ default: m.GroupCategoryActivityPanel })));
// Batch unit 52: ranking breadth loads with the ranking.
const RankingBreadthPanel = lazy(
  () => import('../batch/Batch52Panels')
    .then((m) => ({ default: m.RankingBreadthPanel })));

// Batch unit 53: announcement collection loads with announcements.
const AnnouncementCollectionPanel = lazy(
  () => import('../batch/Batch53Panels')
    .then((m) => ({ default: m.AnnouncementCollectionPanel })));

// Batch unit 54: popular members load with the ranking.
const PopularMembersPanel = lazy(
  () => import('../batch/Batch54Panels')
    .then((m) => ({ default: m.PopularMembersPanel })));
// Batch unit 55: rules consent guide loads with the rules.
const RulesConsentPanel = lazy(
  () => import('../batch/Batch55Panels')
    .then((m) => ({ default: m.RulesConsentPanel })));
// Batch unit 56: new-meetup card loads with upcoming meetups.
const GroupNewMeetupsPanel = lazy(
  () => import('../batch/Batch56Panels')
    .then((m) => ({ default: m.GroupNewMeetupsPanel })));

// Batch unit 57: board popular topics above the board list.
const BoardTopicsPanel = lazy(
  () => import('../batch/Batch57Panels')
    .then((m) => ({ default: m.BoardTopicsPanel })));

// Batch unit 58: member anniversaries under popular members.
const MemberAnniversariesPanel = lazy(
  () => import('../batch/Batch58Panels')
    .then((m) => ({ default: m.MemberAnniversariesPanel })));
// Batch unit 59: operator stats boost for managers.
const GroupOpsBoostPanel = lazy(
  () => import('../batch/Batch59Panels')
    .then((m) => ({ default: m.GroupOpsBoostPanel })));
// Batch unit 60: member regions above the roster.
const GroupMemberRegionsPanel = lazy(
  () => import('../batch/Batch60Panels')
    .then((m) => ({ default: m.GroupMemberRegionsPanel })));

// Batch unit 61: board photo collection above the gallery.
const BoardPhotoCollectionPanel = lazy(
  () => import('../batch/Batch61Panels')
    .then((m) => ({ default: m.BoardPhotoCollectionPanel })));
// Batch unit 62: member interests above the roster.
const GroupMemberInterestsPanel = lazy(
  () => import('../batch/Batch62Panels')
    .then((m) => ({ default: m.GroupMemberInterestsPanel })));
// Batch unit 73: member interest ranking under member interests.
const GroupInterestRankPanel = lazy(
  () => import('../batch/Batch73Panels')
    .then((m) => ({ default: m.GroupInterestRankPanel })));
// Batch unit 74: board hashtag ranking above the board.
const BoardHashtagRankPanel = lazy(
  () => import('../batch/Batch74Panels')
    .then((m) => ({ default: m.BoardHashtagRankPanel })));
// Batch unit 63: member join trend above the roster.
const MemberJoinTrendPanel = lazy(
  () => import('../batch/Batch63Panels')
    .then((m) => ({ default: m.MemberJoinTrendPanel })));
// Batch unit 64: board questions above the board.
const BoardQuestionsPanel = lazy(
  () => import('../batch/Batch64Panels')
    .then((m) => ({ default: m.BoardQuestionsPanel })));
// Batch unit 65: member follow picks under member anniversaries.
const MemberFollowPanel = lazy(
  () => import('../batch/Batch65Panels')
    .then((m) => ({ default: m.MemberFollowPanel })));
// Batch unit 75: member follow summary under follow picks.
const MemberFollowSummaryPanel = lazy(
  () => import('../batch/Batch75Panels')
    .then((m) => ({ default: m.MemberFollowSummaryPanel })));
// Batch unit 66: board reviews under board questions.
const BoardReviewsPanel = lazy(
  () => import('../batch/Batch66Panels')
    .then((m) => ({ default: m.BoardReviewsPanel })));
// Batch unit 67: member roles above the member list.
const MemberRolesPanel = lazy(
  () => import('../batch/Batch67Panels')
    .then((m) => ({ default: m.MemberRolesPanel })));
// Batch unit 68: board author summary under board reviews.
const BoardAuthorPanel = lazy(
  () => import('../batch/Batch68Panels')
    .then((m) => ({ default: m.BoardAuthorPanel })));
// Batch unit 69: member region ranking under member regions.
const GroupRegionRankPanel = lazy(
  () => import('../batch/Batch69Panels')
    .then((m) => ({ default: m.GroupRegionRankPanel })));
// Batch unit 71: member activity trend under member follow picks.
const GroupActivityTrendPanel = lazy(
  () => import('../batch/Batch71Panels')
    .then((m) => ({ default: m.GroupActivityTrendPanel })));
// Batch unit 72: board category trend under activity trend.
const BoardCategoryTrendPanel = lazy(
  () => import('../batch/Batch72Panels')
    .then((m) => ({ default: m.BoardCategoryTrendPanel })));
// Batch unit 76: board photo trend under board category trend.
const BoardPhotoTrendPanel = lazy(
  () => import('../batch/Batch76Panels')
    .then((m) => ({ default: m.BoardPhotoTrendPanel })));
// Batch unit 77: member region ranking under region ranking.
const MemberRegionRankPanel = lazy(
  () => import('../batch/Batch77Panels')
    .then((m) => ({ default: m.MemberRegionRankPanel })));
// Batch unit 78: board author trend under board authors.
const BoardAuthorTrendPanel = lazy(
  () => import('../batch/Batch78Panels')
    .then((m) => ({ default: m.BoardAuthorTrendPanel })));
// Batch unit 79: member interest trend under member region ranking.
const MemberInterestTrendPanel = lazy(
  () => import('../batch/Batch79Panels')
    .then((m) => ({ default: m.MemberInterestTrendPanel })));
// Batch unit 81: member region trend under member region ranking.
const MemberRegionTrendPanel = lazy(
  () => import('../batch/Batch81Panels')
    .then((m) => ({ default: m.MemberRegionTrendPanel })));
// Batch unit 82: board category ranking under category trend.
const BoardCategoryRankPanel = lazy(
  () => import('../batch/Batch82Panels')
    .then((m) => ({ default: m.BoardCategoryRankPanel })));
// Batch unit 83: member follow trend under follow summary.
const MemberFollowTrendPanel = lazy(
  () => import('../batch/Batch83Panels')
    .then((m) => ({ default: m.MemberFollowTrendPanel })));
// Batch unit 84: board hashtag trend under hashtag ranking.
const BoardHashtagTrendPanel = lazy(
  () => import('../batch/Batch84Panels')
    .then((m) => ({ default: m.BoardHashtagTrendPanel })));
// Batch unit 85: member interest rank trend under trend.
const MemberInterestRankTrendPanel = lazy(
  () => import('../batch/Batch85Panels')
    .then((m) => ({ default: m.MemberInterestRankTrendPanel })));
// Batch unit 86: board author rank trend under author trend.
const BarPanel = lazy(
  () => import('../batch/Batch86Panels')
    .then((m) => ({ default: m.BarPanel })));
// Batch unit 87: member region rank trend under interest trend.
const MrrPanel = lazy(
  () => import('../batch/Batch87Panels')
    .then((m) => ({ default: m.MrrPanel })));
// Batch unit 88: board category rank trend under ranking.
const BcrtPanel = lazy(
  () => import('../batch/Batch88Panels')
    .then((m) => ({ default: m.BcrtPanel })));
// Batch unit 89: member interest follow under follow trend.
const MifsPanel = lazy(
  () => import('../batch/Batch89Panels')
    .then((m) => ({ default: m.MifsPanel })));
// Batch unit 91: member region follow under interest follow.
const MrfsPanel = lazy(
  () => import('../batch/Batch91Panels')
    .then((m) => ({ default: m.MrfsPanel })));
// Batch unit 92: board hashtag rank trend under hashtag trend.
const BhrtPanel = lazy(
  () => import('../batch/Batch92Panels')
    .then((m) => ({ default: m.BhrtPanel })));
// Batch unit 93: member interest x region under region follow.
const MirsPanel = lazy(
  () => import('../batch/Batch93Panels')
    .then((m) => ({ default: m.MirsPanel })));
// Batch unit 94: board category-hashtag under hashtag rank.
const BchsPanel = lazy(
  () => import('../batch/Batch94Panels')
    .then((m) => ({ default: m.BchsPanel })));
// Batch unit 95: member interest-region follow tiers under interest-region.
const MirfsPanel = lazy(
  () => import('../batch/Batch95Panels')
    .then((m) => ({ default: m.MirfsPanel })));
// Batch unit 96: board category-hashtag trend under category-hashtag.
const BchtPanel = lazy(
  () => import('../batch/Batch96Panels')
    .then((m) => ({ default: m.BchtPanel })));
// Batch unit 97: member interest-region ranking under follow tiers.
const MirrPanel = lazy(
  () => import('../batch/Batch97Panels')
    .then((m) => ({ default: m.MirrPanel })));
// Batch unit 98: board category-hashtag ranking under trend.
const BchrPanel = lazy(
  () => import('../batch/Batch98Panels')
    .then((m) => ({ default: m.BchrPanel })));
import { GroupPendingGuidePanel } from '../batch/Batch35Panels';
import { GroupWeeklyBoardPanel } from '../batch/Batch40Panels';
import { GroupHandoverPanel } from '../batch/Batch42Panels';

const ANNOUNCEMENT_READ_KEY = 'moa-batch29-announcement-read-';

function readAnnouncementState(
  groupId: string,
): AnnouncementReadState | null {
  try {
    return parseAnnouncementReadState(
      window.localStorage.getItem(ANNOUNCEMENT_READ_KEY + groupId));
  } catch {
    return null;
  }
}

function writeAnnouncementState(
  groupId: string,
  state: AnnouncementReadState,
) {
  try {
    window.localStorage.setItem(
      ANNOUNCEMENT_READ_KEY + groupId, JSON.stringify(state));
  } catch {
    // Device storage unavailable; state lives for this session.
  }
}

/**
 * Full-screen group photo viewer: swipe or arrow buttons/keys to
 * move, Escape or the close button to leave, focus trapped while
 * open. Same pattern as the feed/challenge viewers.
 */
function GroupPhotoViewer({ photos, index, copy, onStep, onClose }: {
  photos: { url: string; caption: string; alt: string }[];
  index: number;
  copy: ReturnType<typeof useLocale>['copy']['groupDetail'];
  onStep: (delta: number) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  const touchStartX = useRef<number | null>(null);
  useFocusTrap(dialogRef, true, onClose);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') onStep(1);
      else if (event.key === 'ArrowLeft') onStep(-1);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onStep]);
  const current = photos[index];
  if (!current) return null;
  return (
    <div className="media-viewer-backdrop" role="presentation" onClick={onClose}>
      <section className="media-viewer" ref={dialogRef} role="dialog" aria-modal="true"
        aria-label={copy.viewerLabel} tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={(event) => {
          const start = touchStartX.current;
          touchStartX.current = null;
          if (start === null) return;
          const delta = (event.changedTouches[0]?.clientX ?? start) - start;
          if (delta <= -40) onStep(1);
          else if (delta >= 40) onStep(-1);
        }}>
        <img className="media-viewer-image" src={current.url} alt={current.alt} draggable={false} decoding="async" />
        {current.caption && (
          <p className="challenge-photo-viewer-caption">{current.caption}</p>
        )}
        <button type="button" className="media-viewer-close"
          aria-label={copy.viewerClose} onClick={onClose}>×</button>
        {photos.length > 1 && (
          <>
            <button type="button" className="media-viewer-nav is-prev"
              aria-label={copy.viewerPrev} onClick={() => onStep(-1)}>‹</button>
            <button type="button" className="media-viewer-nav is-next"
              aria-label={copy.viewerNext} onClick={() => onStep(1)}>›</button>
            <span className="media-viewer-count" aria-live="polite">
              {copy.viewerCount.replace('{current}', String(index + 1))
                .replace('{total}', String(photos.length))}
            </span>
          </>
        )}
      </section>
    </div>
  );
}

/**
 * Groups are the persistent space; meetups are dated events inside a
 * group. This screen lists groups and, in the detail, keeps members,
 * announcements, the board, and upcoming/past meetups together so the
 * group lives on after a meetup ends (reviews stay on the past meetup).
 */
export function GroupsScreen({ focusGroupId, startCreating = false, onOpenMeetup, onOpenGroupChat, onOpenMember }: {
  focusGroupId?: string | null;
  startCreating?: boolean;
  onOpenMeetup?: (meetupId: string) => void;
  onOpenGroupChat?: (communityId: string) => void;
  onOpenMember?: (userId: string) => void;
} = {}) {
  const { copy, locale } = useLocale();
  const g = copy.groups;
  const m = copy.meetups;
  const gt = copy.groupTools;
  const gd = copy.groupDetail;
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [activitySignals, setActivitySignals] = useState<
    Record<string, GroupActivitySignal>
  >({});
  const [sortMode, setSortMode] = useState<GroupSortMode>('default');
  const [newPostCounts, setNewPostCounts] = useState<Record<string, number>>({});
  const [justJoinedId, setJustJoinedId] = useState<string | null>(null);

  const [creating, setCreating] = useState(startCreating);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [draftTopic, setDraftTopic] = useState<string>(MEETUP_TOPICS[0]);
  const [joinPolicy, setJoinPolicy] = useState<'open' | 'approval'>('open');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [template, setTemplate] = useState<RoomTemplateKey>('social');
  const [roomFlags, setRoomFlags] = useState<RoomFeatureFlags>(
    () => flagsFromKeys(ROOM_TEMPLATES.social));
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

  // Fresh-post signals from board rows I can read (batch unit 3).
  // Failure just leaves groups without badges, never fake activity.
  useEffect(() => {
    if (!groups || isSample) return;
    const ids = groups.filter((x) => !x.sample).map((x) => x.id);
    if (ids.length === 0) return;
    let cancelled = false;
    getGroupActivitySignals(ids)
      .then((next) => { if (!cancelled) setActivitySignals(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [groups, isSample]);

  // New board posts since this device last opened each of my
  // groups (batch unit 6). Failure leaves no badges, never fake.
  useEffect(() => {
    if (!groups || isSample) return;
    const ids = groups
      .filter((x) => !x.sample && !x.seed && (x.member || x.mine))
      .map((x) => x.id);
    if (ids.length === 0) return;
    let cancelled = false;
    getGroupNewPostCounts(ids)
      .then((next) => { if (!cancelled) setNewPostCounts(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [groups, isSample]);

  // Opening a group clears its badge on this device.
  useEffect(() => {
    if (!selectedId) return;
    markGroupOpened(selectedId);
    setNewPostCounts((prev) => (
      prev[selectedId] ? { ...prev, [selectedId]: 0 } : prev
    ));
  }, [selectedId]);

  useEffect(() => {
    if (focusGroupId && groups?.some((x) => x.id === focusGroupId)) {
      setSelectedId(focusGroupId);
    }
  }, [focusGroupId, groups]);

  // Recently viewed is a device copy only; samples/seeds never record.
  useEffect(() => {
    if (!selected || selected.sample || selected.seed) return;
    void recordRecentView({
      kind: 'group', id: selected.id, title: selected.name,
      detail: topicLabel(selected.topic),
    }).catch(() => undefined);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const topics = useMemo(() => {
    const set = new Set<string>();
    (groups ?? []).forEach((x) => { if (x.topic) set.add(x.topic); });
    return [...set];
  }, [groups]);

  const visible = useMemo(
    () => sortGroupsByActivity(
      (groups ?? []).filter((x) => topic === 'all' || x.topic === topic),
      activitySignals,
      sortMode,
    ),
    [groups, topic, activitySignals, sortMode],
  );

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  async function handleCreateGroup() {
    if (saving) return;
    if (name.trim().length < 2) { setCreateError(g.createInvalid); return; }
    setSaving(true); setCreateError(null);
    try {
      const id = await createGroup({
        name, description, topic: draftTopic, coverFile,
        visibility,
        boardEnabled: roomFlags.board,
        chatEnabled: roomFlags.chat,
        serviceEnabled: roomFlags.products,
        inquiryEnabled: roomFlags.reservation,
        roomFeatures: roomFlags,
        joinPolicy: roomFlags.joinApproval ? 'approval' : joinPolicy,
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
      setJustJoinedId(status === 'active' ? group.id : null);
    } catch {
      setActionError(m.requestError);
    }
  }

  if (creating) {
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back" onClick={() => setCreating(false)}>
          <span aria-hidden="true">‹</span> {copy.feed.back}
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
          ? <img className="meetup-cover-preview" src={coverPreview} alt="" decoding="async" />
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
        <p className="feed-field-label">{copy.roomSpec.visibility}</p>
        <div className="feed-chips feed-topic-picker" role="radiogroup" aria-label={copy.roomSpec.visibility}>
          {(['public', 'private'] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={visibility === v}
              className={visibility === v ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setVisibility(v)}>
              {v === 'public' ? copy.roomSpec.publicRoom : copy.roomSpec.privateRoom}
            </button>
          ))}
        </div>
        {visibility === 'private' && (
          <p className="meetup-field-hint">{copy.roomSpec.privateNote}</p>
        )}
        <p className="feed-field-label">{copy.roomSpec.templateTitle}</p>
        <div className="feed-chips feed-topic-picker" role="radiogroup" aria-label={copy.roomSpec.templateTitle}>
          {(Object.keys(ROOM_TEMPLATES) as RoomTemplateKey[]).map((key) => (
            <button key={key} type="button" role="radio" aria-checked={template === key}
              className={template === key ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => {
                setTemplate(key);
                if (key !== 'custom') setRoomFlags(flagsFromKeys(ROOM_TEMPLATES[key]));
              }}>
              {copy.roomSpec.templates[key]}
            </button>
          ))}
        </div>
        <p className="feed-field-label">{copy.roomSpec.featurePreset}</p>
        <div className="feed-chips feed-topic-picker">
          {ROOM_FEATURE_KEYS.map((key) => (
            <button key={key} type="button" aria-pressed={roomFlags[key]}
              className={roomFlags[key] ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => {
                setTemplate('custom');
                setRoomFlags((prev) => ({ ...prev, [key]: !prev[key] }));
              }}>
              {copy.roomSpec.features[key]}
            </button>
          ))}
        </div>
        <p className="meetup-field-hint">{copy.roomSpec.featureNote} {copy.roomSpec.enabledOnlyNote}</p>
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
          <span aria-hidden="true">‹</span> {g.backToGroups}
        </button>
        {selected.coverUrl && <img className="meetup-cover" src={selected.coverUrl} alt="" loading="lazy" decoding="async" />}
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
        <section className="group-detail-info" aria-label={gd.infoTitle}>
          {([
            [gd.topic, topicLabel(selected.topic)],
            [gd.visibility, selected.visibility === 'private' ? gd.visibilityPrivate : gd.visibilityPublic],
            [gd.joinPolicy, selected.joinPolicy === 'approval' ? m.approvalBadge : m.openBadge],
            [gd.members, selected.memberCount !== null && selected.memberCount > 0
              ? String(selected.memberCount) : '—'],
            [gd.nextMeetup, selected.nextStartsAt
              ? formatDateTime(selected.nextStartsAt, locale, viewerTimeZone())
              : gd.noNextMeetup],
            [gd.myRole, selected.myStatus === 'pending'
              ? gd.rolePending
              : selected.myRole === 'host' ? m.roleHost
                : selected.myRole === 'moderator' ? m.roleModerator
                  : selected.member ? m.roleMember : gd.roleGuest],
            ...(selected.createdAt
              ? [[gd.created, formatDateTime(selected.createdAt, locale, viewerTimeZone())] as const]
              : []),
          ] as const).map(([label, value]) => (
            <div key={label} className="group-detail-info-item">
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>
        {selected.sample && <p className="feed-sample-note">{g.sampleNote}</p>}
        {note && <p className="meetup-join-note" role="status">{note}</p>}
        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
        {justJoinedId === selected.id && selected.member && (
          <GroupWelcomeCard
            groupName={selected.name}
            nextMeetupLabel={selected.nextStartsAt
              ? formatDateTime(
                selected.nextStartsAt, locale, viewerTimeZone())
              : null}
            onOpenChat={onOpenGroupChat && selected.chatEnabled !== false
              ? () => onOpenGroupChat(selected.id) : undefined}
            onDismiss={() => setJustJoinedId(null)}
          />
        )}
        {!selected.member && !selected.sample && (
          <button type="button" className="feed-publish"
            disabled={selected.myStatus === 'pending'}
            onClick={() => void handleJoin(selected)}>
            {selected.myStatus === 'pending'
              ? m.requestPending
              : selected.joinPolicy === 'approval' ? m.requestJoin : g.join}
          </button>
        )}
        {selected.myStatus === 'pending' && !selected.sample && (
          <GroupPendingGuidePanel groupName={selected.name} />
        )}
        {!selected.sample && (
          <div className="growth-actions meetup-social-actions">
            {selected.member && selected.chatEnabled !== false && onOpenGroupChat && (
              <button type="button" className="feed-chip is-on"
                onClick={() => onOpenGroupChat(selected.id)}>
                {copy.social.groupChat}
              </button>
            )}
            <CommunityInviteButton
              kind="group"
              communityId={selected.id}
              communityName={selected.name}
              sample={selected.sample || Boolean(selected.seed)}
              details={{
                name: selected.name,
                topic: topicLabel(selected.topic),
                when: selected.nextStartsAt
                  ? copy.communityTools.nextMeetup.replace(
                    '{date}',
                    formatDateTime(selected.nextStartsAt, locale, viewerTimeZone()),
                  )
                  : null,
              }}
            />
          </div>
        )}
        {!selected.sample && (
          <RoomSpecPanels group={selected} onChanged={(patch) => {
            setGroups((prev) => (prev ?? []).map((x) => (
              x.id === selected.id ? { ...x, ...patch } : x)));
          }} />
        )}
        {!selected.sample && (
          <GroupSections
            group={selected}
            onOpenMeetup={onOpenMeetup}
            onOpenMember={onOpenMember}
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

      {!isSample && <GroupSchedulePanel onOpenMeetup={onOpenMeetup} />}
      {!isSample && groups && (
        <GroupCategoryStatsPanel groups={groups} />
      )}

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

      {!isSample && groups && groups.length > 0 && (
        <>
          <div className="feed-chips" role="tablist" aria-label={copy.batch3Tools.groupActiveTitle}>
            {(['default', 'active', 'fresh'] as const).map((mode) => (
              <button key={mode} type="button" role="tab"
                aria-selected={sortMode === mode}
                className={sortMode === mode ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setSortMode(mode)}>
                {mode === 'default'
                  ? copy.batch3Tools.groupSortDefault
                  : mode === 'active'
                    ? copy.batch3Tools.groupSortActive
                    : copy.batch3Tools.groupSortFresh}
              </button>
            ))}
          </div>
          <GroupActivityPicks
            groups={groups}
            signals={activitySignals}
            topicLabel={topicLabel}
            onOpenGroup={(id) => { setSelectedId(id); setNote(null); setActionError(null); }}
          />
        </>
      )}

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
              <img className="meetup-card-cover" src={meetupCoverUrl(x.coverUrl, x.topic)} alt="" loading="lazy" decoding="async" />
              <p className="meetup-label">
                {topicLabel(x.topic)}
                {x.member && <> · {g.joinedBadge}</>}
                {(x.sample || x.seed) && <> · {copy.feed.sampleBadge}</>}
                {isArchivedGroup(x.status) && <> · {gt.archivedBadge}</>}
                {!x.sample && !x.seed && (newPostCounts[x.id] ?? 0) > 0 && (
                  <> · <GroupNewPostBadge count={newPostCounts[x.id]}
                    groupName={x.name} /></>
                )}
                {!x.sample && (activitySignals[x.id]?.posts7d ?? 0) > 0 && (
                  <> · {copy.batch3Tools.groupFreshPosts.replace(
                    '{count}', String(activitySignals[x.id].posts7d))}</>
                )}
                {!x.sample && !x.seed && !isArchivedGroup(x.status)
                  && groupActivityScore(x, activitySignals[x.id]) >= 8 && (
                  <> · {copy.batch3Tools.groupBusyBadge}</>
                )}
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
function GroupSections({ group, onOpenMeetup, onOpenMember, onMeetupCreated, onDuplicated, onArchiveChanged }: {
  group: Group;
  onOpenMeetup?: (meetupId: string) => void;
  onOpenMember?: (userId: string) => void;
  onMeetupCreated: () => void;
  onDuplicated: (groupId: string) => void;
  onArchiveChanged: (archived: boolean) => void;
}) {
  const { copy, locale } = useLocale();
  const g = copy.groups;
  const m = copy.meetups;
  const gt = copy.groupTools;
  const gd = copy.groupDetail;
  const isManager = group.myRole === 'host' || group.myRole === 'moderator';
  const isHost = canAdministerGroup(group.myRole);
  const archived = isArchivedGroup(group.status);
  const roomFlags = normalizeRoomFeatures(group.roomFeatures, group);
  const [toolBusy, setToolBusy] = useState(false);
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [members, setMembers] = useState<CommunityMember[] | null>(null);
  const [membersFailed, setMembersFailed] = useState(false);
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);
  const [postsFailed, setPostsFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftCategory, setDraftCategory] = useState<BoardCategory>('general');
  const [draftPhoto, setDraftPhoto] = useState<File | null>(null);
  const [draftPhotoPreview, setDraftPhotoPreview] = useState<string | null>(null);
  const [boardFilter, setBoardFilter] = useState<BoardCategoryFilter>('all');
  const [memberQuery, setMemberQuery] = useState('');
  const [photoViewerIndex, setPhotoViewerIndex] = useState<number | null>(null);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // Batch unit 29: device-only announcement read state.
  const [announcementRead, setAnnouncementRead] =
    useState<AnnouncementReadState | null>(
      () => readAnnouncementState(group.id));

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
    const rawBody = kind === 'announcement' ? announcementDraft : draft;
    const body = rawBody.trim() || (kind === 'post' && draftPhoto ? gd.photoOnlyBody : '');
    if (posting || !body) return;
    setPosting(true); setActionError(null);
    try {
      await createCommunityPost(group.id, body, kind, kind === 'post'
        ? { category: draftCategory, photoFile: draftPhoto }
        : {});
      if (kind === 'announcement') {
        setAnnouncementDraft('');
      } else {
        setDraft(''); setDraftCategory('general');
        setDraftPhoto(null); setDraftPhotoPreview(null);
      }
      await loadPosts();
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'announcements-unavailable'
          ? g.announcementsUnavailable
          : error instanceof Error && error.message === 'group-detail-unavailable'
            ? gd.detailUnavailable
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
  const announcementReads = summarizeAnnouncementReads(
    announcements, announcementRead);
  const unreadAnnouncementIds = new Set(announcementReads.unreadIds);

  // First visit: baseline starts now so old announcements do
  // not arrive as a pile of unread badges.
  useEffect(() => {
    if (posts === null || announcementRead !== null) return;
    const baseline = markAnnouncementsRead(announcements, null);
    writeAnnouncementState(group.id, baseline);
    setAnnouncementRead(baseline);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts === null, announcementRead, group.id]);

  function handleMarkAnnouncementsRead() {
    const next = markAnnouncementsRead(announcements, announcementRead);
    writeAnnouncementState(group.id, next);
    setAnnouncementRead(next);
  }
  const activity = summarizeGroupActivity({
    members: members ?? [], meetups: meetups ?? [], posts: posts ?? [],
  });
  const boardPosts = filterBoardPosts(posts ?? [], boardFilter);
  const categoryCounts = boardCategoryCounts(posts ?? []);
  const gallery = galleryPhotos(posts ?? []);
  const galleryItems = [
    ...gallery.map(({ post, photoUrl }) => ({
      postId: post.id,
      url: photoUrl,
      caption: `${post.displayName || post.username} · ${post.body}`,
      alt: gd.photoAlt.replace('{name}', post.displayName || post.username),
    })),
    ...(group.coverUrl ? [{
      postId: '',
      url: group.coverUrl,
      caption: gd.galleryCover,
      alt: gd.galleryCover,
    }] : []),
  ];
  const searchedMembers = searchMembers(members ?? [], memberQuery);
  const memberGroups = groupMembers(searchedMembers);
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
    <li key={post.id} id={`group-post-${post.id}`}>
      <p className="meetup-review-head">
        <strong>{post.displayName || post.username}</strong>
        {post.kind === 'announcement' && (
          <span className="meetup-open-badge">{g.announcementBadge}</span>
        )}
        {post.kind === 'announcement'
          && unreadAnnouncementIds.has(post.id) && (
          <span className="meetup-open-badge">
            {copy.batch29Tools.announcementNewBadge}
          </span>
        )}
        {post.pinnedAt && (
          <span className="meetup-open-badge">{gt.pinnedBadge}</span>
        )}
        {post.kind !== 'announcement' && (
          <span className="meetup-open-badge">{gd.categories[post.category]}</span>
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
      {post.photoUrl && (
        <button type="button" className="group-post-photo"
          aria-label={gd.photoAlt.replace('{name}', post.displayName || post.username)}
          onClick={() => setPhotoViewerIndex(
            Math.max(0, galleryItems.findIndex((item) => item.postId === post.id)),
          )}>
          <img src={post.photoUrl} alt="" loading="lazy" decoding="async" />
        </button>
      )}
    </li>
  );

  const memberName = (person: CommunityMember) => (
    <>
      {person.avatarUrl && <img src={person.avatarUrl} alt="" loading="lazy" decoding="async" />}
      <span>
        {person.displayName || person.username}
        {person.username && <small>@{person.username}</small>}
        {person.joinedAt && (
          <small>
            {(person.status === 'pending' ? gd.requestedOn : gd.joinedOn)
              .replace('{date}', formatDateTime(person.joinedAt, locale, viewerTimeZone()))}
          </small>
        )}
      </span>
      <span className="meetup-open-badge">{roleLabel(person.role)}</span>
    </>
  );

  const memberRow = (person: CommunityMember) => (
    <li key={person.userId}>
      {onOpenMember ? (
        <button type="button" className="meetup-member-name group-member-link"
          onClick={() => onOpenMember(person.userId)}>
          {memberName(person)}
        </button>
      ) : (
        <span className="meetup-member-name">{memberName(person)}</span>
      )}
      <span className="meetup-member-actions">
        {person.status === 'pending' && isManager ? (
          <>
            <button type="button" className="feed-chip is-on"
              onClick={() => void handleMembership(person.userId, { status: 'active' })}>
              {m.approve}
            </button>
            <button type="button" className="feed-chip"
              onClick={() => void handleMembership(person.userId, { status: 'rejected' })}>
              {m.reject}
            </button>
          </>
        ) : (
          <>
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
          </>
        )}
      </span>
    </li>
  );

  return (
    <div className="meetup-sections">
      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {group.member && (
        <section className="meetup-section">
          <h3>{gd.activityTitle}</h3>
          <div className="group-stats">
            {([
              [gd.activityRecentPosts, activity.recentPosts],
              [gd.activityNewMembers, activity.newMembers30d],
              [gd.activityUpcoming, activity.upcomingMeetups],
              [gd.activityPast, activity.pastMeetups],
              [gd.activityPhotos, activity.photoPosts],
              [gt.statMembers, active.length],
            ] as const).map(([label, value]) => (
              <div key={label} className="group-stat">
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <p className="meetup-meta">
            {activity.latestActivityAt
              ? `${gd.activityLatest} · ${formatDateTime(activity.latestActivityAt, locale, viewerTimeZone())}`
              : gd.activityQuiet}
          </p>
          {posts !== null && (
            <Suspense fallback={null}>
              <GroupCategoryActivityPanel
                posts={posts}
                onPickCategory={(category) => setBoardFilter(category)}
              />
            </Suspense>
          )}
        </section>
      )}

      {group.member && !archived
        && posts !== null && members !== null && meetups !== null && (
        <Suspense fallback={null}>
          <GroupOnboardingPanel
            groupId={group.id}
            groupName={group.name}
            joinedAt={members.find((person) => person.mine)?.joinedAt
              ?? null}
            announcementCount={announcements.length}
            unreadAnnouncements={announcementReads.unreadCount}
            myBoardPostCount={posts.filter(
              (post) => post.mine && post.kind === 'post').length}
            upcomingMeetupCount={upcoming.length}
            myRsvpCount={upcoming.filter(
              (meetup) => meetup.rsvpedByMe).length}
          />
        </Suspense>
      )}

      {group.member && isManager && (
        <GroupOpsStatsPanel
          members={members}
          posts={posts}
          meetups={meetups}
        />
      )}

      {group.member && isManager && (
        <Suspense fallback={null}>
          <GroupOpsBoostPanel
            members={members}
            posts={posts}
            meetups={meetups}
          />
        </Suspense>
      )}

      {group.member && isManager && roomFlags.attendance && (
        <GroupAttendancePanel
          meetups={meetups}
          onOpenMeetup={onOpenMeetup}
        />
      )}

      {group.member && isManager && !archived && (
        <GroupHandoverPanel
          groupName={group.name}
          members={members}
          posts={posts}
          meetups={meetups}
        />
      )}

      {group.member && isManager && !archived && (
        <WelcomeTemplatePanel
          groupName={group.name}
          members={members}
          posts={posts}
          onPostWelcome={async (body) => {
            await createCommunityPost(group.id, body, 'announcement');
            await loadPosts();
          }}
        />
      )}

      {group.member && (
        <GroupMemberRankingPanel
          groupId={group.id}
          members={members}
          posts={posts}
          onOpenMember={onOpenMember}
        />
      )}

      {group.member && (
        <Suspense fallback={null}>
          <RankingBreadthPanel members={members} posts={posts} />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <PopularMembersPanel
            members={members}
            posts={posts}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MemberAnniversariesPanel
            members={members}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MemberFollowPanel
            members={members}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MemberFollowSummaryPanel
            members={members}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MemberFollowTrendPanel
            members={members}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MifsPanel
            members={members}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MrfsPanel members={members} />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MirsPanel
            members={members}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MirfsPanel
            members={members}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <MirrPanel
            members={members}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <GroupActivityTrendPanel members={members} posts={posts} />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <BoardCategoryTrendPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardCategoryRankPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onPickCategory={(category) =>
              setBoardFilter(category as BoardCategoryFilter)}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BcrtPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onPickCategory={(category) =>
              setBoardFilter(category as BoardCategoryFilter)}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardPhotoTrendPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && (
        <Suspense fallback={null}>
          <GroupNewMeetupsPanel
            groupId={group.id}
            meetups={meetups}
            onOpenMeetup={(meetupId) => onOpenMeetup?.(meetupId)}
          />
        </Suspense>
      )}

      <section className="meetup-section" hidden={!roomFlags.calendar && !roomFlags.offlineMeetups}>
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

      <section className="meetup-section" hidden={!roomFlags.calendar && !roomFlags.offlineMeetups}>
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
        <GroupRulesPanel
          announcements={posts === null ? null : announcements}
          isManager={isManager && !archived}
          onPost={async (body) => {
            await createCommunityPost(group.id, body, 'announcement');
            await loadPosts();
          }}
        />
      )}

      {group.member && (
        <Suspense fallback={null}>
          <RulesConsentPanel
            groupId={group.id}
            announcements={posts === null ? null : announcements}
          />
        </Suspense>
      )}

      {group.member && (
        <section className="meetup-section">
          <h3>
            {g.announcements}
            {announcementReads.unreadCount > 0 && (
              <> · {copy.batch29Tools.announcementUnread.replace(
                '{count}', String(announcementReads.unreadCount))}</>
            )}
          </h3>
          <Suspense fallback={null}>
            <AnnouncementCollectionPanel
              announcements={posts === null ? null : announcements}
              unreadIds={announcementReads.unreadIds}
            />
          </Suspense>
          {announcements.length > 0 && (
            <p className="meetup-field-hint">
              {copy.batch29Tools.announcementReadNote}
              {announcementReads.unreadCount > 0 && (
                <>
                  {' '}
                  <button type="button" className="feed-chip"
                    onClick={handleMarkAnnouncementsRead}>
                    {copy.batch29Tools.announcementMarkRead}
                  </button>
                </>
              )}
            </p>
          )}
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
          {posts !== null && !postsFailed && (
            <Suspense fallback={null}>
              <BoardTopicsPanel
                posts={posts}
                categoryLabel={(category) =>
                  gd.categories[category as keyof typeof gd.categories]
                  ?? category}
              />
            </Suspense>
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
        <GroupWeeklyBoardPanel
          posts={posts}
          onOpenPost={(postId) => {
            setBoardFilter('all');
            requestAnimationFrame(() => {
              document.getElementById(`group-post-${postId}`)
                ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
            });
          }}
        />
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardHashtagRankPanel
            posts={posts}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardHashtagTrendPanel
            posts={posts}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BhrtPanel
            posts={posts}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BchsPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onPickCategory={(category) =>
              setBoardFilter(category as BoardCategoryFilter)}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BchtPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onPickCategory={(category) =>
              setBoardFilter(category as BoardCategoryFilter)}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BchrPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onPickCategory={(category) =>
              setBoardFilter(category as BoardCategoryFilter)}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardQuestionsPanel
            posts={posts}
            onOpenPost={(postId) => {
              setBoardFilter('question');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardReviewsPanel
            posts={posts}
            onOpenPost={(postId) => {
              setBoardFilter('review');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardAuthorPanel
            posts={posts}
            categoryLabel={(category) =>
              gd.categories[category as keyof typeof gd.categories]
              ?? category}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BoardAuthorTrendPanel
            posts={posts}
            onOpenMember={onOpenMember}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <BarPanel
            posts={posts}
            onOpenMember={onOpenMember}
            onOpenPost={(postId) => {
              setBoardFilter('all');
              requestAnimationFrame(() => {
                document.getElementById(`group-post-${postId}`)
                  ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
              });
            }}
          />
        </Suspense>
      )}

      {group.member && (
        <GroupPopularPostsPanel
          posts={posts}
          onOpenPost={(postId) => {
            setBoardFilter('all');
            requestAnimationFrame(() => {
              document.getElementById(`group-post-${postId}`)
                ?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
            });
          }}
        />
      )}

      {group.member && roomFlags.board && (
        <section className="meetup-section">
          <h3>{m.board}</h3>
          <div className="feed-chips" role="tablist" aria-label={gd.boardCategory}>
            <button type="button" role="tab" aria-selected={boardFilter === 'all'}
              className={boardFilter === 'all' ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setBoardFilter('all')}>
              {gd.categoryAll}
            </button>
            {BOARD_CATEGORIES.map((category) => (
              <button key={category} type="button" role="tab"
                aria-selected={boardFilter === category}
                className={boardFilter === category ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setBoardFilter(category)}>
                {gd.categories[category]}
                {categoryCounts[category] > 0 && <> · {categoryCounts[category]}</>}
              </button>
            ))}
          </div>
          {!archived && (
          <div className="meetup-board-form">
            <p className="feed-field-label">{gd.boardCategory}</p>
            <div className="feed-chips feed-topic-picker" role="radiogroup" aria-label={gd.boardCategory}>
              {BOARD_CATEGORIES.map((category) => (
                <button key={category} type="button" role="radio"
                  aria-checked={draftCategory === category}
                  className={draftCategory === category ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setDraftCategory(category)}>
                  {gd.categories[category]}
                </button>
              ))}
            </div>
            <textarea value={draft} rows={3} maxLength={5000}
              placeholder={m.boardPlaceholder}
              onChange={(e) => setDraft(e.target.value)} />
            <label className="profile-field">
              <span>{gd.photoLabel}</span>
              <input type="file" accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setDraftPhoto(file);
                  setDraftPhotoPreview(file ? URL.createObjectURL(file) : null);
                  if (file && draftCategory === 'general') setDraftCategory('photo');
                }} />
            </label>
            {draftPhotoPreview
              ? <img className="meetup-cover-preview" src={draftPhotoPreview} alt="" decoding="async" />
              : <p className="meetup-field-hint">{gd.photoHint}</p>}
            <button type="button" className="feed-publish"
              disabled={posting || (!draft.trim() && !draftPhoto)}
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
            <p className="feed-empty">
              {boardFilter === 'all' ? m.boardEmpty : gd.categoryEmpty}
            </p>
          ) : (
            <ul className="meetup-board">{boardPosts.map(postRow)}</ul>
          )}
        </section>
      )}

      {group.member && roomFlags.photos && (
        <section className="meetup-section">
          <h3>{gd.galleryTitle}</h3>
          {postsFailed ? (
            <p className="feed-empty" role="alert">{m.boardError}</p>
          ) : posts === null ? (
            <p className="feed-empty" role="status">{m.loadingSection}</p>
          ) : galleryItems.length === 0 ? (
            <p className="feed-empty">{gd.galleryEmpty}</p>
          ) : (<>
            <Suspense fallback={null}>
              <BoardPhotoCollectionPanel
                posts={posts}
                categoryLabel={(category) =>
                  gd.categories[category as keyof typeof gd.categories]
                  ?? category}
                onOpenPhoto={(postId) => {
                  const index = galleryItems.findIndex(
                    (item) => item.postId === postId);
                  if (index >= 0) setPhotoViewerIndex(index);
                }}
              />
            </Suspense>
            <div className="group-gallery">
              {galleryItems.map((item, index) => (
                <button key={`${item.postId}-${item.url}`} type="button"
                  className="group-gallery-item" aria-label={item.alt}
                  onClick={() => setPhotoViewerIndex(index)}>
                  <img src={item.url} alt="" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          </>)}
        </section>
      )}

      {group.member && (
        <GroupMonthlyRecapPanel
          posts={posts}
          meetups={meetups}
          members={members}
        />
      )}

      {group.member && (
        <Suspense fallback={null}>
          <GroupReportSharePanel
            groupName={group.name}
            posts={posts}
            meetups={meetups}
            members={members}
          />
        </Suspense>
      )}

      {group.member && (
        <MemberIntroCardsPanel
          members={members}
          onOpenMember={onOpenMember}
        />
      )}

      {group.member && members !== null && !membersFailed && (
        <Suspense fallback={null}>
          <GroupMemberRegionsPanel members={members} />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed && (
        <Suspense fallback={null}>
          <GroupRegionRankPanel members={members} />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed
        && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <MemberRegionRankPanel members={members} posts={posts} />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed
        && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <MemberRegionTrendPanel members={members} posts={posts} />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed
        && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <MemberInterestTrendPanel
            members={members}
            posts={posts}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed
        && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <MemberInterestRankTrendPanel
            members={members}
            posts={posts}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed
        && posts !== null && !postsFailed && (
        <Suspense fallback={null}>
          <MrrPanel members={members} posts={posts} />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed && (
        <Suspense fallback={null}>
          <GroupMemberInterestsPanel
            members={members}
            myInterests={(members ?? []).find(
              (member) => member.mine)?.interests ?? []}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed && (
        <Suspense fallback={null}>
          <GroupInterestRankPanel
            members={members}
            myInterests={(members ?? []).find(
              (member) => member.mine)?.interests ?? []}
            topicLabel={(t) => copy.feed.topicLabels[
              t as keyof typeof copy.feed.topicLabels] ?? t}
          />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed && (
        <Suspense fallback={null}>
          <MemberJoinTrendPanel
            members={members}
            onOpenMember={onOpenMember}
          />
        </Suspense>
      )}

      {group.member && members !== null && !membersFailed && (
        <Suspense fallback={null}>
          <MemberRolesPanel members={members} />
        </Suspense>
      )}

      <section className="meetup-section">
        <h3>{m.members}{active.length > 0 && <> · {active.length}</>}</h3>
        {membersFailed ? (
          <p className="feed-empty" role="alert">{m.membersError}</p>
        ) : members === null ? (
          <p className="feed-empty" role="status">{m.loadingSection}</p>
        ) : (
          <>
            <label className="profile-field">
              <span>{gd.memberSearch}</span>
              <input value={memberQuery} type="search" placeholder={gd.memberSearch}
                onChange={(e) => setMemberQuery(e.target.value)} />
            </label>
            {searchedMembers.length === 0 ? (
              <p className="feed-empty">
                {memberQuery.trim() ? gd.memberSearchEmpty : gd.membersEmpty}
              </p>
            ) : (
              <>
                {isManager && memberGroups.pending.length > 0 && (
                  <>
                    <p className="meetup-label">
                      {m.pendingRequests} · {memberGroups.pending.length}
                    </p>
                    <ul className="meetup-members">
                      {memberGroups.pending.map(memberRow)}
                    </ul>
                  </>
                )}
                {([
                  [gd.hosts, memberGroups.hosts],
                  [gd.moderators, memberGroups.moderators],
                  [m.members, memberGroups.members],
                ] as const).map(([label, people]) => people.length > 0 && (
                  <div key={label}>
                    <p className="meetup-label">{label} · {people.length}</p>
                    <ul className="meetup-members">{people.map(memberRow)}</ul>
                  </div>
                ))}
              </>
            )}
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
      {photoViewerIndex !== null && galleryItems[photoViewerIndex] && (
        <GroupPhotoViewer
          photos={galleryItems}
          index={photoViewerIndex}
          copy={gd}
          onStep={(delta) => setPhotoViewerIndex((prev) => {
            if (prev === null || galleryItems.length === 0) return prev;
            return (prev + delta + galleryItems.length) % galleryItems.length;
          })}
          onClose={() => setPhotoViewerIndex(null)}
        />
      )}
    </div>
  );
}
