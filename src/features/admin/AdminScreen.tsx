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
    { key: 'waitlisted', label: copy.hostTools.adminWaitlisted, value: stats.waitlisted },
    { key: 'announcements', label: copy.hostTools.adminAnnouncements, value: stats.announcements },
    { key: 'reviewRequests', label: copy.hostTools.adminReviewRequests, value: stats.reviewRequests },
    { key: 'challengeAnnouncements', label: copy.challengeTools.adminAnnouncements, value: stats.challengeAnnouncements },
    { key: 'checkinsPendingReview', label: copy.challengeTools.adminReviewPending, value: stats.checkinsPendingReview },
    { key: 'checkinsApproved', label: copy.challengeTools.adminReviewApproved, value: stats.checkinsApproved },
    { key: 'checkinsRejected', label: copy.challengeTools.adminReviewRejected, value: stats.checkinsRejected },
    { key: 'archivedGroups', label: copy.groupTools.adminArchived, value: stats.archivedGroups },
    { key: 'pinnedAnnouncements', label: copy.groupTools.adminPinned, value: stats.pinnedAnnouncements },
    { key: 'groupMembers', label: copy.groupTools.adminGroupMembers, value: stats.groupMembers },
    { key: 'groupPosts', label: copy.groupTools.adminGroupPosts, value: stats.groupPosts },
    { key: 'pinnedMessages', label: copy.messageTools.adminPinned, value: stats.pinnedMessages },
    { key: 'messageReplies', label: copy.messageTools.adminReplies, value: stats.messageReplies },
    { key: 'groupChatAnnouncements', label: copy.messageTools.adminAnnouncements, value: stats.groupChatAnnouncements },
    { key: 'notificationsUnread', label: copy.notificationTools.adminUnread, value: stats.notificationsUnread },
    { key: 'notifications7d', label: copy.notificationTools.adminLast7d, value: stats.notifications7d },
    { key: 'notificationPreferenceRows', label: copy.notificationTools.adminPreferenceRows, value: stats.notificationPreferenceRows },
    { key: 'completeProfiles', label: copy.profileTools.adminCompleteProfiles, value: stats.completeProfiles },
    { key: 'averageCompleteness', label: copy.profileTools.adminAverageCompleteness, value: stats.averageCompleteness },
    { key: 'profilesWithPrimary', label: copy.profileTools.adminWithPrimary, value: stats.profilesWithPrimary },
    { key: 'hiddenPosts', label: copy.feedTools.adminHidden, value: stats.hiddenPosts },
    { key: 'notInterestedSignals', label: copy.feedTools.adminNotInterested, value: stats.notInterestedSignals },
    { key: 'pinnedPosts', label: copy.feedTools.adminPinnedPosts, value: stats.pinnedPosts },
    { key: 'exploreUpcoming30d', label: copy.exploreTools.adminUpcoming30d, value: stats.exploreUpcoming30d },
    { key: 'exploreRegions', label: copy.exploreTools.adminRegions, value: stats.exploreRegions },
    { key: 'exploreActiveCategories', label: copy.exploreTools.adminActiveCategories, value: stats.exploreActiveCategories },
    { key: 'shorts', label: copy.shorts.adminShorts, value: stats.shorts },
    { key: 'shortsLikes', label: copy.shorts.adminShortsLikes, value: stats.shortsLikes },
    { key: 'shortsComments', label: copy.shorts.adminShortsComments, value: stats.shortsComments },
    { key: 'shortsOpenReports', label: copy.shorts.adminShortsOpenReports, value: stats.shortsOpenReports },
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
    { key: 'supportTotal', label: copy.myTools.adminSupportTotal, value: stats.supportTotal },
    { key: 'supportOpen', label: copy.myTools.adminSupportOpen, value: stats.supportOpen },
    { key: 'supportAnswered', label: copy.myTools.adminSupportAnswered, value: stats.supportAnswered },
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
    { key: 'invites7d', label: copy.inviteTools.adminInvites7d, value: stats.invites7d },
    { key: 'invites30d', label: copy.inviteTools.adminInvites30d, value: stats.invites30d },
    { key: 'inviteCommunityJoins', label: copy.inviteTools.adminInviteCommunity, value: stats.inviteCommunityJoins },
    { key: 'inviteFriendJoins', label: copy.inviteTools.adminInviteFriend, value: stats.inviteFriendJoins },
    { key: 'distinctInviters', label: copy.inviteTools.adminInviters, value: stats.distinctInviters },
    { key: 'achievementMembers', label: copy.achievementTools.adminMembersWith, value: stats.achievementMembers },
    { key: 'achievementsEarned', label: copy.achievementTools.adminTotalEarned, value: stats.achievementsEarned },
    { key: 'averageLevel', label: copy.achievementTools.adminAverageLevel, value: stats.averageLevel },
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
    { key: 'challengeClosingSoon', label: copy.batch3Tools.adminChallengeClosingSoon, value: stats.challengeClosingSoon },
    { key: 'challengeActiveParticipants', label: copy.batch3Tools.adminChallengeActiveParticipants, value: stats.challengeActiveParticipants },
    { key: 'notificationExact7d', label: copy.batch4Tools.adminNotificationExact7d, value: stats.notificationExact7d },
    { key: 'notificationListOnly7d', label: copy.batch4Tools.adminNotificationListOnly7d, value: stats.notificationListOnly7d },
    { key: 'notificationUnreadTotal', label: copy.batch4Tools.adminNotificationUnread, value: stats.notificationUnreadTotal },
    { key: 'messages7d', label: copy.batch4Tools.adminMessages7d, value: stats.messages7d },
    { key: 'messageReplies7d', label: copy.batch4Tools.adminMessageReplies7d, value: stats.messageReplies7d },
    { key: 'profilesShareable', label: copy.batch4Tools.adminProfilesShareable, value: stats.profilesShareable },
    { key: 'weeklyPosts7d', label: copy.batch5Tools.adminWeeklyPosts7d, value: stats.weeklyPosts7d },
    { key: 'weeklyActiveAuthors7d', label: copy.batch5Tools.adminWeeklyActiveAuthors7d, value: stats.weeklyActiveAuthors7d },
    { key: 'exploreCategorizedPosts7d', label: copy.batch5Tools.adminExploreCategorizedPosts7d, value: stats.exploreCategorizedPosts7d },
    { key: 'exploreRegionsUpcoming', label: copy.batch5Tools.adminExploreRegionsUpcoming, value: stats.exploreRegionsUpcoming },
    { key: 'exploreLocatedMeetupsUpcoming', label: copy.batch5Tools.adminExploreLocatedMeetupsUpcoming, value: stats.exploreLocatedMeetupsUpcoming },
    { key: 'composeTopicsUsed7d', label: copy.batch5Tools.adminComposeTopicsUsed7d, value: stats.composeTopicsUsed7d },
    { key: 'hostUpcomingMeetups7d', label: copy.batch6Tools.adminHostUpcoming7d, value: stats.hostUpcomingMeetups7d },
    { key: 'hostActiveHosts7d', label: copy.batch6Tools.adminHostActiveHosts7d, value: stats.hostActiveHosts7d },
    { key: 'challengePendingMembersToday', label: copy.batch6Tools.adminChallengePendingToday, value: stats.challengePendingMembersToday },
    { key: 'challengeCheckinRateToday', label: copy.batch6Tools.adminChallengeCheckinRateToday, value: stats.challengeCheckinRateToday },
    { key: 'groupBoardPosts7d', label: copy.batch6Tools.adminGroupBoardPosts7d, value: stats.groupBoardPosts7d },
    { key: 'groupBoardActiveGroups7d', label: copy.batch6Tools.adminGroupBoardActiveGroups7d, value: stats.groupBoardActiveGroups7d },
    { key: 'groupBoardAuthors7d', label: copy.batch6Tools.adminGroupBoardAuthors7d, value: stats.groupBoardAuthors7d },
    { key: 'hashtagPosts30d', label: copy.batch7Tools.adminHashtagPosts30d, value: stats.hashtagPosts30d },
    { key: 'distinctHashtags30d', label: copy.batch7Tools.adminDistinctHashtags30d, value: stats.distinctHashtags30d },
    { key: 'topHashtagPosts30d', label: copy.batch7Tools.adminTopHashtagPosts30d, value: stats.topHashtagPosts30d },
    { key: 'discoverableMembers', label: copy.batch7Tools.adminDiscoverableMembers, value: stats.discoverableMembers },
    { key: 'discoverableWithInterests', label: copy.batch7Tools.adminDiscoverableWithInterests, value: stats.discoverableWithInterests },
    { key: 'discoverableWithCity', label: copy.batch7Tools.adminDiscoverableWithCity, value: stats.discoverableWithCity },
    { key: 'discoverableCities', label: copy.batch7Tools.adminDiscoverableCities, value: stats.discoverableCities },
    { key: 'greetableMeetupsUpcoming', label: copy.batch7Tools.adminGreetableMeetups, value: stats.greetableMeetupsUpcoming },
    { key: 'goingMembersUpcoming', label: copy.batch7Tools.adminGoingMembersUpcoming, value: stats.goingMembersUpcoming },
    { key: 'photoPosts', label: copy.batch8Tools.adminPhotoPosts, value: stats.photoPosts },
    { key: 'photosTotal', label: copy.batch8Tools.adminPhotosTotal, value: stats.photosTotal },
    { key: 'photoAuthors', label: copy.batch8Tools.adminPhotoAuthors, value: stats.photoAuthors },
    { key: 'reviewPhotoPosts', label: copy.batch8Tools.adminReviewPhotoPosts, value: stats.reviewPhotoPosts },
    { key: 'reviewPhotoGroups', label: copy.batch8Tools.adminReviewPhotoGroups, value: stats.reviewPhotoGroups },
    { key: 'reviewPhotos30d', label: copy.batch8Tools.adminReviewPhotos30d, value: stats.reviewPhotos30d },
    { key: 'shortsTotal', label: copy.batch8Tools.adminShortsTotal, value: stats.shortsTotal },
    { key: 'shortsAuthors', label: copy.batch8Tools.adminShortsAuthors, value: stats.shortsAuthors },
    { key: 'shorts30d', label: copy.batch8Tools.adminShorts30d, value: stats.shorts30d },
    { key: 'calendarActiveMembers30d', label: copy.batch9Tools.adminCalendarActiveMembers30d, value: stats.calendarActiveMembers30d },
    { key: 'calendarActiveDays30d', label: copy.batch9Tools.adminCalendarActiveDays30d, value: stats.calendarActiveDays30d },
    { key: 'trendTopics30d', label: copy.batch9Tools.adminTrendTopics30d, value: stats.trendTopics30d },
    { key: 'trendRisingTopics', label: copy.batch9Tools.adminTrendRisingTopics, value: stats.trendRisingTopics },
    { key: 'trendTopTopicPosts30d', label: copy.batch9Tools.adminTrendTopTopicPosts30d, value: stats.trendTopTopicPosts30d },
    { key: 'recommendableMeetups', label: copy.batch9Tools.adminRecommendableMeetups, value: stats.recommendableMeetups },
    { key: 'fillingMeetups', label: copy.batch9Tools.adminFillingMeetups, value: stats.fillingMeetups },
    { key: 'freeUpcomingMeetups', label: copy.batch9Tools.adminFreeUpcomingMeetups, value: stats.freeUpcomingMeetups },
    { key: 'soonMeetups7d', label: copy.batch9Tools.adminSoonMeetups7d, value: stats.soonMeetups7d },
    { key: 'scheduledMeetups30d', label: copy.batch10Tools.adminScheduledMeetups30d, value: stats.scheduledMeetups30d },
    { key: 'scheduledGroups30d', label: copy.batch10Tools.adminScheduledGroups30d, value: stats.scheduledGroups30d },
    { key: 'hallChallenges', label: copy.batch10Tools.adminHallChallenges, value: stats.hallChallenges },
    { key: 'hallCompletions', label: copy.batch10Tools.adminHallCompletions, value: stats.hallCompletions },
    { key: 'hallMembers', label: copy.batch10Tools.adminHallMembers, value: stats.hallMembers },
    { key: 'attendedMarks30d', label: copy.batch10Tools.adminAttendedMarks30d, value: stats.attendedMarks30d },
    { key: 'noShowMarks30d', label: copy.batch10Tools.adminNoShowMarks30d, value: stats.noShowMarks30d },
    { key: 'attendanceRate30d', label: copy.batch10Tools.adminAttendanceRate30d, value: stats.attendanceRate30d },
    { key: 'feedPosts1h', label: copy.batch11Tools.adminFeedPosts1h, value: stats.feedPosts1h },
    { key: 'feedAuthors24h', label: copy.batch11Tools.adminFeedAuthors24h, value: stats.feedAuthors24h },
    { key: 'autocompleteTopics7d', label: copy.batch11Tools.adminAutocompleteTopics7d, value: stats.autocompleteTopics7d },
    { key: 'autocompleteCategories7d', label: copy.batch11Tools.adminAutocompleteCategories7d, value: stats.autocompleteCategories7d },
    { key: 'profileReportsOpen', label: copy.batch11Tools.adminProfileReportsOpen, value: stats.profileReportsOpen },
    { key: 'profileReports30d', label: copy.batch11Tools.adminProfileReports30d, value: stats.profileReports30d },
    { key: 'waitlistMeetupsUpcoming', label: copy.batch12Tools.adminWaitlistMeetupsUpcoming, value: stats.waitlistMeetupsUpcoming },
    { key: 'waitlistedUpcoming', label: copy.batch12Tools.adminWaitlistedUpcoming, value: stats.waitlistedUpcoming },
    { key: 'waitlistDeepestQueue', label: copy.batch12Tools.adminWaitlistDeepestQueue, value: stats.waitlistDeepestQueue },
    { key: 'groupBoardActiveGroups30d', label: copy.batch12Tools.adminGroupBoardActiveGroups30d, value: stats.groupBoardActiveGroups30d },
    { key: 'groupBoardAuthors30d', label: copy.batch12Tools.adminGroupBoardAuthors30d, value: stats.groupBoardAuthors30d },
    { key: 'streakMembers7d', label: copy.batch12Tools.adminStreakMembers7d, value: stats.streakMembers7d },
    { key: 'streakMembers3Plus', label: copy.batch12Tools.adminStreakMembers3Plus, value: stats.streakMembers3Plus },
    { key: 'questionAnswers7d', label: copy.batch13Tools.adminQuestionAnswers7d, value: stats.questionAnswers7d },
    { key: 'questionAnswerAuthors7d', label: copy.batch13Tools.adminQuestionAnswerAuthors7d, value: stats.questionAnswerAuthors7d },
    { key: 'questionAnswersToday', label: copy.batch13Tools.adminQuestionAnswersToday, value: stats.questionAnswersToday },
    { key: 'regionActiveUpcoming', label: copy.batch13Tools.adminRegionActiveUpcoming, value: stats.regionActiveUpcoming },
    { key: 'regionTopMeetupsUpcoming', label: copy.batch13Tools.adminRegionTopMeetupsUpcoming, value: stats.regionTopMeetupsUpcoming },
    { key: 'regionUnlocatedUpcoming', label: copy.batch13Tools.adminRegionUnlocatedUpcoming, value: stats.regionUnlocatedUpcoming },
    { key: 'interestDistinctUsed', label: copy.batch13Tools.adminInterestDistinctUsed, value: stats.interestDistinctUsed },
    { key: 'interestMembers3Plus', label: copy.batch13Tools.adminInterestMembers3Plus, value: stats.interestMembers3Plus },
    { key: 'interestTopMembers', label: copy.batch13Tools.adminInterestTopMembers, value: stats.interestTopMembers },
    { key: 'attendeeCommonMeetupsUpcoming', label: copy.batch14Tools.adminAttendeeCommonMeetupsUpcoming, value: stats.attendeeCommonMeetupsUpcoming },
    { key: 'attendeeSharedPairsUpcoming', label: copy.batch14Tools.adminAttendeeSharedPairsUpcoming, value: stats.attendeeSharedPairsUpcoming },
    { key: 'attendeeWithInterestsUpcoming', label: copy.batch14Tools.adminAttendeeWithInterestsUpcoming, value: stats.attendeeWithInterestsUpcoming },
    { key: 'groupNewMembers7d', label: copy.batch14Tools.adminGroupNewMembers7d, value: stats.groupNewMembers7d },
    { key: 'groupsWithNewMembers7d', label: copy.batch14Tools.adminGroupsWithNewMembers7d, value: stats.groupsWithNewMembers7d },
    { key: 'groupWelcomeAnnouncements30d', label: copy.batch14Tools.adminGroupWelcomeAnnouncements30d, value: stats.groupWelcomeAnnouncements30d },
    { key: 'photoCheckins7d', label: copy.batch14Tools.adminPhotoCheckins7d, value: stats.photoCheckins7d },
    { key: 'photoCheckinAuthors7d', label: copy.batch14Tools.adminPhotoCheckinAuthors7d, value: stats.photoCheckinAuthors7d },
    { key: 'photoChallenges7d', label: copy.batch14Tools.adminPhotoChallenges7d, value: stats.photoChallenges7d },
    { key: 'hostsWithUpcoming', label: copy.batch15Tools.adminHostsWithUpcoming, value: stats.hostsWithUpcoming },
    { key: 'cappedUpcomingMeetups', label: copy.batch15Tools.adminCappedUpcomingMeetups, value: stats.cappedUpcomingMeetups },
    { key: 'upcomingFillRatePercent', label: copy.batch15Tools.adminUpcomingFillRatePercent, value: stats.upcomingFillRatePercent },
    { key: 'groupOpsActiveGroups30d', label: copy.batch15Tools.adminGroupOpsActiveGroups30d, value: stats.groupOpsActiveGroups30d },
    { key: 'groupOpsAuthors30d', label: copy.batch15Tools.adminGroupOpsAuthors30d, value: stats.groupOpsAuthors30d },
    { key: 'groupsWithPendingRequests', label: copy.batch15Tools.adminGroupsWithPendingRequests, value: stats.groupsWithPendingRequests },
    { key: 'challengeOpsActive7d', label: copy.batch15Tools.adminChallengeOpsActive7d, value: stats.challengeOpsActive7d },
    { key: 'challengeOpsMembers7d', label: copy.batch15Tools.adminChallengeOpsMembers7d, value: stats.challengeOpsMembers7d },
    { key: 'challengePendingReviewTotal', label: copy.batch15Tools.adminChallengePendingReviewTotal, value: stats.challengePendingReviewTotal },
    { key: 'highlightPosts7d', label: copy.batch16Tools.adminHighlightPosts7d, value: stats.highlightPosts7d },
    { key: 'highlightReactions7d', label: copy.batch16Tools.adminHighlightReactions7d, value: stats.highlightReactions7d },
    { key: 'highlightMeetupsNext7d', label: copy.batch16Tools.adminHighlightMeetupsNext7d, value: stats.highlightMeetupsNext7d },
    { key: 'highlightActiveChallenges', label: copy.batch16Tools.adminHighlightActiveChallenges, value: stats.highlightActiveChallenges },
    { key: 'contributionAuthors30d', label: copy.batch16Tools.adminContributionAuthors30d, value: stats.contributionAuthors30d },
    { key: 'comboRegionsUpcoming', label: copy.batch16Tools.adminComboRegionsUpcoming, value: stats.comboRegionsUpcoming },
    { key: 'comboCategoriesUpcoming', label: copy.batch16Tools.adminComboCategoriesUpcoming, value: stats.comboCategoriesUpcoming },
    { key: 'comboLocatedUpcoming', label: copy.batch16Tools.adminComboLocatedUpcoming, value: stats.comboLocatedUpcoming },
    { key: 'reviewPromptReviews7d', label: copy.batch17Tools.adminReviewPromptReviews7d, value: stats.reviewPromptReviews7d },
    { key: 'reviewPromptMeetups30d', label: copy.batch17Tools.adminReviewPromptMeetups30d, value: stats.reviewPromptMeetups30d },
    { key: 'reviewPromptAuthors30d', label: copy.batch17Tools.adminReviewPromptAuthors30d, value: stats.reviewPromptAuthors30d },
    { key: 'groupPopularSignalPosts30d', label: copy.batch17Tools.adminGroupPopularSignalPosts30d, value: stats.groupPopularSignalPosts30d },
    { key: 'groupPopularGroups30d', label: copy.batch17Tools.adminGroupPopularGroups30d, value: stats.groupPopularGroups30d },
    { key: 'challengeInviteable', label: copy.batch17Tools.adminChallengeInviteable, value: stats.challengeInviteable },
    { key: 'challengeInviteParticipants', label: copy.batch17Tools.adminChallengeInviteParticipants, value: stats.challengeInviteParticipants },
    { key: 'challengeNearMilestone', label: copy.batch17Tools.adminChallengeNearMilestone, value: stats.challengeNearMilestone },
    { key: 'followerActivityPosts7d', label: copy.batch18Tools.adminFollowerActivityPosts7d, value: stats.followerActivityPosts7d },
    { key: 'followerActiveAuthors7d', label: copy.batch18Tools.adminFollowerActiveAuthors7d, value: stats.followerActiveAuthors7d },
    { key: 'membersWithFollowers', label: copy.batch18Tools.adminMembersWithFollowers, value: stats.membersWithFollowers },
    { key: 'meetupsWithPlaceUpcoming', label: copy.batch18Tools.adminMeetupsWithPlaceUpcoming, value: stats.meetupsWithPlaceUpcoming },
    { key: 'meetupPlacesUpcoming', label: copy.batch18Tools.adminMeetupPlacesUpcoming, value: stats.meetupPlacesUpcoming },
    { key: 'challengeOnTrackMembers', label: copy.batch18Tools.adminChallengeOnTrackMembers, value: stats.challengeOnTrackMembers },
    { key: 'challengeAtRiskMembers', label: copy.batch18Tools.adminChallengeAtRiskMembers, value: stats.challengeAtRiskMembers },
    { key: 'challengeNoPaceMembers', label: copy.batch18Tools.adminChallengeNoPaceMembers, value: stats.challengeNoPaceMembers },
    { key: 'groupAttendanceMarks90d', label: copy.batch19Tools.adminGroupAttendanceMarks90d, value: stats.groupAttendanceMarks90d },
    { key: 'groupAttendanceRate90d', label: copy.batch19Tools.adminGroupAttendanceRate90d, value: stats.groupAttendanceRate90d },
    { key: 'groupsWithAttendance90d', label: copy.batch19Tools.adminGroupsWithAttendance90d, value: stats.groupsWithAttendance90d },
    { key: 'topicPosts7d', label: copy.batch19Tools.adminTopicPosts7d, value: stats.topicPosts7d },
    { key: 'activeTopics7d', label: copy.batch19Tools.adminActiveTopics7d, value: stats.activeTopics7d },
    { key: 'topicAuthors7d', label: copy.batch19Tools.adminTopicAuthors7d, value: stats.topicAuthors7d },
    { key: 'inviteRepeatInviters', label: copy.batch19Tools.adminInviteRepeatInviters, value: stats.inviteRepeatInviters },
    { key: 'inviteActiveInviters30d', label: copy.batch19Tools.adminInviteActiveInviters30d, value: stats.inviteActiveInviters30d },
    { key: 'inviteTopInviterJoins', label: copy.batch19Tools.adminInviteTopInviterJoins, value: stats.inviteTopInviterJoins },
    { key: 'meetupCategorizedUpcoming', label: copy.batch20Tools.adminMeetupCategorizedUpcoming, value: stats.meetupCategorizedUpcoming },
    { key: 'meetupActiveCategories', label: copy.batch20Tools.adminMeetupActiveCategories, value: stats.meetupActiveCategories },
    { key: 'meetupTopCategoryShare', label: copy.batch20Tools.adminMeetupTopCategoryShare, value: stats.meetupTopCategoryShare },
    { key: 'challengeCategorizedActive', label: copy.batch20Tools.adminChallengeCategorizedActive, value: stats.challengeCategorizedActive },
    { key: 'challengeActiveCategories', label: copy.batch20Tools.adminChallengeActiveCategories, value: stats.challengeActiveCategories },
    { key: 'challengeTopCategoryShare', label: copy.batch20Tools.adminChallengeTopCategoryShare, value: stats.challengeTopCategoryShare },
    { key: 'groupCategorizedActive', label: copy.batch20Tools.adminGroupCategorizedActive, value: stats.groupCategorizedActive },
    { key: 'groupActiveCategories', label: copy.batch20Tools.adminGroupActiveCategories, value: stats.groupActiveCategories },
    { key: 'groupTopCategoryShare', label: copy.batch20Tools.adminGroupTopCategoryShare, value: stats.groupTopCategoryShare },
    { key: 'rosterShareableMeetupsUpcoming', label: copy.batch29Tools.adminRosterShareableMeetupsUpcoming, value: stats.rosterShareableMeetupsUpcoming },
    { key: 'rosterGoingMembersUpcoming', label: copy.batch29Tools.adminRosterGoingMembersUpcoming, value: stats.rosterGoingMembersUpcoming },
    { key: 'rosterLargestUpcoming', label: copy.batch29Tools.adminRosterLargestUpcoming, value: stats.rosterLargestUpcoming },
    { key: 'groupAnnouncements7d', label: copy.batch29Tools.adminGroupAnnouncements7d, value: stats.groupAnnouncements7d },
    { key: 'groupsWithAnnouncements7d', label: copy.batch29Tools.adminGroupsWithAnnouncements7d, value: stats.groupsWithAnnouncements7d },
    { key: 'announcementAuthors7d', label: copy.batch29Tools.adminAnnouncementAuthors7d, value: stats.announcementAuthors7d },
    { key: 'challengeStreakAtRiskMembers', label: copy.batch29Tools.adminChallengeStreakAtRiskMembers, value: stats.challengeStreakAtRiskMembers },
    { key: 'challengeRestEligibleMembers', label: copy.batch29Tools.adminChallengeRestEligibleMembers, value: stats.challengeRestEligibleMembers },
    { key: 'challengeLongStreakMembers', label: copy.batch29Tools.adminChallengeLongStreakMembers, value: stats.challengeLongStreakMembers },
    { key: 'backupExportMembers30d', label: copy.batch30Tools.adminBackupExportMembers30d, value: stats.backupExportMembers30d },
    { key: 'backupExports90d', label: copy.batch30Tools.adminBackupExports90d, value: stats.backupExports90d },
    { key: 'backupRepeatExporters90d', label: copy.batch30Tools.adminBackupRepeatExporters90d, value: stats.backupRepeatExporters90d },
    { key: 'profilesPublic', label: copy.batch30Tools.adminProfilesPublic, value: stats.profilesPublic },
    { key: 'profilesFollowersOnly', label: copy.batch30Tools.adminProfilesFollowersOnly, value: stats.profilesFollowersOnly },
    { key: 'profilesPrivate', label: copy.batch30Tools.adminProfilesPrivate, value: stats.profilesPrivate },
    { key: 'weatherCheckableUpcoming', label: copy.batch31Tools.adminWeatherCheckableUpcoming, value: stats.weatherCheckableUpcoming },
    { key: 'weatherCheckableWithin7d', label: copy.batch31Tools.adminWeatherCheckableWithin7d, value: stats.weatherCheckableWithin7d },
    { key: 'upcomingWithoutPlace', label: copy.batch31Tools.adminUpcomingWithoutPlace, value: stats.upcomingWithoutPlace },
    { key: 'suppliesAnnouncements90d', label: copy.batch31Tools.adminSuppliesAnnouncements90d, value: stats.suppliesAnnouncements90d },
    { key: 'communitiesWithSupplies90d', label: copy.batch31Tools.adminCommunitiesWithSupplies90d, value: stats.communitiesWithSupplies90d },
    { key: 'rulesAnnouncements90d', label: copy.batch31Tools.adminRulesAnnouncements90d, value: stats.rulesAnnouncements90d },
    { key: 'communitiesWithRules90d', label: copy.batch31Tools.adminCommunitiesWithRules90d, value: stats.communitiesWithRules90d },
    { key: 'teamReadyChallenges', label: copy.batch32Tools.adminTeamReadyChallenges, value: stats.teamReadyChallenges },
    { key: 'teamReadyParticipants', label: copy.batch32Tools.adminTeamReadyParticipants, value: stats.teamReadyParticipants },
    { key: 'teamReadyLargest', label: copy.batch32Tools.adminTeamReadyLargest, value: stats.teamReadyLargest },
    { key: 'albumPhotos90d', label: copy.batch32Tools.adminAlbumPhotos90d, value: stats.albumPhotos90d },
    { key: 'albumCommunities90d', label: copy.batch32Tools.adminAlbumCommunities90d, value: stats.albumCommunities90d },
    { key: 'albumAuthors90d', label: copy.batch32Tools.adminAlbumAuthors90d, value: stats.albumAuthors90d },
    { key: 'introReadyPublicProfiles', label: copy.batch32Tools.adminIntroReadyPublicProfiles, value: stats.introReadyPublicProfiles },
    { key: 'introWithBioPublic', label: copy.batch32Tools.adminIntroWithBioPublic, value: stats.introWithBioPublic },
    { key: 'introWithInterestsPublic', label: copy.batch32Tools.adminIntroWithInterestsPublic, value: stats.introWithInterestsPublic },
    { key: 'weekStripMeetups7d', label: copy.batch33Tools.adminWeekStripMeetups7d, value: stats.weekStripMeetups7d },
    { key: 'weekStripBusyDays7d', label: copy.batch33Tools.adminWeekStripBusyDays7d, value: stats.weekStripBusyDays7d },
    { key: 'weekStripGoing7d', label: copy.batch33Tools.adminWeekStripGoing7d, value: stats.weekStripGoing7d },
    { key: 'regionCardsActive', label: copy.batch33Tools.adminRegionCardsActive, value: stats.regionCardsActive },
    { key: 'regionCardsLocatedUpcoming', label: copy.batch33Tools.adminRegionCardsLocatedUpcoming, value: stats.regionCardsLocatedUpcoming },
    { key: 'regionCardsLargest', label: copy.batch33Tools.adminRegionCardsLargest, value: stats.regionCardsLargest },
    { key: 'digestMembersWithInterests', label: copy.batch33Tools.adminDigestMembersWithInterests, value: stats.digestMembersWithInterests },
    { key: 'digestMembers3PlusInterests', label: copy.batch33Tools.adminDigestMembers3PlusInterests, value: stats.digestMembers3PlusInterests },
    { key: 'digestDistinctInterests', label: copy.batch33Tools.adminDigestDistinctInterests, value: stats.digestDistinctInterests },
    { key: 'reviewInsights90d', label: copy.batch34Tools.adminReviewInsights90d, value: stats.reviewInsights90d },
    { key: 'reviewPositive90d', label: copy.batch34Tools.adminReviewPositive90d, value: stats.reviewPositive90d },
    { key: 'reviewWithText90d', label: copy.batch34Tools.adminReviewWithText90d, value: stats.reviewWithText90d },
    { key: 'recapActiveGroupsMonth', label: copy.batch34Tools.adminRecapActiveGroupsMonth, value: stats.recapActiveGroupsMonth },
    { key: 'recapBoardPostsMonth', label: copy.batch34Tools.adminRecapBoardPostsMonth, value: stats.recapBoardPostsMonth },
    { key: 'recapNewGroupMembersMonth', label: copy.batch34Tools.adminRecapNewGroupMembersMonth, value: stats.recapNewGroupMembersMonth },
    { key: 'seasonChallengesMonth', label: copy.batch34Tools.adminSeasonChallengesMonth, value: stats.seasonChallengesMonth },
    { key: 'seasonChallengesNextMonth', label: copy.batch34Tools.adminSeasonChallengesNextMonth, value: stats.seasonChallengesNextMonth },
    { key: 'seasonTopicsWithCohorts', label: copy.batch34Tools.adminSeasonTopicsWithCohorts, value: stats.seasonTopicsWithCohorts },
    { key: 'annualPostsYear', label: copy.batch35Tools.adminAnnualPostsYear, value: stats.annualPostsYear },
    { key: 'annualCheckinMembersYear', label: copy.batch35Tools.adminAnnualCheckinMembersYear, value: stats.annualCheckinMembersYear },
    { key: 'annualMeetupsYear', label: copy.batch35Tools.adminAnnualMeetupsYear, value: stats.annualMeetupsYear },
    { key: 'checkinWindowMeetups', label: copy.batch35Tools.adminCheckinWindowMeetups, value: stats.checkinWindowMeetups },
    { key: 'checkinWindowGoing', label: copy.batch35Tools.adminCheckinWindowGoing, value: stats.checkinWindowGoing },
    { key: 'checkinTodayMeetups', label: copy.batch35Tools.adminCheckinTodayMeetups, value: stats.checkinTodayMeetups },
    { key: 'pendingJoinRequestsTotal', label: copy.batch35Tools.adminPendingJoinRequestsTotal, value: stats.pendingJoinRequestsTotal },
    { key: 'pendingJoinGroups', label: copy.batch35Tools.adminPendingJoinGroups, value: stats.pendingJoinGroups },
    { key: 'pendingJoinOver7d', label: copy.batch35Tools.adminPendingJoinOver7d, value: stats.pendingJoinOver7d },
    { key: 'todayPicksToday', label: copy.batch36Tools.adminTodayPicksToday, value: stats.todayPicksToday },
    { key: 'todayPicksGoing', label: copy.batch36Tools.adminTodayPicksGoing, value: stats.todayPicksGoing },
    { key: 'todayPicksTomorrow', label: copy.batch36Tools.adminTodayPicksTomorrow, value: stats.todayPicksTomorrow },
    { key: 'categoryPopularCategories', label: copy.batch36Tools.adminCategoryPopularCategories, value: stats.categoryPopularCategories },
    { key: 'categoryPopularGroups', label: copy.batch36Tools.adminCategoryPopularGroups, value: stats.categoryPopularGroups },
    { key: 'categoryPopularMeetups', label: copy.batch36Tools.adminCategoryPopularMeetups, value: stats.categoryPopularMeetups },
    { key: 'weeklyBestPosts7d', label: copy.batch36Tools.adminWeeklyBestPosts7d, value: stats.weeklyBestPosts7d },
    { key: 'weeklyBestReactions7d', label: copy.batch36Tools.adminWeeklyBestReactions7d, value: stats.weeklyBestReactions7d },
    { key: 'weeklyBestMeetups7d', label: copy.batch36Tools.adminWeeklyBestMeetups7d, value: stats.weeklyBestMeetups7d },
    { key: 'changeNotices90d', label: copy.batch37Tools.adminChangeNotices90d, value: stats.changeNotices90d },
    { key: 'changeCancels90d', label: copy.batch37Tools.adminChangeCancels90d, value: stats.changeCancels90d },
    { key: 'changePostpones90d', label: copy.batch37Tools.adminChangePostpones90d, value: stats.changePostpones90d },
    { key: 'welcomeAnnouncements90d', label: copy.batch37Tools.adminWelcomeAnnouncements90d, value: stats.welcomeAnnouncements90d },
    { key: 'welcomeGroups90d', label: copy.batch37Tools.adminWelcomeGroups90d, value: stats.welcomeGroups90d },
    { key: 'welcomeNewMembers7d', label: copy.batch37Tools.adminWelcomeNewMembers7d, value: stats.welcomeNewMembers7d },
    { key: 'celebrationEndedChallenges', label: copy.batch37Tools.adminCelebrationEndedChallenges, value: stats.celebrationEndedChallenges },
    { key: 'celebrationCompleters', label: copy.batch37Tools.adminCelebrationCompleters, value: stats.celebrationCompleters },
    { key: 'celebrationCheckins', label: copy.batch37Tools.adminCelebrationCheckins, value: stats.celebrationCheckins },
    { key: 'scheduledUpcoming', label: copy.batch38Tools.adminScheduledUpcoming, value: stats.scheduledUpcoming },
    { key: 'scheduledOverdue', label: copy.batch38Tools.adminScheduledOverdue, value: stats.scheduledOverdue },
    { key: 'scheduledAuthors', label: copy.batch38Tools.adminScheduledAuthors, value: stats.scheduledAuthors },
    { key: 'commentMentions90d', label: copy.batch38Tools.adminCommentMentions90d, value: stats.commentMentions90d },
    { key: 'commentMentionAuthors90d', label: copy.batch38Tools.adminCommentMentionAuthors90d, value: stats.commentMentionAuthors90d },
    { key: 'commentMentionedMembers90d', label: copy.batch38Tools.adminCommentMentionedMembers90d, value: stats.commentMentionedMembers90d },
    { key: 'savedRows90d', label: copy.batch38Tools.adminSavedRows90d, value: stats.savedRows90d },
    { key: 'savedMembers90d', label: copy.batch38Tools.adminSavedMembers90d, value: stats.savedMembers90d },
    { key: 'savedPublicRows', label: copy.batch38Tools.adminSavedPublicRows, value: stats.savedPublicRows },
    { key: 'waitlistFullUpcoming', label: copy.batch40Tools.adminWaitlistFullUpcoming, value: stats.waitlistFullUpcoming },
    { key: 'waitlistQueuedUpcoming', label: copy.batch40Tools.adminWaitlistQueuedUpcoming, value: stats.waitlistQueuedUpcoming },
    { key: 'waitlistQueuedStarting24h', label: copy.batch40Tools.adminWaitlistQueuedStarting24h, value: stats.waitlistQueuedStarting24h },
    { key: 'boardWeeklyPosts7d', label: copy.batch40Tools.adminBoardWeeklyPosts7d, value: stats.boardWeeklyPosts7d },
    { key: 'boardWeeklyAuthors7d', label: copy.batch40Tools.adminBoardWeeklyAuthors7d, value: stats.boardWeeklyAuthors7d },
    { key: 'boardWeeklyGroups7d', label: copy.batch40Tools.adminBoardWeeklyGroups7d, value: stats.boardWeeklyGroups7d },
    { key: 'photoCheckins30d', label: copy.batch40Tools.adminPhotoCheckins30d, value: stats.photoCheckins30d },
    { key: 'photoCheckinAuthors30d', label: copy.batch40Tools.adminPhotoCheckinAuthors30d, value: stats.photoCheckinAuthors30d },
    { key: 'photoCheckinsWithText30d', label: copy.batch40Tools.adminPhotoCheckinsWithText30d, value: stats.photoCheckinsWithText30d },
    { key: 'newMembers14d', label: copy.batch41Tools.adminNewMembers14d, value: stats.newMembers14d },
    { key: 'newPublicMembers14d', label: copy.batch41Tools.adminNewPublicMembers14d, value: stats.newPublicMembers14d },
    { key: 'newMembersWithInterests14d', label: copy.batch41Tools.adminNewMembersWithInterests14d, value: stats.newMembersWithInterests14d },
    { key: 'emptyRecMeetupsUpcoming', label: copy.batch41Tools.adminEmptyRecMeetupsUpcoming, value: stats.emptyRecMeetupsUpcoming },
    { key: 'emptyRecChallengesOpen', label: copy.batch41Tools.adminEmptyRecChallengesOpen, value: stats.emptyRecChallengesOpen },
    { key: 'emptyRecGroupsActive', label: copy.batch41Tools.adminEmptyRecGroupsActive, value: stats.emptyRecGroupsActive },
    { key: 'scheduleConflictMembers', label: copy.batch41Tools.adminScheduleConflictMembers, value: stats.scheduleConflictMembers },
    { key: 'scheduleConflictPairs', label: copy.batch41Tools.adminScheduleConflictPairs, value: stats.scheduleConflictPairs },
    { key: 'scheduleConflicts7d', label: copy.batch41Tools.adminScheduleConflicts7d, value: stats.scheduleConflicts7d },
    { key: 'pairMeetupsUpcoming', label: copy.batch42Tools.adminPairMeetupsUpcoming, value: stats.pairMeetupsUpcoming },
    { key: 'pairSharedPairsUpcoming', label: copy.batch42Tools.adminPairSharedPairsUpcoming, value: stats.pairSharedPairsUpcoming },
    { key: 'pairAttendeesUpcoming', label: copy.batch42Tools.adminPairAttendeesUpcoming, value: stats.pairAttendeesUpcoming },
    { key: 'handoverGroupsWithSuccessor', label: copy.batch42Tools.adminHandoverGroupsWithSuccessor, value: stats.handoverGroupsWithSuccessor },
    { key: 'handoverGroupsHostOnly', label: copy.batch42Tools.adminHandoverGroupsHostOnly, value: stats.handoverGroupsHostOnly },
    { key: 'handoverGroupsNoManager', label: copy.batch42Tools.adminHandoverGroupsNoManager, value: stats.handoverGroupsNoManager },
    { key: 'retryEnded90d', label: copy.batch42Tools.adminRetryEnded90d, value: stats.retryEnded90d },
    { key: 'retryWithNextEdition90d', label: copy.batch42Tools.adminRetryWithNextEdition90d, value: stats.retryWithNextEdition90d },
    { key: 'retryCreators90d', label: copy.batch42Tools.adminRetryCreators90d, value: stats.retryCreators90d },
    { key: 'trendTaggedPosts7d', label: copy.batch43Tools.adminTrendTaggedPosts7d, value: stats.trendTaggedPosts7d },
    { key: 'trendRisingTags7d', label: copy.batch43Tools.adminTrendRisingTags7d, value: stats.trendRisingTags7d },
    { key: 'trendTagAuthors7d', label: copy.batch43Tools.adminTrendTagAuthors7d, value: stats.trendTagAuthors7d },
    { key: 'summaryConversations30d', label: copy.batch43Tools.adminSummaryConversations30d, value: stats.summaryConversations30d },
    { key: 'summaryMessages30d', label: copy.batch43Tools.adminSummaryMessages30d, value: stats.summaryMessages30d },
    { key: 'summarySenders30d', label: copy.batch43Tools.adminSummarySenders30d, value: stats.summarySenders30d },
    { key: 'quietNightNotifications7d', label: copy.batch43Tools.adminQuietNightNotifications7d, value: stats.quietNightNotifications7d },
    { key: 'quietNightMembers7d', label: copy.batch43Tools.adminQuietNightMembers7d, value: stats.quietNightMembers7d },
    { key: 'quietNightSharePercent7d', label: copy.batch43Tools.adminQuietNightSharePercent7d, value: stats.quietNightSharePercent7d },
    { key: 'strongProfiles', label: copy.batch44Tools.adminStrongProfiles, value: stats.strongProfiles },
    { key: 'averageWeightedCompleteness', label: copy.batch44Tools.adminAverageWeightedCompleteness, value: stats.averageWeightedCompleteness },
    { key: 'profilesMissingPhoto', label: copy.batch44Tools.adminProfilesMissingPhoto, value: stats.profilesMissingPhoto },
    { key: 'recommendableMembers', label: copy.batch44Tools.adminRecommendableMembers, value: stats.recommendableMembers },
    { key: 'recommendableWithCity', label: copy.batch44Tools.adminRecommendableWithCity, value: stats.recommendableWithCity },
    { key: 'recommendableWithFeatured', label: copy.batch44Tools.adminRecommendableWithFeatured, value: stats.recommendableWithFeatured },
    { key: 'hostMemberships', label: copy.batch44Tools.adminHostMemberships, value: stats.hostMemberships },
    { key: 'moderatorMemberships', label: copy.batch44Tools.adminModeratorMemberships, value: stats.moderatorMemberships },
    { key: 'pendingMemberships', label: copy.batch44Tools.adminPendingMemberships, value: stats.pendingMemberships },
    { key: 'shortsNew7d', label: copy.batch45Tools.adminShortsNew7d, value: stats.shortsNew7d },
    { key: 'shortsAuthors7d', label: copy.batch45Tools.adminShortsAuthors7d, value: stats.shortsAuthors7d },
    { key: 'shortsEngagement7d', label: copy.batch45Tools.adminShortsEngagement7d, value: stats.shortsEngagement7d },
    { key: 'searchTopics30d', label: copy.batch45Tools.adminSearchTopics30d, value: stats.searchTopics30d },
    { key: 'searchTopicPosts30d', label: copy.batch45Tools.adminSearchTopicPosts30d, value: stats.searchTopicPosts30d },
    { key: 'searchTopicAuthors30d', label: copy.batch45Tools.adminSearchTopicAuthors30d, value: stats.searchTopicAuthors30d },
    { key: 'overviewGroups30d', label: copy.batch45Tools.adminOverviewGroups30d, value: stats.overviewGroups30d },
    { key: 'overviewMeetupsUpcoming', label: copy.batch45Tools.adminOverviewMeetupsUpcoming, value: stats.overviewMeetupsUpcoming },
    { key: 'overviewPosts7d', label: copy.batch45Tools.adminOverviewPosts7d, value: stats.overviewPosts7d },
    { key: 'reviewRequests7d', label: copy.batch46Tools.adminReviewRequests7d, value: stats.reviewRequests7d },
    { key: 'reviewRequestUnread', label: copy.batch46Tools.adminReviewRequestUnread, value: stats.reviewRequestUnread },
    { key: 'reviewRequestMembers7d', label: copy.batch46Tools.adminReviewRequestMembers7d, value: stats.reviewRequestMembers7d },
    { key: 'reportGroups30d', label: copy.batch46Tools.adminReportGroups30d, value: stats.reportGroups30d },
    { key: 'reportBoardPosts30d', label: copy.batch46Tools.adminReportBoardPosts30d, value: stats.reportBoardPosts30d },
    { key: 'reportNewMembers30d', label: copy.batch46Tools.adminReportNewMembers30d, value: stats.reportNewMembers30d },
    { key: 'cheerComments7d', label: copy.batch46Tools.adminCheerComments7d, value: stats.cheerComments7d },
    { key: 'cheerAuthors7d', label: copy.batch46Tools.adminCheerAuthors7d, value: stats.cheerAuthors7d },
    { key: 'cheeredCheckins7d', label: copy.batch46Tools.adminCheeredCheckins7d, value: stats.cheeredCheckins7d },
    { key: 'spotlightMembersWithInterests', label: copy.batch47Tools.adminSpotlightMembersWithInterests, value: stats.spotlightMembersWithInterests },
    { key: 'spotlightMembers3Plus', label: copy.batch47Tools.adminSpotlightMembers3Plus, value: stats.spotlightMembers3Plus },
    { key: 'spotlightDistinctInterests', label: copy.batch47Tools.adminSpotlightDistinctInterests, value: stats.spotlightDistinctInterests },
    { key: 'composeTaggedPosts30d', label: copy.batch47Tools.adminComposeTaggedPosts30d, value: stats.composeTaggedPosts30d },
    { key: 'composeTopicAuthors30d', label: copy.batch47Tools.adminComposeTopicAuthors30d, value: stats.composeTopicAuthors30d },
    { key: 'composeMultiTopicPosts30d', label: copy.batch47Tools.adminComposeMultiTopicPosts30d, value: stats.composeMultiTopicPosts30d },
    { key: 'badgeAuthors5PlusPosts', label: copy.batch47Tools.adminBadgeAuthors5PlusPosts, value: stats.badgeAuthors5PlusPosts },
    { key: 'badgeAuthors50PlusReactions', label: copy.batch47Tools.adminBadgeAuthors50PlusReactions, value: stats.badgeAuthors50PlusReactions },
    { key: 'badgeAuthors20PlusComments', label: copy.batch47Tools.adminBadgeAuthors20PlusComments, value: stats.badgeAuthors20PlusComments },
    { key: 'placeUpcomingWithPlace', label: copy.batch48Tools.adminPlaceUpcomingWithPlace, value: stats.placeUpcomingWithPlace },
    { key: 'placeDistinctUpcoming', label: copy.batch48Tools.adminPlaceDistinctUpcoming, value: stats.placeDistinctUpcoming },
    { key: 'placeRepeatUpcoming', label: copy.batch48Tools.adminPlaceRepeatUpcoming, value: stats.placeRepeatUpcoming },
    { key: 'onboardingNewMembers30d', label: copy.batch48Tools.adminOnboardingNewMembers30d, value: stats.onboardingNewMembers30d },
    { key: 'onboardingGroupsWithNew30d', label: copy.batch48Tools.adminOnboardingGroupsWithNew30d, value: stats.onboardingGroupsWithNew30d },
    { key: 'onboardingPendingApprovals', label: copy.batch48Tools.adminOnboardingPendingApprovals, value: stats.onboardingPendingApprovals },
    { key: 'goalChallengesCreated30d', label: copy.batch48Tools.adminGoalChallengesCreated30d, value: stats.goalChallengesCreated30d },
    { key: 'goalShortChallenges', label: copy.batch48Tools.adminGoalShortChallenges, value: stats.goalShortChallenges },
    { key: 'goalLongChallenges', label: copy.batch48Tools.adminGoalLongChallenges, value: stats.goalLongChallenges },
    { key: 'regionWeekMeetups7d', label: copy.batch49Tools.adminRegionWeekMeetups7d, value: stats.regionWeekMeetups7d },
    { key: 'regionWeekRegions7d', label: copy.batch49Tools.adminRegionWeekRegions7d, value: stats.regionWeekRegions7d },
    { key: 'regionWeekTodayMeetups', label: copy.batch49Tools.adminRegionWeekTodayMeetups, value: stats.regionWeekTodayMeetups },
    { key: 'followingPosts7d', label: copy.batch49Tools.adminFollowingActivityPosts7d, value: stats.followingPosts7d },
    { key: 'followingAuthors7d', label: copy.batch49Tools.adminFollowingAuthors7d, value: stats.followingAuthors7d },
    { key: 'followingPhotoPosts7d', label: copy.batch49Tools.adminFollowingPhotoPosts7d, value: stats.followingPhotoPosts7d },
    { key: 'collectionSaved30d', label: copy.batch49Tools.adminCollectionSaved30d, value: stats.collectionSaved30d },
    { key: 'collectionSavedMembers30d', label: copy.batch49Tools.adminCollectionSavedMembers30d, value: stats.collectionSavedMembers30d },
    { key: 'collectionSavedPhoto30d', label: copy.batch49Tools.adminCollectionSavedPhoto30d, value: stats.collectionSavedPhoto30d },
    { key: 'weekendMeetups', label: copy.batch51Tools.adminWeekendMeetups, value: stats.weekendMeetups },
    { key: 'weekendFreeMeetups', label: copy.batch51Tools.adminWeekendFreeMeetups, value: stats.weekendFreeMeetups },
    { key: 'weekendHosts', label: copy.batch51Tools.adminWeekendHosts, value: stats.weekendHosts },
    { key: 'hostTrustReviewedHosts', label: copy.batch51Tools.adminHostTrustReviewedHosts, value: stats.hostTrustReviewedHosts },
    { key: 'hostTrustProvenHosts', label: copy.batch51Tools.adminHostTrustProvenHosts, value: stats.hostTrustProvenHosts },
    { key: 'hostTrustReviews90d', label: copy.batch51Tools.adminHostTrustReviews90d, value: stats.hostTrustReviews90d },
    { key: 'categoryBoardPosts30d', label: copy.batch51Tools.adminCategoryBoardPosts30d, value: stats.categoryBoardPosts30d },
    { key: 'categoryActiveGroups30d', label: copy.batch51Tools.adminCategoryActiveGroups30d, value: stats.categoryActiveGroups30d },
    { key: 'categoryDistinct30d', label: copy.batch51Tools.adminCategoryDistinct30d, value: stats.categoryDistinct30d },
    { key: 'questionBoostAnswers7d', label: copy.batch52Tools.adminQuestionAnswers7d, value: stats.questionBoostAnswers7d },
    { key: 'questionBoostAuthors7d', label: copy.batch52Tools.adminQuestionAuthors7d, value: stats.questionBoostAuthors7d },
    { key: 'questionBoostReactions7d', label: copy.batch52Tools.adminQuestionReactions7d, value: stats.questionBoostReactions7d },
    { key: 'categoryMeetupTopicsUpcoming', label: copy.batch52Tools.adminCategoryMeetupTopicsUpcoming, value: stats.categoryMeetupTopicsUpcoming },
    { key: 'categoryGroupTopics', label: copy.batch52Tools.adminCategoryGroupTopics, value: stats.categoryGroupTopics },
    { key: 'categoryChallengeTopicsActive', label: copy.batch52Tools.adminCategoryChallengeTopicsActive, value: stats.categoryChallengeTopicsActive },
    { key: 'greetingMeetupsUpcoming', label: copy.batch52Tools.adminGreetingMeetupsUpcoming, value: stats.greetingMeetupsUpcoming },
    { key: 'greetingGoingMembersUpcoming', label: copy.batch52Tools.adminGreetingGoingMembersUpcoming, value: stats.greetingGoingMembersUpcoming },
    { key: 'greetingMeetupsSoon7d', label: copy.batch52Tools.adminGreetingMeetupsSoon7d, value: stats.greetingMeetupsSoon7d },
    { key: 'rankingBoardAuthors30d', label: copy.batch52Tools.adminRankingBoardAuthors30d, value: stats.rankingBoardAuthors30d },
    { key: 'rankingGroups3PlusAuthors30d', label: copy.batch52Tools.adminRankingGroups3PlusAuthors30d, value: stats.rankingGroups3PlusAuthors30d },
    { key: 'rankingBoardPosts30d', label: copy.batch52Tools.adminRankingBoardPosts30d, value: stats.rankingBoardPosts30d },
    { key: 'calendarCheckins7d', label: copy.batch52Tools.adminCalendarCheckins7d, value: stats.calendarCheckins7d },
    { key: 'calendarMembers7d', label: copy.batch52Tools.adminCalendarMembers7d, value: stats.calendarMembers7d },
    { key: 'calendarChallenges7d', label: copy.batch52Tools.adminCalendarChallenges7d, value: stats.calendarChallenges7d },
    { key: 'weeklyBoostPosts7d', label: copy.batch52Tools.adminWeeklyPosts7d, value: stats.weeklyBoostPosts7d },
    { key: 'weeklyBoostAuthors7d', label: copy.batch52Tools.adminWeeklyAuthors7d, value: stats.weeklyBoostAuthors7d },
    { key: 'weeklyBoostReactions7d', label: copy.batch52Tools.adminWeeklyReactions7d, value: stats.weeklyBoostReactions7d },
    { key: 'newPosts24h', label: copy.batch53Tools.adminNewPosts24h, value: stats.newPosts24h },
    { key: 'newPostAuthors24h', label: copy.batch53Tools.adminNewPostAuthors24h, value: stats.newPostAuthors24h },
    { key: 'newPhotoPosts24h', label: copy.batch53Tools.adminNewPhotoPosts24h, value: stats.newPhotoPosts24h },
    { key: 'searchMeetupsSoon7d', label: copy.batch53Tools.adminSearchMeetupsSoon7d, value: stats.searchMeetupsSoon7d },
    { key: 'searchGroupsReal', label: copy.batch53Tools.adminSearchGroupsReal, value: stats.searchGroupsReal },
    { key: 'searchChallengesActive', label: copy.batch53Tools.adminSearchChallengesActive, value: stats.searchChallengesActive },
    { key: 'prepMeetupsSoon7d', label: copy.batch53Tools.adminPrepMeetupsSoon7d, value: stats.prepMeetupsSoon7d },
    { key: 'prepGoingMembersSoon7d', label: copy.batch53Tools.adminPrepGoingMembersSoon7d, value: stats.prepGoingMembersSoon7d },
    { key: 'prepMeetupsWithLocationSoon7d', label: copy.batch53Tools.adminPrepMeetupsWithLocationSoon7d, value: stats.prepMeetupsWithLocationSoon7d },
    { key: 'announcementPosts30d', label: copy.batch53Tools.adminAnnouncementPosts30d, value: stats.announcementPosts30d },
    { key: 'announcementGroups30d', label: copy.batch53Tools.adminAnnouncementGroups30d, value: stats.announcementGroups30d },
    { key: 'announcementPinned', label: copy.batch53Tools.adminAnnouncementPinned, value: stats.announcementPinned },
    { key: 'participantCheerComments7d', label: copy.batch53Tools.adminParticipantCheerComments7d, value: stats.participantCheerComments7d },
    { key: 'participantCheerMembers7d', label: copy.batch53Tools.adminParticipantCheerMembers7d, value: stats.participantCheerMembers7d },
    { key: 'participantCheerCheckins7d', label: copy.batch53Tools.adminParticipantCheerCheckins7d, value: stats.participantCheerCheckins7d },
    { key: 'cleanupMessages7d', label: copy.batch53Tools.adminCleanupMessages7d, value: stats.cleanupMessages7d },
    { key: 'cleanupMessageSenders7d', label: copy.batch53Tools.adminCleanupMessageSenders7d, value: stats.cleanupMessageSenders7d },
    { key: 'cleanupMessageConversations7d', label: copy.batch53Tools.adminCleanupMessageConversations7d, value: stats.cleanupMessageConversations7d },
    { key: 'groupNewsGroupsUpcoming', label: copy.batch54Tools.adminGroupNewsGroupsUpcoming, value: stats.groupNewsGroupsUpcoming },
    { key: 'groupNewsMeetups7d', label: copy.batch54Tools.adminGroupNewsMeetups7d, value: stats.groupNewsMeetups7d },
    { key: 'groupNewsGroupsQuiet', label: copy.batch54Tools.adminGroupNewsGroupsQuiet, value: stats.groupNewsGroupsQuiet },
    { key: 'freeMeetupsUpcoming', label: copy.batch54Tools.adminFreeMeetupsUpcoming, value: stats.freeMeetupsUpcoming },
    { key: 'freeMeetupsSoon7d', label: copy.batch54Tools.adminFreeMeetupsSoon7d, value: stats.freeMeetupsSoon7d },
    { key: 'freeMeetupsWithSeats', label: copy.batch54Tools.adminFreeMeetupsWithSeats, value: stats.freeMeetupsWithSeats },
    { key: 'reviewHighlights90d', label: copy.batch54Tools.adminReviewHighlights90d, value: stats.reviewHighlights90d },
    { key: 'reviewHighlightPositive90d', label: copy.batch54Tools.adminReviewPositive90d, value: stats.reviewHighlightPositive90d },
    { key: 'reviewEvents90d', label: copy.batch54Tools.adminReviewEvents90d, value: stats.reviewEvents90d },
    { key: 'popularBoardPosts30d', label: copy.batch54Tools.adminPopularBoardPosts30d, value: stats.popularBoardPosts30d },
    { key: 'popularPhotoPosts30d', label: copy.batch54Tools.adminPopularPhotoPosts30d, value: stats.popularPhotoPosts30d },
    { key: 'popularAuthors30d', label: copy.batch54Tools.adminPopularAuthors30d, value: stats.popularAuthors30d },
    { key: 'forecastActiveChallenges', label: copy.batch54Tools.adminForecastActiveChallenges, value: stats.forecastActiveChallenges },
    { key: 'forecastEnding7d', label: copy.batch54Tools.adminForecastEnding7d, value: stats.forecastEnding7d },
    { key: 'forecastCheckinMembers7d', label: copy.batch54Tools.adminForecastCheckinMembers7d, value: stats.forecastCheckinMembers7d },
    { key: 'notifCategory7d', label: copy.batch54Tools.adminNotifCategory7d, value: stats.notifCategory7d },
    { key: 'notifCategoryUnread7d', label: copy.batch54Tools.adminNotifCategoryUnread7d, value: stats.notifCategoryUnread7d },
    { key: 'notifActionNeeded7d', label: copy.batch54Tools.adminNotifActionNeeded7d, value: stats.notifActionNeeded7d },
    { key: 'photoCollectionPosts7d', label: copy.batch55Tools.adminPhotoCollectionPosts7d, value: stats.photoCollectionPosts7d },
    { key: 'photoCollectionAuthors7d', label: copy.batch55Tools.adminPhotoCollectionAuthors7d, value: stats.photoCollectionAuthors7d },
    { key: 'photoCollectionImages7d', label: copy.batch55Tools.adminPhotoCollectionImages7d, value: stats.photoCollectionImages7d },
    { key: 'weeklyChallengesStarting7d', label: copy.batch55Tools.adminWeeklyChallengesStarting7d, value: stats.weeklyChallengesStarting7d },
    { key: 'weeklyChallengesEnding7d', label: copy.batch55Tools.adminWeeklyChallengesEnding7d, value: stats.weeklyChallengesEnding7d },
    { key: 'weeklyChallengeParticipants', label: copy.batch55Tools.adminWeeklyChallengeParticipants, value: stats.weeklyChallengeParticipants },
    { key: 'reviewTrustReviews90d', label: copy.batch55Tools.adminReviewTrustReviews90d, value: stats.reviewTrustReviews90d },
    { key: 'reviewTrustAttendeeMatched90d', label: copy.batch55Tools.adminReviewTrustAttendeeMatched90d, value: stats.reviewTrustAttendeeMatched90d },
    { key: 'reviewTrustEvents90d', label: copy.batch55Tools.adminReviewTrustEvents90d, value: stats.reviewTrustEvents90d },
    { key: 'rulesConsentAnnouncements90d', label: copy.batch55Tools.adminRulesConsentAnnouncements90d, value: stats.rulesConsentAnnouncements90d },
    { key: 'rulesGroups90d', label: copy.batch55Tools.adminRulesGroups90d, value: stats.rulesGroups90d },
    { key: 'rulesAnnouncements30d', label: copy.batch55Tools.adminRulesAnnouncements30d, value: stats.rulesAnnouncements30d },
    { key: 'followerNew7d', label: copy.batch55Tools.adminFollowerNew7d, value: stats.followerNew7d },
    { key: 'followerMutualPairs', label: copy.batch55Tools.adminFollowerMutualPairs, value: stats.followerMutualPairs },
    { key: 'followerSummaryActiveAuthors7d', label: copy.batch55Tools.adminFollowerSummaryActiveAuthors7d, value: stats.followerSummaryActiveAuthors7d },
    { key: 'composePhotoPosts30d', label: copy.batch55Tools.adminComposePhotoPosts30d, value: stats.composePhotoPosts30d },
    { key: 'composeMultiPhotoPosts30d', label: copy.batch55Tools.adminComposeMultiPhotoPosts30d, value: stats.composeMultiPhotoPosts30d },
    { key: 'composePhotoAuthors30d', label: copy.batch55Tools.adminComposePhotoAuthors30d, value: stats.composePhotoAuthors30d },
    { key: 'recGroupsActive', label: copy.batch56Tools.adminRecGroupsActive, value: stats.recGroupsActive },
    { key: 'recGroupsWithUpcoming', label: copy.batch56Tools.adminRecGroupsWithUpcoming, value: stats.recGroupsWithUpcoming },
    { key: 'recGroupsOpenJoin', label: copy.batch56Tools.adminRecGroupsOpenJoin, value: stats.recGroupsOpenJoin },
    { key: 'closingMeetups7d', label: copy.batch56Tools.adminClosingMeetups7d, value: stats.closingMeetups7d },
    { key: 'closingMeetupsNearFull', label: copy.batch56Tools.adminClosingMeetupsNearFull, value: stats.closingMeetupsNearFull },
    { key: 'closingMeetupsWaitlisted', label: copy.batch56Tools.adminClosingMeetupsWaitlisted, value: stats.closingMeetupsWaitlisted },
    { key: 'regionMeetupsUpcoming', label: copy.batch56Tools.adminRegionMeetupsUpcoming, value: stats.regionMeetupsUpcoming },
    { key: 'regionAttendeesUpcoming', label: copy.batch56Tools.adminRegionAttendeesUpcoming, value: stats.regionAttendeesUpcoming },
    { key: 'regionCitiesKnown', label: copy.batch56Tools.adminRegionCitiesKnown, value: stats.regionCitiesKnown },
    { key: 'groupNewMeetups7d', label: copy.batch56Tools.adminGroupNewMeetups7d, value: stats.groupNewMeetups7d },
    { key: 'groupNewMeetupGroups7d', label: copy.batch56Tools.adminGroupNewMeetupGroups7d, value: stats.groupNewMeetupGroups7d },
    { key: 'groupNewMeetupGoing', label: copy.batch56Tools.adminGroupNewMeetupGoing, value: stats.groupNewMeetupGoing },
    { key: 'rankingChallengesActive', label: copy.batch56Tools.adminRankingChallengesActive, value: stats.rankingChallengesActive },
    { key: 'rankingParticipantsActive', label: copy.batch56Tools.adminRankingParticipantsActive, value: stats.rankingParticipantsActive },
    { key: 'rankingCheckins7d', label: copy.batch56Tools.adminRankingCheckins7d, value: stats.rankingCheckins7d },
    { key: 'commentActivity7d', label: copy.batch56Tools.adminCommentActivity7d, value: stats.commentActivity7d },
    { key: 'commentAuthors7d', label: copy.batch56Tools.adminCommentAuthors7d, value: stats.commentAuthors7d },
    { key: 'commentReplies7d', label: copy.batch56Tools.adminCommentReplies7d, value: stats.commentReplies7d },
    { key: 'todoActiveChallenges', label: copy.batch57Tools.adminTodoActiveChallenges, value: stats.todoActiveChallenges },
    { key: 'todoActiveParticipants', label: copy.batch57Tools.adminTodoActiveParticipants, value: stats.todoActiveParticipants },
    { key: 'todoCheckinsToday', label: copy.batch57Tools.adminTodoCheckinsToday, value: stats.todoCheckinsToday },
    { key: 'newGroups30d', label: copy.batch57Tools.adminNewGroups30d, value: stats.newGroups30d },
    { key: 'newGroups7d', label: copy.batch57Tools.adminNewGroups7d, value: stats.newGroups7d },
    { key: 'newGroupsOpenJoin', label: copy.batch57Tools.adminNewGroupsOpenJoin, value: stats.newGroupsOpenJoin },
    { key: 'matchMeetupsUpcoming', label: copy.batch57Tools.adminMatchMeetupsUpcoming, value: stats.matchMeetupsUpcoming },
    { key: 'matchPairsUpcoming', label: copy.batch57Tools.adminMatchPairsUpcoming, value: stats.matchPairsUpcoming },
    { key: 'matchAttendeesUpcoming', label: copy.batch57Tools.adminMatchAttendeesUpcoming, value: stats.matchAttendeesUpcoming },
    { key: 'boardTopicPosts30d', label: copy.batch57Tools.adminBoardTopicPosts30d, value: stats.boardTopicPosts30d },
    { key: 'boardTopicGroups30d', label: copy.batch57Tools.adminBoardTopicGroups30d, value: stats.boardTopicGroups30d },
    { key: 'boardTopicKinds30d', label: copy.batch57Tools.adminBoardTopicKinds30d, value: stats.boardTopicKinds30d },
    { key: 'weekdayCheckins30d', label: copy.batch57Tools.adminWeekdayCheckins30d, value: stats.weekdayCheckins30d },
    { key: 'weekdayCheckinMembers30d', label: copy.batch57Tools.adminWeekdayCheckinMembers30d, value: stats.weekdayCheckinMembers30d },
    { key: 'weekdayActiveChallenges', label: copy.batch57Tools.adminWeekdayActiveChallenges, value: stats.weekdayActiveChallenges },
    { key: 'savedPosts7d', label: copy.batch57Tools.adminSavedPosts7d, value: stats.savedPosts7d },
    { key: 'savedMembers7d', label: copy.batch57Tools.adminSavedMembers7d, value: stats.savedMembers7d },
    { key: 'savedDistinctPosts7d', label: copy.batch57Tools.adminSavedDistinctPosts7d, value: stats.savedDistinctPosts7d },
    { key: 'commentHeavyPosts7d', label: copy.batch58Tools.adminCommentHeavyPosts7d, value: stats.commentHeavyPosts7d },
    { key: 'commentHeavyComments7d', label: copy.batch58Tools.adminCommentHeavyComments7d, value: stats.commentHeavyComments7d },
    { key: 'commentHeavyAuthors7d', label: copy.batch58Tools.adminCommentHeavyAuthors7d, value: stats.commentHeavyAuthors7d },
    { key: 'regionGroupsUpcoming', label: copy.batch58Tools.adminRegionGroupsUpcoming, value: stats.regionGroupsUpcoming },
    { key: 'regionKindsUpcoming', label: copy.batch58Tools.adminRegionKindsUpcoming, value: stats.regionKindsUpcoming },
    { key: 'regionMeetupsLocatedUpcoming', label: copy.batch58Tools.adminRegionMeetupsLocatedUpcoming, value: stats.regionMeetupsLocatedUpcoming },
    { key: 'hostOtherHostsUpcoming', label: copy.batch58Tools.adminHostOtherHostsUpcoming, value: stats.hostOtherHostsUpcoming },
    { key: 'hostOtherMeetupsUpcoming', label: copy.batch58Tools.adminHostOtherMeetupsUpcoming, value: stats.hostOtherMeetupsUpcoming },
    { key: 'hostOtherGoingUpcoming', label: copy.batch58Tools.adminHostOtherGoingUpcoming, value: stats.hostOtherGoingUpcoming },
    { key: 'anniversaryMembers30d', label: copy.batch58Tools.adminAnniversaryMembers30d, value: stats.anniversaryMembers30d },
    { key: 'anniversaryGroups30d', label: copy.batch58Tools.adminAnniversaryGroups30d, value: stats.anniversaryGroups30d },
    { key: 'anniversaryActiveMembers', label: copy.batch58Tools.adminAnniversaryActiveMembers, value: stats.anniversaryActiveMembers },
    { key: 'participantActive7d', label: copy.batch58Tools.adminParticipantActive7d, value: stats.participantActive7d },
    { key: 'participantCheckedToday', label: copy.batch58Tools.adminParticipantCheckedToday, value: stats.participantCheckedToday },
    { key: 'participantNeverStarted', label: copy.batch58Tools.adminParticipantNeverStarted, value: stats.participantNeverStarted },
    { key: 'attendanceBoostAttended90d', label: copy.batch58Tools.adminAttendanceBoostAttended90d, value: stats.attendanceBoostAttended90d },
    { key: 'attendanceBoostMembers90d', label: copy.batch58Tools.adminAttendanceBoostMembers90d, value: stats.attendanceBoostMembers90d },
    { key: 'attendanceBoostRate90d', label: copy.batch58Tools.adminAttendanceBoostRate90d, value: stats.attendanceBoostRate90d },
    { key: 'weekScheduleMeetups7d', label: copy.batch59Tools.adminWeekScheduleMeetups7d, value: stats.weekScheduleMeetups7d },
    { key: 'weekScheduleMembers7d', label: copy.batch59Tools.adminWeekScheduleMembers7d, value: stats.weekScheduleMembers7d },
    { key: 'weekScheduleDeadlines7d', label: copy.batch59Tools.adminWeekScheduleDeadlines7d, value: stats.weekScheduleDeadlines7d },
    { key: 'popularTopicMeetupsUpcoming', label: copy.batch59Tools.adminPopularTopicMeetupsUpcoming, value: stats.popularTopicMeetupsUpcoming },
    { key: 'popularTopicKindsUpcoming', label: copy.batch59Tools.adminPopularTopicKindsUpcoming, value: stats.popularTopicKindsUpcoming },
    { key: 'popularTopicGoingUpcoming', label: copy.batch59Tools.adminPopularTopicGoingUpcoming, value: stats.popularTopicGoingUpcoming },
    { key: 'newAttendeeGoingUpcoming', label: copy.batch59Tools.adminNewAttendeeGoingUpcoming, value: stats.newAttendeeGoingUpcoming },
    { key: 'newAttendeeMeetupsUpcoming', label: copy.batch59Tools.adminNewAttendeeMeetupsUpcoming, value: stats.newAttendeeMeetupsUpcoming },
    { key: 'newAttendeeMembers30d', label: copy.batch59Tools.adminNewAttendeeMembers30d, value: stats.newAttendeeMembers30d },
    { key: 'opsBoostJoins30d', label: copy.batch59Tools.adminOpsBoostJoins30d, value: stats.opsBoostJoins30d },
    { key: 'opsBoostBoardPosts30d', label: copy.batch59Tools.adminOpsBoostBoardPosts30d, value: stats.opsBoostBoardPosts30d },
    { key: 'opsBoostPendingRequests', label: copy.batch59Tools.adminOpsBoostPendingRequests, value: stats.opsBoostPendingRequests },
    { key: 'photoHighlightPhotos30d', label: copy.batch59Tools.adminPhotoHighlightPhotos30d, value: stats.photoHighlightPhotos30d },
    { key: 'photoHighlightMembers30d', label: copy.batch59Tools.adminPhotoHighlightMembers30d, value: stats.photoHighlightMembers30d },
    { key: 'photoHighlightCheered30d', label: copy.batch59Tools.adminPhotoHighlightCheered30d, value: stats.photoHighlightCheered30d },
    { key: 'groupChatMessages7d', label: copy.batch59Tools.adminGroupChatMessages7d, value: stats.groupChatMessages7d },
    { key: 'groupChatSenders7d', label: copy.batch59Tools.adminGroupChatSenders7d, value: stats.groupChatSenders7d },
    { key: 'groupChatConversations7d', label: copy.batch59Tools.adminGroupChatConversations7d, value: stats.groupChatConversations7d },
    { key: 'commentHighlightComments7d', label: copy.batch60Tools.adminCommentHighlightComments7d, value: stats.commentHighlightComments7d },
    { key: 'commentHighlightCommenters7d', label: copy.batch60Tools.adminCommentHighlightCommenters7d, value: stats.commentHighlightCommenters7d },
    { key: 'commentHighlightReplies7d', label: copy.batch60Tools.adminCommentHighlightReplies7d, value: stats.commentHighlightReplies7d },
    { key: 'todayMeetupsToday', label: copy.batch60Tools.adminTodayMeetupsToday, value: stats.todayMeetupsToday },
    { key: 'todayMeetupsGoing', label: copy.batch60Tools.adminTodayMeetupsGoing, value: stats.todayMeetupsGoing },
    { key: 'todayMeetupsFree', label: copy.batch60Tools.adminTodayMeetupsFree, value: stats.todayMeetupsFree },
    { key: 'groupRegionMembersKnown', label: copy.batch60Tools.adminGroupRegionMembersKnown, value: stats.groupRegionMembersKnown },
    { key: 'groupRegionKinds', label: copy.batch60Tools.adminGroupRegionKinds, value: stats.groupRegionKinds },
    { key: 'groupRegionGroups', label: copy.batch60Tools.adminGroupRegionGroups, value: stats.groupRegionGroups },
    { key: 'myRecordCheckins30d', label: copy.batch60Tools.adminMyRecordCheckins30d, value: stats.myRecordCheckins30d },
    { key: 'myRecordPhoto30d', label: copy.batch60Tools.adminMyRecordPhoto30d, value: stats.myRecordPhoto30d },
    { key: 'myRecordMembers30d', label: copy.batch60Tools.adminMyRecordMembers30d, value: stats.myRecordMembers30d },
    { key: 'followingFreshPosts7d', label: copy.batch61Tools.adminFollowingFreshPosts7d, value: stats.followingFreshPosts7d },
    { key: 'followingFreshAuthors7d', label: copy.batch61Tools.adminFollowingFreshAuthors7d, value: stats.followingFreshAuthors7d },
    { key: 'followingFreshPhoto7d', label: copy.batch61Tools.adminFollowingFreshPhoto7d, value: stats.followingFreshPhoto7d },
    { key: 'weekendChallenges', label: copy.batch61Tools.adminWeekendChallenges, value: stats.weekendChallenges },
    { key: 'weekendChallengeParticipants', label: copy.batch61Tools.adminWeekendChallengeParticipants, value: stats.weekendChallengeParticipants },
    { key: 'weekendChallengeStarting', label: copy.batch61Tools.adminWeekendChallengeStarting, value: stats.weekendChallengeStarting },
    { key: 'roleGoingUpcoming', label: copy.batch61Tools.adminRoleGoingUpcoming, value: stats.roleGoingUpcoming },
    { key: 'roleManagersGoingUpcoming', label: copy.batch61Tools.adminRoleManagersGoingUpcoming, value: stats.roleManagersGoingUpcoming },
    { key: 'roleWaitlistedUpcoming', label: copy.batch61Tools.adminRoleWaitlistedUpcoming, value: stats.roleWaitlistedUpcoming },
    { key: 'boardGalleryPhotos30d', label: copy.batch61Tools.adminBoardGalleryPhotos30d, value: stats.boardGalleryPhotos30d },
    { key: 'boardGalleryAuthors30d', label: copy.batch61Tools.adminBoardGalleryAuthors30d, value: stats.boardGalleryAuthors30d },
    { key: 'boardGalleryGroups30d', label: copy.batch61Tools.adminBoardGalleryGroups30d, value: stats.boardGalleryGroups30d },
    { key: 'cheerHighlightCheers7d', label: copy.batch61Tools.adminCheerHighlightCheers7d, value: stats.cheerHighlightCheers7d },
    { key: 'cheerHighlightAuthors7d', label: copy.batch61Tools.adminCheerHighlightAuthors7d, value: stats.cheerHighlightAuthors7d },
    { key: 'cheerHighlightCheckins7d', label: copy.batch61Tools.adminCheerHighlightCheckins7d, value: stats.cheerHighlightCheckins7d },
    { key: 'reactionPosts30d', label: copy.batch61Tools.adminReactionPosts30d, value: stats.reactionPosts30d },
    { key: 'reactionLikes30d', label: copy.batch61Tools.adminReactionLikes30d, value: stats.reactionLikes30d },
    { key: 'reactionComments30d', label: copy.batch61Tools.adminReactionComments30d, value: stats.reactionComments30d },
    { key: 'recChallengeOpen', label: copy.batch62Tools.adminRecChallengeOpen, value: stats.recChallengeOpen },
    { key: 'recChallengeParticipants', label: copy.batch62Tools.adminRecChallengeParticipants, value: stats.recChallengeParticipants },
    { key: 'recChallengeStarting7d', label: copy.batch62Tools.adminRecChallengeStarting7d, value: stats.recChallengeStarting7d },
    { key: 'newMeetups7d', label: copy.batch62Tools.adminNewMeetups7d, value: stats.newMeetups7d },
    { key: 'newMeetupGoing', label: copy.batch62Tools.adminNewMeetupGoing, value: stats.newMeetupGoing },
    { key: 'newMeetupFree7d', label: copy.batch62Tools.adminNewMeetupFree7d, value: stats.newMeetupFree7d },
    { key: 'attendeeActivityActive', label: copy.batch62Tools.adminAttendeeActivityActive, value: stats.attendeeActivityActive },
    { key: 'attendeeActivityPosts30d', label: copy.batch62Tools.adminAttendeeActivityPosts30d, value: stats.attendeeActivityPosts30d },
    { key: 'attendeeActivityComments30d', label: copy.batch62Tools.adminAttendeeActivityComments30d, value: stats.attendeeActivityComments30d },
    { key: 'groupInterestMembers', label: copy.batch62Tools.adminGroupInterestMembers, value: stats.groupInterestMembers },
    { key: 'groupInterestKinds', label: copy.batch62Tools.adminGroupInterestKinds, value: stats.groupInterestKinds },
    { key: 'groupInterestGroups', label: copy.batch62Tools.adminGroupInterestGroups, value: stats.groupInterestGroups },
    { key: 'participantRegionKnown', label: copy.batch62Tools.adminParticipantRegionKnown, value: stats.participantRegionKnown },
    { key: 'participantRegionKinds', label: copy.batch62Tools.adminParticipantRegionKinds, value: stats.participantRegionKinds },
    { key: 'participantRegionChallenges', label: copy.batch62Tools.adminParticipantRegionChallenges, value: stats.participantRegionChallenges },
    { key: 'myGroupActiveMemberships', label: copy.batch62Tools.adminMyGroupActiveMemberships, value: stats.myGroupActiveMemberships },
    { key: 'myGroupManagerMemberships', label: copy.batch62Tools.adminMyGroupManagerMemberships, value: stats.myGroupManagerMemberships },
    { key: 'myGroupBoardPosts30d', label: copy.batch62Tools.adminMyGroupBoardPosts30d, value: stats.myGroupBoardPosts30d },
    { key: 'topicNewPosts7d', label: copy.batch63Tools.adminTopicNewPosts7d, value: stats.topicNewPosts7d },
    { key: 'topicNewKinds7d', label: copy.batch63Tools.adminTopicNewKinds7d, value: stats.topicNewKinds7d },
    { key: 'topicNewAuthors7d', label: copy.batch63Tools.adminTopicNewAuthors7d, value: stats.topicNewAuthors7d },
    { key: 'myRegionMeetupsUpcoming', label: copy.batch63Tools.adminMyRegionMeetupsUpcoming, value: stats.myRegionMeetupsUpcoming },
    { key: 'myRegionKindsUpcoming', label: copy.batch63Tools.adminMyRegionKindsUpcoming, value: stats.myRegionKindsUpcoming },
    { key: 'myRegionGoingUpcoming', label: copy.batch63Tools.adminMyRegionGoingUpcoming, value: stats.myRegionGoingUpcoming },
    { key: 'reviewAuthors90d', label: copy.batch63Tools.adminReviewAuthors90d, value: stats.reviewAuthors90d },
    { key: 'reviewAuthorReviews90d', label: copy.batch63Tools.adminReviewAuthorReviews90d, value: stats.reviewAuthorReviews90d },
    { key: 'reviewAuthorEvents90d', label: copy.batch63Tools.adminReviewAuthorEvents90d, value: stats.reviewAuthorEvents90d },
    { key: 'memberJoins30d', label: copy.batch63Tools.adminMemberJoins30d, value: stats.memberJoins30d },
    { key: 'memberJoinsPrev30d', label: copy.batch63Tools.adminMemberJoinsPrev30d, value: stats.memberJoinsPrev30d },
    { key: 'memberJoinGroups30d', label: copy.batch63Tools.adminMemberJoinGroups30d, value: stats.memberJoinGroups30d },
    { key: 'checkinTime30d', label: copy.batch63Tools.adminCheckinTime30d, value: stats.checkinTime30d },
    { key: 'checkinTimeMembers30d', label: copy.batch63Tools.adminCheckinTimeMembers30d, value: stats.checkinTimeMembers30d },
    { key: 'checkinTimePeakShare30d', label: copy.batch63Tools.adminCheckinTimePeakShare30d, value: stats.checkinTimePeakShare30d },
    { key: 'followingPairsActive', label: copy.batch63Tools.adminFollowingPairsActive, value: stats.followingPairsActive },
    { key: 'followingMembersActive', label: copy.batch63Tools.adminFollowingMembersActive, value: stats.followingMembersActive },
    { key: 'followingActivityPosts7d', label: copy.batch63Tools.adminFollowingActivityPosts7d, value: stats.followingActivityPosts7d },
    { key: 'monthPosts', label: copy.batch64Tools.adminMonthPosts, value: stats.monthPosts },
    { key: 'monthPostAuthors', label: copy.batch64Tools.adminMonthPostAuthors, value: stats.monthPostAuthors },
    { key: 'monthPhotoPosts', label: copy.batch64Tools.adminMonthPhotoPosts, value: stats.monthPhotoPosts },
    { key: 'categoryChallengesActive', label: copy.batch64Tools.adminCategoryChallengesActive, value: stats.categoryChallengesActive },
    { key: 'categoryChallengeKinds', label: copy.batch64Tools.adminCategoryChallengeKinds, value: stats.categoryChallengeKinds },
    { key: 'categoryChallengeParticipants', label: copy.batch64Tools.adminCategoryChallengeParticipants, value: stats.categoryChallengeParticipants },
    { key: 'followPickMeetupsUpcoming', label: copy.batch64Tools.adminFollowPickMeetupsUpcoming, value: stats.followPickMeetupsUpcoming },
    { key: 'followPickGoingUpcoming', label: copy.batch64Tools.adminFollowPickGoingUpcoming, value: stats.followPickGoingUpcoming },
    { key: 'followPickPairsActive', label: copy.batch64Tools.adminFollowPickPairsActive, value: stats.followPickPairsActive },
    { key: 'boardQuestions30d', label: copy.batch64Tools.adminBoardQuestions30d, value: stats.boardQuestions30d },
    { key: 'boardQuestionGroups30d', label: copy.batch64Tools.adminBoardQuestionGroups30d, value: stats.boardQuestionGroups30d },
    { key: 'boardQuestionAuthors30d', label: copy.batch64Tools.adminBoardQuestionAuthors30d, value: stats.boardQuestionAuthors30d },
    { key: 'photoCheckinTime30d', label: copy.batch64Tools.adminPhotoCheckinTime30d, value: stats.photoCheckinTime30d },
    { key: 'photoCheckinTimeMembers30d', label: copy.batch64Tools.adminPhotoCheckinTimeMembers30d, value: stats.photoCheckinTimeMembers30d },
    { key: 'photoCheckinPeakShare30d', label: copy.batch64Tools.adminPhotoCheckinPeakShare30d, value: stats.photoCheckinPeakShare30d },
    { key: 'notifWeek7d', label: copy.batch64Tools.adminNotifWeek7d, value: stats.notifWeek7d },
    { key: 'notifWeekUnread7d', label: copy.batch64Tools.adminNotifWeekUnread7d, value: stats.notifWeekUnread7d },
    { key: 'notifWeekMembers7d', label: copy.batch64Tools.adminNotifWeekMembers7d, value: stats.notifWeekMembers7d },
    { key: 'topicWeekPosts7d', label: copy.batch65Tools.adminTopicWeekPosts7d, value: stats.topicWeekPosts7d },
    { key: 'topicWeekKinds7d', label: copy.batch65Tools.adminTopicWeekKinds7d, value: stats.topicWeekKinds7d },
    { key: 'topicWeekRising7d', label: copy.batch65Tools.adminTopicWeekRising7d, value: stats.topicWeekRising7d },
    { key: 'groupCategoryGroups', label: copy.batch65Tools.adminGroupCategoryGroups, value: stats.groupCategoryGroups },
    { key: 'groupCategoryKinds', label: copy.batch65Tools.adminGroupCategoryKinds, value: stats.groupCategoryKinds },
    { key: 'groupCategoryOpen', label: copy.batch65Tools.adminGroupCategoryOpen, value: stats.groupCategoryOpen },
    { key: 'placeRegionMeetupsUpcoming', label: copy.batch65Tools.adminPlaceRegionMeetupsUpcoming, value: stats.placeRegionMeetupsUpcoming },
    { key: 'placeRegionKindsUpcoming', label: copy.batch65Tools.adminPlaceRegionKindsUpcoming, value: stats.placeRegionKindsUpcoming },
    { key: 'placeRegionGoingUpcoming', label: copy.batch65Tools.adminPlaceRegionGoingUpcoming, value: stats.placeRegionGoingUpcoming },
    { key: 'memberFollowMembershipsActive', label: copy.batch65Tools.adminMemberFollowMembershipsActive, value: stats.memberFollowMembershipsActive },
    { key: 'memberFollowMembersActive', label: copy.batch65Tools.adminMemberFollowMembersActive, value: stats.memberFollowMembersActive },
    { key: 'memberFollowPairsActive', label: copy.batch65Tools.adminMemberFollowPairsActive, value: stats.memberFollowPairsActive },
    { key: 'participantInterestParticipants', label: copy.batch65Tools.adminParticipantInterestParticipants, value: stats.participantInterestParticipants },
    { key: 'participantInterestKnown', label: copy.batch65Tools.adminParticipantInterestKnown, value: stats.participantInterestKnown },
    { key: 'participantInterestKinds', label: copy.batch65Tools.adminParticipantInterestKinds, value: stats.participantInterestKinds },
    { key: 'messageWeek7d', label: copy.batch65Tools.adminMessageWeek7d, value: stats.messageWeek7d },
    { key: 'messageWeekSenders7d', label: copy.batch65Tools.adminMessageWeekSenders7d, value: stats.messageWeekSenders7d },
    { key: 'messageWeekConversations7d', label: copy.batch65Tools.adminMessageWeekConversations7d, value: stats.messageWeekConversations7d },
    { key: 'reasonMeetupsUpcoming', label: copy.batch66Tools.adminReasonMeetupsUpcoming, value: stats.reasonMeetupsUpcoming },
    { key: 'reasonFreeUpcoming', label: copy.batch66Tools.adminReasonFreeUpcoming, value: stats.reasonFreeUpcoming },
    { key: 'reasonSoonUpcoming', label: copy.batch66Tools.adminReasonSoonUpcoming, value: stats.reasonSoonUpcoming },
    { key: 'groupRankGroups', label: copy.batch66Tools.adminGroupRankGroups, value: stats.groupRankGroups },
    { key: 'groupRankWithUpcoming', label: copy.batch66Tools.adminGroupRankWithUpcoming, value: stats.groupRankWithUpcoming },
    { key: 'groupRankUpcomingMeetups', label: copy.batch66Tools.adminGroupRankUpcomingMeetups, value: stats.groupRankUpcomingMeetups },
    { key: 'regionMatchGoingUpcoming', label: copy.batch66Tools.adminRegionMatchGoingUpcoming, value: stats.regionMatchGoingUpcoming },
    { key: 'regionMatchKnownCityMembers', label: copy.batch66Tools.adminRegionMatchKnownCityMembers, value: stats.regionMatchKnownCityMembers },
    { key: 'regionMatchCityKinds', label: copy.batch66Tools.adminRegionMatchCityKinds, value: stats.regionMatchCityKinds },
    { key: 'boardReviewPosts30d', label: copy.batch66Tools.adminBoardReviewPosts30d, value: stats.boardReviewPosts30d },
    { key: 'boardReviewGroups30d', label: copy.batch66Tools.adminBoardReviewGroups30d, value: stats.boardReviewGroups30d },
    { key: 'boardReviewAuthors30d', label: copy.batch66Tools.adminBoardReviewAuthors30d, value: stats.boardReviewAuthors30d },
    { key: 'streakCheckins30d', label: copy.batch66Tools.adminStreakCheckins30d, value: stats.streakCheckins30d },
    { key: 'streakMembers30d', label: copy.batch66Tools.adminStreakMembers30d, value: stats.streakMembers30d },
    { key: 'streakLongMembers', label: copy.batch66Tools.adminStreakLongMembers, value: stats.streakLongMembers },
    { key: 'myGroupMeetupActiveGroups', label: copy.batch66Tools.adminMyGroupMeetupActiveGroups, value: stats.myGroupMeetupActiveGroups },
    { key: 'myGroupMeetupsUpcoming', label: copy.batch66Tools.adminMyGroupMeetupsUpcoming, value: stats.myGroupMeetupsUpcoming },
    { key: 'myGroupGoingUpcoming', label: copy.batch66Tools.adminMyGroupGoingUpcoming, value: stats.myGroupGoingUpcoming },
    { key: 'authorPosts30d', label: copy.batch67Tools.adminAuthorPosts30d, value: stats.authorPosts30d },
    { key: 'authorActive30d', label: copy.batch67Tools.adminAuthorActive30d, value: stats.authorActive30d },
    { key: 'authorReactions30d', label: copy.batch67Tools.adminAuthorReactions30d, value: stats.authorReactions30d },
    { key: 'regionRankMeetupsUpcoming', label: copy.batch67Tools.adminRegionRankMeetupsUpcoming, value: stats.regionRankMeetupsUpcoming },
    { key: 'regionRankKindsUpcoming', label: copy.batch67Tools.adminRegionRankKindsUpcoming, value: stats.regionRankKindsUpcoming },
    { key: 'regionRankGoingUpcoming', label: copy.batch67Tools.adminRegionRankGoingUpcoming, value: stats.regionRankGoingUpcoming },
    { key: 'reviewTrendReviews90d', label: copy.batch67Tools.adminReviewTrendReviews90d, value: stats.reviewTrendReviews90d },
    { key: 'reviewTrendAverage90d', label: copy.batch67Tools.adminReviewTrendAverage90d, value: stats.reviewTrendAverage90d },
    { key: 'reviewTrendPositive90d', label: copy.batch67Tools.adminReviewTrendPositive90d, value: stats.reviewTrendPositive90d },
    { key: 'memberRoleActive', label: copy.batch67Tools.adminMemberRoleActive, value: stats.memberRoleActive },
    { key: 'memberRoleManagers', label: copy.batch67Tools.adminMemberRoleManagers, value: stats.memberRoleManagers },
    { key: 'memberRolePending', label: copy.batch67Tools.adminMemberRolePending, value: stats.memberRolePending },
    { key: 'participantFollowParticipants', label: copy.batch67Tools.adminParticipantFollowParticipants, value: stats.participantFollowParticipants },
    { key: 'participantFollowPairs', label: copy.batch67Tools.adminParticipantFollowPairs, value: stats.participantFollowPairs },
    { key: 'participantFollowFollowingPairs', label: copy.batch67Tools.adminParticipantFollowFollowingPairs, value: stats.participantFollowFollowingPairs },
    { key: 'myInterestMembers', label: copy.batch67Tools.adminMyInterestMembers, value: stats.myInterestMembers },
    { key: 'myInterestKinds', label: copy.batch67Tools.adminMyInterestKinds, value: stats.myInterestKinds },
    { key: 'myInterestPosts30d', label: copy.batch67Tools.adminMyInterestPosts30d, value: stats.myInterestPosts30d },
    { key: 'groupWeekMeetups7d', label: copy.batch68Tools.adminGroupWeekMeetups7d, value: stats.groupWeekMeetups7d },
    { key: 'groupWeekGroups7d', label: copy.batch68Tools.adminGroupWeekGroups7d, value: stats.groupWeekGroups7d },
    { key: 'groupWeekGoing7d', label: copy.batch68Tools.adminGroupWeekGoing7d, value: stats.groupWeekGoing7d },
    { key: 'challengeCategoryOpen', label: copy.batch68Tools.adminChallengeCategoryOpen, value: stats.challengeCategoryOpen },
    { key: 'challengeCategoryKinds', label: copy.batch68Tools.adminChallengeCategoryKinds, value: stats.challengeCategoryKinds },
    { key: 'challengeCategoryParticipants', label: copy.batch68Tools.adminChallengeCategoryParticipants, value: stats.challengeCategoryParticipants },
    { key: 'attendeeReviewReviews90d', label: copy.batch68Tools.adminAttendeeReviewReviews90d, value: stats.attendeeReviewReviews90d },
    { key: 'attendeeReviewAttendees90d', label: copy.batch68Tools.adminAttendeeReviewAttendees90d, value: stats.attendeeReviewAttendees90d },
    { key: 'attendeeReviewAverage90d', label: copy.batch68Tools.adminAttendeeReviewAverage90d, value: stats.attendeeReviewAverage90d },
    { key: 'boardAuthorPosts30d', label: copy.batch68Tools.adminBoardAuthorPosts30d, value: stats.boardAuthorPosts30d },
    { key: 'boardAuthorAuthors30d', label: copy.batch68Tools.adminBoardAuthorAuthors30d, value: stats.boardAuthorAuthors30d },
    { key: 'boardAuthorGroups30d', label: copy.batch68Tools.adminBoardAuthorGroups30d, value: stats.boardAuthorGroups30d },
    { key: 'checkinTextCheckins30d', label: copy.batch68Tools.adminCheckinTextCheckins30d, value: stats.checkinTextCheckins30d },
    { key: 'checkinTextWithText30d', label: copy.batch68Tools.adminCheckinTextWithText30d, value: stats.checkinTextWithText30d },
    { key: 'checkinTextAuthors30d', label: copy.batch68Tools.adminCheckinTextAuthors30d, value: stats.checkinTextAuthors30d },
    { key: 'commentReactionReplies30d', label: copy.batch68Tools.adminCommentReactionReplies30d, value: stats.commentReactionReplies30d },
    { key: 'commentReactionReplied30d', label: copy.batch68Tools.adminCommentReactionReplied30d, value: stats.commentReactionReplied30d },
    { key: 'commentReactionRepliers30d', label: copy.batch68Tools.adminCommentReactionRepliers30d, value: stats.commentReactionRepliers30d },
    { key: 'hashtagAuthorPosts30d', label: copy.batch69Tools.adminHashtagAuthorPosts30d, value: stats.hashtagAuthorPosts30d },
    { key: 'hashtagAuthorAuthors30d', label: copy.batch69Tools.adminHashtagAuthorAuthors30d, value: stats.hashtagAuthorAuthors30d },
    { key: 'hashtagAuthorTags30d', label: copy.batch69Tools.adminHashtagAuthorTags30d, value: stats.hashtagAuthorTags30d },
    { key: 'meetupTopicUpcoming', label: copy.batch69Tools.adminMeetupTopicUpcoming, value: stats.meetupTopicUpcoming },
    { key: 'meetupTopicKindsUpcoming', label: copy.batch69Tools.adminMeetupTopicKindsUpcoming, value: stats.meetupTopicKindsUpcoming },
    { key: 'meetupTopicGoingUpcoming', label: copy.batch69Tools.adminMeetupTopicGoingUpcoming, value: stats.meetupTopicGoingUpcoming },
    { key: 'attendeeCommentComments30d', label: copy.batch69Tools.adminAttendeeCommentComments30d, value: stats.attendeeCommentComments30d },
    { key: 'attendeeCommentCommenters30d', label: copy.batch69Tools.adminAttendeeCommentCommenters30d, value: stats.attendeeCommentCommenters30d },
    { key: 'attendeeCommentReplies30d', label: copy.batch69Tools.adminAttendeeCommentReplies30d, value: stats.attendeeCommentReplies30d },
    { key: 'groupRegionRankMembersKnown', label: copy.batch69Tools.adminGroupRegionRankMembersKnown, value: stats.groupRegionRankMembersKnown },
    { key: 'groupRegionRankKinds', label: copy.batch69Tools.adminGroupRegionRankKinds, value: stats.groupRegionRankKinds },
    { key: 'groupRegionRankGroups', label: copy.batch69Tools.adminGroupRegionRankGroups, value: stats.groupRegionRankGroups },
    { key: 'checkinPhotoAuthorPhotos30d', label: copy.batch69Tools.adminCheckinPhotoAuthorPhotos30d, value: stats.checkinPhotoAuthorPhotos30d },
    { key: 'checkinPhotoAuthorAuthors30d', label: copy.batch69Tools.adminCheckinPhotoAuthorAuthors30d, value: stats.checkinPhotoAuthorAuthors30d },
    { key: 'checkinPhotoAuthorChallenges30d', label: copy.batch69Tools.adminCheckinPhotoAuthorChallenges30d, value: stats.checkinPhotoAuthorChallenges30d },
    { key: 'savedTopicSaves', label: copy.batch69Tools.adminSavedTopicSaves, value: stats.savedTopicSaves },
    { key: 'savedTopicMembers', label: copy.batch69Tools.adminSavedTopicMembers, value: stats.savedTopicMembers },
    { key: 'savedTopicKinds', label: copy.batch69Tools.adminSavedTopicKinds, value: stats.savedTopicKinds },
    { key: 'reviewTodoEvents14d', label: copy.batch70Tools.adminReviewTodoEvents14d, value: stats.reviewTodoEvents14d },
    { key: 'reviewTodoGoing14d', label: copy.batch70Tools.adminReviewTodoGoing14d, value: stats.reviewTodoGoing14d },
    { key: 'reviewTodoReviews14d', label: copy.batch70Tools.adminReviewTodoReviews14d, value: stats.reviewTodoReviews14d },
    { key: 'exploreGroupRegionGroups', label: copy.batch70Tools.adminExploreGroupRegionGroups, value: stats.exploreGroupRegionGroups },
    { key: 'exploreGroupRegionKinds', label: copy.batch70Tools.adminExploreGroupRegionKinds, value: stats.exploreGroupRegionKinds },
    { key: 'exploreGroupRegionMeetups', label: copy.batch70Tools.adminExploreGroupRegionMeetups, value: stats.exploreGroupRegionMeetups },
    { key: 'participantRankCheckins7d', label: copy.batch70Tools.adminParticipantRankCheckins7d, value: stats.participantRankCheckins7d },
    { key: 'participantRankMembers7d', label: copy.batch70Tools.adminParticipantRankMembers7d, value: stats.participantRankMembers7d },
    { key: 'participantRankChallenges7d', label: copy.batch70Tools.adminParticipantRankChallenges7d, value: stats.participantRankChallenges7d },
    { key: 'myTopicPosts', label: copy.batch70Tools.adminMyTopicPosts, value: stats.myTopicPosts },
    { key: 'myTopicAuthors', label: copy.batch70Tools.adminMyTopicAuthors, value: stats.myTopicAuthors },
    { key: 'myTopicKinds', label: copy.batch70Tools.adminMyTopicKinds, value: stats.myTopicKinds },
    { key: 'photoAuthorPosts30d', label: copy.batch71Tools.adminPhotoAuthorPosts30d, value: stats.photoAuthorPosts30d },
    { key: 'photoAuthorAuthors30d', label: copy.batch71Tools.adminPhotoAuthorAuthors30d, value: stats.photoAuthorAuthors30d },
    { key: 'photoAuthorPhotos30d', label: copy.batch71Tools.adminPhotoAuthorPhotos30d, value: stats.photoAuthorPhotos30d },
    { key: 'meetupCategoryUpcoming', label: copy.batch71Tools.adminMeetupCategoryUpcoming, value: stats.meetupCategoryUpcoming },
    { key: 'meetupCategoryKinds', label: copy.batch71Tools.adminMeetupCategoryKinds, value: stats.meetupCategoryKinds },
    { key: 'meetupCategoryGoing', label: copy.batch71Tools.adminMeetupCategoryGoing, value: stats.meetupCategoryGoing },
    { key: 'attendeeInterestMeetups', label: copy.batch71Tools.adminAttendeeInterestMeetups, value: stats.attendeeInterestMeetups },
    { key: 'attendeeInterestAttendees', label: copy.batch71Tools.adminAttendeeInterestAttendees, value: stats.attendeeInterestAttendees },
    { key: 'attendeeInterestKinds', label: copy.batch71Tools.adminAttendeeInterestKinds, value: stats.attendeeInterestKinds },
    { key: 'groupTrendBoardPosts28d', label: copy.batch71Tools.adminGroupTrendBoardPosts28d, value: stats.groupTrendBoardPosts28d },
    { key: 'groupTrendAuthors28d', label: copy.batch71Tools.adminGroupTrendAuthors28d, value: stats.groupTrendAuthors28d },
    { key: 'groupTrendGroups28d', label: copy.batch71Tools.adminGroupTrendGroups28d, value: stats.groupTrendGroups28d },
    { key: 'checkinWeekCheckins28d', label: copy.batch71Tools.adminCheckinWeekCheckins28d, value: stats.checkinWeekCheckins28d },
    { key: 'checkinWeekMembers28d', label: copy.batch71Tools.adminCheckinWeekMembers28d, value: stats.checkinWeekMembers28d },
    { key: 'checkinWeekChallenges28d', label: copy.batch71Tools.adminCheckinWeekChallenges28d, value: stats.checkinWeekChallenges28d },
    { key: 'followerWeekNew7d', label: copy.batch71Tools.adminFollowerWeekNew7d, value: stats.followerWeekNew7d },
    { key: 'followerWeekMembers7d', label: copy.batch71Tools.adminFollowerWeekMembers7d, value: stats.followerWeekMembers7d },
    { key: 'followerWeekPending', label: copy.batch71Tools.adminFollowerWeekPending, value: stats.followerWeekPending },
    { key: 'challengeDeadlineClosing7d', label: copy.batch72Tools.adminChallengeDeadlineClosing7d, value: stats.challengeDeadlineClosing7d },
    { key: 'challengeDeadlineParticipants', label: copy.batch72Tools.adminChallengeDeadlineParticipants, value: stats.challengeDeadlineParticipants },
    { key: 'challengeDeadlineMembers', label: copy.batch72Tools.adminChallengeDeadlineMembers, value: stats.challengeDeadlineMembers },
    { key: 'groupTopicGroups', label: copy.batch72Tools.adminGroupTopicGroups, value: stats.groupTopicGroups },
    { key: 'groupTopicKinds', label: copy.batch72Tools.adminGroupTopicKinds, value: stats.groupTopicKinds },
    { key: 'groupTopicUpcomingMeetups', label: copy.batch72Tools.adminGroupTopicUpcomingMeetups, value: stats.groupTopicUpcomingMeetups },
    { key: 'attendeeRegionMeetups', label: copy.batch72Tools.adminAttendeeRegionMeetups, value: stats.attendeeRegionMeetups },
    { key: 'attendeeRegionAttendees', label: copy.batch72Tools.adminAttendeeRegionAttendees, value: stats.attendeeRegionAttendees },
    { key: 'attendeeRegionKinds', label: copy.batch72Tools.adminAttendeeRegionKinds, value: stats.attendeeRegionKinds },
    { key: 'boardCategoryPosts28d', label: copy.batch72Tools.adminBoardCategoryPosts28d, value: stats.boardCategoryPosts28d },
    { key: 'boardCategoryKinds28d', label: copy.batch72Tools.adminBoardCategoryKinds28d, value: stats.boardCategoryKinds28d },
    { key: 'boardCategoryGroups28d', label: copy.batch72Tools.adminBoardCategoryGroups28d, value: stats.boardCategoryGroups28d },
    { key: 'participantRegionParticipants', label: copy.batch72Tools.adminParticipantRegionParticipants, value: stats.participantRegionParticipants },
    { key: 'participantRegionRankKnown', label: copy.batch72Tools.adminParticipantRegionRankKnown, value: stats.participantRegionRankKnown },
    { key: 'participantRegionRankKinds', label: copy.batch72Tools.adminParticipantRegionRankKinds, value: stats.participantRegionRankKinds },
    { key: 'myMeetupWeekGoing7d', label: copy.batch72Tools.adminMyMeetupWeekGoing7d, value: stats.myMeetupWeekGoing7d },
    { key: 'myMeetupWeekMembers7d', label: copy.batch72Tools.adminMyMeetupWeekMembers7d, value: stats.myMeetupWeekMembers7d },
    { key: 'myMeetupWeekWaitlisted7d', label: copy.batch72Tools.adminMyMeetupWeekWaitlisted7d, value: stats.myMeetupWeekWaitlisted7d },
    { key: 'commentAuthorComments30d', label: copy.batch73Tools.adminCommentAuthorComments30d, value: stats.commentAuthorComments30d },
    { key: 'commentAuthorAuthors30d', label: copy.batch73Tools.adminCommentAuthorAuthors30d, value: stats.commentAuthorAuthors30d },
    { key: 'commentAuthorPosts30d', label: copy.batch73Tools.adminCommentAuthorPosts30d, value: stats.commentAuthorPosts30d },
    { key: 'meetupRegionTrendNext28d', label: copy.batch73Tools.adminMeetupRegionTrendNext28d, value: stats.meetupRegionTrendNext28d },
    { key: 'meetupRegionTrendFollowing28d', label: copy.batch73Tools.adminMeetupRegionTrendFollowing28d, value: stats.meetupRegionTrendFollowing28d },
    { key: 'meetupRegionTrendKinds56d', label: copy.batch73Tools.adminMeetupRegionTrendKinds56d, value: stats.meetupRegionTrendKinds56d },
    { key: 'reviewRegionReviews90d', label: copy.batch73Tools.adminReviewRegionReviews90d, value: stats.reviewRegionReviews90d },
    { key: 'reviewRegionKnownAuthors90d', label: copy.batch73Tools.adminReviewRegionKnownAuthors90d, value: stats.reviewRegionKnownAuthors90d },
    { key: 'reviewRegionKinds90d', label: copy.batch73Tools.adminReviewRegionKinds90d, value: stats.reviewRegionKinds90d },
    { key: 'groupInterestRankMembers', label: copy.batch73Tools.adminGroupInterestRankMembers, value: stats.groupInterestRankMembers },
    { key: 'groupInterestRankKinds', label: copy.batch73Tools.adminGroupInterestRankKinds, value: stats.groupInterestRankKinds },
    { key: 'groupInterestRankGroups', label: copy.batch73Tools.adminGroupInterestRankGroups, value: stats.groupInterestRankGroups },
    { key: 'checkinPhotoTrend28d', label: copy.batch73Tools.adminCheckinPhotoTrend28d, value: stats.checkinPhotoTrend28d },
    { key: 'checkinPhotoTrendPrior28d', label: copy.batch73Tools.adminCheckinPhotoTrendPrior28d, value: stats.checkinPhotoTrendPrior28d },
    { key: 'checkinPhotoTrendAuthors28d', label: copy.batch73Tools.adminCheckinPhotoTrendAuthors28d, value: stats.checkinPhotoTrendAuthors28d },
    { key: 'myCommentWeekComments7d', label: copy.batch73Tools.adminMyCommentWeekComments7d, value: stats.myCommentWeekComments7d },
    { key: 'myCommentWeekMembers7d', label: copy.batch73Tools.adminMyCommentWeekMembers7d, value: stats.myCommentWeekMembers7d },
    { key: 'myCommentWeekPosts7d', label: copy.batch73Tools.adminMyCommentWeekPosts7d, value: stats.myCommentWeekPosts7d },
    { key: 'groupActivityWeekGroups', label: copy.batch74Tools.adminGroupActivityWeekGroups, value: stats.groupActivityWeekGroups },
    { key: 'groupActivityWeekMeetups', label: copy.batch74Tools.adminGroupActivityWeekMeetups, value: stats.groupActivityWeekMeetups },
    { key: 'groupActivityWeekGoing', label: copy.batch74Tools.adminGroupActivityWeekGoing, value: stats.groupActivityWeekGoing },
    { key: 'challengeRegionKnown', label: copy.batch74Tools.adminChallengeRegionKnown, value: stats.challengeRegionKnown },
    { key: 'challengeRegionKinds', label: copy.batch74Tools.adminChallengeRegionKinds, value: stats.challengeRegionKinds },
    { key: 'challengeRegionChallenges', label: copy.batch74Tools.adminChallengeRegionChallenges, value: stats.challengeRegionChallenges },
    { key: 'attendeeFollowPairsActive', label: copy.batch74Tools.adminAttendeeFollowPairsActive, value: stats.attendeeFollowPairsActive },
    { key: 'attendeeFollowMembersActive', label: copy.batch74Tools.adminAttendeeFollowMembersActive, value: stats.attendeeFollowMembersActive },
    { key: 'attendeeFollowMeetupsUpcoming', label: copy.batch74Tools.adminAttendeeFollowMeetupsUpcoming, value: stats.attendeeFollowMeetupsUpcoming },
    { key: 'boardHashtagPosts30d', label: copy.batch74Tools.adminBoardHashtagPosts30d, value: stats.boardHashtagPosts30d },
    { key: 'boardHashtagTags30d', label: copy.batch74Tools.adminBoardHashtagTags30d, value: stats.boardHashtagTags30d },
    { key: 'boardHashtagAuthors30d', label: copy.batch74Tools.adminBoardHashtagAuthors30d, value: stats.boardHashtagAuthors30d },
    { key: 'participantInterestMembers', label: copy.batch74Tools.adminParticipantInterestMembers, value: stats.participantInterestMembers },
    { key: 'participantInterestRankKinds', label: copy.batch74Tools.adminParticipantInterestRankKinds, value: stats.participantInterestRankKinds },
    { key: 'participantInterestChallenges', label: copy.batch74Tools.adminParticipantInterestChallenges, value: stats.participantInterestChallenges },
    { key: 'notifMonth30d', label: copy.batch74Tools.adminNotifMonth30d, value: stats.notifMonth30d },
    { key: 'notifMonthUnread30d', label: copy.batch74Tools.adminNotifMonthUnread30d, value: stats.notifMonthUnread30d },
    { key: 'notifMonthMembers30d', label: copy.batch74Tools.adminNotifMonthMembers30d, value: stats.notifMonthMembers30d },
    { key: 'topicAuthorPosts30d', label: copy.batch75Tools.adminTopicAuthorPosts30d, value: stats.topicAuthorPosts30d },
    { key: 'topicAuthorAuthors30d', label: copy.batch75Tools.adminTopicAuthorAuthors30d, value: stats.topicAuthorAuthors30d },
    { key: 'topicAuthorKinds30d', label: copy.batch75Tools.adminTopicAuthorKinds30d, value: stats.topicAuthorKinds30d },
    { key: 'meetupCategoryTrendNext28d', label: copy.batch75Tools.adminMeetupCategoryTrendNext28d, value: stats.meetupCategoryTrendNext28d },
    { key: 'meetupCategoryTrendFollowing28d', label: copy.batch75Tools.adminMeetupCategoryTrendFollowing28d, value: stats.meetupCategoryTrendFollowing28d },
    { key: 'meetupCategoryTrendKinds56d', label: copy.batch75Tools.adminMeetupCategoryTrendKinds56d, value: stats.meetupCategoryTrendKinds56d },
    { key: 'reviewAuthorRankReviews90d', label: copy.batch75Tools.adminReviewAuthorRankReviews90d, value: stats.reviewAuthorRankReviews90d },
    { key: 'reviewAuthorRankAuthors90d', label: copy.batch75Tools.adminReviewAuthorRankAuthors90d, value: stats.reviewAuthorRankAuthors90d },
    { key: 'reviewAuthorRankEvents90d', label: copy.batch75Tools.adminReviewAuthorRankEvents90d, value: stats.reviewAuthorRankEvents90d },
    { key: 'memberFollowSummaryMembers', label: copy.batch75Tools.adminMemberFollowSummaryMembers, value: stats.memberFollowSummaryMembers },
    { key: 'memberFollowSummaryPairs', label: copy.batch75Tools.adminMemberFollowSummaryPairs, value: stats.memberFollowSummaryPairs },
    { key: 'memberFollowSummaryGroups', label: copy.batch75Tools.adminMemberFollowSummaryGroups, value: stats.memberFollowSummaryGroups },
    { key: 'checkinTextTrend28d', label: copy.batch75Tools.adminCheckinTextTrend28d, value: stats.checkinTextTrend28d },
    { key: 'checkinTextTrendPrior28d', label: copy.batch75Tools.adminCheckinTextTrendPrior28d, value: stats.checkinTextTrendPrior28d },
    { key: 'checkinTextTrendAuthors28d', label: copy.batch75Tools.adminCheckinTextTrendAuthors28d, value: stats.checkinTextTrendAuthors28d },
    { key: 'myPostMonthPosts', label: copy.batch75Tools.adminMyPostMonthPosts, value: stats.myPostMonthPosts },
    { key: 'myPostMonthAuthors', label: copy.batch75Tools.adminMyPostMonthAuthors, value: stats.myPostMonthAuthors },
    { key: 'myPostMonthReactions', label: copy.batch75Tools.adminMyPostMonthReactions, value: stats.myPostMonthReactions },
    { key: 'interestWeekPosts7d', label: copy.batch76Tools.adminInterestWeekPosts7d, value: stats.interestWeekPosts7d },
    { key: 'interestWeekAuthors7d', label: copy.batch76Tools.adminInterestWeekAuthors7d, value: stats.interestWeekAuthors7d },
    { key: 'interestWeekKinds7d', label: copy.batch76Tools.adminInterestWeekKinds7d, value: stats.interestWeekKinds7d },
    { key: 'groupTopicTrendGroups', label: copy.batch76Tools.adminGroupTopicTrendGroups, value: stats.groupTopicTrendGroups },
    { key: 'groupTopicTrendNext28d', label: copy.batch76Tools.adminGroupTopicTrendNext28d, value: stats.groupTopicTrendNext28d },
    { key: 'groupTopicTrendFollowing28d', label: copy.batch76Tools.adminGroupTopicTrendFollowing28d, value: stats.groupTopicTrendFollowing28d },
    { key: 'attendeeInterestTrendRecent7d', label: copy.batch76Tools.adminAttendeeInterestTrendRecent7d, value: stats.attendeeInterestTrendRecent7d },
    { key: 'attendeeInterestTrendEarlier', label: copy.batch76Tools.adminAttendeeInterestTrendEarlier, value: stats.attendeeInterestTrendEarlier },
    { key: 'attendeeInterestTrendKinds', label: copy.batch76Tools.adminAttendeeInterestTrendKinds, value: stats.attendeeInterestTrendKinds },
    { key: 'boardPhotoTrend28d', label: copy.batch76Tools.adminBoardPhotoTrend28d, value: stats.boardPhotoTrend28d },
    { key: 'boardPhotoTrendPrior28d', label: copy.batch76Tools.adminBoardPhotoTrendPrior28d, value: stats.boardPhotoTrendPrior28d },
    { key: 'boardPhotoTrendAuthors28d', label: copy.batch76Tools.adminBoardPhotoTrendAuthors28d, value: stats.boardPhotoTrendAuthors28d },
    { key: 'participantFollowSummaryMembers', label: copy.batch76Tools.adminParticipantFollowSummaryMembers, value: stats.participantFollowSummaryMembers },
    { key: 'participantFollowSummaryPairs', label: copy.batch76Tools.adminParticipantFollowSummaryPairs, value: stats.participantFollowSummaryPairs },
    { key: 'participantFollowSummaryChallenges', label: copy.batch76Tools.adminParticipantFollowSummaryChallenges, value: stats.participantFollowSummaryChallenges },
    { key: 'myMeetupMonthGoing', label: copy.batch76Tools.adminMyMeetupMonthGoing, value: stats.myMeetupMonthGoing },
    { key: 'myMeetupMonthWaitlisted', label: copy.batch76Tools.adminMyMeetupMonthWaitlisted, value: stats.myMeetupMonthWaitlisted },
    { key: 'myMeetupMonthHosts', label: copy.batch76Tools.adminMyMeetupMonthHosts, value: stats.myMeetupMonthHosts },
    { key: 'photoTopicPosts30d', label: copy.batch77Tools.adminPhotoTopicPosts30d, value: stats.photoTopicPosts30d },
    { key: 'photoTopicAuthors30d', label: copy.batch77Tools.adminPhotoTopicAuthors30d, value: stats.photoTopicAuthors30d },
    { key: 'photoTopicKinds30d', label: copy.batch77Tools.adminPhotoTopicKinds30d, value: stats.photoTopicKinds30d },
    { key: 'challengeCategoryTrendActive', label: copy.batch77Tools.adminChallengeCategoryTrendActive, value: stats.challengeCategoryTrendActive },
    { key: 'challengeCategoryTrendNext28d', label: copy.batch77Tools.adminChallengeCategoryTrendNext28d, value: stats.challengeCategoryTrendNext28d },
    { key: 'challengeCategoryTrendKinds', label: copy.batch77Tools.adminChallengeCategoryTrendKinds, value: stats.challengeCategoryTrendKinds },
    { key: 'meetupReviewTrend28d', label: copy.batch77Tools.adminMeetupReviewTrend28d, value: stats.meetupReviewTrend28d },
    { key: 'meetupReviewTrendPrior28d', label: copy.batch77Tools.adminMeetupReviewTrendPrior28d, value: stats.meetupReviewTrendPrior28d },
    { key: 'meetupReviewTrendAuthors28d', label: copy.batch77Tools.adminMeetupReviewTrendAuthors28d, value: stats.meetupReviewTrendAuthors28d },
    { key: 'memberRegionRankKnown', label: copy.batch77Tools.adminMemberRegionRankKnown, value: stats.memberRegionRankKnown },
    { key: 'memberRegionRankKinds', label: copy.batch77Tools.adminMemberRegionRankKinds, value: stats.memberRegionRankKinds },
    { key: 'memberRegionRankGroups', label: copy.batch77Tools.adminMemberRegionRankGroups, value: stats.memberRegionRankGroups },
    { key: 'cheerTrend28d', label: copy.batch77Tools.adminCheerTrend28d, value: stats.cheerTrend28d },
    { key: 'cheerTrendPrior28d', label: copy.batch77Tools.adminCheerTrendPrior28d, value: stats.cheerTrendPrior28d },
    { key: 'cheerTrendAuthors28d', label: copy.batch77Tools.adminCheerTrendAuthors28d, value: stats.cheerTrendAuthors28d },
    { key: 'myChallengeMonthCheckins', label: copy.batch77Tools.adminMyChallengeMonthCheckins, value: stats.myChallengeMonthCheckins },
    { key: 'myChallengeMonthMembers', label: copy.batch77Tools.adminMyChallengeMonthMembers, value: stats.myChallengeMonthMembers },
    { key: 'myChallengeMonthChallenges', label: copy.batch77Tools.adminMyChallengeMonthChallenges, value: stats.myChallengeMonthChallenges },
    { key: 'homeMyMeetupMonthGoing', label: copy.batch78Tools.adminHomeMyMeetupMonthGoing, value: stats.homeMyMeetupMonthGoing },
    { key: 'homeMyMeetupMonthWaitlisted', label: copy.batch78Tools.adminHomeMyMeetupMonthWaitlisted, value: stats.homeMyMeetupMonthWaitlisted },
    { key: 'homeMyMeetupMonthEvents', label: copy.batch78Tools.adminHomeMyMeetupMonthEvents, value: stats.homeMyMeetupMonthEvents },
    { key: 'regionCategoryRankMeetups', label: copy.batch78Tools.adminRegionCategoryRankMeetups, value: stats.regionCategoryRankMeetups },
    { key: 'regionCategoryRankPairs', label: copy.batch78Tools.adminRegionCategoryRankPairs, value: stats.regionCategoryRankPairs },
    { key: 'regionCategoryRankRegions', label: copy.batch78Tools.adminRegionCategoryRankRegions, value: stats.regionCategoryRankRegions },
    { key: 'attendeeRegionTrendRecent7d', label: copy.batch78Tools.adminAttendeeRegionTrendRecent7d, value: stats.attendeeRegionTrendRecent7d },
    { key: 'attendeeRegionTrendEarlier', label: copy.batch78Tools.adminAttendeeRegionTrendEarlier, value: stats.attendeeRegionTrendEarlier },
    { key: 'attendeeRegionTrendKinds', label: copy.batch78Tools.adminAttendeeRegionTrendKinds, value: stats.attendeeRegionTrendKinds },
    { key: 'boardAuthorTrendPosts28d', label: copy.batch78Tools.adminBoardAuthorTrendPosts28d, value: stats.boardAuthorTrendPosts28d },
    { key: 'boardAuthorTrendPrior28d', label: copy.batch78Tools.adminBoardAuthorTrendPrior28d, value: stats.boardAuthorTrendPrior28d },
    { key: 'boardAuthorTrendAuthors28d', label: copy.batch78Tools.adminBoardAuthorTrendAuthors28d, value: stats.boardAuthorTrendAuthors28d },
    { key: 'participantRegionTrendCheckins7d', label: copy.batch78Tools.adminParticipantRegionTrendCheckins7d, value: stats.participantRegionTrendCheckins7d },
    { key: 'participantRegionTrendPrior7d', label: copy.batch78Tools.adminParticipantRegionTrendPrior7d, value: stats.participantRegionTrendPrior7d },
    { key: 'participantRegionTrendKinds', label: copy.batch78Tools.adminParticipantRegionTrendKinds, value: stats.participantRegionTrendKinds },
    { key: 'myGroupMonthMeetups', label: copy.batch78Tools.adminMyGroupMonthMeetups, value: stats.myGroupMonthMeetups },
    { key: 'myGroupMonthBoardPosts', label: copy.batch78Tools.adminMyGroupMonthBoardPosts, value: stats.myGroupMonthBoardPosts },
    { key: 'myGroupMonthActiveGroups', label: copy.batch78Tools.adminMyGroupMonthActiveGroups, value: stats.myGroupMonthActiveGroups },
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
        <strong className="feed-brand">{copy.brand}</strong>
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
