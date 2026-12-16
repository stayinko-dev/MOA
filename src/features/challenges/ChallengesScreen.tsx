import { formatDay } from '../../lib/datetime';
import {
  challengeDaysLeft, isChallengeClosingSoon, sortChallengesBySignal,
  type ChallengeSortMode,
} from '../batch/batch3Tools';
import { ChallengeSignalPicks } from '../batch/Batch3Panels';
import { HallOfFamePanel } from '../batch/Batch10Panels';
import { StreakCalendarPanel } from '../batch/Batch12Panels';
import { ChallengePhotoFilterPanel } from '../batch/Batch40Panels';
import { ChallengeOpsStatsPanel } from '../batch/Batch15Panels';
import { ChallengeInvitePanel } from '../batch/Batch17Panels';
import { ChallengeProjectionPanel } from '../batch/Batch18Panels';
import { StreakRestPanel } from '../batch/Batch29Panels';
import { TeamBattlePanel } from '../batch/Batch32Panels';
import { ChallengeSeasonPanel } from '../batch/Batch34Panels';
import { CelebrationSharePanel } from '../batch/Batch37Panels';
import { ChallengeCategoryStatsPanel } from '../batch/Batch20Panels';
import { ChallengeRetryPanel } from '../batch/Batch42Panels';
const CheerSummaryPanel = lazy(() => import('../batch/Batch46Panels')
  .then((m) => ({ default: m.CheerSummaryPanel })));
const CheerPhraseChips = lazy(() => import('../batch/Batch46Panels')
  .then((m) => ({ default: m.CheerPhraseChips })));
const ChallengeGoalHelperPanel = lazy(
  () => import('../batch/Batch48Panels')
    .then((m) => ({ default: m.ChallengeGoalHelperPanel })));
// Batch unit 52: calendar pace loads with the streak calendar.
const CalendarPacePanel = lazy(
  () => import('../batch/Batch52Panels')
    .then((m) => ({ default: m.CalendarPacePanel })));

// Batch unit 53: participant cheers load with the check-in feed.
const ParticipantCheersPanel = lazy(
  () => import('../batch/Batch53Panels')
    .then((m) => ({ default: m.ParticipantCheersPanel })));

// Batch unit 54: completion forecast loads with the pace panel.
const CompletionForecastPanel = lazy(
  () => import('../batch/Batch54Panels')
    .then((m) => ({ default: m.CompletionForecastPanel })));

// Batch unit 56: ranking boost loads with the ranking.
const ChallengeRankingBoostPanel = lazy(
  () => import('../batch/Batch56Panels')
    .then((m) => ({ default: m.ChallengeRankingBoostPanel })));

// Batch unit 57: check-in weekday pattern under the forecast.
const WeekdayPatternPanel = lazy(
  () => import('../batch/Batch57Panels')
    .then((m) => ({ default: m.WeekdayPatternPanel })));

// Batch unit 58: participant activity under the ranking boost.
const ParticipantActivityPanel = lazy(
  () => import('../batch/Batch58Panels')
    .then((m) => ({ default: m.ParticipantActivityPanel })));
// Batch unit 59: photo highlights above the photo feed.
const PhotoHighlightsPanel = lazy(
  () => import('../batch/Batch59Panels')
    .then((m) => ({ default: m.PhotoHighlightsPanel })));
// Batch unit 60: my challenge record under the weekday pattern.
const MyChallengeRecordPanel = lazy(
  () => import('../batch/Batch60Panels')
    .then((m) => ({ default: m.MyChallengeRecordPanel })));

// Batch unit 61: cheer highlights above the cheer summary.
const CheerHighlightsPanel = lazy(
  () => import('../batch/Batch61Panels')
    .then((m) => ({ default: m.CheerHighlightsPanel })));
// Batch unit 62: participant regions under the ranking.
const ParticipantRegionsPanel = lazy(
  () => import('../batch/Batch62Panels')
    .then((m) => ({ default: m.ParticipantRegionsPanel })));
// Batch unit 63: check-in time pattern under participant regions.
const CheckinTimePatternPanel = lazy(
  () => import('../batch/Batch63Panels')
    .then((m) => ({ default: m.CheckinTimePatternPanel })));
// Batch unit 64: photo check-in time under check-in time.
const PhotoCheckinTimePanel = lazy(
  () => import('../batch/Batch64Panels')
    .then((m) => ({ default: m.PhotoCheckinTimePanel })));
// Batch unit 65: participant interests under participant regions.
const ParticipantInterestsPanel = lazy(
  () => import('../batch/Batch65Panels')
    .then((m) => ({ default: m.ParticipantInterestsPanel })));
// Batch unit 66: streak highlights under participant interests.
const StreakHighlightsPanel = lazy(
  () => import('../batch/Batch66Panels')
    .then((m) => ({ default: m.StreakHighlightsPanel })));
// Batch unit 67: participant follow picks under streaks.
const ParticipantFollowPanel = lazy(
  () => import('../batch/Batch67Panels')
    .then((m) => ({ default: m.ParticipantFollowPanel })));
// Batch unit 68: check-in text highlights above cheer highlights.
const CheckinTextPanel = lazy(
  () => import('../batch/Batch68Panels')
    .then((m) => ({ default: m.CheckinTextPanel })));
// Batch unit 69: check-in photo authors under text highlights.
const CheckinPhotoAuthorsPanel = lazy(
  () => import('../batch/Batch69Panels')
    .then((m) => ({ default: m.CheckinPhotoAuthorsPanel })));
// Batch unit 70: participant activity ranking under activity.
const ParticipantActivityRankPanel = lazy(
  () => import('../batch/Batch70Panels')
    .then((m) => ({ default: m.ParticipantActivityRankPanel })));
// Batch unit 71: check-in weekly trend under activity ranking.
const CheckinWeeklyTrendPanel = lazy(
  () => import('../batch/Batch71Panels')
    .then((m) => ({ default: m.CheckinWeeklyTrendPanel })));
// Batch unit 72: participant region ranking under weekly trend.
const ParticipantRegionRankPanel = lazy(
  () => import('../batch/Batch72Panels')
    .then((m) => ({ default: m.ParticipantRegionRankPanel })));
// Batch unit 73: check-in photo trend under photo authors.
const CheckinPhotoTrendPanel = lazy(
  () => import('../batch/Batch73Panels')
    .then((m) => ({ default: m.CheckinPhotoTrendPanel })));
// Batch unit 74: participant interest ranking under interests.
const ParticipantInterestRankPanel = lazy(
  () => import('../batch/Batch74Panels')
    .then((m) => ({ default: m.ParticipantInterestRankPanel })));
// Batch unit 75: check-in text trend under photo trend.
const CheckinTextTrendPanel = lazy(
  () => import('../batch/Batch75Panels')
    .then((m) => ({ default: m.CheckinTextTrendPanel })));
