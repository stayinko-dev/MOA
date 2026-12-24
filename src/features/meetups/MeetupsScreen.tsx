import {
  Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getMeetups, toggleRsvp, createMeetup, requestMembership,
  getCommunityMembers, updateMembership, getCommunityPosts,
  createCommunityPost, deleteCommunityPost, getAttendees,
  getEventReviews, saveEventReview, MEETUP_TOPICS,
  getEventRoster, promoteWaitlisted, duplicateMeetup, rescheduleMeetup,
  type Meetup, type CommunityMember, type CommunityPost,
  type Attendee, type EventReview, type RosterEntry,
} from './meetupsApi';
import { buildRosterCsv, rosterFileName } from './hostTools';
import {
  buildMeetupIcs, daysUntil, googleCalendarUrl, groupAttendees, mapLinks,
  meetupIcsFileName, seatsLeft, summarizeReviews,
} from './meetupDetail';
import { ReportDialog } from '../safety/ReportDialog';
import { EmptyState } from '../../components/EmptyState';
import { CommunityInviteButton } from '../social/GrowthPanel';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import { formatPriceKrw, isPaidMeetup } from '../monetization/monetizationApi';
import { TrustPanel } from '../trust/TrustPanel';
import { getAttendance, markAttendance } from '../trust/trustApi';
import type { AttendanceStatus } from '../trust/trust';
import { recordRecentView } from '../batch/batch2Api';
import { getMyProfile } from '../profile/profileApi';
import {
  helpMeetupReady, isLifeHelpTopic, sortByNeighborhood,
} from '../direction/direction169';
import { PriceBadge } from '../direction/DirectionPanels';
import { HostChecklistPanel } from '../batch/Batch6Panels';
import { canGreetAttendee } from '../batch/batch7Tools';
import { ReviewPhotosPanel } from '../batch/Batch8Panels';
import { AttendeeCommonInterestsPanel } from '../batch/Batch14Panels';
import { sharedInterestsWithMe } from '../batch/batch14Tools';
import { getMyInterests } from '../batch/batch14Api';
import { MyHostingStatsPanel } from '../batch/Batch15Panels';
import { ReviewPromptPanel } from '../batch/Batch17Panels';
import { FavoritePlacesPanel } from '../batch/Batch18Panels';
import { MeetupCategoryStatsPanel } from '../batch/Batch20Panels';
import { appendReviewPhrase } from '../batch/batch17Tools';
import { RosterSharePanel } from '../batch/Batch29Panels';
import { SuppliesPanel, WeatherGuidePanel } from '../batch/Batch31Panels';
import { MeetupAlbumPanel } from '../batch/Batch32Panels';
import { MeetupCheckinPanel } from '../batch/Batch35Panels';
import {
  MeetupChangeBanner, MeetupChangePanel,
} from '../batch/Batch37Panels';
import { canShareRoster } from '../batch/batch29Tools';
import { WaitlistGuidePanel } from '../batch/Batch40Panels';
import { AttendeeInterestPairsPanel } from '../batch/Batch42Panels';
const HostTrustCardPanel = lazy(() => import('../batch/Batch51Panels')
  .then((m) => ({ default: m.HostTrustCardPanel })));
// Batch unit 52: greeting starters load with the attendee list.
const GreetingStartersPanel = lazy(() => import('../batch/Batch52Panels')
  .then((m) => ({ default: m.GreetingStartersPanel })));

// Batch unit 53: prep checklist loads with the meetup detail.
const MeetupPrepPanel = lazy(() => import('../batch/Batch53Panels')
  .then((m) => ({ default: m.MeetupPrepPanel })));

// Batch unit 54: review highlights load with the review list.
const ReviewHighlightsPanel = lazy(() => import('../batch/Batch54Panels')
  .then((m) => ({ default: m.ReviewHighlightsPanel })));
// Batch unit 55: attendee review trust loads with the reviews.
const AttendeeReviewTrustPanel = lazy(() => import('../batch/Batch55Panels')
  .then((m) => ({ default: m.AttendeeReviewTrustPanel })));
// Batch unit 56: attendee regions load with the attendee list.
const AttendeeRegionsPanel = lazy(() => import('../batch/Batch56Panels')
  .then((m) => ({ default: m.AttendeeRegionsPanel })));
// Batch unit 57: attendee interest matching under regions.
const AttendeeMatchingPanel = lazy(() => import('../batch/Batch57Panels')
  .then((m) => ({ default: m.AttendeeMatchingPanel })));

// Batch unit 58: host's other meetups under the host trust card.
const HostOtherMeetupsPanel = lazy(() => import('../batch/Batch58Panels')
  .then((m) => ({ default: m.HostOtherMeetupsPanel })));
// Batch unit 59: new attendees in the attendee section.
const AttendeeNewMembersPanel = lazy(() => import('../batch/Batch59Panels')
  .then((m) => ({ default: m.AttendeeNewMembersPanel })));

// Batch unit 61: attendee roles in the attendee section.
const AttendeeRolesPanel = lazy(() => import('../batch/Batch61Panels')
  .then((m) => ({ default: m.AttendeeRolesPanel })));
// Batch unit 62: attendee activity in the attendee section.
const AttendeeActivityPanel = lazy(() => import('../batch/Batch62Panels')
  .then((m) => ({ default: m.AttendeeActivityPanel })));
// Batch unit 63: review authors under the review trust panel.
const ReviewAuthorsPanel = lazy(() => import('../batch/Batch63Panels')
  .then((m) => ({ default: m.ReviewAuthorsPanel })));
// Batch unit 64: attendee follow picks in the attendee section.
const AttendeeFollowPanel = lazy(() => import('../batch/Batch64Panels')
  .then((m) => ({ default: m.AttendeeFollowPanel })));
// Batch unit 65: place regions under the host's other meetups.
const PlaceRegionsPanel = lazy(() => import('../batch/Batch65Panels')
  .then((m) => ({ default: m.PlaceRegionsPanel })));
// Batch unit 66: attendee region matching under interest matching.
const AttendeeRegionMatchPanel = lazy(() => import('../batch/Batch66Panels')
  .then((m) => ({ default: m.AttendeeRegionMatchPanel })));
// Batch unit 67: review rating trend under review authors.
const ReviewRatingTrendPanel = lazy(() => import('../batch/Batch67Panels')
  .then((m) => ({ default: m.ReviewRatingTrendPanel })));
// Batch unit 68: attendee review summary under the rating trend.
const AttendeeReviewPanel = lazy(() => import('../batch/Batch68Panels')
  .then((m) => ({ default: m.AttendeeReviewPanel })));
// Batch unit 69: attendee comment activity under attendee activity.
const AttendeeCommentsPanel = lazy(() => import('../batch/Batch69Panels')
  .then((m) => ({ default: m.AttendeeCommentsPanel })));
// Batch unit 71: attendee interest ranking in the attendee section.
const AttendeeInterestRankPanel = lazy(
  () => import('../batch/Batch71Panels')
    .then((m) => ({ default: m.AttendeeInterestRankPanel })));
// Batch unit 72: attendee region ranking under interest ranking.
const AttendeeRegionRankPanel = lazy(
  () => import('../batch/Batch72Panels')
    .then((m) => ({ default: m.AttendeeRegionRankPanel })));
// Batch unit 73: review regions under attendee reviews.
const ReviewRegionsPanel = lazy(
  () => import('../batch/Batch73Panels')
    .then((m) => ({ default: m.ReviewRegionsPanel })));
// Batch unit 74: attendee follow summary under follow picks.
const AttendeeFollowSummaryPanel = lazy(
  () => import('../batch/Batch74Panels')
    .then((m) => ({ default: m.AttendeeFollowSummaryPanel })));
// Batch unit 75: review author ranking under review regions.
const ReviewAuthorRankPanel = lazy(
  () => import('../batch/Batch75Panels')
    .then((m) => ({ default: m.ReviewAuthorRankPanel })));
