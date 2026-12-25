import './admin.css';
import { formatDate, formatDateTime } from '../../lib/datetime';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  bulkUpdateReports, deleteReportedContent, getAdminStats, getAdminTrend,
  getFirstConnectionMetrics, getMemberDetail, getReportMedia,
  listAuditLog, listMembers, listReports, reportAuthorId, setMediaModeration,
  suspendMember, unsuspendMember, updateReportStatus,
  type AdminMember, type AdminReport, type AdminStats, type AdminTrend,
  type AuditEntry, type FirstConnectionMetrics, type MemberDetail,
  type ReportMedia, type ReportStatus,
} from './adminApi';
import {
  TREND_METRICS, connectionChecklist, filterReportQueue, reportFacets,
  reportTargetCounts, reportTargetKey, reportsCsv, statsCsv, trendCsv,
  trendMax, type ReportQueueFilter, type TrendMetricKey,
} from './adminDashboard';
import { onboardingCompletionRate } from '../onboarding/onboarding';
import { SeedPanel } from './SeedPanel';
import { AdminSupportPanel } from './AdminSupportPanel';
import { OpsPanel } from '../ops/OpsPanel';
import {
  decideSponsored, formatPriceKrw, getRevenueSummary, listSponsoredRequests,
  type RevenueSummary, type SponsoredRequest,
} from '../monetization/monetizationApi';

const STATUS_FILTERS: (ReportStatus | 'all')[] = [
  'all', 'open', 'reviewing', 'resolved', 'dismissed',
];
const NEXT_STATUSES: ReportStatus[] = ['reviewing', 'resolved', 'dismissed'];
type AdminTab = 'reports' | 'members' | 'support' | 'seed' | 'revenue' | 'ops' | 'audit';

/**
 * Real admin dashboard replacing the admin-demo.html iframe.
 * Access is gated in App.tsx by app_metadata.role === 'admin' (there is
 * no separate admin login: an admin signs in like any member and lands
 * here), and the database enforces it again through RLS.
 * Tabs: report queue with enforcement actions, member management with
 * suspensions, and the audit log of every admin action.
 */
