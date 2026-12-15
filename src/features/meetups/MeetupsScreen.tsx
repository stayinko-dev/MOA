import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  getMeetups, toggleRsvp, createMeetup, requestMembership,
  getCommunityMembers, updateMembership, getCommunityPosts,
  createCommunityPost, deleteCommunityPost, getAttendees,
  getEventReviews, saveEventReview, MEETUP_TOPICS,
  type Meetup, type CommunityMember, type CommunityPost,
  type Attendee, type EventReview,
} from './meetupsApi';
import { ReportDialog } from '../safety/ReportDialog';
import { EmptyState } from '../../components/EmptyState';
import { CommunityInviteButton } from '../social/GrowthPanel';
import { formatDateTime, viewerTimeZone } from '../../lib/datetime';
import { formatPriceKrw, isPaidMeetup } from '../monetization/monetizationApi';
import { TrustPanel } from '../trust/TrustPanel';
import { getAttendance, markAttendance } from '../trust/trustApi';
import type { AttendanceStatus } from '../trust/trust';


export function MeetupsScreen({ focusMeetupId, onOpenGroupChat, onOpenGroup, startCreating = false }: {
  focusMeetupId?: string | null;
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

  // Arriving from Explore search opens that meetup's detail directly.
  useEffect(() => {
    if (focusMeetupId && meetups?.some((x) => x.id === focusMeetupId)) {
      setSelectedId(focusMeetupId);
    }
  }, [focusMeetupId, meetups]);

  const topics = useMemo(() => {
    const set = new Set<string>();
    (meetups ?? []).forEach((x) => { if (x.topic) set.add(x.topic); });
    return [...set];
  }, [meetups]);

  const visible = useMemo(
    () => (meetups ?? []).filter(
      (x) => (topic === 'all' || x.topic === topic)
        && (whenTab === 'past' ? x.past : !x.past),
    ),
    [meetups, topic, whenTab],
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

  function applyRsvp(id: string, going: boolean) {
    setMeetups((prev) => (prev ?? []).map((x) => (
      x.id === id
        ? {
            ...x, rsvpedByMe: going,
            // RSVPing to a public open meetup joins its community first;
            // cancelling the RSVP does not leave the community.
            member: going ? true : x.member,
            goingCount: Math.max(0, x.goingCount + (going ? 1 : -1)),
          }
        : x
    )));
  }

  async function handleToggleRsvp(meetup: Meetup) {
    if (pendingRsvps.current.has(meetup.id)) return;
    const next = !meetup.rsvpedByMe;
    setRsvpError(null);
    applyRsvp(meetup.id, next);
    if (meetup.sample) return;
    pendingRsvps.current.add(meetup.id);
    try {
      await toggleRsvp(meetup, meetup.rsvpedByMe);
    } catch (error) {
      applyRsvp(meetup.id, meetup.rsvpedByMe);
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
          ‹ {copy.feed.back}
        </button>
        <h2 className="meetup-title">{m.createTitle}</h2>
        <p className="feed-composer-subtitle">{m.createSubtitle}</p>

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
          ‹ {copy.feed.back}
        </button>
        {selected.coverUrl && (
          <img className="meetup-cover" src={selected.coverUrl} alt="" />
        )}
        <p className="meetup-label">
          {topicLabel(selected.topic)} · {selected.communityName}
          {!selected.member && !selected.sample && selected.joinPolicy === 'open' && <> · {m.openBadge}</>}
          {!selected.member && !selected.sample && selected.joinPolicy === 'approval' && <> · {m.approvalBadge}</>}
          {selected.seriesId && <> · {copy.groups.seriesBadge}</>}
          {selected.sample && <> · {copy.feed.sampleBadge}</>}
        </p>
        <h2 className="meetup-title">{selected.title}</h2>
        <dl className="profile-facts meetup-facts">
          <div><dt>{m.when}</dt><dd>{formatDateTime(selected.startsAt, locale, selected.timezone)}</dd></div>
          {selected.location && (
            <div><dt>{m.where}</dt><dd>{selected.location}</dd></div>
          )}
          <div><dt>{m.seatsLabel}</dt><dd>{seatsLabel(selected)}</dd></div>
          <div><dt>{m.fieldPrice}</dt><dd>{isPaidMeetup(selected.priceKrw) ? formatPriceKrw(selected.priceKrw, locale) : m.priceFree}</dd></div>
        </dl>
        {selected.description && <p className="profile-bio">{selected.description}</p>}
        {!selected.past && <p className="meetup-join-note">{copy.trust.cancelPolicy}</p>}
        {isPaidMeetup(selected.priceKrw) && (
          <p className="meetup-join-note">{copy.trust.refundPolicy}</p>
        )}
        {!selected.sample && selected.hostId && (
          <TrustPanel userId={selected.hostId} title={copy.trust.hostTitle} />
        )}
        {isPaidMeetup(selected.priceKrw) && !selected.rsvpedByMe && (
          <p className="meetup-join-note">{m.pricePaidNote}</p>
        )}
        {selected.sample && <p className="feed-sample-note">{m.sampleNote}</p>}
        {!selected.member && !selected.sample && !selected.rsvpedByMe && selected.joinPolicy === 'open' && (
          <p className="meetup-join-note">{m.joinNote}</p>
        )}
        {joinNote && <p className="meetup-join-note" role="status">{joinNote}</p>}
        {rsvpError && <p className="feed-compose-error" role="alert">{rsvpError}</p>}
        {selected.past ? (
          selected.rsvpedByMe && <p className="meetup-join-note">{m.attended}</p>
        ) : !selected.member && !selected.sample && selected.joinPolicy === 'approval' ? (
          <button type="button" className="feed-publish"
            disabled={selected.myStatus === 'pending'}
            onClick={() => void handleRequestJoin(selected)}>
            {selected.myStatus === 'pending'
              ? m.requestPending
              : selected.myStatus === 'rejected'
                ? m.requestJoin
                : m.requestJoin}
          </button>
        ) : (
          <button type="button" className="feed-publish"
            disabled={!selected.rsvpedByMe && full}
            onClick={() => void handleToggleRsvp(selected)}>
            {selected.rsvpedByMe
              ? m.cancelRsvp
              : full
                ? m.full
                : !selected.member && !selected.sample
                  ? m.joinAndRsvp
                  : m.rsvp}
          </button>
        )}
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
              communityId={selected.communityId}
              communityName={selected.communityName}
            />
          </div>
        )}
        {!selected.sample && (
          <MeetupCommunitySections meetup={selected} />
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
                {' · '}{isPaidMeetup(x.priceKrw) ? formatPriceKrw(x.priceKrw, locale) : m.priceFree}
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
 * Members (with host approval / moderator controls), community board,
 * attendees, and past-meetup reviews. Facebook group/event flow: the
 * group lives under the event, managers moderate from the member list.
 * Sections load independently so one failure does not blank the detail.
 */
function MeetupCommunitySections({ meetup }: { meetup: Meetup }) {
  const { copy, locale } = useLocale();
  const m = copy.meetups;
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
  }, [loadMembers, loadPosts, meetup.id, meetup.member, meetup.past]);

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

  const pending = (members ?? []).filter((x) => x.status === 'pending');
  const active = (members ?? []).filter((x) => x.status === 'active');
  const roleLabel = (role: CommunityMember['role']) =>
    role === 'host' ? m.roleHost : role === 'moderator' ? m.roleModerator : m.roleMember;
  const stars = (value: number) => '★'.repeat(value) + '☆'.repeat(5 - value);

  return (
    <div className="meetup-sections">
      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {attendees && attendees.length > 0 && (
        <section className="meetup-section">
          <h3>{m.attendees} · {attendees.length}</h3>
          {meetup.past && isManager && (
            <p className="meetup-field-hint">
              {attendanceAvailable ? copy.trust.attendanceHint : copy.trust.attendanceUnavailable}
            </p>
          )}
          <ul className={meetup.past && isManager ? 'meetup-members' : 'meetup-people'}>
            {attendees.map((person) => (
              <li key={person.userId}>
                <span className="meetup-member-name">
                  {person.avatarUrl
                    ? <img src={person.avatarUrl} alt="" />
                    : <span className="meetup-avatar-fallback">{(person.displayName || '?').slice(0, 1)}</span>}
                  <span>{person.displayName || person.username}</span>
                  {attendance[person.userId] && (
                    <span className="meetup-open-badge">
                      {attendance[person.userId] === 'no_show'
                        ? copy.trust.markNoShow
                        : copy.trust.markAttended}
                    </span>
                  )}
                </span>
                {meetup.past && isManager && attendanceAvailable && (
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
        </section>
      )}

      {meetup.past && (
        <section className="meetup-section">
          <h3>{m.reviews}</h3>
          {!reviewsAvailable ? (
            <p className="feed-empty">{m.reviewsUnavailable}</p>
          ) : reviews === null ? (
            <p className="feed-empty" role="status">{m.loadingSection}</p>
          ) : reviews.length === 0 ? (
            <p className="feed-empty">{m.reviewEmpty}</p>
          ) : (
            <ul className="meetup-reviews">
              {reviews.map((review) => (
                <li key={review.id}>
                  <p className="meetup-review-head">
                    <strong>{review.displayName || review.username}</strong>
                    <span aria-label={`${m.rating} ${review.rating}`}>{stars(review.rating)}</span>
                  </p>
                  {review.body && <p>{review.body}</p>}
                </li>
              ))}
            </ul>
          )}
          {reviewsAvailable && meetup.rsvpedByMe && (
            <div className="meetup-review-form">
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
          ) : posts.length === 0 ? (
            <p className="feed-empty">{m.boardEmpty}</p>
          ) : (
            <ul className="meetup-board">
              {posts.map((post) => (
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