// Batch unit 76: attendee interest trend under region ranking.
const AttendeeInterestTrendPanel = lazy(
  () => import('../batch/Batch76Panels')
    .then((m) => ({ default: m.AttendeeInterestTrendPanel })));
// Batch unit 77: review trend under review author ranking.
const ReviewTrendPanel = lazy(
  () => import('../batch/Batch77Panels')
    .then((m) => ({ default: m.ReviewTrendPanel })));
// Batch unit 78: attendee region trend under region ranking.
const AttendeeRegionTrendPanel = lazy(
  () => import('../batch/Batch78Panels')
    .then((m) => ({ default: m.AttendeeRegionTrendPanel })));
// Batch unit 79: review region trend under review trend.
const ReviewRegionTrendPanel = lazy(
  () => import('../batch/Batch79Panels')
    .then((m) => ({ default: m.ReviewRegionTrendPanel })));
// Batch unit 81: attendee follow trend under follow summary.
const AttendeeFollowTrendPanel = lazy(
  () => import('../batch/Batch81Panels')
    .then((m) => ({ default: m.AttendeeFollowTrendPanel })));
// Batch unit 82: review follow summary under review region trend.
const ReviewFollowSummaryPanel = lazy(
  () => import('../batch/Batch82Panels')
    .then((m) => ({ default: m.ReviewFollowSummaryPanel })));
// Batch unit 83: attendee interest rank trend under trend.
const AttendeeInterestRankTrendPanel = lazy(
  () => import('../batch/Batch83Panels')
    .then((m) => ({ default: m.AttendeeInterestRankTrendPanel })));
// Batch unit 84: review interest summary under review follow.
const ReviewInterestSummaryPanel = lazy(
  () => import('../batch/Batch84Panels')
    .then((m) => ({ default: m.ReviewInterestSummaryPanel })));
// Batch unit 85: attendee region rank trend under trend.
const AttendeeRegionRankTrendPanel = lazy(
  () => import('../batch/Batch85Panels')
    .then((m) => ({ default: m.AttendeeRegionRankTrendPanel })));
// Batch unit 86: review region rank trend under review interests.
const RrrPanel = lazy(
  () => import('../batch/Batch86Panels')
    .then((m) => ({ default: m.RrrPanel })));
// Batch unit 87: attendee follow ranking under follow trend.
const AfrPanel = lazy(
  () => import('../batch/Batch87Panels')
    .then((m) => ({ default: m.AfrPanel })));
// Batch unit 88: review interest rank trend under region rank.
const RirtPanel = lazy(
  () => import('../batch/Batch88Panels')
    .then((m) => ({ default: m.RirtPanel })));
// Batch unit 89: attendee interest follow under follow ranking.
const AifsPanel = lazy(
  () => import('../batch/Batch89Panels')
    .then((m) => ({ default: m.AifsPanel })));
// Batch unit 91: attendee region follow under interest follow.
const ArfsPanel = lazy(
  () => import('../batch/Batch91Panels')
    .then((m) => ({ default: m.ArfsPanel })));
// Batch unit 92: review region follow under interest rank trend.
const RrfsPanel = lazy(
  () => import('../batch/Batch92Panels')
    .then((m) => ({ default: m.RrfsPanel })));
// Batch unit 93: attendee interest x region under region follow.
const AirsPanel = lazy(
  () => import('../batch/Batch93Panels')
    .then((m) => ({ default: m.AirsPanel })));
// Batch unit 94: review interest-region under region follow.
const RirsPanel = lazy(
  () => import('../batch/Batch94Panels')
    .then((m) => ({ default: m.RirsPanel })));
// Batch unit 95: attendee interest-region follow tiers under interest-region.
const AirfsPanel = lazy(
  () => import('../batch/Batch95Panels')
    .then((m) => ({ default: m.AirfsPanel })));
// Batch unit 96: review interest-region follow tiers under interest-region.
const RirfPanel = lazy(
  () => import('../batch/Batch96Panels')
    .then((m) => ({ default: m.RirfPanel })));
// Batch unit 97: attendee interest-region ranking under follow tiers.
const AirrPanel = lazy(
  () => import('../batch/Batch97Panels')
    .then((m) => ({ default: m.AirrPanel })));
// Batch unit 98: review interest-city ranking under follow tiers.
const RirrPanel = lazy(
  () => import('../batch/Batch98Panels')
    .then((m) => ({ default: m.RirrPanel })));


