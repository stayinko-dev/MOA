import type { AdminReport, AdminStats, ReportStatus } from './adminApi';

/**
 * Pure helpers for the admin dashboard upgrade: daily trend buckets,
 * CSV exports, report-queue filtering/grouping, and the connection
 * checklist. Kept free of Supabase so every rule is unit-testable.
 * Unreadable metrics stay null ("preparing") end to end — the chart,
 * the CSV, and the checklist never invent a zero.
 */

export type TrendMetricKey = 'members' | 'posts' | 'meetups' | 'challenges' | 'reports';

export const TREND_METRICS: TrendMetricKey[] = [
  'members', 'posts', 'meetups', 'challenges', 'reports',
];

export type TrendPoint = { date: string } & Record<TrendMetricKey, number | null>;

export type AdminTrend = {
  days: number;
  points: TrendPoint[];
  /** Metrics whose table could not be read (missing migration/policy). */
  unavailable: TrendMetricKey[];
  /** True when any table hit the row cap, so counts may under-report. */
  truncated: boolean;
};

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Bucket created_at timestamps into the last `days` UTC days, oldest
 * first. A metric whose rows are null (unreadable table) stays null on
 * every point instead of becoming a flat zero line.
 */
export function buildDailyTrend(
  rowsByMetric: Record<TrendMetricKey, string[] | null>,
  days: number,
  now: Date = new Date(),
): TrendPoint[] {
  const start = new Date(Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1),
  ));
  const points: TrendPoint[] = [];
  const byDate = new Map<string, TrendPoint>();
  for (let i = 0; i < days; i += 1) {
    const date = dayKey(new Date(start.getTime() + i * 86_400_000));
    const point = {
      date, members: null, posts: null, meetups: null, challenges: null, reports: null,
    } as TrendPoint;
    points.push(point);
    byDate.set(date, point);
  }
  for (const metric of TREND_METRICS) {
    const rows = rowsByMetric[metric];
    if (rows === null) continue;
    for (const point of points) point[metric] = 0;
    for (const createdAt of rows) {
      const point = byDate.get(createdAt.slice(0, 10));
      if (point) point[metric] = (point[metric] ?? 0) + 1;
    }
  }
  return points;
}

/** Largest daily count across readable metrics, for bar scaling. */
export function trendMax(points: TrendPoint[], metric: TrendMetricKey): number {
  return points.reduce((max, point) => Math.max(max, point[metric] ?? 0), 0);
}

// ------------------------------------------------------------------- CSV