export function AdminScreen({ email, onLogout }: { email: string; onLogout: () => void }) {
  const { copy, locale } = useLocale();
  const [tab, setTab] = useState<AdminTab>('reports');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [metrics, setMetrics] = useState<FirstConnectionMetrics | null>(null);
  const [filter, setFilter] = useState<ReportStatus | 'all'>('open');
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [media, setMedia] = useState<ReportMedia[]>([]);

  const [memberSearch, setMemberSearch] = useState('');
  const [members, setMembers] = useState<AdminMember[] | null>(null);
  const [memberDetail, setMemberDetail] = useState<MemberDetail | null>(null);
  const [sanctionReason, setSanctionReason] = useState('');
  const [audit, setAudit] = useState<AuditEntry[] | null>(null);
  const [auditMissing, setAuditMissing] = useState(false);
  const [revenue, setRevenue] = useState<RevenueSummary | null>(null);
  const [sponsored, setSponsored] = useState<SponsoredRequest[] | null>(null);
  const [trendDays, setTrendDays] = useState<7 | 30>(7);
  const [trend, setTrend] = useState<AdminTrend | null>(null);
  const [queueSearch, setQueueSearch] = useState('');
  const [queueReason, setQueueReason] = useState('');
  const [queueType, setQueueType] = useState('');
  const [queueSort, setQueueSort] = useState<ReportQueueFilter['sort']>('newest');
  const [checkedReports, setCheckedReports] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async (status: ReportStatus | 'all') => {
    setReports(null); setFailed(false);
    try {
      const [nextStats, nextReports] = await Promise.all([
        getAdminStats(),
        listReports(status),
      ]);
      setStats(nextStats);
      setReports(nextReports);
      void getFirstConnectionMetrics().then(setMetrics).catch(() => undefined);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(filter); }, [load, filter]);

  useEffect(() => {
    setTrend(null);
    let cancelled = false;
    getAdminTrend(trendDays)
      .then((next) => { if (!cancelled) setTrend(next); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [trendDays]);

  const loadMembers = useCallback(async (search: string) => {
    setMembers(null);
    try {
      setMembers(await listMembers(search));
    } catch {
      setMembers([]);
      setActionError(copy.admin.loadError);
    }
  }, [copy.admin.loadError]);

  useEffect(() => {
    if (tab !== 'members') return;
    const timer = setTimeout(() => void loadMembers(memberSearch), 300);
    return () => clearTimeout(timer);
  }, [tab, memberSearch, loadMembers]);

  useEffect(() => {
    if (tab !== 'audit') return;
    setAudit(null); setAuditMissing(false);
    listAuditLog()
      .then(setAudit)
      .catch((error) => {
        if (error instanceof Error && error.message === 'admin-safety-migration-missing') {
          setAuditMissing(true);
        }
        setAudit([]);
      });
  }, [tab]);

  useEffect(() => {
    if (tab !== 'revenue') return;
    setRevenue(null); setSponsored(null);
    void getRevenueSummary().then(setRevenue).catch(() => undefined);
    void listSponsoredRequests().then(setSponsored).catch(() => setSponsored(null));
  }, [tab]);

  const selected = (reports ?? []).find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    setMedia([]);
    if (!selected || selected.targetType !== 'post') return;
    let cancelled = false;
    getReportMedia(selected.targetId)
      .then((rows) => { if (!cancelled) setMedia(rows); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, [selected]);

  function describeError(error: unknown): string {
    if (error instanceof Error && error.message === 'admin-safety-migration-missing') {
      return copy.admin.migrationMissing;
    }
    if (error instanceof Error && error.message === 'admin-policy-missing') {
      return copy.admin.policyMissing;
    }
    return copy.admin.actionError;
  }

  async function runAction(id: string, action: () => Promise<void>, done?: string) {
    if (busyId) return;
    setBusyId(id); setActionError(null); setNotice(null);
    try {
      await action();
      if (done) setNotice(done);
      void getAdminStats().then(setStats).catch(() => undefined);
    } catch (error) {
      setActionError(describeError(error));
    } finally {
      setBusyId(null);
    }
  }

  async function handleStatus(report: AdminReport, status: ReportStatus) {
    await runAction(report.id, async () => {
      await updateReportStatus(report.id, status);
      setReports((prev) => (prev ?? []).map((r) => (
        r.id === report.id ? { ...r, status } : r
      )));
    });
  }

  function downloadCsv(filename: string, csv: string) {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleBulkStatus(status: ReportStatus) {
    if (bulkBusy || checkedReports.length === 0) return;
    if (!window.confirm(copy.admin.confirmAction)) return;
    setBulkBusy(true); setActionError(null); setNotice(null);
    try {
      const result = await bulkUpdateReports(checkedReports, status);
      const updated = new Set(result.updated);
      setReports((prev) => (prev ?? []).map((r) => (
        updated.has(r.id) ? { ...r, status } : r
      )));
      setCheckedReports(result.failed);
      if (result.failed.length > 0) {
        setActionError(copy.adminTools.bulkPartial
          .replace('{done}', String(result.updated.length))
          .replace('{failed}', String(result.failed.length)));
      } else {
        setNotice(copy.adminTools.bulkDone.replace('{count}', String(result.updated.length)));
      }
      void getAdminStats().then(setStats).catch(() => undefined);
    } catch (error) {
      setActionError(describeError(error));
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleDeleteContent(report: AdminReport) {
    if (!window.confirm(copy.admin.confirmAction)) return;
    await runAction(report.id, async () => {
      await deleteReportedContent(report);
      await updateReportStatus(report.id, 'resolved').catch(() => undefined);
      setReports((prev) => (prev ?? []).map((r) => (
        r.id === report.id ? { ...r, status: 'resolved' as ReportStatus } : r
      )));
      setMedia([]);
    }, copy.admin.contentDeleted);
  }

  async function handleSuspendAuthor(report: AdminReport) {
    const authorId = reportAuthorId(report);
    if (!authorId || !window.confirm(copy.admin.confirmAction)) return;
    await runAction(report.id, async () => {
      await suspendMember(authorId, 7, report.reason, report.id);
    }, copy.admin.authorSuspended);
  }

  async function handleMedia(item: ReportMedia) {
    const next = item.moderationStatus === 'blurred' ? 'visible' : 'blurred';
    await runAction(item.id, async () => {
      await setMediaModeration(item.id, next, selected?.id);
      setMedia((prev) => prev.map((m) => (
        m.id === item.id ? { ...m, moderationStatus: next } : m
      )));
    });
  }

  async function openMember(member: AdminMember) {
    setMemberDetail(null);
    try {
      setMemberDetail(await getMemberDetail(member.id));
    } catch (error) {
      setActionError(describeError(error));
    }
  }

  async function handleSuspend(member: AdminMember, days: number | null) {
    if (!window.confirm(copy.admin.confirmAction)) return;
    await runAction(member.id, async () => {
      await suspendMember(member.id, days, sanctionReason);
      setSanctionReason('');
      await loadMembers(memberSearch);
      setMemberDetail(await getMemberDetail(member.id));
    }, copy.admin.authorSuspended);
  }

  async function handleUnsuspend(member: AdminMember) {
    await runAction(member.id, async () => {
      await unsuspendMember(member.id);
      await loadMembers(memberSearch);
      setMemberDetail(await getMemberDetail(member.id));
    });
  }

  const statusLabel = (status: ReportStatus | 'all') => copy.admin.status[status];
  const batchCards = (
    section: Record<string, unknown>,
    keys: readonly (keyof AdminStats)[],
  ) => keys.map((key) => ({
    key,
    label: section[`admin${key[0].toUpperCase()}${key.slice(1)}`] as string,
    value: stats?.[key] ?? null,
  }));
  // Batch 69+ keys derive from admin labels to keep the
  // admin chunk under its bundle ceiling.
  const derivedCards = (section: Record<string, unknown>) =>
    batchCards(section, Object.keys(section)
      .filter((key) => key.startsWith('admin')
        && typeof section[key] === 'string')
      .map((key) => key[5].toLowerCase()
        + key.slice(6)) as (keyof AdminStats)[]);
  const statItems: { key: keyof AdminStats; label: string; value: number | null }[] = stats ? [
    { key: 'members', label: copy.admin.statMembers, value: stats.members },
    { key: 'posts', label: copy.admin.statPosts, value: stats.posts },
    { key: 'meetups', label: copy.admin.statMeetups, value: stats.meetups },
    { key: 'communities', label: copy.admin.statCommunities, value: stats.communities },
    { key: 'pendingJoinRequests', label: copy.admin.statPendingRequests, value: stats.pendingJoinRequests },
    { key: 'challenges', label: copy.admin.statChallenges, value: stats.challenges },
    { key: 'checkins', label: copy.admin.statCheckins, value: stats.checkins },
    { key: 'notifications', label: copy.admin.statNotifications, value: stats.notifications },
    { key: 'openReports', label: copy.admin.statOpenReports, value: stats.openReports },
    { key: 'conversations', label: copy.admin.statConversations, value: stats.conversations },
    { key: 'messages', label: copy.admin.statMessages, value: stats.messages },
    { key: 'referrals', label: copy.admin.statReferrals, value: stats.referrals },
    { key: 'onboardingCompleted', label: copy.admin.statOnboardingCompleted, value: stats.onboardingCompleted },
    { key: 'onboardingSkipped', label: copy.admin.statOnboardingSkipped, value: stats.onboardingSkipped },
    { key: 'noShows90d', label: copy.trust.adminNoShows, value: stats.noShows90d },
    { key: 'seedCommunities', label: copy.seed.statusGroups, value: stats.seedCommunities },
    { key: 'seedMeetups', label: copy.seed.statusMeetups, value: stats.seedMeetups },
    { key: 'seedChallenges', label: copy.seed.statusChallenges, value: stats.seedChallenges },
    { key: 'pushSubscriptions', label: copy.admin.statPushSubscriptions, value: stats.pushSubscriptions },
    { key: 'dataExports', label: copy.dataRights.adminExports, value: stats.dataExports },
    { key: 'dataExports30d', label: copy.dataRights.adminExports30d, value: stats.dataExports30d },
    ...batchCards(copy.hostTools, ['waitlisted', 'announcements', 'reviewRequests']),
    { key: 'challengeAnnouncements', label: copy.challengeTools.adminAnnouncements, value: stats.challengeAnnouncements },
    { key: 'checkinsPendingReview', label: copy.challengeTools.adminReviewPending, value: stats.checkinsPendingReview },
    { key: 'checkinsApproved', label: copy.challengeTools.adminReviewApproved, value: stats.checkinsApproved },
    { key: 'checkinsRejected', label: copy.challengeTools.adminReviewRejected, value: stats.checkinsRejected },
    { key: 'archivedGroups', label: copy.groupTools.adminArchived, value: stats.archivedGroups },
    { key: 'pinnedAnnouncements', label: copy.groupTools.adminPinned, value: stats.pinnedAnnouncements },
    ...batchCards(copy.groupTools, ['groupMembers', 'groupPosts']),
    { key: 'pinnedMessages', label: copy.messageTools.adminPinned, value: stats.pinnedMessages },
    { key: 'messageReplies', label: copy.messageTools.adminReplies, value: stats.messageReplies },
    { key: 'groupChatAnnouncements', label: copy.messageTools.adminAnnouncements, value: stats.groupChatAnnouncements },
    { key: 'notificationsUnread', label: copy.notificationTools.adminUnread, value: stats.notificationsUnread },
    { key: 'notifications7d', label: copy.notificationTools.adminLast7d, value: stats.notifications7d },
    { key: 'notificationPreferenceRows', label: copy.notificationTools.adminPreferenceRows, value: stats.notificationPreferenceRows },
    ...batchCards(copy.profileTools, ['completeProfiles', 'averageCompleteness']),
    { key: 'profilesWithPrimary', label: copy.profileTools.adminWithPrimary, value: stats.profilesWithPrimary },
    { key: 'hiddenPosts', label: copy.feedTools.adminHidden, value: stats.hiddenPosts },
    { key: 'notInterestedSignals', label: copy.feedTools.adminNotInterested, value: stats.notInterestedSignals },
    ...batchCards(copy.feedTools, ['pinnedPosts']),
    { key: 'exploreUpcoming30d', label: copy.exploreTools.adminUpcoming30d, value: stats.exploreUpcoming30d },
    { key: 'exploreRegions', label: copy.exploreTools.adminRegions, value: stats.exploreRegions },
    { key: 'exploreActiveCategories', label: copy.exploreTools.adminActiveCategories, value: stats.exploreActiveCategories },
    ...batchCards(copy.shorts, ['shorts', 'shortsLikes', 'shortsComments', 'shortsOpenReports']),
    { key: 'meetupUpcoming30d', label: copy.meetupDetail.adminUpcoming30d, value: stats.meetupUpcoming30d },
    { key: 'meetupFillRate', label: copy.meetupDetail.adminFillRate, value: stats.meetupFillRate },
    { key: 'meetupFullUpcoming', label: copy.meetupDetail.adminFullUpcoming, value: stats.meetupFullUpcoming },
    { key: 'meetupReviewAverage', label: copy.meetupDetail.adminReviewAverage, value: stats.meetupReviewAverage },
    { key: 'challengeActive', label: copy.challengeDetail.adminActive, value: stats.challengeActive },
    { key: 'challengeTodayCheckins', label: copy.challengeDetail.adminTodayCheckins, value: stats.challengeTodayCheckins },
    { key: 'challengePhotoCheckins', label: copy.challengeDetail.adminPhotoCheckins, value: stats.challengePhotoCheckins },
    { key: 'challengeCheerComments', label: copy.challengeDetail.adminCheerComments, value: stats.challengeCheerComments },
    { key: 'challengeCompletionRate', label: copy.challengeDetail.adminCompletionRate, value: stats.challengeCompletionRate },
    { key: 'groupActive30d', label: copy.groupDetail.adminActive30d, value: stats.groupActive30d },
    { key: 'groupCategorizedPosts', label: copy.groupDetail.adminCategorized, value: stats.groupCategorizedPosts },
    { key: 'groupPhotoPosts', label: copy.groupDetail.adminPhotoPosts, value: stats.groupPhotoPosts },
    { key: 'groupPendingJoins', label: copy.groupDetail.adminPending, value: stats.groupPendingJoins },
    { key: 'groupWithUpcoming', label: copy.groupDetail.adminWithUpcoming, value: stats.groupWithUpcoming },
    { key: 'homeUpcoming7d', label: copy.homeTools.adminUpcoming7d, value: stats.homeUpcoming7d },
    { key: 'homeActiveChallenges', label: copy.homeTools.adminActiveChallenges, value: stats.homeActiveChallenges },
    { key: 'homePosts7d', label: copy.homeTools.adminPosts7d, value: stats.homePosts7d },
    { key: 'homeNewMembers7d', label: copy.homeTools.adminNewMembers7d, value: stats.homeNewMembers7d },
    ...batchCards(copy.myTools, ['supportTotal', 'supportOpen', 'supportAnswered']),
    { key: 'savedPostsTotal', label: copy.myTools.adminSavedPosts, value: stats.savedPostsTotal },
    { key: 'blocksTotal', label: copy.myTools.adminBlocks, value: stats.blocksTotal },
    { key: 'composeDrafts', label: copy.composeTools.adminDrafts, value: stats.composeDrafts },
    { key: 'composeScheduled', label: copy.composeTools.adminScheduled, value: stats.composeScheduled },
    { key: 'composeHashtagPosts', label: copy.composeTools.adminHashtagPosts, value: stats.composeHashtagPosts },
    { key: 'composeMentionPosts', label: copy.composeTools.adminMentionPosts, value: stats.composeMentionPosts },
    { key: 'composeLocationPosts', label: copy.composeTools.adminLocationPosts, value: stats.composeLocationPosts },
    { key: 'communityActiveGroups', label: copy.communityTools.adminActiveGroups, value: stats.communityActiveGroups },
    { key: 'communityNewGroups30d', label: copy.communityTools.adminNewGroups30d, value: stats.communityNewGroups30d },
    { key: 'communityPopularReactions7d', label: copy.communityTools.adminPopularReactions7d, value: stats.communityPopularReactions7d },
    { key: 'communityBoardPosts7d', label: copy.communityTools.adminBoardPosts7d, value: stats.communityBoardPosts7d },
    ...batchCards(copy.inviteTools, ['invites7d', 'invites30d']),
    { key: 'inviteCommunityJoins', label: copy.inviteTools.adminInviteCommunity, value: stats.inviteCommunityJoins },
    { key: 'inviteFriendJoins', label: copy.inviteTools.adminInviteFriend, value: stats.inviteFriendJoins },
    { key: 'distinctInviters', label: copy.inviteTools.adminInviters, value: stats.distinctInviters },
    { key: 'achievementMembers', label: copy.achievementTools.adminMembersWith, value: stats.achievementMembers },
    { key: 'achievementsEarned', label: copy.achievementTools.adminTotalEarned, value: stats.achievementsEarned },
    ...batchCards(copy.achievementTools, ['averageLevel']),
    { key: 'level3PlusMembers', label: copy.achievementTools.adminLevel3Plus, value: stats.level3PlusMembers },
    { key: 'safetyReportsTotal', label: copy.safetyTools.adminReportsTotal, value: stats.safetyReportsTotal },
    { key: 'safetyReports7d', label: copy.safetyTools.adminReports7d, value: stats.safetyReports7d },
    { key: 'safetyReportsPending', label: copy.safetyTools.adminReportsPending, value: stats.safetyReportsPending },
    { key: 'safetyReportsClosed', label: copy.safetyTools.adminReportsClosed, value: stats.safetyReportsClosed },
    { key: 'safetyReportsClosedRate', label: copy.safetyTools.adminReportsClosedRate, value: stats.safetyReportsClosedRate },
    { key: 'safetyTopReasonCount', label: copy.safetyTools.adminTopReason, value: stats.safetyTopReasonCount },
    { key: 'onboardingWithInterests', label: copy.onboardingTools.adminWithInterests, value: stats.onboardingWithInterests },
    { key: 'onboardingWithCity', label: copy.onboardingTools.adminWithCity, value: stats.onboardingWithCity },
    { key: 'onboardingCompleted7d', label: copy.onboardingTools.adminCompleted7d, value: stats.onboardingCompleted7d },
    { key: 'onboardingNotStarted', label: copy.onboardingTools.adminNotStarted, value: stats.onboardingNotStarted },
    { key: 'batchComments7d', label: copy.batchTools.adminComments7d, value: stats.batchComments7d },
    { key: 'batchCommentReplies', label: copy.batchTools.adminCommentReplies, value: stats.batchCommentReplies },
    { key: 'batchCommentAuthors7d', label: copy.batchTools.adminCommentAuthors7d, value: stats.batchCommentAuthors7d },
    { key: 'batchFollows7d', label: copy.batchTools.adminFollows7d, value: stats.batchFollows7d },
    { key: 'batchDistinctFollowers', label: copy.batchTools.adminDistinctFollowers, value: stats.batchDistinctFollowers },
    { key: 'batchScheduleMeetups', label: copy.batchTools.adminScheduleMeetups, value: stats.batchScheduleMeetups },
    { key: 'batchScheduleChallengeMembers', label: copy.batchTools.adminScheduleChallengeMembers, value: stats.batchScheduleChallengeMembers },
    { key: 'librarySaved7d', label: copy.batch2Tools.adminSaved7d, value: stats.librarySaved7d },
    { key: 'libraryDistinctSavers', label: copy.batch2Tools.adminDistinctSavers, value: stats.libraryDistinctSavers },
    { key: 'librarySavedWithPhoto', label: copy.batch2Tools.adminSavedWithPhoto, value: stats.librarySavedWithPhoto },
    { key: 'libraryActiveFollows', label: copy.batch2Tools.adminActiveFollows, value: stats.libraryActiveFollows },
    { key: 'libraryFollowedPosts7d', label: copy.batch2Tools.adminFollowedPosts7d, value: stats.libraryFollowedPosts7d },
    { key: 'libraryFollowedAuthors7d', label: copy.batch2Tools.adminFollowedAuthors7d, value: stats.libraryFollowedAuthors7d },
    { key: 'reviewCollection7d', label: copy.batch3Tools.adminReviews7d, value: stats.reviewCollection7d },
    { key: 'reviewCollectionEvents', label: copy.batch3Tools.adminReviewEvents, value: stats.reviewCollectionEvents },
    { key: 'groupFreshGroups7d', label: copy.batch3Tools.adminGroupFresh7d, value: stats.groupFreshGroups7d },
    { key: 'groupUpcomingGroups', label: copy.batch3Tools.adminGroupUpcoming, value: stats.groupUpcomingGroups },
    ...batchCards(copy.batch3Tools, ['challengeClosingSoon', 'challengeActiveParticipants']),
    ...batchCards(copy.batch4Tools, ['notificationExact7d', 'notificationListOnly7d']),
    { key: 'notificationUnreadTotal', label: copy.batch4Tools.adminNotificationUnread, value: stats.notificationUnreadTotal },
    ...batchCards(copy.batch4Tools, ['messages7d', 'messageReplies7d', 'profilesShareable']),
    ...batchCards(copy.batch5Tools, ['weeklyPosts7d', 'weeklyActiveAuthors7d', 'exploreCategorizedPosts7d', 'exploreRegionsUpcoming', 'exploreLocatedMeetupsUpcoming', 'composeTopicsUsed7d']),
    { key: 'hostUpcomingMeetups7d', label: copy.batch6Tools.adminHostUpcoming7d, value: stats.hostUpcomingMeetups7d },
    ...batchCards(copy.batch6Tools, ['hostActiveHosts7d']),
    { key: 'challengePendingMembersToday', label: copy.batch6Tools.adminChallengePendingToday, value: stats.challengePendingMembersToday },
    ...batchCards(copy.batch6Tools, ['challengeCheckinRateToday', 'groupBoardPosts7d', 'groupBoardActiveGroups7d', 'groupBoardAuthors7d']),
    ...batchCards(copy.batch7Tools, ['hashtagPosts30d', 'distinctHashtags30d', 'topHashtagPosts30d', 'discoverableMembers', 'discoverableWithInterests', 'discoverableWithCity', 'discoverableCities']),
    { key: 'greetableMeetupsUpcoming', label: copy.batch7Tools.adminGreetableMeetups, value: stats.greetableMeetupsUpcoming },
    ...batchCards(copy.batch7Tools, ['goingMembersUpcoming']),
    ...batchCards(copy.batch8Tools, ['photoPosts', 'photosTotal', 'photoAuthors', 'reviewPhotoPosts', 'reviewPhotoGroups', 'reviewPhotos30d', 'shortsTotal', 'shortsAuthors', 'shorts30d']),
    ...batchCards(copy.batch9Tools, ['calendarActiveMembers30d', 'calendarActiveDays30d', 'trendTopics30d', 'trendRisingTopics', 'trendTopTopicPosts30d', 'recommendableMeetups', 'fillingMeetups', 'freeUpcomingMeetups', 'soonMeetups7d']),
    ...batchCards(copy.batch10Tools, ['scheduledMeetups30d', 'scheduledGroups30d', 'hallChallenges', 'hallCompletions', 'hallMembers', 'attendedMarks30d', 'noShowMarks30d', 'attendanceRate30d']),
    ...batchCards(copy.batch11Tools, ['feedPosts1h', 'feedAuthors24h', 'autocompleteTopics7d', 'autocompleteCategories7d', 'profileReportsOpen', 'profileReports30d']),
    ...batchCards(copy.batch12Tools, ['waitlistMeetupsUpcoming', 'waitlistedUpcoming', 'waitlistDeepestQueue', 'groupBoardActiveGroups30d', 'groupBoardAuthors30d', 'streakMembers7d', 'streakMembers3Plus']),
    ...batchCards(copy.batch13Tools, ['questionAnswers7d', 'questionAnswerAuthors7d', 'questionAnswersToday', 'regionActiveUpcoming', 'regionTopMeetupsUpcoming', 'regionUnlocatedUpcoming', 'interestDistinctUsed', 'interestMembers3Plus', 'interestTopMembers']),
    ...batchCards(copy.batch14Tools, ['attendeeCommonMeetupsUpcoming', 'attendeeSharedPairsUpcoming', 'attendeeWithInterestsUpcoming', 'groupNewMembers7d', 'groupsWithNewMembers7d', 'groupWelcomeAnnouncements30d', 'photoCheckins7d', 'photoCheckinAuthors7d', 'photoChallenges7d']),
    ...batchCards(copy.batch15Tools, ['hostsWithUpcoming', 'cappedUpcomingMeetups', 'upcomingFillRatePercent', 'groupOpsActiveGroups30d', 'groupOpsAuthors30d', 'groupsWithPendingRequests', 'challengeOpsActive7d', 'challengeOpsMembers7d', 'challengePendingReviewTotal']),
    ...batchCards(copy.batch16Tools, ['highlightPosts7d', 'highlightReactions7d', 'highlightMeetupsNext7d', 'highlightActiveChallenges', 'contributionAuthors30d', 'comboRegionsUpcoming', 'comboCategoriesUpcoming', 'comboLocatedUpcoming']),
    ...batchCards(copy.batch17Tools, ['reviewPromptReviews7d', 'reviewPromptMeetups30d', 'reviewPromptAuthors30d', 'groupPopularSignalPosts30d', 'groupPopularGroups30d', 'challengeInviteable', 'challengeInviteParticipants', 'challengeNearMilestone']),
    ...batchCards(copy.batch18Tools, ['followerActivityPosts7d', 'followerActiveAuthors7d', 'membersWithFollowers', 'meetupsWithPlaceUpcoming', 'meetupPlacesUpcoming', 'challengeOnTrackMembers', 'challengeAtRiskMembers', 'challengeNoPaceMembers']),
    ...batchCards(copy.batch19Tools, ['groupAttendanceMarks90d', 'groupAttendanceRate90d', 'groupsWithAttendance90d', 'topicPosts7d', 'activeTopics7d', 'topicAuthors7d', 'inviteRepeatInviters', 'inviteActiveInviters30d', 'inviteTopInviterJoins']),
    ...batchCards(copy.batch20Tools, ['meetupCategorizedUpcoming', 'meetupActiveCategories', 'meetupTopCategoryShare', 'challengeCategorizedActive', 'challengeActiveCategories', 'challengeTopCategoryShare', 'groupCategorizedActive', 'groupActiveCategories', 'groupTopCategoryShare']),
    ...batchCards(copy.batch29Tools, ['rosterShareableMeetupsUpcoming', 'rosterGoingMembersUpcoming', 'rosterLargestUpcoming', 'groupAnnouncements7d', 'groupsWithAnnouncements7d', 'announcementAuthors7d', 'challengeStreakAtRiskMembers', 'challengeRestEligibleMembers', 'challengeLongStreakMembers']),
    ...batchCards(copy.batch30Tools, ['backupExportMembers30d', 'backupExports90d', 'backupRepeatExporters90d', 'profilesPublic', 'profilesFollowersOnly', 'profilesPrivate']),
    ...batchCards(copy.batch31Tools, ['weatherCheckableUpcoming', 'weatherCheckableWithin7d', 'upcomingWithoutPlace', 'suppliesAnnouncements90d', 'communitiesWithSupplies90d', 'rulesAnnouncements90d', 'communitiesWithRules90d']),
    ...batchCards(copy.batch32Tools, ['teamReadyChallenges', 'teamReadyParticipants', 'teamReadyLargest', 'albumPhotos90d', 'albumCommunities90d', 'albumAuthors90d', 'introReadyPublicProfiles', 'introWithBioPublic', 'introWithInterestsPublic']),
    ...batchCards(copy.batch33Tools, ['weekStripMeetups7d', 'weekStripBusyDays7d', 'weekStripGoing7d', 'regionCardsActive', 'regionCardsLocatedUpcoming', 'regionCardsLargest', 'digestMembersWithInterests', 'digestMembers3PlusInterests', 'digestDistinctInterests']),
    ...batchCards(copy.batch34Tools, ['reviewInsights90d', 'reviewPositive90d', 'reviewWithText90d', 'recapActiveGroupsMonth', 'recapBoardPostsMonth', 'recapNewGroupMembersMonth', 'seasonChallengesMonth', 'seasonChallengesNextMonth', 'seasonTopicsWithCohorts']),
    ...batchCards(copy.batch35Tools, ['annualPostsYear', 'annualCheckinMembersYear', 'annualMeetupsYear', 'checkinWindowMeetups', 'checkinWindowGoing', 'checkinTodayMeetups', 'pendingJoinRequestsTotal', 'pendingJoinGroups', 'pendingJoinOver7d']),
    ...batchCards(copy.batch36Tools, ['todayPicksToday', 'todayPicksGoing', 'todayPicksTomorrow', 'categoryPopularCategories', 'categoryPopularGroups', 'categoryPopularMeetups', 'weeklyBestPosts7d', 'weeklyBestReactions7d', 'weeklyBestMeetups7d']),
    ...batchCards(copy.batch37Tools, ['changeNotices90d', 'changeCancels90d', 'changePostpones90d', 'welcomeAnnouncements90d', 'welcomeGroups90d', 'welcomeNewMembers7d', 'celebrationEndedChallenges', 'celebrationCompleters', 'celebrationCheckins']),
    ...batchCards(copy.batch38Tools, ['scheduledUpcoming', 'scheduledOverdue', 'scheduledAuthors', 'commentMentions90d', 'commentMentionAuthors90d', 'commentMentionedMembers90d', 'savedRows90d', 'savedMembers90d', 'savedPublicRows']),
    ...batchCards(copy.batch40Tools, ['waitlistFullUpcoming', 'waitlistQueuedUpcoming', 'waitlistQueuedStarting24h', 'boardWeeklyPosts7d', 'boardWeeklyAuthors7d', 'boardWeeklyGroups7d', 'photoCheckins30d', 'photoCheckinAuthors30d', 'photoCheckinsWithText30d']),
    ...batchCards(copy.batch41Tools, ['newMembers14d', 'newPublicMembers14d', 'newMembersWithInterests14d', 'emptyRecMeetupsUpcoming', 'emptyRecChallengesOpen', 'emptyRecGroupsActive', 'scheduleConflictMembers', 'scheduleConflictPairs', 'scheduleConflicts7d']),
    ...batchCards(copy.batch42Tools, ['pairMeetupsUpcoming', 'pairSharedPairsUpcoming', 'pairAttendeesUpcoming', 'handoverGroupsWithSuccessor', 'handoverGroupsHostOnly', 'handoverGroupsNoManager', 'retryEnded90d', 'retryWithNextEdition90d', 'retryCreators90d']),
    ...batchCards(copy.batch43Tools, ['trendTaggedPosts7d', 'trendRisingTags7d', 'trendTagAuthors7d', 'summaryConversations30d', 'summaryMessages30d', 'summarySenders30d', 'quietNightNotifications7d', 'quietNightMembers7d', 'quietNightSharePercent7d']),
    ...batchCards(copy.batch44Tools, ['strongProfiles', 'averageWeightedCompleteness', 'profilesMissingPhoto', 'recommendableMembers', 'recommendableWithCity', 'recommendableWithFeatured', 'hostMemberships', 'moderatorMemberships', 'pendingMemberships']),
    ...batchCards(copy.batch45Tools, ['shortsNew7d', 'shortsAuthors7d', 'shortsEngagement7d', 'searchTopics30d', 'searchTopicPosts30d', 'searchTopicAuthors30d', 'overviewGroups30d', 'overviewMeetupsUpcoming', 'overviewPosts7d']),
    ...batchCards(copy.batch46Tools, ['reviewRequests7d', 'reviewRequestUnread', 'reviewRequestMembers7d', 'reportGroups30d', 'reportBoardPosts30d', 'reportNewMembers30d', 'cheerComments7d', 'cheerAuthors7d', 'cheeredCheckins7d']),
    ...batchCards(copy.batch47Tools, ['spotlightMembersWithInterests', 'spotlightMembers3Plus', 'spotlightDistinctInterests', 'composeTaggedPosts30d', 'composeTopicAuthors30d', 'composeMultiTopicPosts30d', 'badgeAuthors5PlusPosts', 'badgeAuthors50PlusReactions', 'badgeAuthors20PlusComments']),
    ...batchCards(copy.batch48Tools, ['placeUpcomingWithPlace', 'placeDistinctUpcoming', 'placeRepeatUpcoming', 'onboardingNewMembers30d', 'onboardingGroupsWithNew30d', 'onboardingPendingApprovals', 'goalChallengesCreated30d', 'goalShortChallenges', 'goalLongChallenges']),
    ...batchCards(copy.batch49Tools, ['regionWeekMeetups7d', 'regionWeekRegions7d', 'regionWeekTodayMeetups']),
    { key: 'followingPosts7d', label: copy.batch49Tools.adminFollowingActivityPosts7d, value: stats.followingPosts7d },
    ...batchCards(copy.batch49Tools, ['followingAuthors7d', 'followingPhotoPosts7d', 'collectionSaved30d', 'collectionSavedMembers30d', 'collectionSavedPhoto30d']),
    ...batchCards(copy.batch51Tools, ['weekendMeetups', 'weekendFreeMeetups', 'weekendHosts', 'hostTrustReviewedHosts', 'hostTrustProvenHosts', 'hostTrustReviews90d', 'categoryBoardPosts30d', 'categoryActiveGroups30d', 'categoryDistinct30d']),
    { key: 'questionBoostAnswers7d', label: copy.batch52Tools.adminQuestionAnswers7d, value: stats.questionBoostAnswers7d },
    { key: 'questionBoostAuthors7d', label: copy.batch52Tools.adminQuestionAuthors7d, value: stats.questionBoostAuthors7d },
    { key: 'questionBoostReactions7d', label: copy.batch52Tools.adminQuestionReactions7d, value: stats.questionBoostReactions7d },
    ...batchCards(copy.batch52Tools, ['categoryMeetupTopicsUpcoming', 'categoryGroupTopics', 'categoryChallengeTopicsActive', 'greetingMeetupsUpcoming', 'greetingGoingMembersUpcoming', 'greetingMeetupsSoon7d', 'rankingBoardAuthors30d', 'rankingGroups3PlusAuthors30d', 'rankingBoardPosts30d', 'calendarCheckins7d', 'calendarMembers7d', 'calendarChallenges7d']),
    { key: 'weeklyBoostPosts7d', label: copy.batch52Tools.adminWeeklyPosts7d, value: stats.weeklyBoostPosts7d },
    { key: 'weeklyBoostAuthors7d', label: copy.batch52Tools.adminWeeklyAuthors7d, value: stats.weeklyBoostAuthors7d },
    { key: 'weeklyBoostReactions7d', label: copy.batch52Tools.adminWeeklyReactions7d, value: stats.weeklyBoostReactions7d },
    ...batchCards(copy.batch53Tools, ['newPosts24h', 'newPostAuthors24h', 'newPhotoPosts24h', 'searchMeetupsSoon7d', 'searchGroupsReal', 'searchChallengesActive', 'prepMeetupsSoon7d', 'prepGoingMembersSoon7d', 'prepMeetupsWithLocationSoon7d', 'announcementPosts30d', 'announcementGroups30d', 'announcementPinned', 'participantCheerComments7d', 'participantCheerMembers7d', 'participantCheerCheckins7d', 'cleanupMessages7d', 'cleanupMessageSenders7d', 'cleanupMessageConversations7d']),
    ...batchCards(copy.batch54Tools, ['groupNewsGroupsUpcoming', 'groupNewsMeetups7d', 'groupNewsGroupsQuiet', 'freeMeetupsUpcoming', 'freeMeetupsSoon7d', 'freeMeetupsWithSeats', 'reviewHighlights90d']),
    { key: 'reviewHighlightPositive90d', label: copy.batch54Tools.adminReviewPositive90d, value: stats.reviewHighlightPositive90d },
    ...batchCards(copy.batch54Tools, ['reviewEvents90d', 'popularBoardPosts30d', 'popularPhotoPosts30d', 'popularAuthors30d', 'forecastActiveChallenges', 'forecastEnding7d', 'forecastCheckinMembers7d', 'notifCategory7d', 'notifCategoryUnread7d', 'notifActionNeeded7d']),
    ...batchCards(copy.batch55Tools, ['photoCollectionPosts7d', 'photoCollectionAuthors7d', 'photoCollectionImages7d', 'weeklyChallengesStarting7d', 'weeklyChallengesEnding7d', 'weeklyChallengeParticipants', 'reviewTrustReviews90d', 'reviewTrustAttendeeMatched90d', 'reviewTrustEvents90d', 'rulesConsentAnnouncements90d', 'rulesGroups90d', 'rulesAnnouncements30d', 'followerNew7d', 'followerMutualPairs', 'followerSummaryActiveAuthors7d', 'composePhotoPosts30d', 'composeMultiPhotoPosts30d', 'composePhotoAuthors30d']),
    ...batchCards(copy.batch56Tools, ['recGroupsActive', 'recGroupsWithUpcoming', 'recGroupsOpenJoin', 'closingMeetups7d', 'closingMeetupsNearFull', 'closingMeetupsWaitlisted', 'regionMeetupsUpcoming', 'regionAttendeesUpcoming', 'regionCitiesKnown', 'groupNewMeetups7d', 'groupNewMeetupGroups7d', 'groupNewMeetupGoing', 'rankingChallengesActive', 'rankingParticipantsActive', 'rankingCheckins7d', 'commentActivity7d', 'commentAuthors7d', 'commentReplies7d']),
    ...batchCards(copy.batch57Tools, ['todoActiveChallenges', 'todoActiveParticipants', 'todoCheckinsToday', 'newGroups30d', 'newGroups7d', 'newGroupsOpenJoin', 'matchMeetupsUpcoming', 'matchPairsUpcoming', 'matchAttendeesUpcoming', 'boardTopicPosts30d', 'boardTopicGroups30d', 'boardTopicKinds30d', 'weekdayCheckins30d', 'weekdayCheckinMembers30d', 'weekdayActiveChallenges', 'savedPosts7d', 'savedMembers7d', 'savedDistinctPosts7d']),
    ...batchCards(copy.batch58Tools, ['commentHeavyPosts7d', 'commentHeavyComments7d', 'commentHeavyAuthors7d', 'regionGroupsUpcoming', 'regionKindsUpcoming', 'regionMeetupsLocatedUpcoming', 'hostOtherHostsUpcoming', 'hostOtherMeetupsUpcoming', 'hostOtherGoingUpcoming', 'anniversaryMembers30d', 'anniversaryGroups30d', 'anniversaryActiveMembers', 'participantActive7d', 'participantCheckedToday', 'participantNeverStarted', 'attendanceBoostAttended90d', 'attendanceBoostMembers90d', 'attendanceBoostRate90d']),
    ...batchCards(copy.batch59Tools, ['weekScheduleMeetups7d', 'weekScheduleMembers7d', 'weekScheduleDeadlines7d', 'popularTopicMeetupsUpcoming', 'popularTopicKindsUpcoming', 'popularTopicGoingUpcoming', 'newAttendeeGoingUpcoming', 'newAttendeeMeetupsUpcoming', 'newAttendeeMembers30d', 'opsBoostJoins30d', 'opsBoostBoardPosts30d', 'opsBoostPendingRequests', 'photoHighlightPhotos30d', 'photoHighlightMembers30d', 'photoHighlightCheered30d', 'groupChatMessages7d', 'groupChatSenders7d', 'groupChatConversations7d']),
    ...batchCards(copy.batch60Tools, ['commentHighlightComments7d', 'commentHighlightCommenters7d', 'commentHighlightReplies7d', 'todayMeetupsToday', 'todayMeetupsGoing', 'todayMeetupsFree', 'groupRegionMembersKnown', 'groupRegionKinds', 'groupRegionGroups', 'myRecordCheckins30d', 'myRecordPhoto30d', 'myRecordMembers30d']),
    ...batchCards(copy.batch61Tools, ['followingFreshPosts7d', 'followingFreshAuthors7d', 'followingFreshPhoto7d', 'weekendChallenges', 'weekendChallengeParticipants', 'weekendChallengeStarting', 'roleGoingUpcoming', 'roleManagersGoingUpcoming', 'roleWaitlistedUpcoming', 'boardGalleryPhotos30d', 'boardGalleryAuthors30d', 'boardGalleryGroups30d', 'cheerHighlightCheers7d', 'cheerHighlightAuthors7d', 'cheerHighlightCheckins7d', 'reactionPosts30d', 'reactionLikes30d', 'reactionComments30d']),
    ...batchCards(copy.batch62Tools, ['recChallengeOpen', 'recChallengeParticipants', 'recChallengeStarting7d', 'newMeetups7d', 'newMeetupGoing', 'newMeetupFree7d', 'attendeeActivityActive', 'attendeeActivityPosts30d', 'attendeeActivityComments30d', 'groupInterestMembers', 'groupInterestKinds', 'groupInterestGroups', 'participantRegionKnown', 'participantRegionKinds', 'participantRegionChallenges', 'myGroupActiveMemberships', 'myGroupManagerMemberships', 'myGroupBoardPosts30d']),
    ...batchCards(copy.batch63Tools, ['topicNewPosts7d', 'topicNewKinds7d', 'topicNewAuthors7d', 'myRegionMeetupsUpcoming', 'myRegionKindsUpcoming', 'myRegionGoingUpcoming', 'reviewAuthors90d', 'reviewAuthorReviews90d', 'reviewAuthorEvents90d', 'memberJoins30d', 'memberJoinsPrev30d', 'memberJoinGroups30d', 'checkinTime30d', 'checkinTimeMembers30d', 'checkinTimePeakShare30d', 'followingPairsActive', 'followingMembersActive', 'followingActivityPosts7d']),
    ...batchCards(copy.batch64Tools, ['monthPosts', 'monthPostAuthors', 'monthPhotoPosts', 'categoryChallengesActive', 'categoryChallengeKinds', 'categoryChallengeParticipants', 'followPickMeetupsUpcoming', 'followPickGoingUpcoming', 'followPickPairsActive', 'boardQuestions30d', 'boardQuestionGroups30d', 'boardQuestionAuthors30d', 'photoCheckinTime30d', 'photoCheckinTimeMembers30d', 'photoCheckinPeakShare30d', 'notifWeek7d', 'notifWeekUnread7d', 'notifWeekMembers7d']),
    ...batchCards(copy.batch65Tools, ['topicWeekPosts7d', 'topicWeekKinds7d', 'topicWeekRising7d', 'groupCategoryGroups', 'groupCategoryKinds', 'groupCategoryOpen', 'placeRegionMeetupsUpcoming', 'placeRegionKindsUpcoming', 'placeRegionGoingUpcoming', 'memberFollowMembershipsActive', 'memberFollowMembersActive', 'memberFollowPairsActive', 'participantInterestParticipants', 'participantInterestKnown', 'participantInterestKinds', 'messageWeek7d', 'messageWeekSenders7d', 'messageWeekConversations7d']),
    ...batchCards(copy.batch66Tools, ['reasonMeetupsUpcoming', 'reasonFreeUpcoming', 'reasonSoonUpcoming', 'groupRankGroups', 'groupRankWithUpcoming', 'groupRankUpcomingMeetups', 'regionMatchGoingUpcoming', 'regionMatchKnownCityMembers', 'regionMatchCityKinds', 'boardReviewPosts30d', 'boardReviewGroups30d', 'boardReviewAuthors30d', 'streakCheckins30d', 'streakMembers30d', 'streakLongMembers', 'myGroupMeetupActiveGroups', 'myGroupMeetupsUpcoming', 'myGroupGoingUpcoming']),
    ...batchCards(copy.batch67Tools, ['authorPosts30d', 'authorActive30d', 'authorReactions30d', 'regionRankMeetupsUpcoming', 'regionRankKindsUpcoming', 'regionRankGoingUpcoming', 'reviewTrendReviews90d', 'reviewTrendAverage90d', 'reviewTrendPositive90d', 'memberRoleActive', 'memberRoleManagers', 'memberRolePending', 'participantFollowParticipants', 'participantFollowPairs', 'participantFollowFollowingPairs', 'myInterestMembers', 'myInterestKinds', 'myInterestPosts30d']),
    ...batchCards(copy.batch68Tools, ['groupWeekMeetups7d', 'groupWeekGroups7d', 'groupWeekGoing7d', 'challengeCategoryOpen', 'challengeCategoryKinds', 'challengeCategoryParticipants', 'attendeeReviewReviews90d', 'attendeeReviewAttendees90d', 'attendeeReviewAverage90d', 'boardAuthorPosts30d', 'boardAuthorAuthors30d', 'boardAuthorGroups30d', 'checkinTextCheckins30d', 'checkinTextWithText30d', 'checkinTextAuthors30d', 'commentReactionReplies30d', 'commentReactionReplied30d', 'commentReactionRepliers30d']),
    ...[copy.batch69Tools, copy.batch70Tools, copy.batch71Tools,
      copy.batch72Tools, copy.batch73Tools,
      copy.batch74Tools, copy.batch75Tools, copy.batch76Tools,
      copy.batch77Tools, copy.batch78Tools, copy.batch79Tools,
      copy.batch80Tools, copy.batch81Tools, copy.batch82Tools,
      copy.batch83Tools, copy.batch84Tools, copy.batch85Tools,
      copy.batch86Tools, copy.batch87Tools,
      copy.batch88Tools, copy.batch89Tools,
      copy.batch90Tools, copy.batch91Tools,
      copy.batch92Tools, copy.batch93Tools,
      copy.batch94Tools, copy.batch95Tools,
      copy.batch96Tools, copy.batch97Tools,
      copy.batch98Tools, copy.batch99Tools,
      copy.batch100Tools, copy.batch101Tools,
      copy.batch102Tools, copy.batch103Tools,
      copy.batch104Tools, copy.batch105Tools,
      copy.batch106Tools, copy.batch107Tools,
      copy.batch108Tools, copy.batch109Tools,
      copy.batch110Tools, copy.batch111Tools,
      copy.batch112Tools, copy.batch113Tools,
      copy.batch114Tools,
      copy.batch115Tools,
      copy.batch116Tools,
      copy.batch117Tools,
      copy.batch118Tools,
      copy.batch119Tools,
      copy.batch120Tools,
      copy.batch121Tools,
      copy.batch122Tools,
      copy.batch123Tools,
      copy.batch124Tools,
      copy.batch125Tools,
      copy.batch126Tools,
      copy.batch127Tools,
      copy.batch128Tools,
      copy.batch129Tools,
      copy.batch130Tools,
      copy.batch131Tools,
      copy.batch132Tools,
      copy.batch133Tools,
      copy.batch134Tools,
      copy.batch135Tools,
      copy.batch136Tools,
      copy.batch137Tools,
      copy.batch138Tools,
      copy.batch139Tools,
      copy.batch140Tools, copy.batch141Tools,
      copy.batch142Tools, copy.batch143Tools,
      copy.batch144Tools, copy.batch145Tools,
      copy.batch146Tools, copy.batch147Tools,
      copy.batch148Tools, copy.batch149Tools,
      copy.batch150Tools, copy.batch151Tools,
      copy.batch152Tools, copy.batch153Tools,
      copy.batch154Tools, copy.batch155Tools,
      copy.batch156Tools, copy.batch157Tools,
      copy.batch158Tools, copy.batch159Tools,
      copy.batch160Tools, copy.batch163Tools,
      copy.batch164Tools, copy.batch165Tools, copy.direction169].flatMap(derivedCards),
  ] : [];

  const formatMinutes = (value: number | null): string => {
    if (value === null) return copy.admin.metricsPreparing;
    if (value < 60) {
      return copy.admin.metricsMinutes.replace('{count}', String(Math.round(value)));
    }
    if (value < 24 * 60) {
      return copy.admin.metricsHours.replace('{count}', (value / 60).toFixed(1));
    }
    return copy.admin.metricsDays.replace('{count}', (value / (24 * 60)).toFixed(1));
  };
  const formatRate = (value: number | null): string => (value === null
    ? copy.admin.metricsPreparing
    : `${(value * 100).toFixed(1)}%`);
  const metricItems: { label: string; value: string; hint?: string }[] = metrics ? [
    {
      label: copy.admin.metricsConnected,
      value: `${metrics.connectedCount.toLocaleString(locale)} / ${metrics.sampleSize.toLocaleString(locale)}`,
    },
    { label: copy.admin.metricsMedian, value: formatMinutes(metrics.medianMinutes) },
    {
      label: copy.admin.metricsMedianMeetup,
      value: formatMinutes(metrics.medianMinutesByKind.meetup),
      hint: `n=${metrics.countByKind.meetup}`,
    },
    {
      label: copy.admin.metricsMedianPost,
      value: formatMinutes(metrics.medianMinutesByKind.post),
      hint: `n=${metrics.countByKind.post}`,
    },
    {
      label: copy.admin.metricsMedianMessage,
      value: formatMinutes(metrics.medianMinutesByKind.message),
      hint: `n=${metrics.countByKind.message}`,
    },
    {
      label: copy.admin.metricsFirstDay,
      value: formatRate(metrics.firstDayRate),
      hint: `n=${metrics.firstDayEligible}`,
    },
    {
      label: copy.admin.metricsSevenDay,
      value: formatRate(metrics.sevenDayReturnRate),
      hint: `n=${metrics.sevenDayEligible}`,
    },
    {
      label: copy.admin.metricsOnboarding,
      value: formatRate(stats
        ? onboardingCompletionRate(stats.onboardingCompleted, stats.onboardingSkipped)
        : null),
      hint: copy.admin.metricsOnboardingNote,
    },
    {
      label: copy.admin.metricsSignup,
      value: formatRate(metrics.signupCompletionRate),
      hint: copy.admin.metricsSignupNote,
    },
  ] : [];

  const trendLabels: Record<TrendMetricKey, string> = {
    members: copy.adminTools.trendMembers,
    posts: copy.adminTools.trendPosts,
    meetups: copy.adminTools.trendMeetups,
    challenges: copy.adminTools.trendChallenges,
    reports: copy.adminTools.trendReports,
  };
  const facets = useMemo(() => reportFacets(reports ?? []), [reports]);
  const visibleReports = useMemo(() => filterReportQueue(reports ?? [], {
    reason: queueReason, targetType: queueType, search: queueSearch, sort: queueSort,
  }), [reports, queueReason, queueType, queueSearch, queueSort]);
  const targetCounts = useMemo(() => reportTargetCounts(reports ?? []), [reports]);
  const connectionGroups = useMemo(
    () => (stats ? connectionChecklist(stats) : []), [stats],
  );
  const statLabelByKey = useMemo(
    () => new Map(statItems.map((item) => [item.key, item.label])),
    // statItems is rebuilt each render from stats/copy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stats, copy],
  );

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'reports', label: copy.admin.tabReports },
    { id: 'members', label: copy.admin.tabMembers },
    { id: 'support', label: copy.myTools.adminTabSupport },
    { id: 'seed', label: copy.seed.tab },
    { id: 'revenue', label: copy.admin.tabRevenue },
    { id: 'ops', label: copy.ops.tab },
    { id: 'audit', label: copy.admin.tabAudit },
  ];

  return (
    <div className="feed-shell admin-shell">
      <header className="feed-header">
        <strong className="feed-brand">MOA<span className="brand-fans">FANS</span></strong>
        <span className="feed-header-title">{copy.admin.title}</span>
        <span className="admin-email">{email}</span>
        <button type="button" className="feed-logout" onClick={onLogout}>
          {copy.header.logout}
        </button>
      </header>

      <main id="main-content" tabIndex={-1} className="feed-main admin-main">
        <p className="meetup-label">{copy.admin.eyebrow}</p>
        <h2 className="meetup-title">{copy.admin.title}</h2>

        {stats && (
          <div className="admin-stats">
            {statItems.map((item) => (
              <div key={item.label} className="admin-stat">
                <strong>{item.value === null ? '—' : item.value.toLocaleString(locale)}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        )}

        {metrics && (
          <section className="admin-metrics" aria-label={copy.admin.metricsTitle}>
            <h3 className="home-section-title">{copy.admin.metricsTitle}</h3>
            <p className="feed-sample-note">
              {copy.admin.metricsNote}{' '}
              {copy.admin.metricsSample.replace('{count}', String(metrics.sampleSize))}
              {metrics.truncated ? ` · ${copy.admin.metricsTruncated}` : ''}
            </p>
            <div className="admin-stats">
              {metricItems.map((item) => (
                <div key={item.label} className="admin-stat">
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                  {item.hint && <span>{item.hint}</span>}
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="admin-metrics" aria-label={copy.adminTools.trendTitle}>
          <h3 className="home-section-title">{copy.adminTools.trendTitle}</h3>
          <p className="feed-sample-note">
            {copy.adminTools.trendNote}
            {trend?.truncated ? ` · ${copy.adminTools.trendTruncated}` : ''}
          </p>
          <div className="admin-actions admin-export-actions">
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                className={trendDays === days ? 'feed-chip is-on' : 'feed-chip'}
                aria-pressed={trendDays === days}
                onClick={() => setTrendDays(days)}
              >
                {days === 7 ? copy.adminTools.trend7d : copy.adminTools.trend30d}
              </button>
            ))}
            <button
              type="button"
              className="feed-chip"
              disabled={!stats}
              onClick={() => downloadCsv('moa-admin-stats.csv', statsCsv(statItems, {
                metric: copy.adminTools.csvMetric,
                value: copy.adminTools.csvValue,
                preparing: copy.admin.metricsPreparing,
              }))}
            >
              {copy.adminTools.exportStats}
            </button>
            <button
              type="button"
              className="feed-chip"
              disabled={!trend}
              onClick={() => trend && downloadCsv(
                `moa-admin-trend-${trend.days}d.csv`,
                trendCsv(trend, {
                  ...trendLabels,
                  date: copy.adminTools.csvDate,
                  preparing: copy.admin.metricsPreparing,
                }),
              )}
            >
              {copy.adminTools.exportTrend}
            </button>
          </div>
          {trend === null ? (
            <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
              <div className="feed-skeleton-card">
                <div className="feed-skeleton-line short" />
                <div className="feed-skeleton-line" />
              </div>
            </div>
          ) : (
            <div className="admin-trend">
              {TREND_METRICS.map((metric) => {
                const max = trendMax(trend.points, metric);
                const unavailable = trend.unavailable.includes(metric);
                return (
                  <div key={metric} className="admin-trend-row">
                    <span className="admin-trend-label">{trendLabels[metric]}</span>
                    {unavailable ? (
                      <span className="admin-trend-preparing">
                        {copy.adminTools.trendPreparing}
                      </span>
                    ) : (
                      <span
                        className="admin-trend-bars"
                        role="img"
                        aria-label={`${trendLabels[metric]}: ${trend.points
                          .map((point) => `${point.date} ${point[metric] ?? 0}`).join(', ')}`}
                      >
                        {trend.points.map((point) => (
                          <span
                            key={point.date}
                            className="admin-trend-bar"
                            title={`${point.date}: ${point[metric] ?? 0}`}
                            style={{
                              height: `${max === 0 ? 4 : Math.max(4, ((point[metric] ?? 0) / max) * 100)}%`,
                            }}
                          />
                        ))}
                      </span>
                    )}
                    <span className="admin-trend-total">
                      {unavailable
                        ? '—'
                        : trend.points.reduce((sum, point) => sum + (point[metric] ?? 0), 0)
                          .toLocaleString(locale)}
                    </span>
                  </div>
                );
              })}
              <div className="admin-trend-dates">
                <span>{trend.points[0]?.date}</span>
                <span>{trend.points[trend.points.length - 1]?.date}</span>
              </div>
            </div>
          )}
        </section>

        {stats && (
          <section className="admin-metrics" aria-label={copy.adminTools.connectionTitle}>
            <h3 className="home-section-title">{copy.adminTools.connectionTitle}</h3>
            <p className="feed-sample-note">{copy.adminTools.connectionNote}</p>
            <ul className="admin-connection-list">
              {connectionGroups.map((group) => (
                <li key={group.key} className="admin-connection">
                  <span className="admin-connection-name">
                    {copy.adminTools.connectionGroups[group.key]}
                  </span>
                  <span className="admin-connection-count">
                    {copy.adminTools.connectionReady
                      .replace('{ready}', String(group.ready))
                      .replace('{total}', String(group.total))}
                  </span>
                  <span className="admin-connection-detail">
                    {group.preparing.length === 0
                      ? copy.adminTools.connectionAllReady
                      : copy.adminTools.connectionPreparing.replace(
                        '{items}',
                        group.preparing
                          .map((key) => statLabelByKey.get(key) ?? key)
                          .join(', '),
                      )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="feed-chips admin-filters" role="tablist" aria-label={copy.admin.title}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {actionError && <p className="feed-compose-error" role="alert">{actionError}</p>}
        {notice && <p className="report-done" role="status">{notice}</p>}

        {tab === 'reports' && (
          <>
            <div className="feed-chips admin-filters" role="tablist" aria-label={copy.admin.reports}>
              {STATUS_FILTERS.map((status) => (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={filter === status}
                  className={filter === status ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => {
                    setFilter(status); setSelectedId(null); setCheckedReports([]);
                  }}
                >
                  {statusLabel(status)}
                </button>
              ))}
            </div>

            <div className="admin-queue-tools">
              <input
                className="admin-search admin-queue-search"
                type="search"
                value={queueSearch}
                placeholder={copy.adminTools.queueSearch}
                aria-label={copy.adminTools.queueSearch}
                onChange={(event) => setQueueSearch(event.target.value)}
              />
              <select
                className="admin-queue-select"
                value={queueReason}
                aria-label={copy.adminTools.queueReasonAll}
                onChange={(event) => setQueueReason(event.target.value)}
              >
                <option value="">{copy.adminTools.queueReasonAll}</option>
                {facets.reasons.map((reason) => (
                  <option key={reason} value={reason}>{reason}</option>
                ))}
              </select>
              <select
                className="admin-queue-select"
                value={queueType}
                aria-label={copy.adminTools.queueTypeAll}
                onChange={(event) => setQueueType(event.target.value)}
              >
                <option value="">{copy.adminTools.queueTypeAll}</option>
                {facets.targetTypes.map((type) => (
                  <option key={type} value={type}>
                    {copy.admin.targetType[type as keyof typeof copy.admin.targetType] ?? type}
                  </option>
                ))}
              </select>
              <select
                className="admin-queue-select"
                value={queueSort}
                aria-label={copy.adminTools.queueSortNewest}
                onChange={(event) => setQueueSort(
                  event.target.value as ReportQueueFilter['sort'],
                )}
              >
                <option value="newest">{copy.adminTools.queueSortNewest}</option>
                <option value="oldest">{copy.adminTools.queueSortOldest}</option>
                <option value="mostReported">{copy.adminTools.queueSortMostReported}</option>
              </select>
              <button
                type="button"
                className="feed-chip"
                disabled={visibleReports.length === 0}
                onClick={() => downloadCsv('moa-admin-reports.csv', reportsCsv(visibleReports, {
                  createdAt: copy.adminTools.csvCreatedAt,
                  targetType: copy.adminTools.csvTargetType,
                  targetId: copy.adminTools.csvTargetId,
                  reason: copy.adminTools.csvReason,
                  status: copy.adminTools.csvStatus,
                  sameTarget: copy.adminTools.csvSameTarget,
                }))}
              >
                {copy.adminTools.exportReports}
              </button>
            </div>

            {visibleReports.length > 0 && (
              <div className="admin-actions admin-bulk-actions">
                <button
                  type="button"
                  className="feed-chip"
                  onClick={() => setCheckedReports(visibleReports.map((r) => r.id))}
                >
                  {copy.adminTools.selectVisible}
                </button>
                <button
                  type="button"
                  className="feed-chip"
                  disabled={checkedReports.length === 0}
                  onClick={() => setCheckedReports([])}
                >
                  {copy.adminTools.clearSelection}
                </button>
                <span className="admin-bulk-count">
                  {copy.adminTools.selectedCount.replace(
                    '{count}', String(checkedReports.length),
                  )}
                </span>
                {NEXT_STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    className="feed-chip"
                    disabled={bulkBusy || checkedReports.length === 0}
                    onClick={() => void handleBulkStatus(status)}
                  >
                    {copy.adminTools.bulkMark.replace('{status}', statusLabel(status))}
                  </button>
                ))}
              </div>
            )}

            {failed ? (
              <section className="feed-error" role="alert">
                <p>{copy.admin.loadError}</p>
                <button type="button" onClick={() => void load(filter)}>{copy.admin.retry}</button>
              </section>
            ) : reports === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : reports.length === 0 ? (
              <p className="feed-empty">{copy.admin.empty}</p>
            ) : visibleReports.length === 0 ? (
              <p className="feed-empty">{copy.adminTools.queueEmpty}</p>
            ) : (
              <ul className="admin-report-list">
                {visibleReports.map((report) => (
                  <li key={report.id} className="admin-report">
                    <div className="admin-report-row">
                      <input
                        type="checkbox"
                        className="admin-report-check"
                        aria-label={copy.adminTools.selectReport}
                        checked={checkedReports.includes(report.id)}
                        onChange={(event) => setCheckedReports((prev) => (
                          event.target.checked
                            ? [...prev, report.id]
                            : prev.filter((id) => id !== report.id)
                        ))}
                      />
                      <button
                        type="button"
                        className="admin-report-head"
                        aria-expanded={selectedId === report.id}
                        onClick={() => setSelectedId(selectedId === report.id ? null : report.id)}
                      >
                        <span className="admin-report-type">
                          {copy.admin.targetType[report.targetType as keyof typeof copy.admin.targetType]
                            ?? report.targetType}
                        </span>
                        <span className="admin-report-reason">
                          {report.reason}
                          {(targetCounts.get(reportTargetKey(report)) ?? 1) > 1 && (
                            <span className="admin-report-group">
                              {' · '}{copy.adminTools.sameTarget.replace(
                                '{count}',
                                String(targetCounts.get(reportTargetKey(report))),
                              )}
                            </span>
                          )}
                        </span>
                        <span className="admin-report-status">{statusLabel(report.status)}</span>
                        <span className="admin-report-date">
                          {formatDate(report.createdAt, locale)}
                        </span>
                      </button>
                    </div>
                    {selected?.id === report.id && (
                      <div className="admin-report-detail">
                        <p className="admin-detail-label">{copy.admin.snapshot}</p>
                        <pre className="admin-snapshot">
                          {JSON.stringify(report.snapshot, null, 2)}
                        </pre>
                        <p className="admin-detail-meta">
                          {copy.admin.targetId}: {report.targetId}
                          {' · '}{copy.admin.reporterId}: {report.reporterId}
                        </p>
                        {media.length > 0 && (
                          <>
                            <p className="admin-detail-label">{copy.admin.mediaTitle}</p>
                            <div className="admin-media-grid">
                              {media.map((item) => (
                                <figure key={item.id} className="admin-media">
                                  {item.url && (
                                    <img
                                      src={item.url}
                                      alt=""
                                      className={item.moderationStatus === 'blurred'
                                        ? 'admin-media-img is-blurred' : 'admin-media-img'} loading="lazy" decoding="async" />
                                  )}
                                  <figcaption>
                                    {item.moderationStatus === 'blurred'
                                      ? copy.admin.mediaBlurred : copy.admin.mediaVisible}
                                    <button
                                      type="button"
                                      className="feed-chip"
                                      disabled={busyId === item.id}
                                      onClick={() => void handleMedia(item)}
                                    >
                                      {item.moderationStatus === 'blurred'
                                        ? copy.admin.mediaRestore : copy.admin.mediaBlur}
                                    </button>
                                  </figcaption>
                                </figure>
                              ))}
                            </div>
                          </>
                        )}
                        <div className="admin-actions">
                          {NEXT_STATUSES.filter((s) => s !== report.status).map((status) => (
                            <button
                              key={status}
                              type="button"
                              className="feed-chip"
                              disabled={busyId === report.id}
                              onClick={() => void handleStatus(report, status)}
                            >
                              {copy.admin.markAs.replace('{status}', statusLabel(status))}
                            </button>
                          ))}
                          {report.targetType !== 'profile' && report.targetType !== 'community' && (
                            <button
                              type="button"
                              className="feed-chip admin-danger"
                              disabled={busyId === report.id}
                              onClick={() => void handleDeleteContent(report)}
                            >
                              {copy.admin.deleteContent}
                            </button>
                          )}
                          {reportAuthorId(report) && (
                            <button
                              type="button"
                              className="feed-chip admin-danger"
                              disabled={busyId === report.id}
                              onClick={() => void handleSuspendAuthor(report)}
                            >
                              {copy.admin.suspendAuthor}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === 'seed' && (
          <SeedPanel
            stats={stats}
            onChanged={() => {
              void getAdminStats().then(setStats).catch(() => undefined);
            }}
          />
        )}

        {tab === 'members' && (
          <>
            <input
              className="admin-search"
              type="search"
              value={memberSearch}
              placeholder={copy.admin.memberSearch}
              aria-label={copy.admin.memberSearch}
              onChange={(event) => setMemberSearch(event.target.value)}
            />
            {members === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : members.length === 0 ? (
              <p className="feed-empty">{copy.admin.membersEmpty}</p>
            ) : (
              <ul className="admin-report-list">
                {members.map((member) => (
                  <li key={member.id} className="admin-report">
                    <button
                      type="button"
                      className="admin-report-head"
                      aria-expanded={memberDetail?.member.id === member.id}
                      onClick={() => void openMember(member)}
                    >
                      <span className="admin-report-reason">
                        {member.displayName || member.username} @{member.username}
                        {member.city ? ` · ${member.city}` : ''}
                      </span>
                      {member.suspended && (
                        <span className="admin-report-status admin-danger-text">
                          {copy.admin.suspended}
                        </span>
                      )}
                      <span className="admin-report-date">
                        {formatDate(member.createdAt, locale)}
                      </span>
                    </button>
                    {memberDetail?.member.id === member.id && (
                      <div className="admin-report-detail">
                        <p className="admin-detail-meta">
                          {copy.admin.memberReports}: {memberDetail.reportsAgainst}
                          {member.suspendedUntil && (
                            <> · {copy.admin.suspendedUntil.replace(
                              '{date}',
                              formatDate(member.suspendedUntil, locale),
                            )}</>
                          )}
                        </p>
                        <p className="admin-detail-label">{copy.admin.memberPosts}</p>
                        {memberDetail.posts.length === 0
                          ? <p className="feed-empty">{copy.admin.empty}</p>
                          : memberDetail.posts.map((post) => (
                            <p key={post.id} className="admin-member-post">
                              {post.body}
                              <span className="admin-report-date">
                                {' '}{formatDate(post.createdAt, locale)}
                              </span>
                            </p>
                          ))}
                        <p className="admin-detail-label">{copy.admin.memberSanctions}</p>
                        {memberDetail.sanctions.length === 0
                          ? <p className="feed-empty">{copy.admin.empty}</p>
                          : memberDetail.sanctions.map((sanction) => (
                            <p key={sanction.id} className="admin-member-post">
                              {formatDate(sanction.createdAt, locale)}
                              {sanction.reason ? ` · ${sanction.reason}` : ''}
                              {sanction.revokedAt ? ` · ${copy.admin.unsuspend}` : ''}
                            </p>
                          ))}
                        <input
                          className="admin-search"
                          type="text"
                          value={sanctionReason}
                          placeholder={copy.admin.sanctionReason}
                          aria-label={copy.admin.sanctionReason}
                          onChange={(event) => setSanctionReason(event.target.value)}
                        />
                        <div className="admin-actions">
                          {member.suspended ? (
                            <button
                              type="button"
                              className="feed-chip"
                              disabled={busyId === member.id}
                              onClick={() => void handleUnsuspend(member)}
                            >
                              {copy.admin.unsuspend}
                            </button>
                          ) : (
                            <>
                              <button type="button" className="feed-chip admin-danger"
                                disabled={busyId === member.id}
                                onClick={() => void handleSuspend(member, 7)}>
                                {copy.admin.suspend7}
                              </button>
                              <button type="button" className="feed-chip admin-danger"
                                disabled={busyId === member.id}
                                onClick={() => void handleSuspend(member, 30)}>
                                {copy.admin.suspend30}
                              </button>
                              <button type="button" className="feed-chip admin-danger"
                                disabled={busyId === member.id}
                                onClick={() => void handleSuspend(member, null)}>
                                {copy.admin.suspendPermanent}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === 'revenue' && (
          revenue === null || sponsored === null ? (
            <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
              {[0, 1].map((i) => (
                <div key={i} className="feed-skeleton-card">
                  <div className="feed-skeleton-line short" />
                  <div className="feed-skeleton-line" />
                </div>
              ))}
            </div>
          ) : !revenue.available ? (
            <p className="feed-empty">{copy.admin.revenuePreparing}</p>
          ) : (
            <>
              <div className="admin-stats">
                <div className="admin-stat">
                  <strong>{formatPriceKrw(revenue.paidTotalKrw, locale)}</strong>
                  <span>{copy.admin.statRevenue}</span>
                </div>
                <div className="admin-stat">
                  <strong>{revenue.paidCount.toLocaleString(locale)}</strong>
                  <span>{copy.admin.statPaidOrders}</span>
                </div>
                <div className="admin-stat">
                  <strong>{revenue.activeSubscriptions.toLocaleString(locale)}</strong>
                  <span>{copy.admin.statActiveSubscriptions}</span>
                </div>
                <div className="admin-stat">
                  <strong>{revenue.pendingSponsored.toLocaleString(locale)}</strong>
                  <span>{copy.admin.statPendingSponsored}</span>
                </div>
              </div>
              <h3 className="feed-comments-title">{copy.admin.sponsoredQueue}</h3>
              {sponsored.length === 0 ? (
                <p className="feed-empty">{copy.admin.sponsoredEmpty}</p>
              ) : (
                <ul className="admin-report-list">
                  {sponsored.map((item) => (
                    <li key={item.id} className="admin-report">
                      <div className="admin-report-head">
                        <span className="admin-report-type">
                          {copy.admin.sponsoredStatus[item.status]}
                        </span>
                        <span className="admin-report-reason">@{item.username}</span>
                        <span className="admin-report-date">
                          {formatDateTime(item.createdAt, locale)}
                        </span>
                      </div>
                      <p className="admin-report-snapshot">{item.postBody}</p>
                      <div className="admin-report-actions">
                        {item.status === 'pending' && (
                          <>
                            <button type="button" className="feed-chip is-on"
                              disabled={busyId === item.id}
                              onClick={() => void runAction(item.id, async () => {
                                await decideSponsored(item.id, 'approved');
                                setSponsored(await listSponsoredRequests());
                                setRevenue(await getRevenueSummary());
                              })}>
                              {copy.admin.sponsoredApprove}
                            </button>
                            <button type="button" className="feed-chip"
                              disabled={busyId === item.id}
                              onClick={() => void runAction(item.id, async () => {
                                await decideSponsored(item.id, 'rejected');
                                setSponsored(await listSponsoredRequests());
                                setRevenue(await getRevenueSummary());
                              })}>
                              {copy.admin.sponsoredReject}
                            </button>
                          </>
                        )}
                        {item.status === 'approved' && (
                          <button type="button" className="feed-chip"
                            disabled={busyId === item.id}
                            onClick={() => void runAction(item.id, async () => {
                              await decideSponsored(item.id, 'ended');
                              setSponsored(await listSponsoredRequests());
                            })}>
                            {copy.admin.sponsoredEnd}
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        )}

        {tab === 'support' && (
          <AdminSupportPanel onChanged={() => {
            void getAdminStats().then(setStats).catch(() => undefined);
          }} />
        )}

        {tab === 'ops' && <OpsPanel />}

        {tab === 'audit' && (
          audit === null ? (
            <div className="feed-skeleton" role="status" aria-label={copy.admin.loading}>
              {[0, 1, 2].map((i) => (
                <div key={i} className="feed-skeleton-card">
                  <div className="feed-skeleton-line short" />
                  <div className="feed-skeleton-line" />
                </div>
              ))}
            </div>
          ) : auditMissing ? (
            <p className="feed-empty">{copy.admin.migrationMissing}</p>
          ) : audit.length === 0 ? (
            <p className="feed-empty">{copy.admin.auditEmpty}</p>
          ) : (
            <ul className="admin-report-list">
              {audit.map((entry) => (
                <li key={entry.id} className="admin-report">
                  <div className="admin-report-head admin-audit-head">
                    <span className="admin-report-type">{entry.action}</span>
                    <span className="admin-report-reason">
                      {entry.targetType}{entry.targetId ? ` · ${entry.targetId}` : ''}
                    </span>
                    <span className="admin-report-date">
                      {formatDateTime(entry.createdAt, locale)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </main>
    </div>
  );
}