export function MeetupsScreen({ focusMeetupId, onOpenGroupChat, onOpenGroup, onOpenMember, onMessageMember, startCreating = false }: {
  focusMeetupId?: string | null;
  /** Open an attendee's member profile from the detail list. */
  onOpenMember?: (userId: string) => void;
  /** Batch unit 7: start a direct hello with a fellow attendee. */
  onMessageMember?: (userId: string) => void;
  /** Open straight into the create form (center Create menu). */
  startCreating?: boolean;
  /** Open the host community's group chat (members only). */
  onOpenGroupChat?: (communityId: string) => void;
  /** Open the persistent group this meetup belongs to. */
  onOpenGroup?: (communityId: string) => void;
} = {}) {
  const { copy, locale } = useLocale();
  const m = copy.meetups;
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [myCity, setMyCity] = useState('');
  const [whenTab, setWhenTab] = useState<'upcoming' | 'past'>('upcoming');
  const [reportOpen, setReportOpen] = useState(false);
  const [joinNote, setJoinNote] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const pendingRsvps = useRef(new Set<string>());

  const [creating, setCreating] = useState(startCreating);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [when, setWhen] = useState('');
  const [place, setPlace] = useState('');
  const [capacity, setCapacity] = useState('');
  const [price, setPrice] = useState('');
  const [draftTopic, setDraftTopic] = useState<string>(MEETUP_TOPICS[0]);
  const [joinPolicy, setJoinPolicy] = useState<'open' | 'approval'>('open');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const selected = (meetups ?? []).find((x) => x.id === selectedId) ?? null;

  const load = useCallback(async () => {
    setMeetups(null); setFailed(false);
    try {
      const result = await getMeetups();
      setMeetups(result.meetups); setIsSample(result.sample);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    void getMyProfile().then((p) => setMyCity(p.city)).catch(() => undefined);
  }, []);

  // Arriving from Explore search opens that meetup's detail directly.
  useEffect(() => {
    if (focusMeetupId && meetups?.some((x) => x.id === focusMeetupId)) {
      setSelectedId(focusMeetupId);
    }
  }, [focusMeetupId, meetups]);

  // Recently viewed is a device copy only; samples/seeds never record.
  useEffect(() => {
    if (!selected || selected.sample || selected.seed) return;
    void recordRecentView({
      kind: 'meetup', id: selected.id, title: selected.title,
      detail: selected.communityName,
    }).catch(() => undefined);
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const topics = useMemo(() => {
    const set = new Set<string>();
    (meetups ?? []).forEach((x) => { if (x.topic) set.add(x.topic); });
    return [...set];
  }, [meetups]);

  const visible = useMemo(
    () => sortByNeighborhood((meetups ?? []).filter(
      (x) => (topic === 'all' || x.topic === topic)
        && (whenTab === 'past' ? x.past : !x.past),
    ), myCity),
    [meetups, topic, whenTab, myCity],
  );

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  function seatsLabel(x: Meetup): string {
    if (x.capacity === null) return m.going.replace('{count}', String(x.goingCount));
    if (x.goingCount >= x.capacity) return m.full;
    return m.seats
      .replace('{count}', String(x.goingCount))
      .replace('{capacity}', String(x.capacity));
  }

  function applyRsvp(id: string, outcome: 'going' | 'waitlisted' | 'cancelled') {
    setMeetups((prev) => (prev ?? []).map((x) => {
      if (x.id !== id) return x;
      const wasGoing = x.rsvpedByMe;
      const wasWaitlisted = x.waitlistedByMe;
      return {
        ...x,
        rsvpedByMe: outcome === 'going',
        waitlistedByMe: outcome === 'waitlisted',
        // RSVPing to a public open meetup joins its community first;
        // cancelling the RSVP does not leave the community.
        member: outcome !== 'cancelled' ? true : x.member,
        goingCount: Math.max(0, x.goingCount
          + (outcome === 'going' && !wasGoing ? 1 : 0)
          - (outcome !== 'going' && wasGoing ? 1 : 0)),
        waitlistCount: Math.max(0, x.waitlistCount
          + (outcome === 'waitlisted' && !wasWaitlisted ? 1 : 0)
          - (outcome !== 'waitlisted' && wasWaitlisted ? 1 : 0)),
        // Batch unit 12: joining the queue puts me at the end;
        // leaving or being promoted clears the position.
        myWaitlistPosition: outcome !== 'waitlisted'
          ? null
          : wasWaitlisted
            ? x.myWaitlistPosition ?? null
            : x.waitlistCount + 1,
      };
    }));
  }

  async function handleToggleRsvp(meetup: Meetup) {
    if (pendingRsvps.current.has(meetup.id)) return;
    const full = meetup.capacity !== null && meetup.goingCount >= meetup.capacity;
    const next = meetup.rsvpedByMe || meetup.waitlistedByMe
      ? 'cancelled' as const
      : full ? 'waitlisted' as const : 'going' as const;
    setRsvpError(null);
    applyRsvp(meetup.id, next);
    if (meetup.sample) return;
    pendingRsvps.current.add(meetup.id);
    try {
      await toggleRsvp(meetup, meetup.rsvpedByMe);
    } catch (error) {
      applyRsvp(meetup.id, meetup.rsvpedByMe
        ? 'going' : meetup.waitlistedByMe ? 'waitlisted' : 'cancelled');
      // Restore the exact queue position the optimistic update lost.
      if (meetup.waitlistedByMe) {
        setMeetups((prev) => (prev ?? []).map((x) => (
          x.id === meetup.id
            ? { ...x, myWaitlistPosition: meetup.myWaitlistPosition ?? null }
            : x
        )));
      }
      const code = error instanceof Error ? error.message : '';
      setRsvpError(
        code === 'meetup-full' ? m.fullError
          : code === 'membership-required' ? m.membershipError
            : code === 'payment-preparing' ? m.paymentPreparing
              : code === 'no-show-limit' ? copy.trust.noShowLimitError
              : code === 'profile-missing' ? copy.feed.profileMissing
                : m.rsvpError,
      );
    } finally {
      pendingRsvps.current.delete(meetup.id);
    }
  }

  async function handleRequestJoin(meetup: Meetup) {
    setRsvpError(null); setJoinNote(null);
    try {
      const status = await requestMembership(meetup);
      setMeetups((prev) => (prev ?? []).map((x) => (
        x.communityId === meetup.communityId
          ? { ...x, myStatus: status, member: status === 'active' ? true : x.member }
          : x
      )));
      setJoinNote(status === 'pending' ? m.requestSent : null);
    } catch {
      setRsvpError(m.requestError);
    }
  }

  async function handleCreate() {
    if (saving) return;
    const startsAt = when ? new Date(when) : null;
    if (title.trim().length < 2 || !startsAt || Number.isNaN(startsAt.getTime())) {
      setCreateError(m.createInvalid);
      return;
    }
    const cap = capacity.trim() ? Number(capacity) : null;
    if (cap !== null && (!Number.isInteger(cap) || cap <= 0)) {
      setCreateError(m.createInvalid);
      return;
    }
    const priceKrw = price.trim() ? Number(price) : 0;
    if (!Number.isInteger(priceKrw) || priceKrw < 0 || priceKrw > 10000000) {
      setCreateError(m.priceInvalid);
      return;
    }
    setSaving(true); setCreateError(null);
    try {
      await createMeetup({
        title,
        description,
        startsAt: startsAt.toISOString(),
        timezone: viewerTimeZone(),
        location: place,
        capacity: cap,
        priceKrw,
        topic: draftTopic,
        joinPolicy,
        coverFile,
      });
      setTitle(''); setDescription(''); setWhen(''); setPlace(''); setCapacity(''); setPrice('');
      setJoinPolicy('open'); setCoverFile(null); setCoverPreview(null);
      setCreating(false); setTopic('all');
      await load();
    } catch (error) {
      setCreateError(
        error instanceof Error && error.message === 'profile-missing'
          ? copy.feed.profileMissing
          : error instanceof Error && error.message === 'payment-preparing'
            ? m.paymentPreparing
            : m.createError,
      );
    } finally {
      setSaving(false);
    }
  }

  if (creating) {
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back" onClick={() => setCreating(false)}>
          <span aria-hidden="true">‹</span> {copy.feed.back}
        </button>
        <h2 className="meetup-title">{m.createTitle}</h2>
        <p className="feed-composer-subtitle">{m.createSubtitle}</p>
        <button type="button" className="feed-chip"
          aria-pressed={isLifeHelpTopic(draftTopic)}
          onClick={() => setDraftTopic('Hospital help')}>
          {copy.direction169.helpMeetup}
        </button>
        <p className="meetup-field-hint">{copy.direction169.helpMeetupHint}</p>
        {isLifeHelpTopic(draftTopic)
          && !helpMeetupReady({ title, when, place }) && (
          <p className="meetup-field-hint" role="note">
            {copy.direction169.helpMeetupHint}
          </p>
        )}

        <label className="profile-field">
          <span>{m.fieldTitle}</span>
          <input value={title} maxLength={100} autoFocus
            placeholder={m.titlePlaceholder}
            onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.fieldDescription}</span>
          <textarea value={description} rows={4} maxLength={1000}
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
          <input value={place} maxLength={120}
            placeholder={m.placePlaceholder}
            onChange={(e) => setPlace(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{m.fieldCapacity}</span>
          <input value={capacity} inputMode="numeric" placeholder={m.capacityPlaceholder}
            onChange={(e) => setCapacity(e.target.value.replace(/[^0-9]/g, ''))} />
        </label>

        <label className="profile-field">
          <span>{m.fieldPrice}</span>
          <input value={price} inputMode="numeric" placeholder={m.pricePlaceholder}
            onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ''))} />
        </label>
        {Number(price || 0) > 0 && <p className="meetup-field-hint">{m.pricePaidNote}</p>}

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

        <p className="meetup-field-hint">{copy.trust.cancelPolicy}</p>
        {Number(price || 0) > 0 && (
          <p className="meetup-field-hint">{copy.trust.refundPolicy}</p>
        )}

        {createError && <p className="feed-compose-error" role="alert">{createError}</p>}

        <button type="button" className="feed-publish" disabled={saving}
          onClick={() => void handleCreate()}>
          {saving ? m.creating : m.create}
        </button>
      </section>
    );
  }

  if (selected) {
    const full = selected.capacity !== null && selected.goingCount >= selected.capacity;
    return (
      <section className="meetups-screen">
        <button type="button" className="feed-back" onClick={() => setSelectedId(null)}>
          <span aria-hidden="true">‹</span> {copy.feed.back}
        </button>
        {selected.coverUrl && (
          <img className="meetup-cover" src={selected.coverUrl} alt="" loading="lazy" decoding="async" />
        )}
        <p className="meetup-label">
          {topicLabel(selected.topic)} · {selected.communityName}
          {!selected.member && !selected.sample && selected.joinPolicy === 'open' && <> · {m.openBadge}</>}
          {!selected.member && !selected.sample && selected.joinPolicy === 'approval' && <> · {m.approvalBadge}</>}
          {selected.seriesId && <> · {copy.groups.seriesBadge}</>}
          {selected.sample && <> · {copy.feed.sampleBadge}</>}
        </p>
        <h2 className="meetup-title">{selected.title}</h2>
        <MeetupDetailFacts meetup={selected} seatsText={seatsLabel(selected)} />
        {!selected.sample && (
          <MeetupDetailActions meetup={selected} />
        )}
        {selected.description && <p className="profile-bio">{selected.description}</p>}
        {!selected.past && <p className="meetup-join-note">{copy.trust.cancelPolicy}</p>}
        {isPaidMeetup(selected.priceKrw) && (
          <p className="meetup-join-note">{copy.trust.refundPolicy}</p>
        )}
        {!selected.sample && selected.hostId && (
          <TrustPanel userId={selected.hostId} title={copy.trust.hostTitle} />
        )}
        {!selected.sample && selected.hostId && (
          <Suspense fallback={null}>
            <HostTrustCardPanel userId={selected.hostId} />
          </Suspense>
        )}
        {!selected.sample && selected.hostId && (
          <Suspense fallback={null}>
            <HostOtherMeetupsPanel
              meetups={meetups}
              current={selected}
              topicLabel={topicLabel}
              onOpenMeetup={(meetupId) => {
                setSelectedId(meetupId);
                setRsvpError(null); setJoinNote(null);
              }}
            />
          </Suspense>
        )}
        {!selected.sample && (
          <Suspense fallback={null}>
            <PlaceRegionsPanel
              meetups={meetups}
              thisLocation={selected.location}
              onOpenMeetup={(meetupId) => {
                setSelectedId(meetupId);
                setRsvpError(null); setJoinNote(null);
              }}
            />
          </Suspense>
        )}
        {isPaidMeetup(selected.priceKrw) && !selected.rsvpedByMe && (
          <p className="meetup-join-note">{m.pricePaidNote}</p>
        )}
        {selected.sample && <p className="feed-sample-note">{m.sampleNote}</p>}
        {!selected.past && full && !selected.rsvpedByMe && !selected.waitlistedByMe && (
          <p className="meetup-join-note">{copy.hostTools.waitlistNote}</p>
        )}
        {selected.waitlistedByMe && (
          <p className="meetup-join-note" role="status">
            {copy.hostTools.waitlistedBadge}
            {selected.myWaitlistPosition != null && (
              <> · {copy.batch12Tools.waitlistPosition.replace(
                '{position}', String(selected.myWaitlistPosition))}
                {' · '}
                {selected.myWaitlistPosition === 1
                  ? copy.batch12Tools.waitlistNextUp
                  : copy.batch12Tools.waitlistAhead.replace(
                    '{count}', String(selected.myWaitlistPosition - 1))}
              </>
            )}
            {selected.waitlistCount > 0 && <> · {copy.hostTools.waitlistCount.replace('{count}', String(selected.waitlistCount))}</>}
          </p>
        )}
        {!selected.member && !selected.sample && !selected.rsvpedByMe && selected.joinPolicy === 'open' && (
          <p className="meetup-join-note">{m.joinNote}</p>
        )}
        {joinNote && <p className="meetup-join-note" role="status">{joinNote}</p>}
        {rsvpError && <p className="feed-compose-error" role="alert">{rsvpError}</p>}
        {selected.past ? (
          selected.rsvpedByMe && <p className="meetup-join-note">{m.attended}</p>
        ) : !selected.member && !selected.sample && selected.joinPolicy === 'approval' ? (
          <div className="meetup-detail-cta">
          <button type="button" className="feed-publish"
            disabled={selected.myStatus === 'pending'}
            onClick={() => void handleRequestJoin(selected)}>
            {selected.myStatus === 'pending'
              ? m.requestPending
              : selected.myStatus === 'rejected'
                ? m.requestJoin
                : m.requestJoin}
          </button>
          </div>
        ) : (
          <div className="meetup-detail-cta">
          <button type="button" className="feed-publish"
            onClick={() => void handleToggleRsvp(selected)}>
            {selected.rsvpedByMe
              ? m.cancelRsvp
              : selected.waitlistedByMe
                ? copy.hostTools.waitlistLeave
                : full
                  ? copy.hostTools.waitlistJoin
                  : !selected.member && !selected.sample
                    ? m.joinAndRsvp
                    : m.rsvp}
          </button>
          </div>
        )}
        <WaitlistGuidePanel meetup={selected} />
        <Suspense fallback={null}>
          <MeetupPrepPanel meetup={selected} />
        </Suspense>
        <MeetupCheckinPanel
          meetupId={selected.id}
          startsAt={selected.startsAt}
          timezone={selected.timezone}
          sample={selected.sample}
          seed={selected.seed}
          iAmParticipant={selected.member || selected.rsvpedByMe
            || selected.mine}
        />
        {!selected.sample && (
          <div className="growth-actions meetup-social-actions">
            {onOpenGroup && (
              <button type="button" className="feed-chip"
                onClick={() => onOpenGroup(selected.communityId)}>
                {copy.groups.viewGroup} · {selected.communityName}
              </button>
            )}
            {selected.member && onOpenGroupChat && (
              <button type="button" className="feed-chip is-on"
                onClick={() => onOpenGroupChat(selected.communityId)}>
                {copy.social.groupChat}
              </button>
            )}
            <CommunityInviteButton
              kind="meetup"
              communityId={selected.communityId}
              communityName={selected.communityName}
              details={{
                name: selected.title,
                when: formatDateTime(selected.startsAt, locale, selected.timezone),
                where: selected.location,
                topic: topicLabel(selected.topic),
              }}
            />
          </div>
        )}
        {!selected.sample && (
          <MeetupCommunitySections meetup={selected} onOpenMember={onOpenMember} onMessageMember={onMessageMember} onMeetupChanged={() => void load()} />
        )}
        {!selected.sample && !selected.mine && (
          <button type="button" className="safety-action meetup-report"
            onClick={() => setReportOpen(true)}>
            {m.reportMeetup}
          </button>
        )}
        {reportOpen && (
          <ReportDialog
            target={{
              targetType: 'community',
              targetId: selected.communityId,
              snapshot: {
                meetupId: selected.id, title: selected.title,
                communityName: selected.communityName,
                startsAt: selected.startsAt, location: selected.location,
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
          <p className="meetup-label">{m.eyebrow}</p>
          <h2 className="meetup-title">{m.title}</h2>
        </div>
        <button type="button" className="feed-post-button" onClick={() => setCreating(true)}>
          {m.create}
        </button>
      </div>

      {!isSample && meetups && (
        <FavoritePlacesPanel
          meetups={meetups}
          onOpenMeetup={(id) => {
            setSelectedId(id); setRsvpError(null); setJoinNote(null);
          }}
        />
      )}
      {!isSample && meetups && (
        <MeetupCategoryStatsPanel meetups={meetups} />
      )}
      {!isSample && meetups && (
        <MyHostingStatsPanel
          meetups={meetups}
          topicLabel={topicLabel}
          onOpenMeetup={(id) => {
            setSelectedId(id); setRsvpError(null); setJoinNote(null);
          }}
        />
      )}

      <div className="feed-chips" role="tablist" aria-label={m.title}>
        {(['upcoming', 'past'] as const).map((tab) => (
          <button key={tab} type="button" role="tab" aria-selected={whenTab === tab}
            className={whenTab === tab ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setWhenTab(tab)}>
            {tab === 'upcoming' ? m.upcoming : m.past}
          </button>
        ))}
      </div>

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

      {isSample && meetups && (
        <p className="feed-sample-note">{m.sampleNote}{' '}
          {copy.emptyState.sampleCta}{' '}
          <button type="button" className="home-inline-link"
            onClick={() => setCreating(true)}>{m.create}</button>
        </p>
      )}
      {rsvpError && <p className="feed-compose-error" role="alert">{rsvpError}</p>}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{m.loadError}</p>
          <button type="button" onClick={() => void load()}>{copy.feed.retry}</button>
        </section>
      ) : meetups === null ? (
        <div className="feed-skeleton" role="status" aria-label={m.loading}>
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
          title={copy.emptyState.meetupsTitle}
          body={copy.emptyState.meetupsBody}
          actionLabel={m.create}
          onAction={() => setCreating(true)}
        />
      ) : (
        <div className="meetup-list">
          {visible.map((x) => (
            <article key={x.id} className="meetup-card"
              onClick={() => { setSelectedId(x.id); setRsvpError(null); setJoinNote(null); }}>
              {x.coverUrl && <img className="meetup-card-cover" src={x.coverUrl} alt="" loading="lazy" decoding="async" />}
              <p className="meetup-label">
                {topicLabel(x.topic)} · {formatDateTime(x.startsAt, locale, x.timezone)}
                {(x.sample || x.seed) && <> · {copy.feed.sampleBadge}</>}
              </p>
              <h3>{x.title}</h3>
              <p className="meetup-meta">
                {x.communityName}
                {x.location && <> · {x.location}</>}
                {' · '}{seatsLabel(x)}
                {' · '}<PriceBadge priceKrw={x.priceKrw} />
                {isPaidMeetup(x.priceKrw) && <> {formatPriceKrw(x.priceKrw, locale)}</>}
                {!x.member && !x.sample && (
                  <> · <span className="meetup-open-badge">
                    {x.joinPolicy === 'approval' ? m.approvalBadge : m.openBadge}
                  </span></>
                )}
                {x.rsvpedByMe && <> · {m.youAreGoing}</>}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Detail info block: when (with D-day), where, seats (with seats
 * left), price, join policy, and host group in one glance — the
 * Facebook event header pattern.
 */
function MeetupDetailFacts({ meetup, seatsText }: {
  meetup: Meetup;
  seatsText: string;
}) {
  const { copy, locale } = useLocale();
  const m = copy.meetups;
  const d = copy.meetupDetail;
  const days = daysUntil(meetup.startsAt);
  const left = seatsLeft(meetup.capacity, meetup.goingCount);
  const dDayLabel = days === null
    ? null
    : days === 0 ? d.today
      : days === 1 ? d.tomorrow
        : days > 1 ? d.dDay.replace('{days}', String(days))
          : d.daysAgo.replace('{days}', String(-days));
  return (
    <dl className="profile-facts meetup-facts">
      <div>
        <dt>{m.when}</dt>
        <dd>
          {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
          {dDayLabel && <> <span className="meetup-open-badge">{dDayLabel}</span></>}
        </dd>
      </div>
      {meetup.location && (
        <div><dt>{m.where}</dt><dd>{meetup.location}</dd></div>
      )}
      <div>
        <dt>{m.seatsLabel}</dt>
        <dd>
          {seatsText}
          {!meetup.past && left !== null && left > 0 && (
            <> · {left === 1 ? d.lastSeat : d.seatsLeft.replace('{count}', String(left))}</>
          )}
          {left === null && <> · {d.unlimited}</>}
          {meetup.waitlistCount > 0 && (
            <> · {copy.hostTools.waitlistCount.replace('{count}', String(meetup.waitlistCount))}</>
          )}
        </dd>
      </div>
      <div><dt>{m.fieldPrice}</dt><dd>{isPaidMeetup(meetup.priceKrw) ? formatPriceKrw(meetup.priceKrw, locale) : m.priceFree}</dd></div>
      <div>
        <dt>{d.joinPolicyLabel}</dt>
        <dd>{meetup.joinPolicy === 'approval' ? m.approvalBadge : m.openBadge}</dd>
      </div>
      <div><dt>{d.hostLabel}</dt><dd>{meetup.communityName}</dd></div>
    </dl>
  );
}

/**
 * Map search links (keyless) and calendar export for a real meetup.
 * Sample meetups never get these: their place/time are illustrative.
 */
function MeetupDetailActions({ meetup }: { meetup: Meetup }) {
  const { copy } = useLocale();
  const d = copy.meetupDetail;
  const links = mapLinks(meetup.location);
  const googleUrl = meetup.past ? null : googleCalendarUrl(meetup);
  const mapLabel = (provider: string) =>
    provider === 'naver' ? d.mapNaver
      : provider === 'kakao' ? d.mapKakao : d.mapGoogle;

  function downloadIcs() {
    const ics = buildMeetupIcs(meetup);
    if (!ics) return;
    const url = URL.createObjectURL(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = meetupIcsFileName(meetup.title);
    link.click();
    URL.revokeObjectURL(url);
  }

  if (links.length === 0 && !googleUrl) return null;
  return (
    <div className="meetup-detail-actions">
      {links.length > 0 && (
        <div className="meetup-detail-action-row">
          <span className="meetup-detail-action-label">{d.mapTitle}</span>
          {links.map((link) => (
            <a key={link.provider} className="feed-chip meetup-detail-link"
              href={link.url} target="_blank" rel="noreferrer">
              {mapLabel(link.provider)}
            </a>
          ))}
        </div>
      )}
      {googleUrl && (
        <div className="meetup-detail-action-row">
          <span className="meetup-detail-action-label">{d.calendarTitle}</span>
          <a className="feed-chip meetup-detail-link"
            href={googleUrl} target="_blank" rel="noreferrer">
            {d.calendarGoogle}
          </a>
          <button type="button" className="feed-chip" onClick={downloadIcs}>
            {d.calendarIcs}
          </button>
          <span className="meetup-detail-action-note">{d.calendarNote}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Members (with host approval / moderator controls), community board,
 * attendees, and past-meetup reviews. Facebook group/event flow: the
 * group lives under the event, managers moderate from the member list.
 * Sections load independently so one failure does not blank the detail.
 */
function MeetupCommunitySections({ meetup, onOpenMember, onMessageMember, onMeetupChanged }: {
  meetup: Meetup;
  onOpenMember?: (userId: string) => void;
  onMessageMember?: (userId: string) => void;
  onMeetupChanged?: () => void;
}) {
  const { copy, locale } = useLocale();
  const m = copy.meetups;
  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const isManager = meetup.myRole === 'host' || meetup.myRole === 'moderator';
  const [members, setMembers] = useState<CommunityMember[] | null>(null);
  const [membersFailed, setMembersFailed] = useState(false);
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);
  const [postsFailed, setPostsFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [attendees, setAttendees] = useState<Attendee[] | null>(null);
  const [reviews, setReviews] = useState<EventReview[] | null>(null);
  const [reviewsAvailable, setReviewsAvailable] = useState(true);
  const [rating, setRating] = useState(5);
  const [reviewBody, setReviewBody] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});
  const [attendanceAvailable, setAttendanceAvailable] = useState(true);
  const [roster, setRoster] = useState<RosterEntry[] | null>(null);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [hostNote, setHostNote] = useState<string | null>(null);
  const [hostBusy, setHostBusy] = useState(false);
  const [newWhen, setNewWhen] = useState('');
  const [newPlace, setNewPlace] = useState(meetup.location ?? '');
  const [myInterests, setMyInterests] = useState<string[]>([]);

  const loadMembers = useCallback(async () => {
    try {
      setMembers(await getCommunityMembers(meetup.communityId));
      setMembersFailed(false);
    } catch {
      setMembersFailed(true);
    }
  }, [meetup.communityId]);

  const loadPosts = useCallback(async () => {
    try {
      setPosts(await getCommunityPosts(meetup.communityId));
      setPostsFailed(false);
    } catch {
      setPostsFailed(true);
    }
  }, [meetup.communityId]);

  useEffect(() => {
    void loadMembers();
    if (meetup.member) void loadPosts();
    getAttendees(meetup.id).then(setAttendees).catch(() => setAttendees([]));
    if (!meetup.sample) {
      getMyInterests().then(setMyInterests).catch(() => setMyInterests([]));
    }
    getEventRoster(meetup.id).then(setRoster).catch(() => setRoster([]));
    if (meetup.past) {
      getAttendance(meetup.id)
        .then((result) => {
          setAttendance(result.marks);
          setAttendanceAvailable(result.available);
        })
        .catch(() => setAttendanceAvailable(false));
    }
    if (meetup.past) {
      getEventReviews(meetup.id)
        .then((result) => {
          setReviews(result.reviews);
          setReviewsAvailable(result.available);
        })
        .catch(() => { setReviews([]); setReviewsAvailable(false); });
    }
  }, [loadMembers, loadPosts, meetup.id, meetup.member, meetup.past, meetup.sample]);

  async function handleMembership(
    userId: string,
    patch: { status?: 'active' | 'rejected'; role?: 'moderator' | 'member' },
  ) {
    setActionError(null);
    try {
      await updateMembership(meetup.communityId, userId, patch);
      await loadMembers();
    } catch {
      setActionError(m.actionError);
    }
  }

  async function handlePost() {
    if (posting || !draft.trim()) return;
    setPosting(true); setActionError(null);
    try {
      await createCommunityPost(meetup.communityId, draft);
      setDraft('');
      await loadPosts();
    } catch {
      setActionError(m.boardPostError);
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

  async function handleAttendance(userId: string, status: AttendanceStatus) {
    const next = attendance[userId] === status ? null : status;
    const previous = attendance;
    setActionError(null);
    setAttendance((prev) => {
      const copyMarks = { ...prev };
      if (next === null) delete copyMarks[userId];
      else copyMarks[userId] = next;
      return copyMarks;
    });
    try {
      await markAttendance(meetup.id, userId, next);
    } catch (error) {
      setAttendance(previous);
      setActionError(
        error instanceof Error && error.message === 'attendance-unavailable'
          ? copy.trust.attendanceUnavailable
          : copy.trust.attendanceError,
      );
    }
  }

  async function handleAnnouncement() {
    if (posting || !announcementDraft.trim()) return;
    setPosting(true); setActionError(null);
    try {
      await createCommunityPost(meetup.communityId, announcementDraft, 'announcement');
      setAnnouncementDraft('');
      await loadPosts();
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'announcements-unavailable'
          ? copy.groups.announcementsUnavailable
          : m.boardPostError,
      );
    } finally {
      setPosting(false);
    }
  }

  function handleExportCsv() {
    const csv = buildRosterCsv(meetup.title, roster ?? [], {
      name: copy.hostTools.csvName,
      username: copy.hostTools.csvUsername,
      status: copy.hostTools.csvStatus,
      going: copy.hostTools.csvGoing,
      waitlisted: copy.hostTools.csvWaitlisted,
      rsvpedAt: copy.hostTools.csvRsvpedAt,
    });
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = rosterFileName(meetup.title, meetup.startsAt);
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handlePromote(userId: string) {
    setActionError(null);
    try {
      await promoteWaitlisted(meetup.id, userId);
      setRoster(await getEventRoster(meetup.id));
      onMeetupChanged?.();
    } catch {
      setActionError(copy.hostTools.promoteError);
    }
  }

  async function handleDuplicate() {
    if (hostBusy) return;
    setHostBusy(true); setActionError(null); setHostNote(null);
    try {
      await duplicateMeetup(meetup);
      setHostNote(copy.hostTools.duplicated);
      onMeetupChanged?.();
    } catch {
      setActionError(copy.hostTools.duplicateError);
    } finally {
      setHostBusy(false);
    }
  }

  async function handleReschedule() {
    if (hostBusy || !newWhen) return;
    setHostBusy(true); setActionError(null); setHostNote(null);
    try {
      await rescheduleMeetup(meetup, new Date(newWhen).toISOString(), newPlace);
      setHostNote(copy.hostTools.rescheduled);
      onMeetupChanged?.();
    } catch {
      setActionError(copy.hostTools.rescheduleError);
    } finally {
      setHostBusy(false);
    }
  }

  async function handleReview() {
    setActionError(null);
    try {
      await saveEventReview(meetup.id, rating, reviewBody);
      setReviewBody('');
      const result = await getEventReviews(meetup.id);
      setReviews(result.reviews);
      setReviewsAvailable(result.available);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'reviews-unavailable'
          ? m.reviewsUnavailable
          : m.reviewError,
      );
    }
  }

  const announcements = (posts ?? []).filter((x) => x.kind === 'announcement');
  const boardPosts = (posts ?? []).filter((x) => x.kind !== 'announcement');
  const waitlist = (roster ?? []).filter((x) => x.status === 'waitlisted');
  const attendeeGroups = groupAttendees({
    attendees: attendees ?? [],
    members: members ?? [],
    waitlist,
  });
  const pending = (members ?? []).filter((x) => x.status === 'pending');
  const active = (members ?? []).filter((x) => x.status === 'active');
  const roleLabel = (role: CommunityMember['role']) =>
    role === 'host' ? m.roleHost : role === 'moderator' ? m.roleModerator : m.roleMember;
  const stars = (value: number) => '★'.repeat(value) + '☆'.repeat(5 - value);
  const reviewSummary = summarizeReviews(reviews ?? []);
  const sortedReviews = [...(reviews ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="meetup-sections">
      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
      {hostNote && <p className="meetup-join-note" role="status">{hostNote}</p>}

      {isManager && (
        <section className="meetup-section host-tools">
          <h3>{copy.hostTools.title}</h3>
          {!meetup.past && !meetup.sample && !meetup.seed && (
            <HostChecklistPanel meetupId={meetup.id} />
          )}
          <div className="host-tools-actions">
            <button type="button" className="feed-chip" disabled={hostBusy}
              onClick={() => void handleDuplicate()}>
              {copy.hostTools.duplicate}
            </button>
            <button type="button" className="feed-chip"
              disabled={!roster || roster.length === 0}
              onClick={handleExportCsv}>
              {copy.hostTools.exportCsv}
            </button>
          </div>
          {meetup.mine && !meetup.past && (
            <div className="host-tools-reschedule">
              <p className="feed-field-label">{copy.hostTools.reschedule}</p>
              <label className="profile-field">
                <span>{copy.hostTools.rescheduleWhen}</span>
                <input type="datetime-local" value={newWhen}
                  onChange={(e) => setNewWhen(e.target.value)} />
              </label>
              <label className="profile-field">
                <span>{copy.hostTools.reschedulePlace}</span>
                <input value={newPlace} maxLength={120}
                  onChange={(e) => setNewPlace(e.target.value)} />
              </label>
              <button type="button" className="feed-publish"
                disabled={hostBusy || !newWhen}
                onClick={() => void handleReschedule()}>
                {copy.hostTools.rescheduleSave}
              </button>
            </div>
          )}
          <div className="meetup-board-form">
            <textarea value={announcementDraft} rows={3} maxLength={5000}
              placeholder={copy.hostTools.announcementPlaceholder}
              aria-label={copy.hostTools.announcement}
              onChange={(e) => setAnnouncementDraft(e.target.value)} />
            <button type="button" className="feed-publish"
              disabled={posting || !announcementDraft.trim()}
              onClick={() => void handleAnnouncement()}>
              {copy.hostTools.announcementPost}
            </button>
          </div>
        </section>
      )}

      {isManager && !meetup.past && !meetup.sample && !meetup.seed && (
        <MeetupChangePanel
          meetup={meetup}
          onPostNotice={async (body) => {
            await createCommunityPost(
              meetup.communityId, body, 'announcement');
            await loadPosts();
          }}
          onReschedule={meetup.mine ? async (startsAtIso) => {
            await rescheduleMeetup(
              meetup, startsAtIso, meetup.location ?? '');
            onMeetupChanged?.();
          } : null}
        />
      )}

      {meetup.member && !meetup.sample && (
        <MeetupChangeBanner meetup={meetup} posts={posts} />
      )}

      {!meetup.past && !meetup.sample && (
        <WeatherGuidePanel
          startsAt={meetup.startsAt}
          location={meetup.location}
        />
      )}

      {meetup.member && !meetup.sample && (
        <SuppliesPanel
          meetupId={meetup.id}
          announcements={posts === null ? null : announcements}
          isManager={isManager && !meetup.past}
          onPost={async (body) => {
            await createCommunityPost(meetup.communityId, body, 'announcement');
            await loadPosts();
          }}
        />
      )}

      {meetup.member && !meetup.sample && (
        <MeetupAlbumPanel posts={posts} startsAt={meetup.startsAt} />
      )}

      {meetup.member && announcements.length > 0 && (
        <section className="meetup-section">
          <h3>{copy.hostTools.announcement}</h3>
          <ul className="meetup-board">
            {announcements.map((post) => (
              <li key={post.id}>
                <p className="meetup-review-head">
                  <strong>{post.displayName || post.username}</strong>
                  <span>{formatDateTime(post.createdAt, locale, meetup.timezone)}</span>
                  {(post.mine || isManager) && (
                    <button type="button" className="safety-action"
                      onClick={() => void handleDeletePost(post.id)}>
                      {m.deletePost}
                    </button>
                  )}
                </p>
                <p>{post.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="meetup-section">
        <h3>{copy.meetupDetail.attendeesTitle}</h3>
        {onMessageMember && (meetup.member || meetup.rsvpedByMe || meetup.mine) && (
          <p className="meetup-field-hint">{copy.batch7Tools.greetHint}</p>
        )}
        {meetup.past && isManager && (
          <p className="meetup-field-hint">
            {attendanceAvailable ? copy.trust.attendanceHint : copy.trust.attendanceUnavailable}
          </p>
        )}
        {attendees !== null && canShareRoster({
          sample: meetup.sample,
          seed: meetup.seed,
          iAmParticipant: meetup.member || meetup.rsvpedByMe
            || meetup.mine,
          goingCount: attendees.length,
        }) && (
          <RosterSharePanel
            title={meetup.title}
            whenText={formatDateTime(
              meetup.startsAt, locale, meetup.timezone)}
            location={meetup.location}
            going={attendees}
            waitlistedCount={waitlist.length}
          />
        )}
        {attendees !== null && attendees.length > 1 && (
          <AttendeeCommonInterestsPanel
            attendees={attendees}
            topicLabel={topicLabel}
          />
        )}
        {attendees !== null && attendees.length > 1 && (
          <AttendeeInterestPairsPanel
            attendees={attendees}
            topicLabel={topicLabel}
            onOpenMember={onOpenMember}
          />
        )}
        {attendees !== null && attendees.length > 1 && (
          <Suspense fallback={null}>
            <AttendeeRegionsPanel attendees={attendees} />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1 && (
          <Suspense fallback={null}>
            <AttendeeMatchingPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeRegionMatchPanel
              attendees={attendees}
              meetupLocation={meetup.location}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1 && onMessageMember
          && !meetup.sample && !meetup.seed
          && (meetup.member || meetup.rsvpedByMe || meetup.mine) && (
          <Suspense fallback={null}>
            <GreetingStartersPanel
              meetupId={meetup.id}
              meetupTitle={meetup.title}
              meetupTopic={meetup.topic}
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onMessageMember={onMessageMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 0
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeRolesPanel
              attendees={attendees}
              members={members}
              waitlistCount={waitlist.length}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 0
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeActivityPanel
              attendees={attendees}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 0
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeCommentsPanel
              attendees={attendees}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeInterestRankPanel
              attendees={attendees}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeRegionRankPanel attendees={attendees} />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeRegionTrendPanel
              meetupId={meetup.id}
              attendees={attendees}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeInterestTrendPanel
              meetupId={meetup.id}
              attendees={attendees}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeRegionRankTrendPanel
              meetupId={meetup.id}
              attendees={attendees}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeInterestRankTrendPanel
              meetupId={meetup.id}
              attendees={attendees}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 0
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeNewMembersPanel
              attendees={attendees}
              members={members}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeFollowPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeFollowSummaryPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AttendeeFollowTrendPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AfrPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
              onOpenMember={onOpenMember}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AifsPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <ArfsPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AirsPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AirfsPanel
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees !== null && attendees.length > 1
          && !meetup.sample && !meetup.seed && (
          <Suspense fallback={null}>
            <AirrPanel
              eventId={meetup.id}
              attendees={attendees}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              myInterests={myInterests}
              topicLabel={topicLabel}
            />
          </Suspense>
        )}
        {attendees === null ? (
          <p className="feed-empty" role="status">{m.loadingSection}</p>
        ) : attendeeGroups.length === 0 ? (
          <p className="feed-empty">{copy.meetupDetail.attendeesEmpty}</p>
        ) : attendeeGroups.map(({ group, people }) => (
          <div key={group} className="meetup-attendee-group">
            <p className="meetup-label">
              {group === 'host' ? copy.meetupDetail.groupHost
                : group === 'moderator' ? copy.meetupDetail.groupModerator
                  : group === 'going' ? copy.meetupDetail.groupGoing
                    : copy.meetupDetail.groupWaitlisted}
              {' · '}{people.length}
            </p>
            <ul className="meetup-members">
              {people.map((person, index) => (
                <li key={person.userId}>
                  <span className="meetup-member-name">
                    {group === 'waitlisted' && (
                      <span className="meetup-open-badge">{index + 1}</span>
                    )}
                    {person.avatarUrl
                      ? <img src={person.avatarUrl} alt="" loading="lazy" decoding="async" />
                      : <span className="meetup-avatar-fallback">{(person.displayName || '?').slice(0, 1)}</span>}
                    {onOpenMember ? (
                      <button type="button" className="meetup-person-link"
                        aria-label={copy.meetupDetail.viewProfile.replace('{name}', person.displayName || person.username)}
                        onClick={() => onOpenMember(person.userId)}>
                        {person.displayName || person.username}
                      </button>
                    ) : (
                      <span>{person.displayName || person.username}</span>
                    )}
                    {person.username && <small>@{person.username}</small>}
                    {(() => {
                      const myId = (members ?? [])
                        .find((member) => member.mine)?.userId;
                      if (!myId || person.userId === myId
                        || myInterests.length === 0) return null;
                      const theirs = (attendees ?? [])
                        .find((row) => row.userId === person.userId)
                        ?.interests ?? [];
                      const shared = sharedInterestsWithMe(
                        myInterests, theirs);
                      if (shared.length === 0) return null;
                      const shownTopics = shared.slice(0, 3)
                        .map(topicLabel).join(' · ');
                      return (
                        <span className="meetup-open-badge">
                          {copy.batch14Tools.sharedWithMe.replace(
                            '{topics}', shownTopics)}
                          {shared.length > 3 && (
                            <> {copy.batch14Tools.sharedMore.replace(
                              '{count}', String(shared.length - 3))}</>
                          )}
                        </span>
                      );
                    })()}
                    {attendance[person.userId] && (
                      <span className="meetup-open-badge">
                        {attendance[person.userId] === 'no_show'
                          ? copy.trust.markNoShow
                          : copy.trust.markAttended}
                      </span>
                    )}
                  </span>
                  {onMessageMember && canGreetAttendee({
                    sample: meetup.sample,
                    seed: meetup.seed,
                    iAmParticipant: meetup.member || meetup.rsvpedByMe
                      || meetup.mine,
                    group,
                    personUserId: person.userId,
                    myUserId: (members ?? [])
                      .find((member) => member.mine)?.userId ?? null,
                  }) && (
                    <button type="button" className="feed-chip meetup-greet"
                      aria-label={copy.batch7Tools.greetLabel.replace(
                        '{name}', person.displayName || person.username)}
                      onClick={() => onMessageMember(person.userId)}>
                      {copy.batch7Tools.greet}
                    </button>
                  )}
                  {group === 'waitlisted' && isManager && !meetup.past
                    && (meetup.capacity === null || meetup.goingCount < meetup.capacity) && (
                    <button type="button" className="feed-chip is-on"
                      onClick={() => void handlePromote(person.userId)}>
                      {copy.hostTools.promote}
                    </button>
                  )}
                  {group !== 'waitlisted' && meetup.past && isManager && attendanceAvailable && (
                    <span className="meetup-member-actions" role="group" aria-label={copy.trust.attendance}>
                      <button type="button"
                        aria-pressed={attendance[person.userId] === 'attended'}
                        className={attendance[person.userId] === 'attended' ? 'feed-chip is-on' : 'feed-chip'}
                        onClick={() => void handleAttendance(person.userId, 'attended')}>
                        {copy.trust.markAttended}
                      </button>
                      <button type="button"
                        aria-pressed={attendance[person.userId] === 'no_show'}
                        className={attendance[person.userId] === 'no_show' ? 'feed-chip is-on' : 'feed-chip'}
                        onClick={() => void handleAttendance(person.userId, 'no_show')}>
                        {copy.trust.markNoShow}
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {meetup.past && (
        <section className="meetup-section">
          <h3>{m.reviews}</h3>
          {reviewsAvailable && (
            <ReviewPromptPanel
              meetup={meetup}
              attendees={attendees}
              reviews={reviews}
              myUserId={(members ?? [])
                .find((member) => member.mine)?.userId ?? null}
              onPickPhrase={(phrase) => setReviewBody(
                (current) => appendReviewPhrase(current, phrase))}
              onMessageMember={onMessageMember}
            />
          )}
          {!reviewsAvailable ? (
            <p className="feed-empty">{m.reviewsUnavailable}</p>
          ) : reviews === null ? (
            <p className="feed-empty" role="status">{m.loadingSection}</p>
          ) : reviews.length === 0 ? (
            <p className="feed-empty">{m.reviewEmpty}</p>
          ) : (
            <>
              {reviewSummary.average !== null && (
                <div className="meetup-review-summary">
                  <p className="meetup-review-average">
                    <span aria-hidden="true">★</span>{' '}
                    {copy.meetupDetail.reviewAverage
                      .replace('{average}', reviewSummary.average.toFixed(1))
                      .replace('{count}', String(reviewSummary.count))}
                  </p>
                  <ul className="meetup-review-distribution"
                    aria-label={copy.meetupDetail.reviewDistribution}>
                    {reviewSummary.distribution.map((row) => (
                      <li key={row.stars}>
                        <span>{row.stars}★</span>
                        <span className="meetup-review-bar" aria-hidden="true">
                          <span style={{
                            width: reviewSummary.count > 0
                              ? `${(row.count / reviewSummary.count) * 100}%` : '0%',
                          }} />
                        </span>
                        <span>{row.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Suspense fallback={null}>
                <ReviewHighlightsPanel reviews={reviews} />
              </Suspense>
              <Suspense fallback={null}>
                <AttendeeReviewTrustPanel
                  reviews={reviews} attendees={attendees} />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewAuthorsPanel
                  reviews={reviews} onOpenMember={onOpenMember} />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewRatingTrendPanel reviews={reviews} />
              </Suspense>
              <Suspense fallback={null}>
                <AttendeeReviewPanel
                  attendees={attendees}
                  reviews={reviews}
                  onOpenMember={onOpenMember}
                />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewRegionsPanel
                  reviews={reviews}
                  meetupLocation={meetup.location}
                />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewAuthorRankPanel
                  reviews={reviews} onOpenMember={onOpenMember} />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewTrendPanel reviews={reviews} />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewRegionTrendPanel reviews={reviews} />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewFollowSummaryPanel
                  reviews={reviews}
                  myUserId={(members ?? [])
                    .find((member) => member.mine)?.userId ?? null}
                  onOpenMember={onOpenMember}
                />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewInterestSummaryPanel
                  reviews={reviews}
                  topicLabel={topicLabel}
                />
              </Suspense>
              <Suspense fallback={null}>
                <RrrPanel reviews={reviews} />
              </Suspense>
              <Suspense fallback={null}>
                <RirtPanel reviews={reviews} topicLabel={topicLabel} />
              </Suspense>
              <Suspense fallback={null}>
                <RrfsPanel
                  reviews={reviews}
                  myUserId={(members ?? [])
                    .find((member) => member.mine)?.userId ?? null}
                />
              </Suspense>
              <Suspense fallback={null}>
                <RirsPanel
                  reviews={reviews}
                  myUserId={(members ?? [])
                    .find((member) => member.mine)?.userId ?? null}
                  myInterests={myInterests}
                  topicLabel={topicLabel}
                />
              </Suspense>
              <Suspense fallback={null}>
                <RirfPanel
                  reviews={reviews}
                  myUserId={(members ?? [])
                    .find((member) => member.mine)?.userId ?? null}
                  myInterests={myInterests}
                  topicLabel={topicLabel}
                />
              </Suspense>
              <Suspense fallback={null}>
                <RirrPanel
                  reviews={reviews}
                  myUserId={(members ?? [])
                    .find((member) => member.mine)?.userId ?? null}
                  myInterests={myInterests}
                  topicLabel={topicLabel}
                />
              </Suspense>
              <ul className="meetup-reviews">
                {sortedReviews.map((review) => (
                  <li key={review.id}>
                    <p className="meetup-review-head">
                      <strong>{review.displayName || review.username}</strong>
                      <span aria-label={`${m.rating} ${review.rating}`}>{stars(review.rating)}</span>
                      {review.mine && (
                        <span className="meetup-open-badge">{copy.meetupDetail.myReview}</span>
                      )}
                      <span>{formatDateTime(review.createdAt, locale, meetup.timezone)}</span>
                    </p>
                    {review.body && <p>{review.body}</p>}
                  </li>
                ))}
              </ul>
            </>
          )}
          <ReviewPhotosPanel posts={posts} startsAt={meetup.startsAt} />
          {reviewsAvailable && meetup.rsvpedByMe && (
            <div className="meetup-review-form">
              <p className="meetup-field-hint">{copy.meetupDetail.reviewPrompt}</p>
              <div className="meetup-stars" role="radiogroup" aria-label={m.rating}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <button key={value} type="button" role="radio" aria-checked={rating === value}
                    className={value <= rating ? 'is-on' : ''}
                    onClick={() => setRating(value)}>
                    ★
                  </button>
                ))}
              </div>
              <textarea value={reviewBody} rows={3} maxLength={1000}
                placeholder={m.reviewPlaceholder}
                onChange={(e) => setReviewBody(e.target.value)} />
              <button type="button" className="feed-publish" onClick={() => void handleReview()}>
                {m.reviewSubmit}
              </button>
            </div>
          )}
        </section>
      )}

      {meetup.member && (
        <section className="meetup-section">
          <h3>{m.board}</h3>
          <div className="meetup-board-form">
            <textarea value={draft} rows={3} maxLength={5000}
              placeholder={m.boardPlaceholder}
              onChange={(e) => setDraft(e.target.value)} />
            <button type="button" className="feed-publish" disabled={posting || !draft.trim()}
              onClick={() => void handlePost()}>
              {m.boardPost}
            </button>
          </div>
          {postsFailed ? (
            <p className="feed-empty" role="alert">{m.boardError}</p>
          ) : posts === null ? (
            <p className="feed-empty" role="status">{m.loadingSection}</p>
          ) : boardPosts.length === 0 ? (
            <p className="feed-empty">{m.boardEmpty}</p>
          ) : (
            <ul className="meetup-board">
              {boardPosts.map((post) => (
                <li key={post.id}>
                  <p className="meetup-review-head">
                    <strong>{post.displayName || post.username}</strong>
                    <span className="meetup-open-badge">
                      {copy.groupDetail.categories[post.category]}
                    </span>
                    <span>{formatDateTime(post.createdAt, locale, meetup.timezone)}</span>
                    {(post.mine || isManager) && (
                      <button type="button" className="safety-action"
                        onClick={() => void handleDeletePost(post.id)}>
                        {m.deletePost}
                      </button>
                    )}
                  </p>
                  <p>{post.body}</p>
                  {post.photoUrl && (
                    <img className="group-post-photo-img" src={post.photoUrl} alt=""
                      loading="lazy" decoding="async" />
                  )}
                </li>
              ))}
            </ul>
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
                    {person.avatarUrl && <img src={person.avatarUrl} alt="" loading="lazy" decoding="async" />}
                    {person.displayName || person.username}
                    {person.username && <small>@{person.username}</small>}
                    <span className="meetup-open-badge">{roleLabel(person.role)}</span>
                  </span>
                  {meetup.myRole === 'host' && person.role !== 'host' && (
                    <button type="button" className="safety-action"
                      onClick={() => void handleMembership(person.userId, {
                        role: person.role === 'moderator' ? 'member' : 'moderator',
                      })}>
                      {person.role === 'moderator' ? m.removeModerator : m.makeModerator}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