// Batch unit 76: participant follow summary under follow picks.
const ParticipantFollowSummaryPanel = lazy(
  () => import('../batch/Batch76Panels')
    .then((m) => ({ default: m.ParticipantFollowSummaryPanel })));
// Batch unit 77: cheer trend under participant cheers.
const CheerTrendPanel = lazy(
  () => import('../batch/Batch77Panels')
    .then((m) => ({ default: m.CheerTrendPanel })));
// Batch unit 78: participant region trend under region ranking.
const ParticipantRegionTrendPanel = lazy(
  () => import('../batch/Batch78Panels')
    .then((m) => ({ default: m.ParticipantRegionTrendPanel })));
// Batch unit 79: participant interest trend under region trend.
const ParticipantInterestTrendPanel = lazy(
  () => import('../batch/Batch79Panels')
    .then((m) => ({ default: m.ParticipantInterestTrendPanel })));
// Batch unit 80: participant follow trend under interest trend.
const ParticipantFollowTrendPanel = lazy(
  () => import('../batch/Batch80Panels')
    .then((m) => ({ default: m.ParticipantFollowTrendPanel })));
// Batch unit 81: check-in weekly ranking under weekly trend.
const CheckinWeeklyRankPanel = lazy(
  () => import('../batch/Batch81Panels')
    .then((m) => ({ default: m.CheckinWeeklyRankPanel })));
// Batch unit 82: participant region rank trend under region trend.
const ParticipantRegionRankTrendPanel = lazy(
  () => import('../batch/Batch82Panels')
    .then((m) => ({ default: m.ParticipantRegionRankTrendPanel })));
// Batch unit 83: cheer ranking under cheer trend.
const CheerRankPanel = lazy(
  () => import('../batch/Batch83Panels')
    .then((m) => ({ default: m.CheerRankPanel })));
// Batch unit 84: participant interest rank trend under trend.
const ParticipantInterestRankTrendPanel = lazy(
  () => import('../batch/Batch84Panels')
    .then((m) => ({ default: m.ParticipantInterestRankTrendPanel })));
// Batch unit 85: check-in photo ranking under photo trend.
const CheckinPhotoRankPanel = lazy(
  () => import('../batch/Batch85Panels')
    .then((m) => ({ default: m.CheckinPhotoRankPanel })));
// Batch unit 86: participant follow ranking under follow trend.
const PfrPanel = lazy(
  () => import('../batch/Batch86Panels')
    .then((m) => ({ default: m.PfrPanel })));
// Batch unit 88: cheers received rank trend under cheer rank.
const CrrtPanel = lazy(
  () => import('../batch/Batch88Panels')
    .then((m) => ({ default: m.CrrtPanel })));
// Batch unit 89: participant region follow under follow ranking.
const PrfsPanel = lazy(
  () => import('../batch/Batch89Panels')
    .then((m) => ({ default: m.PrfsPanel })));
// Batch unit 90: participant interest follow under region follow.
const PifsPanel = lazy(
  () => import('../batch/Batch90Panels')
    .then((m) => ({ default: m.PifsPanel })));
// Batch unit 91: photo rank trend under photo ranking.
const CprtPanel = lazy(
  () => import('../batch/Batch91Panels')
    .then((m) => ({ default: m.CprtPanel })));
// Batch unit 92: participant region rank follow under interest follow.
const PrrfPanel = lazy(
  () => import('../batch/Batch92Panels')
    .then((m) => ({ default: m.PrrfPanel })));
// Batch unit 93: participant interest x region under it.
const PirsPanel = lazy(
  () => import('../batch/Batch93Panels')
    .then((m) => ({ default: m.PirsPanel })));
// Batch unit 94: cheer-photo under cheers-received trend.
const CcpsPanel = lazy(
  () => import('../batch/Batch94Panels')
    .then((m) => ({ default: m.CcpsPanel })));
// Batch unit 95: participant interest-region follow tiers under interest-region.
const PirfsPanel = lazy(
  () => import('../batch/Batch95Panels')
    .then((m) => ({ default: m.PirfsPanel })));
// Batch unit 96: cheer photo trend under cheer-photo.
const CcptPanel = lazy(
  () => import('../batch/Batch96Panels')
    .then((m) => ({ default: m.CcptPanel })));
// Batch unit 97: participant interest-region ranking under follow tiers.
const PirrPanel = lazy(
  () => import('../batch/Batch97Panels')
    .then((m) => ({ default: m.PirrPanel })));
// Batch unit 98: cheer photo ranking under cheer photo trend.
const CcprPanel = lazy(
  () => import('../batch/Batch98Panels')
    .then((m) => ({ default: m.CcprPanel })));