/** Quote a CSV cell and neutralize spreadsheet formula injection. */
export function csvCell(value: string | number | null): string {
  if (value === null) return '';
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV document with a BOM so Excel opens Korean text correctly. */
export function buildCsv(rows: (string | number | null)[][]): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

export function statsCsv(
  items: { label: string; value: number | null }[],
  labels: { metric: string; value: string; preparing: string },
): string {
  return buildCsv([
    [labels.metric, labels.value],
    ...items.map((item) => [item.label, item.value ?? labels.preparing]),
  ]);
}

export function trendCsv(
  trend: AdminTrend,
  labels: Record<TrendMetricKey, string> & { date: string; preparing: string },
): string {
  return buildCsv([
    [labels.date, ...TREND_METRICS.map((metric) => labels[metric])],
    ...trend.points.map((point) => [
      point.date,
      ...TREND_METRICS.map((metric) => point[metric] ?? labels.preparing),
    ]),
  ]);
}

/**
 * Report queue export. Reporter ids and content snapshots stay out:
 * the CSV is for volume/triage review, not for carrying personal data
 * or reported content around outside the dashboard.
 */
export function reportsCsv(
  reports: AdminReport[],
  labels: {
    createdAt: string; targetType: string; targetId: string;
    reason: string; status: string; sameTarget: string;
  },
): string {
  const counts = reportTargetCounts(reports);
  return buildCsv([
    [labels.createdAt, labels.targetType, labels.targetId, labels.reason, labels.status, labels.sameTarget],
    ...reports.map((report) => [
      report.createdAt, report.targetType, report.targetId, report.reason,
      report.status, counts.get(reportTargetKey(report)) ?? 1,
    ]),
  ]);
}

// ------------------------------------------------------------ report queue

export function reportTargetKey(report: AdminReport): string {
  return `${report.targetType}:${report.targetId}`;
}

/** How many loaded reports point at the same target. */
export function reportTargetCounts(reports: AdminReport[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const report of reports) {
    const key = reportTargetKey(report);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export type ReportQueueFilter = {
  reason: string;
  targetType: string;
  search: string;
  sort: 'newest' | 'oldest' | 'mostReported';
};

/** Client-side queue refinement over the loaded reports. */
export function filterReportQueue(
  reports: AdminReport[], filter: ReportQueueFilter,
): AdminReport[] {
  const term = filter.search.trim().toLowerCase();
  const counts = reportTargetCounts(reports);
  const visible = reports.filter((report) => {
    if (filter.reason && report.reason !== filter.reason) return false;
    if (filter.targetType && report.targetType !== filter.targetType) return false;
    if (!term) return true;
    const haystack = [
      report.reason, report.targetType, report.targetId,
      JSON.stringify(report.snapshot),
    ].join(' ').toLowerCase();
    return haystack.includes(term);
  });
  return [...visible].sort((a, b) => {
    if (filter.sort === 'oldest') return a.createdAt.localeCompare(b.createdAt);
    if (filter.sort === 'mostReported') {
      const byCount = (counts.get(reportTargetKey(b)) ?? 0)
        - (counts.get(reportTargetKey(a)) ?? 0);
      if (byCount !== 0) return byCount;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

/** Distinct reasons / target types present in the loaded queue. */
export function reportFacets(reports: AdminReport[]): {
  reasons: string[]; targetTypes: string[];
} {
  return {
    reasons: [...new Set(reports.map((r) => r.reason).filter(Boolean))].sort(),
    targetTypes: [...new Set(reports.map((r) => r.targetType).filter(Boolean))].sort(),
  };
}

export type BulkReportResult = {
  updated: string[];
  failed: string[];
};

/**
 * Apply one status to many reports, one update at a time so a single
 * RLS/policy failure does not silently swallow the rest. The caller
 * records one audit summary for the batch.
 */
export async function bulkUpdateReportStatus(
  ids: string[],
  status: ReportStatus,
  update: (id: string, status: ReportStatus) => Promise<void>,
): Promise<BulkReportResult> {
  const updated: string[] = [];
  const failed: string[] = [];
  for (const id of ids) {
    try {
      await update(id, status);
      updated.push(id);
    } catch {
      failed.push(id);
    }
  }
  return { updated, failed };
}

// ------------------------------------------------------- connection check

export type ConnectionGroupKey =
  | 'core' | 'meetups' | 'challenges' | 'social' | 'operations' | 'growth';

export type ConnectionGroup = {
  key: ConnectionGroupKey;
  ready: number;
  total: number;
  /** Stat keys still null: migration or admin policy not applied yet. */
  preparing: (keyof AdminStats)[];
};

const CONNECTION_GROUPS: { key: ConnectionGroupKey; stats: (keyof AdminStats)[] }[] = [
  {
    key: 'core',
    stats: ['members', 'posts', 'openReports', 'notifications', 'notificationsUnread', 'notificationExact7d', 'notificationListOnly7d', 'notificationUnreadTotal', 'quietNightNotifications7d', 'quietNightMembers7d', 'quietNightSharePercent7d', 'notifCategory7d', 'notifCategoryUnread7d', 'notifActionNeeded7d', 'notifWeek7d', 'notifWeekUnread7d', 'notifWeekMembers7d', 'hnNotifications7d', 'hnPrior7d', 'hnMembers7d', 'nwrKinds7d', 'nwrUnread7d', 'nwrActors7d'],
  },
  {
    key: 'meetups',
    stats: ['meetups', 'communities', 'pendingJoinRequests', 'waitlisted', 'announcements', 'meetupUpcoming30d', 'meetupReviewAverage', 'groupActive30d', 'groupCategorizedPosts', 'groupPhotoPosts', 'groupWithUpcoming', 'communityActiveGroups', 'communityNewGroups30d', 'communityBoardPosts7d', 'reviewCollection7d', 'groupFreshGroups7d', 'groupUpcomingGroups', 'hostUpcomingMeetups7d', 'hostActiveHosts7d', 'groupBoardPosts7d', 'groupBoardActiveGroups7d', 'groupBoardAuthors7d', 'greetableMeetupsUpcoming', 'goingMembersUpcoming', 'reviewPhotoPosts', 'reviewPhotoGroups', 'reviewPhotos30d', 'recommendableMeetups', 'fillingMeetups', 'freeUpcomingMeetups', 'soonMeetups7d', 'scheduledMeetups30d', 'scheduledGroups30d', 'attendedMarks30d', 'noShowMarks30d', 'attendanceRate30d', 'waitlistMeetupsUpcoming', 'waitlistedUpcoming', 'waitlistDeepestQueue', 'groupBoardActiveGroups30d', 'groupBoardAuthors30d', 'regionActiveUpcoming', 'regionTopMeetupsUpcoming', 'regionUnlocatedUpcoming', 'attendeeCommonMeetupsUpcoming', 'attendeeSharedPairsUpcoming', 'attendeeWithInterestsUpcoming', 'groupNewMembers7d', 'groupsWithNewMembers7d', 'groupWelcomeAnnouncements30d', 'hostsWithUpcoming', 'cappedUpcomingMeetups', 'upcomingFillRatePercent', 'groupOpsActiveGroups30d', 'groupOpsAuthors30d', 'groupsWithPendingRequests', 'highlightMeetupsNext7d', 'comboRegionsUpcoming', 'comboCategoriesUpcoming', 'comboLocatedUpcoming', 'reviewPromptReviews7d', 'reviewPromptMeetups30d', 'reviewPromptAuthors30d', 'groupPopularSignalPosts30d', 'groupPopularGroups30d', 'meetupsWithPlaceUpcoming', 'meetupPlacesUpcoming', 'groupAttendanceMarks90d', 'groupAttendanceRate90d', 'groupsWithAttendance90d', 'meetupCategorizedUpcoming', 'meetupActiveCategories', 'meetupTopCategoryShare', 'groupCategorizedActive', 'groupActiveCategories', 'groupTopCategoryShare', 'rosterShareableMeetupsUpcoming', 'rosterGoingMembersUpcoming', 'rosterLargestUpcoming', 'groupAnnouncements7d', 'groupsWithAnnouncements7d', 'announcementAuthors7d', 'weatherCheckableUpcoming', 'weatherCheckableWithin7d', 'upcomingWithoutPlace', 'suppliesAnnouncements90d', 'communitiesWithSupplies90d', 'rulesAnnouncements90d', 'communitiesWithRules90d', 'albumPhotos90d', 'albumCommunities90d', 'albumAuthors90d', 'weekStripMeetups7d', 'weekStripBusyDays7d', 'weekStripGoing7d', 'regionCardsActive', 'regionCardsLocatedUpcoming', 'regionCardsLargest', 'reviewInsights90d', 'reviewPositive90d', 'reviewWithText90d', 'recapActiveGroupsMonth', 'recapBoardPostsMonth', 'recapNewGroupMembersMonth', 'checkinWindowMeetups', 'checkinWindowGoing', 'checkinTodayMeetups', 'pendingJoinRequestsTotal', 'pendingJoinGroups', 'pendingJoinOver7d', 'todayPicksToday', 'todayPicksGoing', 'todayPicksTomorrow', 'categoryPopularCategories', 'categoryPopularGroups', 'categoryPopularMeetups', 'weeklyBestMeetups7d', 'changeNotices90d', 'changeCancels90d', 'changePostpones90d', 'welcomeAnnouncements90d', 'welcomeGroups90d', 'welcomeNewMembers7d', 'waitlistFullUpcoming', 'waitlistQueuedUpcoming', 'waitlistQueuedStarting24h', 'boardWeeklyPosts7d', 'boardWeeklyAuthors7d', 'boardWeeklyGroups7d', 'emptyRecMeetupsUpcoming', 'emptyRecGroupsActive', 'scheduleConflictMembers', 'scheduleConflictPairs', 'scheduleConflicts7d', 'pairMeetupsUpcoming', 'pairSharedPairsUpcoming', 'pairAttendeesUpcoming', 'handoverGroupsWithSuccessor', 'handoverGroupsHostOnly', 'handoverGroupsNoManager', 'hostMemberships', 'moderatorMemberships', 'pendingMemberships', 'overviewGroups30d', 'overviewMeetupsUpcoming', 'overviewPosts7d', 'reviewRequests7d', 'reviewRequestUnread', 'reviewRequestMembers7d', 'reportGroups30d', 'reportBoardPosts30d', 'reportNewMembers30d', 'placeUpcomingWithPlace', 'placeDistinctUpcoming', 'placeRepeatUpcoming', 'onboardingNewMembers30d', 'onboardingGroupsWithNew30d', 'onboardingPendingApprovals', 'regionWeekMeetups7d', 'regionWeekRegions7d', 'regionWeekTodayMeetups', 'weekendMeetups', 'weekendFreeMeetups', 'weekendHosts', 'hostTrustReviewedHosts', 'hostTrustProvenHosts', 'hostTrustReviews90d', 'categoryBoardPosts30d', 'categoryActiveGroups30d', 'categoryDistinct30d', 'categoryMeetupTopicsUpcoming', 'categoryGroupTopics', 'categoryChallengeTopicsActive', 'greetingMeetupsUpcoming', 'greetingGoingMembersUpcoming', 'greetingMeetupsSoon7d', 'rankingBoardAuthors30d', 'rankingGroups3PlusAuthors30d', 'rankingBoardPosts30d', 'searchMeetupsSoon7d', 'searchGroupsReal', 'prepMeetupsSoon7d', 'prepGoingMembersSoon7d', 'prepMeetupsWithLocationSoon7d', 'announcementPosts30d', 'announcementGroups30d', 'announcementPinned', 'groupNewsGroupsUpcoming', 'groupNewsMeetups7d', 'groupNewsGroupsQuiet', 'freeMeetupsUpcoming', 'freeMeetupsSoon7d', 'freeMeetupsWithSeats', 'reviewHighlights90d', 'reviewHighlightPositive90d', 'reviewEvents90d', 'popularBoardPosts30d', 'popularPhotoPosts30d', 'popularAuthors30d', 'reviewTrustReviews90d', 'reviewTrustAttendeeMatched90d', 'reviewTrustEvents90d', 'rulesConsentAnnouncements90d', 'rulesGroups90d', 'rulesAnnouncements30d', 'recGroupsActive', 'recGroupsWithUpcoming', 'recGroupsOpenJoin', 'closingMeetups7d', 'closingMeetupsNearFull', 'closingMeetupsWaitlisted', 'regionMeetupsUpcoming', 'regionAttendeesUpcoming', 'regionCitiesKnown', 'groupNewMeetups7d', 'groupNewMeetupGroups7d', 'groupNewMeetupGoing', 'newGroups30d', 'newGroups7d', 'newGroupsOpenJoin', 'matchMeetupsUpcoming', 'matchPairsUpcoming', 'matchAttendeesUpcoming', 'boardTopicPosts30d', 'boardTopicGroups30d', 'boardTopicKinds30d', 'regionGroupsUpcoming', 'regionKindsUpcoming', 'regionMeetupsLocatedUpcoming', 'hostOtherHostsUpcoming', 'hostOtherMeetupsUpcoming', 'hostOtherGoingUpcoming', 'anniversaryMembers30d', 'anniversaryGroups30d', 'anniversaryActiveMembers', 'attendanceBoostAttended90d', 'attendanceBoostMembers90d', 'attendanceBoostRate90d', 'weekScheduleMeetups7d', 'weekScheduleMembers7d', 'popularTopicMeetupsUpcoming', 'popularTopicKindsUpcoming', 'popularTopicGoingUpcoming', 'newAttendeeGoingUpcoming', 'newAttendeeMeetupsUpcoming', 'newAttendeeMembers30d', 'opsBoostJoins30d', 'opsBoostBoardPosts30d', 'opsBoostPendingRequests', 'todayMeetupsToday', 'todayMeetupsGoing', 'todayMeetupsFree', 'groupRegionMembersKnown', 'groupRegionKinds', 'groupRegionGroups', 'roleGoingUpcoming', 'roleManagersGoingUpcoming', 'roleWaitlistedUpcoming', 'boardGalleryPhotos30d', 'boardGalleryAuthors30d', 'boardGalleryGroups30d', 'newMeetups7d', 'newMeetupGoing', 'newMeetupFree7d', 'attendeeActivityActive', 'attendeeActivityPosts30d', 'attendeeActivityComments30d', 'groupInterestMembers', 'groupInterestKinds', 'groupInterestGroups', 'myGroupActiveMemberships', 'myGroupManagerMemberships', 'myGroupBoardPosts30d', 'myRegionMeetupsUpcoming', 'myRegionKindsUpcoming', 'myRegionGoingUpcoming', 'reviewAuthors90d', 'reviewAuthorReviews90d', 'reviewAuthorEvents90d', 'memberJoins30d', 'memberJoinsPrev30d', 'memberJoinGroups30d', 'followPickMeetupsUpcoming', 'followPickGoingUpcoming', 'followPickPairsActive', 'boardQuestions30d', 'boardQuestionGroups30d', 'boardQuestionAuthors30d', 'groupCategoryGroups', 'groupCategoryKinds', 'groupCategoryOpen', 'placeRegionMeetupsUpcoming', 'placeRegionKindsUpcoming', 'placeRegionGoingUpcoming', 'memberFollowMembershipsActive', 'memberFollowMembersActive', 'memberFollowPairsActive', 'reasonMeetupsUpcoming', 'reasonFreeUpcoming', 'reasonSoonUpcoming', 'groupRankGroups', 'groupRankWithUpcoming', 'groupRankUpcomingMeetups', 'regionMatchGoingUpcoming', 'regionMatchKnownCityMembers', 'regionMatchCityKinds', 'boardReviewPosts30d', 'boardReviewGroups30d', 'boardReviewAuthors30d', 'myGroupMeetupActiveGroups', 'myGroupMeetupsUpcoming', 'myGroupGoingUpcoming', 'regionRankMeetupsUpcoming', 'regionRankKindsUpcoming', 'regionRankGoingUpcoming', 'reviewTrendReviews90d', 'reviewTrendAverage90d', 'reviewTrendPositive90d', 'memberRoleActive', 'memberRoleManagers', 'memberRolePending', 'groupWeekMeetups7d', 'groupWeekGroups7d', 'groupWeekGoing7d', 'attendeeReviewReviews90d', 'attendeeReviewAttendees90d', 'attendeeReviewAverage90d', 'boardAuthorPosts30d', 'boardAuthorAuthors30d', 'boardAuthorGroups30d', 'meetupTopicUpcoming', 'meetupTopicKindsUpcoming', 'meetupTopicGoingUpcoming', 'groupRegionRankMembersKnown', 'groupRegionRankKinds', 'groupRegionRankGroups', 'reviewTodoEvents14d', 'reviewTodoGoing14d', 'reviewTodoReviews14d', 'exploreGroupRegionGroups', 'exploreGroupRegionKinds', 'exploreGroupRegionMeetups', 'meetupCategoryUpcoming', 'meetupCategoryKinds', 'meetupCategoryGoing', 'attendeeInterestMeetups', 'attendeeInterestAttendees', 'attendeeInterestKinds', 'groupTrendBoardPosts28d', 'groupTrendAuthors28d', 'groupTrendGroups28d', 'groupTopicGroups', 'groupTopicKinds', 'groupTopicUpcomingMeetups', 'attendeeRegionMeetups', 'attendeeRegionAttendees', 'attendeeRegionKinds', 'boardCategoryPosts28d', 'boardCategoryKinds28d', 'boardCategoryGroups28d', 'myMeetupWeekGoing7d', 'myMeetupWeekMembers7d', 'myMeetupWeekWaitlisted7d', 'meetupRegionTrendNext28d', 'meetupRegionTrendFollowing28d', 'meetupRegionTrendKinds56d', 'reviewRegionReviews90d', 'reviewRegionKnownAuthors90d', 'reviewRegionKinds90d', 'groupInterestRankMembers', 'groupInterestRankKinds', 'groupInterestRankGroups', 'groupActivityWeekGroups', 'groupActivityWeekMeetups', 'groupActivityWeekGoing', 'attendeeFollowPairsActive', 'attendeeFollowMembersActive', 'attendeeFollowMeetupsUpcoming', 'boardHashtagPosts30d', 'boardHashtagTags30d', 'boardHashtagAuthors30d', 'meetupCategoryTrendNext28d', 'meetupCategoryTrendFollowing28d', 'meetupCategoryTrendKinds56d', 'reviewAuthorRankReviews90d', 'reviewAuthorRankAuthors90d', 'reviewAuthorRankEvents90d', 'memberFollowSummaryMembers', 'memberFollowSummaryPairs', 'memberFollowSummaryGroups', 'groupTopicTrendGroups', 'groupTopicTrendNext28d', 'groupTopicTrendFollowing28d', 'attendeeInterestTrendRecent7d', 'attendeeInterestTrendEarlier', 'attendeeInterestTrendKinds', 'boardPhotoTrend28d', 'boardPhotoTrendPrior28d', 'boardPhotoTrendAuthors28d', 'myMeetupMonthGoing', 'myMeetupMonthWaitlisted', 'myMeetupMonthHosts', 'meetupReviewTrend28d', 'meetupReviewTrendPrior28d', 'meetupReviewTrendAuthors28d', 'memberRegionRankKnown', 'memberRegionRankKinds', 'memberRegionRankGroups', 'homeMyMeetupMonthGoing', 'homeMyMeetupMonthWaitlisted', 'homeMyMeetupMonthEvents', 'regionCategoryRankMeetups', 'regionCategoryRankPairs', 'regionCategoryRankRegions', 'attendeeRegionTrendRecent7d', 'attendeeRegionTrendEarlier', 'attendeeRegionTrendKinds', 'boardAuthorTrendPosts28d', 'boardAuthorTrendPrior28d', 'boardAuthorTrendAuthors28d', 'myGroupMonthMeetups', 'myGroupMonthBoardPosts', 'myGroupMonthActiveGroups', 'groupRegionTrendGroups', 'groupRegionTrendNext28d', 'groupRegionTrendFollowing28d', 'meetupTopicTrendNext28d', 'meetupTopicTrendFollowing28d', 'meetupTopicTrendKinds', 'reviewRegionTrend28d', 'reviewRegionTrendPrior28d', 'reviewRegionTrendKinds', 'memberInterestTrendRecent28d', 'memberInterestTrendEarlier', 'memberInterestTrendKinds', 'attendeeFollowTrendLinks28d', 'attendeeFollowTrendPrior28d', 'attendeeFollowTrendMeetups28d', 'memberRegionTrendJoins28d', 'memberRegionTrendPrior28d', 'memberRegionTrendKinds28d', 'homeGroupMonthMeetups', 'homeGroupMonthGroups', 'homeGroupMonthGoing', 'groupTopicRegionPairs', 'groupTopicRegionGroups', 'groupTopicRegionMeetups', 'reviewFollowReviews90d', 'reviewFollowAuthors90d', 'reviewFollowPairs90d', 'boardCategoryRankPosts30d', 'boardCategoryRankAuthors30d', 'boardCategoryRankGroups30d', 'categoryRegionTrendNext28d', 'categoryRegionTrendFollowing28d', 'categoryRegionTrendPairs56d', 'attendeeInterestRankTrendRecent14d', 'attendeeInterestRankTrendEarlier', 'attendeeInterestRankTrendKinds', 'memberFollowTrendLinks28d', 'memberFollowTrendPrior28d', 'memberFollowTrendGroups', 'reviewInterestReviews90d', 'reviewInterestAuthors90d', 'reviewInterestKinds90d', 'boardHashtagTrend28d', 'boardHashtagTrendPrior28d', 'boardHashtagTrendTags28d', 'myMeetupWeeklyTrendGoing28d', 'myMeetupWeeklyTrendPrior28d', 'myMeetupWeeklyTrendMembers28d', 'groupTopicRegionTrendNext28d', 'groupTopicRegionTrendFollowing28d', 'groupTopicRegionTrendPairs56d', 'attendeeRegionRankTrendRecent14d', 'attendeeRegionRankTrendEarlier', 'attendeeRegionRankTrendKinds', 'memberInterestRankTrendRecent28d', 'memberInterestRankTrendEarlier', 'memberInterestRankTrendKinds', 'mtrMeetups28d', 'mtrPairs28d', 'mtrGoing28d', 'rrrRecent28d', 'rrrPrior28d', 'rrrKinds', 'barPosts28d', 'barPrior28d', 'barAuthors28d', 'afrPairsActive', 'afrMembersActive', 'afrMeetupsUpcoming', 'mrrRecent28d', 'mrrEarlier', 'mrrKinds', 'mgwMeetups28d', 'mgwBoardPosts28d', 'mgwActiveGroups28d', 'gtrtNext28d', 'gtrtFollowing28d', 'gtrtPairs56d', 'rirtReviews28d', 'rirtPrior28d', 'rirtKinds28d', 'bcrtPosts28d', 'bcrtPrior28d', 'bcrtGroups28d', 'mtrtNext28d', 'mtrtFollowing28d', 'mtrtPairs56d', 'aifsAttendeesUpcoming', 'aifsKindsUpcoming', 'aifsPairsUpcoming', 'mifsMembersActive', 'mifsKindsActive', 'mifsPairsActive', 'gtrfsGroups', 'gtrfsPairs', 'gtrfsMeetups28d', 'arfsAttendeesUpcoming', 'arfsCityKindsUpcoming', 'arfsPairsUpcoming', 'mrfsMembersActive', 'mrfsCityKindsActive', 'mrfsPairsActive', 'mtrfsMeetups28d', 'mtrfsPairs28d', 'mtrfsGoing28d', 'rrfsReviews90d', 'rrfsKinds90d', 'rrfsPairs90d', 'bhrtPosts14d', 'bhrtPrior14d', 'bhrtTags14d', 'airsAttendeesUpcoming', 'airsPairsUpcoming', 'airsFollowPairsUpcoming', 'mirsMembersActive', 'mirsPairsActive', 'mirsFollowPairsActive', 'mmhsMeetups90d', 'mmhsTags90d', 'mmhsMembers90d', 'gtriGroups', 'gtriTriples', 'gtriMeetups28d', 'rirsReviews90d', 'rirsPairs90d', 'rirsAuthors90d', 'bchsPosts30d', 'bchsPairs30d', 'bchsAuthors30d', 'mtriMeetups28d', 'mtriTriples28d', 'mtriAttendees28d', 'airfsMembers', 'airfsPairs', 'airfsFollowPairs', 'mirfsMembers', 'mirfsPairs', 'mirfsFollowPairs', 'mghsGroups', 'mghsTags', 'mghsMembers', 'hmhtwMeetups7d', 'hmhtwTags7d', 'hmhtwAttendees7d', 'rirfAuthors90d', 'rirfPairs90d', 'rirfFollowPairs90d', 'bchtPosts14d', 'bchtPairs14d', 'bchtAuthors14d', 'gtrifGroups', 'gtrifTriples', 'gtrifFollowPairs', 'airrAttendees14d', 'airrPairs14d', 'airrPrior14d', 'mirrMembers28d', 'mirrPairs28d', 'mirrPrior28d', 'mtrifMeetups28d', 'mtrifTriples28d', 'mtrifFollowPairs28d', 'rirrAuthors28d', 'rirrPairs28d', 'rirrPrior28d', 'bchrPosts14d', 'bchrPairs14d', 'bchrAuthors14d'],
  },
  {
    key: 'challenges',
    stats: ['challenges', 'checkins', 'challengeAnnouncements', 'checkinsPendingReview', 'challengeActive', 'challengeCheerComments', 'challengeClosingSoon', 'challengeActiveParticipants', 'challengePendingMembersToday', 'hallChallenges', 'hallCompletions', 'hallMembers', 'streakMembers7d', 'streakMembers3Plus', 'photoCheckins7d', 'photoCheckinAuthors7d', 'photoChallenges7d', 'challengeOpsActive7d', 'challengeOpsMembers7d', 'challengePendingReviewTotal', 'highlightActiveChallenges', 'challengeInviteable', 'challengeInviteParticipants', 'challengeNearMilestone', 'challengeOnTrackMembers', 'challengeAtRiskMembers', 'challengeNoPaceMembers', 'challengeCategorizedActive', 'challengeActiveCategories', 'challengeTopCategoryShare', 'challengeStreakAtRiskMembers', 'challengeRestEligibleMembers', 'challengeLongStreakMembers', 'teamReadyChallenges', 'teamReadyParticipants', 'teamReadyLargest', 'seasonChallengesMonth', 'seasonChallengesNextMonth', 'seasonTopicsWithCohorts', 'celebrationEndedChallenges', 'celebrationCompleters', 'celebrationCheckins', 'photoCheckins30d', 'photoCheckinAuthors30d', 'photoCheckinsWithText30d', 'emptyRecChallengesOpen', 'retryEnded90d', 'retryWithNextEdition90d', 'retryCreators90d', 'cheerComments7d', 'cheerAuthors7d', 'cheeredCheckins7d', 'goalChallengesCreated30d', 'goalShortChallenges', 'goalLongChallenges', 'calendarCheckins7d', 'calendarMembers7d', 'calendarChallenges7d', 'searchChallengesActive', 'participantCheerComments7d', 'participantCheerMembers7d', 'participantCheerCheckins7d', 'forecastActiveChallenges', 'forecastEnding7d', 'forecastCheckinMembers7d', 'weeklyChallengesStarting7d', 'weeklyChallengesEnding7d', 'weeklyChallengeParticipants', 'rankingChallengesActive', 'rankingParticipantsActive', 'rankingCheckins7d', 'todoActiveChallenges', 'todoActiveParticipants', 'todoCheckinsToday', 'weekdayCheckins30d', 'weekdayCheckinMembers30d', 'weekdayActiveChallenges', 'participantActive7d', 'participantCheckedToday', 'participantNeverStarted', 'weekScheduleDeadlines7d', 'photoHighlightPhotos30d', 'photoHighlightMembers30d', 'photoHighlightCheered30d', 'myRecordCheckins30d', 'myRecordPhoto30d', 'myRecordMembers30d', 'weekendChallenges', 'weekendChallengeParticipants', 'weekendChallengeStarting', 'cheerHighlightCheers7d', 'cheerHighlightAuthors7d', 'cheerHighlightCheckins7d', 'recChallengeOpen', 'recChallengeParticipants', 'recChallengeStarting7d', 'participantRegionKnown', 'participantRegionKinds', 'participantRegionChallenges', 'checkinTime30d', 'checkinTimeMembers30d', 'checkinTimePeakShare30d', 'categoryChallengesActive', 'categoryChallengeKinds', 'categoryChallengeParticipants', 'photoCheckinTime30d', 'photoCheckinTimeMembers30d', 'photoCheckinPeakShare30d', 'participantInterestParticipants', 'participantInterestKnown', 'participantInterestKinds', 'streakCheckins30d', 'streakMembers30d', 'streakLongMembers', 'participantFollowParticipants', 'participantFollowPairs', 'participantFollowFollowingPairs', 'challengeCategoryOpen', 'challengeCategoryKinds', 'challengeCategoryParticipants', 'checkinTextCheckins30d', 'checkinTextWithText30d', 'checkinTextAuthors30d', 'checkinPhotoAuthorPhotos30d', 'checkinPhotoAuthorAuthors30d', 'checkinPhotoAuthorChallenges30d', 'participantRankCheckins7d', 'participantRankMembers7d', 'participantRankChallenges7d', 'checkinWeekCheckins28d', 'checkinWeekMembers28d', 'checkinWeekChallenges28d', 'challengeDeadlineClosing7d', 'challengeDeadlineParticipants', 'challengeDeadlineMembers', 'participantRegionParticipants', 'participantRegionRankKnown', 'participantRegionRankKinds', 'checkinPhotoTrend28d', 'checkinPhotoTrendPrior28d', 'checkinPhotoTrendAuthors28d', 'challengeRegionKnown', 'challengeRegionKinds', 'challengeRegionChallenges', 'participantInterestMembers', 'participantInterestRankKinds', 'participantInterestChallenges', 'checkinTextTrend28d', 'checkinTextTrendPrior28d', 'checkinTextTrendAuthors28d', 'participantFollowSummaryMembers', 'participantFollowSummaryPairs', 'participantFollowSummaryChallenges', 'challengeCategoryTrendActive', 'challengeCategoryTrendNext28d', 'challengeCategoryTrendKinds', 'cheerTrend28d', 'cheerTrendPrior28d', 'cheerTrendAuthors28d', 'myChallengeMonthCheckins', 'myChallengeMonthMembers', 'myChallengeMonthChallenges', 'homeChallengeMonthChallenges', 'homeChallengeMonthMembers', 'homeChallengeMonthCheckins', 'participantRegionTrendCheckins7d', 'participantRegionTrendPrior7d', 'participantRegionTrendKinds', 'participantInterestTrendCheckins7d', 'participantInterestTrendPrior7d', 'participantInterestTrendKinds', 'participantFollowTrendLinks28d', 'participantFollowTrendPrior28d', 'participantFollowTrendChallenges', 'challengeRegionTrendJoins28d', 'challengeRegionTrendPrior28d', 'challengeRegionTrendKinds28d', 'checkinWeeklyRankCheckins7d', 'checkinWeeklyRankPrior7d', 'checkinWeeklyRankMembers7d', 'participantRegionRankTrendCheckins28d', 'participantRegionRankTrendPrior28d', 'participantRegionRankTrendKinds28d', 'cheerRankCheers28d', 'cheerRankPrior28d', 'cheerRankAuthors28d', 'challengeCategoryRegionJoins28d', 'challengeCategoryRegionPrior28d', 'challengeCategoryRegionPairs28d', 'participantInterestRankTrendCheckins14d', 'participantInterestRankTrendPrior14d', 'participantInterestRankTrendKinds', 'checkinPhotoRankPhotos28d', 'checkinPhotoRankPrior28d', 'checkinPhotoRankAuthors28d', 'pfrPairsActive', 'pfrMembersActive', 'pfrChallengesActive', 'mcwCheckins28d', 'mcwPrior28d', 'mcwMembers28d', 'ctrCheckins28d', 'ctrPrior28d', 'ctrPairs28d', 'crrtCheers14d', 'crrtPrior14d', 'crrtMembers14d', 'prfsParticipants', 'prfsCityKinds', 'prfsPairs', 'ctrtCheckins14d', 'ctrtPrior14d', 'ctrtPairs28d', 'pifsParticipants', 'pifsKinds', 'pifsPairs', 'cprtPhoto14d', 'cprtPrior14d', 'cprtAuthors14d', 'prrfCheckins14d', 'prrfPrior14d', 'prrfKinds14d', 'ctrfsCheckins28d', 'ctrfsPairs28d', 'ctrfsMembers28d', 'pirsParticipantsActive', 'pirsPairsActive', 'pirsFollowPairsActive', 'ccpsCheers28d', 'ccpsPhotoCheered28d', 'ccpsAuthors28d', 'mchhsChallenges90d', 'mchhsTags90d', 'mchhsMembers90d', 'pirfsMembers', 'pirfsPairs', 'pirfsFollowPairs', 'ctriCheckins28d', 'ctriTriples28d', 'ctriParticipants28d', 'ccptCheers14d', 'ccptPhotoCheers14d', 'ccptCheckins14d', 'pirrParticipants14d', 'pirrPairs14d', 'pirrPrior14d', 'hchtwChallenges7d', 'hchtwTags7d', 'hchtwMembers7d', 'ccprCheers14d', 'ccprPhotoCheers14d', 'ccprMembers14d'],
  },
  {
    key: 'social',
    stats: ['conversations', 'messages', 'pinnedMessages', 'referrals', 'hiddenPosts', 'shorts', 'composeDrafts', 'composeScheduled', 'composeHashtagPosts', 'communityPopularReactions7d', 'batchComments7d', 'batchCommentAuthors7d', 'batchFollows7d', 'batchDistinctFollowers', 'batchScheduleMeetups', 'batchScheduleChallengeMembers', 'librarySaved7d', 'libraryDistinctSavers', 'libraryActiveFollows', 'libraryFollowedPosts7d', 'libraryFollowedAuthors7d', 'messages7d', 'messageReplies7d', 'exploreCategorizedPosts7d', 'exploreRegionsUpcoming', 'exploreLocatedMeetupsUpcoming', 'composeTopicsUsed7d', 'hashtagPosts30d', 'distinctHashtags30d', 'discoverableMembers', 'discoverableWithInterests', 'discoverableWithCity', 'photoPosts', 'photosTotal', 'photoAuthors', 'shortsTotal', 'shortsAuthors', 'shorts30d', 'calendarActiveMembers30d', 'calendarActiveDays30d', 'trendTopics30d', 'trendRisingTopics', 'trendTopTopicPosts30d', 'feedPosts1h', 'feedAuthors24h', 'autocompleteTopics7d', 'autocompleteCategories7d', 'followerActivityPosts7d', 'followerActiveAuthors7d', 'membersWithFollowers', 'topicPosts7d', 'activeTopics7d', 'topicAuthors7d', 'introReadyPublicProfiles', 'introWithBioPublic', 'introWithInterestsPublic', 'scheduledUpcoming', 'scheduledOverdue', 'scheduledAuthors', 'commentMentions90d', 'commentMentionAuthors90d', 'commentMentionedMembers90d', 'savedRows90d', 'savedMembers90d', 'savedPublicRows', 'trendTaggedPosts7d', 'trendRisingTags7d', 'trendTagAuthors7d', 'summaryConversations30d', 'summaryMessages30d', 'summarySenders30d', 'strongProfiles', 'averageWeightedCompleteness', 'profilesMissingPhoto', 'recommendableMembers', 'recommendableWithCity', 'recommendableWithFeatured', 'shortsNew7d', 'shortsAuthors7d', 'shortsEngagement7d', 'searchTopics30d', 'searchTopicPosts30d', 'searchTopicAuthors30d', 'composeTaggedPosts30d', 'composeTopicAuthors30d', 'composeMultiTopicPosts30d', 'followingPosts7d', 'followingAuthors7d', 'followingPhotoPosts7d', 'collectionSaved30d', 'collectionSavedMembers30d', 'collectionSavedPhoto30d', 'cleanupMessages7d', 'cleanupMessageSenders7d', 'cleanupMessageConversations7d', 'photoCollectionPosts7d', 'photoCollectionAuthors7d', 'photoCollectionImages7d', 'followerNew7d', 'followerMutualPairs', 'followerSummaryActiveAuthors7d', 'composePhotoPosts30d', 'composeMultiPhotoPosts30d', 'composePhotoAuthors30d', 'commentActivity7d', 'commentAuthors7d', 'commentReplies7d', 'savedPosts7d', 'savedMembers7d', 'savedDistinctPosts7d', 'commentHeavyPosts7d', 'commentHeavyComments7d', 'commentHeavyAuthors7d', 'groupChatMessages7d', 'groupChatSenders7d', 'groupChatConversations7d', 'commentHighlightComments7d', 'commentHighlightCommenters7d', 'commentHighlightReplies7d', 'followingFreshPosts7d', 'followingFreshAuthors7d', 'followingFreshPhoto7d', 'reactionPosts30d', 'reactionLikes30d', 'reactionComments30d', 'topicNewPosts7d', 'topicNewKinds7d', 'topicNewAuthors7d', 'followingPairsActive', 'followingMembersActive', 'followingActivityPosts7d', 'monthPosts', 'monthPostAuthors', 'monthPhotoPosts', 'topicWeekPosts7d', 'topicWeekKinds7d', 'topicWeekRising7d', 'messageWeek7d', 'messageWeekSenders7d', 'messageWeekConversations7d', 'authorPosts30d', 'authorActive30d', 'authorReactions30d', 'myInterestMembers', 'myInterestKinds', 'myInterestPosts30d', 'commentReactionReplies30d', 'commentReactionReplied30d', 'commentReactionRepliers30d', 'hashtagAuthorPosts30d', 'hashtagAuthorAuthors30d', 'hashtagAuthorTags30d', 'attendeeCommentComments30d', 'attendeeCommentCommenters30d', 'attendeeCommentReplies30d', 'savedTopicSaves', 'savedTopicMembers', 'savedTopicKinds', 'myTopicPosts', 'myTopicAuthors', 'myTopicKinds', 'photoAuthorPosts30d', 'photoAuthorAuthors30d', 'photoAuthorPhotos30d', 'followerWeekNew7d', 'followerWeekMembers7d', 'followerWeekPending', 'myFollowerMonthNew', 'myFollowerMonthMembers', 'myFollowerMonthPending', 'commentAuthorComments30d', 'commentTopicComments30d', 'commentTopicPosts30d', 'commentTopicKinds30d', 'myCommentMonthComments', 'myCommentMonthMembers', 'myCommentMonthPosts', 'commentAuthorAuthors30d', 'commentAuthorPosts30d', 'myCommentWeekComments7d', 'myCommentWeekMembers7d', 'myCommentWeekPosts7d', 'notifMonth30d', 'notifMonthUnread30d', 'notifMonthMembers30d', 'topicAuthorPosts30d', 'topicAuthorAuthors30d', 'topicAuthorKinds30d', 'myPostMonthPosts', 'myPostMonthAuthors', 'myPostMonthReactions', 'interestWeekPosts7d', 'interestWeekAuthors7d', 'interestWeekKinds7d', 'photoTopicPosts30d', 'photoTopicAuthors30d', 'photoTopicKinds30d', 'hashtagAuthorRankPairs30d', 'hashtagAuthorRankPosts30d', 'hashtagAuthorRankAuthors30d', 'notificationWeeklyTrend28d', 'notificationWeeklyTrendPrior28d', 'notificationWeeklyTrendUnread28d', 'messageMonthConversations', 'messageMonthMessages', 'messageMonthSenders', 'topicCommentRankComments14d', 'topicCommentRankPosts14d', 'topicCommentRankKinds14d', 'myPostWeeklyTrendPosts28d', 'myPostWeeklyTrendPrior28d', 'myPostWeeklyTrendAuthors28d', 'interestMonthPosts', 'interestMonthAuthors', 'interestMonthKinds', 'photoHashtagPosts30d', 'photoHashtagAuthors30d', 'photoHashtagTags30d', 'myCommentWeeklyTrendComments28d', 'myCommentWeeklyTrendPrior28d', 'myCommentWeeklyTrendMembers28d', 'fwNew7d', 'fwPrior7d', 'fwMembers7d', 'chComments30d', 'chPosts30d', 'chTags30d', 'hcrComments14d', 'hcrPrior14d', 'hcrTags14d', 'mwtConversations28d', 'mwtPrior28d', 'mwtMembers28d', 'hmConversations7d', 'hmPrior7d', 'hmMembers7d', 'fwtNew28d', 'fwtPrior28d', 'fwtMembers28d', 'thsPosts30d', 'thsPairs30d', 'thsAuthors30d', 'mphsPosts90d', 'mphsTags90d', 'mphsAuthors90d', 'hpwPosts7d', 'hpwPrior7d', 'hpwAuthors7d', 'mchsComments90d', 'mchsTags90d', 'mchsAuthors90d', 'pthsPosts30d', 'pthsPairs30d', 'pthsAuthors30d', 'hcwComments7d', 'hcwPrior7d', 'hcwMembers7d', 'cthsComments30d', 'cthsPairs30d', 'cthsAuthors30d', 'mnhsNotifications90d', 'mnhsTags90d', 'mnhsUnread90d', 'fhtrPosts14d', 'fhtrPairs14d', 'fhtrAuthors14d', 'mmshsMessages90d', 'mmshsConversations90d', 'mmshsSenders90d', 'mfhsPosts90d', 'mfhsTags90d', 'mfhsFollowers90d', 'b99Errors24h', 'b99Errors7d', 'b99ErrorKinds', 'b99OpenReports', 'b99Blocks', 'b99ActiveSanctions', 'b99Audit7d', 'b99AuditActions', 'b99AuditAdmins', 'b99QueueTargets', 'b99QueueRepeat', 'b99QueueOldestDays', 'b99SanctionMembers', 'b99SanctionRepeat', 'b99SanctionExpiring7d', 'b99TablesReadable', 'b99TablesKnown', 'b99MasterReadable', 'b100ErrTrend14d', 'b100ErrTrendPrior14d', 'b100ErrTrendServer14d', 'b100ReportTrend14d', 'b100ReportTrendPrior14d', 'b100ReportTrendOpen14d', 'b100Expiry24h', 'b100Expiry7d', 'b100ExpiryExpired', 'b100AuditExportTotal', 'b100AuditExport30d', 'b100AuditExportActions', 'b101ErrorExportTotal', 'b101ErrorExport7d', 'b101ErrorExportKinds', 'b101BlocksTotal', 'b101BlocksMutual', 'b101Blocks7d', 'b101HandlingMeasured', 'b101HandlingMedianHours', 'b101HandlingOpenOver24h', 'b101SanctionTrend28d', 'b101SanctionTrendPrior28d', 'b101SanctionTrendMembers28d', 'b101AuditTrend14d', 'b101AuditTrendPrior14d', 'b101AuditTrendAdmins14d', 'b101DailyErrorsToday', 'b101DailyReportsToday', 'b101DailyAttention', 'b102ErrorRoutesTotal', 'b102ErrorRoutesKinds', 'b102ErrorRoutesTopShare', 'b102RepeatMembers', 'b102Repeat3', 'b102RepeatMax', 'b102ReasonTrend14d', 'b102ReasonTrendPrior14d', 'b102ReasonTrendKinds', 'b102RevokeTotal', 'b102Revoke7d', 'b102RevokeExpiredOpen', 'b102AuditAdmins', 'b102AuditActive14d', 'b102AuditTopShare14d', 'b102WeeklyErrors', 'b102WeeklyReports', 'b102WeeklyAttention', 'b103ErrVerTotal', 'b103ErrVerKinds', 'b103ErrVerTopShare', 'b103BlockTrend14d', 'b103BlockTrendPrior14d', 'b103BlockTrendMutual', 'b103TargetTrend14d', 'b103TargetTrendPrior14d', 'b103TargetTrendKinds', 'b103DurationTotal', 'b103DurationPermanent', 'b103DurationMedianDays', 'b103AuditActionTotal', 'b103AuditActionKinds', 'b103AuditActionTopShare', 'b103MonthlyErrors', 'b103MonthlyReports', 'b103MonthlyAttention', 'b104ErrKindTotal', 'b104ErrKindKinds', 'b104ErrKindTopShare', 'b104ReporterTotal', 'b104ReporterReporters', 'b104ReporterRepeat3', 'b104HandlingOpen', 'b104HandlingHandledShare', 'b104HandlingOldestOpenDays', 'b104SanctionMembers', 'b104SanctionRepeat', 'b104SanctionTopShare', 'b104AuditTargetTotal', 'b104AuditTargetKinds', 'b104AuditTargetTopShare', 'b104QuarterErrors', 'b104QuarterReports', 'b104QuarterAttention', 'b105ErrHourTotal', 'b105ErrHourPeakHour', 'b105ErrHourPeakShare', 'b105BlockedMembers', 'b105BlockedRepeat3', 'b105BlockedTopShare', 'b105ReportWeekdayTotal', 'b105ReportWeekendShare', 'b105ReportPeakCount', 'b105SanctionWeekdayTotal', 'b105SanctionWeekendShare', 'b105SanctionPeakCount', 'b105AuditWeekdayTotal', 'b105AuditWeekendShare', 'b105AuditPeakCount', 'b105YearErrors', 'b105YearReports', 'b105YearAttention', 'b106ErrWeekdayTotal', 'b106ErrWeekendShare', 'b106ErrPeakCount', 'b106MutualPairs', 'b106MutualMembers', 'b106MutualShare', 'b106ReportHourTotal', 'b106ReportPeakHour', 'b106ReportPeakShare', 'b106SanctionHourTotal', 'b106SanctionPeakHour', 'b106SanctionPeakShare', 'b106AuditHourTotal', 'b106AuditPeakHour', 'b106AuditPeakShare', 'b106OverallErrors', 'b106OverallReports', 'b106OverallAttention', 'b107ErrServerShare14', 'b107ErrServerSharePrior', 'b107ErrServer14', 'b107BlockTotal', 'b107BlockMutualPairs', 'b107BlockStale90', 'b107RepRepeatTargets', 'b107RepRepeatShare', 'b107RepRepeat14', 'b107SanRepeatMembers', 'b107SanRepeatShare', 'b107SanRepeatActive', 'b107AudRepeatTargets', 'b107AudRepeatShare', 'b107AudRepeat14', 'b108ErrRouteRecent', 'b108ErrRouteRising', 'b108ErrRouteFresh', 'b108BlockStale90', 'b108BlockStale365', 'b108BlockStaleShare', 'b108RepReasonKinds', 'b108RepHandledShare', 'b108RepOldOpen', 'b108SanReasonKinds', 'b108SanReasonOtherShare', 'b108SanNoReason', 'b108AudGroupKinds', 'b108AudGroupRecent', 'b108AudGroupPrior', 'b108OpsAttention', 'b108OpsUnknown', 'b108OpsKnown', 'b109ErrFreshRoutes', 'b109ErrFreshErrors', 'b109ErrFreshShare', 'b109BlockAgeRecentShare', 'b109BlockAgeMedianDays', 'b109BlockAgeOlder', 'b109RepOldQueue', 'b109RepOldQueue30', 'b109RepOldestOpenDays', 'b109SanExpiry7d', 'b109SanExpiry30d', 'b109SanExpired7d', 'b109AudNoTarget', 'b109AudNoTargetShare', 'b109AudNoTargetRecent', 'b109OpsRising', 'b109OpsUnknown', 'b109OpsKnown', 'b110ErrGoneRoutes', 'b110ErrGonePrior', 'b110ErrGoneShare', 'b110BlockMedianDays', 'b110BlockRecentMedianDays', 'b110BlockRecentShare', 'b110RepReviewing', 'b110RepReviewingOld7', 'b110RepReviewingShare', 'b110OpsTopRecent', 'b110OpsTotalRecent', 'b110OpsRankUnknown', 'b110ErrRecurringRoutes', 'b110ErrRecurringRecent', 'b110ErrRecurringShare', 'b110BlockNew7', 'b110BlockNew14', 'b110BlockNewMutual', 'b110RepDismissed', 'b110RepDismissedShare', 'b110RepDismissedRecent', 'b110SanRevoked', 'b110SanRevokedShare', 'b110SanRevokedRecent', 'b110AudAdmins', 'b110AudActiveAdmins', 'b110AudRisingAdmins', 'b110OpsRising', 'b110OpsFalling', 'b110OpsNetDelta', 'b111ErrRouteTopShare', 'b111ErrRouteTop3Share', 'b111ErrRoutes', 'b111BlockMemberTopShare', 'b111BlockMemberTop3Share', 'b111BlockedMembers', 'b111RepResolved', 'b111RepResolvedShare', 'b111RepResolvedRecent', 'b111SanActive', 'b111SanActiveMembers', 'b111SanActivePermanent', 'b111AudActionTopShare', 'b111AudActionTop3Share', 'b111AudActions', 'b111OpsTopShare', 'b111OpsTop3Share', 'b111OpsUnknown', 'b111ErrKindTopShare', 'b111ErrKindTop3Share', 'b111ErrKinds', 'b111BlockMutualShare', 'b111BlockMutualRows', 'b111BlockMutualMembers', 'b111RepReasonTopShare', 'b111RepReasonTop3Share', 'b111RepReasons', 'b111SanDurationTopShare', 'b111SanDurationTop3Share', 'b111SanPermanent', 'b111AudTargetTopShare', 'b111AudTargetTop3Share', 'b111AudTargets', 'b111OverallAverageTopShare', 'b111OverallHighestShare', 'b111OverallUnknown', 'b112ErrDispEffectiveX10', 'b112ErrDispSingletonShare', 'b112ErrDispGroups', 'b112BlockDispEffectiveX10', 'b112BlockDispSingletonShare', 'b112BlockDispGroups', 'b112RepDispEffectiveX10', 'b112RepDispSingletonShare', 'b112RepDispGroups', 'b112SanDispEffectiveX10', 'b112SanDispSingletonShare', 'b112SanDispGroups', 'b112AudDispEffectiveX10', 'b112AudDispSingletonShare', 'b112AudDispGroups', 'b112OpsDispEffectiveX10', 'b112OpsDispSingletonShare', 'b112OpsDispUnknown', 'b112ErrRouteDiversityShare', 'b112ErrRouteDistinct', 'b112ErrRouteRepeat3', 'b112BlockMemberDiversityShare', 'b112BlockMemberDistinct', 'b112BlockMemberRepeat', 'b112RepTargetDiversityShare', 'b112RepTargetDistinct', 'b112RepTargetRepeat', 'b112SanMemberDiversityShare', 'b112SanMemberDistinct', 'b112SanMemberRepeat', 'b112AudAdminDiversityShare', 'b112AudAdminDistinct', 'b112AudAdminRepeat', 'b112OverallAverageShare', 'b112OverallHighestShare', 'b112OverallUnknown', 'b113ErrBalanceScore', 'b113ErrBalanceGroups', 'b113ErrBalanceTopShare', 'b113BlockBalanceScore', 'b113BlockBalanceGroups', 'b113BlockBalanceTopShare', 'b113RepBalanceScore', 'b113RepBalanceGroups', 'b113RepBalanceTopShare', 'b113SanBalanceScore', 'b113SanBalanceGroups', 'b113SanBalanceTopShare', 'b113AudBalanceScore', 'b113AudBalanceGroups', 'b113AudBalanceTopShare', 'b113OpsBalanceScore', 'b113OpsBalanceTopShare', 'b113OpsBalanceUnknown', 'b113ErrTrendRecentScore', 'b113ErrTrendPriorScore', 'b113ErrTrendDelta', 'b113BlockTrendRecentScore', 'b113BlockTrendPriorScore', 'b113BlockTrendDelta', 'b113RepTrendRecentScore', 'b113RepTrendPriorScore', 'b113RepTrendDelta', 'b113SanTrendRecentScore', 'b113SanTrendPriorScore', 'b113SanTrendDelta', 'b113AudTrendRecentScore', 'b113AudTrendPriorScore', 'b113AudTrendDelta', 'b113OverallAverageScore', 'b113OverallHighestScore', 'b113OverallUnknown', 'b114MasterReady', 'b114MasterBlocked', 'b114MasterPercent', 'b114ErrTotal', 'b114ErrLast7d', 'b114ErrAccumulating', 'b114GateDone', 'b114GatePending', 'b114GatePercent', 'b114RealKnown', 'b114RealUnknown', 'b114RealRows', 'b114PushDone', 'b114PushSubs', 'b114PushVapid', 'b114SchedDue', 'b114SchedUpcoming', 'b114SchedTotal', 'b115GateDone', 'b115GatePending', 'b115GatePercent', 'b115MasterReady', 'b115MasterBlocked', 'b115MasterPercent', 'b115ErrLast24h', 'b115ErrLast7d', 'b115ErrAlert', 'b115RealKnown', 'b115RealUnknown', 'b115RealRows', 'b115PushDone', 'b115PushSubs', 'b115PushVapid', 'b115SchedDue', 'b115SchedUpcoming', 'b115SchedTotal'],
  },
  {
    key: 'operations',
    stats: ['pushSubscriptions', 'dataExports', 'noShows90d', 'seedCommunities', 'supportOpen', 'savedPostsTotal', 'blocksTotal', 'safetyReports7d', 'safetyReportsPending', 'profileReportsOpen', 'profileReports30d', 'backupExportMembers30d', 'backupExports90d', 'backupRepeatExporters90d', 'profilesPublic', 'profilesFollowersOnly', 'profilesPrivate'],
  },
  {
    key: 'growth',
    stats: ['onboardingCompleted', 'completeProfiles', 'exploreUpcoming30d', 'pinnedPosts', 'homeUpcoming7d', 'homePosts7d', 'homeNewMembers7d', 'invites7d', 'distinctInviters', 'achievementMembers', 'achievementsEarned', 'level3PlusMembers', 'onboardingWithInterests', 'onboardingCompleted7d', 'onboardingNotStarted', 'profilesShareable', 'weeklyPosts7d', 'weeklyActiveAuthors7d', 'highlightPosts7d', 'highlightReactions7d', 'contributionAuthors30d', 'questionAnswers7d', 'questionAnswerAuthors7d', 'questionAnswersToday', 'interestDistinctUsed', 'interestMembers3Plus', 'interestTopMembers', 'inviteRepeatInviters', 'inviteActiveInviters30d', 'inviteTopInviterJoins', 'digestMembersWithInterests', 'digestMembers3PlusInterests', 'digestDistinctInterests', 'annualPostsYear', 'annualCheckinMembersYear', 'annualMeetupsYear', 'weeklyBestPosts7d', 'weeklyBestReactions7d', 'newMembers14d', 'newPublicMembers14d', 'newMembersWithInterests14d', 'spotlightMembersWithInterests', 'spotlightMembers3Plus', 'spotlightDistinctInterests', 'badgeAuthors5PlusPosts', 'badgeAuthors50PlusReactions', 'badgeAuthors20PlusComments', 'questionBoostAnswers7d', 'questionBoostAuthors7d', 'questionBoostReactions7d', 'weeklyBoostPosts7d', 'weeklyBoostAuthors7d', 'weeklyBoostReactions7d', 'newPosts24h', 'newPostAuthors24h', 'newPhotoPosts24h'],
  },
];

/**
 * Which dashboard areas are actually connected to data. A null stat
 * means its migration or admin read policy is not applied yet, so the
 * checklist names the gap instead of showing a fake zero.
 */
export function connectionChecklist(stats: AdminStats): ConnectionGroup[] {
  return CONNECTION_GROUPS.map((group) => {
    const preparing = group.stats.filter((key) => stats[key] === null);
    return {
      key: group.key,
      ready: group.stats.length - preparing.length,
      total: group.stats.length,
      preparing,
    };
  });
}