import {
  Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import { useLocale } from '../../i18n/locale';
import { ReportDialog, type ReportTarget } from '../safety/ReportDialog';
import { EmptyState } from '../../components/EmptyState';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import {
  CHALLENGE_TOPICS, createChallenge, createCheckin, deleteCheckin,
  getChallenges, getCheckins, joinChallenge, leaveChallenge, localDateString,
  type Challenge, type ChallengeAnnouncement, type ChallengeCheckin,
} from './challengesApi';
import {
  createChallengeAnnouncement, deleteChallengeAnnouncement, duplicateChallenge,
  getChallengeAnnouncements, getParticipantProgress, reviewCheckin,
  summarizeChallengeResult, type ParticipantProgress,
} from './challengeTools';
import { shareLink } from '../social/socialApi';
import {
  challengeTimeline, createCheerComment, deleteCheerComment,
  getCheerComments, myRank, photoCheckins, rankParticipants,
  type CheerComment,
} from './challengeDetail';

/**
 * Challenges unit: list, create, detail, join/leave, daily check-in
 * feed, progress and streak — the habit-challenge pattern members know
 * from Instagram/Facebook groups. Until the challenges migration is
 * applied the screen shows an honest pending note, never fake data.
 */
/**
 * Full-screen check-in photo viewer: swipe or arrow buttons/keys to
 * move, Escape or the close button to leave, focus trapped while open.
 * Same pattern as the feed media viewer; pinch zoom stays native.
 */
function ChallengePhotoViewer({ photos, index, copy, formatDate, onStep, onClose }: {
  photos: ChallengeCheckin[];
  index: number;
  copy: ReturnType<typeof useLocale>['copy']['challengeDetail'];
  formatDate: (value: string) => string;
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
  if (!current?.photoUrl) return null;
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
        <img className="media-viewer-image" src={current.photoUrl}
          alt={copy.photoAlt.replace('{name}', current.displayName)}
          draggable={false} decoding="async" />
        <p className="challenge-photo-viewer-caption">
          {current.displayName} · {formatDate(current.checkinDate)}
          {current.body && <> · {current.body}</>}
        </p>
        <button type="button" className="media-viewer-close"
          aria-label={copy.viewerClose} onClick={onClose}>
          ×
        </button>
        {photos.length > 1 && (
          <>
            <button type="button" className="media-viewer-nav is-prev"
              aria-label={copy.viewerPrev} onClick={() => onStep(-1)}>
              ‹
            </button>
            <button type="button" className="media-viewer-nav is-next"
              aria-label={copy.viewerNext} onClick={() => onStep(1)}>
              ›
            </button>
            <span className="media-viewer-count" aria-live="polite">
              {copy.viewerCount
                .replace('{current}', String(index + 1))
                .replace('{total}', String(photos.length))}
            </span>
          </>
        )}
      </section>
    </div>
  );
}

export function ChallengesScreen({ focusChallengeId, startCreating = false }: { focusChallengeId?: string | null; startCreating?: boolean }) {
  const { copy, locale } = useLocale();
  const c = copy.challenges;
  const t = copy.challengeTools;
  const d = copy.challengeDetail;
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [migrationPending, setMigrationPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(startCreating);
  const [checkins, setCheckins] = useState<ChallengeCheckin[] | null>(null);
  const [checkinsFailed, setCheckinsFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [announcements, setAnnouncements] = useState<ChallengeAnnouncement[]>([]);
  const [announcementsPending, setAnnouncementsPending] = useState(false);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [progress, setProgress] = useState<ParticipantProgress[] | null>(null);
  const [hostNote, setHostNote] = useState<string | null>(null);
  const [cheers, setCheers] = useState<Record<string, CheerComment[]>>({});
  const [cheersPending, setCheersPending] = useState(false);
  const [cheerDrafts, setCheerDrafts] = useState<Record<string, string>>({});
  const [photoViewerIndex, setPhotoViewerIndex] = useState<number | null>(null);
  const [viewerPhotos, setViewerPhotos] = useState<ChallengeCheckin[]>([]);
  const [sortMode, setSortMode] = useState<ChallengeSortMode>('default');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [topic, setTopic] = useState<string>(CHALLENGE_TOPICS[0]);
  const [dailyGoal, setDailyGoal] = useState('');
  const [startsOn, setStartsOn] = useState(localDateString());
  const [endsOn, setEndsOn] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 13);
    return localDateString(d);
  });
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);

  const [checkinBody, setCheckinBody] = useState('');
  const [checkinPhoto, setCheckinPhoto] = useState<File | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await getChallenges();
      setChallenges(result.challenges);
      setMigrationPending(result.migrationPending);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (focusChallengeId) setSelectedId(focusChallengeId);
  }, [focusChallengeId]);

  const selected = challenges?.find((item) => item.id === selectedId) ?? null;
  const today = localDateString();
  const visibleChallenges = useMemo(
    () => sortChallengesBySignal(challenges ?? [], sortMode, today),
    [challenges, sortMode, today],
  );

  const loadCheckins = useCallback(async (challengeId: string) => {
    setCheckins(null); setCheckinsFailed(false);
    try {
      setCheckins(await getCheckins(challengeId));
    } catch {
      setCheckinsFailed(true);
    }
  }, []);

  useEffect(() => {
    if (selectedId) void loadCheckins(selectedId);
  }, [selectedId, loadCheckins]);

  const loadTools = useCallback(async (challenge: Challenge) => {
    try {
      const result = await getChallengeAnnouncements(challenge.id);
      setAnnouncements(result.announcements);
      setAnnouncementsPending(result.migrationPending);
    } catch {
      setAnnouncements([]);
    }
    try {
      setProgress(await getParticipantProgress(challenge));
    } catch {
      setProgress(null);
    }
  }, []);

  const loadCheers = useCallback(async (challengeId: string) => {
    try {
      const result = await getCheerComments(challengeId);
      setCheers(result.byCheckin);
      setCheersPending(result.migrationPending);
    } catch {
      // Cheer comments are an enhancement layer: a read failure keeps
      // the check-in feed usable and hides the forms as unavailable.
      setCheers({});
      setCheersPending(true);
    }
  }, []);

  useEffect(() => {
    setHostNote(null);
    setAnnouncementDraft('');
    setProgress(null);
    setCheers({});
    setCheersPending(false);
    setCheerDrafts({});
    setPhotoViewerIndex(null);
    setViewerPhotos([]);
    if (selectedId) void loadCheers(selectedId);
    if (selected) void loadTools(selected);
    // Reload when the open challenge changes; loadTools is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;
  const formatDate = (value: string) => formatDay(value, locale);
  const phaseLabel = (challenge: Challenge) =>
    challenge.phase === 'upcoming' ? c.phaseUpcoming
      : challenge.phase === 'active' ? c.phaseActive : c.phaseEnded;

  function pickCover(file: File | null) {
    setCover(file);
    setCoverPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return file ? URL.createObjectURL(file) : null;
    });
  }

  async function handleCreate() {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      const id = await createChallenge({
        title, description, topic, dailyGoal, startsOn, endsOn, cover,
      });
      setCreating(false);
      setTitle(''); setDescription(''); setDailyGoal(''); pickCover(null);
      await load();
      setSelectedId(id);
    } catch {
      setActionError(c.createError);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinToggle(challenge: Challenge) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      if (challenge.joined) await leaveChallenge(challenge.id);
      else await joinChallenge(challenge.id);
      await load();
    } catch {
      setActionError(c.joinError);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckin(challenge: Challenge) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      await createCheckin({ challengeId: challenge.id, body: checkinBody, photo: checkinPhoto });
      setCheckinBody(''); setCheckinPhoto(null);
      await Promise.all([load(), loadCheckins(challenge.id)]);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'already-checked-in'
          ? c.alreadyCheckedIn : c.checkinError,
      );
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCheckin(checkin: ChallengeCheckin) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      await deleteCheckin(checkin.id);
      await Promise.all([load(), loadCheckins(checkin.challengeId), loadCheers(checkin.challengeId)]);
    } catch {
      setActionError(c.checkinError);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheer(challenge: Challenge, checkin: ChallengeCheckin) {
    const body = (cheerDrafts[checkin.id] ?? '').trim();
    if (busy || !body) return;
    setBusy(true); setActionError(null);
    try {
      await createCheerComment({
        challengeId: challenge.id, checkinId: checkin.id, body,
      });
      setCheerDrafts((prev) => ({ ...prev, [checkin.id]: '' }));
      await loadCheers(challenge.id);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'challenge-detail-unavailable'
          ? d.cheerUnavailable : d.cheerError,
      );
      if (error instanceof Error && error.message === 'challenge-detail-unavailable') {
        setCheersPending(true);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteCheer(challenge: Challenge, comment: CheerComment) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      await deleteCheerComment(comment.id);
      await loadCheers(challenge.id);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'challenge-detail-unavailable'
          ? d.cheerUnavailable : d.cheerDeleteError,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleAnnouncement(challenge: Challenge) {
    if (busy || !announcementDraft.trim()) return;
    setBusy(true); setActionError(null); setHostNote(null);
    try {
      await createChallengeAnnouncement(challenge.id, announcementDraft);
      setAnnouncementDraft('');
      await loadTools(challenge);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'challenge-tools-unavailable'
          ? t.announcementUnavailable : t.announcementError,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAnnouncement(challenge: Challenge, id: string) {
    if (busy) return;
    setBusy(true); setActionError(null);
    try {
      await deleteChallengeAnnouncement(id);
      await loadTools(challenge);
    } catch {
      setActionError(t.announcementError);
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(
    challenge: Challenge, checkin: ChallengeCheckin,
    status: 'approved' | 'rejected',
  ) {
    if (busy) return;
    setBusy(true); setActionError(null); setHostNote(null);
    try {
      await reviewCheckin(checkin.id, status);
      await Promise.all([load(), loadCheckins(challenge.id), loadTools(challenge)]);
    } catch (error) {
      setActionError(
        error instanceof Error && error.message === 'challenge-tools-unavailable'
          ? t.reviewUnavailable : t.reviewError,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDuplicate(challenge: Challenge) {
    if (busy) return;
    setBusy(true); setActionError(null); setHostNote(null);
    try {
      const id = await duplicateChallenge(challenge);
      await load();
      setSelectedId(id);
      setHostNote(t.duplicated);
    } catch {
      setActionError(t.duplicateError);
    } finally {
      setBusy(false);
    }
  }

  async function handleShareResult(challenge: Challenge) {
    const summary = summarizeChallengeResult(progress ?? []);
    const fill = (template: string) => template
      .replace('{title}', challenge.title)
      .replace('{participants}', String(summary.participantCount))
      .replace('{completers}', String(summary.completerCount))
      .replace('{rate}', String(summary.completionRate))
      .replace('{checkins}', String(summary.totalCheckins));
    setActionError(null); setHostNote(null);
    try {
      const url = `${window.location.origin}${window.location.pathname}`;
      const how = await shareLink({
        title: copy.brand, text: fill(t.resultShareText), url,
      });
      if (how === 'copied') setHostNote(t.resultCopied);
    } catch {
      setActionError(t.resultShareError);
    }
  }

  if (creating) {
    return (
      <section className="challenges-screen">
        <button type="button" className="feed-back" onClick={() => setCreating(false)}>
          <span aria-hidden="true">‹</span> {c.back}
        </button>
        <p className="meetup-label">{c.eyebrow}</p>
        <h2 className="meetup-title">{c.createTitle}</h2>
        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
        <label className="profile-field">
          <span>{c.fieldTitle}</span>
          <input value={title} maxLength={100} placeholder={c.fieldTitlePlaceholder}
            onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="profile-field">
          <span>{c.fieldDescription}</span>
          <textarea value={description} maxLength={2000} rows={3}
            placeholder={c.fieldDescriptionPlaceholder}
            onChange={(e) => setDescription(e.target.value)} />
        </label>
        <div className="profile-field">
          <span>{c.fieldTopic}</span>
          <div className="feed-chips" role="group" aria-label={c.fieldTopic}>
            {CHALLENGE_TOPICS.map((t) => (
              <button key={t} type="button" aria-pressed={topic === t}
                className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setTopic(t)}>
                {topicLabel(t)}
              </button>
            ))}
          </div>
        </div>
        <label className="profile-field">
          <span>{c.fieldDailyGoal}</span>
          <input value={dailyGoal} maxLength={200} placeholder={c.fieldDailyGoalPlaceholder}
            onChange={(e) => setDailyGoal(e.target.value)} />
        </label>
        <div className="challenge-date-row">
          <label className="profile-field">
            <span>{c.fieldStarts}</span>
            <input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} />
          </label>
          <label className="profile-field">
            <span>{c.fieldEnds}</span>
            <input type="date" value={endsOn} min={startsOn}
              onChange={(e) => setEndsOn(e.target.value)} />
          </label>
        </div>
        <Suspense fallback={null}>
          <ChallengeGoalHelperPanel
            startsOn={startsOn}
            endsOn={endsOn}
            dailyGoal={dailyGoal}
            onPickEndsOn={setEndsOn}
          />
        </Suspense>
        <label className="profile-field">
          <span>{c.fieldCover}</span>
          <input type="file" accept="image/*"
            onChange={(e) => pickCover(e.target.files?.[0] ?? null)} />
        </label>
        <p className="meetup-field-hint">{c.coverHint}</p>
        {coverPreview && <img className="meetup-cover-preview" src={coverPreview} alt="" decoding="async" />}
        <button type="button" className="feed-publish" disabled={busy
          || title.trim().length < 2 || dailyGoal.trim().length < 2 || endsOn < startsOn}
          onClick={() => void handleCreate()}>
          {busy ? c.publishing : c.publish}
        </button>
        <button type="button" className="profile-logout" onClick={() => setCreating(false)}>
          {c.cancel}
        </button>
      </section>
    );
  }

  if (selected) {
    const canCheckin = selected.joined && selected.phase === 'active' && !selected.checkedInToday;
    const timeline = challengeTimeline(selected.startsOn, selected.endsOn);
    const ranked = progress ? rankParticipants(progress) : [];
    const mineRank = progress ? myRank(progress) : null;
    const photos = checkins ? photoCheckins(checkins) : [];
    const timelineText = timeline.phase === 'upcoming'
      ? (timeline.startsInDays === 1
        ? d.startsTomorrow
        : d.startsIn.replace('{count}', String(timeline.startsInDays)))
      : timeline.phase === 'ended'
        ? (timeline.endedDaysAgo === 1
          ? d.endedYesterday
          : d.endedAgo.replace('{count}', String(timeline.endedDaysAgo)))
        : `${d.dayOf
          .replace('{day}', String(timeline.dayNumber))
          .replace('{total}', String(timeline.totalDays))} · ${
          timeline.remainingDays === 1
            ? d.lastDay
            : d.daysLeft.replace('{count}', String(timeline.remainingDays))}`;
    return (
      <section className="challenges-screen">
        <button type="button" className="feed-back" onClick={() => setSelectedId(null)}>
          <span aria-hidden="true">‹</span> {c.back}
        </button>
        {selected.coverUrl && (
          <img className="meetup-detail-cover" src={selected.coverUrl} alt="" loading="lazy" decoding="async" />
        )}
        <p className="meetup-label">
          {topicLabel(selected.topic)} · {phaseLabel(selected)}
          {selected.seed && <> · {copy.feed.sampleBadge}</>}
        </p>
        <h2 className="meetup-title">{selected.title}</h2>
        {selected.description && <p className="challenge-description">{selected.description}</p>}
        <dl className="challenge-detail-info">
          <div>
            <dt>{d.periodLabel}</dt>
            <dd>
              {c.dateRange
                .replace('{start}', formatDate(selected.startsOn))
                .replace('{end}', formatDate(selected.endsOn))}
              <span>{c.days.replace('{count}', String(selected.totalDays))}</span>
            </dd>
          </div>
          <div>
            <dt>{d.goalLabel}</dt>
            <dd>{selected.dailyGoal}</dd>
          </div>
          <div>
            <dt>{d.participantsLabel}</dt>
            <dd>{c.participants.replace('{count}', String(selected.participantCount))}</dd>
          </div>
          <div>
            <dt>{d.statusLabel}</dt>
            <dd>{timelineText}</dd>
          </div>
          {selected.joined && selected.phase === 'active' && (
            <div>
              <dt>{d.todayStatusLabel}</dt>
              <dd>{selected.checkedInToday ? d.checkedIn : d.notCheckedIn}</dd>
            </div>
          )}
          {selected.joined && mineRank !== null && (
            <div>
              <dt>{d.rankingTitle}</dt>
              <dd>{d.myRank.replace('{rank}', String(mineRank))}</dd>
            </div>
          )}
        </dl>
        <div className="challenge-progress-bar challenge-period-bar"
          role="progressbar" aria-label={d.periodLabel}
          aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={timeline.periodProgress}>
          <span style={{ width: `${timeline.periodProgress}%` }} />
        </div>
        <ChallengeProjectionPanel challenge={selected} />
        <ChallengeInvitePanel
          challenge={selected}
          dateRangeText={c.dateRange
            .replace('{start}', formatDate(selected.startsOn))
            .replace('{end}', formatDate(selected.endsOn))}
        />

        {announcements.length > 0 && (
          <section className="challenge-announcements" aria-label={t.announcement}>
            <h3>{t.announcement}</h3>
            <ul>
              {announcements.map((announcement) => (
                <li key={announcement.id}>
                  <p>{announcement.body}</p>
                  <span>{formatDate(announcement.createdAt.slice(0, 10))}</span>
                  {selected.mine && (
                    <button type="button" className="safety-action" disabled={busy}
                      onClick={() => void handleDeleteAnnouncement(selected, announcement.id)}>
                      {t.announcementDelete}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {hostNote && <p className="meetup-join-note" role="status">{hostNote}</p>}

        {selected.phase === 'ended' && progress !== null && (
          <section className="challenge-result" aria-label={t.resultTitle}>
            <h3>{t.resultTitle}</h3>
            <p>
              {(() => {
                const summary = summarizeChallengeResult(progress);
                return t.resultSummary
                  .replace('{participants}', String(summary.participantCount))
                  .replace('{completers}', String(summary.completerCount))
                  .replace('{rate}', String(summary.completionRate))
                  .replace('{checkins}', String(summary.totalCheckins));
              })()}
            </p>
            <button type="button" className="feed-publish" disabled={busy}
              onClick={() => void handleShareResult(selected)}>
              {t.resultShare}
            </button>
          </section>
        )}

        <ChallengeRetryPanel
          challenge={selected}
          challenges={challenges}
          formatDate={formatDate}
          onOpenChallenge={(id) => setSelectedId(id)}
          onDuplicate={() => void handleDuplicate(selected)}
          duplicateBusy={busy}
        />

        {selected.mine && (
          <section className="challenge-host-tools" aria-label={t.title}>
            <h3>{t.title}</h3>
            {announcementsPending ? (
              <p className="meetup-join-note">{t.announcementUnavailable}</p>
            ) : (
              <>
                <textarea value={announcementDraft} rows={3} maxLength={2000}
                  placeholder={t.announcementPlaceholder}
                  aria-label={t.announcement}
                  onChange={(e) => setAnnouncementDraft(e.target.value)} />
                <button type="button" className="feed-publish"
                  disabled={busy || !announcementDraft.trim()}
                  onClick={() => void handleAnnouncement(selected)}>
                  {t.announcementPost}
                </button>
              </>
            )}
            <p className="meetup-field-hint">{t.reviewHint}</p>
            <button type="button" className="profile-logout" disabled={busy}
              onClick={() => void handleDuplicate(selected)}>
              {t.duplicate}
            </button>
          </section>
        )}

        {selected.mine && (
          <ChallengeOpsStatsPanel
            challenge={selected}
            progress={progress}
            checkins={checkins}
          />
        )}

        {selected.joined && (
          <div className="challenge-progress" role="status">
            <div className="challenge-progress-bar" aria-hidden="true">
              <span style={{ width: `${selected.myProgress}%` }} />
            </div>
            <p>
              {c.myProgress
                .replace('{percent}', String(selected.myProgress))
                .replace('{done}', String(selected.myCheckinCount))
                .replace('{total}', String(selected.totalDays))}
              {selected.myStreak > 0 && (
                <> · {c.streak.replace('{count}', String(selected.myStreak))}</>
              )}
              {selected.completedByMe && (
                <> · <span className="challenge-badge">🏆 {c.completedBadge}</span></>
              )}
              {mineRank !== null && (
                <> · {d.myRank.replace('{rank}', String(mineRank))}</>
              )}
            </p>
          </div>
        )}

        {selected.joined && (
          <CelebrationSharePanel
            challenge={selected}
            rank={mineRank}
          />
        )}

        {selected.joined && (
          <StreakCalendarPanel
            startsOn={selected.startsOn}
            endsOn={selected.endsOn}
            failed={checkinsFailed}
            checkedDates={checkins === null ? null : checkins
              .filter((checkin) => checkin.mine
                && checkin.reviewStatus !== 'rejected')
              .map((checkin) => checkin.checkinDate)}
          />
        )}

        {selected.joined && !checkinsFailed && (
          <Suspense fallback={null}>
            <CalendarPacePanel
              startsOn={selected.startsOn}
              endsOn={selected.endsOn}
              checkedDates={checkins === null ? null : checkins
                .filter((checkin) => checkin.mine
                  && checkin.reviewStatus !== 'rejected')
                .map((checkin) => checkin.checkinDate)}
            />
          </Suspense>
        )}

        {selected.joined && !checkinsFailed && (
          <Suspense fallback={null}>
            <CompletionForecastPanel
              startsOn={selected.startsOn}
              endsOn={selected.endsOn}
              checkedDates={checkins === null ? null : checkins
                .filter((checkin) => checkin.mine
                  && checkin.reviewStatus !== 'rejected')
                .map((checkin) => checkin.checkinDate)}
            />
          </Suspense>
        )}

        {selected.joined && !checkinsFailed && (
          <Suspense fallback={null}>
            <WeekdayPatternPanel
              checkedDates={checkins === null ? null : checkins
                .filter((checkin) => checkin.mine
                  && checkin.reviewStatus !== 'rejected')
                .map((checkin) => checkin.checkinDate)}
            />
          </Suspense>
        )}

        {selected.joined && !checkinsFailed && (
          <Suspense fallback={null}>
            <MyChallengeRecordPanel checkins={checkins} />
          </Suspense>
        )}

        {selected.joined && (
          <StreakRestPanel
            challenge={selected}
            checkedDates={checkins === null ? null : checkins
              .filter((checkin) => checkin.mine
                && checkin.reviewStatus !== 'rejected')
              .map((checkin) => checkin.checkinDate)}
          />
        )}

        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

        {selected.phase !== 'ended' && (
          <button type="button" className="feed-publish" disabled={busy}
            onClick={() => void handleJoinToggle(selected)}>
            {busy ? c.joining : selected.joined ? c.leave : c.join}
          </button>
        )}

        {selected.joined && selected.phase === 'active' && (
          selected.checkedInToday ? (
            <p className="meetup-join-note" role="status">{c.checkedInToday}</p>
          ) : (
            <div className="challenge-checkin-form">
              <h3>{c.checkinTitle}</h3>
              <textarea value={checkinBody} maxLength={1000} rows={3}
                placeholder={c.checkinPlaceholder} aria-label={c.checkinTitle}
                onChange={(e) => setCheckinBody(e.target.value)} />
              <label className="challenge-photo-label">
                <span>{c.checkinPhoto}</span>
                <input type="file" accept="image/*"
                  onChange={(e) => setCheckinPhoto(e.target.files?.[0] ?? null)} />
              </label>
              <button type="button" className="feed-publish" disabled={busy || !canCheckin
                || (checkinBody.trim() === '' && !checkinPhoto)}
                onClick={() => void handleCheckin(selected)}>
                {busy ? c.checkinWorking : c.checkinSubmit}
              </button>
            </div>
          )
        )}

        <div className="meetup-sections">
          <ChallengeSeasonPanel
            challenge={selected}
            challenges={challenges}
            onOpenChallenge={(id) => setSelectedId(id)}
          />
          {progress !== null && (
            <TeamBattlePanel
              challengeId={selected.id}
              participants={progress}
            />
          )}
          {progress !== null && progress.length > 0 && (
            <Suspense fallback={null}>
              <ChallengeRankingBoostPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantRegionsPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantInterestsPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantInterestRankPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed
            && checkins !== null && checkins.length > 0
            && !checkinsFailed && (
            <Suspense fallback={null}>
              <StreakHighlightsPanel
                checkins={checkins}
                participants={progress}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0
            && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantFollowPanel
                participants={progress}
                topicLabel={topicLabel}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0
            && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantFollowSummaryPanel
                participants={progress}
                topicLabel={topicLabel}
              />
            </Suspense>
          )}
          {checkins !== null && checkins.length > 0
            && !checkinsFailed && !selected.seed && (
            <Suspense fallback={null}>
              <CheckinTimePatternPanel checkins={checkins} />
            </Suspense>
          )}
          {checkins !== null && checkins.length > 0
            && !checkinsFailed && !selected.seed && (
            <Suspense fallback={null}>
              <PhotoCheckinTimePanel checkins={checkins} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0
            && !checkinsFailed && (
            <Suspense fallback={null}>
              <ParticipantActivityPanel
                participants={progress}
                checkins={checkins}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0
            && !checkinsFailed && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantActivityRankPanel
                participants={progress}
                checkins={checkins}
              />
            </Suspense>
          )}
          {checkins !== null && checkins.length > 0
            && !checkinsFailed && !selected.seed && (
            <Suspense fallback={null}>
              <CheckinWeeklyTrendPanel checkins={checkins} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0
            && checkins !== null && checkins.length > 0
            && !checkinsFailed && !selected.seed && (
            <Suspense fallback={null}>
              <CheckinWeeklyRankPanel
                participants={progress}
                checkins={checkins}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantRegionRankPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed
            && checkins !== null && !checkinsFailed && (
            <Suspense fallback={null}>
              <ParticipantRegionTrendPanel
                participants={progress}
                checkins={checkins}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed
            && checkins !== null && !checkinsFailed && (
            <Suspense fallback={null}>
              <ParticipantRegionRankTrendPanel
                participants={progress}
                checkins={checkins}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed
            && checkins !== null && !checkinsFailed && (
            <Suspense fallback={null}>
              <ParticipantInterestTrendPanel
                participants={progress}
                checkins={checkins}
                topicLabel={topicLabel}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed
            && checkins !== null && !checkinsFailed && (
            <Suspense fallback={null}>
              <ParticipantInterestRankTrendPanel
                participants={progress}
                checkins={checkins}
                topicLabel={topicLabel}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <ParticipantFollowTrendPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PfrPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PrfsPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PifsPanel participants={progress} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PrrfPanel participants={progress} checkins={checkins} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PirsPanel participants={progress} topicLabel={topicLabel} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PirfsPanel participants={progress} topicLabel={topicLabel} />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && !selected.seed && (
            <Suspense fallback={null}>
              <PirrPanel
                participants={progress}
                checkins={checkins}
                topicLabel={topicLabel}
              />
            </Suspense>
          )}
          {progress !== null && progress.length > 0 && (
            <section className="meetup-section">
              <h3>{d.rankingTitle}</h3>
              <ul className="challenge-participants">
                {ranked.map((participant) => (
                  <li key={participant.userId}
                    className={[
                      participant.isTop ? 'is-top' : '',
                      participant.mine ? 'is-mine' : '',
                    ].filter(Boolean).join(' ') || undefined}>
                    <p className="challenge-participant-head">
                      <span className="challenge-rank"
                        aria-label={d.rankLabel.replace('{rank}', String(participant.rank))}>
                        {participant.rank}
                      </span>
                      <strong>{participant.displayName}</strong>
                      {participant.isTop && (
                        <span className="challenge-badge">
                          {d.topBadge.replace('{rank}', String(participant.rank))}
                        </span>
                      )}
                      {participant.username && <span>@{participant.username}</span>}
                      {participant.isCreator && (
                        <span className="challenge-badge">{t.creatorBadge}</span>
                      )}
                      {participant.mine && (
                        <span className="challenge-badge">{t.youBadge}</span>
                      )}
                      {participant.completed && (
                        <span className="challenge-badge">🏆 {c.completedBadge}</span>
                      )}
                    </p>
                    <div className="challenge-progress-bar" role="progressbar"
                      aria-label={`${participant.displayName} ${t.progressLine
                        .replace('{percent}', String(participant.progress))
                        .replace('{done}', String(participant.checkinCount))
                        .replace('{total}', String(selected.totalDays))}`}
                      aria-valuemin={0} aria-valuemax={100}
                      aria-valuenow={participant.progress}>
                      <span style={{ width: `${participant.progress}%` }} />
                    </div>
                    <p className="meetup-meta">
                      {t.progressLine
                        .replace('{percent}', String(participant.progress))
                        .replace('{done}', String(participant.checkinCount))
                        .replace('{total}', String(selected.totalDays))}
                      {participant.streak > 0 && (
                        <> · {c.streak.replace('{count}', String(participant.streak))}</>
                      )}
                      {participant.rejectedCount > 0 && (
                        <> · {t.rejectedCount.replace(
                          '{count}', String(participant.rejectedCount))}</>
                      )}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {checkins !== null && !checkinsFailed && (
            <section className="meetup-section">
              <h3>{d.photoFeedTitle}</h3>
              {photos.length === 0 ? (
                <p className="feed-empty">{d.photoFeedEmpty}</p>
              ) : (<>
                <Suspense fallback={null}>
                  <PhotoHighlightsPanel
                    checkins={checkins}
                    cheers={cheers}
                    onOpenPhoto={(list, index) => {
                      setViewerPhotos(list);
                      setPhotoViewerIndex(index);
                    }}
                  />
                </Suspense>
                <ChallengePhotoFilterPanel
                  photos={photos}
                  formatDate={formatDate}
                  photoOpenLabel={(name) =>
                    d.photoOpen.replace('{name}', name)}
                  photoAltLabel={(name) =>
                    d.photoAlt.replace('{name}', name)}
                  onOpenPhoto={(list, index) => {
                    setViewerPhotos(list);
                    setPhotoViewerIndex(index);
                  }}
                />
              </>)}
            </section>
          )}
          <section className="meetup-section">
            <h3>{c.checkinFeed}</h3>
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheckinTextPanel
                  checkins={checkins}
                  cheers={cheers}
                />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheckinPhotoAuthorsPanel
                  checkins={checkins}
                  cheers={cheers}
                />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheckinPhotoTrendPanel checkins={checkins} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheckinPhotoRankPanel
                  checkins={checkins}
                  cheers={cheers}
                />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0
              && !selected.seed && (
              <Suspense fallback={null}>
                <CprtPanel checkins={checkins} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0
              && !selected.seed && (
              <Suspense fallback={null}>
                <CheckinTextTrendPanel checkins={checkins} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheerHighlightsPanel
                  checkins={checkins}
                  cheers={cheers}
                />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheerSummaryPanel
                  cheers={cheers}
                  checkinIds={checkins.map((row) => row.id)}
                />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <ParticipantCheersPanel
                  checkins={checkins}
                  cheers={cheers}
                />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheerTrendPanel checkins={checkins} cheers={cheers} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CheerRankPanel checkins={checkins} cheers={cheers} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CrrtPanel checkins={checkins} cheers={cheers} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CcpsPanel checkins={checkins} cheers={cheers} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CcptPanel checkins={checkins} cheers={cheers} />
              </Suspense>
            )}
            {!cheersPending && checkins !== null && checkins.length > 0 && (
              <Suspense fallback={null}>
                <CcprPanel checkins={checkins} cheers={cheers} />
              </Suspense>
            )}
            {cheersPending && checkins !== null && checkins.length > 0 && (
              <p className="meetup-join-note" role="status">{d.cheerUnavailable}</p>
            )}
            {checkinsFailed ? (
              <section className="feed-error" role="alert">
                <p>{c.loadError}</p>
                <button type="button" onClick={() => void loadCheckins(selected.id)}>
                  {c.retry}
                </button>
              </section>
            ) : checkins === null ? (
              <div className="feed-skeleton" role="status" aria-label={c.loading}>
                {[0, 1].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : checkins.length === 0 ? (
              <p className="feed-empty">{c.checkinEmpty}</p>
            ) : (
              <ul className="challenge-checkins">
                {checkins.map((checkin) => (
                  <li key={checkin.id}>
                    <p className="challenge-checkin-head">
                      <strong>{checkin.displayName}</strong>
                      <span>@{checkin.username} · {formatDate(checkin.checkinDate)}</span>
                      {checkin.mine ? (
                        <button type="button" className="safety-action" disabled={busy}
                          onClick={() => void handleDeleteCheckin(checkin)}>
                          {c.deleteCheckin}
                        </button>
                      ) : (
                        <button type="button" className="safety-action"
                          onClick={() => setReportTarget({
                            targetType: 'challenge_checkin',
                            targetId: checkin.id,
                            snapshot: {
                              kind: 'challenge_checkin',
                              challengeId: selected.id,
                              challengeTitle: selected.title,
                              body: checkin.body,
                              checkinDate: checkin.checkinDate,
                              username: checkin.username,
                              authorId: checkin.userId,
                            },
                          })}>
                          {c.reportCheckin}
                        </button>
                      )}
                    </p>
                    {checkin.photoUrl && (
                      checkin.reviewStatus === 'rejected' ? (
                        <img className="challenge-checkin-photo" src={checkin.photoUrl}
                          alt={d.photoAlt.replace('{name}', checkin.displayName)}
                          loading="lazy" decoding="async" />
                      ) : (
                        <button type="button" className="challenge-checkin-photo-button"
                          aria-label={d.photoOpen.replace('{name}', checkin.displayName)}
                          onClick={() => {
                            setViewerPhotos(photos);
                            setPhotoViewerIndex(
                              photos.findIndex(
                                (photo) => photo.id === checkin.id),
                            );
                          }}>
                          <img className="challenge-checkin-photo" src={checkin.photoUrl}
                            alt={d.photoAlt.replace('{name}', checkin.displayName)}
                            loading="lazy" decoding="async" />
                        </button>
                      )
                    )}
                    {checkin.body && <p className="challenge-checkin-body">{checkin.body}</p>}
                    {(checkin.reviewStatus !== 'pending' || selected.mine || checkin.mine) && (
                      <p className="challenge-review-line">
                        <span className={
                          checkin.reviewStatus === 'rejected'
                            ? 'challenge-review-badge is-rejected'
                            : 'challenge-review-badge'
                        }>
                          {checkin.reviewStatus === 'approved' ? t.reviewApproved
                            : checkin.reviewStatus === 'rejected' ? t.reviewRejected
                              : t.reviewPending}
                        </span>
                        {selected.mine && !checkin.mine && (
                          <>
                            <button type="button" className="safety-action"
                              disabled={busy || checkin.reviewStatus === 'approved'}
                              onClick={() => void handleReview(selected, checkin, 'approved')}>
                              {t.reviewApprove}
                            </button>
                            <button type="button" className="safety-action"
                              disabled={busy || checkin.reviewStatus === 'rejected'}
                              onClick={() => void handleReview(selected, checkin, 'rejected')}>
                              {t.reviewReject}
                            </button>
                          </>
                        )}
                      </p>
                    )}
                    {!cheersPending && (
                      <div className="challenge-cheers">
                        <p className="challenge-cheers-head">
                          <strong>{d.cheerTitle}</strong>
                          <span>
                            {d.cheerCount.replace(
                              '{count}', String((cheers[checkin.id] ?? []).length),
                            )}
                          </span>
                        </p>
                        {(cheers[checkin.id] ?? []).length === 0 ? (
                          <p className="challenge-cheers-empty">{d.cheerEmpty}</p>
                        ) : (
                          <ul className="challenge-cheer-list">
                            {(cheers[checkin.id] ?? []).map((comment) => (
                              <li key={comment.id}>
                                <p className="challenge-cheer-head">
                                  <strong>{comment.displayName}</strong>
                                  {comment.username && <span>@{comment.username}</span>}
                                  <span>{formatDate(comment.createdAt.slice(0, 10))}</span>
                                  {comment.mine ? (
                                    <button type="button" className="safety-action"
                                      disabled={busy}
                                      onClick={() => void handleDeleteCheer(selected, comment)}>
                                      {d.cheerDelete}
                                    </button>
                                  ) : (
                                    <button type="button" className="safety-action"
                                      onClick={() => setReportTarget({
                                        targetType: 'challenge_checkin_comment',
                                        targetId: comment.id,
                                        snapshot: {
                                          kind: 'challenge_checkin_comment',
                                          challengeId: selected.id,
                                          challengeTitle: selected.title,
                                          checkinId: checkin.id,
                                          body: comment.body,
                                          username: comment.username,
                                          authorId: comment.userId,
                                        },
                                      })}>
                                      {d.cheerReport}
                                    </button>
                                  )}
                                </p>
                                <p className="challenge-cheer-body">{comment.body}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="challenge-cheer-form">
                          <Suspense fallback={null}>
                            <CheerPhraseChips
                              draft={cheerDrafts[checkin.id] ?? ''}
                              onChange={(next) => setCheerDrafts((prev) => ({
                                ...prev, [checkin.id]: next,
                              }))}
                            />
                          </Suspense>
                          <textarea rows={2} maxLength={500}
                            value={cheerDrafts[checkin.id] ?? ''}
                            placeholder={d.cheerPlaceholder}
                            aria-label={d.cheerTitle}
                            onChange={(e) => setCheerDrafts((prev) => ({
                              ...prev, [checkin.id]: e.target.value,
                            }))} />
                          <button type="button" className="feed-publish"
                            disabled={busy || !(cheerDrafts[checkin.id] ?? '').trim()}
                            onClick={() => void handleCheer(selected, checkin)}>
                            {d.cheerSubmit}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {!selected.mine && (
          <button type="button" className="safety-action meetup-report"
            onClick={() => setReportTarget({
              targetType: 'challenge',
              targetId: selected.id,
              snapshot: {
                kind: 'challenge',
                title: selected.title,
                description: selected.description,
                dailyGoal: selected.dailyGoal,
                topic: selected.topic,
                startsOn: selected.startsOn,
                endsOn: selected.endsOn,
                authorId: selected.createdBy,
              },
            })}>
            {c.reportChallenge}
          </button>
        )}
        {photoViewerIndex !== null && viewerPhotos.length > 0 && (
          <ChallengePhotoViewer
            photos={viewerPhotos}
            index={Math.max(
              0, Math.min(photoViewerIndex, viewerPhotos.length - 1))}
            copy={d}
            formatDate={formatDate}
            onStep={(delta) => setPhotoViewerIndex((prev) => {
              const current = prev ?? 0;
              return (current + delta + viewerPhotos.length)
                % viewerPhotos.length;
            })}
            onClose={() => setPhotoViewerIndex(null)}
          />
        )}
        {reportTarget && (
          <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
        )}
      </section>
    );
  }

  return (
    <section className="challenges-screen">
      <p className="meetup-label">{c.eyebrow}</p>
      <h2 className="meetup-title">{c.title}</h2>
      {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}

      {failed ? (
        <section className="feed-error" role="alert">
          <p>{c.loadError}</p>
          <button type="button" onClick={() => void load()}>{c.retry}</button>
        </section>
      ) : challenges === null ? (
        <div className="feed-skeleton" role="status" aria-label={c.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-photo" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : migrationPending ? (
        <p className="meetup-join-note" role="status">{c.migrationPending}</p>
      ) : (
        <>
          {challenges.length > 0 && (
            <button type="button" className="feed-publish challenge-create-button"
              onClick={() => setCreating(true)}>
              {c.create}
            </button>
          )}
          <HallOfFamePanel onOpenChallenge={(id) => setSelectedId(id)} />
          <ChallengeCategoryStatsPanel challenges={challenges} />
          {challenges.length === 0 ? (
            <EmptyState
              title={copy.emptyState.challengesTitle}
              body={copy.emptyState.challengesBody}
              actionLabel={c.create}
              onAction={() => setCreating(true)}
            />
          ) : (
            <>
              <div className="feed-chips" role="tablist" aria-label={copy.batch3Tools.challengePopularTitle}>
                {(['default', 'popular', 'closing'] as const).map((mode) => (
                  <button key={mode} type="button" role="tab"
                    aria-selected={sortMode === mode}
                    className={sortMode === mode ? 'feed-chip is-on' : 'feed-chip'}
                    onClick={() => setSortMode(mode)}>
                    {mode === 'default'
                      ? copy.batch3Tools.challengeSortDefault
                      : mode === 'popular'
                        ? copy.batch3Tools.challengeSortPopular
                        : copy.batch3Tools.challengeSortClosing}
                  </button>
                ))}
              </div>
              <ChallengeSignalPicks
                challenges={challenges}
                today={today}
                topicLabel={topicLabel}
                onOpenChallenge={(id) => setSelectedId(id)}
              />
            <div className="meetup-list">
              {visibleChallenges.map((challenge) => (
                <article key={challenge.id} className="meetup-card"
                  onClick={() => setSelectedId(challenge.id)}>
                  {challenge.coverUrl && (
                    <img className="meetup-card-cover" src={challenge.coverUrl}
                      alt="" loading="lazy" decoding="async" />
                  )}
                  <p className="meetup-label">
                    {topicLabel(challenge.topic)} · {phaseLabel(challenge)}
                    {challenge.seed && <> · {copy.feed.sampleBadge}</>}
                    {challenge.joined && <> · {c.joinedBadge}</>}
                    {challenge.completedByMe && <> · 🏆 {c.completedBadge}</>}
                    {!challenge.seed && isChallengeClosingSoon(challenge, today) && (
                      <> · {(challengeDaysLeft(challenge.endsOn, today) ?? 0) === 0
                        ? copy.batch3Tools.challengeClosingToday
                        : copy.batch3Tools.challengeClosingBadge.replace(
                          '{count}',
                          String(challengeDaysLeft(challenge.endsOn, today)),
                        )}</>
                    )}
                  </p>
                  <h3>{challenge.title}</h3>
                  <p className="challenge-goal">{challenge.dailyGoal}</p>
                  <p className="meetup-meta">
                    {c.dateRange
                      .replace('{start}', formatDate(challenge.startsOn))
                      .replace('{end}', formatDate(challenge.endsOn))}
                    {' · '}{c.days.replace('{count}', String(challenge.totalDays))}
                    {' · '}{c.participants.replace('{count}', String(challenge.participantCount))}
                    {challenge.joined && challenge.myStreak > 0 && (
                      <> · {c.streak.replace('{count}', String(challenge.myStreak))}</>
                    )}
                  </p>
                  {challenge.joined && (
                    <div className="challenge-progress-bar" aria-hidden="true">
                      <span style={{ width: `${challenge.myProgress}%` }} />
                    </div>
                  )}
                </article>
              ))}
            </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
