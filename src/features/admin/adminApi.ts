import { getSupabaseClient } from '../../lib/supabase/client';
import { summarizeExploreMetrics } from '../explore/exploreBrowse';
import { summarizeShortsMetrics } from '../shorts/shortsApi';
import { summarizeMeetupDetailMetrics } from '../meetups/meetupDetail';
import { summarizeChallengeDetailMetrics } from '../challenges/challengeDetail';
import { summarizeGroupDetailMetrics } from '../meetups/groupDetail';
import { summarizeCommunityAdminMetrics } from '../feed/communityTools';
import { summarizeAdminInviteMetrics } from '../social/inviteTools';
import { summarizeAdminAchievementMetrics } from '../social/achievementTools';
import { summarizeAdminSafetyMetrics } from '../safety/safetyTools';
import { summarizeAdminOnboardingMetrics } from '../onboarding/onboardingTools';
import {
  BATCH_ADMIN_UNAVAILABLE, summarizeBatchAdminMetrics,
  type BatchAdminMetrics,
} from '../batch/batchTools';
import {
  BATCH2_ADMIN_UNAVAILABLE, summarizeBatch2AdminMetrics,
  type Batch2AdminMetrics,
} from '../batch/batch2Tools';
import {
  BATCH3_ADMIN_UNAVAILABLE, summarizeBatch3AdminMetrics,
  type Batch3AdminMetrics,
} from '../batch/batch3Tools';
import {
  BATCH4_ADMIN_UNAVAILABLE, summarizeBatch4AdminMetrics,
  type Batch4AdminMetrics,
} from '../batch/batch4Tools';
import {
  BATCH5_ADMIN_UNAVAILABLE, summarizeBatch5AdminMetrics,
  type Batch5AdminMetrics,
} from '../batch/batch5Tools';
import {
  BATCH6_ADMIN_UNAVAILABLE, summarizeBatch6AdminMetrics,
  type Batch6AdminMetrics,
} from '../batch/batch6Tools';
import {
  BATCH7_ADMIN_UNAVAILABLE, summarizeBatch7AdminMetrics,
  type Batch7AdminMetrics,
} from '../batch/batch7Tools';
import {
  BATCH8_ADMIN_UNAVAILABLE, summarizeBatch8AdminMetrics,
  type Batch8AdminMetrics,
} from '../batch/batch8Tools';
import {
  BATCH9_ADMIN_UNAVAILABLE, summarizeBatch9AdminMetrics,
  type Batch9AdminMetrics,
} from '../batch/batch9Tools';
import {
  BATCH10_ADMIN_UNAVAILABLE, buildHallOfFame,
  summarizeBatch10AdminMetrics, type Batch10AdminMetrics,
} from '../batch/batch10Tools';
import {
  BATCH11_ADMIN_UNAVAILABLE, summarizeBatch11AdminMetrics,
  type Batch11AdminMetrics,
} from '../batch/batch11Tools';
import {
  BATCH12_ADMIN_UNAVAILABLE, summarizeBatch12AdminMetrics,
  type Batch12AdminMetrics,
} from '../batch/batch12Tools';
import {
  BATCH13_ADMIN_UNAVAILABLE, summarizeBatch13AdminMetrics,
  type Batch13AdminMetrics,
} from '../batch/batch13Tools';
import {
  BATCH14_ADMIN_UNAVAILABLE, summarizeBatch14AdminMetrics,
  type Batch14AdminMetrics,
} from '../batch/batch14Tools';
import {
  BATCH15_ADMIN_UNAVAILABLE, summarizeBatch15AdminMetrics,
  type Batch15AdminMetrics,
} from '../batch/batch15Tools';
import {
  BATCH16_ADMIN_UNAVAILABLE, categoryIdsForTopic,
  summarizeBatch16AdminMetrics, type Batch16AdminMetrics,
} from '../batch/batch16Tools';
import {
  BATCH17_ADMIN_UNAVAILABLE, summarizeBatch17AdminMetrics,
  type Batch17AdminMetrics,
} from '../batch/batch17Tools';
import {
  BATCH18_ADMIN_UNAVAILABLE, summarizeBatch18AdminMetrics,
  type Batch18AdminMetrics,
} from '../batch/batch18Tools';
import {
  BATCH19_ADMIN_UNAVAILABLE, summarizeBatch19AdminMetrics,
  type Batch19AdminMetrics,
} from '../batch/batch19Tools';
import {
  BATCH20_ADMIN_UNAVAILABLE, summarizeBatch20AdminMetrics,
  type Batch20AdminMetrics,
} from '../batch/batch20Tools';
import {
  BATCH29_ADMIN_UNAVAILABLE, summarizeBatch29AdminMetrics,
  type Batch29AdminMetrics,
} from '../batch/batch29Tools';
import {
  BATCH30_ADMIN_UNAVAILABLE, summarizeBatch30AdminMetrics,
  type Batch30AdminMetrics,
} from '../batch/batch30Tools';
import {
  BATCH31_ADMIN_UNAVAILABLE, summarizeBatch31AdminMetrics,
  type Batch31AdminMetrics,
} from '../batch/batch31Tools';
import {
  BATCH32_ADMIN_UNAVAILABLE, summarizeBatch32AdminMetrics,
  type Batch32AdminMetrics,
} from '../batch/batch32Tools';
import {
  BATCH33_ADMIN_UNAVAILABLE, summarizeBatch33AdminMetrics,
  type Batch33AdminMetrics,
} from '../batch/batch33Tools';
import {
  BATCH34_ADMIN_UNAVAILABLE, summarizeBatch34AdminMetrics,
  type Batch34AdminMetrics,
} from '../batch/batch34Tools';
import {
  BATCH35_ADMIN_UNAVAILABLE, summarizeBatch35AdminMetrics,
  type Batch35AdminMetrics,
} from '../batch/batch35Tools';
import {
  BATCH36_ADMIN_UNAVAILABLE, summarizeBatch36AdminMetrics,
  type Batch36AdminMetrics,
} from '../batch/batch36Tools';
import {
  BATCH37_ADMIN_UNAVAILABLE, summarizeBatch37AdminMetrics,
  type Batch37AdminMetrics,
} from '../batch/batch37Tools';
import {
  BATCH38_ADMIN_UNAVAILABLE, summarizeBatch38AdminMetrics,
  type Batch38AdminMetrics,
} from '../batch/batch38Tools';
import {
  BATCH40_ADMIN_UNAVAILABLE, summarizeBatch40AdminMetrics,
  type Batch40AdminMetrics,
} from '../batch/batch40Tools';
import {
  BATCH41_ADMIN_UNAVAILABLE, summarizeBatch41AdminMetrics,
  type Batch41AdminMetrics,
} from '../batch/batch41Tools';
import {
  BATCH42_ADMIN_UNAVAILABLE, summarizeBatch42AdminMetrics,
  type Batch42AdminMetrics,
} from '../batch/batch42Tools';
import {
  BATCH43_ADMIN_UNAVAILABLE, summarizeBatch43AdminMetrics,
  type Batch43AdminMetrics,
} from '../batch/batch43Tools';
import {
  BATCH44_ADMIN_UNAVAILABLE, summarizeBatch44AdminMetrics,
  type Batch44AdminMetrics,
} from '../batch/batch44Tools';
import {
  BATCH45_ADMIN_UNAVAILABLE, summarizeBatch45AdminMetrics,
  type Batch45AdminMetrics,
} from '../batch/batch45Tools';
import {
  BATCH46_ADMIN_UNAVAILABLE, summarizeBatch46AdminMetrics,
  type Batch46AdminMetrics,
} from '../batch/batch46Tools';
import {
  BATCH47_ADMIN_UNAVAILABLE, summarizeBatch47AdminMetrics,
  type Batch47AdminMetrics,
} from '../batch/batch47Tools';
import {
  BATCH48_ADMIN_UNAVAILABLE, summarizeBatch48AdminMetrics,
  type Batch48AdminMetrics,
} from '../batch/batch48Tools';
import {
  BATCH49_ADMIN_UNAVAILABLE, summarizeBatch49AdminMetrics,
  type Batch49AdminMetrics,
} from '../batch/batch49Tools';
import {
  BATCH51_ADMIN_UNAVAILABLE, summarizeBatch51AdminMetrics,
  type Batch51AdminMetrics,
} from '../batch/batch51Tools';
import {
  BATCH52_ADMIN_UNAVAILABLE, summarizeBatch52AdminMetrics,
  type Batch52AdminMetrics,
} from '../batch/batch52Tools';
import {
  BATCH53_ADMIN_UNAVAILABLE, summarizeBatch53AdminMetrics,
  type Batch53AdminMetrics,
} from '../batch/batch53Tools';
import {
  BATCH54_ADMIN_UNAVAILABLE, summarizeBatch54AdminMetrics,
  type Batch54AdminMetrics,
} from '../batch/batch54Tools';
import {
  BATCH55_ADMIN_UNAVAILABLE, summarizeBatch55AdminMetrics,
  type Batch55AdminMetrics,
} from '../batch/batch55Tools';
import {
  BATCH56_ADMIN_UNAVAILABLE, summarizeBatch56AdminMetrics,
  type Batch56AdminMetrics,
} from '../batch/batch56Tools';
import {
  BATCH57_ADMIN_UNAVAILABLE, summarizeBatch57AdminMetrics,
  type Batch57AdminMetrics,
} from '../batch/batch57Tools';
import {
  BATCH58_ADMIN_UNAVAILABLE, summarizeBatch58AdminMetrics,
  type Batch58AdminMetrics,
} from '../batch/batch58Tools';
import {
  BATCH59_ADMIN_UNAVAILABLE, summarizeBatch59AdminMetrics,
  type Batch59AdminMetrics,
} from '../batch/batch59Tools';
import {
  BATCH60_ADMIN_UNAVAILABLE, summarizeBatch60AdminMetrics,
  type Batch60AdminMetrics,
} from '../batch/batch60Tools';
import {
  BATCH61_ADMIN_UNAVAILABLE, summarizeBatch61AdminMetrics,
  type Batch61AdminMetrics,
} from '../batch/batch61Tools';
import {
  BATCH62_ADMIN_UNAVAILABLE, summarizeBatch62AdminMetrics,
  type Batch62AdminMetrics,
} from '../batch/batch62Tools';
import {
  BATCH63_ADMIN_UNAVAILABLE, summarizeBatch63AdminMetrics,
  type Batch63AdminMetrics,
} from '../batch/batch63Tools';
import {
  BATCH64_ADMIN_UNAVAILABLE, summarizeBatch64AdminMetrics,
  type Batch64AdminMetrics,
} from '../batch/batch64Tools';
import {
  BATCH65_ADMIN_UNAVAILABLE, summarizeBatch65AdminMetrics,
  type Batch65AdminMetrics,
} from '../batch/batch65Tools';
import {
  BATCH66_ADMIN_UNAVAILABLE, summarizeBatch66AdminMetrics,
  type Batch66AdminMetrics,
} from '../batch/batch66Tools';
import {
  BATCH67_ADMIN_UNAVAILABLE, summarizeBatch67AdminMetrics,
  type Batch67AdminMetrics,
} from '../batch/batch67Tools';
import {
  BATCH68_ADMIN_UNAVAILABLE, summarizeBatch68AdminMetrics,
  type Batch68AdminMetrics,
} from '../batch/batch68Tools';
import {
  BATCH69_ADMIN_UNAVAILABLE, summarizeBatch69AdminMetrics,
  type Batch69AdminMetrics,
} from '../batch/batch69Tools';
import {
  BATCH70_ADMIN_UNAVAILABLE, summarizeBatch70AdminMetrics,
  type Batch70AdminMetrics,
} from '../batch/batch70Tools';
import {
  BATCH71_ADMIN_UNAVAILABLE, summarizeBatch71AdminMetrics,
  type Batch71AdminMetrics,
} from '../batch/batch71Tools';
import {
  BATCH72_ADMIN_UNAVAILABLE, summarizeBatch72AdminMetrics,
  type Batch72AdminMetrics,
} from '../batch/batch72Tools';
import {
  BATCH73_ADMIN_UNAVAILABLE, summarizeBatch73AdminMetrics,
  type Batch73AdminMetrics,
} from '../batch/batch73Tools';
import {
  BATCH74_ADMIN_UNAVAILABLE, summarizeBatch74AdminMetrics,
  type Batch74AdminMetrics,
} from '../batch/batch74Tools';
import {
  BATCH75_ADMIN_UNAVAILABLE, summarizeBatch75AdminMetrics,
  type Batch75AdminMetrics,
} from '../batch/batch75Tools';
import { regionOfLocation } from '../explore/exploreBrowse';
import { EXPLORE_CATEGORIES } from '../explore/exploreApi';
import { evaluateAchievements } from '../social/socialApi';
import {
  isChallengeToolsUnavailable, localDateString,
} from '../challenges/challengesApi';
import { summarizeProfileCompleteness } from '../profile/profileUnit';
import {
  MY_ADMIN_UNAVAILABLE, summarizeMyAdminMetrics, type MyAdminMetrics,
} from '../profile/myUnit';
import {
  COMPOSE_ADMIN_UNAVAILABLE, summarizeComposeAdminMetrics,
  type ComposeAdminMetrics,
} from '../feed/composeTools';
import {
  computeFirstConnectionMetrics,
  type ConnectionEvent, type FirstConnectionMetrics,
} from './firstConnectionMetrics';
import {
  buildDailyTrend, bulkUpdateReportStatus,
  type AdminTrend, type BulkReportResult, type TrendMetricKey,
} from './adminDashboard';

export type { AdminTrend, BulkReportResult };

export type { FirstConnectionMetrics };

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type AdminReport = {
  id: string;
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: string;
  snapshot: Record<string, unknown>;
  status: ReportStatus;
  createdAt: string;
};

export type AdminStats = {
  members: number | null;
  posts: number | null;
  meetups: number | null;
  communities: number | null;
  pendingJoinRequests: number | null;
  challenges: number | null;
  checkins: number | null;
  notifications: number | null;
  openReports: number | null;
  conversations: number | null;
  messages: number | null;
  referrals: number | null;
  /** Onboarding unit: null until 20261215_onboarding_unit.sql. */
  onboardingCompleted: number | null;
  onboardingSkipped: number | null;
  /** Trust unit: no-show marks in 90 days; null until its migration. */
  noShows90d: number | null;
  /** Seed unit: labeled sample rows, split from member-created totals
   *  so growth stats are never inflated. Counted by is_seed once the
   *  seed migration is applied, by [Sample] title prefix before. */
  seedCommunities: number | null;
  seedMeetups: number | null;
  seedChallenges: number | null;
  /** Push unit: device subscriptions; null until its migration. */
  pushSubscriptions: number | null;
  /** Data export unit: member data downloads; null until its migration. */
  dataExports: number | null;
  dataExports30d: number | null;
  /** Host tools unit: members currently on a waitlist (core schema,
   *  always countable), host announcements and review requests sent
   *  (null until 20261215_host_tools_unit.sql). */
  waitlisted: number | null;
  announcements: number | null;
  reviewRequests: number | null;
  /** Challenge tools unit: creator announcements and check-in review
   *  volume; null until 20261215_challenge_tools_unit.sql. */
  challengeAnnouncements: number | null;
  checkinsPendingReview: number | null;
  checkinsApproved: number | null;
  checkinsRejected: number | null;
  /** Group tools unit: archived groups (core status column, always
   *  countable), pinned announcements (null until its migration),
   *  and total group membership / board volume. */
  archivedGroups: number | null;
  pinnedAnnouncements: number | null;
  groupMembers: number | null;
  groupPosts: number | null;
  /** Messages unit: pinned messages, reply volume, group-chat
   *  announcements; null until 20261215_messages_unit.sql. Bodies
   *  are reviewed through report snapshots, never browsed here. */
  pinnedMessages: number | null;
  messageReplies: number | null;
  groupChatAnnouncements: number | null;
  /** Notifications unit: unread backlog, 7-day volume, and how many
   *  members saved notification settings. Counts only; notification
   *  bodies are never browsed here. Null until the admin read policy
   *  in 20261214_activities_unit.sql covers every member. */
  notificationsUnread: number | null;
  notifications7d: number | null;
  notificationPreferenceRows: number | null;
  /** Profile unit: completeness aggregates over readable profile
   * rows (admin read policy). Average stays null (preparing) with no
   * rows; featured-interest adoption stays null until
   * 20261215_profile_unit.sql adds the column. */
  completeProfiles: number | null;
  averageCompleteness: number | null;
  profilesWithPrimary: number | null;
  /** Feed unit: hide / not-interested volume and pinned posts.
   *  Aggregate counts only; null until 20261215_feed_unit.sql. */
  hiddenPosts: number | null;
  notInterestedSignals: number | null;
  pinnedPosts: number | null;
  /** Explore unit 2: upcoming-meetup supply by region/category,
   *  derived from real event rows. No search log exists, so search
   *  behavior is never reported here. Null when unreadable. */
  exploreUpcoming30d: number | null;
  exploreRegions: number | null;
  exploreActiveCategories: number | null;
  /** Shorts unit: video-post volume and engagement, derived from
   *  post_media rows with media_type='video'. Open reports count only
   *  post reports still open/reviewing on those posts; bodies stay in
   *  the report queue. Null when the rows cannot be read. */
  shorts: number | null;
  shortsLikes: number | null;
  shortsComments: number | null;
  shortsOpenReports: number | null;
  /** Meetup detail unit: upcoming supply, seat fill, full meetups,
   *  and review average derived from event/RSVP/review rows. Fill
   *  rate and review average stay null with no basis (no capped
   *  meetup / no reviews); all four stay null when rows cannot be
   *  read. Review bodies are never browsed here. */
  meetupUpcoming30d: number | null;
  meetupFillRate: number | null;
  meetupFullUpcoming: number | null;
  meetupReviewAverage: number | null;
  /** Challenge detail unit: active supply, today's check-ins, photo
   *  check-ins, cheer volume, and ended-challenge completion derived
   *  from challenge/participant/check-in rows. Cheer volume stays
   *  null until 20261215_challenge_detail_unit.sql; completion stays
   *  null with no ended participants; all stay null when rows cannot
   *  be read. Bodies are reviewed through report snapshots only. */
  challengeActive: number | null;
  challengeTodayCheckins: number | null;
  challengePhotoCheckins: number | null;
  challengeCheerComments: number | null;
  challengeCompletionRate: number | null;
  /** Group detail unit: recently active groups, categorized/photo
   *  board volume, pending joins, and groups with an upcoming meetup
   *  derived from community/member/post/event rows. Categorized and
   *  photo volume stay null until 20261215_group_detail_unit.sql; all
   *  stay null when core rows cannot be read. Post bodies are never
   *  browsed here. */
  groupActive30d: number | null;
  groupCategorizedPosts: number | null;
  groupPhotoPosts: number | null;
  groupPendingJoins: number | null;
  groupWithUpcoming: number | null;
  /** Home unit 2: supply behind the home sections (meetups starting
   *  soon, active challenges, fresh posts/members). Aggregate counts
   *  from core rows; section order/hide choices stay on the device
   *  and are never reported. Null when rows cannot be read. */
  homeUpcoming7d: number | null;
  homeActiveChallenges: number | null;
  homePosts7d: number | null;
  homeNewMembers7d: number | null;
  /** MY unit: support volume plus saved-post/block totals from the
   *  admin_my_metrics() aggregate RPC. Counts only — support bodies
   *  live in the support queue, and who saved/blocked whom is never
   *  exposed. Null until 20261215_my_unit.sql is applied. */
  supportTotal: number | null;
  supportOpen: number | null;
  supportAnswered: number | null;
  savedPostsTotal: number | null;
  blocksTotal: number | null;
  /** Compose unit: draft/scheduled/hashtag/mention/place-tag volume
   *  from the admin_compose_metrics() aggregate RPC. Counts only —
   *  draft and scheduled bodies are never exposed. Null until
   *  20261215_compose_unit.sql is applied. */
  composeDrafts: number | null;
  composeScheduled: number | null;
  composeHashtagPosts: number | null;
  composeMentionPosts: number | null;
  composeLocationPosts: number | null;
  /** Community tab unit: active/new groups, recent post reactions,
   *  and group-board volume derived from core rows (no new schema).
   *  Counts only; null when rows cannot be read. */
  communityActiveGroups: number | null;
  communityNewGroups30d: number | null;
  communityPopularReactions7d: number | null;
  communityBoardPosts7d: number | null;
  /** Invite & share unit: invite-join windows, meetup/group vs friend
   *  link split, and distinct inviters derived from referrals rows
   *  (admin read policy, no new schema). Counts only — who invited
   *  whom is never exposed. Null when rows cannot be read. */
  invites7d: number | null;
  invites30d: number | null;
  inviteCommunityJoins: number | null;
  inviteFriendJoins: number | null;
  distinctInviters: number | null;
  /** Achievement & level unit: earned-achievement and level aggregates
   *  derived per member from core activity rows (no new schema).
   *  Challenge badges are not derived per member here, so that rule is
   *  omitted rather than scored zero. Counts only; null when rows
   *  cannot be read, average null when there are no members. */
  achievementMembers: number | null;
  achievementsEarned: number | null;
  averageLevel: number | null;
  level3PlusMembers: number | null;
  /** Safety & blocking unit: report volume/windows/closure derived
   *  from reports rows (admin read policy, no new schema). Counts
   *  only — who reported whom stays in the report queue. Closure
   *  rate stays null with no reports; all stay null when rows cannot
   *  be read. Block totals come from blocksTotal above. */
  safetyReportsTotal: number | null;
  safetyReports7d: number | null;
  safetyReportsPending: number | null;
  safetyReportsClosed: number | null;
  safetyReportsClosedRate: number | null;
  safetyTopReasonCount: number | null;
  /** Onboarding unit 2: setup coverage and recent completion derived
   *  from readable profile rows (no new schema). Counts only — who is
   *  in which bucket is never exposed. Null when the onboarding
   *  columns cannot be read yet. */
  onboardingWithInterests: number | null;
  onboardingWithCity: number | null;
  onboardingCompleted7d: number | null;
  onboardingNotStarted: number | null;
  /** Batch unit 1: comment volume, follow growth, and schedule
   *  supply derived from core rows (no new schema). Aggregate
   *  counts only; null when rows cannot be read. */
  batchComments7d: number | null;
  batchCommentReplies: number | null;
  batchCommentAuthors7d: number | null;
  batchFollows7d: number | null;
  batchDistinctFollowers: number | null;
  batchScheduleMeetups: number | null;
  batchScheduleChallengeMembers: number | null;
  /** Batch unit 2: saved-collection and following-activity volume
   *  from core rows (no new schema). Aggregate counts only;
   *  recently viewed is device-only and never reported. */
  librarySaved7d: number | null;
  libraryDistinctSavers: number | null;
  librarySavedWithPhoto: number | null;
  libraryActiveFollows: number | null;
  libraryFollowedPosts7d: number | null;
  libraryFollowedAuthors7d: number | null;
  /** Batch unit 3: review collection, group activity, and
   *  challenge recommendation signals from core rows (no new
   *  schema). Aggregate counts only; review bodies and who
   *  reviewed whom are never exposed. */
  reviewCollection7d: number | null;
  reviewCollectionEvents: number | null;
  groupFreshGroups7d: number | null;
  groupUpcomingGroups: number | null;
  challengeClosingSoon: number | null;
  challengeActiveParticipants: number | null;
  /** Batch unit 4: notification deep-link reach, message activity,
   *  and shareable profiles from core rows (no new schema).
   *  Aggregate counts only; who notified/messaged whom and
   *  usernames are never exposed. */
  notificationExact7d: number | null;
  notificationListOnly7d: number | null;
  notificationUnreadTotal: number | null;
  messages7d: number | null;
  messageReplies7d: number | null;
  profilesShareable: number | null;
  /** Batch unit 5: weekly activity, explore category/region supply,
   *  and compose topic use from core rows (no new schema). Device
   *  favorites and template picks are never reported. */
  weeklyPosts7d: number | null;
  weeklyActiveAuthors7d: number | null;
  exploreCategorizedPosts7d: number | null;
  exploreRegionsUpcoming: number | null;
  exploreLocatedMeetupsUpcoming: number | null;
  composeTopicsUsed7d: number | null;
  /** Batch unit 6: host prep supply, today's challenge check-in
   *  gap, and group board activity from core rows (no new schema).
   *  Device checklist / last-seen state is never reported. */
  hostUpcomingMeetups7d: number | null;
  hostActiveHosts7d: number | null;
  challengePendingMembersToday: number | null;
  challengeCheckinRateToday: number | null;
  groupBoardPosts7d: number | null;
  groupBoardActiveGroups7d: number | null;
  groupBoardAuthors7d: number | null;
  /** Batch unit 7: hashtag use, member-discovery supply, and
   *  greetable upcoming meetups from core rows (no new schema).
   *  Counts only; tag text, city names, and member ids are never
   *  exposed. */
  hashtagPosts30d: number | null;
  distinctHashtags30d: number | null;
  topHashtagPosts30d: number | null;
  discoverableMembers: number | null;
  discoverableWithInterests: number | null;
  discoverableWithCity: number | null;
  discoverableCities: number | null;
  greetableMeetupsUpcoming: number | null;
  goingMembersUpcoming: number | null;
  /** Batch unit 8: my-photo gallery supply, board photo reviews,
   *  and Shorts supply from post_media / community_posts rows
   *  (no new schema). Counts only; paths and member ids are
   *  never exposed. Review-photo metrics stay preparing until
   *  the group-detail category/photo columns are applied. */
  photoPosts: number | null;
  photosTotal: number | null;
  photoAuthors: number | null;
  reviewPhotoPosts: number | null;
  reviewPhotoGroups: number | null;
  reviewPhotos30d: number | null;
  shortsTotal: number | null;
  shortsAuthors: number | null;
  shorts30d: number | null;
  /** Batch unit 9: activity-calendar supply, interest trends,
   *  and recommendable meetups from existing posts / post_topics
   *  / community_events / event_rsvps rows (no new schema).
   *  Counts only; bodies, titles, topic names, and member ids
   *  are never exposed. */
  calendarActiveMembers30d: number | null;
  calendarActiveDays30d: number | null;
  trendTopics30d: number | null;
  trendRisingTopics: number | null;
  trendTopTopicPosts30d: number | null;
  recommendableMeetups: number | null;
  fillingMeetups: number | null;
  freeUpcomingMeetups: number | null;
  soonMeetups7d: number | null;
  /** Batch unit 10: group schedule supply, challenge hall of
   *  fame, and attendance marks from existing community_events /
   *  challenges / challenge_checkins / event_attendance rows
   *  (no new schema). Counts only. */
  scheduledMeetups30d: number | null;
  scheduledGroups30d: number | null;
  hallChallenges: number | null;
  hallCompletions: number | null;
  hallMembers: number | null;
  attendedMarks30d: number | null;
  noShowMarks30d: number | null;
  attendanceRate30d: number | null;
  /** Batch unit 11: feed freshness, autocomplete topic supply,
   *  and profile reports from existing posts / post_topics /
   *  reports rows (no new schema). Counts only. */
  feedPosts1h: number | null;
  feedAuthors24h: number | null;
  autocompleteTopics7d: number | null;
  autocompleteCategories7d: number | null;
  profileReportsOpen: number | null;
  profileReports30d: number | null;
  /** Batch unit 12: waitlist queues, group board activity,
   *  and check-in streaks from existing event_rsvps /
   *  community_posts / challenge_checkins rows (no new
   *  schema). Counts only. */
  waitlistMeetupsUpcoming: number | null;
  waitlistedUpcoming: number | null;
  waitlistDeepestQueue: number | null;
  groupBoardActiveGroups30d: number | null;
  groupBoardAuthors30d: number | null;
  streakMembers7d: number | null;
  streakMembers3Plus: number | null;
  /** Batch unit 13: question-of-the-day answers, meetup
   *  region spread, and profile interest spread from
   *  existing posts / community_events / profiles rows
   *  (no new schema). Counts only; the device-local interest
   *  snapshot history is never reported. */
  questionAnswers7d: number | null;
  questionAnswerAuthors7d: number | null;
  questionAnswersToday: number | null;
  regionActiveUpcoming: number | null;
  regionTopMeetupsUpcoming: number | null;
  regionUnlocatedUpcoming: number | null;
  interestDistinctUsed: number | null;
  interestMembers3Plus: number | null;
  interestTopMembers: number | null;
  /** Batch unit 14: shared attendee interests, group welcome
   *  announcements, and challenge photo check-ins from
   *  existing event_rsvps / community_members /
   *  community_posts / challenge_checkins rows (no new
   *  schema). Counts only; who shares what is never exposed. */
  attendeeCommonMeetupsUpcoming: number | null;
  attendeeSharedPairsUpcoming: number | null;
  attendeeWithInterestsUpcoming: number | null;
  groupNewMembers7d: number | null;
  groupsWithNewMembers7d: number | null;
  groupWelcomeAnnouncements30d: number | null;
  photoCheckins7d: number | null;
  photoCheckinAuthors7d: number | null;
  photoChallenges7d: number | null;
  /** Batch unit 15: hosting, group operations, and challenge
   *  operations aggregates from existing community_events /
   *  community_posts / community_members / challenge_checkins
   *  rows (no new schema). Counts and rates only. */
  hostsWithUpcoming: number | null;
  cappedUpcomingMeetups: number | null;
  upcomingFillRatePercent: number | null;
  groupOpsActiveGroups30d: number | null;
  groupOpsAuthors30d: number | null;
  groupsWithPendingRequests: number | null;
  challengeOpsActive7d: number | null;
  challengeOpsMembers7d: number | null;
  challengePendingReviewTotal: number | null;
  /** Batch unit 16: weekly highlights, contribution authors,
   *  and region x category combo aggregates from existing
   *  posts / community_events / challenges rows. Counts only. */
  highlightPosts7d: number | null;
  highlightReactions7d: number | null;
  highlightMeetupsNext7d: number | null;
  highlightActiveChallenges: number | null;
  contributionAuthors30d: number | null;
  comboRegionsUpcoming: number | null;
  comboCategoriesUpcoming: number | null;
  comboLocatedUpcoming: number | null;
  /** Batch unit 17: review prompt, group popular posts, and
   *  challenge together-invite aggregates from existing
   *  event_reviews / community_posts / challenges rows. */
  reviewPromptReviews7d: number | null;
  reviewPromptMeetups30d: number | null;
  reviewPromptAuthors30d: number | null;
  groupPopularSignalPosts30d: number | null;
  groupPopularGroups30d: number | null;
  challengeInviteable: number | null;
  challengeInviteParticipants: number | null;
  challengeNearMilestone: number | null;
  /** Batch unit 18: follower activity, meetup places, and
   *  challenge goal projection aggregates from existing
   *  follows / posts / community_events / challenges rows.
   *  Device-only place favorites are never reported. */
  followerActivityPosts7d: number | null;
  followerActiveAuthors7d: number | null;
  membersWithFollowers: number | null;
  meetupsWithPlaceUpcoming: number | null;
  meetupPlacesUpcoming: number | null;
  challengeOnTrackMembers: number | null;
  challengeAtRiskMembers: number | null;
  challengeNoPaceMembers: number | null;
  /** Batch unit 19: group attendance rate, feed topic
   *  collections, and invite performance aggregates from
   *  existing community_events / event_attendance / posts /
   *  post_topics / referrals rows. Counts only. */
  groupAttendanceMarks90d: number | null;
  groupAttendanceRate90d: number | null;
  groupsWithAttendance90d: number | null;
  topicPosts7d: number | null;
  activeTopics7d: number | null;
  topicAuthors7d: number | null;
  inviteRepeatInviters: number | null;
  inviteActiveInviters30d: number | null;
  inviteTopInviterJoins: number | null;
  /** Batch unit 20: meetup / challenge / group category
   *  stats from existing community_events / challenges /
   *  communities topic rows. Counts and shares only. */
  meetupCategorizedUpcoming: number | null;
  meetupActiveCategories: number | null;
  meetupTopCategoryShare: number | null;
  challengeCategorizedActive: number | null;
  challengeActiveCategories: number | null;
  challengeTopCategoryShare: number | null;
  groupCategorizedActive: number | null;
  groupActiveCategories: number | null;
  groupTopCategoryShare: number | null;
  /** Batch unit 29: roster sharing / announcement read /
   *  streak rest. Counts only; device read state and rest
   *  days are never reported. */
  rosterShareableMeetupsUpcoming: number | null;
  rosterGoingMembersUpcoming: number | null;
  rosterLargestUpcoming: number | null;
  groupAnnouncements7d: number | null;
  groupsWithAnnouncements7d: number | null;
  announcementAuthors7d: number | null;
  challengeStreakAtRiskMembers: number | null;
  challengeRestEligibleMembers: number | null;
  challengeLongStreakMembers: number | null;
  /** Batch unit 30: backup exports / profile visibility.
   *  Counts only; device backup stamps and sessions are
   *  never reported. Export counts stay null until the
   *  data-export migration is applied. */
  backupExportMembers30d: number | null;
  backupExports90d: number | null;
  backupRepeatExporters90d: number | null;
  profilesPublic: number | null;
  profilesFollowersOnly: number | null;
  profilesPrivate: number | null;
  /** Batch unit 31: weather-checkable meetups, supplies and
   *  rules announcements. Counts only; announcement bodies
   *  are matched by marker and never shown. */
  weatherCheckableUpcoming: number | null;
  weatherCheckableWithin7d: number | null;
  upcomingWithoutPlace: number | null;
  suppliesAnnouncements90d: number | null;
  communitiesWithSupplies90d: number | null;
  rulesAnnouncements90d: number | null;
  communitiesWithRules90d: number | null;
  /** Batch unit 32: team-ready challenges, board photo
   *  albums, intro-ready public profiles. Counts only;
   *  device team splits and intro text are never reported.
   *  Album counts stay null until the board photo column
   *  is applied. */
  teamReadyChallenges: number | null;
  teamReadyParticipants: number | null;
  teamReadyLargest: number | null;
  albumPhotos90d: number | null;
  albumCommunities90d: number | null;
  albumAuthors90d: number | null;
  introReadyPublicProfiles: number | null;
  introWithBioPublic: number | null;
  introWithInterestsPublic: number | null;
  /** Batch unit 33: week strip / region cards / interest
   *  digest supply. Counts only; interest names and digest
   *  contents are never reported. */
  weekStripMeetups7d: number | null;
  weekStripBusyDays7d: number | null;
  weekStripGoing7d: number | null;
  regionCardsActive: number | null;
  regionCardsLocatedUpcoming: number | null;
  regionCardsLargest: number | null;
  digestMembersWithInterests: number | null;
  digestMembers3PlusInterests: number | null;
  digestDistinctInterests: number | null;
  /** Batch unit 34: review insights / group monthly recap /
   *  challenge season supply. Counts only; review text, group
   *  names, and challenge titles are never reported. */
  reviewInsights90d: number | null;
  reviewPositive90d: number | null;
  reviewWithText90d: number | null;
  recapActiveGroupsMonth: number | null;
  recapBoardPostsMonth: number | null;
  recapNewGroupMembersMonth: number | null;
  seasonChallengesMonth: number | null;
  seasonChallengesNextMonth: number | null;
  seasonTopicsWithCohorts: number | null;
  /** Batch unit 35: annual activity / check-in window /
   *  pending join supply. Counts only; device check-in marks
   *  and report contents are never reported. */
  annualPostsYear: number | null;
  annualCheckinMembersYear: number | null;
  annualMeetupsYear: number | null;
  checkinWindowMeetups: number | null;
  checkinWindowGoing: number | null;
  checkinTodayMeetups: number | null;
  pendingJoinRequestsTotal: number | null;
  pendingJoinGroups: number | null;
  pendingJoinOver7d: number | null;
  /** Batch unit 36: today picks / category popular /
   *  weekly best supply. Counts only; recommendation inputs
   *  (interests, city, activity) are never reported. */
  todayPicksToday: number | null;
  todayPicksGoing: number | null;
  todayPicksTomorrow: number | null;
  categoryPopularCategories: number | null;
  categoryPopularGroups: number | null;
  categoryPopularMeetups: number | null;
  weeklyBestPosts7d: number | null;
  weeklyBestReactions7d: number | null;
  weeklyBestMeetups7d: number | null;
  /** Batch unit 37: change notices / welcome templates /
   *  celebration supply. Counts only; notice text, member
   *  names, and challenge titles are never reported. */
  changeNotices90d: number | null;
  changeCancels90d: number | null;
  changePostpones90d: number | null;
  welcomeAnnouncements90d: number | null;
  welcomeGroups90d: number | null;
  welcomeNewMembers7d: number | null;
  celebrationEndedChallenges: number | null;
  celebrationCompleters: number | null;
  celebrationCheckins: number | null;
  /** Batch unit 38: scheduled/draft management, comment
   *  mentions, saved-collection sharing supply. Counts
   *  only; draft and comment bodies, usernames, and
   *  collection names are never reported. */
  scheduledUpcoming: number | null;
  scheduledOverdue: number | null;
  scheduledAuthors: number | null;
  commentMentions90d: number | null;
  commentMentionAuthors90d: number | null;
  commentMentionedMembers90d: number | null;
  savedRows90d: number | null;
  savedMembers90d: number | null;
  savedPublicRows: number | null;
  /** Batch unit 40: waitlist guide / weekly board ranking /
   *  photo filter supply. Counts only; meetup titles, board
   *  bodies, member names, and check-in text are never
   *  reported. */
  waitlistFullUpcoming: number | null;
  waitlistQueuedUpcoming: number | null;
  waitlistQueuedStarting24h: number | null;
  boardWeeklyPosts7d: number | null;
  boardWeeklyAuthors7d: number | null;
  boardWeeklyGroups7d: number | null;
  photoCheckins30d: number | null;
  photoCheckinAuthors30d: number | null;
  photoCheckinsWithText30d: number | null;
  newMembers14d: number | null;
  newPublicMembers14d: number | null;
  newMembersWithInterests14d: number | null;
  emptyRecMeetupsUpcoming: number | null;
  emptyRecChallengesOpen: number | null;
  emptyRecGroupsActive: number | null;
  scheduleConflictMembers: number | null;
  scheduleConflictPairs: number | null;
  scheduleConflicts7d: number | null;
  pairMeetupsUpcoming: number | null;
  pairSharedPairsUpcoming: number | null;
  pairAttendeesUpcoming: number | null;
  handoverGroupsWithSuccessor: number | null;
  handoverGroupsHostOnly: number | null;
  handoverGroupsNoManager: number | null;
  retryEnded90d: number | null;
  retryWithNextEdition90d: number | null;
  retryCreators90d: number | null;
  trendTaggedPosts7d: number | null;
  trendRisingTags7d: number | null;
  trendTagAuthors7d: number | null;
  summaryConversations30d: number | null;
  summaryMessages30d: number | null;
  summarySenders30d: number | null;
  quietNightNotifications7d: number | null;
  quietNightMembers7d: number | null;
  quietNightSharePercent7d: number | null;
  strongProfiles: number | null;
  averageWeightedCompleteness: number | null;
  profilesMissingPhoto: number | null;
  recommendableMembers: number | null;
  recommendableWithCity: number | null;
  recommendableWithFeatured: number | null;
  hostMemberships: number | null;
  moderatorMemberships: number | null;
  pendingMemberships: number | null;
  shortsNew7d: number | null;
  shortsAuthors7d: number | null;
  shortsEngagement7d: number | null;
  searchTopics30d: number | null;
  searchTopicPosts30d: number | null;
  searchTopicAuthors30d: number | null;
  overviewGroups30d: number | null;
  overviewMeetupsUpcoming: number | null;
  overviewPosts7d: number | null;
  reviewRequests7d: number | null;
  reviewRequestUnread: number | null;
  reviewRequestMembers7d: number | null;
  reportGroups30d: number | null;
  reportBoardPosts30d: number | null;
  reportNewMembers30d: number | null;
  cheerComments7d: number | null;
  cheerAuthors7d: number | null;
  cheeredCheckins7d: number | null;
  spotlightMembersWithInterests: number | null;
  spotlightMembers3Plus: number | null;
  spotlightDistinctInterests: number | null;
  composeTaggedPosts30d: number | null;
  composeTopicAuthors30d: number | null;
  composeMultiTopicPosts30d: number | null;
  badgeAuthors5PlusPosts: number | null;
  badgeAuthors50PlusReactions: number | null;
  badgeAuthors20PlusComments: number | null;
  placeUpcomingWithPlace: number | null;
  placeDistinctUpcoming: number | null;
  placeRepeatUpcoming: number | null;
  onboardingNewMembers30d: number | null;
  onboardingGroupsWithNew30d: number | null;
  onboardingPendingApprovals: number | null;
  goalChallengesCreated30d: number | null;
  goalShortChallenges: number | null;
  goalLongChallenges: number | null;
  regionWeekMeetups7d: number | null;
  regionWeekRegions7d: number | null;
  regionWeekTodayMeetups: number | null;
  followingPosts7d: number | null;
  followingAuthors7d: number | null;
  followingPhotoPosts7d: number | null;
  collectionSaved30d: number | null;
  collectionSavedMembers30d: number | null;
  collectionSavedPhoto30d: number | null;
  weekendMeetups: number | null;
  weekendFreeMeetups: number | null;
  weekendHosts: number | null;
  hostTrustReviewedHosts: number | null;
  hostTrustProvenHosts: number | null;
  hostTrustReviews90d: number | null;
  categoryBoardPosts30d: number | null;
  categoryActiveGroups30d: number | null;
  categoryDistinct30d: number | null;
  questionBoostAnswers7d: number | null;
  questionBoostAuthors7d: number | null;
  questionBoostReactions7d: number | null;
  categoryMeetupTopicsUpcoming: number | null;
  categoryGroupTopics: number | null;
  categoryChallengeTopicsActive: number | null;
  greetingMeetupsUpcoming: number | null;
  greetingGoingMembersUpcoming: number | null;
  greetingMeetupsSoon7d: number | null;
  rankingBoardAuthors30d: number | null;
  rankingGroups3PlusAuthors30d: number | null;
  rankingBoardPosts30d: number | null;
  calendarCheckins7d: number | null;
  calendarMembers7d: number | null;
  calendarChallenges7d: number | null;
  weeklyBoostPosts7d: number | null;
  weeklyBoostAuthors7d: number | null;
  weeklyBoostReactions7d: number | null;
  newPosts24h: number | null;
  newPostAuthors24h: number | null;
  newPhotoPosts24h: number | null;
  searchMeetupsSoon7d: number | null;
  searchGroupsReal: number | null;
  searchChallengesActive: number | null;
  prepMeetupsSoon7d: number | null;
  prepGoingMembersSoon7d: number | null;
  prepMeetupsWithLocationSoon7d: number | null;
  announcementPosts30d: number | null;
  announcementGroups30d: number | null;
  announcementPinned: number | null;
  participantCheerComments7d: number | null;
  participantCheerMembers7d: number | null;
  participantCheerCheckins7d: number | null;
  cleanupMessages7d: number | null;
  cleanupMessageSenders7d: number | null;
  cleanupMessageConversations7d: number | null;
  groupNewsGroupsUpcoming: number | null;
  groupNewsMeetups7d: number | null;
  groupNewsGroupsQuiet: number | null;
  freeMeetupsUpcoming: number | null;
  freeMeetupsSoon7d: number | null;
  freeMeetupsWithSeats: number | null;
  reviewHighlights90d: number | null;
  reviewHighlightPositive90d: number | null;
  reviewEvents90d: number | null;
  popularBoardPosts30d: number | null;
  popularPhotoPosts30d: number | null;
  popularAuthors30d: number | null;
  forecastActiveChallenges: number | null;
  forecastEnding7d: number | null;
  forecastCheckinMembers7d: number | null;
  notifCategory7d: number | null;
  notifCategoryUnread7d: number | null;
  notifActionNeeded7d: number | null;
  photoCollectionPosts7d: number | null;
  photoCollectionAuthors7d: number | null;
  photoCollectionImages7d: number | null;
  weeklyChallengesStarting7d: number | null;
  weeklyChallengesEnding7d: number | null;
  weeklyChallengeParticipants: number | null;
  reviewTrustReviews90d: number | null;
  reviewTrustAttendeeMatched90d: number | null;
  reviewTrustEvents90d: number | null;
  rulesConsentAnnouncements90d: number | null;
  rulesGroups90d: number | null;
  rulesAnnouncements30d: number | null;
  followerNew7d: number | null;
  followerMutualPairs: number | null;
  followerSummaryActiveAuthors7d: number | null;
  composePhotoPosts30d: number | null;
  composeMultiPhotoPosts30d: number | null;
  composePhotoAuthors30d: number | null;
  recGroupsActive: number | null;
  recGroupsWithUpcoming: number | null;
  recGroupsOpenJoin: number | null;
  closingMeetups7d: number | null;
  closingMeetupsNearFull: number | null;
  closingMeetupsWaitlisted: number | null;
  regionMeetupsUpcoming: number | null;
  regionAttendeesUpcoming: number | null;
  regionCitiesKnown: number | null;
  groupNewMeetups7d: number | null;
  groupNewMeetupGroups7d: number | null;
  groupNewMeetupGoing: number | null;
  rankingChallengesActive: number | null;
  rankingParticipantsActive: number | null;
  rankingCheckins7d: number | null;
  commentActivity7d: number | null;
  commentAuthors7d: number | null;
  commentReplies7d: number | null;
  todoActiveChallenges: number | null;
  todoActiveParticipants: number | null;
  todoCheckinsToday: number | null;
  newGroups30d: number | null;
  newGroups7d: number | null;
  newGroupsOpenJoin: number | null;
  matchMeetupsUpcoming: number | null;
  matchPairsUpcoming: number | null;
  matchAttendeesUpcoming: number | null;
  boardTopicPosts30d: number | null;
  boardTopicGroups30d: number | null;
  boardTopicKinds30d: number | null;
  weekdayCheckins30d: number | null;
  weekdayCheckinMembers30d: number | null;
  weekdayActiveChallenges: number | null;
  savedPosts7d: number | null;
  savedMembers7d: number | null;
  savedDistinctPosts7d: number | null;
  commentHeavyPosts7d: number | null;
  commentHeavyComments7d: number | null;
  commentHeavyAuthors7d: number | null;
  regionGroupsUpcoming: number | null;
  regionKindsUpcoming: number | null;
  regionMeetupsLocatedUpcoming: number | null;
  hostOtherHostsUpcoming: number | null;
  hostOtherMeetupsUpcoming: number | null;
  hostOtherGoingUpcoming: number | null;
  anniversaryMembers30d: number | null;
  anniversaryGroups30d: number | null;
  anniversaryActiveMembers: number | null;
  participantActive7d: number | null;
  participantCheckedToday: number | null;
  participantNeverStarted: number | null;
  attendanceBoostAttended90d: number | null;
  attendanceBoostMembers90d: number | null;
  attendanceBoostRate90d: number | null;
  weekScheduleMeetups7d: number | null;
  weekScheduleMembers7d: number | null;
  weekScheduleDeadlines7d: number | null;
  popularTopicMeetupsUpcoming: number | null;
  popularTopicKindsUpcoming: number | null;
  popularTopicGoingUpcoming: number | null;
  newAttendeeGoingUpcoming: number | null;
  newAttendeeMeetupsUpcoming: number | null;
  newAttendeeMembers30d: number | null;
  opsBoostJoins30d: number | null;
  opsBoostBoardPosts30d: number | null;
  opsBoostPendingRequests: number | null;
  photoHighlightPhotos30d: number | null;
  photoHighlightMembers30d: number | null;
  photoHighlightCheered30d: number | null;
  groupChatMessages7d: number | null;
  groupChatSenders7d: number | null;
  groupChatConversations7d: number | null;
  commentHighlightComments7d: number | null;
  commentHighlightCommenters7d: number | null;
  commentHighlightReplies7d: number | null;
  todayMeetupsToday: number | null;
  todayMeetupsGoing: number | null;
  todayMeetupsFree: number | null;
  groupRegionMembersKnown: number | null;
  groupRegionKinds: number | null;
  groupRegionGroups: number | null;
  myRecordCheckins30d: number | null;
  myRecordPhoto30d: number | null;
  myRecordMembers30d: number | null;
  followingFreshPosts7d: number | null;
  followingFreshAuthors7d: number | null;
  followingFreshPhoto7d: number | null;
  weekendChallenges: number | null;
  weekendChallengeParticipants: number | null;
  weekendChallengeStarting: number | null;
  roleGoingUpcoming: number | null;
  roleManagersGoingUpcoming: number | null;
  roleWaitlistedUpcoming: number | null;
  boardGalleryPhotos30d: number | null;
  boardGalleryAuthors30d: number | null;
  boardGalleryGroups30d: number | null;
  cheerHighlightCheers7d: number | null;
  cheerHighlightAuthors7d: number | null;
  cheerHighlightCheckins7d: number | null;
  reactionPosts30d: number | null;
  reactionLikes30d: number | null;
  reactionComments30d: number | null;
  recChallengeOpen: number | null;
  recChallengeParticipants: number | null;
  recChallengeStarting7d: number | null;
  newMeetups7d: number | null;
  newMeetupGoing: number | null;
  newMeetupFree7d: number | null;
  attendeeActivityActive: number | null;
  attendeeActivityPosts30d: number | null;
  attendeeActivityComments30d: number | null;
  groupInterestMembers: number | null;
  groupInterestKinds: number | null;
  groupInterestGroups: number | null;
  participantRegionKnown: number | null;
  participantRegionKinds: number | null;
  participantRegionChallenges: number | null;
  myGroupActiveMemberships: number | null;
  myGroupManagerMemberships: number | null;
  myGroupBoardPosts30d: number | null;
  topicNewPosts7d: number | null;
  topicNewKinds7d: number | null;
  topicNewAuthors7d: number | null;
  myRegionMeetupsUpcoming: number | null;
  myRegionKindsUpcoming: number | null;
  myRegionGoingUpcoming: number | null;
  reviewAuthors90d: number | null;
  reviewAuthorReviews90d: number | null;
  reviewAuthorEvents90d: number | null;
  memberJoins30d: number | null;
  memberJoinsPrev30d: number | null;
  memberJoinGroups30d: number | null;
  checkinTime30d: number | null;
  checkinTimeMembers30d: number | null;
  checkinTimePeakShare30d: number | null;
  followingPairsActive: number | null;
  followingMembersActive: number | null;
  followingActivityPosts7d: number | null;
  monthPosts: number | null;
  monthPostAuthors: number | null;
  monthPhotoPosts: number | null;
  categoryChallengesActive: number | null;
  categoryChallengeKinds: number | null;
  categoryChallengeParticipants: number | null;
  followPickMeetupsUpcoming: number | null;
  followPickGoingUpcoming: number | null;
  followPickPairsActive: number | null;
  boardQuestions30d: number | null;
  boardQuestionGroups30d: number | null;
  boardQuestionAuthors30d: number | null;
  photoCheckinTime30d: number | null;
  photoCheckinTimeMembers30d: number | null;
  photoCheckinPeakShare30d: number | null;
  notifWeek7d: number | null;
  notifWeekUnread7d: number | null;
  notifWeekMembers7d: number | null;
  topicWeekPosts7d: number | null;
  topicWeekKinds7d: number | null;
  topicWeekRising7d: number | null;
  groupCategoryGroups: number | null;
  groupCategoryKinds: number | null;
  groupCategoryOpen: number | null;
  placeRegionMeetupsUpcoming: number | null;
  placeRegionKindsUpcoming: number | null;
  placeRegionGoingUpcoming: number | null;
  memberFollowMembershipsActive: number | null;
  memberFollowMembersActive: number | null;
  memberFollowPairsActive: number | null;
  participantInterestParticipants: number | null;
  participantInterestKnown: number | null;
  participantInterestKinds: number | null;
  messageWeek7d: number | null;
  messageWeekSenders7d: number | null;
  messageWeekConversations7d: number | null;
  reasonMeetupsUpcoming: number | null;
  reasonFreeUpcoming: number | null;
  reasonSoonUpcoming: number | null;
  groupRankGroups: number | null;
  groupRankWithUpcoming: number | null;
  groupRankUpcomingMeetups: number | null;
  regionMatchGoingUpcoming: number | null;
  regionMatchKnownCityMembers: number | null;
  regionMatchCityKinds: number | null;
  boardReviewPosts30d: number | null;
  boardReviewGroups30d: number | null;
  boardReviewAuthors30d: number | null;
  streakCheckins30d: number | null;
  streakMembers30d: number | null;
  streakLongMembers: number | null;
  myGroupMeetupActiveGroups: number | null;
  myGroupMeetupsUpcoming: number | null;
  myGroupGoingUpcoming: number | null;
  authorPosts30d: number | null;
  authorActive30d: number | null;
  authorReactions30d: number | null;
  regionRankMeetupsUpcoming: number | null;
  regionRankKindsUpcoming: number | null;
  regionRankGoingUpcoming: number | null;
  reviewTrendReviews90d: number | null;
  reviewTrendAverage90d: number | null;
  reviewTrendPositive90d: number | null;
  memberRoleActive: number | null;
  memberRoleManagers: number | null;
  memberRolePending: number | null;
  participantFollowParticipants: number | null;
  participantFollowPairs: number | null;
  participantFollowFollowingPairs: number | null;
  myInterestMembers: number | null;
  myInterestKinds: number | null;
  myInterestPosts30d: number | null;
  groupWeekMeetups7d: number | null;
  groupWeekGroups7d: number | null;
  groupWeekGoing7d: number | null;
  challengeCategoryOpen: number | null;
  challengeCategoryKinds: number | null;
  challengeCategoryParticipants: number | null;
  attendeeReviewReviews90d: number | null;
  attendeeReviewAttendees90d: number | null;
  attendeeReviewAverage90d: number | null;
  boardAuthorPosts30d: number | null;
  boardAuthorAuthors30d: number | null;
  boardAuthorGroups30d: number | null;
  checkinTextCheckins30d: number | null;
  checkinTextWithText30d: number | null;
  checkinTextAuthors30d: number | null;
  commentReactionReplies30d: number | null;
  commentReactionReplied30d: number | null;
  commentReactionRepliers30d: number | null;
  hashtagAuthorPosts30d: number | null;
  hashtagAuthorAuthors30d: number | null;
  hashtagAuthorTags30d: number | null;
  meetupTopicUpcoming: number | null;
  meetupTopicKindsUpcoming: number | null;
  meetupTopicGoingUpcoming: number | null;
  attendeeCommentComments30d: number | null;
  attendeeCommentCommenters30d: number | null;
  attendeeCommentReplies30d: number | null;
  groupRegionRankMembersKnown: number | null;
  groupRegionRankKinds: number | null;
  groupRegionRankGroups: number | null;
  checkinPhotoAuthorPhotos30d: number | null;
  checkinPhotoAuthorAuthors30d: number | null;
  checkinPhotoAuthorChallenges30d: number | null;
  savedTopicSaves: number | null;
  savedTopicMembers: number | null;
  savedTopicKinds: number | null;
  reviewTodoEvents14d: number | null;
  reviewTodoGoing14d: number | null;
  reviewTodoReviews14d: number | null;
  exploreGroupRegionGroups: number | null;
  exploreGroupRegionKinds: number | null;
  exploreGroupRegionMeetups: number | null;
  participantRankCheckins7d: number | null;
  participantRankMembers7d: number | null;
  participantRankChallenges7d: number | null;
  myTopicPosts: number | null;
  myTopicAuthors: number | null;
  myTopicKinds: number | null;
  photoAuthorPosts30d: number | null;
  photoAuthorAuthors30d: number | null;
  photoAuthorPhotos30d: number | null;
  meetupCategoryUpcoming: number | null;
  meetupCategoryKinds: number | null;
  meetupCategoryGoing: number | null;
  attendeeInterestMeetups: number | null;
  attendeeInterestAttendees: number | null;
  attendeeInterestKinds: number | null;
  groupTrendBoardPosts28d: number | null;
  groupTrendAuthors28d: number | null;
  groupTrendGroups28d: number | null;
  checkinWeekCheckins28d: number | null;
  checkinWeekMembers28d: number | null;
  checkinWeekChallenges28d: number | null;
  followerWeekNew7d: number | null;
  followerWeekMembers7d: number | null;
  followerWeekPending: number | null;
  challengeDeadlineClosing7d: number | null;
  challengeDeadlineParticipants: number | null;
  challengeDeadlineMembers: number | null;
  groupTopicGroups: number | null;
  groupTopicKinds: number | null;
  groupTopicUpcomingMeetups: number | null;
  attendeeRegionMeetups: number | null;
  attendeeRegionAttendees: number | null;
  attendeeRegionKinds: number | null;
  boardCategoryPosts28d: number | null;
  boardCategoryKinds28d: number | null;
  boardCategoryGroups28d: number | null;
  participantRegionParticipants: number | null;
  participantRegionRankKnown: number | null;
  participantRegionRankKinds: number | null;
  myMeetupWeekGoing7d: number | null;
  myMeetupWeekMembers7d: number | null;
  myMeetupWeekWaitlisted7d: number | null;
  commentAuthorComments30d: number | null;
  commentAuthorAuthors30d: number | null;
  commentAuthorPosts30d: number | null;
  meetupRegionTrendNext28d: number | null;
  meetupRegionTrendFollowing28d: number | null;
  meetupRegionTrendKinds56d: number | null;
  reviewRegionReviews90d: number | null;
  reviewRegionKnownAuthors90d: number | null;
  reviewRegionKinds90d: number | null;
  groupInterestRankMembers: number | null;
  groupInterestRankKinds: number | null;
  groupInterestRankGroups: number | null;
  checkinPhotoTrend28d: number | null;
  checkinPhotoTrendPrior28d: number | null;
  checkinPhotoTrendAuthors28d: number | null;
  myCommentWeekComments7d: number | null;
  myCommentWeekMembers7d: number | null;
  myCommentWeekPosts7d: number | null;
  groupActivityWeekGroups: number | null;
  groupActivityWeekMeetups: number | null;
  groupActivityWeekGoing: number | null;
  challengeRegionKnown: number | null;
  challengeRegionKinds: number | null;
  challengeRegionChallenges: number | null;
  attendeeFollowPairsActive: number | null;
  attendeeFollowMembersActive: number | null;
  attendeeFollowMeetupsUpcoming: number | null;
  boardHashtagPosts30d: number | null;
  boardHashtagTags30d: number | null;
  boardHashtagAuthors30d: number | null;
  participantInterestMembers: number | null;
  participantInterestRankKinds: number | null;
  participantInterestChallenges: number | null;
  notifMonth30d: number | null;
  notifMonthUnread30d: number | null;
  notifMonthMembers30d: number | null;
  topicAuthorPosts30d: number | null;
  topicAuthorAuthors30d: number | null;
  topicAuthorKinds30d: number | null;
  meetupCategoryTrendNext28d: number | null;
  meetupCategoryTrendFollowing28d: number | null;
  meetupCategoryTrendKinds56d: number | null;
  reviewAuthorRankReviews90d: number | null;
  reviewAuthorRankAuthors90d: number | null;
  reviewAuthorRankEvents90d: number | null;
  memberFollowSummaryMembers: number | null;
  memberFollowSummaryPairs: number | null;
  memberFollowSummaryGroups: number | null;
  checkinTextTrend28d: number | null;
  checkinTextTrendPrior28d: number | null;
  checkinTextTrendAuthors28d: number | null;
  myPostMonthPosts: number | null;
  myPostMonthAuthors: number | null;
  myPostMonthReactions: number | null;
  interestWeekPosts7d: number | null;
  interestWeekAuthors7d: number | null;
  interestWeekKinds7d: number | null;
  groupTopicTrendGroups: number | null;
  groupTopicTrendNext28d: number | null;
  groupTopicTrendFollowing28d: number | null;
  attendeeInterestTrendRecent7d: number | null;
  attendeeInterestTrendEarlier: number | null;
  attendeeInterestTrendKinds: number | null;
  boardPhotoTrend28d: number | null;
  boardPhotoTrendPrior28d: number | null;
  boardPhotoTrendAuthors28d: number | null;
  participantFollowSummaryMembers: number | null;
  participantFollowSummaryPairs: number | null;
  participantFollowSummaryChallenges: number | null;
  myMeetupMonthGoing: number | null;
  myMeetupMonthWaitlisted: number | null;
  myMeetupMonthHosts: number | null;
  photoTopicPosts30d: number | null;
  photoTopicAuthors30d: number | null;
  photoTopicKinds30d: number | null;
  challengeCategoryTrendActive: number | null;
  challengeCategoryTrendNext28d: number | null;
  challengeCategoryTrendKinds: number | null;
  meetupReviewTrend28d: number | null;
  meetupReviewTrendPrior28d: number | null;
  meetupReviewTrendAuthors28d: number | null;
  memberRegionRankKnown: number | null;
  memberRegionRankKinds: number | null;
  memberRegionRankGroups: number | null;
  cheerTrend28d: number | null;
  cheerTrendPrior28d: number | null;
  cheerTrendAuthors28d: number | null;
  myChallengeMonthCheckins: number | null;
  myChallengeMonthMembers: number | null;
  myChallengeMonthChallenges: number | null;
  homeMyMeetupMonthGoing: number | null;
  homeMyMeetupMonthWaitlisted: number | null;
  homeMyMeetupMonthEvents: number | null;
  regionCategoryRankMeetups: number | null;
  regionCategoryRankPairs: number | null;
  regionCategoryRankRegions: number | null;
  attendeeRegionTrendRecent7d: number | null;
  attendeeRegionTrendEarlier: number | null;
  attendeeRegionTrendKinds: number | null;
  boardAuthorTrendPosts28d: number | null;
  boardAuthorTrendPrior28d: number | null;
  boardAuthorTrendAuthors28d: number | null;
  participantRegionTrendCheckins7d: number | null;
  participantRegionTrendPrior7d: number | null;
  participantRegionTrendKinds: number | null;
  myGroupMonthMeetups: number | null;
  myGroupMonthBoardPosts: number | null;
  myGroupMonthActiveGroups: number | null;
  commentTopicComments30d: number | null;
  commentTopicPosts30d: number | null;
  commentTopicKinds30d: number | null;
  groupRegionTrendGroups: number | null;
  groupRegionTrendNext28d: number | null;
  groupRegionTrendFollowing28d: number | null;
  reviewRegionTrend28d: number | null;
  reviewRegionTrendPrior28d: number | null;
  reviewRegionTrendKinds: number | null;
  memberInterestTrendRecent28d: number | null;
  memberInterestTrendEarlier: number | null;
  memberInterestTrendKinds: number | null;
  participantInterestTrendCheckins7d: number | null;
  participantInterestTrendPrior7d: number | null;
  participantInterestTrendKinds: number | null;
  myCommentMonthComments: number | null;
  myCommentMonthMembers: number | null;
  myCommentMonthPosts: number | null;
  homeChallengeMonthChallenges: number | null;
  homeChallengeMonthMembers: number | null;
  homeChallengeMonthCheckins: number | null;
  meetupTopicTrendNext28d: number | null;
  meetupTopicTrendFollowing28d: number | null;
  meetupTopicTrendKinds: number | null;
  participantFollowTrendLinks28d: number | null;
  participantFollowTrendPrior28d: number | null;
  participantFollowTrendChallenges: number | null;
  myFollowerMonthNew: number | null;
  myFollowerMonthMembers: number | null;
  myFollowerMonthPending: number | null;
  hashtagAuthorRankPairs30d: number | null;
  hashtagAuthorRankPosts30d: number | null;
  hashtagAuthorRankAuthors30d: number | null;
  challengeRegionTrendJoins28d: number | null;
  challengeRegionTrendPrior28d: number | null;
  challengeRegionTrendKinds28d: number | null;
  attendeeFollowTrendLinks28d: number | null;
  attendeeFollowTrendPrior28d: number | null;
  attendeeFollowTrendMeetups28d: number | null;
  memberRegionTrendJoins28d: number | null;
  memberRegionTrendPrior28d: number | null;
  memberRegionTrendKinds28d: number | null;
  checkinWeeklyRankCheckins7d: number | null;
  checkinWeeklyRankPrior7d: number | null;
  checkinWeeklyRankMembers7d: number | null;
  notificationWeeklyTrend28d: number | null;
  notificationWeeklyTrendPrior28d: number | null;
  notificationWeeklyTrendUnread28d: number | null;
  homeGroupMonthMeetups: number | null;
  homeGroupMonthGroups: number | null;
  homeGroupMonthGoing: number | null;
  groupTopicRegionPairs: number | null;
  groupTopicRegionGroups: number | null;
  groupTopicRegionMeetups: number | null;
  reviewFollowReviews90d: number | null;
  reviewFollowAuthors90d: number | null;
  reviewFollowPairs90d: number | null;
  boardCategoryRankPosts30d: number | null;
  boardCategoryRankAuthors30d: number | null;
  boardCategoryRankGroups30d: number | null;
  participantRegionRankTrendCheckins28d: number | null;
  participantRegionRankTrendPrior28d: number | null;
  participantRegionRankTrendKinds28d: number | null;
  messageMonthConversations: number | null;
  messageMonthMessages: number | null;
  messageMonthSenders: number | null;
  topicCommentRankComments14d: number | null;
  topicCommentRankPosts14d: number | null;
  topicCommentRankKinds14d: number | null;
  categoryRegionTrendNext28d: number | null;
  categoryRegionTrendFollowing28d: number | null;
  categoryRegionTrendPairs56d: number | null;
  attendeeInterestRankTrendRecent14d: number | null;
  attendeeInterestRankTrendEarlier: number | null;
  attendeeInterestRankTrendKinds: number | null;
  memberFollowTrendLinks28d: number | null;
  memberFollowTrendPrior28d: number | null;
  memberFollowTrendGroups: number | null;
  cheerRankCheers28d: number | null;
  cheerRankPrior28d: number | null;
  cheerRankAuthors28d: number | null;
  myPostWeeklyTrendPosts28d: number | null;
  myPostWeeklyTrendPrior28d: number | null;
  myPostWeeklyTrendAuthors28d: number | null;
  interestMonthPosts: number | null;
  interestMonthAuthors: number | null;
  interestMonthKinds: number | null;
  challengeCategoryRegionJoins28d: number | null;
  challengeCategoryRegionPrior28d: number | null;
  challengeCategoryRegionPairs28d: number | null;
  reviewInterestReviews90d: number | null;
  reviewInterestAuthors90d: number | null;
  reviewInterestKinds90d: number | null;
  boardHashtagTrend28d: number | null;
  boardHashtagTrendPrior28d: number | null;
  boardHashtagTrendTags28d: number | null;
  participantInterestRankTrendCheckins14d: number | null;
  participantInterestRankTrendPrior14d: number | null;
  participantInterestRankTrendKinds: number | null;
  myMeetupWeeklyTrendGoing28d: number | null;
  myMeetupWeeklyTrendPrior28d: number | null;
  myMeetupWeeklyTrendMembers28d: number | null;
  photoHashtagPosts30d: number | null;
  photoHashtagAuthors30d: number | null;
  photoHashtagTags30d: number | null;
  groupTopicRegionTrendNext28d: number | null;
  groupTopicRegionTrendFollowing28d: number | null;
  groupTopicRegionTrendPairs56d: number | null;
  attendeeRegionRankTrendRecent14d: number | null;
  attendeeRegionRankTrendEarlier: number | null;
  attendeeRegionRankTrendKinds: number | null;
  memberInterestRankTrendRecent28d: number | null;
  memberInterestRankTrendEarlier: number | null;
  memberInterestRankTrendKinds: number | null;
  checkinPhotoRankPhotos28d: number | null;
  checkinPhotoRankPrior28d: number | null;
  checkinPhotoRankAuthors28d: number | null;
  myCommentWeeklyTrendComments28d: number | null;
  myCommentWeeklyTrendPrior28d: number | null;
  myCommentWeeklyTrendMembers28d: number | null;
  fwNew7d: number | null;
  fwPrior7d: number | null;
  fwMembers7d: number | null;
  mtrMeetups28d: number | null;
  mtrPairs28d: number | null;
  mtrGoing28d: number | null;
  rrrRecent28d: number | null;
  rrrPrior28d: number | null;
  rrrKinds: number | null;
  barPosts28d: number | null;
  barPrior28d: number | null;
  barAuthors28d: number | null;
  pfrPairsActive: number | null;
  pfrMembersActive: number | null;
  pfrChallengesActive: number | null;
  mcwCheckins28d: number | null;
  mcwPrior28d: number | null;
  mcwMembers28d: number | null;
  chComments30d: number | null;
  chPosts30d: number | null;
  chTags30d: number | null;
  ctrCheckins28d: number | null;
  ctrPrior28d: number | null;
  ctrPairs28d: number | null;
  afrPairsActive: number | null;
  afrMembersActive: number | null;
  afrMeetupsUpcoming: number | null;
  mrrRecent28d: number | null;
  mrrEarlier: number | null;
  mrrKinds: number | null;
  mgwMeetups28d: number | null;
  mgwBoardPosts28d: number | null;
  mgwActiveGroups28d: number | null;
  hnNotifications7d: number | null;
  hnPrior7d: number | null;
  hnMembers7d: number | null;
  gtrtNext28d: number | null;
  gtrtFollowing28d: number | null;
  gtrtPairs56d: number | null;
  rirtReviews28d: number | null;
  rirtPrior28d: number | null;
  rirtKinds28d: number | null;
  bcrtPosts28d: number | null;
  bcrtPrior28d: number | null;
  bcrtGroups28d: number | null;
  crrtCheers14d: number | null;
  crrtPrior14d: number | null;
  crrtMembers14d: number | null;
  nwrKinds7d: number | null;
  nwrUnread7d: number | null;
  nwrActors7d: number | null;
  hcrComments14d: number | null;
  hcrPrior14d: number | null;
  hcrTags14d: number | null;
  mtrtNext28d: number | null;
  mtrtFollowing28d: number | null;
  mtrtPairs56d: number | null;
  aifsAttendeesUpcoming: number | null;
  aifsKindsUpcoming: number | null;
  aifsPairsUpcoming: number | null;
  mifsMembersActive: number | null;
  mifsKindsActive: number | null;
  mifsPairsActive: number | null;
  prfsParticipants: number | null;
  prfsCityKinds: number | null;
  prfsPairs: number | null;
  mwtConversations28d: number | null;
  mwtPrior28d: number | null;
  mwtMembers28d: number | null;
  hmConversations7d: number | null;
  hmPrior7d: number | null;
  hmMembers7d: number | null;
  ctrtCheckins14d: number | null;
  ctrtPrior14d: number | null;
  ctrtPairs28d: number | null;
  pifsParticipants: number | null;
  pifsKinds: number | null;
  pifsPairs: number | null;
  fwtNew28d: number | null;
  fwtPrior28d: number | null;
  fwtMembers28d: number | null;
  thsPosts30d: number | null;
  thsPairs30d: number | null;
  thsAuthors30d: number | null;
  gtrfsGroups: number | null;
  gtrfsPairs: number | null;
  gtrfsMeetups28d: number | null;
  arfsAttendeesUpcoming: number | null;
  arfsCityKindsUpcoming: number | null;
  arfsPairsUpcoming: number | null;
  mrfsMembersActive: number | null;
  mrfsCityKindsActive: number | null;
  mrfsPairsActive: number | null;
  cprtPhoto14d: number | null;
  cprtPrior14d: number | null;
  cprtAuthors14d: number | null;
  mphsPosts90d: number | null;
  mphsTags90d: number | null;
  mphsAuthors90d: number | null;
  hpwPosts7d: number | null;
  hpwPrior7d: number | null;
  hpwAuthors7d: number | null;
  mtrfsMeetups28d: number | null;
  mtrfsPairs28d: number | null;
  mtrfsGoing28d: number | null;
  rrfsReviews90d: number | null;
  rrfsKinds90d: number | null;
  rrfsPairs90d: number | null;
  bhrtPosts14d: number | null;
  bhrtPrior14d: number | null;
  bhrtTags14d: number | null;
  prrfCheckins14d: number | null;
  prrfPrior14d: number | null;
  prrfKinds14d: number | null;
  mchsComments90d: number | null;
  mchsTags90d: number | null;
  mchsAuthors90d: number | null;
  pthsPosts30d: number | null;
  pthsPairs30d: number | null;
  pthsAuthors30d: number | null;
  ctrfsCheckins28d: number | null;
  ctrfsPairs28d: number | null;
  ctrfsMembers28d: number | null;
  airsAttendeesUpcoming: number | null;
  airsPairsUpcoming: number | null;
  airsFollowPairsUpcoming: number | null;
  mirsMembersActive: number | null;
  mirsPairsActive: number | null;
  mirsFollowPairsActive: number | null;
  pirsParticipantsActive: number | null;
  pirsPairsActive: number | null;
  pirsFollowPairsActive: number | null;
  mmhsMeetups90d: number | null;
  mmhsTags90d: number | null;
  mmhsMembers90d: number | null;
  hcwComments7d: number | null;
  hcwPrior7d: number | null;
  hcwMembers7d: number | null;
  gtriGroups: number | null;
  gtriTriples: number | null;
  gtriMeetups28d: number | null;
  rirsReviews90d: number | null;
  rirsPairs90d: number | null;
  rirsAuthors90d: number | null;
  bchsPosts30d: number | null;
  bchsPairs30d: number | null;
  bchsAuthors30d: number | null;
  ccpsCheers28d: number | null;
  ccpsPhotoCheered28d: number | null;
  ccpsAuthors28d: number | null;
  mchhsChallenges90d: number | null;
  mchhsTags90d: number | null;
  mchhsMembers90d: number | null;
  cthsComments30d: number | null;
  cthsPairs30d: number | null;
  cthsAuthors30d: number | null;
  mtriMeetups28d: number | null;
  mtriTriples28d: number | null;
  mtriAttendees28d: number | null;
  airfsMembers: number | null;
  airfsPairs: number | null;
  airfsFollowPairs: number | null;
  mirfsMembers: number | null;
  mirfsPairs: number | null;
  mirfsFollowPairs: number | null;
  pirfsMembers: number | null;
  pirfsPairs: number | null;
  pirfsFollowPairs: number | null;
  mghsGroups: number | null;
  mghsTags: number | null;
  mghsMembers: number | null;
  hmhtwMeetups7d: number | null;
  hmhtwTags7d: number | null;
  hmhtwAttendees7d: number | null;
  ctriCheckins28d: number | null;
  ctriTriples28d: number | null;
  ctriParticipants28d: number | null;
  rirfAuthors90d: number | null;
  rirfPairs90d: number | null;
  rirfFollowPairs90d: number | null;
  bchtPosts14d: number | null;
  bchtPairs14d: number | null;
  bchtAuthors14d: number | null;
  ccptCheers14d: number | null;
  ccptPhotoCheers14d: number | null;
  ccptCheckins14d: number | null;
  mnhsNotifications90d: number | null;
  mnhsTags90d: number | null;
  mnhsUnread90d: number | null;
  fhtrPosts14d: number | null;
  fhtrPairs14d: number | null;
  fhtrAuthors14d: number | null;
  gtrifGroups: number | null;
  gtrifTriples: number | null;
  gtrifFollowPairs: number | null;
  airrAttendees14d: number | null;
  airrPairs14d: number | null;
  airrPrior14d: number | null;
  mirrMembers28d: number | null;
  mirrPairs28d: number | null;
  mirrPrior28d: number | null;
  pirrParticipants14d: number | null;
  pirrPairs14d: number | null;
  pirrPrior14d: number | null;
  mmshsMessages90d: number | null;
  mmshsConversations90d: number | null;
  mmshsSenders90d: number | null;
  hchtwChallenges7d: number | null;
  hchtwTags7d: number | null;
  hchtwMembers7d: number | null;
  mtrifMeetups28d: number | null;
  mtrifTriples28d: number | null;
  mtrifFollowPairs28d: number | null;
  rirrAuthors28d: number | null;
  rirrPairs28d: number | null;
  rirrPrior28d: number | null;
  bchrPosts14d: number | null;
  bchrPairs14d: number | null;
  bchrAuthors14d: number | null;
  ccprCheers14d: number | null;
  ccprPhotoCheers14d: number | null;
  ccprMembers14d: number | null;
  mfhsPosts90d: number | null;
  mfhsTags90d: number | null;
  mfhsFollowers90d: number | null;
  b99Errors24h: number | null;
  b99Errors7d: number | null;
  b99ErrorKinds: number | null;
  b99OpenReports: number | null;
  b99Blocks: number | null;
  b99ActiveSanctions: number | null;
  b99Audit7d: number | null;
  b99AuditActions: number | null;
  b99AuditAdmins: number | null;
  b99QueueTargets: number | null;
  b99QueueRepeat: number | null;
  b99QueueOldestDays: number | null;
  b99SanctionMembers: number | null;
  b99SanctionRepeat: number | null;
  b99SanctionExpiring7d: number | null;
  b99TablesReadable: number | null;
  b99TablesKnown: number | null;
  b99MasterReadable: number | null;
  b100ErrTrend14d: number | null;
  b100ErrTrendPrior14d: number | null;
  b100ErrTrendServer14d: number | null;
  b100ReportTrend14d: number | null;
  b100ReportTrendPrior14d: number | null;
  b100ReportTrendOpen14d: number | null;
  b100Expiry24h: number | null;
  b100Expiry7d: number | null;
  b100ExpiryExpired: number | null;
  b100AuditExportTotal: number | null;
  b100AuditExport30d: number | null;
  b100AuditExportActions: number | null;
  b101ErrorExportTotal: number | null;
  b101ErrorExport7d: number | null;
  b101ErrorExportKinds: number | null;
  b101BlocksTotal: number | null;
  b101BlocksMutual: number | null;
  b101Blocks7d: number | null;
  b101HandlingMeasured: number | null;
  b101HandlingMedianHours: number | null;
  b101HandlingOpenOver24h: number | null;
  b101SanctionTrend28d: number | null;
  b101SanctionTrendPrior28d: number | null;
  b101SanctionTrendMembers28d: number | null;
  b101AuditTrend14d: number | null;
  b101AuditTrendPrior14d: number | null;
  b101AuditTrendAdmins14d: number | null;
  b101DailyErrorsToday: number | null;
  b101DailyReportsToday: number | null;
  b101DailyAttention: number | null;
  b102ErrorRoutesTotal: number | null;
  b102ErrorRoutesKinds: number | null;
  b102ErrorRoutesTopShare: number | null;
  b102RepeatMembers: number | null;
  b102Repeat3: number | null;
  b102RepeatMax: number | null;
  b102ReasonTrend14d: number | null;
  b102ReasonTrendPrior14d: number | null;
  b102ReasonTrendKinds: number | null;
  b102RevokeTotal: number | null;
  b102Revoke7d: number | null;
  b102RevokeExpiredOpen: number | null;
  b102AuditAdmins: number | null;
  b102AuditActive14d: number | null;
  b102AuditTopShare14d: number | null;
  b102WeeklyErrors: number | null;
  b102WeeklyReports: number | null;
  b102WeeklyAttention: number | null;
  b103ErrVerTotal: number | null;
  b103ErrVerKinds: number | null;
  b103ErrVerTopShare: number | null;
  b103BlockTrend14d: number | null;
  b103BlockTrendPrior14d: number | null;
  b103BlockTrendMutual: number | null;
  b103TargetTrend14d: number | null;
  b103TargetTrendPrior14d: number | null;
  b103TargetTrendKinds: number | null;
  b103DurationTotal: number | null;
  b103DurationPermanent: number | null;
  b103DurationMedianDays: number | null;
  b103AuditActionTotal: number | null;
  b103AuditActionKinds: number | null;
  b103AuditActionTopShare: number | null;
  b103MonthlyErrors: number | null;
  b103MonthlyReports: number | null;
  b103MonthlyAttention: number | null;
  b104ErrKindTotal: number | null;
  b104ErrKindKinds: number | null;
  b104ErrKindTopShare: number | null;
  b104ReporterTotal: number | null;
  b104ReporterReporters: number | null;
  b104ReporterRepeat3: number | null;
  b104HandlingOpen: number | null;
  b104HandlingHandledShare: number | null;
  b104HandlingOldestOpenDays: number | null;
  b104SanctionMembers: number | null;
  b104SanctionRepeat: number | null;
  b104SanctionTopShare: number | null;
  b104AuditTargetTotal: number | null;
  b104AuditTargetKinds: number | null;
  b104AuditTargetTopShare: number | null;
  b104QuarterErrors: number | null;
  b104QuarterReports: number | null;
  b104QuarterAttention: number | null;
  b105ErrHourTotal: number | null;
  b105ErrHourPeakHour: number | null;
  b105ErrHourPeakShare: number | null;
  b105BlockedMembers: number | null;
  b105BlockedRepeat3: number | null;
  b105BlockedTopShare: number | null;
  b105ReportWeekdayTotal: number | null;
  b105ReportWeekendShare: number | null;
  b105ReportPeakCount: number | null;
  b105SanctionWeekdayTotal: number | null;
  b105SanctionWeekendShare: number | null;
  b105SanctionPeakCount: number | null;
  b105AuditWeekdayTotal: number | null;
  b105AuditWeekendShare: number | null;
  b105AuditPeakCount: number | null;
  b105YearErrors: number | null;
  b105YearReports: number | null;
  b105YearAttention: number | null;
  b106ErrWeekdayTotal: number | null;
  b106ErrWeekendShare: number | null;
  b106ErrPeakCount: number | null;
  b106MutualPairs: number | null;
  b106MutualMembers: number | null;
  b106MutualShare: number | null;
  b106ReportHourTotal: number | null;
  b106ReportPeakHour: number | null;
  b106ReportPeakShare: number | null;
  b106SanctionHourTotal: number | null;
  b106SanctionPeakHour: number | null;
  b106SanctionPeakShare: number | null;
  b106AuditHourTotal: number | null;
  b106AuditPeakHour: number | null;
  b106AuditPeakShare: number | null;
  b106OverallErrors: number | null;
  b106OverallReports: number | null;
  b106OverallAttention: number | null;
  b107ErrServerShare14: number | null;
  b107ErrServerSharePrior: number | null;
  b107ErrServer14: number | null;
  b107BlockTotal: number | null;
  b107BlockMutualPairs: number | null;
  b107BlockStale90: number | null;
  b107RepRepeatTargets: number | null;
  b107RepRepeatShare: number | null;
  b107RepRepeat14: number | null;
  b107SanRepeatMembers: number | null;
  b107SanRepeatShare: number | null;
  b107SanRepeatActive: number | null;
  b107AudRepeatTargets: number | null;
  b107AudRepeatShare: number | null;
  b107AudRepeat14: number | null;
  b108ErrRouteRecent: number | null;
  b108ErrRouteRising: number | null;
  b108ErrRouteFresh: number | null;
  b108BlockStale90: number | null;
  b108BlockStale365: number | null;
  b108BlockStaleShare: number | null;
  b108RepReasonKinds: number | null;
  b108RepHandledShare: number | null;
  b108RepOldOpen: number | null;
  b108SanReasonKinds: number | null;
  b108SanReasonOtherShare: number | null;
  b108SanNoReason: number | null;
  b108AudGroupKinds: number | null;
  b108AudGroupRecent: number | null;
  b108AudGroupPrior: number | null;
  b108OpsAttention: number | null;
  b108OpsUnknown: number | null;
  b108OpsKnown: number | null;
  b109ErrFreshRoutes: number | null;
  b109ErrFreshErrors: number | null;
  b109ErrFreshShare: number | null;
  b109BlockAgeRecentShare: number | null;
  b109BlockAgeMedianDays: number | null;
  b109BlockAgeOlder: number | null;
  b109RepOldQueue: number | null;
  b109RepOldQueue30: number | null;
  b109RepOldestOpenDays: number | null;
  b109SanExpiry7d: number | null;
  b109SanExpiry30d: number | null;
  b109SanExpired7d: number | null;
  b109AudNoTarget: number | null;
  b109AudNoTargetShare: number | null;
  b109AudNoTargetRecent: number | null;
  b109OpsRising: number | null;
  b109OpsUnknown: number | null;
  b109OpsKnown: number | null;
  b110ErrGoneRoutes: number | null;
  b110ErrGonePrior: number | null;
  b110ErrGoneShare: number | null;
  b110BlockMedianDays: number | null;
  b110BlockRecentMedianDays: number | null;
  b110BlockRecentShare: number | null;
  b110RepReviewing: number | null;
  b110RepReviewingOld7: number | null;
  b110RepReviewingShare: number | null;
  b110OpsTopRecent: number | null;
  b110OpsTotalRecent: number | null;
  b110OpsRankUnknown: number | null;
  b110ErrRecurringRoutes: number | null;
  b110ErrRecurringRecent: number | null;
  b110ErrRecurringShare: number | null;
  b110BlockNew7: number | null;
  b110BlockNew14: number | null;
  b110BlockNewMutual: number | null;
  b110RepDismissed: number | null;
  b110RepDismissedShare: number | null;
  b110RepDismissedRecent: number | null;
  b110SanRevoked: number | null;
  b110SanRevokedShare: number | null;
  b110SanRevokedRecent: number | null;
  b110AudAdmins: number | null;
  b110AudActiveAdmins: number | null;
  b110AudRisingAdmins: number | null;
  b110OpsRising: number | null;
  b110OpsFalling: number | null;
  b110OpsNetDelta: number | null;
  b111ErrRouteTopShare: number | null;
  b111ErrRouteTop3Share: number | null;
  b111ErrRoutes: number | null;
  b111BlockMemberTopShare: number | null;
  b111BlockMemberTop3Share: number | null;
  b111BlockedMembers: number | null;
  b111RepResolved: number | null;
  b111RepResolvedShare: number | null;
  b111RepResolvedRecent: number | null;
  b111SanActive: number | null;
  b111SanActiveMembers: number | null;
  b111SanActivePermanent: number | null;
  b111AudActionTopShare: number | null;
  b111AudActionTop3Share: number | null;
  b111AudActions: number | null;
  b111OpsTopShare: number | null;
  b111OpsTop3Share: number | null;
  b111OpsUnknown: number | null;
  b111ErrKindTopShare: number | null;
  b111ErrKindTop3Share: number | null;
  b111ErrKinds: number | null;
  b111BlockMutualShare: number | null;
  b111BlockMutualRows: number | null;
  b111BlockMutualMembers: number | null;
  b111RepReasonTopShare: number | null;
  b111RepReasonTop3Share: number | null;
  b111RepReasons: number | null;
  b111SanDurationTopShare: number | null;
  b111SanDurationTop3Share: number | null;
  b111SanPermanent: number | null;
  b111AudTargetTopShare: number | null;
  b111AudTargetTop3Share: number | null;
  b111AudTargets: number | null;
  b111OverallAverageTopShare: number | null;
  b111OverallHighestShare: number | null;
  b111OverallUnknown: number | null;
  b112ErrDispEffectiveX10: number | null;
  b112ErrDispSingletonShare: number | null;
  b112ErrDispGroups: number | null;
  b112BlockDispEffectiveX10: number | null;
  b112BlockDispSingletonShare: number | null;
  b112BlockDispGroups: number | null;
  b112RepDispEffectiveX10: number | null;
  b112RepDispSingletonShare: number | null;
  b112RepDispGroups: number | null;
  b112SanDispEffectiveX10: number | null;
  b112SanDispSingletonShare: number | null;
  b112SanDispGroups: number | null;
  b112AudDispEffectiveX10: number | null;
  b112AudDispSingletonShare: number | null;
  b112AudDispGroups: number | null;
  b112OpsDispEffectiveX10: number | null;
  b112OpsDispSingletonShare: number | null;
  b112OpsDispUnknown: number | null;
  b112ErrRouteDiversityShare: number | null;
  b112ErrRouteDistinct: number | null;
  b112ErrRouteRepeat3: number | null;
  b112BlockMemberDiversityShare: number | null;
  b112BlockMemberDistinct: number | null;
  b112BlockMemberRepeat: number | null;
  b112RepTargetDiversityShare: number | null;
  b112RepTargetDistinct: number | null;
  b112RepTargetRepeat: number | null;
  b112SanMemberDiversityShare: number | null;
  b112SanMemberDistinct: number | null;
  b112SanMemberRepeat: number | null;
  b112AudAdminDiversityShare: number | null;
  b112AudAdminDistinct: number | null;
  b112AudAdminRepeat: number | null;
  b112OverallAverageShare: number | null;
  b112OverallHighestShare: number | null;
  b112OverallUnknown: number | null;
  b113ErrBalanceScore: number | null;
  b113ErrBalanceGroups: number | null;
  b113ErrBalanceTopShare: number | null;
  b113BlockBalanceScore: number | null;
  b113BlockBalanceGroups: number | null;
  b113BlockBalanceTopShare: number | null;
  b113RepBalanceScore: number | null;
  b113RepBalanceGroups: number | null;
  b113RepBalanceTopShare: number | null;
  b113SanBalanceScore: number | null;
  b113SanBalanceGroups: number | null;
  b113SanBalanceTopShare: number | null;
  b113AudBalanceScore: number | null;
  b113AudBalanceGroups: number | null;
  b113AudBalanceTopShare: number | null;
  b113OpsBalanceScore: number | null;
  b113OpsBalanceTopShare: number | null;
  b113OpsBalanceUnknown: number | null;
  b113ErrTrendRecentScore: number | null;
  b113ErrTrendPriorScore: number | null;
  b113ErrTrendDelta: number | null;
  b113BlockTrendRecentScore: number | null;
  b113BlockTrendPriorScore: number | null;
  b113BlockTrendDelta: number | null;
  b113RepTrendRecentScore: number | null;
  b113RepTrendPriorScore: number | null;
  b113RepTrendDelta: number | null;
  b113SanTrendRecentScore: number | null;
  b113SanTrendPriorScore: number | null;
  b113SanTrendDelta: number | null;
  b113AudTrendRecentScore: number | null;
  b113AudTrendPriorScore: number | null;
  b113AudTrendDelta: number | null;
  b113OverallAverageScore: number | null;
  b113OverallHighestScore: number | null;
  b113OverallUnknown: number | null;
  b114MasterReady: number | null;
  b114MasterBlocked: number | null;
  b114MasterPercent: number | null;
  b114ErrTotal: number | null;
  b114ErrLast7d: number | null;
  b114ErrAccumulating: number | null;
  b114GateDone: number | null;
  b114GatePending: number | null;
  b114GatePercent: number | null;
  b114RealKnown: number | null;
  b114RealUnknown: number | null;
  b114RealRows: number | null;
  b114PushDone: number | null;
  b114PushSubs: number | null;
  b114PushVapid: number | null;
  b114SchedDue: number | null;
  b114SchedUpcoming: number | null;
  b114SchedTotal: number | null;
  b115GateDone: number | null;
  b115GatePending: number | null;
  b115GatePercent: number | null;
  b115MasterReady: number | null;
  b115MasterBlocked: number | null;
  b115MasterPercent: number | null;
  b115ErrLast24h: number | null;
  b115ErrLast7d: number | null;
  b115ErrAlert: number | null;
  b115RealKnown: number | null;
  b115RealUnknown: number | null;
  b115RealRows: number | null;
  b115PushDone: number | null;
  b115PushSubs: number | null;
  b115PushVapid: number | null;
  b115SchedDue: number | null;
  b115SchedUpcoming: number | null;
  b115SchedTotal: number | null;
  b116InviteDone: number | null;
  b116Referrals: number | null;
  b116SeedTotal: number | null;
  b116SeedGroups: number | null;
  b116SeedMeetups: number | null;
  b116SupportOpen: number | null;
  b116SupportTotal: number | null;
  b116SlaPending: number | null;
  b116SlaBreached: number | null;
  b116SlaOldest: number | null;
  b116SanctionActive: number | null;
  b116SanctionTotal: number | null;
  b116BackupReadable: number | null;
  b116BackupDone: number | null;
  b116LaunchDone: number | null;
  b116LaunchTotal: number | null;
  b116GatesRemaining: number | null;
  b116Placeholders: number | null;
  b117DailyDone: number | null;
  b117Errors24h: number | null;
  b117PendingReports: number | null;
  b117Members7d: number | null;
  b117Posts7d: number | null;
  b117Activity7d: number | null;
  b117Exports: number | null;
  b117Exports30d: number | null;
  b117OnboardDone: number | null;
  b117OnboardPercent: number | null;
  b117MeetupsUpcoming: number | null;
  b117RsvpsGoing: number | null;
  b117PostWeekShare: number | null;
  b117Referrals30d: number | null;
  b117InviteShare: number | null;
  b117FirstWeekDone: number | null;
  b117SpamDone: number | null;
  b117ModerationDone: number | null;
  b118HandbookDone: number | null;
  b118NeedsNotice: number | null;
  b118Support30d: number | null;
  b118OpenShare: number | null;
  b118SeedTotal: number | null;
  b118SeedShare: number | null;
  b118GroupsTotal: number | null;
  b118Meetups30d: number | null;
  b118ChallengesTotal: number | null;
  b118Challenges30d: number | null;
  b118CategoryRecentShare: number | null;
  b118HostDone: number | null;
  b118Placeholders: number | null;
  b118RulesDone: number | null;
  b118Blocks: number | null;
  b118SafetyDone: number | null;
  b118GatesRemaining: number | null;
  b118CommsDone: number | null;
  b119HandoverDone: number | null;
  b119AuditRows: number | null;
  b119Versions: number | null;
  b119VersionDone: number | null;
  b119MasterReady: number | null;
  b119RollbackDone: number | null;
  b119FlagsDone: number | null;
  b119Volume30d: number | null;
  b119MembersTotal: number | null;
  b119PostsTotal: number | null;
  b119Comments30d: number | null;
  b119Likes30d: number | null;
  b119Placeholders: number | null;
  b119PrivacyDone: number | null;
  b119A11yDone: number | null;
  b119PerfDone: number | null;
  b119SecurityDone: number | null;
  b119VerdictDone: number | null;
  b120ScheduleDone: number | null;
  b120Referrals: number | null;
  b120Activity7d: number | null;
  b120SuccessDone: number | null;
  b120PendingReports: number | null;
  b120FailureDone: number | null;
  b120GatesRemaining: number | null;
  b120TransitionDone: number | null;
  b120PremiumPlans: number | null;
  b120Payments: number | null;
  b120MonetizationDone: number | null;
  b120PremiumDone: number | null;
  b120PaidMeetups: number | null;
  b120PaidDone: number | null;
  b120BrandChallenges: number | null;
  b120BrandDone: number | null;
  b120SponsoredPosts: number | null;
  b120BusinessDone: number | null;
  b121Payments: number | null;
  b121RefundedPayments: number | null;
  b121RefundDone: number | null;
  b121Placeholders: number | null;
  b121MailOrderDone: number | null;
  b121PaidPayments: number | null;
  b121TaxDone: number | null;
  b121SupportAnswered: number | null;
  b121SupportSlaDone: number | null;
  b121PendingReports: number | null;
  b121DisputeDone: number | null;
  b121MembersTotal: number | null;
  b121YouthDone: number | null;
  b121AdultDone: number | null;
  b121LocationDone: number | null;
  b121NotificationPrefs: number | null;
  b121MarketingDone: number | null;
  b121CookieDone: number | null;
  b121LicenseDone: number | null;
  b121LegalDone: number | null;
  b122MembersTotal: number | null;
  b122Members30d: number | null;
  b122GrowthDone: number | null;
  b122Activity30d: number | null;
  b122ActiveDone: number | null;
  b122MeetupsUpcoming: number | null;
  b122MeetupSupplyDone: number | null;
  b122GroupsTotal: number | null;
  b122GroupSupplyDone: number | null;
  b122ChallengesTotal: number | null;
  b122ChallengeSupplyDone: number | null;
  b122PostsTotal: number | null;
  b122ContentSupplyDone: number | null;
  b122CommentsTotal: number | null;
  b122CommentsDone: number | null;
  b122LikesTotal: number | null;
  b122LikesDone: number | null;
  b122Saves30d: number | null;
  b122SavesDone: number | null;
  b122FollowsTotal: number | null;
  b122FollowsDone: number | null;
  b122Messages30d: number | null;
  b122MessagesDone: number | null;
  b122Notifications30d: number | null;
  b122NotificationsDone: number | null;
  b123TopicsTotal: number | null;
  b123SearchDone: number | null;
  b123ExploreDone: number | null;
  b123Posts7d: number | null;
  b123HomeDone: number | null;
  b123CommunityDone: number | null;
  b123ShortsTotal: number | null;
  b123ShortsDone: number | null;
  b123ProfilesWithAvatar: number | null;
  b123ProfileDone: number | null;
  b123OnboardingCompleted: number | null;
  b123OnboardingDone: number | null;
  b123Referrals30d: number | null;
  b123InviteDone: number | null;
  b123Reports30d: number | null;
  b123ReportsDone: number | null;
  b123Blocks30d: number | null;
  b123BlocksDone: number | null;
  b123SupportOpen: number | null;
  b123SupportDone: number | null;
  b123Audit30d: number | null;
  b123AdminDone: number | null;
  b124MissingAvatar: number | null;
  b124QualityDone: number | null;
  b124MembersTotal: number | null;
  b124DuplicatesDone: number | null;
  b124ProfilesOld90: number | null;
  b124InactiveDone: number | null;
  b124GroupsOld90: number | null;
  b124DormantDone: number | null;
  b124MeetupsPast: number | null;
  b124ExpiredDone: number | null;
  b124ChallengesEnded: number | null;
  b124EndedDone: number | null;
  b124PostsOld90: number | null;
  b124OldPostsDone: number | null;
  b124CommentsOld90: number | null;
  b124OldCommentsDone: number | null;
  b124NotificationsOld90: number | null;
  b124OldNotificationsDone: number | null;
  b124SupportOpenOld90: number | null;
  b124OldSupportDone: number | null;
  b125RetentionValue: number | null;
  b125RetentionDone: number | null;
  b125DeletionValue: number | null;
  b125DeletionDone: number | null;
  b125ArchiveValue: number | null;
  b125ArchiveDone: number | null;
  b125BackupValue: number | null;
  b125BackupDone: number | null;
  b125RestoreValue: number | null;
  b125RestoreDone: number | null;
  b125AuditValue: number | null;
  b125AuditDone: number | null;
  b125ErrorsValue: number | null;
  b125ErrorsDone: number | null;
  b125ReportsValue: number | null;
  b125ReportsDone: number | null;
  b125SanctionsValue: number | null;
  b125SanctionsDone: number | null;
  b125MessagesValue: number | null;
  b125MessagesDone: number | null;
  b125MediaValue: number | null;
  b125MediaDone: number | null;
  b125LogsValue: number | null;
  b125LogsDone: number | null;
  b126CapacityValue: number | null;
  b126CapacityDone: number | null;
  b126StorageValue: number | null;
  b126StorageDone: number | null;
  b126BandwidthValue: number | null;
  b126BandwidthDone: number | null;
  b126CostValue: number | null;
  b126CostDone: number | null;
  b126PlanValue: number | null;
  b126PlanDone: number | null;
  b126LimitsValue: number | null;
  b126LimitsDone: number | null;
  b126QuotaValue: number | null;
  b126QuotaDone: number | null;
  b126RateLimitValue: number | null;
  b126RateLimitDone: number | null;
  b126CacheValue: number | null;
  b126CacheDone: number | null;
  b126CdnValue: number | null;
  b126CdnDone: number | null;
  b126ImageOptValue: number | null;
  b126ImageOptDone: number | null;
  b126BundleValue: number | null;
  b126BundleDone: number | null;
  b127MonitoringValue: number | null;
  b127MonitoringDone: number | null;
  b127AlertChannelValue: number | null;
  b127AlertChannelDone: number | null;
  b127IncidentNoticeValue: number | null;
  b127IncidentNoticeDone: number | null;
  b127StatusPageValue: number | null;
  b127StatusPageDone: number | null;
  b127UptimeValue: number | null;
  b127UptimeDone: number | null;
  b127ResponseTimeValue: number | null;
  b127ResponseTimeDone: number | null;
  b127ErrorRateValue: number | null;
  b127ErrorRateDone: number | null;
  b127TrafficValue: number | null;
  b127TrafficDone: number | null;
  b127ConcurrencyValue: number | null;
  b127ConcurrencyDone: number | null;
  b127LoadValue: number | null;
  b127LoadDone: number | null;
  b127ScalingValue: number | null;
  b127ScalingDone: number | null;
  b127RecoveryValue: number | null;
  b127RecoveryDone: number | null;
  b128SecAuditValue: number | null;
  b128SecAuditDone: number | null;
  b128PermAuditValue: number | null;
  b128PermAuditDone: number | null;
  b128AccessLogValue: number | null;
  b128AccessLogDone: number | null;
  b128SecretKeyValue: number | null;
  b128SecretKeyDone: number | null;
  b128TokenValue: number | null;
  b128TokenDone: number | null;
  b128SessionValue: number | null;
  b128SessionDone: number | null;
  b128PasswordPolicyValue: number | null;
  b128PasswordPolicyDone: number | null;
  b128AccountLockValue: number | null;
  b128AccountLockDone: number | null;
  b128AnomalyLoginValue: number | null;
  b128AnomalyLoginDone: number | null;
  b128SecIncidentValue: number | null;
  b128SecIncidentDone: number | null;
  b129ErrorAccumValue: number | null;
  b129ErrorAccumDone: number | null;
  b129AuditLogValue: number | null;
  b129AuditLogDone: number | null;
  b129SanctionTableValue: number | null;
  b129SanctionTableDone: number | null;
  b129PushTableValue: number | null;
  b129PushTableDone: number | null;
  b129SupportTableValue: number | null;
  b129SupportTableDone: number | null;
  b129DraftScheduledValue: number | null;
  b129DraftScheduledDone: number | null;
  b129TrustStatsValue: number | null;
  b129TrustStatsDone: number | null;
  b129SeedMarkValue: number | null;
  b129SeedMarkDone: number | null;
  b129NotifPrefsValue: number | null;
  b129NotifPrefsDone: number | null;
  b129DataExportValue: number | null;
  b129DataExportDone: number | null;
  b130HostToolsValue: number | null;
  b130HostToolsDone: number | null;
  b130ChallengeToolsValue: number | null;
  b130ChallengeToolsDone: number | null;
  b130GroupToolsValue: number | null;
  b130GroupToolsDone: number | null;
  b130MessageToolsValue: number | null;
  b130MessageToolsDone: number | null;
  b130NotifToolsValue: number | null;
  b130NotifToolsDone: number | null;
  b130ProfileToolsValue: number | null;
  b130ProfileToolsDone: number | null;
  b130FeedToolsValue: number | null;
  b130FeedToolsDone: number | null;
  b130ChallengeDetailValue: number | null;
  b130ChallengeDetailDone: number | null;
  b130GroupDetailValue: number | null;
  b130GroupDetailDone: number | null;
  b130MyToolsValue: number | null;
  b130MyToolsDone: number | null;
  b130ComposeToolsValue: number | null;
  b130ComposeToolsDone: number | null;
  b130TrustSafetyValue: number | null;
  b130TrustSafetyDone: number | null;
  b132DocsRefreshValue: number | null;
  b132DocsRefreshDone: number | null;
  b132ChecklistRefreshValue: number | null;
  b132ChecklistRefreshDone: number | null;
  b132ReadmeRefreshValue: number | null;
  b132ReadmeRefreshDone: number | null;
  b132LaunchGateValue: number | null;
  b132LaunchGateDone: number | null;
  b132BetaGateValue: number | null;
  b132BetaGateDone: number | null;
  b132TermsPlaceholderValue: number | null;
  b132TermsPlaceholderDone: number | null;
  b132PrivacyPlaceholderValue: number | null;
  b132PrivacyPlaceholderDone: number | null;
  b132BusinessInfoValue: number | null;
  b132BusinessInfoDone: number | null;
  b132SupportGateValue: number | null;
  b132SupportGateDone: number | null;
  b132AgePolicyValue: number | null;
  b132AgePolicyDone: number | null;
  b132RetentionPolicyValue: number | null;
  b132RetentionPolicyDone: number | null;
  b132RefundPolicyValue: number | null;
  b132RefundPolicyDone: number | null;
  b133PushReadyValue: number | null;
  b133PushReadyDone: number | null;
  b133VapidReadyValue: number | null;
  b133VapidReadyDone: number | null;
  b133PushSubscriptionsValue: number | null;
  b133PushSubscriptionsDone: number | null;
  b133PushSendingValue: number | null;
  b133PushSendingDone: number | null;
  b133ScheduledPublishValue: number | null;
  b133ScheduledPublishDone: number | null;
  b133ScheduledPostsValue: number | null;
  b133ScheduledPostsDone: number | null;
  b133AutoPublishValue: number | null;
  b133AutoPublishDone: number | null;
  b133NotificationPrefsValue: number | null;
  b133NotificationPrefsDone: number | null;
  b133QuietHoursValue: number | null;
  b133QuietHoursDone: number | null;
  b133RemindersValue: number | null;
  b133RemindersDone: number | null;
  b133EmailNotificationsValue: number | null;
  b133EmailNotificationsDone: number | null;
  b133NotificationChannelsValue: number | null;
  b133NotificationChannelsDone: number | null;
  b134SeedReadyValue: number | null;
  b134SeedReadyDone: number | null;
  b134FocusRegionValue: number | null;
  b134FocusRegionDone: number | null;
  b134FocusCategoryValue: number | null;
  b134FocusCategoryDone: number | null;
  b134HostRecruitingValue: number | null;
  b134HostRecruitingDone: number | null;
  b134GroupSupplyValue: number | null;
  b134GroupSupplyDone: number | null;
  b134MeetupSupplyValue: number | null;
  b134MeetupSupplyDone: number | null;
  b134ChallengeSupplyValue: number | null;
  b134ChallengeSupplyDone: number | null;
  b134PostSupplyValue: number | null;
  b134PostSupplyDone: number | null;
  b134PhotoSupplyValue: number | null;
  b134PhotoSupplyDone: number | null;
  b134CommentSupplyValue: number | null;
  b134CommentSupplyDone: number | null;
  b134InviteSupplyValue: number | null;
  b134InviteSupplyDone: number | null;
  b134FirstActivityValue: number | null;
  b134FirstActivityDone: number | null;
  b135BetaOpsValue: number | null;
  b135BetaOpsDone: number | null;
  b135BetaInviteValue: number | null;
  b135BetaInviteDone: number | null;
  b135BetaFeedbackValue: number | null;
  b135BetaFeedbackDone: number | null;
  b135BetaSupportValue: number | null;
  b135BetaSupportDone: number | null;
  b135BetaIncidentValue: number | null;
  b135BetaIncidentDone: number | null;
  b135BetaMetricsValue: number | null;
  b135BetaMetricsDone: number | null;
  b135BetaSuccessValue: number | null;
  b135BetaSuccessDone: number | null;
  b135BetaFailureValue: number | null;
  b135BetaFailureDone: number | null;
  b135BetaTransitionValue: number | null;
  b135BetaTransitionDone: number | null;
  b135BetaScheduleValue: number | null;
  b135BetaScheduleDone: number | null;
  b135BetaNoticeValue: number | null;
  b135BetaNoticeDone: number | null;
  b135BetaRetroValue: number | null;
  b135BetaRetroDone: number | null;
  b136DocsRefreshValue: number | null;
  b136DocsRefreshDone: number | null;
  b136LaunchChecklistValue: number | null;
  b136LaunchChecklistDone: number | null;
  b136ReadmeValue: number | null;
  b136ReadmeDone: number | null;
  b136HandbookValue: number | null;
  b136HandbookDone: number | null;
  b136DailyOpsValue: number | null;
  b136DailyOpsDone: number | null;
  b136WeeklyOpsValue: number | null;
  b136WeeklyOpsDone: number | null;
  b136IncidentValue: number | null;
  b136IncidentDone: number | null;
  b136BackupCheckValue: number | null;
  b136BackupCheckDone: number | null;
  b136RecoveryDrillValue: number | null;
  b136RecoveryDrillDone: number | null;
  b136HandoverValue: number | null;
  b136HandoverDone: number | null;
  b136ReleaseNotesValue: number | null;
  b136ReleaseNotesDone: number | null;
  b136RollbackValue: number | null;
  b136RollbackDone: number | null;
  b137SecurityCheckValue: number | null;
  b137SecurityCheckDone: number | null;
  b137PermissionCheckValue: number | null;
  b137PermissionCheckDone: number | null;
  b137TwoAccountValue: number | null;
  b137TwoAccountDone: number | null;
  b137Admin2faValue: number | null;
  b137Admin2faDone: number | null;
  b137CaptchaValue: number | null;
  b137CaptchaDone: number | null;
  b137SecretKeyValue: number | null;
  b137SecretKeyDone: number | null;
  b137SessionCheckValue: number | null;
  b137SessionCheckDone: number | null;
  b137LoginLockoutValue: number | null;
  b137LoginLockoutDone: number | null;
  b137AnomalyValue: number | null;
  b137AnomalyDone: number | null;
  b137AccessLogValue: number | null;
  b137AccessLogDone: number | null;
  b137TokenCheckValue: number | null;
  b137TokenCheckDone: number | null;
  b137SecurityIncidentValue: number | null;
  b137SecurityIncidentDone: number | null;
  b138ErrorRecordsValue: number | null;
  b138ErrorRecordsDone: number | null;
  b138ErrorTrendValue: number | null;
  b138ErrorTrendDone: number | null;
  b138ExternalErrorsValue: number | null;
  b138ExternalErrorsDone: number | null;
  b138MonitoringValue: number | null;
  b138MonitoringDone: number | null;
  b138AlertThresholdValue: number | null;
  b138AlertThresholdDone: number | null;
  b138StatusCheckValue: number | null;
  b138StatusCheckDone: number | null;
  b138UptimeValue: number | null;
  b138UptimeDone: number | null;
  b138LatencyValue: number | null;
  b138LatencyDone: number | null;
  b138ErrorRateValue: number | null;
  b138ErrorRateDone: number | null;
  b138TrafficValue: number | null;
  b138TrafficDone: number | null;
  b138ConcurrencyValue: number | null;
  b138ConcurrencyDone: number | null;
  b138RecoveryTimeValue: number | null;
  b138RecoveryTimeDone: number | null;
  b139SignupVarsValue: number | null;
  b139SignupVarsDone: number | null;
  b139EmailVerifyVarsValue: number | null;
  b139EmailVerifyVarsDone: number | null;
  b139LoginVarsValue: number | null;
  b139LoginVarsDone: number | null;
  b139OnboardingVarsValue: number | null;
  b139OnboardingVarsDone: number | null;
  b139HomeVarsValue: number | null;
  b139HomeVarsDone: number | null;
  b139ComposeVarsValue: number | null;
  b139ComposeVarsDone: number | null;
  b139MeetupVarsValue: number | null;
  b139MeetupVarsDone: number | null;
  b139MessageVarsValue: number | null;
  b139MessageVarsDone: number | null;
  b139ReportBlockVarsValue: number | null;
  b139ReportBlockVarsDone: number | null;
  b139NotificationVarsValue: number | null;
  b139NotificationVarsDone: number | null;
  b139LogoutVarsValue: number | null;
  b139LogoutVarsDone: number | null;
  b139AccountDeleteVarsValue: number | null;
  b139AccountDeleteVarsDone: number | null;
  b140DocsUpdateValue: number | null;
  b140DocsUpdateDone: number | null;
  b140LaunchChecklistValue: number | null;
  b140LaunchChecklistDone: number | null;
  b140ReadmeUpdateValue: number | null;
  b140ReadmeUpdateDone: number | null;
  b140VariableChecklistValue: number | null;
  b140VariableChecklistDone: number | null;
  b140EssentialVars13Value: number | null;
  b140EssentialVars13Done: number | null;
  b140SignupEssentialValue: number | null;
  b140SignupEssentialDone: number | null;
  b140UsageEssentialValue: number | null;
  b140UsageEssentialDone: number | null;
  b140SafetyEssentialValue: number | null;
  b140SafetyEssentialDone: number | null;
  b140LogoutEssentialValue: number | null;
  b140LogoutEssentialDone: number | null;
  b140ErrorVarsValue: number | null;
  b140ErrorVarsDone: number | null;
  b140NetworkVarsValue: number | null;
  b140NetworkVarsDone: number | null;
  b140DeviceVarsValue: number | null;
  b140DeviceVarsDone: number | null;
  b141AccountRunValue: number | null;
  b141AccountRunDone: number | null;
  b141Essential13RunValue: number | null;
  b141Essential13RunDone: number | null;
  b141SignupRunValue: number | null;
  b141SignupRunDone: number | null;
  b141EmailRunValue: number | null;
  b141EmailRunDone: number | null;
  b141OnboardingRunValue: number | null;
  b141OnboardingRunDone: number | null;
  b141ComposeRunValue: number | null;
  b141ComposeRunDone: number | null;
  b141MeetupRunValue: number | null;
  b141MeetupRunDone: number | null;
  b141MessageRunValue: number | null;
  b141MessageRunDone: number | null;
  b141ReportRunValue: number | null;
  b141ReportRunDone: number | null;
  b141BlockRunValue: number | null;
  b141BlockRunDone: number | null;
  b141LogoutRunValue: number | null;
  b141LogoutRunDone: number | null;
  b141DeletionRunValue: number | null;
  b141DeletionRunDone: number | null;
  b142LaunchDecisionValue: number | null;
  b142LaunchDecisionDone: number | null;
  b142BusinessInfoValue: number | null;
  b142BusinessInfoDone: number | null;
  b142SupportEmailValue: number | null;
  b142SupportEmailDone: number | null;
  b142PrivacyOfficerValue: number | null;
  b142PrivacyOfficerDone: number | null;
  b142SignupAgeValue: number | null;
  b142SignupAgeDone: number | null;
  b142RetentionValue: number | null;
  b142RetentionDone: number | null;
  b142RefundPolicyValue: number | null;
  b142RefundPolicyDone: number | null;
  b142SanctionPeriodValue: number | null;
  b142SanctionPeriodDone: number | null;
  b142AppealValue: number | null;
  b142AppealDone: number | null;
  b142FollowerDisplayValue: number | null;
  b142FollowerDisplayDone: number | null;
  b142DomainValue: number | null;
  b142DomainDone: number | null;
  b142SeedFocusValue: number | null;
  b142SeedFocusDone: number | null;
  b143DocsUpdateValue: number | null;
  b143DocsUpdateDone: number | null;
  b143LaunchChecklistValue: number | null;
  b143LaunchChecklistDone: number | null;
  b143ReadmeUpdateValue: number | null;
  b143ReadmeUpdateDone: number | null;
  b143FinalGateValue: number | null;
  b143FinalGateDone: number | null;
  b143BetaGateFinalValue: number | null;
  b143BetaGateFinalDone: number | null;
  b143FeatureGateValue: number | null;
  b143FeatureGateDone: number | null;
  b143AdminGateValue: number | null;
  b143AdminGateDone: number | null;
  b143VerificationGateValue: number | null;
  b143VerificationGateDone: number | null;
  b143DecisionGateValue: number | null;
  b143DecisionGateDone: number | null;
  b143OperationsGateValue: number | null;
  b143OperationsGateDone: number | null;
  b143SecurityGateValue: number | null;
  b143SecurityGateDone: number | null;
  b143LaunchJudgmentValue: number | null;
  b143LaunchJudgmentDone: number | null;
  b144BetaRunValue: number | null;
  b144BetaRunDone: number | null;
  b144BetaInviteRunValue: number | null;
  b144BetaInviteRunDone: number | null;
  b144BetaNoticeRunValue: number | null;
  b144BetaNoticeRunDone: number | null;
  b144BetaSupportRunValue: number | null;
  b144BetaSupportRunDone: number | null;
  b144BetaFeedbackRunValue: number | null;
  b144BetaFeedbackRunDone: number | null;
  b144BetaMetricsRunValue: number | null;
  b144BetaMetricsRunDone: number | null;
  b144BetaIncidentRunValue: number | null;
  b144BetaIncidentRunDone: number | null;
  b144BetaRetroRunValue: number | null;
  b144BetaRetroRunDone: number | null;
  b144BetaTransitionRunValue: number | null;
  b144BetaTransitionRunDone: number | null;
  b144BetaScheduleRunValue: number | null;
  b144BetaScheduleRunDone: number | null;
  b144BetaSuccessRunValue: number | null;
  b144BetaSuccessRunDone: number | null;
  b144BetaFailureRunValue: number | null;
  b144BetaFailureRunDone: number | null;
  b145OpsRunValue: number | null;
  b145OpsRunDone: number | null;
  b145DailyOpsRunValue: number | null;
  b145DailyOpsRunDone: number | null;
  b145WeeklyOpsRunValue: number | null;
  b145WeeklyOpsRunDone: number | null;
  b145IncidentRunValue: number | null;
  b145IncidentRunDone: number | null;
  b145BackupRunValue: number | null;
  b145BackupRunDone: number | null;
  b145RecoveryRunValue: number | null;
  b145RecoveryRunDone: number | null;
  b145HandoverRunValue: number | null;
  b145HandoverRunDone: number | null;
  b145ReleaseRunValue: number | null;
  b145ReleaseRunDone: number | null;
  b145RollbackRunValue: number | null;
  b145RollbackRunDone: number | null;
  b145SupportRunValue: number | null;
  b145SupportRunDone: number | null;
  b145ReportHandlingRunValue: number | null;
  b145ReportHandlingRunDone: number | null;
  b145SanctionRunValue: number | null;
  b145SanctionRunDone: number | null;
  b146DocsRefreshValue: number | null;
  b146DocsRefreshDone: number | null;
  b146ChecklistRefreshValue: number | null;
  b146ChecklistRefreshDone: number | null;
  b146ReadmeRefreshValue: number | null;
  b146ReadmeRefreshDone: number | null;
  b146LaunchRunValue: number | null;
  b146LaunchRunDone: number | null;
  b146LaunchNoticeRunValue: number | null;
  b146LaunchNoticeRunDone: number | null;
  b146LaunchSupportRunValue: number | null;
  b146LaunchSupportRunDone: number | null;
  b146LaunchMetricsRunValue: number | null;
  b146LaunchMetricsRunDone: number | null;
  b146LaunchIncidentRunValue: number | null;
  b146LaunchIncidentRunDone: number | null;
  b146LaunchRetroRunValue: number | null;
  b146LaunchRetroRunDone: number | null;
  b146LaunchTransitionRunValue: number | null;
  b146LaunchTransitionRunDone: number | null;
  b146LaunchScheduleRunValue: number | null;
  b146LaunchScheduleRunDone: number | null;
  b146LaunchJudgmentRunValue: number | null;
  b146LaunchJudgmentRunDone: number | null;
  b147GrowthRunValue: number | null;
  b147GrowthRunDone: number | null;
  b147InviteGrowthRunValue: number | null;
  b147InviteGrowthRunDone: number | null;
  b147RevisitRunValue: number | null;
  b147RevisitRunDone: number | null;
  b147FirstActivityRunValue: number | null;
  b147FirstActivityRunDone: number | null;
  b147FirstMeetupRunValue: number | null;
  b147FirstMeetupRunDone: number | null;
  b147HostGrowthRunValue: number | null;
  b147HostGrowthRunDone: number | null;
  b147GroupGrowthRunValue: number | null;
  b147GroupGrowthRunDone: number | null;
  b147ChallengeGrowthRunValue: number | null;
  b147ChallengeGrowthRunDone: number | null;
  b147PostGrowthRunValue: number | null;
  b147PostGrowthRunDone: number | null;
  b147CommentGrowthRunValue: number | null;
  b147CommentGrowthRunDone: number | null;
  b147RecommendRunValue: number | null;
  b147RecommendRunDone: number | null;
  b147RetentionRunValue: number | null;
  b147RetentionRunDone: number | null;
  b148MonetizationRunValue: number | null;
  b148MonetizationRunDone: number | null;
  b148PremiumRunValue: number | null;
  b148PremiumRunDone: number | null;
  b148PaidMeetupRunValue: number | null;
  b148PaidMeetupRunDone: number | null;
  b148BrandChallengeRunValue: number | null;
  b148BrandChallengeRunDone: number | null;
  b148AdRunValue: number | null;
  b148AdRunDone: number | null;
  b148RefundRunValue: number | null;
  b148RefundRunDone: number | null;
  b148SettlementRunValue: number | null;
  b148SettlementRunDone: number | null;
  b148TaxRunValue: number | null;
  b148TaxRunDone: number | null;
  b148MailOrderRunValue: number | null;
  b148MailOrderRunDone: number | null;
  b148BusinessRunValue: number | null;
  b148BusinessRunDone: number | null;
  b148PriceRunValue: number | null;
  b148PriceRunDone: number | null;
  b148CommissionRunValue: number | null;
  b148CommissionRunDone: number | null;
  b149DocsRefreshValue: number | null;
  b149DocsRefreshDone: number | null;
  b149TermsRunValue: number | null;
  b149TermsRunDone: number | null;
  b149PrivacyRunValue: number | null;
  b149PrivacyRunDone: number | null;
  b149AgeRunValue: number | null;
  b149AgeRunDone: number | null;
  b149RetentionRunValue: number | null;
  b149RetentionRunDone: number | null;
  b149RefundPolicyRunValue: number | null;
  b149RefundPolicyRunDone: number | null;
  b149SanctionPeriodRunValue: number | null;
  b149SanctionPeriodRunDone: number | null;
  b149AppealRunValue: number | null;
  b149AppealRunDone: number | null;
  b149FollowerCountRunValue: number | null;
  b149FollowerCountRunDone: number | null;
  b149DomainRunValue: number | null;
  b149DomainRunDone: number | null;
  b149SeedFocusRunValue: number | null;
  b149SeedFocusRunDone: number | null;
  b149LegalReviewRunValue: number | null;
  b149LegalReviewRunDone: number | null;
  b150FinalGateRunValue: number | null;
  b150FinalGateRunDone: number | null;
  b150BetaGateRunValue: number | null;
  b150BetaGateRunDone: number | null;
  b150FeatureGateRunValue: number | null;
  b150FeatureGateRunDone: number | null;
  b150AdminGateRunValue: number | null;
  b150AdminGateRunDone: number | null;
  b150VerifyGateRunValue: number | null;
  b150VerifyGateRunDone: number | null;
  b150DecisionGateRunValue: number | null;
  b150DecisionGateRunDone: number | null;
  b150OpsGateRunValue: number | null;
  b150OpsGateRunDone: number | null;
  b150SecurityGateRunValue: number | null;
  b150SecurityGateRunDone: number | null;
  b150MonetizationGateRunValue: number | null;
  b150MonetizationGateRunDone: number | null;
  b150LegalGateRunValue: number | null;
  b150LegalGateRunDone: number | null;
  b150LaunchGateRunValue: number | null;
  b150LaunchGateRunDone: number | null;
  b150LaunchJudgmentRunValue: number | null;
  b150LaunchJudgmentRunDone: number | null;
  b151MemberActivityRunValue: number | null;
  b151MemberActivityRunDone: number | null;
  b151GrowthActivityRunValue: number | null;
  b151GrowthActivityRunDone: number | null;
  b151MeetupActivityRunValue: number | null;
  b151MeetupActivityRunDone: number | null;
  b151GroupActivityRunValue: number | null;
  b151GroupActivityRunDone: number | null;
  b151ChallengeActivityRunValue: number | null;
  b151ChallengeActivityRunDone: number | null;
  b151PostActivityRunValue: number | null;
  b151PostActivityRunDone: number | null;
  b151CommentActivityRunValue: number | null;
  b151CommentActivityRunDone: number | null;
  b151InviteActivityRunValue: number | null;
  b151InviteActivityRunDone: number | null;
  b151NotificationActivityRunValue: number | null;
  b151NotificationActivityRunDone: number | null;
  b151MessageActivityRunValue: number | null;
  b151MessageActivityRunDone: number | null;
  b151ExploreActivityRunValue: number | null;
  b151ExploreActivityRunDone: number | null;
  b151HomeActivityRunValue: number | null;
  b151HomeActivityRunDone: number | null;
  b152DocsRefreshValue: number | null;
  b152DocsRefreshDone: number | null;
  b152DataQualityRunValue: number | null;
  b152DataQualityRunDone: number | null;
  b152DuplicateRunValue: number | null;
  b152DuplicateRunDone: number | null;
  b152InactiveRunValue: number | null;
  b152InactiveRunDone: number | null;
  b152DormantRunValue: number | null;
  b152DormantRunDone: number | null;
  b152ExpiryRunValue: number | null;
  b152ExpiryRunDone: number | null;
  b152OldContentRunValue: number | null;
  b152OldContentRunDone: number | null;
  b152RetentionRunValue: number | null;
  b152RetentionRunDone: number | null;
  b152DeletionRunValue: number | null;
  b152DeletionRunDone: number | null;
  b152BackupRunValue: number | null;
  b152BackupRunDone: number | null;
  b152RestoreRunValue: number | null;
  b152RestoreRunDone: number | null;
  b152TableRetentionRunValue: number | null;
  b152TableRetentionRunDone: number | null;
  b153CapacityRunValue: number | null;
  b153CapacityRunDone: number | null;
  b153StorageRunValue: number | null;
  b153StorageRunDone: number | null;
  b153BandwidthRunValue: number | null;
  b153BandwidthRunDone: number | null;
  b153CostRunValue: number | null;
  b153CostRunDone: number | null;
  b153PlanRunValue: number | null;
  b153PlanRunDone: number | null;
  b153LimitRunValue: number | null;
  b153LimitRunDone: number | null;
  b153QuotaRunValue: number | null;
  b153QuotaRunDone: number | null;
  b153RateLimitRunValue: number | null;
  b153RateLimitRunDone: number | null;
  b153CacheRunValue: number | null;
  b153CacheRunDone: number | null;
  b153CdnRunValue: number | null;
  b153CdnRunDone: number | null;
  b153ImageRunValue: number | null;
  b153ImageRunDone: number | null;
  b153BundleRunValue: number | null;
  b153BundleRunDone: number | null;
  b154MonitoringRunValue: number | null;
  b154MonitoringRunDone: number | null;
  b154AlertThresholdRunValue: number | null;
  b154AlertThresholdRunDone: number | null;
  b154StatusRunValue: number | null;
  b154StatusRunDone: number | null;
  b154UptimeRunValue: number | null;
  b154UptimeRunDone: number | null;
  b154LatencyRunValue: number | null;
  b154LatencyRunDone: number | null;
  b154ErrorRateRunValue: number | null;
  b154ErrorRateRunDone: number | null;
  b154TrafficRunValue: number | null;
  b154TrafficRunDone: number | null;
  b154ConcurrencyRunValue: number | null;
  b154ConcurrencyRunDone: number | null;
  b154LoadRunValue: number | null;
  b154LoadRunDone: number | null;
  b154ScaleRunValue: number | null;
  b154ScaleRunDone: number | null;
  b154RecoveryTimeRunValue: number | null;
  b154RecoveryTimeRunDone: number | null;
  b154IncidentRunValue: number | null;
  b154IncidentRunDone: number | null;
  b155DocsRunValue: number | null;
  b155DocsRunDone: number | null;
  b155SecurityRunValue: number | null;
  b155SecurityRunDone: number | null;
  b155PermissionRunValue: number | null;
  b155PermissionRunDone: number | null;
  b155TwoAccountRunValue: number | null;
  b155TwoAccountRunDone: number | null;
  b155Admin2faRunValue: number | null;
  b155Admin2faRunDone: number | null;
  b155CaptchaRunValue: number | null;
  b155CaptchaRunDone: number | null;
  b155SecretRunValue: number | null;
  b155SecretRunDone: number | null;
  b155SessionRunValue: number | null;
  b155SessionRunDone: number | null;
  b155LockoutRunValue: number | null;
  b155LockoutRunDone: number | null;
  b155AnomalyRunValue: number | null;
  b155AnomalyRunDone: number | null;
  b155AccessLogRunValue: number | null;
  b155AccessLogRunDone: number | null;
  b155TokenRunValue: number | null;
  b155TokenRunDone: number | null;
  b156HostToolRunValue: number | null;
  b156HostToolRunDone: number | null;
  b156ChallengeToolRunValue: number | null;
  b156ChallengeToolRunDone: number | null;
  b156GroupToolRunValue: number | null;
  b156GroupToolRunDone: number | null;
  b156MessageToolRunValue: number | null;
  b156MessageToolRunDone: number | null;
  b156NotificationToolRunValue: number | null;
  b156NotificationToolRunDone: number | null;
  b156ProfileToolRunValue: number | null;
  b156ProfileToolRunDone: number | null;
  b156FeedToolRunValue: number | null;
  b156FeedToolRunDone: number | null;
  b156ChallengeDetailToolRunValue: number | null;
  b156ChallengeDetailToolRunDone: number | null;
  b156GroupDetailToolRunValue: number | null;
  b156GroupDetailToolRunDone: number | null;
  b156MyToolRunValue: number | null;
  b156MyToolRunDone: number | null;
  b156ComposeToolRunValue: number | null;
  b156ComposeToolRunDone: number | null;
  b156TrustSafetyToolRunValue: number | null;
  b156TrustSafetyToolRunDone: number | null;
  b157VerifyOrderRunValue: number | null;
  b157VerifyOrderRunDone: number | null;
  b157Essential13RunValue: number | null;
  b157Essential13RunDone: number | null;
  b157SignupRunValue: number | null;
  b157SignupRunDone: number | null;
  b157MailRunValue: number | null;
  b157MailRunDone: number | null;
  b157OnboardingRunValue: number | null;
  b157OnboardingRunDone: number | null;
  b157PostRunValue: number | null;
  b157PostRunDone: number | null;
  b157MeetupRunValue: number | null;
  b157MeetupRunDone: number | null;
  b157MessageRunValue: number | null;
  b157MessageRunDone: number | null;
  b157ReportRunValue: number | null;
  b157ReportRunDone: number | null;
  b157BlockRunValue: number | null;
  b157BlockRunDone: number | null;
  b157LogoutRunValue: number | null;
  b157LogoutRunDone: number | null;
  b157DeleteRunValue: number | null;
  b157DeleteRunDone: number | null;
  b158DocsRunValue: number | null;
  b158DocsRunDone: number | null;
  b158PushRunValue: number | null;
  b158PushRunDone: number | null;
  b158VapidRunValue: number | null;
  b158VapidRunDone: number | null;
  b158PushSubsRunValue: number | null;
  b158PushSubsRunDone: number | null;
  b158ScheduledPostsRunValue: number | null;
  b158ScheduledPostsRunDone: number | null;
  b158QuietHoursRunValue: number | null;
  b158QuietHoursRunDone: number | null;
  b158RemindersRunValue: number | null;
  b158RemindersRunDone: number | null;
  b158MailRunValue: number | null;
  b158MailRunDone: number | null;
  b158ChannelsRunValue: number | null;
  b158ChannelsRunDone: number | null;
  b158ScheduledPublishRunValue: number | null;
  b158ScheduledPublishRunDone: number | null;
  b158PushSendingRunValue: number | null;
  b158PushSendingRunDone: number | null;
  b158NotifSettingsRunValue: number | null;
  b158NotifSettingsRunDone: number | null;
  b159SeedRunValue: number | null;
  b159SeedRunDone: number | null;
  b159SupplyRunValue: number | null;
  b159SupplyRunDone: number | null;
  b159FocusRunValue: number | null;
  b159FocusRunDone: number | null;
  b159HostRecruitRunValue: number | null;
  b159HostRecruitRunDone: number | null;
  b159GroupSupplyRunValue: number | null;
  b159GroupSupplyRunDone: number | null;
  b159MeetupSupplyRunValue: number | null;
  b159MeetupSupplyRunDone: number | null;
  b159ChallengeSupplyRunValue: number | null;
  b159ChallengeSupplyRunDone: number | null;
  b159PostSupplyRunValue: number | null;
  b159PostSupplyRunDone: number | null;
  b159PhotoSupplyRunValue: number | null;
  b159PhotoSupplyRunDone: number | null;
  b159CommentSupplyRunValue: number | null;
  b159CommentSupplyRunDone: number | null;
  b159InviteSupplyRunValue: number | null;
  b159InviteSupplyRunDone: number | null;
  b159FirstActivityRunValue: number | null;
  b159FirstActivityRunDone: number | null;
  b160BetaRunValue: number | null;
  b160BetaRunDone: number | null;
  b160InviteRunValue: number | null;
  b160InviteRunDone: number | null;
  b160NoticeRunValue: number | null;
  b160NoticeRunDone: number | null;
  b160SupportRunValue: number | null;
  b160SupportRunDone: number | null;
  b160FeedbackRunValue: number | null;
  b160FeedbackRunDone: number | null;
  b160MetricsRunValue: number | null;
  b160MetricsRunDone: number | null;
  b160IncidentRunValue: number | null;
  b160IncidentRunDone: number | null;
  b160RetroRunValue: number | null;
  b160RetroRunDone: number | null;
  b160TransitionRunValue: number | null;
  b160TransitionRunDone: number | null;
  b160ScheduleRunValue: number | null;
  b160ScheduleRunDone: number | null;
  b160SuccessRunValue: number | null;
  b160SuccessRunDone: number | null;
  b160FailureRunValue: number | null;
  b160FailureRunDone: number | null;
  b163DocsRunValue: number | null;
  b163DocsRunDone: number | null;
  b163OpsRunValue: number | null;
  b163OpsRunDone: number | null;
  b163DailyRunValue: number | null;
  b163DailyRunDone: number | null;
  b163WeeklyRunValue: number | null;
  b163WeeklyRunDone: number | null;
  b163IncidentRunValue: number | null;
  b163IncidentRunDone: number | null;
  b163BackupRunValue: number | null;
  b163BackupRunDone: number | null;
  b163RecoveryRunValue: number | null;
  b163RecoveryRunDone: number | null;
  b163HandoverRunValue: number | null;
  b163HandoverRunDone: number | null;
  b163ReleaseRunValue: number | null;
  b163ReleaseRunDone: number | null;
  b163RollbackRunValue: number | null;
  b163RollbackRunDone: number | null;
  b163SupportRunValue: number | null;
  b163SupportRunDone: number | null;
  b163ReportRunValue: number | null;
  b163ReportRunDone: number | null;
  b164LaunchRunValue: number | null;
  b164LaunchRunDone: number | null;
  b164NoticeRunValue: number | null;
  b164NoticeRunDone: number | null;
  b164SupportRunValue: number | null;
  b164SupportRunDone: number | null;
  b164MetricsRunValue: number | null;
  b164MetricsRunDone: number | null;
  b164IncidentRunValue: number | null;
  b164IncidentRunDone: number | null;
  b164RetroRunValue: number | null;
  b164RetroRunDone: number | null;
  b164TransitionRunValue: number | null;
  b164TransitionRunDone: number | null;
  b164ScheduleRunValue: number | null;
  b164ScheduleRunDone: number | null;
  b164JudgmentRunValue: number | null;
  b164JudgmentRunDone: number | null;
  b164GateRunValue: number | null;
  b164GateRunDone: number | null;
  b164BetaTransitionRunValue: number | null;
  b164BetaTransitionRunDone: number | null;
  b164LaunchJudgmentRunValue: number | null;
  b164LaunchJudgmentRunDone: number | null;
  b165DocsRunValue: number | null;
  b165DocsRunDone: number | null;
  b165GrowthRunValue: number | null;
  b165GrowthRunDone: number | null;
  b165InviteGrowthRunValue: number | null;
  b165InviteGrowthRunDone: number | null;
  b165RevisitRunValue: number | null;
  b165RevisitRunDone: number | null;
  b165FirstActivityRunValue: number | null;
  b165FirstActivityRunDone: number | null;
  b165FirstMeetupRunValue: number | null;
  b165FirstMeetupRunDone: number | null;
  b165HostGrowthRunValue: number | null;
  b165HostGrowthRunDone: number | null;
  b165GroupGrowthRunValue: number | null;
  b165GroupGrowthRunDone: number | null;
  b165ChallengeGrowthRunValue: number | null;
  b165ChallengeGrowthRunDone: number | null;
  b165PostGrowthRunValue: number | null;
  b165PostGrowthRunDone: number | null;
  b165CommentGrowthRunValue: number | null;
  b165CommentGrowthRunDone: number | null;
  b165RecommendationRunValue: number | null;
  b165RecommendationRunDone: number | null;
  lifeHelp: number | null;
  knowhow: number | null;
  eventNews: number | null;
};

/**
 * Reports for the admin dashboard. RLS: "admin read reports" already allows
 * select when app_metadata.role = 'admin'; "reporter read own" covers the
 * reporter's own rows. Status changes need the admin update policy in
 * supabase/migrations/20261213_admin_reports.sql (not yet applied).
 */
export async function listReports(status: ReportStatus | 'all'): Promise<AdminReport[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  let query = supabase
    .from('reports')
    .select('id,reporter_id,target_type,target_id,reason,content_snapshot,status,created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  if (status !== 'all') query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map((row: any): AdminReport => ({
    id: row.id,
    reporterId: row.reporter_id,
    targetType: row.target_type,
    targetId: row.target_id,
    reason: row.reason ?? '',
    snapshot: (row.content_snapshot ?? {}) as Record<string, unknown>,
    status: row.status as ReportStatus,
    createdAt: row.created_at,
  }));
}

async function updateReportStatusRow(id: string, status: ReportStatus): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('reports')
    .update({ status })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  // No row updated means RLS blocked it: the admin update policy from
  // 20261213_admin_reports.sql has not been applied yet.
  if (!data || data.length === 0) throw new Error('admin-policy-missing');
}

export async function updateReportStatus(id: string, status: ReportStatus): Promise<void> {
  await updateReportStatusRow(id, status);
  await recordAudit('report.status', 'report', id, { status });
}

/**
 * Bulk queue action: update each report on its own so partial failure
 * is visible, then write one audit summary for the batch instead of
 * one row per report.
 */
export async function bulkUpdateReports(
  ids: string[], status: ReportStatus,
): Promise<BulkReportResult> {
  const result = await bulkUpdateReportStatus(ids, status, updateReportStatusRow);
  if (result.updated.length > 0) {
    await recordAudit('report.bulk_status', 'report', null, {
      status, updated: result.updated, failed: result.failed,
    });
  }
  return result;
}

const TREND_TABLES: Record<TrendMetricKey, string> = {
  members: 'profiles',
  posts: 'posts',
  meetups: 'community_events',
  challenges: 'challenges',
  reports: 'reports',
};

/**
 * Daily creation trend for the dashboard graph. Derived from real
 * created_at rows the admin can already read; a table that errors
 * (missing migration or admin policy) stays unavailable instead of
 * charting a fake flat zero.
 */
export async function getAdminTrend(days: 7 | 30): Promise<AdminTrend> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const now = new Date();
  const start = new Date(Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1),
  ));
  const CAP = 5000;
  const entries = await Promise.all(
    (Object.entries(TREND_TABLES) as [TrendMetricKey, string][]).map(
      async ([metric, table]) => {
        const { data, error } = await supabase
          .from(table)
          .select('created_at')
          .gte('created_at', start.toISOString())
          .order('created_at', { ascending: true })
          .limit(CAP);
        return {
          metric,
          rows: error ? null : (data ?? []).map((row: any) => row.created_at as string),
          truncated: (data?.length ?? 0) >= CAP,
        };
      },
    ),
  );
  const rowsByMetric = Object.fromEntries(
    entries.map((entry) => [entry.metric, entry.rows]),
  ) as Record<TrendMetricKey, string[] | null>;
  return {
    days,
    points: buildDailyTrend(rowsByMetric, days, now),
    unavailable: entries.filter((entry) => entry.rows === null).map((entry) => entry.metric),
    truncated: entries.some((entry) => entry.truncated),
  };
}

/**
 * Head counts from real tables. Until the admin read policies in
 * 20261213_admin_reports.sql are applied, counts only cover rows the
 * admin account can already see, so each count may under-report.
 */
async function getProfileCompletenessStats(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  completeProfiles: number | null;
  averageCompleteness: number | null;
  profilesWithPrimary: number | null;
}> {
  const base = 'avatar_path,display_name,bio,city,interests';
  let { data, error }: { data: any[] | null; error: any } = await supabase
    .from('profiles').select(`${base},primary_interest`).limit(1000);
  const withPrimaryColumn = !error;
  if (error) {
    ({ data, error } = await supabase
      .from('profiles').select(base).limit(1000));
  }
  if (error || !data) {
    return {
      completeProfiles: null, averageCompleteness: null, profilesWithPrimary: null,
    };
  }
  const summary = summarizeProfileCompleteness((data as any[]).map((row) => ({
    avatarPath: row.avatar_path ?? null,
    displayName: row.display_name ?? '',
    bio: row.bio ?? '',
    city: row.city ?? '',
    interests: Array.isArray(row.interests) ? row.interests.filter(Boolean) : [],
    primaryInterest: row.primary_interest ?? null,
  })));
  return {
    completeProfiles: summary.complete,
    averageCompleteness: summary.averagePercent,
    profilesWithPrimary: withPrimaryColumn ? summary.withPrimary : null,
  };
}

async function getExploreMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  exploreUpcoming30d: number | null;
  exploreRegions: number | null;
  exploreActiveCategories: number | null;
}> {
  const { data, error } = await supabase
    .from('community_events')
    .select('starts_at,location,communities(topic)')
    .gte('starts_at', new Date().toISOString())
    .order('starts_at', { ascending: true })
    .limit(1000);
  if (error || !data) {
    return {
      exploreUpcoming30d: null, exploreRegions: null, exploreActiveCategories: null,
    };
  }
  const metrics = summarizeExploreMetrics((data as any[]).map((row) => {
    const community = Array.isArray(row.communities)
      ? row.communities[0] : row.communities;
    return {
      startsAt: row.starts_at,
      location: row.location ?? null,
      topic: community?.topic ?? '',
    };
  }));
  return {
    exploreUpcoming30d: metrics.upcoming30d,
    exploreRegions: metrics.regions,
    exploreActiveCategories: metrics.activeCategories,
  };
}

async function getShortsMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  shorts: number | null;
  shortsLikes: number | null;
  shortsComments: number | null;
  shortsOpenReports: number | null;
}> {
  const unavailable = {
    shorts: null, shortsLikes: null, shortsComments: null, shortsOpenReports: null,
  };
  const CAP = 1000;
  const { data: media, error: mediaError } = await supabase
    .from('post_media')
    .select('post_id')
    .eq('media_type', 'video')
    .limit(CAP);
  if (mediaError || !media) return unavailable;
  const postIds = [...new Set(
    (media as any[]).map((row) => row.post_id as string).filter(Boolean),
  )];
  if (postIds.length === 0) {
    return { shorts: 0, shortsLikes: 0, shortsComments: 0, shortsOpenReports: 0 };
  }
  const [likes, comments, reports] = await Promise.all([
    supabase.from('likes').select('post_id').in('post_id', postIds).limit(5000),
    supabase.from('comments').select('post_id').in('post_id', postIds).limit(5000),
    supabase.from('reports').select('target_id')
      .eq('target_type', 'post')
      .in('status', ['open', 'reviewing'])
      .in('target_id', postIds)
      .limit(5000),
  ]);
  if (likes.error || comments.error || reports.error) return unavailable;
  const metrics = summarizeShortsMetrics({
    videoPostIds: postIds,
    likePostIds: (likes.data ?? []).map((row: any) => row.post_id as string),
    commentPostIds: (comments.data ?? []).map((row: any) => row.post_id as string),
    openReportTargetIds: (reports.data ?? []).map((row: any) => row.target_id as string),
  });
  return {
    shorts: metrics.shorts,
    shortsLikes: metrics.likes,
    shortsComments: metrics.comments,
    shortsOpenReports: metrics.openReports,
  };
}

async function getMeetupDetailMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  meetupUpcoming30d: number | null;
  meetupFillRate: number | null;
  meetupFullUpcoming: number | null;
  meetupReviewAverage: number | null;
}> {
  const unavailable = {
    meetupUpcoming30d: null, meetupFillRate: null,
    meetupFullUpcoming: null, meetupReviewAverage: null,
  };
  const now = new Date();
  const horizon = new Date(now.getTime() + 30 * 24 * 3600_000);
  const { data: events, error: eventsError } = await supabase
    .from('community_events')
    .select('id,starts_at,capacity,event_rsvps(status)')
    .gte('starts_at', now.toISOString())
    .lte('starts_at', horizon.toISOString())
    .order('starts_at', { ascending: true })
    .limit(1000);
  if (eventsError || !events) return unavailable;
  // Reviews live in event_reviews (meetups unit migration); before it
  // is applied only the review average stays preparing, the supply
  // metrics above still connect.
  const { data: reviews, error: reviewsError } = await supabase
    .from('event_reviews')
    .select('rating')
    .limit(5000);
  const metrics = summarizeMeetupDetailMetrics({
    now,
    events: (events as any[]).map((row) => ({
      startsAt: row.starts_at,
      capacity: row.capacity ?? null,
      goingCount: (Array.isArray(row.event_rsvps) ? row.event_rsvps : [])
        .filter((rsvp: any) => rsvp.status === 'going').length,
    })),
    reviewRatings: reviewsError || !reviews
      ? []
      : (reviews as any[]).map((row) => row.rating as number),
  });
  return {
    meetupUpcoming30d: metrics.upcoming30d,
    meetupFillRate: metrics.fillRatePercent,
    meetupFullUpcoming: metrics.fullUpcoming,
    meetupReviewAverage: reviewsError ? null : metrics.reviewAverage,
  };
}

async function getChallengeDetailMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  challengeActive: number | null;
  challengeTodayCheckins: number | null;
  challengePhotoCheckins: number | null;
  challengeCheerComments: number | null;
  challengeCompletionRate: number | null;
}> {
  const unavailable = {
    challengeActive: null, challengeTodayCheckins: null,
    challengePhotoCheckins: null, challengeCheerComments: null,
    challengeCompletionRate: null,
  };
  const [challengesResult, participantsResult] = await Promise.all([
    supabase.from('challenges').select('id,starts_on,ends_on').limit(1000),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id').limit(5000),
  ]);
  if (challengesResult.error || participantsResult.error
    || !challengesResult.data || !participantsResult.data) {
    return unavailable;
  }
  // Rejected check-ins stop counting once the review column exists;
  // before the challenge tools migration every check-in counts.
  let checkinsResult = await supabase
    .from('challenge_checkins')
    .select('challenge_id,user_id,checkin_date,photo_path,review_status')
    .limit(5000);
  if (checkinsResult.error) {
    checkinsResult = await supabase
      .from('challenge_checkins')
      .select('challenge_id,user_id,checkin_date,photo_path')
      .limit(5000) as typeof checkinsResult;
  }
  if (checkinsResult.error || !checkinsResult.data) return unavailable;
  // Cheer volume connects the detail unit; the table does not exist
  // before its migration, so only this metric stays preparing.
  const { count: cheerCount, error: cheerError } = await supabase
    .from('challenge_checkin_comments')
    .select('id', { count: 'exact', head: true });
  const metrics = summarizeChallengeDetailMetrics({
    today: localDateString(),
    challenges: (challengesResult.data as any[]).map((row) => ({
      id: row.id, startsOn: row.starts_on, endsOn: row.ends_on,
    })),
    participants: (participantsResult.data as any[]).map((row) => ({
      challengeId: row.challenge_id, userId: row.user_id,
    })),
    checkins: (checkinsResult.data as any[]).map((row) => ({
      challengeId: row.challenge_id,
      userId: row.user_id,
      checkinDate: row.checkin_date,
      hasPhoto: !!row.photo_path,
      reviewStatus: row.review_status ?? null,
    })),
    cheerComments: cheerError ? null : cheerCount ?? null,
  });
  return {
    challengeActive: metrics.activeChallenges,
    challengeTodayCheckins: metrics.todayCheckins,
    challengePhotoCheckins: metrics.photoCheckins,
    challengeCheerComments: metrics.cheerComments,
    challengeCompletionRate: metrics.completionRatePercent,
  };
}

async function getGroupDetailMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  groupActive30d: number | null;
  groupCategorizedPosts: number | null;
  groupPhotoPosts: number | null;
  groupPendingJoins: number | null;
  groupWithUpcoming: number | null;
}> {
  const unavailable = {
    groupActive30d: null, groupCategorizedPosts: null,
    groupPhotoPosts: null, groupPendingJoins: null,
    groupWithUpcoming: null,
  };
  const [communitiesResult, membersResult, postsResult, eventsResult] =
    await Promise.all([
      supabase.from('communities').select('id,status').limit(1000),
      supabase.from('community_members')
        .select('community_id,status,created_at').limit(5000),
      supabase.from('community_posts')
        .select('community_id,created_at').limit(5000),
      supabase.from('community_events')
        .select('community_id,starts_at').limit(5000),
    ]);
  if (communitiesResult.error || membersResult.error || postsResult.error
    || eventsResult.error || !communitiesResult.data || !membersResult.data
    || !postsResult.data || !eventsResult.data) {
    return unavailable;
  }
  // Category/photo volume connects the detail unit; the columns do
  // not exist before its migration, so only those metrics stay
  // preparing while activity/pending/upcoming already connect.
  const [categorizedResult, photoResult] = await Promise.all([
    supabase.from('community_posts')
      .select('id', { count: 'exact', head: true })
      .neq('category', 'general'),
    supabase.from('community_posts')
      .select('id', { count: 'exact', head: true })
      .not('photo_path', 'is', null),
  ]);
  const metrics = summarizeGroupDetailMetrics({
    communities: (communitiesResult.data as any[]).map((row) => ({
      id: row.id, status: row.status ?? null,
    })),
    members: (membersResult.data as any[]).map((row) => ({
      communityId: row.community_id, status: row.status,
      createdAt: row.created_at,
    })),
    posts: (postsResult.data as any[]).map((row) => ({
      communityId: row.community_id, createdAt: row.created_at,
    })),
    events: (eventsResult.data as any[]).map((row) => ({
      communityId: row.community_id, startsAt: row.starts_at,
    })),
    categorizedPosts: categorizedResult.error
      ? null : categorizedResult.count ?? null,
    photoPosts: photoResult.error ? null : photoResult.count ?? null,
  });
  return {
    groupActive30d: metrics.activeGroups30d,
    groupCategorizedPosts: metrics.categorizedPosts,
    groupPhotoPosts: metrics.photoPosts,
    groupPendingJoins: metrics.pendingJoinRequests,
    groupWithUpcoming: metrics.groupsWithUpcoming,
  };
}

async function getMyMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<MyAdminMetrics> {
  const { data, error } = await supabase.rpc('admin_my_metrics');
  if (error || !data) return { ...MY_ADMIN_UNAVAILABLE };
  return summarizeMyAdminMetrics(data);
}

async function getComposeMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<ComposeAdminMetrics> {
  const { data, error } = await supabase.rpc('admin_compose_metrics');
  if (error || !data) return { ...COMPOSE_ADMIN_UNAVAILABLE };
  return summarizeComposeAdminMetrics(data);
}

async function getCommunityMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  communityActiveGroups: number | null;
  communityNewGroups30d: number | null;
  communityPopularReactions7d: number | null;
  communityBoardPosts7d: number | null;
}> {
  const unavailable = {
    communityActiveGroups: null, communityNewGroups30d: null,
    communityPopularReactions7d: null, communityBoardPosts7d: null,
  };
  const [communitiesResult, postsResult, boardResult] = await Promise.all([
    supabase.from('communities').select('status,created_at').limit(1000),
    supabase.from('posts')
      .select('created_at,likes(user_id),comments(id)')
      .gte('created_at',
        new Date(Date.now() - 7 * 24 * 3600_000).toISOString())
      .limit(1000),
    supabase.from('community_posts').select('created_at')
      .gte('created_at',
        new Date(Date.now() - 7 * 24 * 3600_000).toISOString())
      .limit(5000),
  ]);
  if (communitiesResult.error || postsResult.error || boardResult.error
    || !communitiesResult.data || !postsResult.data || !boardResult.data) {
    return unavailable;
  }
  const metrics = summarizeCommunityAdminMetrics({
    now: new Date(),
    communities: (communitiesResult.data as any[]).map((row) => ({
      status: row.status ?? null, createdAt: row.created_at ?? null,
    })),
    posts: (postsResult.data as any[]).map((row) => ({
      createdAt: row.created_at,
      likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
      commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
    })),
    boardPosts: (boardResult.data as any[]).map((row) => ({
      createdAt: row.created_at,
    })),
  });
  return {
    communityActiveGroups: metrics.activeGroups,
    communityNewGroups30d: metrics.newGroups30d,
    communityPopularReactions7d: metrics.popularReactions7d,
    communityBoardPosts7d: metrics.boardPosts7d,
  };
}

async function getInviteMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  invites7d: number | null;
  invites30d: number | null;
  inviteCommunityJoins: number | null;
  inviteFriendJoins: number | null;
  distinctInviters: number | null;
}> {
  const unavailable = {
    invites7d: null, invites30d: null, inviteCommunityJoins: null,
    inviteFriendJoins: null, distinctInviters: null,
  };
  const { data, error } = await supabase
    .from('referrals')
    .select('referrer_id,community_id,created_at')
    .order('created_at', { ascending: false })
    .limit(5000);
  if (error || !data) return unavailable;
  const metrics = summarizeAdminInviteMetrics((data as any[]).map((row) => ({
    referrerId: row.referrer_id as string,
    communityId: (row.community_id ?? null) as string | null,
    createdAt: row.created_at as string,
  })));
  return {
    invites7d: metrics.last7d,
    invites30d: metrics.last30d,
    inviteCommunityJoins: metrics.communityLinked,
    inviteFriendJoins: metrics.friendOnly,
    distinctInviters: metrics.distinctInviters,
  };
}

async function getAchievementMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  achievementMembers: number | null;
  achievementsEarned: number | null;
  averageLevel: number | null;
  level3PlusMembers: number | null;
}> {
  const unavailable = {
    achievementMembers: null, achievementsEarned: null,
    averageLevel: null, level3PlusMembers: null,
  };
  const [profiles, posts, follows, memberships, rsvps, referrals] =
    await Promise.all([
      supabase.from('profiles').select('id').limit(1000),
      supabase.from('posts').select('user_id').limit(5000),
      supabase.from('follows').select('followed_id')
        .eq('status', 'active').limit(5000),
      supabase.from('community_members').select('user_id')
        .eq('status', 'active').limit(5000),
      supabase.from('event_rsvps').select('user_id')
        .eq('status', 'going').limit(5000),
      supabase.from('referrals').select('referrer_id').limit(5000),
    ]);
  const results = [profiles, posts, follows, memberships, rsvps, referrals];
  if (results.some((result) => result.error || !result.data)) {
    return unavailable;
  }
  const tally = (rows: any[], key: string) => {
    const counts = new Map<string, number>();
    rows.forEach((row) => {
      const id = row[key] as string | null;
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    });
    return counts;
  };
  const postCounts = tally(posts.data as any[], 'user_id');
  const followerCounts = tally(follows.data as any[], 'followed_id');
  const communityCounts = tally(memberships.data as any[], 'user_id');
  const rsvpCounts = tally(rsvps.data as any[], 'user_id');
  const inviteCounts = tally(referrals.data as any[], 'referrer_id');
  const perMember = (profiles.data as any[]).map((profile) =>
    evaluateAchievements({
      posts: postCounts.get(profile.id) ?? 0,
      followers: followerCounts.get(profile.id) ?? 0,
      communities: communityCounts.get(profile.id) ?? 0,
      meetupsGoing: rsvpCounts.get(profile.id) ?? 0,
      challengeBadges: null,
      invited: inviteCounts.get(profile.id) ?? 0,
    }));
  const metrics = summarizeAdminAchievementMetrics(perMember);
  return {
    achievementMembers: metrics.membersWithAchievement,
    achievementsEarned: metrics.totalEarned,
    averageLevel: metrics.averageLevel,
    level3PlusMembers: metrics.level3Plus,
  };
}

async function getSafetyMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  safetyReportsTotal: number | null;
  safetyReports7d: number | null;
  safetyReportsPending: number | null;
  safetyReportsClosed: number | null;
  safetyReportsClosedRate: number | null;
  safetyTopReasonCount: number | null;
}> {
  const unavailable = {
    safetyReportsTotal: null, safetyReports7d: null,
    safetyReportsPending: null, safetyReportsClosed: null,
    safetyReportsClosedRate: null, safetyTopReasonCount: null,
  };
  // Aggregate inputs only: no reporter/target ids, no snapshots.
  const { data, error } = await supabase
    .from('reports')
    .select('reason,status,created_at')
    .order('created_at', { ascending: false })
    .limit(5000);
  if (error || !data) return unavailable;
  const metrics = summarizeAdminSafetyMetrics((data as any[]).map((row) => ({
    reason: row.reason ?? '',
    status: row.status as string,
    createdAt: row.created_at as string,
  })));
  return {
    safetyReportsTotal: metrics.total,
    safetyReports7d: metrics.last7d,
    safetyReportsPending: metrics.pending,
    safetyReportsClosed: metrics.closed,
    // Percent for the stat card; null (preparing) with no reports.
    safetyReportsClosedRate: metrics.closedRate === null
      ? null
      : Math.round(metrics.closedRate * 100),
    safetyTopReasonCount: metrics.topReasonCount,
  };
}

async function getOnboardingMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<{
  onboardingWithInterests: number | null;
  onboardingWithCity: number | null;
  onboardingCompleted7d: number | null;
  onboardingNotStarted: number | null;
}> {
  const unavailable = {
    onboardingWithInterests: null, onboardingWithCity: null,
    onboardingCompleted7d: null, onboardingNotStarted: null,
  };
  // Aggregate inputs only: interest count and stamps, no identities.
  const { data, error } = await supabase
    .from('profiles')
    .select('interests,city,onboarding_completed_at,onboarding_skipped_at')
    .limit(5000);
  if (error || !data) return unavailable;
  const metrics = summarizeAdminOnboardingMetrics((data as any[]).map((row) => ({
    interestCount: Array.isArray(row.interests) ? row.interests.length : 0,
    hasCity: typeof row.city === 'string' && row.city.trim().length > 0,
    completedAt: row.onboarding_completed_at ?? null,
    skippedAt: row.onboarding_skipped_at ?? null,
  })));
  return {
    onboardingWithInterests: metrics.withInterests,
    onboardingWithCity: metrics.withCity,
    onboardingCompleted7d: metrics.completed7d,
    onboardingNotStarted: metrics.notStarted,
  };
}


async function getBatchMetrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<BatchAdminMetrics> {
  const today = new Date().toISOString().slice(0, 10);
  const [comments, follows, meetups, participants] = await Promise.all([
    supabase.from('comments')
      .select('created_at,parent_id,user_id')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('follows')
      .select('created_at,follower_id')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('community_events').select('id', { count: 'exact', head: true })
      .gte('starts_at', new Date().toISOString()),
    supabase.from('challenge_participants')
      .select('user_id,challenges!inner(starts_on,ends_on)')
      .lte('challenges.starts_on', today)
      .gte('challenges.ends_on', today)
      .limit(5000),
  ]);
  if (comments.error && follows.error && meetups.error && participants.error) {
    return BATCH_ADMIN_UNAVAILABLE;
  }
  return summarizeBatchAdminMetrics({
    comments: comments.error || !comments.data ? null
      : (comments.data as any[]).map((row) => ({
        createdAt: row.created_at,
        parentId: row.parent_id ?? null,
        authorId: row.user_id,
      })),
    follows: follows.error || !follows.data ? null
      : (follows.data as any[]).map((row) => ({
        createdAt: row.created_at,
        followerId: row.follower_id,
      })),
    upcomingMeetups: meetups.error ? null : meetups.count ?? null,
    activeChallengeMembers: participants.error || !participants.data ? null
      : new Set((participants.data as any[]).map((row) => row.user_id)).size,
  });
}

async function getBatch2Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch2AdminMetrics> {
  const [saved, follows, posts] = await Promise.all([
    supabase.from('saved_posts')
      .select('created_at,user_id,posts(post_media(media_type))')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('follows')
      .select('followed_id,status')
      .limit(5000),
    supabase.from('posts')
      .select('created_at,user_id')
      .order('created_at', { ascending: false }).limit(5000),
  ]);
  if (saved.error && follows.error && posts.error) {
    return BATCH2_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch2AdminMetrics({
    saved: saved.error || !saved.data ? null
      : (saved.data as any[]).map((row) => {
        const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
        const media = Array.isArray(post?.post_media) ? post.post_media : [];
        return {
          createdAt: row.created_at,
          userId: row.user_id,
          hasPhoto: media.some((m: any) => m.media_type === 'image'),
        };
      }),
    follows: follows.error || !follows.data ? null
      : (follows.data as any[]).map((row) => ({
        followedId: row.followed_id,
        status: row.status ?? 'active',
      })),
    posts: posts.error || !posts.data ? null
      : (posts.data as any[]).map((row) => ({
        createdAt: row.created_at,
        authorId: row.user_id,
      })),
  });
}

async function getBatch3Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch3AdminMetrics> {
  const [reviews, boardPosts, events, challenges, participants] =
    await Promise.all([
      supabase.from('event_reviews')
        .select('created_at,event_id')
        .order('created_at', { ascending: false }).limit(5000),
      supabase.from('community_posts')
        .select('created_at,community_id')
        .order('created_at', { ascending: false }).limit(5000),
      supabase.from('community_events')
        .select('community_id,starts_at')
        .order('starts_at', { ascending: false }).limit(5000),
      supabase.from('challenges')
        .select('id,starts_on,ends_on,status').limit(5000),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id').limit(5000),
    ]);
  if (reviews.error && boardPosts.error && events.error
    && challenges.error && participants.error) {
    return BATCH3_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch3AdminMetrics({
    reviews: reviews.error || !reviews.data ? null
      : (reviews.data as any[]).map((row) => ({
        createdAt: row.created_at,
        eventId: row.event_id,
      })),
    boardPosts: boardPosts.error || !boardPosts.data ? null
      : (boardPosts.data as any[]).map((row) => ({
        createdAt: row.created_at,
        communityId: row.community_id,
      })),
    events: events.error || !events.data ? null
      : (events.data as any[]).map((row) => ({
        communityId: row.community_id,
        startsAt: row.starts_at,
      })),
    challenges: challenges.error || !challenges.data ? null
      : (challenges.data as any[]).map((row) => ({
        id: row.id,
        startsOn: row.starts_on,
        endsOn: row.ends_on,
        status: row.status ?? 'active',
      })),
    participants: participants.error || !participants.data ? null
      : (participants.data as any[]).map((row) => ({
        challengeId: row.challenge_id,
        userId: row.user_id,
      })),
    today: localDateString(),
  });
}

async function getBatch4Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch4AdminMetrics> {
  const [notifications, messages, profiles] = await Promise.all([
    supabase.from('notifications')
      .select('type,actor_id,post_id,event_id,community_id,challenge_id,read_at,created_at')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('messages')
      .select('created_at,pinned_at,reply_to_id')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('profiles')
      .select('username,visibility').limit(5000),
  ]);
  // community_id/challenge_id/pinned_at/reply_to_id arrive with
  // later migrations; a missing column reads as preparing (null)
  // for that unit instead of a fake 0.
  if (notifications.error && messages.error && profiles.error) {
    return BATCH4_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch4AdminMetrics({
    notifications: notifications.error || !notifications.data ? null
      : (notifications.data as any[]).map((row) => ({
        type: row.type,
        actorId: row.actor_id ?? null,
        postId: row.post_id ?? null,
        eventId: row.event_id ?? null,
        communityId: row.community_id ?? null,
        challengeId: row.challenge_id ?? null,
        readAt: row.read_at ?? null,
        createdAt: row.created_at,
      })),
    messages: messages.error || !messages.data ? null
      : (messages.data as any[]).map((row) => ({
        createdAt: row.created_at,
        pinnedAt: row.pinned_at ?? null,
        replyToId: row.reply_to_id ?? null,
      })),
    profiles: profiles.error || !profiles.data ? null
      : (profiles.data as any[]).map((row) => ({
        username: row.username ?? null,
        visibility: row.visibility ?? null,
      })),
  });
}

async function getBatch5Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch5AdminMetrics> {
  const [posts, events] = await Promise.all([
    supabase.from('posts')
      .select('created_at,user_id,post_topics(topic)')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('community_events')
      .select('starts_at,location')
      .order('starts_at', { ascending: false }).limit(5000),
  ]);
  if (posts.error && events.error) {
    return BATCH5_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch5AdminMetrics({
    posts: posts.error || !posts.data ? null
      : (posts.data as any[]).map((row) => ({
        createdAt: row.created_at,
        authorId: row.user_id ?? null,
        topics: Array.isArray(row.post_topics)
          ? row.post_topics.map((entry: any) => entry.topic).filter(Boolean)
          : [],
      })),
    events: events.error || !events.data ? null
      : (events.data as any[]).map((row) => ({
        startsAt: row.starts_at,
        location: row.location ?? null,
      })),
    categoryTopics: EXPLORE_CATEGORIES.flatMap((c) => [...c.topics]),
  });
}

async function getBatch6Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch6AdminMetrics> {
  const [events, challenges, participants, checkins, boardPosts] =
    await Promise.all([
      supabase.from('community_events')
        .select('starts_at,created_by')
        .order('starts_at', { ascending: false }).limit(5000),
      supabase.from('challenges').select('id,starts_on,ends_on').limit(1000),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id').limit(5000),
      supabase.from('challenge_checkins')
        .select('challenge_id,user_id,checkin_date').limit(5000),
      supabase.from('community_posts')
        .select('community_id,user_id,created_at')
        .order('created_at', { ascending: false }).limit(5000),
    ]);
  if (events.error && challenges.error && boardPosts.error) {
    return BATCH6_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch6AdminMetrics({
    events: events.error || !events.data ? null
      : (events.data as any[]).map((row) => ({
        startsAt: row.starts_at,
        createdBy: row.created_by ?? null,
      })),
    challenges: challenges.error || !challenges.data ? null
      : (challenges.data as any[]).map((row) => ({
        id: row.id, startsOn: row.starts_on, endsOn: row.ends_on,
      })),
    participants: participants.error || !participants.data ? null
      : (participants.data as any[]).map((row) => ({
        challengeId: row.challenge_id, userId: row.user_id,
      })),
    checkins: checkins.error || !checkins.data ? null
      : (checkins.data as any[]).map((row) => ({
        challengeId: row.challenge_id,
        userId: row.user_id,
        checkinDate: row.checkin_date,
      })),
    boardPosts: boardPosts.error || !boardPosts.data ? null
      : (boardPosts.data as any[]).map((row) => ({
        communityId: row.community_id,
        authorId: row.user_id ?? null,
        createdAt: row.created_at,
      })),
    today: localDateString(),
  });
}

async function getBatch7Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch7AdminMetrics> {
  const [posts, profiles, events, rsvps] = await Promise.all([
    supabase.from('posts')
      .select('body,created_at,user_id')
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('profiles')
      .select('visibility,interests,city').limit(5000),
    supabase.from('community_events')
      .select('id,starts_at')
      .order('starts_at', { ascending: false }).limit(5000),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status').limit(5000),
  ]);
  if (posts.error && profiles.error && events.error) {
    return BATCH7_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch7AdminMetrics({
    posts: posts.error || !posts.data ? null
      : (posts.data as any[]).map((row) => ({
        body: row.body ?? '',
        createdAt: row.created_at,
        authorId: row.user_id ?? null,
      })),
    profiles: profiles.error || !profiles.data ? null
      : (profiles.data as any[]).map((row) => ({
        visibility: row.visibility ?? null,
        interests: Array.isArray(row.interests) ? row.interests : [],
        city: row.city ?? null,
      })),
    events: events.error || !events.data ? null
      : (events.data as any[]).map((row) => ({
        id: row.id, startsAt: row.starts_at,
      })),
    rsvps: rsvps.error || !rsvps.data ? null
      : (rsvps.data as any[]).map((row) => ({
        eventId: row.event_id, userId: row.user_id, status: row.status,
      })),
  });
}

async function getBatch8Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch8AdminMetrics> {
  const [media, board] = await Promise.all([
    supabase.from('post_media')
      .select('post_id,user_id,media_type,created_at')
      .order('created_at', { ascending: false }).limit(5000),
    // category/photo_path arrive with the group detail migration;
    // before it this read errors and the review-photo metrics
    // stay preparing instead of showing a fake 0.
    supabase.from('community_posts')
      .select('community_id,category,photo_path,created_at')
      .order('created_at', { ascending: false }).limit(5000),
  ]);
  if (media.error && board.error) return BATCH8_ADMIN_UNAVAILABLE;
  return summarizeBatch8AdminMetrics({
    media: media.error || !media.data ? null
      : (media.data as any[]).map((row) => ({
        postId: row.post_id,
        userId: row.user_id ?? null,
        mediaType: row.media_type,
        createdAt: row.created_at,
      })),
    board: board.error || !board.data ? null
      : (board.data as any[]).map((row) => ({
        communityId: row.community_id,
        category: row.category ?? null,
        hasPhoto: !!row.photo_path,
        createdAt: row.created_at,
      })),
  });
}

async function getBatch9Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch9AdminMetrics> {
  const since60d = new Date(Date.now() - 60 * 24 * 3600_000).toISOString();
  const [posts, checkins, events] = await Promise.all([
    supabase.from('posts')
      .select('created_at,user_id,post_topics(topic)')
      .gte('created_at', since60d)
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('challenge_checkins')
      .select('user_id,checkin_date')
      .gte('checkin_date', since60d.slice(0, 10))
      .order('checkin_date', { ascending: false }).limit(5000),
    // price_krw arrives with the monetization migration; before
    // it this read errors and the meetup metrics stay preparing
    // instead of showing a fake 0.
    supabase.from('community_events')
      .select('starts_at,capacity,price_krw,communities(topic),event_rsvps(status)')
      .order('starts_at', { ascending: false }).limit(1000),
  ]);
  if (posts.error && checkins.error && events.error) {
    return BATCH9_ADMIN_UNAVAILABLE;
  }
  const activity = posts.error && checkins.error ? null : [
    ...(posts.error || !posts.data ? [] : (posts.data as any[]).map((row) => ({
      userId: row.user_id ?? null, createdAt: row.created_at,
    }))),
    ...(checkins.error || !checkins.data ? []
      : (checkins.data as any[]).map((row) => ({
        userId: row.user_id ?? null,
        createdAt: `${row.checkin_date}T12:00:00`,
      }))),
  ];
  return summarizeBatch9AdminMetrics({
    activity,
    topics: posts.error || !posts.data ? null
      : (posts.data as any[]).flatMap((row) => (
        (Array.isArray(row.post_topics) ? row.post_topics : [])
          .filter((entry: any) => entry?.topic)
          .map((entry: any) => ({
            topic: entry.topic, createdAt: row.created_at,
          }))
      )),
    meetups: events.error || !events.data ? null
      : (events.data as any[]).map((row) => ({
        topic: row.communities?.topic ?? '',
        startsAt: row.starts_at,
        capacity: row.capacity ?? null,
        goingCount: (Array.isArray(row.event_rsvps) ? row.event_rsvps : [])
          .filter((rsvp: any) => rsvp.status === 'going').length,
        priceKrw: row.price_krw ?? 0,
      })),
  });
}

async function getBatch10Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch10AdminMetrics> {
  const today = localDateString();
  const [events, challengeRows, marks] = await Promise.all([
    supabase.from('community_events')
      .select('community_id,starts_at')
      .gte('starts_at', new Date().toISOString())
      .order('starts_at', { ascending: true }).limit(1000),
    supabase.from('challenges')
      .select('id,title,topic,starts_on,ends_on')
      .lt('ends_on', today)
      .order('ends_on', { ascending: false }).limit(100),
    // event_attendance arrives with the trust migration; before
    // it this read errors and the attendance metrics stay
    // preparing instead of showing a fake 0.
    supabase.from('event_attendance')
      .select('status,updated_at')
      .order('updated_at', { ascending: false }).limit(5000),
  ]);
  if (events.error && challengeRows.error && marks.error) {
    return BATCH10_ADMIN_UNAVAILABLE;
  }
  let hall: ReturnType<typeof buildHallOfFame> | null = null;
  if (!challengeRows.error && challengeRows.data) {
    if (challengeRows.data.length === 0) {
      hall = [];
    } else {
      const seedIds = new Set<string>();
      const { data: seedRows } = await supabase
        .from('challenges').select('id,is_seed')
        .in('id', challengeRows.data.map((row: any) => row.id));
      (seedRows ?? []).forEach((row: any) => {
        if (row.is_seed) seedIds.add(row.id);
      });
      let checkinQuery = await supabase
        .from('challenge_checkins')
        .select('challenge_id,user_id,checkin_date,review_status')
        .in('challenge_id', challengeRows.data.map((row: any) => row.id))
        .limit(10000);
      if (checkinQuery.error) {
        checkinQuery = await supabase
          .from('challenge_checkins')
          .select('challenge_id,user_id,checkin_date')
          .in('challenge_id', challengeRows.data.map((row: any) => row.id))
          .limit(10000) as typeof checkinQuery;
      }
      if (!checkinQuery.error && checkinQuery.data) {
        hall = buildHallOfFame(
          (challengeRows.data as any[]).map((row) => ({
            id: row.id,
            title: row.title ?? '',
            topic: row.topic ?? '',
            startsOn: row.starts_on,
            endsOn: row.ends_on,
            totalDays: Math.max(1, Math.round(
              (Date.parse(`${row.ends_on}T12:00:00`)
                - Date.parse(`${row.starts_on}T12:00:00`)) / 86400000,
            ) + 1),
            seed: seedIds.has(row.id),
          })),
          (checkinQuery.data as any[]).map((row) => ({
            challengeId: row.challenge_id,
            userId: row.user_id,
            checkinDate: row.checkin_date,
            reviewStatus: row.review_status ?? null,
          })),
          Number.MAX_SAFE_INTEGER,
        );
      }
    }
  }
  return summarizeBatch10AdminMetrics({
    schedule: events.error || !events.data ? null
      : (events.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        startsAt: row.starts_at,
      })),
    hall,
    attendance: marks.error || !marks.data ? null
      : (marks.data as any[]).map((row) => ({
        status: row.status ?? '',
        updatedAt: row.updated_at ?? null,
      })),
  });
}

async function getBatch11Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch11AdminMetrics> {
  const now = Date.now();
  const dayAgo = new Date(now - 24 * 3600_000).toISOString();
  const weekAgo = new Date(now - 7 * 24 * 3600_000).toISOString();
  const [recentPosts, topicRows, profileReports] = await Promise.all([
    supabase.from('posts')
      .select('user_id,created_at')
      .gte('created_at', dayAgo)
      .order('created_at', { ascending: false }).limit(5000),
    supabase.from('post_topics')
      .select('topic,posts!inner(created_at)')
      .gte('posts.created_at', weekAgo)
      .limit(10000),
    supabase.from('reports')
      .select('status,created_at')
      .eq('target_type', 'profile')
      .order('created_at', { ascending: false }).limit(5000),
  ]);
  if (recentPosts.error && topicRows.error && profileReports.error) {
    return BATCH11_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch11AdminMetrics({
    posts24h: recentPosts.error || !recentPosts.data ? null
      : (recentPosts.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    topics7d: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => row.topic ?? ''),
    categories: EXPLORE_CATEGORIES.map((category) => ({
      id: category.id, topics: [...category.topics],
    })),
    profileReports: profileReports.error || !profileReports.data ? null
      : (profileReports.data as any[]).map((row) => ({
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch12Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch12AdminMetrics> {
  const now = Date.now();
  const monthAgo = new Date(now - 30 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const sixtyDaysAgo = new Date(
    Date.parse(`${today}T00:00:00Z`) - 60 * 24 * 3600_000,
  ).toISOString().slice(0, 10);
  const [waitlistRows, boardRows, checkinRows] = await Promise.all([
    supabase.from('event_rsvps')
      .select('event_id,community_events!inner(starts_at)')
      .eq('status', 'waitlisted')
      .gte('community_events.starts_at', new Date(now).toISOString())
      .limit(10000),
    supabase.from('community_posts')
      .select('community_id,user_id')
      .gte('created_at', monthAgo)
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,challenge_id,checkin_date,review_status')
        .gte('checkin_date', sixtyDaysAgo)
        .limit(10000);
      if (query.error && isChallengeToolsUnavailable(query.error)) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,challenge_id,checkin_date')
          .gte('checkin_date', sixtyDaysAgo)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (waitlistRows.error && boardRows.error && checkinRows.error) {
    return BATCH12_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch12AdminMetrics({
    waitlist: waitlistRows.error || !waitlistRows.data ? null
      : (waitlistRows.data as any[]).map((row) => {
        const event = Array.isArray(row.community_events)
          ? row.community_events[0] : row.community_events;
        return {
          eventId: row.event_id ?? '',
          startsAt: event?.starts_at ?? '',
        };
      }),
    boardPosts30d: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
      })),
    checkins60d: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        challengeId: row.challenge_id ?? '',
        checkinDate: row.checkin_date ?? '',
        reviewStatus: row.review_status ?? null,
      })),
    today,
  });
}

async function getBatch13Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch13AdminMetrics> {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * 24 * 3600_000).toISOString();
  const [postRows, eventRows, profileRows] = await Promise.all([
    supabase.from('posts')
      .select('user_id,body,created_at')
      .gte('created_at', weekAgo)
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('location,starts_at,is_seed')
        .gte('starts_at', new Date(now).toISOString())
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('location,starts_at')
          .gte('starts_at', new Date(now).toISOString())
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('profiles')
      .select('interests')
      .limit(1000),
  ]);
  if (postRows.error && eventRows.error && profileRows.error) {
    return BATCH13_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch13AdminMetrics({
    recentPosts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    upcomingMeetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        location: row.location ?? null,
        startsAt: row.starts_at ?? '',
        seed: Boolean(row.is_seed),
      })),
    profileInterests: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => (
        Array.isArray(row.interests) ? row.interests : []
      )),
    today: localDateString(),
  });
}

async function getBatch14Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch14AdminMetrics> {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * 24 * 3600_000).toISOString();
  const monthAgo = new Date(now - 30 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const weekAgoDate = new Date(
    Date.parse(`${today}T00:00:00Z`) - 6 * 24 * 3600_000,
  ).toISOString().slice(0, 10);
  const [rsvpRows, memberRows, boardRows, photoRows] = await Promise.all([
    supabase.from('event_rsvps')
      .select('event_id,user_id,community_events!inner(starts_at),profiles(interests)')
      .eq('status', 'going')
      .gte('community_events.starts_at', new Date(now).toISOString())
      .limit(10000),
    supabase.from('community_members')
      .select('community_id,created_at')
      .eq('status', 'active')
      .gte('created_at', weekAgo)
      .limit(10000),
    supabase.from('community_posts')
      .select('body,created_at')
      .gte('created_at', monthAgo)
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,challenge_id,checkin_date,review_status')
        .not('photo_path', 'is', null)
        .gte('checkin_date', weekAgoDate)
        .limit(10000);
      if (query.error && isChallengeToolsUnavailable(query.error)) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,challenge_id,checkin_date')
          .not('photo_path', 'is', null)
          .gte('checkin_date', weekAgoDate)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (rsvpRows.error && memberRows.error && boardRows.error
    && photoRows.error) {
    return BATCH14_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch14AdminMetrics({
    upcomingAttendees: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => {
        const profile = Array.isArray(row.profiles)
          ? row.profiles[0] : row.profiles;
        return {
          eventId: row.event_id ?? '',
          userId: row.user_id ?? '',
          interests: Array.isArray(profile?.interests)
            ? profile.interests : [],
        };
      }),
    recentMemberships: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    recentBoardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    photoCheckins: photoRows.error || !photoRows.data ? null
      : (photoRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        challengeId: row.challenge_id ?? '',
        checkinDate: row.checkin_date ?? '',
        reviewStatus: row.review_status ?? null,
      })),
    today,
  });
}

async function getBatch15Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch15AdminMetrics> {
  const now = Date.now();
  const monthAgo = new Date(now - 30 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const weekAgoDate = new Date(
    Date.parse(`${today}T00:00:00Z`) - 6 * 24 * 3600_000,
  ).toISOString().slice(0, 10);
  const [eventRows, boardRows, pendingRows, checkinRows, reviewRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('community_events')
          .select('created_by,capacity,starts_at,is_seed,event_rsvps(status)')
          .gte('starts_at', new Date(now).toISOString())
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('created_by,capacity,starts_at,event_rsvps(status)')
            .gte('starts_at', new Date(now).toISOString())
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('community_posts')
        .select('community_id,user_id,created_at')
        .gte('created_at', monthAgo)
        .limit(10000),
      supabase.from('community_members')
        .select('community_id')
        .eq('status', 'pending')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,checkin_date,review_status')
          .gte('checkin_date', weekAgoDate)
          .limit(10000);
        if (query.error && isChallengeToolsUnavailable(query.error)) {
          query = await supabase.from('challenge_checkins')
            .select('challenge_id,user_id,checkin_date')
            .gte('checkin_date', weekAgoDate)
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_checkins')
        .select('id')
        .eq('review_status', 'pending')
        .limit(10000),
    ]);
  if (eventRows.error && boardRows.error && pendingRows.error
    && checkinRows.error && reviewRows.error) {
    return BATCH15_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch15AdminMetrics({
    upcomingMeetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          hostId: row.created_by ?? '',
          capacity: row.capacity ?? null,
          goingCount: (Array.isArray(row.event_rsvps)
            ? row.event_rsvps : [])
            .filter((rsvp: any) => rsvp.status === 'going').length,
        })),
    recentBoardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    pendingMemberships: pendingRows.error || !pendingRows.data ? null
      : (pendingRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
      })),
    recentCheckins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
        reviewStatus: row.review_status ?? null,
      })),
    pendingCheckins: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({ id: row.id ?? '' })),
    today,
  });
}

async function getBatch16Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch16AdminMetrics> {
  const now = Date.now();
  const monthAgo = new Date(now - 30 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const [postRows, eventRows, challengeRows] = await Promise.all([
    supabase.from('posts')
      .select('user_id,created_at,likes(user_id),comments(id)')
      .gte('created_at', monthAgo)
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,location,is_seed,communities(topic)')
        .gte('starts_at', new Date(now).toISOString())
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,location,communities(topic)')
          .gte('starts_at', new Date(now).toISOString())
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenges')
      .select('starts_on,ends_on')
      .limit(10000),
  ]);
  if (postRows.error && eventRows.error && challengeRows.error) {
    return BATCH16_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch16AdminMetrics({
    recentPosts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
        commentCount: Array.isArray(row.comments) ? row.comments.length : 0,
      })),
    upcomingMeetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => {
          const community = Array.isArray(row.communities)
            ? row.communities[0] : row.communities;
          return {
            startsAt: row.starts_at ?? '',
            region: regionOfLocation(row.location),
            categoryIds: categoryIdsForTopic(
              community?.topic ?? '', EXPLORE_CATEGORIES),
          };
        }),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
      })),
    today,
  });
}

async function getBatch17Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch17AdminMetrics> {
  const now = Date.now();
  const monthAgo = new Date(now - 30 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const [reviewRows, boardRows, challengeRows] = await Promise.all([
    supabase.from('event_reviews')
      .select('event_id,user_id,created_at')
      .gte('created_at', monthAgo)
      .limit(10000),
    (async () => {
      // Widest read first; missing detail/tools columns drop one
      // level instead of blanking the metric (same board pattern).
      let query = await supabase.from('community_posts')
        .select('community_id,created_at,kind,category,photo_path,pinned_at')
        .gte('created_at', monthAgo)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at,kind,pinned_at')
          .gte('created_at', monthAgo)
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at')
          .gte('created_at', monthAgo)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('starts_on,ends_on,is_seed,challenge_participants(user_id)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('starts_on,ends_on,challenge_participants(user_id)')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (reviewRows.error && boardRows.error && challengeRows.error) {
    return BATCH17_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch17AdminMetrics({
    reviews30d: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    boardPosts30d: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
        kind: row.kind ?? 'post',
        category: row.category ?? 'general',
        hasPhoto: Boolean(row.photo_path),
        pinned: Boolean(row.pinned_at),
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: Boolean(row.is_seed),
        participantCount: Array.isArray(row.challenge_participants)
          ? row.challenge_participants.length : 0,
      })),
    today,
  });
}

async function getBatch18Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch18AdminMetrics> {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const [followRows, postRows, eventRows, challengeRows,
    participantRows, checkinRows] = await Promise.all([
    supabase.from('follows')
      .select('follower_id,followed_id')
      .eq('status', 'active')
      .limit(10000),
    supabase.from('posts')
      .select('user_id,created_at')
      .gte('created_at', weekAgo)
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('location,is_seed')
        .gte('starts_at', new Date(now).toISOString())
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('location')
          .gte('starts_at', new Date(now).toISOString())
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,starts_on,ends_on,is_seed')
        .lte('starts_on', today)
        .gte('ends_on', today)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .lte('starts_on', today)
          .gte('ends_on', today)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('challenge_id,user_id,checkin_date,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,checkin_date')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (followRows.error && eventRows.error && challengeRows.error) {
    return BATCH18_ADMIN_UNAVAILABLE;
  }
  const participantsByChallenge = new Map<string, string[]>();
  if (!participantRows.error && participantRows.data) {
    for (const row of participantRows.data as any[]) {
      const list = participantsByChallenge.get(row.challenge_id) ?? [];
      list.push(row.user_id);
      participantsByChallenge.set(row.challenge_id, list);
    }
  }
  const checkinsByMember = new Map<string, { count: number; today: boolean }>();
  if (!checkinRows.error && checkinRows.data) {
    for (const row of checkinRows.data as any[]) {
      if (row.review_status === 'rejected') continue;
      const key = `${row.challenge_id}:${row.user_id}`;
      const entry = checkinsByMember.get(key) ?? { count: 0, today: false };
      entry.count += 1;
      if (row.checkin_date === today) entry.today = true;
      checkinsByMember.set(key, entry);
    }
  }
  const challengeDataReady = !challengeRows.error && challengeRows.data
    && !participantRows.error && !checkinRows.error;
  return summarizeBatch18AdminMetrics({
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
      })),
    posts7d: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    upcomingMeetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        location: row.location ?? null,
        seed: Boolean(row.is_seed),
      })),
    activeChallenges: !challengeDataReady ? null
      : (challengeRows.data as any[]).map((row) => {
        const startsMs = Date.parse(`${row.starts_on}T00:00:00Z`);
        const endsMs = Date.parse(`${row.ends_on}T00:00:00Z`);
        return {
          startsOn: row.starts_on ?? '',
          endsOn: row.ends_on ?? '',
          totalDays: Number.isNaN(startsMs) || Number.isNaN(endsMs)
            ? 1
            : Math.max(1, Math.round((endsMs - startsMs) / 86400000) + 1),
          seed: Boolean(row.is_seed),
          participants: (participantsByChallenge.get(row.id) ?? [])
            .map((userId) => {
              const entry = checkinsByMember.get(`${row.id}:${userId}`);
              return {
                checkinCount: entry?.count ?? 0,
                checkedInToday: entry?.today ?? false,
              };
            }),
        };
      }),
    today,
  });
}

async function getBatch19Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch19AdminMetrics> {
  const now = Date.now();
  const ninetyAgo = new Date(now - 90 * 24 * 3600_000).toISOString();
  const weekAgo = new Date(now - 7 * 24 * 3600_000).toISOString();
  const [eventRows, markRows, postRows, referralRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,is_seed')
        .gte('starts_at', ninetyAgo)
        .lt('starts_at', new Date(now).toISOString())
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .gte('starts_at', ninetyAgo)
          .lt('starts_at', new Date(now).toISOString())
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_attendance')
      .select('event_id,status')
      .limit(10000),
    supabase.from('posts')
      .select('id,user_id,created_at,post_topics(topic)')
      .gte('created_at', weekAgo)
      .limit(10000),
    supabase.from('referrals')
      .select('referrer_id,created_at')
      .limit(10000),
  ]);
  if (eventRows.error && postRows.error && referralRows.error) {
    return BATCH19_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch19AdminMetrics({
    groupMeetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        seed: Boolean(row.is_seed),
      })),
    attendanceMarks: markRows.error || !markRows.data ? null
      : (markRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        status: row.status ?? '',
      })),
    topicRows: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).flatMap((row) => (
        (Array.isArray(row.post_topics) ? row.post_topics : [])
          .map((entry: any) => ({
            postId: row.id ?? '',
            topic: entry.topic ?? '',
            authorId: row.user_id ?? '',
            postCreatedAt: row.created_at ?? '',
          }))
      )),
    referrals: referralRows.error || !referralRows.data ? null
      : (referralRows.data as any[]).map((row) => ({
        referrerId: row.referrer_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch20Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch20AdminMetrics> {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const [eventRows, challengeRows, groupRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,is_seed,communities(topic)')
        .gte('starts_at', nowIso)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,communities(topic)')
          .gte('starts_at', nowIso)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('topic,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('topic,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('communities')
        .select('topic,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('topic,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (eventRows.error && challengeRows.error && groupRows.error) {
    return BATCH20_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch20AdminMetrics({
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        topic: row.communities?.topic ?? '',
        active: true,
        people: null,
        seed: Boolean(row.is_seed),
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        topic: row.topic ?? '',
        active: (row.starts_on ?? '') <= today
          && (row.ends_on ?? '') >= today,
        people: null,
        seed: Boolean(row.is_seed),
      })),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        topic: row.topic ?? '',
        active: row.status !== 'archived',
        people: null,
        seed: Boolean(row.is_seed),
      })),
    categories: EXPLORE_CATEGORIES,
  });
}

async function getBatch29Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch29AdminMetrics> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const weekAgo = new Date(now - 7 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const [eventRows, rsvpRows, announcementRows, challengeRows,
    participantRows, checkinRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,is_seed')
        .gte('starts_at', nowIso)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id')
          .gte('starts_at', nowIso)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id')
      .eq('status', 'going')
      .limit(10000),
    // kind arrives with the groups migration; before that the
    // announcement metrics stay null instead of a fake 0.
    supabase.from('community_posts')
      .select('community_id,user_id,created_at')
      .eq('kind', 'announcement')
      .gte('created_at', weekAgo)
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,starts_on,ends_on,is_seed')
        .lte('starts_on', today)
        .gte('ends_on', today)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .lte('starts_on', today)
          .gte('ends_on', today)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('challenge_id,user_id,checkin_date,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,checkin_date')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (eventRows.error && announcementRows.error && challengeRows.error) {
    return BATCH29_ADMIN_UNAVAILABLE;
  }
  const goingByEvent = new Map<string, string[]>();
  if (!rsvpRows.error && rsvpRows.data) {
    for (const row of rsvpRows.data as any[]) {
      const list = goingByEvent.get(row.event_id) ?? [];
      list.push(row.user_id);
      goingByEvent.set(row.event_id, list);
    }
  }
  const participantsByChallenge = new Map<string, string[]>();
  if (!participantRows.error && participantRows.data) {
    for (const row of participantRows.data as any[]) {
      const list = participantsByChallenge.get(row.challenge_id) ?? [];
      list.push(row.user_id);
      participantsByChallenge.set(row.challenge_id, list);
    }
  }
  const datesByMember = new Map<string, string[]>();
  if (!checkinRows.error && checkinRows.data) {
    for (const row of checkinRows.data as any[]) {
      if (row.review_status === 'rejected') continue;
      const key = `${row.challenge_id}:${row.user_id}`;
      const list = datesByMember.get(key) ?? [];
      list.push(row.checkin_date);
      datesByMember.set(key, list);
    }
  }
  const challengeDataReady = !challengeRows.error && challengeRows.data
    && !participantRows.error && !checkinRows.error;
  return summarizeBatch29AdminMetrics({
    upcomingMeetups: eventRows.error || !eventRows.data
      || rsvpRows.error ? null
      : (eventRows.data as any[]).map((row) => ({
        seed: Boolean(row.is_seed),
        goingMemberIds: goingByEvent.get(row.id) ?? [],
      })),
    announcements7d: announcementRows.error || !announcementRows.data
      ? null
      : (announcementRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        authorId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    activeChallenges: !challengeDataReady ? null
      : (challengeRows.data as any[]).map((row) => ({
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: Boolean(row.is_seed),
        participants: (participantsByChallenge.get(row.id) ?? [])
          .map((userId) => ({
            checkedDates:
              datesByMember.get(`${row.id}:${userId}`) ?? [],
          })),
      })),
    today,
  });
}

async function getBatch30Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch30AdminMetrics> {
  const now = Date.now();
  const ninetyAgo = new Date(now - 90 * 24 * 3600_000).toISOString();
  const [exportRows, profileRows] = await Promise.all([
    // data_export_events arrives with the data-export
    // migration; before that export metrics stay null.
    supabase.from('data_export_events')
      .select('user_id,created_at')
      .gte('created_at', ninetyAgo)
      .limit(10000),
    supabase.from('profiles')
      .select('visibility')
      .limit(10000),
  ]);
  if (exportRows.error && profileRows.error) {
    return BATCH30_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch30AdminMetrics({
    exportEvents90d: exportRows.error || !exportRows.data ? null
      : (exportRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    profileVisibilities: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => row.visibility ?? ''),
  });
}

async function getBatch31Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch31AdminMetrics> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const ninetyAgo = new Date(now - 90 * 24 * 3600_000).toISOString();
  const [eventRows, postRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,location,is_seed')
        .gte('starts_at', nowIso)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,location')
          .gte('starts_at', nowIso)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Marker matching needs bodies; only counts leave here.
    supabase.from('community_posts')
      .select('community_id,body')
      .gte('created_at', ninetyAgo)
      .limit(10000),
  ]);
  if (eventRows.error && postRows.error) {
    return BATCH31_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch31AdminMetrics({
    upcomingEvents: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          startsAt: row.starts_at ?? '',
          location: row.location ?? null,
        })),
    recentPosts90d: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        body: row.body ?? '',
      })),
  });
}

async function getBatch32Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch32AdminMetrics> {
  const ninetyAgo = new Date(
    Date.now() - 90 * 24 * 3600_000).toISOString();
  const today = localDateString();
  const [challengeRows, participantRows, albumRows, profileRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,starts_on,ends_on,is_seed')
          .lte('starts_on', today)
          .gte('ends_on', today)
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id,starts_on,ends_on')
            .lte('starts_on', today)
            .gte('ends_on', today)
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id')
        .limit(10000),
      // photo_path arrives with the group-detail migration;
      // before that album metrics stay null, not a fake 0.
      supabase.from('community_posts')
        .select('community_id,user_id')
        .not('photo_path', 'is', null)
        .gte('created_at', ninetyAgo)
        .limit(10000),
      supabase.from('profiles')
        .select('bio,city,interests,visibility')
        .limit(10000),
    ]);
  if (challengeRows.error && albumRows.error && profileRows.error) {
    return BATCH32_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch32AdminMetrics({
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: Boolean(row.is_seed),
      })),
    participants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    albumPosts90d: albumRows.error || !albumRows.data ? null
      : (albumRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        bio: row.bio ?? '',
        city: row.city ?? '',
        interests: Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [],
        visibility: row.visibility ?? '',
      })),
    today,
  });
}

async function getBatch33Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch33AdminMetrics> {
  const nowIso = new Date().toISOString();
  const [eventRows, profileRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,location,is_seed,event_rsvps(status)')
        .gte('starts_at', nowIso)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,location,event_rsvps(status)')
          .gte('starts_at', nowIso)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('profiles')
      .select('interests')
      .limit(10000),
  ]);
  if (eventRows.error && profileRows.error) {
    return BATCH33_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch33AdminMetrics({
    upcomingEvents: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          startsAt: row.starts_at ?? '',
          region: regionOfLocation(row.location ?? null),
          goingCount: (Array.isArray(row.event_rsvps)
            ? row.event_rsvps : [])
            .filter((rsvp: any) => rsvp.status === 'going').length,
        })),
    profileInterests: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => (
        Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [])),
  });
}

async function getBatch34Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch34AdminMetrics> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString();
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 3600_000)
    .toISOString();
  const [reviewRows, postRows, memberRows, challengeRows] =
    await Promise.all([
      supabase.from('event_reviews')
        .select('rating,body')
        .gte('created_at', ninetyDaysAgo)
        .limit(10000),
      supabase.from('community_posts')
        .select('community_id')
        .gte('created_at', monthStart)
        .limit(10000),
      supabase.from('community_members')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active')
        .gte('created_at', monthStart),
      (async () => {
        let query = await supabase.from('challenges')
          .select('topic,starts_on,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('topic,starts_on')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
    ]);
  if (reviewRows.error && postRows.error && memberRows.error
    && challengeRows.error) {
    return BATCH34_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch34AdminMetrics({
    reviews90d: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        rating: Number(row.rating) || 0,
        hasText: Boolean(String(row.body ?? '').trim()),
      })),
    boardPostsMonth: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
      })),
    newGroupMembersMonth: memberRows.error
      ? null : (memberRows.count ?? null),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          topic: row.topic ?? '',
          startsOn: row.starts_on ?? '',
        })),
  });
}

async function getBatch35Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch35AdminMetrics> {
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();
  const yearStartDate = `${now.getFullYear()}-01-01`;
  const [postRows, checkinRows, eventRows, pendingRows] =
    await Promise.all([
      supabase.from('posts')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', yearStart),
      supabase.from('challenge_checkins')
        .select('user_id')
        .gte('checkin_date', yearStartDate)
        .limit(10000),
      (async () => {
        let query = await supabase.from('community_events')
          .select('starts_at,is_seed,event_rsvps(status)')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('starts_at,event_rsvps(status)')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('community_members')
        .select('community_id,created_at')
        .eq('status', 'pending')
        .limit(10000),
    ]);
  if (postRows.error && checkinRows.error && eventRows.error
    && pendingRows.error) {
    return BATCH35_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch35AdminMetrics({
    annualPostsYear: postRows.error ? null : (postRows.count ?? null),
    checkinMembersYear: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => row.user_id ?? ''),
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          startsAt: row.starts_at ?? '',
          goingCount: (Array.isArray(row.event_rsvps)
            ? row.event_rsvps : [])
            .filter((rsvp: any) => rsvp.status === 'going').length,
        })),
    pendingRequests: pendingRows.error || !pendingRows.data ? null
      : (pendingRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch36Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch36AdminMetrics> {
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [eventRows, groupRows, postRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,is_seed,communities(topic),event_rsvps(status)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,communities(topic),event_rsvps(status)')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('communities')
        .select('topic,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('topic,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('posts')
      .select('likes(user_id),comments(id)')
      .gte('created_at', weekAgo)
      .limit(10000),
  ]);
  if (eventRows.error && groupRows.error && postRows.error) {
    return BATCH36_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch36AdminMetrics({
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          startsAt: row.starts_at ?? '',
          topic: (Array.isArray(row.communities)
            ? row.communities[0] : row.communities)?.topic ?? '',
          goingCount: (Array.isArray(row.event_rsvps)
            ? row.event_rsvps : [])
            .filter((rsvp: any) => rsvp.status === 'going').length,
        })),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          topic: row.topic ?? '',
          active: row.status !== 'archived',
        })),
    posts7d: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
        commentCount: Array.isArray(row.comments)
          ? row.comments.length : 0,
      })),
    categories: EXPLORE_CATEGORIES,
  });
}

async function getBatch37Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch37AdminMetrics> {
  const since90d = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [postRows, memberRows, challengeRows, checkinRows] =
    await Promise.all([
      supabase.from('community_posts')
        .select('body,created_at,community_id')
        .gte('created_at', since90d)
        .limit(10000),
      supabase.from('community_members')
        .select('created_at,role')
        .eq('status', 'active')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,starts_on,ends_on,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id,starts_on,ends_on')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_checkins')
        .select('challenge_id,user_id')
        .limit(10000),
    ]);
  if (postRows.error && memberRows.error && challengeRows.error) {
    return BATCH37_ADMIN_UNAVAILABLE;
  }
  const checkinsByChallenge = new Map<string, Map<string, number>>();
  if (!checkinRows.error && checkinRows.data) {
    for (const row of checkinRows.data as any[]) {
      const byMember = checkinsByChallenge.get(row.challenge_id)
        ?? new Map<string, number>();
      byMember.set(row.user_id, (byMember.get(row.user_id) ?? 0) + 1);
      checkinsByChallenge.set(row.challenge_id, byMember);
    }
  }
  return summarizeBatch37AdminMetrics({
    boardPosts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        communityId: row.community_id ?? '',
      })),
    memberships: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        joinedAt: row.created_at ?? '',
        role: row.role ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data
      || checkinRows.error ? null
      : (challengeRows.data as any[])
        .filter((row) => !row.is_seed)
        .map((row) => ({
          endsOn: row.ends_on ?? '',
          totalDays: Math.round(
            (new Date(`${row.ends_on}T00:00:00`).getTime()
              - new Date(`${row.starts_on}T00:00:00`).getTime())
            / 86_400_000) + 1,
          checkinsByMember: [
            ...(checkinsByChallenge.get(row.id)?.values() ?? []),
          ],
        })),
  });
}

async function getBatch38Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch38AdminMetrics> {
  const since90d = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const [scheduledRows, commentRows, savedRows] = await Promise.all([
    supabase.from('posts')
      .select('user_id,scheduled_at')
      .eq('status', 'scheduled')
      .limit(10000),
    supabase.from('comments')
      .select('user_id,body,created_at')
      .gte('created_at', since90d)
      .limit(10000),
    supabase.from('saved_posts')
      .select('user_id,created_at,posts(visibility)')
      .limit(10000),
  ]);
  if (scheduledRows.error && commentRows.error && savedRows.error) {
    return BATCH38_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch38AdminMetrics({
    scheduled: scheduledRows.error || !scheduledRows.data ? null
      : (scheduledRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? '',
        scheduledAt: row.scheduled_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    saved: savedRows.error || !savedRows.data ? null
      : (savedRows.data as any[]).map((row) => {
        const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
        return {
          userId: row.user_id ?? '',
          createdAt: row.created_at ?? '',
          visibility: post?.visibility ?? '',
        };
      }),
  });
}

async function getBatch40Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch40AdminMetrics> {
  const now = new Date();
  const since7d = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const since30dDate = new Date(now.getTime() - 29 * 86_400_000)
    .toISOString().slice(0, 10);
  const [eventRows, boardRows, photoRows] = await Promise.all([
    supabase.from('community_events')
      .select('starts_at,capacity,event_rsvps(status)')
      .gte('starts_at', now.toISOString())
      .order('starts_at', { ascending: true })
      .limit(1000),
    (async () => {
      // kind arrives with the groups migration; before that
      // every board row reads as a plain post.
      let query = await supabase.from('community_posts')
        .select('community_id,user_id,created_at,kind')
        .gte('created_at', since7d)
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .gte('created_at', since7d)
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_checkins')
      .select('user_id,checkin_date,body')
      .not('photo_path', 'is', null)
      .gte('checkin_date', since30dDate)
      .limit(10000),
  ]);
  if (eventRows.error && boardRows.error && photoRows.error) {
    return BATCH40_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch40AdminMetrics({
    meetups: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => {
        const rsvps = Array.isArray(row.event_rsvps)
          ? row.event_rsvps : [];
        return {
          startsAt: row.starts_at ?? '',
          capacity: row.capacity ?? null,
          goingCount: rsvps.filter(
            (rsvp: any) => rsvp.status === 'going').length,
          waitlistCount: rsvps.filter(
            (rsvp: any) => rsvp.status === 'waitlisted').length,
        };
      }),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[])
        .filter((row) => row.kind !== 'announcement')
        .map((row) => ({
          communityId: row.community_id ?? '',
          userId: row.user_id ?? '',
          createdAt: row.created_at ?? '',
        })),
    photoCheckins: photoRows.error || !photoRows.data ? null
      : (photoRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
        hasText: Boolean((row.body ?? '').trim()),
      })),
    now,
  });
}

async function getBatch41Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch41AdminMetrics> {
  const now = new Date();
  const since14d = new Date(now.getTime() - 14 * 86_400_000).toISOString();
  const today = now.toISOString().slice(0, 10);
  const [profileRows, eventRows, challengeRows, groupRows, rsvpRows] =
    await Promise.all([
      supabase.from('profiles')
        .select('created_at,visibility,interests')
        .gte('created_at', since14d)
        .limit(10000),
      (async () => {
        // is_seed arrives with the seed migration; before
        // that every upcoming meetup counts as supply.
        let query = await supabase.from('community_events')
          .select('starts_at,is_seed')
          .gte('starts_at', now.toISOString())
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('starts_at')
            .gte('starts_at', now.toISOString())
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('challenges')
          .select('ends_on,is_seed')
          .gte('ends_on', today)
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('ends_on')
            .gte('ends_on', today)
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('communities')
          .select('status,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('status')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('event_rsvps')
        .select('user_id,community_events(starts_at)')
        .eq('status', 'going')
        .limit(10000),
    ]);
  if (profileRows.error && eventRows.error && challengeRows.error
    && groupRows.error && rsvpRows.error) {
    return BATCH41_ADMIN_UNAVAILABLE;
  }
  const realCount = (
    result: { error: unknown; data: unknown },
    keep: (row: any) => boolean,
  ): number | null => (result.error || !Array.isArray(result.data)
    ? null
    : (result.data as any[]).filter(
      (row) => row.is_seed !== true && keep(row)).length);
  return summarizeBatch41AdminMetrics({
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        createdAt: row.created_at ?? '',
        visibility: row.visibility ?? '',
        interestCount: Array.isArray(row.interests)
          ? row.interests.filter(Boolean).length : 0,
      })),
    supply: {
      meetupsUpcoming: realCount(eventRows, () => true),
      challengesOpen: realCount(challengeRows, () => true),
      groupsActive: realCount(
        groupRows, (row) => row.status !== 'archived'),
    },
    goingRsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => {
        const event = Array.isArray(row.community_events)
          ? row.community_events[0] : row.community_events;
        return {
          userId: row.user_id ?? '',
          startsAt: event?.starts_at ?? '',
        };
      }),
    now,
  });
}

async function getBatch42Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch42AdminMetrics> {
  const now = new Date();
  const [rsvpRows, groupRows, memberRows, challengeRows] =
    await Promise.all([
      (async () => {
        // is_seed arrives with the seed migration; before
        // that every upcoming meetup counts as real.
        let query = await supabase.from('event_rsvps')
          .select('event_id,user_id,profiles(interests),community_events(starts_at,is_seed)')
          .eq('status', 'going')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('event_rsvps')
            .select('event_id,user_id,profiles(interests),community_events(starts_at)')
            .eq('status', 'going')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('communities')
          .select('id,status,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,status')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('community_members')
        .select('community_id,role')
        .eq('status', 'active')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,created_by,title,topic,starts_on,ends_on,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id,created_by,title,topic,starts_on,ends_on')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
    ]);
  if (rsvpRows.error && groupRows.error && memberRows.error
    && challengeRows.error) {
    return BATCH42_ADMIN_UNAVAILABLE;
  }
  const nested = (row: any, key: string) => (Array.isArray(row[key])
    ? row[key][0] : row[key]);
  const rolesByGroup = new Map<string, string[]>();
  if (!memberRows.error && memberRows.data) {
    for (const row of memberRows.data as any[]) {
      if (row.role !== 'host' && row.role !== 'moderator') continue;
      const roles = rolesByGroup.get(row.community_id) ?? [];
      roles.push(row.role);
      rolesByGroup.set(row.community_id, roles);
    }
  }
  return summarizeBatch42AdminMetrics({
    goingAttendees: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).flatMap((row) => {
        const event = nested(row, 'community_events');
        const startsMs = new Date(event?.starts_at ?? '').getTime();
        if (event?.is_seed === true || Number.isNaN(startsMs)
          || startsMs < now.getTime()) return [];
        const profile = nested(row, 'profiles');
        return [{
          eventId: row.event_id ?? '',
          userId: row.user_id ?? '',
          interests: Array.isArray(profile?.interests)
            ? profile.interests.filter(Boolean) : [],
        }];
      }),
    groups: groupRows.error || !groupRows.data || memberRows.error
      ? null
      : (groupRows.data as any[])
        .filter((row) => row.is_seed !== true
          && row.status !== 'archived')
        .map((row) => ({
          id: row.id ?? '',
          roles: rolesByGroup.get(row.id) ?? [],
        })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[])
        .filter((row) => row.is_seed !== true)
        .map((row) => ({
          id: row.id ?? '',
          createdBy: row.created_by ?? '',
          title: row.title ?? '',
          topic: row.topic ?? '',
          startsOn: row.starts_on ?? '',
          endsOn: row.ends_on ?? '',
        })),
    now,
  });
}

async function getBatch43Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch43AdminMetrics> {
  const now = new Date();
  const since14d = new Date(now.getTime() - 14 * 86_400_000).toISOString();
  const since30d = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const since7d = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [postRows, messageRows, notificationRows] = await Promise.all([
    (async () => {
      // Scheduled posts are excluded by status once the compose
      // migration lands; before that the fallback has no status.
      let query = await supabase.from('posts')
        .select('body,created_at,user_id,status,likes(user_id),comments(id)')
        .gte('created_at', since14d)
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('body,created_at,user_id,likes(user_id),comments(id)')
          .gte('created_at', since14d)
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Counts only: message bodies are never read for the dashboard.
    supabase.from('messages')
      .select('conversation_id,sender_id,created_at')
      .gte('created_at', since30d)
      .order('created_at', { ascending: false })
      .limit(10000),
    supabase.from('notifications')
      .select('user_id,created_at')
      .gte('created_at', since7d)
      .order('created_at', { ascending: false })
      .limit(10000),
  ]);
  if (postRows.error && messageRows.error && notificationRows.error) {
    return BATCH43_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch43AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[])
        .filter((row) => row.status !== 'scheduled')
        .map((row) => ({
          body: row.body ?? '',
          createdAt: row.created_at,
          authorId: row.user_id ?? null,
          likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
          commentCount: Array.isArray(row.comments)
            ? row.comments.length : 0,
        })),
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at,
      })),
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at,
      })),
    now,
  });
}

async function getBatch44Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch44AdminMetrics> {
  const [profileRows, membershipRows] = await Promise.all([
    (async () => {
      // primary_interest arrives with the profile migration;
      // fall back without it. Counts only: bio text is read
      // for its length via completeness, never reported.
      let query = await supabase.from('profiles')
        .select('display_name,bio,city,interests,avatar_path,visibility,primary_interest')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('display_name,bio,city,interests,avatar_path,visibility')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('community_members')
      .select('role,status')
      .limit(10000),
  ]);
  if (profileRows.error && membershipRows.error) {
    return BATCH44_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch44AdminMetrics({
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        avatarPath: row.avatar_path ?? null,
        displayName: row.display_name ?? '',
        bio: row.bio ?? '',
        city: row.city ?? '',
        interests: Array.isArray(row.interests) ? row.interests : [],
        primaryInterest: row.primary_interest ?? null,
        visibility: row.visibility ?? '',
      })),
    memberships: membershipRows.error || !membershipRows.data ? null
      : (membershipRows.data as any[]).map((row) => ({
        role: row.role ?? null,
        status: row.status ?? null,
      })),
  });
}

async function getBatch45Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch45AdminMetrics> {
  const now = new Date();
  const since30d = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const since7d = new Date(now.getTime() - 7 * 86_400_000).toISOString();
  const [videoRows, topicRows, groupRows, meetupRows, postRows] =
    await Promise.all([
      // Supply counts only: watch history is device-only and
      // is never read or reported here.
      supabase.from('posts')
        .select('id,user_id,created_at,likes(user_id),comments(id),post_media!inner(media_type)')
        .eq('post_media.media_type', 'video')
        .gte('created_at', since30d)
        .order('created_at', { ascending: false })
        .limit(10000),
      // Searchable topic supply; search terms themselves are
      // device-only and never reported.
      supabase.from('post_topics')
        .select('topic,post_id,posts!inner(user_id,created_at)')
        .gte('posts.created_at', since30d)
        .limit(10000),
      supabase.from('communities')
        .select('created_at')
        .gte('created_at', since30d)
        .limit(10000),
      supabase.from('community_events')
        .select('starts_at')
        .gte('starts_at', now.toISOString())
        .limit(10000),
      supabase.from('posts')
        .select('created_at')
        .gte('created_at', since7d)
        .limit(10000),
    ]);
  if (videoRows.error && topicRows.error && groupRows.error
    && meetupRows.error && postRows.error) {
    return BATCH45_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch45AdminMetrics({
    videoPosts: videoRows.error || !videoRows.data ? null
      : (videoRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? null,
        createdAt: row.created_at,
        likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
        commentCount: Array.isArray(row.comments)
          ? row.comments.length : 0,
      })),
    topicRows: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => {
        const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
        return {
          topic: row.topic ?? '',
          postId: row.post_id ?? '',
          authorId: post?.user_id ?? null,
          createdAt: post?.created_at ?? '',
        };
      }),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        createdAt: row.created_at,
      })),
    meetups: meetupRows.error || !meetupRows.data ? null
      : (meetupRows.data as any[]).map((row) => ({
        startsAt: row.starts_at,
      })),
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        createdAt: row.created_at,
      })),
    now,
  });
}

async function getBatch46Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch46AdminMetrics> {
  const now = new Date();
  const since30d = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  const [requestRows, boardRows, memberRows, cheerRows] =
    await Promise.all([
      // Counts only: which meetup a request names is never
      // reported, and the device snooze is never read here.
      supabase.from('notifications')
        .select('user_id,read_at,created_at')
        .eq('type', 'review_request')
        .order('created_at', { ascending: false })
        .limit(10000),
      // Report supply: board activity a monthly report can
      // summarize. Report text itself is never stored.
      supabase.from('community_posts')
        .select('community_id,created_at')
        .gte('created_at', since30d)
        .limit(10000),
      supabase.from('community_members')
        .select('created_at')
        .eq('status', 'active')
        .gte('created_at', since30d)
        .limit(10000),
      // Cheer volume only; cheer bodies are never reported.
      // The table arrives with the challenge-detail migration,
      // so only these metrics stay preparing until then.
      supabase.from('challenge_checkin_comments')
        .select('user_id,checkin_id,created_at')
        .order('created_at', { ascending: false })
        .limit(10000),
    ]);
  if (requestRows.error && boardRows.error && memberRows.error
    && cheerRows.error) {
    return BATCH46_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch46AdminMetrics({
    reviewRequests: requestRows.error || !requestRows.data ? null
      : (requestRows.data as any[]).map((row) => ({
        userId: row.user_id ?? null,
        readAt: row.read_at ?? null,
        createdAt: row.created_at,
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? null,
        createdAt: row.created_at,
      })),
    newMembers: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        joinedAt: row.created_at ?? null,
      })),
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        userId: row.user_id ?? null,
        checkinId: row.checkin_id ?? null,
        createdAt: row.created_at,
      })),
  });
}

async function getBatch47Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch47AdminMetrics> {
  const [profileRows, postRows] = await Promise.all([
    // Interest counts only; which member chose what is never
    // reported beyond these aggregates.
    supabase.from('profiles')
      .select('interests')
      .limit(10000),
    // Topic use and badge-threshold supply. Post bodies and
    // draft text are never read here.
    supabase.from('posts')
      .select('user_id,created_at,post_topics(topic),likes(user_id),comments(id)')
      .order('created_at', { ascending: false })
      .limit(10000),
  ]);
  if (profileRows.error && postRows.error) {
    return BATCH47_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch47AdminMetrics({
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        interests: Array.isArray(row.interests) ? row.interests : null,
      })),
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? null,
        createdAt: row.created_at,
        topics: (Array.isArray(row.post_topics) ? row.post_topics : [])
          .map((entry: any) => entry.topic).filter(Boolean),
        likeCount: Array.isArray(row.likes) ? row.likes.length : 0,
        commentCount: Array.isArray(row.comments)
          ? row.comments.length : 0,
      })),
  });
}

async function getBatch48Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch48AdminMetrics> {
  const [eventRows, memberRows, challengeRows] = await Promise.all([
    // Place supply only; device favorite lists are never read.
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,location')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // New-member and pending counts for the onboarding view.
    supabase.from('community_members')
      .select('community_id,created_at,status')
      .limit(10000),
    // Challenge duration supply; goal text is never read.
    (async () => {
      let query = await supabase.from('challenges')
        .select('starts_on,ends_on,created_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('starts_on,ends_on,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (eventRows.error && memberRows.error && challengeRows.error) {
    return BATCH48_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch48AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        startsAt: row.starts_at,
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    memberships: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
        status: row.status ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        startsOn: row.starts_on,
        endsOn: row.ends_on,
        createdAt: row.created_at ?? null,
        seed: row.is_seed === true,
      })),
  });
}

async function getBatch49Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch49AdminMetrics> {
  const [eventRows, postRows, followRows, savedRows] = await Promise.all([
    // Region-week supply only; region names are counted, not reported.
    (async () => {
      let query = await supabase.from('community_events')
        .select('starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('starts_at,location')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Following supply: posts by members who have followers.
    supabase.from('posts')
      .select('user_id,created_at,post_media(media_type)')
      .order('created_at', { ascending: false })
      .limit(10000),
    supabase.from('follows')
      .select('followed_id,status')
      .limit(10000),
    // Saved supply only; device collections are never read.
    supabase.from('saved_posts')
      .select('user_id,created_at,posts(post_media(media_type))')
      .order('created_at', { ascending: false })
      .limit(10000),
  ]);
  if (eventRows.error && postRows.error && followRows.error
    && savedRows.error) {
    return BATCH49_ADMIN_UNAVAILABLE;
  }
  const hasPhoto = (media: unknown) => Array.isArray(media)
    && media.some((m: any) => m.media_type === 'image');
  return summarizeBatch49AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        startsAt: row.starts_at,
        region: regionOfLocation(row.location ?? null),
        seed: row.is_seed === true,
      })),
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        hasPhoto: hasPhoto(row.post_media),
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followedId: row.followed_id ?? '',
        status: row.status ?? 'active',
      })),
    saved: savedRows.error || !savedRows.data ? null
      : (savedRows.data as any[]).map((row) => {
        const post = Array.isArray(row.posts) ? row.posts[0] : row.posts;
        return {
          userId: row.user_id ?? '',
          createdAt: row.created_at ?? '',
          hasPhoto: hasPhoto(post?.post_media),
        };
      }),
  });
}

async function getBatch51Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch51AdminMetrics> {
  const [eventRows, reviewRows, boardRows] = await Promise.all([
    // Weekend supply + host mapping; titles never leave here.
    // price_krw / is_seed arrive with later migrations; the
    // fallback keeps weekend counts and reads free as null.
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,created_by,price_krw,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at,created_by')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_reviews')
      .select('event_id,rating,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    // Category supply; category/kind arrive with the group
    // detail / groups migrations, fallback reads distinct
    // categories as null instead of a fake count.
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,category,kind,created_at')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (eventRows.error && reviewRows.error && boardRows.error) {
    return BATCH51_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch51AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at,
        hostId: row.created_by ?? null,
        priceKrw: typeof row.price_krw === 'number'
          ? row.price_krw : null,
        seed: row.is_seed === true,
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        rating: typeof row.rating === 'number' ? row.rating : NaN,
        createdAt: row.created_at ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        category: row.category ?? null,
        kind: row.kind ?? null,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch52Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch52AdminMetrics> {
  const seedFallback = async (
    table: string, withSeed: string, withoutSeed: string,
  ) => {
    let query = await supabase.from(table).select(withSeed).limit(10000);
    if (query.error) {
      query = await supabase.from(table).select(withoutSeed)
        .limit(10000) as typeof query;
    }
    return query;
  };
  const [postRows, eventRows, groupRows, challengeRows, rsvpRows,
    boardRows, checkinRows] = await Promise.all([
    // Question/weekly supply; bodies are matched against the
    // answer hashtag here and never reported. Reaction joins
    // may be unavailable, then reactions read null, not 0.
    (async () => {
      let query = await supabase.from('posts')
        .select('user_id,body,created_at,likes(user_id),comments(id)')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('user_id,body,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    seedFallback('community_events',
      'id,topic,starts_at,is_seed', 'id,topic,starts_at'),
    seedFallback('communities', 'topic,is_seed', 'topic'),
    seedFallback('challenges',
      'topic,starts_on,ends_on,is_seed', 'topic,starts_on,ends_on'),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,user_id,kind,created_at')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,challenge_id,checkin_date,review_status')
        .order('checkin_date', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,challenge_id,checkin_date')
          .order('checkin_date', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && eventRows.error && groupRows.error
    && challengeRows.error && rsvpRows.error && boardRows.error
    && checkinRows.error) {
    return BATCH52_ADMIN_UNAVAILABLE;
  }
  const reactionsOf = (row: any): number | null => (
    Array.isArray(row.likes) && Array.isArray(row.comments)
      ? row.likes.length + row.comments.length
      : null);
  return summarizeBatch52AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        reactions: reactionsOf(row),
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? null,
        startsAt: row.starts_at,
        seed: row.is_seed === true,
      })),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        topic: row.topic ?? null,
        seed: row.is_seed === true,
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        topic: row.topic ?? null,
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        kind: row.kind ?? null,
        createdAt: row.created_at ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        challengeId: row.challenge_id ?? '',
        checkinDate: row.checkin_date ?? '',
        reviewStatus: row.review_status ?? null,
      })),
  });
}

async function getBatch53Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch53AdminMetrics> {
  const seedFallback = async (
    table: string, withSeed: string, withoutSeed: string,
  ) => {
    let query = await supabase.from(table).select(withSeed).limit(10000);
    if (query.error) {
      query = await supabase.from(table).select(withoutSeed)
        .limit(10000) as typeof query;
    }
    return query;
  };
  const [postRows, eventRows, groupRows, challengeRows, rsvpRows,
    announcementRows, cheerRows, messageRows] = await Promise.all([
    // New-post supply; bodies are never read here. The media
    // join may be unavailable, then photo counts read null.
    (async () => {
      let query = await supabase.from('posts')
        .select('user_id,created_at,post_media(id)')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('user_id,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    seedFallback('community_events',
      'id,starts_at,location,is_seed', 'id,starts_at,location'),
    seedFallback('communities', 'is_seed', 'id'),
    seedFallback('challenges',
      'starts_on,ends_on,is_seed', 'starts_on,ends_on'),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    // Announcement volume only; bodies are never reported.
    // kind/pinned_at arrive with later migrations, so those
    // metrics stay preparing until then.
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,created_at,pinned_at')
        .eq('kind', 'announcement')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
        if (!query.error) {
          // No kind column yet: announcements cannot be told
          // apart from board posts, so report preparing.
          return {
            data: null, error: { message: 'kind' },
          } as typeof query;
        }
      }
      return query;
    })(),
    supabase.from('challenge_checkin_comments')
      .select('user_id,checkin_id,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    // Message volume only; bodies are never selected.
    (async () => {
      let query = await supabase.from('messages')
        .select('sender_id,conversation_id,created_at')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('messages')
          .select('created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && eventRows.error && groupRows.error
    && challengeRows.error && rsvpRows.error && announcementRows.error
    && cheerRows.error && messageRows.error) {
    return BATCH53_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch53AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        authorId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        photoCount: Array.isArray(row.post_media)
          ? row.post_media.length
          : null,
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at,
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    groups: groupRows.error || !groupRows.data ? null
      : (groupRows.data as any[]).map((row) => ({
        seed: row.is_seed === true,
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    announcements: announcementRows.error || !announcementRows.data
      ? null
      : (announcementRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
        pinnedAt: 'pinned_at' in row ? row.pinned_at ?? null : undefined,
      })),
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        checkinId: row.checkin_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        senderId: row.sender_id ?? null,
        conversationId: row.conversation_id ?? null,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch54Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch54AdminMetrics> {
  const seedFallback = async (
    table: string, withSeed: string, withoutSeed: string,
  ) => {
    let query = await supabase.from(table).select(withSeed).limit(10000);
    if (query.error) {
      query = await supabase.from(table).select(withoutSeed)
        .limit(10000) as typeof query;
    }
    return query;
  };
  const [communityRows, eventRows, reviewRows, boardRows,
    challengeRows, checkinRows, notificationRows] = await Promise.all([
    seedFallback('communities', 'id,is_seed', 'id'),
    // Price/seed arrive with later migrations; without the price
    // column the free metrics stay preparing instead of fake-free.
    (async () => {
      let query = await supabase.from('community_events')
        .select('community_id,starts_at,capacity,price_krw,is_seed,event_rsvps(status)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('community_id,starts_at,capacity,event_rsvps(status)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('community_id,starts_at,capacity')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Review volume and ratings only; bodies are never selected.
    supabase.from('event_reviews')
      .select('event_id,rating,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('user_id,created_at,photo_path')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('user_id,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    seedFallback('challenges',
      'starts_on,ends_on,is_seed', 'starts_on,ends_on'),
    supabase.from('challenge_checkins')
      .select('user_id,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    (async () => {
      let query = await supabase.from('notifications')
        .select('type,read_at,created_at')
        .order('created_at', { ascending: false })
        .limit(10000);
      if (query.error) {
        query = await supabase.from('notifications')
          .select('type,created_at')
          .order('created_at', { ascending: false })
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (communityRows.error && eventRows.error && reviewRows.error
    && boardRows.error && challengeRows.error && checkinRows.error
    && notificationRows.error) {
    return BATCH54_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch54AdminMetrics({
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        seed: row.is_seed === true,
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        startsAt: row.starts_at,
        capacity: row.capacity ?? null,
        priceKrw: typeof row.price_krw === 'number'
          ? row.price_krw : null,
        goingCount: Array.isArray(row.event_rsvps)
          ? row.event_rsvps.filter(
            (rsvp: any) => rsvp.status === 'going').length
          : null,
        seed: row.is_seed === true,
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        rating: row.rating ?? 0,
        createdAt: row.created_at ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        photo: 'photo_path' in row ? Boolean(row.photo_path) : null,
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => ({
        type: row.type ?? '',
        read: 'read_at' in row ? Boolean(row.read_at) : null,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch55Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch55AdminMetrics> {
  const [postRows, mediaRows, challengeRows, participantRows,
    reviewRows, rsvpRows, rulesRows, followRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    // Photo counts only; storage paths are never selected.
    supabase.from('post_media')
      .select('post_id,user_id,media_type,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    // Review volume only; bodies are never selected.
    supabase.from('event_reviews')
      .select('event_id,user_id,created_at')
      .order('created_at', { ascending: false })
      .limit(10000),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    // Rules announcements matched by marker; bodies not selected.
    supabase.from('community_posts')
      .select('community_id,created_at')
      .ilike('body', '%#MOARules%')
      .order('created_at', { ascending: false })
      .limit(10000),
    (async () => {
      let query = await supabase.from('follows')
        .select('follower_id,followed_id,created_at,status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('follows')
          .select('follower_id,followed_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && mediaRows.error && challengeRows.error
    && participantRows.error && reviewRows.error && rsvpRows.error
    && rulesRows.error && followRows.error) {
    return BATCH55_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch55AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    media: mediaRows.error || !mediaRows.data ? null
      : (mediaRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        userId: row.user_id ?? '',
        mediaType: row.media_type ?? '',
        createdAt: row.created_at ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    rulesPosts: rulesRows.error || !rulesRows.data ? null
      : (rulesRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        createdAt: row.created_at ?? '',
        status: 'status' in row ? (row.status ?? null) : null,
      })),
  });
}

async function getBatch56Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch56AdminMetrics> {
  const [communityRows, eventRows, rsvpRows, profileRows,
    challengeRows, participantRows, checkinRows, commentRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('communities')
          .select('id,status,join_policy,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,status')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        // Seat/place/freshness counts only; titles never selected.
        let query = await supabase.from('community_events')
          .select('id,community_id,starts_at,capacity,location,created_at,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,community_id,starts_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('event_rsvps')
        .select('event_id,user_id,status')
        .limit(10000),
      // Region presence only; city names are counted, not shown.
      supabase.from('profiles')
        .select('id,city')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,starts_on,ends_on,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id,starts_on,ends_on')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id')
        .limit(10000),
      supabase.from('challenge_checkins')
        .select('challenge_id,user_id,checkin_date')
        .limit(10000),
      // Comment volume only; bodies are never selected.
      supabase.from('comments')
        .select('user_id,parent_id,created_at')
        .order('created_at', { ascending: false })
        .limit(10000),
    ]);
  if (communityRows.error && eventRows.error && rsvpRows.error
    && profileRows.error && challengeRows.error
    && participantRows.error && checkinRows.error
    && commentRows.error) {
    return BATCH56_ADMIN_UNAVAILABLE;
  }
  const eventDetailKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'created_at' in row);
  return summarizeBatch56AdminMetrics({
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        status: row.status ?? '',
        joinPolicy: 'join_policy' in row
          ? (row.join_policy ?? null) : null,
        seed: row.is_seed === true,
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        capacity: typeof row.capacity === 'number'
          ? row.capacity : null,
        location: row.location ?? null,
        createdAt: row.created_at ?? null,
        seed: row.is_seed === true,
      })),
    eventDetailKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.checkin_date ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        parentId: row.parent_id ?? null,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch57Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch57AdminMetrics> {
  const [challengeRows, participantRows, checkinRows, communityRows,
    eventRows, rsvpRows, profileRows, boardRows, savedRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,starts_on,ends_on,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id,starts_on,ends_on')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id')
        .limit(10000),
      // Check-in dates only; bodies are never selected.
      supabase.from('challenge_checkins')
        .select('challenge_id,user_id,checkin_date')
        .limit(10000),
      (async () => {
        let query = await supabase.from('communities')
          .select('id,status,join_policy,created_at,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('communities')
            .select('id,status')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      (async () => {
        let query = await supabase.from('community_events')
          .select('id,starts_at,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,starts_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('event_rsvps')
        .select('event_id,user_id,status')
        .limit(10000),
      // Declared interests only, counted as pairs, never shown.
      supabase.from('profiles')
        .select('id,interests')
        .limit(10000),
      (async () => {
        // Board volume only; bodies are never selected.
        let query = await supabase.from('community_posts')
          .select('community_id,category,created_at')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('community_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('saved_posts')
        .select('user_id,post_id,created_at')
        .limit(10000),
    ]);
  if (challengeRows.error && participantRows.error && checkinRows.error
    && communityRows.error && eventRows.error && rsvpRows.error
    && profileRows.error && boardRows.error && savedRows.error) {
    return BATCH57_ADMIN_UNAVAILABLE;
  }
  const communityDetailKnown = !communityRows.error
    && (communityRows.data ?? []).every(
      (row: any) => 'created_at' in row && 'join_policy' in row);
  const boardCategoryKnown = !boardRows.error
    && (boardRows.data ?? []).every(
      (row: any) => 'category' in row);
  return summarizeBatch57AdminMetrics({
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
      })),
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        status: row.status ?? '',
        joinPolicy: 'join_policy' in row
          ? (row.join_policy ?? null) : null,
        createdAt: row.created_at ?? null,
        seed: row.is_seed === true,
      })),
    communityDetailKnown,
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [],
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        category: 'category' in row ? (row.category ?? null) : null,
        createdAt: row.created_at ?? '',
      })),
    boardCategoryKnown,
    saved: savedRows.error || !savedRows.data ? null
      : (savedRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch58Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch58AdminMetrics> {
  const [postRows, commentRows, communityRows, eventRows, rsvpRows,
    memberRows, challengeRows, participantRows, checkinRows,
    attendanceRows] = await Promise.all([
    // Post volume only; bodies are never selected.
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('post_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('communities')
        .select('id,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,created_by,location,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    // Check-in dates only; bodies are never selected.
    supabase.from('challenge_checkins')
      .select('challenge_id,user_id,checkin_date')
      .limit(10000),
    supabase.from('event_attendance')
      .select('event_id,user_id,status')
      .limit(10000),
  ]);
  if (postRows.error && commentRows.error && communityRows.error
    && eventRows.error && rsvpRows.error && memberRows.error
    && challengeRows.error && participantRows.error
    && checkinRows.error && attendanceRows.error) {
    return BATCH58_ADMIN_UNAVAILABLE;
  }
  const eventDetailKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'location' in row && 'created_by' in row);
  const memberDateKnown = !memberRows.error
    && (memberRows.data ?? []).every(
      (row: any) => 'created_at' in row);
  return summarizeBatch58AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        authorId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        hostId: 'created_by' in row ? (row.created_by ?? null) : null,
        location: 'location' in row ? (row.location ?? null) : null,
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    eventDetailKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? null,
      })),
    memberDateKnown,
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
      })),
    attendance: attendanceRows.error || !attendanceRows.data ? null
      : (attendanceRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
  });
}

async function getBatch59Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch59AdminMetrics> {
  const [eventRows, rsvpRows, memberRows, boardRows, challengeRows,
    checkinRows, cheerRows, conversationRows, messageRows] =
    await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,is_seed,communities(topic)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,kind,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,user_id,checkin_date,photo_path,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,checkin_date')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Cheer volume only; cheer bodies are never selected.
    supabase.from('challenge_checkin_comments')
      .select('checkin_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('conversations')
        .select('id,kind')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('conversations')
          .select('id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Message volume only; bodies are never selected.
    supabase.from('messages')
      .select('conversation_id,sender_id,created_at')
      .limit(10000),
  ]);
  if (eventRows.error && rsvpRows.error && memberRows.error
    && boardRows.error && challengeRows.error && checkinRows.error
    && cheerRows.error && conversationRows.error && messageRows.error) {
    return BATCH59_ADMIN_UNAVAILABLE;
  }
  const eventTopicKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'communities' in row);
  const memberDateKnown = !memberRows.error
    && (memberRows.data ?? []).every(
      (row: any) => 'created_at' in row);
  const boardKindKnown = !boardRows.error
    && (boardRows.data ?? []).every((row: any) => 'kind' in row);
  const checkinDetailKnown = !checkinRows.error
    && (checkinRows.data ?? []).every(
      (row: any) => 'photo_path' in row && 'review_status' in row);
  const conversationKindKnown = !conversationRows.error
    && (conversationRows.data ?? []).every(
      (row: any) => 'kind' in row);
  return summarizeBatch59AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        topic: Array.isArray(row.communities)
          ? (row.communities[0]?.topic ?? null)
          : (row.communities?.topic ?? null),
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    eventTopicKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? null,
      })),
    memberDateKnown,
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        kind: 'kind' in row ? (row.kind ?? null) : null,
        createdAt: row.created_at ?? '',
      })),
    boardKindKnown,
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
        hasPhoto: 'photo_path' in row ? !!row.photo_path : null,
        reviewStatus: 'review_status' in row
          ? (row.review_status ?? null) : null,
      })),
    checkinDetailKnown,
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        checkinId: row.checkin_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    conversations: conversationRows.error || !conversationRows.data
      ? null
      : (conversationRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        kind: 'kind' in row ? (row.kind ?? null) : null,
      })),
    conversationKindKnown,
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch60Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch60AdminMetrics> {
  const [commentRows, eventRows, rsvpRows, memberRows, profileRows,
    checkinRows] = await Promise.all([
    (async () => {
      // Comment volume only; bodies are never selected.
      let query = await supabase.from('comments')
        .select('user_id,parent_id,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('comments')
          .select('user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,price_krw,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('community_members')
      .select('community_id,user_id,status')
      .limit(10000),
    (async () => {
      // Region counts only; names are never selected.
      let query = await supabase.from('profiles')
        .select('id,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,checkin_date,photo_path,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,checkin_date')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (commentRows.error && eventRows.error && rsvpRows.error
    && memberRows.error && profileRows.error && checkinRows.error) {
    return BATCH60_ADMIN_UNAVAILABLE;
  }
  const commentParentKnown = !commentRows.error
    && (commentRows.data ?? []).every(
      (row: any) => 'parent_id' in row);
  const eventPriceKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'price_krw' in row);
  const profileRegionKnown = !profileRows.error
    && (profileRows.data ?? []).every(
      (row: any) => 'city' in row && 'visibility' in row);
  const checkinDetailKnown = !checkinRows.error
    && (checkinRows.data ?? []).every(
      (row: any) => 'photo_path' in row && 'review_status' in row);
  return summarizeBatch60AdminMetrics({
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        parentId: row.parent_id ?? null,
        createdAt: row.created_at ?? '',
      })),
    commentParentKnown,
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at ?? '',
        priceKrw: typeof row.price_krw === 'number'
          ? row.price_krw : null,
        seed: row.is_seed === true,
      })),
    eventPriceKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? null,
        visibility: row.visibility ?? null,
      })),
    profileRegionKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
        hasPhoto: 'photo_path' in row ? !!row.photo_path : null,
        reviewStatus: row.review_status ?? null,
      })),
    checkinDetailKnown,
  });
}

async function getBatch61Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch61AdminMetrics> {
  const [postRows, followRows, mediaRows, challengeRows,
    participantRows, eventRows, rsvpRows, memberRows, boardRows,
    cheerRows, likeRows, commentRows] = await Promise.all([
    // Post volume only; bodies are never selected.
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('follows')
      .select('follower_id,followed_id,status')
      .limit(10000),
    supabase.from('post_media')
      .select('post_id')
      .limit(10000),
    supabase.from('challenges')
      .select('id,starts_on,ends_on')
      .limit(10000),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,role,status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      // Board photo volume only; bodies are never selected.
      let query = await supabase.from('community_posts')
        .select('community_id,user_id,created_at,photo_path')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      // Cheer volume only; cheer bodies are never selected.
      let query = await supabase.from('challenge_checkin_comments')
        .select('checkin_id,user_id,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkin_comments')
          .select('checkin_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('likes')
      .select('post_id,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('post_id,created_at')
      .limit(10000),
  ]);
  if (postRows.error && followRows.error && mediaRows.error
    && challengeRows.error && participantRows.error && eventRows.error
    && rsvpRows.error && memberRows.error && boardRows.error
    && cheerRows.error && likeRows.error && commentRows.error) {
    return BATCH61_ADMIN_UNAVAILABLE;
  }
  const memberRoleKnown = !memberRows.error
    && (memberRows.data ?? []).every(
      (row: any) => 'role' in row);
  const boardPhotoKnown = !boardRows.error
    && (boardRows.data ?? []).every(
      (row: any) => 'photo_path' in row);
  const cheerAuthorKnown = !cheerRows.error
    && (cheerRows.data ?? []).every(
      (row: any) => 'user_id' in row);
  return summarizeBatch61AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    mediaPostIds: mediaRows.error || !mediaRows.data ? null
      : (mediaRows.data as any[]).map((row) => row.post_id ?? ''),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        role: row.role ?? '',
        status: row.status ?? '',
      })),
    memberRoleKnown,
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        hasPhoto: 'photo_path' in row ? !!row.photo_path : null,
      })),
    boardPhotoKnown,
    cheers: cheerRows.error || !cheerRows.data ? null
      : (cheerRows.data as any[]).map((row) => ({
        checkinId: row.checkin_id ?? '',
        userId: row.user_id ?? null,
        createdAt: row.created_at ?? '',
      })),
    cheerAuthorKnown,
    likes: likeRows.error || !likeRows.data ? null
      : (likeRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch62Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch62AdminMetrics> {
  const [challengeRows, participantRows, eventRows, rsvpRows,
    postRows, commentRows, memberRows, profileRows,
    boardRows] = await Promise.all([
    supabase.from('challenges')
      .select('id,starts_on,ends_on')
      .limit(10000),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      // Event volume only; titles and bodies are never selected.
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,created_at,price_krw,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    // Post and comment volume only; bodies are never selected.
    supabase.from('posts')
      .select('user_id,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,role,status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      // Declared interests and cities only, for aggregate counts.
      let query = await supabase.from('profiles')
        .select('id,interests,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,visibility')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('community_posts')
      .select('community_id,user_id,created_at')
      .limit(10000),
  ]);
  if (challengeRows.error && participantRows.error && eventRows.error
    && rsvpRows.error && postRows.error && commentRows.error
    && memberRows.error && profileRows.error && boardRows.error) {
    return BATCH62_ADMIN_UNAVAILABLE;
  }
  const eventCreatedKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'created_at' in row);
  const eventPriceKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'price_krw' in row);
  const memberRoleKnown = !memberRows.error
    && (memberRows.data ?? []).every(
      (row: any) => 'role' in row);
  const profileInterestKnown = !profileRows.error
    && (profileRows.data ?? []).every(
      (row: any) => 'interests' in row);
  const profileCityKnown = !profileRows.error
    && (profileRows.data ?? []).every(
      (row: any) => 'city' in row);
  return summarizeBatch62AdminMetrics({
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        createdAt: row.created_at ?? null,
        priceKrw: typeof row.price_krw === 'number'
          ? row.price_krw : null,
        seed: row.is_seed === true,
      })),
    eventCreatedKnown,
    eventPriceKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        role: row.role ?? '',
        status: row.status ?? '',
      })),
    memberRoleKnown,
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests) ? row.interests : null,
        city: row.city ?? null,
        visibility: row.visibility ?? null,
      })),
    profileInterestKnown,
    profileCityKnown,
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch63Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch63AdminMetrics> {
  const [postRows, topicRows, eventRows, rsvpRows, reviewRows,
    memberRows, checkinRows, followRows] = await Promise.all([
    // Post volume only; bodies are never selected.
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    // Review volume only; bodies are never selected.
    supabase.from('event_reviews')
      .select('event_id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('follows')
      .select('follower_id,followed_id,status')
      .limit(10000),
  ]);
  if (postRows.error && topicRows.error && eventRows.error
    && rsvpRows.error && reviewRows.error && memberRows.error
    && checkinRows.error && followRows.error) {
    return BATCH63_ADMIN_UNAVAILABLE;
  }
  const eventLocationKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'location' in row);
  const memberDateKnown = !memberRows.error
    && (memberRows.data ?? []).every(
      (row: any) => 'created_at' in row);
  const checkinStatusKnown = !checkinRows.error
    && (checkinRows.data ?? []).every(
      (row: any) => 'review_status' in row);
  return summarizeBatch63AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    postTopics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    eventLocationKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? null,
      })),
    memberDateKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? null,
      })),
    checkinStatusKnown,
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
  });
}


async function getBatch64Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch64AdminMetrics> {
  const [postRows, mediaRows, challengeRows, participantRows,
    eventRows, rsvpRows, followRows, boardRows, checkinRows,
    notificationRows] = await Promise.all([
    // Post volume only; bodies are never selected.
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('post_media')
      .select('post_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,topic,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('follows')
      .select('follower_id,followed_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,user_id,category,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,created_at,photo_path,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('notifications')
        .select('user_id,read_at,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('notifications')
          .select('user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (postRows.error && mediaRows.error && challengeRows.error
    && participantRows.error && eventRows.error && rsvpRows.error
    && followRows.error && boardRows.error && checkinRows.error
    && notificationRows.error) {
    return BATCH64_ADMIN_UNAVAILABLE;
  }
  const challengeTopicKnown = !challengeRows.error
    && (challengeRows.data ?? []).every(
      (row: any) => 'topic' in row);
  const boardCategoryKnown = !boardRows.error
    && (boardRows.data ?? []).every(
      (row: any) => 'category' in row);
  const checkinPhotoKnown = !checkinRows.error
    && (checkinRows.data ?? []).every(
      (row: any) => 'photo_path' in row && 'review_status' in row);
  const notificationReadKnown = !notificationRows.error
    && (notificationRows.data ?? []).every(
      (row: any) => 'read_at' in row);
  return summarizeBatch64AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    postMedia: mediaRows.error || !mediaRows.data ? null
      : (mediaRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    challengeTopicKnown,
    challengeParticipants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        category: row.category ?? '',
        createdAt: row.created_at ?? '',
      })),
    boardCategoryKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        hasPhoto: Boolean(row.photo_path),
        reviewStatus: row.review_status ?? null,
      })),
    checkinPhotoKnown,
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        read: row.read_at !== null && row.read_at !== undefined,
        createdAt: row.created_at ?? '',
      })),
    notificationReadKnown,
  });
}

async function getBatch65Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch65AdminMetrics> {
  const [postRows, topicRows, communityRows, eventRows, rsvpRows,
    membershipRows, followRows, participantRows, profileRows,
    messageRows] = await Promise.all([
    // Post volume only; bodies are never selected.
    supabase.from('posts')
      .select('id,created_at')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
    (async () => {
      let query = await supabase.from('communities')
        .select('id,topic,join_policy,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('community_members')
      .select('community_id,user_id,status')
      .limit(10000),
    supabase.from('follows')
      .select('follower_id,followed_id,status')
      .limit(10000),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,interests,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Message volume only; bodies are never selected.
    supabase.from('messages')
      .select('conversation_id,sender_id,created_at')
      .limit(10000),
  ]);
  if (postRows.error && topicRows.error && communityRows.error
    && eventRows.error && rsvpRows.error && membershipRows.error
    && followRows.error && participantRows.error && profileRows.error
    && messageRows.error) {
    return BATCH65_ADMIN_UNAVAILABLE;
  }
  const communityTopicKnown = !communityRows.error
    && (communityRows.data ?? []).every(
      (row: any) => 'topic' in row && 'join_policy' in row);
  const eventLocationKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'location' in row);
  const profileInterestsKnown = !profileRows.error
    && (profileRows.data ?? []).every(
      (row: any) => 'interests' in row);
  return summarizeBatch65AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        createdAt: row.created_at ?? '',
      })),
    postTopics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        joinPolicy: row.join_policy ?? '',
        seed: row.is_seed === true,
        status: row.status ?? '',
      })),
    communityTopicKnown,
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    eventLocationKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    memberships: membershipRows.error || !membershipRows.data ? null
      : (membershipRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    challengeParticipants: participantRows.error || !participantRows.data
      ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests) ? row.interests : [],
        visibility: row.visibility ?? '',
      })),
    profileInterestsKnown,
    messages: messageRows.error || !messageRows.data ? null
      : (messageRows.data as any[]).map((row) => ({
        conversationId: row.conversation_id ?? '',
        senderId: row.sender_id ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch66Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch66AdminMetrics> {
  const [communityRows, eventRows, rsvpRows, membershipRows,
    profileRows, boardRows, checkinRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('communities')
        .select('id,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,price_krw,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('community_members')
      .select('community_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    // Board review volume only; bodies are never selected.
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,user_id,category,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,checkin_date,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,checkin_date')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (communityRows.error && eventRows.error && rsvpRows.error
    && membershipRows.error && profileRows.error && boardRows.error
    && checkinRows.error) {
    return BATCH66_ADMIN_UNAVAILABLE;
  }
  const eventPriceKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'price_krw' in row);
  const profileCityKnown = !profileRows.error
    && (profileRows.data ?? []).every(
      (row: any) => 'city' in row);
  const boardCategoryKnown = !boardRows.error
    && (boardRows.data ?? []).every(
      (row: any) => 'category' in row);
  return summarizeBatch66AdminMetrics({
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        priceKrw: typeof row.price_krw === 'number' ? row.price_krw : 0,
        seed: row.is_seed === true,
      })),
    eventPriceKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    memberships: membershipRows.error || !membershipRows.data ? null
      : (membershipRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? '',
      })),
    profileCityKnown,
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        category: row.category ?? '',
        createdAt: row.created_at ?? '',
      })),
    boardCategoryKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        checkinDate: row.checkin_date ?? '',
        reviewStatus: row.review_status ?? '',
      })),
  });
}

async function getBatch67Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch67AdminMetrics> {
  const [postRows, likeRows, commentRows, eventRows, rsvpRows,
    reviewRows, membershipRows, participantRows, followRows,
    profileRows, topicRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('likes')
      .select('post_id,created_at')
      .limit(10000),
    supabase.from('comments')
      .select('post_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('event_reviews')
      .select('event_id,rating,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,role,status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('follows')
        .select('follower_id,followed_id,status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('follows')
          .select('follower_id,followed_id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,interests,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
  ]);
  if (postRows.error && likeRows.error && commentRows.error
    && eventRows.error && rsvpRows.error && reviewRows.error
    && membershipRows.error && participantRows.error
    && followRows.error && profileRows.error && topicRows.error) {
    return BATCH67_ADMIN_UNAVAILABLE;
  }
  const eventLocationKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'location' in row);
  const membershipRoleKnown = !membershipRows.error
    && (membershipRows.data ?? []).every(
      (row: any) => 'role' in row);
  const profileInterestKnown = !profileRows.error
    && (profileRows.data ?? []).every(
      (row: any) => 'interests' in row);
  return summarizeBatch67AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    likes: likeRows.error || !likeRows.data ? null
      : (likeRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    eventLocationKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        rating: typeof row.rating === 'number' ? row.rating : 0,
        createdAt: row.created_at ?? '',
      })),
    memberships: membershipRows.error || !membershipRows.data ? null
      : (membershipRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        role: row.role ?? '',
        status: row.status ?? '',
      })),
    membershipRoleKnown,
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? 'active',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [],
        visibility: row.visibility ?? '',
      })),
    profileInterestKnown,
    postTopics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
  });
}

async function getBatch68Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch68AdminMetrics> {
  const [eventRows, rsvpRows, challengeRows, participantRows,
    reviewRows, boardRows, checkinRows, commentRows] =
    await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,topic,starts_on,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,starts_on,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    supabase.from('event_reviews')
      .select('event_id,user_id,rating,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,user_id,kind,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('user_id,body,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('comments')
      .select('id,user_id,parent_id,created_at')
      .limit(10000),
  ]);
  if (eventRows.error && rsvpRows.error && challengeRows.error
    && participantRows.error && reviewRows.error && boardRows.error
    && checkinRows.error && commentRows.error) {
    return BATCH68_ADMIN_UNAVAILABLE;
  }
  const challengeTopicKnown = !challengeRows.error
    && (challengeRows.data ?? []).every(
      (row: any) => 'topic' in row);
  const boardKindKnown = !boardRows.error
    && (boardRows.data ?? []).every(
      (row: any) => 'kind' in row);
  const checkinBodyKnown = !checkinRows.error
    && (checkinRows.data ?? []).every(
      (row: any) => 'body' in row);
  return summarizeBatch68AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        startsOn: row.starts_on ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    challengeTopicKnown,
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        rating: row.rating ?? 0,
        createdAt: row.created_at ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        kind: row.kind ?? '',
        createdAt: row.created_at ?? '',
      })),
    boardKindKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    checkinBodyKnown,
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        parentId: row.parent_id ?? null,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch69Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch69AdminMetrics> {
  const [postRows, eventRows, rsvpRows, commentRows, memberRows,
    checkinRows, savedRows, topicRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('posts')
        .select('user_id,body,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('posts')
          .select('user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,starts_at,is_seed,communities(topic)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at,communities(topic)')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('comments')
      .select('user_id,parent_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_members')
        .select('community_id,user_id,status,profiles(city,visibility)')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_members')
          .select('community_id,user_id,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('challenge_id,user_id,photo_path,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,photo_path,created_at')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('saved_posts')
      .select('user_id,post_id')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
  ]);
  if (postRows.error && eventRows.error && rsvpRows.error
    && commentRows.error && memberRows.error && checkinRows.error
    && savedRows.error && topicRows.error) {
    return BATCH69_ADMIN_UNAVAILABLE;
  }
  const postBodyKnown = !postRows.error
    && (postRows.data ?? []).every((row: any) => 'body' in row);
  const eventTopicKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'communities' in row);
  const memberCityKnown = !memberRows.error
    && (memberRows.data ?? []).every(
      (row: any) => 'profiles' in row);
  const checkinPhotoKnown = !checkinRows.error
    && (checkinRows.data ?? []).every(
      (row: any) => 'photo_path' in row);
  return summarizeBatch69AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        body: row.body ?? '',
        createdAt: row.created_at ?? '',
      })),
    postBodyKnown,
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.communities?.topic ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    eventTopicKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        parentId: row.parent_id ?? null,
        createdAt: row.created_at ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
        city: row.profiles?.city ?? '',
        visibility: row.profiles?.visibility ?? null,
      })),
    memberCityKnown,
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        hasPhoto: !!row.photo_path,
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    checkinPhotoKnown,
    saved: savedRows.error || !savedRows.data ? null
      : (savedRows.data as any[]).map((row) => ({
        userId: row.user_id ?? '',
        postId: row.post_id ?? '',
      })),
    postTopics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
  });
}

async function getBatch70Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch70AdminMetrics> {
  const [eventRows, rsvpRows, reviewRows, checkinRows,
    postRows, topicRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,location,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at,location')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('event_reviews')
      .select('created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('challenge_id,user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('posts')
      .select('id,user_id')
      .limit(10000),
    supabase.from('post_topics')
      .select('post_id,topic')
      .limit(10000),
  ]);
  if (eventRows.error && rsvpRows.error && reviewRows.error
    && checkinRows.error && postRows.error && topicRows.error) {
    return BATCH70_ADMIN_UNAVAILABLE;
  }
  const eventLocationKnown = !eventRows.error
    && (eventRows.data ?? []).every(
      (row: any) => 'location' in row);
  return summarizeBatch70AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        location: row.location ?? null,
        seed: row.is_seed === true,
      })),
    eventLocationKnown,
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        createdAt: row.created_at ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
      })),
    postTopics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
  });
}

async function getBatch71Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch71AdminMetrics> {
  const [postRows, mediaRows, eventRows, rsvpRows, profileRows,
    boardRows, checkinRows, followRows] = await Promise.all([
    supabase.from('posts')
      .select('id,user_id,created_at')
      .limit(10000),
    supabase.from('post_media')
      .select('post_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,topic,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,topic,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    supabase.from('profiles')
      .select('id,interests')
      .limit(10000),
    supabase.from('community_posts')
      .select('community_id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('challenge_id,user_id,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('challenge_id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('follows')
      .select('follower_id,followed_id,status,created_at')
      .limit(10000),
  ]);
  if (postRows.error && mediaRows.error && eventRows.error
    && rsvpRows.error && profileRows.error && boardRows.error
    && checkinRows.error && followRows.error) {
    return BATCH71_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch71AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    media: mediaRows.error || !mediaRows.data ? null
      : (mediaRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        interests: Array.isArray(row.interests) ? row.interests : [],
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch72Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch72AdminMetrics> {
  const [challengeRows, participantRows, communityRows, eventRows,
    rsvpRows, profileRows, boardRows] = await Promise.all([
    (async () => {
      let query = await supabase.from('challenges')
        .select('id,ends_on,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenges')
          .select('id,ends_on')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('challenge_participants')
      .select('challenge_id,user_id')
      .limit(10000),
    (async () => {
      let query = await supabase.from('communities')
        .select('id,topic,status,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('communities')
          .select('id,topic,status')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,community_id,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,community_id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_rsvps')
      .select('event_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,city,visibility')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    (async () => {
      let query = await supabase.from('community_posts')
        .select('community_id,category,kind,created_at')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_posts')
          .select('community_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (challengeRows.error && participantRows.error && communityRows.error
    && eventRows.error && rsvpRows.error && profileRows.error
    && boardRows.error) {
    return BATCH72_ADMIN_UNAVAILABLE;
  }
  return summarizeBatch72AdminMetrics({
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        endsOn: row.ends_on ?? '',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    communities: communityRows.error || !communityRows.data ? null
      : (communityRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        status: row.status ?? '',
        seed: row.is_seed === true,
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? null,
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        category: row.category ?? null,
        kind: row.kind ?? null,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch73Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch73AdminMetrics> {
  const [commentRows, eventRows, reviewRows, profileRows,
    memberRows, checkinRows] = await Promise.all([
    supabase.from('comments')
      .select('id,post_id,user_id,parent_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('community_events')
        .select('id,location,starts_at,is_seed')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,location,starts_at')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('community_events')
          .select('id,starts_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('event_reviews')
      .select('id,event_id,user_id,created_at')
      .limit(10000),
    (async () => {
      let query = await supabase.from('profiles')
        .select('id,city,visibility,interests')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city,interests')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('profiles')
          .select('id,city')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
    supabase.from('community_members')
      .select('community_id,user_id,status')
      .limit(10000),
    (async () => {
      let query = await supabase.from('challenge_checkins')
        .select('id,user_id,photo_path,created_at,review_status')
        .limit(10000);
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,photo_path,created_at')
          .limit(10000) as typeof query;
      }
      if (query.error) {
        query = await supabase.from('challenge_checkins')
          .select('id,user_id,created_at')
          .limit(10000) as typeof query;
      }
      return query;
    })(),
  ]);
  if (commentRows.error && eventRows.error && reviewRows.error
    && profileRows.error && memberRows.error && checkinRows.error) {
    return BATCH73_ADMIN_UNAVAILABLE;
  }
  const eventLocationKnown = !eventRows.error
    && (eventRows.data ?? []).every((row: any) => 'location' in row);
  const profileInterestsKnown = !profileRows.error
    && (profileRows.data ?? []).every((row: any) => 'interests' in row);
  const checkinPhotoKnown = !checkinRows.error
    && (checkinRows.data ?? []).every((row: any) => 'photo_path' in row);
  return summarizeBatch73AdminMetrics({
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        postId: row.post_id ?? '',
        userId: row.user_id ?? '',
        parentId: row.parent_id ?? null,
        createdAt: row.created_at ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        location: row.location ?? null,
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    eventLocationKnown,
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? null,
        interests: Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [],
      })),
    profileInterestsKnown,
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        hasPhoto: !!row.photo_path,
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    checkinPhotoKnown,
  });
}

async function getBatch74Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch74AdminMetrics> {
  const [eventRows, rsvpRows, challengeRows, participantRows,
    profileRows, followRows, boardRows, notificationRows] =
    await Promise.all([
      (async () => {
        let query = await supabase.from('community_events')
          .select('id,community_id,starts_at,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,community_id,starts_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('event_rsvps')
        .select('event_id,user_id,status')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenges')
          .select('id,starts_on,ends_on,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenges')
            .select('id,starts_on,ends_on')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('challenge_participants')
        .select('challenge_id,user_id')
        .limit(10000),
      (async () => {
        let query = await supabase.from('profiles')
          .select('id,city,visibility,interests')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,city,interests')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('profiles')
            .select('id,city')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('follows')
        .select('follower_id,followed_id,status')
        .limit(10000),
      (async () => {
        let query = await supabase.from('community_posts')
          .select('id,community_id,user_id,body,kind,created_at')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_posts')
            .select('id,community_id,user_id,body,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('notifications')
        .select('id,user_id,read_at,created_at')
        .limit(10000),
    ]);
  if (eventRows.error && rsvpRows.error && challengeRows.error
    && participantRows.error && profileRows.error && followRows.error
    && boardRows.error && notificationRows.error) {
    return BATCH74_ADMIN_UNAVAILABLE;
  }
  const profileInterestsKnown = !profileRows.error
    && (profileRows.data ?? []).every((row: any) => 'interests' in row);
  const today = localDateString();
  return summarizeBatch74AdminMetrics({
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    rsvps: rsvpRows.error || !rsvpRows.data ? null
      : (rsvpRows.data as any[]).map((row) => ({
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    challenges: challengeRows.error || !challengeRows.data ? null
      : (challengeRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        phase: today < (row.starts_on ?? '') ? 'upcoming'
          : today > (row.ends_on ?? '') ? 'ended' : 'active',
        seed: row.is_seed === true,
      })),
    participants: participantRows.error || !participantRows.data ? null
      : (participantRows.data as any[]).map((row) => ({
        challengeId: row.challenge_id ?? '',
        userId: row.user_id ?? '',
      })),
    profiles: profileRows.error || !profileRows.data ? null
      : (profileRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        city: row.city ?? '',
        visibility: row.visibility ?? null,
        interests: Array.isArray(row.interests)
          ? row.interests.filter(Boolean) : [],
      })),
    profileInterestsKnown,
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    boardPosts: boardRows.error || !boardRows.data ? null
      : (boardRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        body: row.body ?? '',
        kind: row.kind ?? null,
        createdAt: row.created_at ?? '',
      })),
    notifications: notificationRows.error || !notificationRows.data
      ? null
      : (notificationRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        read: !!row.read_at,
        createdAt: row.created_at ?? '',
      })),
  });
}

async function getBatch75Metrics(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
): Promise<Batch75AdminMetrics> {
  const [postRows, topicRows, eventRows, reviewRows, memberRows,
    followRows, checkinRows, likeRows, commentRows] =
    await Promise.all([
      supabase.from('posts')
        .select('id,user_id,created_at')
        .limit(10000),
      supabase.from('post_topics')
        .select('post_id,topic')
        .limit(10000),
      (async () => {
        let query = await supabase.from('community_events')
          .select('id,topic,starts_at,is_seed')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,topic,starts_at')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('community_events')
            .select('id,starts_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('event_reviews')
        .select('id,event_id,user_id,created_at')
        .limit(10000),
      supabase.from('community_members')
        .select('community_id,user_id,status')
        .limit(10000),
      supabase.from('follows')
        .select('follower_id,followed_id,status')
        .limit(10000),
      (async () => {
        let query = await supabase.from('challenge_checkins')
          .select('id,user_id,body,created_at,review_status')
          .limit(10000);
        if (query.error) {
          query = await supabase.from('challenge_checkins')
            .select('id,user_id,body,created_at')
            .limit(10000) as typeof query;
        }
        if (query.error) {
          query = await supabase.from('challenge_checkins')
            .select('id,user_id,created_at')
            .limit(10000) as typeof query;
        }
        return query;
      })(),
      supabase.from('likes')
        .select('post_id')
        .limit(10000),
      supabase.from('comments')
        .select('post_id')
        .limit(10000),
    ]);
  if (postRows.error && topicRows.error && eventRows.error
    && reviewRows.error && memberRows.error && followRows.error
    && checkinRows.error && likeRows.error && commentRows.error) {
    return BATCH75_ADMIN_UNAVAILABLE;
  }
  const eventTopicKnown = !eventRows.error
    && (eventRows.data ?? []).every((row: any) => 'topic' in row);
  const checkinTextKnown = !checkinRows.error
    && (checkinRows.data ?? []).every((row: any) => 'body' in row);
  return summarizeBatch75AdminMetrics({
    posts: postRows.error || !postRows.data ? null
      : (postRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    topics: topicRows.error || !topicRows.data ? null
      : (topicRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
        topic: row.topic ?? '',
      })),
    events: eventRows.error || !eventRows.data ? null
      : (eventRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        topic: row.topic ?? '',
        startsAt: row.starts_at ?? '',
        seed: row.is_seed === true,
      })),
    eventTopicKnown,
    reviews: reviewRows.error || !reviewRows.data ? null
      : (reviewRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        eventId: row.event_id ?? '',
        userId: row.user_id ?? '',
        createdAt: row.created_at ?? '',
      })),
    members: memberRows.error || !memberRows.data ? null
      : (memberRows.data as any[]).map((row) => ({
        communityId: row.community_id ?? '',
        userId: row.user_id ?? '',
        status: row.status ?? '',
      })),
    follows: followRows.error || !followRows.data ? null
      : (followRows.data as any[]).map((row) => ({
        followerId: row.follower_id ?? '',
        followedId: row.followed_id ?? '',
        status: row.status ?? '',
      })),
    checkins: checkinRows.error || !checkinRows.data ? null
      : (checkinRows.data as any[]).map((row) => ({
        id: row.id ?? '',
        userId: row.user_id ?? '',
        hasText: typeof row.body === 'string'
          && row.body.trim().length > 0,
        createdAt: row.created_at ?? '',
        reviewStatus: row.review_status ?? '',
      })),
    checkinTextKnown,
    likes: likeRows.error || !likeRows.data ? null
      : (likeRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
      })),
    comments: commentRows.error || !commentRows.data ? null
      : (commentRows.data as any[]).map((row) => ({
        postId: row.post_id ?? '',
      })),
  });
}

export async function getAdminStats(): Promise<AdminStats> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  async function count(table: string, filter?: (q: any) => any): Promise<number | null> {
    let query = supabase!.from(table).select('id', { count: 'exact', head: true });
    if (filter) query = filter(query);
    const { count: value, error } = await query;
    return error ? null : value ?? null;
  }
  // Communities + pending join requests connect the Meetups unit to the
  // dashboard: hosts approve requests in-app, admins watch the totals.
  // Full counts need the admin read policies in
  // 20261214_meetups_unit.sql; until then these may under-report.
  async function seedCount(table: string, titleColumn: string): Promise<number | null> {
    const marked = await count(table, (q) => q.eq('is_seed', true));
    if (marked !== null) return marked;
    return count(table, (q) => q.or(
      `${titleColumn}.ilike.[Sample]%,${titleColumn}.ilike.[샘플]%`,
    ));
  }
  const [members, posts, meetups, communities, pendingJoinRequests, challenges, checkins, notifications, openReports, conversations, messages, referrals, onboardingCompleted, onboardingSkipped, noShows90d, seedCommunities, seedMeetups, seedChallenges, pushSubscriptions, dataExports, dataExports30d, waitlisted, announcements, reviewRequests, challengeAnnouncements, checkinsPendingReview, checkinsApproved, checkinsRejected, archivedGroups, pinnedAnnouncements, groupMembers, groupPosts, pinnedMessages, messageReplies, groupChatAnnouncements, notificationsUnread, notifications7d, notificationPreferenceRows, profileStats, hiddenPosts, notInterestedSignals, pinnedPosts, exploreMetrics, shortsMetrics, meetupDetailMetrics, challengeDetailMetrics, groupDetailMetrics, homeUpcoming7d, homeActiveChallenges, homePosts7d, homeNewMembers7d, myMetrics, composeMetrics, communityMetrics, inviteMetrics, achievementMetrics, safetyMetrics, onboardingMetrics, batchMetrics, batch2Metrics, batch3Metrics, batch4Metrics, batch5Metrics, batch6Metrics, batch7Metrics, batch8Metrics, batch9Metrics, batch10Metrics, batch11Metrics, batch12Metrics, batch13Metrics, batch14Metrics, batch15Metrics, batch16Metrics, batch17Metrics, batch18Metrics, batch19Metrics, batch20Metrics, batch29Metrics, batch30Metrics, batch31Metrics, batch32Metrics, batch33Metrics, batch34Metrics, batch35Metrics, batch36Metrics, batch37Metrics, batch38Metrics, batch40Metrics, batch41Metrics, batch42Metrics, batch43Metrics, batch44Metrics, batch45Metrics, batch46Metrics, batch47Metrics, batch48Metrics, batch49Metrics, batch51Metrics, batch52Metrics, batch53Metrics, batch54Metrics, batch55Metrics, batch56Metrics, batch57Metrics, batch58Metrics, batch59Metrics, batch60Metrics, batch61Metrics, batch62Metrics, batch63Metrics, batch64Metrics, batch65Metrics, batch66Metrics, batch67Metrics, batch68Metrics, batch69Metrics, batch70Metrics, batch71Metrics, batch72Metrics, batch73Metrics, batch74Metrics, batch75Metrics, batch76Metrics, batch77Metrics, batch78Metrics, batch79Metrics, batch80Metrics, batch81Metrics, batch82Metrics, batch83Metrics, batch84Metrics, batch85Metrics, batch86Metrics, batch87Metrics, batch88Metrics, batch89Metrics, batch90Metrics, batch91Metrics, batch92Metrics, batch93Metrics, batch94Metrics, batch95Metrics, batch96Metrics, batch97Metrics, batch98Metrics, batch99Metrics, batch100Metrics, batch101Metrics, batch102Metrics, batch103Metrics, batch104Metrics, batch105Metrics, batch106Metrics, batch107Metrics, batch108Metrics, batch109Metrics, batch110Metrics, batch111Metrics, batch112Metrics, batch113Metrics, batch114Metrics, batch115Metrics, batch116Metrics, batch117Metrics, batch118Metrics, batch119Metrics, batch120Metrics, batch121Metrics, batch122Metrics, batch123Metrics, batch124Metrics, batch125Metrics, batch126Metrics, batch127Metrics, batch128Metrics, batch129Metrics, batch130Metrics, batch131Metrics, batch132Metrics, batch133Metrics, batch134Metrics, batch135Metrics, batch136Metrics, batch137Metrics, batch138Metrics, batch139Metrics, batch140Metrics, batch141Metrics, batch142Metrics, batch143Metrics, batch144Metrics, batch145Metrics, batch146Metrics, batch147Metrics, batch148Metrics, batch149Metrics, batch150Metrics, batch151Metrics, batch152Metrics, batch153Metrics, batch154Metrics, batch155Metrics, batch156Metrics, batch157Metrics, batch158Metrics, batch159Metrics, batch160Metrics, batch163Metrics, batch164Metrics, batch165Metrics, batch169Metrics] =
    await Promise.all([
      count('profiles'),
      count('posts'),
      count('community_events'),
      count('communities'),
      count('community_members', (q) => q.eq('status', 'pending')),
      // Challenge counts need the admin read policies in
      // 20261214_challenges_unit.sql; before it is applied the tables
      // do not exist and these read as unavailable (null), not zero.
      count('challenges'),
      count('challenge_checkins'),
      // Notification volume connects the Activities unit to the dashboard.
      // Full counts need the admin read policy in
      // 20261214_activities_unit.sql; before it, only the admin's own
      // notifications are visible and this under-reports.
      count('notifications'),
      count('reports', (q) => q.eq('status', 'open')),
      // Social & growth unit: conversation/message/referral volume.
      // Full counts need the admin read policies in
      // 20261214_social_growth_unit.sql; before it is applied the
      // tables do not exist and these read as unavailable (null).
      // Message bodies are reviewed through report snapshots, not
      // browsed here.
      count('conversations'),
      count('messages'),
      count('referrals'),
      // Onboarding completion connects the onboarding unit; the columns
      // do not exist before its migration, so these read null, not zero.
      count('profiles', (q) => q.not('onboarding_completed_at', 'is', null)),
      count('profiles', (q) => q.not('onboarding_skipped_at', 'is', null)),
      // Trust & safety unit: recent no-show volume. Needs the admin
      // read policy in 20261215_trust_safety_unit.sql; before it the
      // table is missing and this reads unavailable (null), not zero.
      count('event_attendance', (q) => q
        .eq('status', 'no_show')
        .gte('created_at', new Date(Date.now() - 90 * 24 * 3600_000).toISOString())),
      seedCount('communities', 'name'),
      seedCount('community_events', 'title'),
      seedCount('challenges', 'title'),
      // Push & reminders unit: subscription volume. Needs the admin
      // read policy in 20261215_push_reminders_unit.sql; before it the
      // table is missing and this reads unavailable (null), not zero.
      count('push_subscriptions'),
      // Data export unit: download volume connects account rights to
      // the dashboard. Needs the admin read policy in
      // 20261215_data_export_unit.sql; before it the table is missing
      // and these read unavailable (null), not zero.
      count('data_export_events'),
      count('data_export_events', (q) => q.gte(
        'created_at', new Date(Date.now() - 30 * 24 * 3600_000).toISOString())),
      // Host tools unit: waitlist depth connects host operations to
      // the dashboard; announcements/review requests need the host
      // tools migration (kind column / notification type) and read
      // unavailable (null) before it, not zero.
      count('event_rsvps', (q) => q.eq('status', 'waitlisted')),
      count('community_posts', (q) => q.eq('kind', 'announcement')),
      count('notifications', (q) => q.eq('type', 'review_request')),
      // Challenge tools unit: announcement volume and review queue
      // depth connect creator operations to the dashboard. The table /
      // column do not exist before its migration, so these read
      // unavailable (null), not zero. Admin read policies in the same
      // migration make the counts cover every challenge.
      count('challenge_announcements'),
      count('challenge_checkins', (q) => q.eq('review_status', 'pending')),
      count('challenge_checkins', (q) => q.eq('review_status', 'approved')),
      count('challenge_checkins', (q) => q.eq('review_status', 'rejected')),
      // Group tools unit: archive depth, pinned announcement volume,
      // and overall group membership / board activity connect group
      // operations to the dashboard. pinned_at does not exist before
      // its migration, so that count reads unavailable (null).
      count('communities', (q) => q.eq('status', 'archived')),
      count('community_posts', (q) => q.not('pinned_at', 'is', null)),
      count('community_members', (q) => q.eq('status', 'active')),
      count('community_posts'),
      // Messages unit: pin/reply/announcement volume connects message
      // operations to the dashboard. Columns do not exist before its
      // migration, so these read unavailable (null), not zero.
      count('messages', (q) => q.not('pinned_at', 'is', null)),
      count('messages', (q) => q.not('reply_to_id', 'is', null)),
      count('conversations', (q) => q.not('announcement', 'is', null)),
      // Notifications unit: unread backlog + recent volume show whether
      // notifications are landing and being opened; preference rows show
      // how many members tuned them. Aggregate counts only.
      count('notifications', (q) => q.is('read_at', null)),
      count('notifications', (q) => q.gte(
        'created_at', new Date(Date.now() - 7 * 24 * 3600_000).toISOString())),
      count('notification_preferences'),
      getProfileCompletenessStats(supabase),
      // Feed unit: feedback volume shows whether sorting/hiding is
      // being used; pinned volume shows profile curation. The table
      // and column do not exist before the migration, so these read
      // unavailable (null), not zero.
      count('post_feedback', (q) => q.eq('kind', 'hide').eq('topic', '')),
      count('post_feedback', (q) => q.eq('kind', 'not_interested').eq('topic', '')),
      count('posts', (q) => q.not('pinned_at', 'is', null)),
      getExploreMetrics(supabase),
      getShortsMetrics(supabase),
      getMeetupDetailMetrics(supabase),
      getChallengeDetailMetrics(supabase),
      getGroupDetailMetrics(supabase),
      // Home unit 2: home-section supply from core rows.
      count('community_events', (q) => q
        .gte('starts_at', new Date().toISOString())
        .lte('starts_at', new Date(Date.now() + 7 * 24 * 3600_000).toISOString())),
      count('challenges', (q) => q
        .lte('starts_on', new Date().toISOString().slice(0, 10))
        .gte('ends_on', new Date().toISOString().slice(0, 10))),
      count('posts', (q) => q.gte(
        'created_at', new Date(Date.now() - 7 * 24 * 3600_000).toISOString())),
      count('profiles', (q) => q.gte(
        'created_at', new Date(Date.now() - 7 * 24 * 3600_000).toISOString())),
      // MY unit aggregate RPC; nulls until its migration is applied.
      getMyMetrics(supabase),
      // Compose unit aggregate RPC; nulls until its migration.
      getComposeMetrics(supabase),
      // Community tab unit: derived from core rows, no migration.
      getCommunityMetrics(supabase),
      // Invite & share unit: derived from referrals rows, no migration.
      getInviteMetrics(supabase),
      // Achievement & level unit: derived per member, no migration.
      getAchievementMetrics(supabase),
      // Safety & blocking unit: derived from reports rows, no migration.
      getSafetyMetrics(supabase),
      // Onboarding unit 2: derived from profile rows, no migration.
      getOnboardingMetrics(supabase),
      // Batch unit 1: comments/follows/schedule, no migration.
      getBatchMetrics(supabase),
      getBatch2Metrics(supabase),
      // Batch unit 3: reviews/group activity/challenge signals.
      getBatch3Metrics(supabase),
      // Batch unit 4: notification targets/messages/shareable profiles.
      getBatch4Metrics(supabase),
      // Batch unit 5: weekly activity/explore supply/compose topics.
      getBatch5Metrics(supabase),
      // Batch unit 6: host prep/challenge reminder/group board.
      getBatch6Metrics(supabase),
      // Batch unit 7: hashtags/discovery/greetings, no migration.
      getBatch7Metrics(supabase),
      // Batch unit 8: photos/review photos/Shorts, no migration.
      getBatch8Metrics(supabase),
      // Batch unit 9: activity calendar/trends/recommendations.
      getBatch9Metrics(supabase),
      // Batch unit 10: group schedule/hall of fame/attendance.
      getBatch10Metrics(supabase),
      // Batch unit 11: feed freshness/autocomplete supply/profile reports.
      getBatch11Metrics(supabase),
      // Batch unit 12: waitlist queues/group board/streaks.
      getBatch12Metrics(supabase),
      // Batch unit 13: daily question/regions/interests.
      getBatch13Metrics(supabase),
      // Batch unit 14: shared interests/welcome/photo collection.
      getBatch14Metrics(supabase),
      // Batch unit 15: hosting/group/challenge operations stats.
      getBatch15Metrics(supabase),
      // Batch unit 16: weekly highlights/contribution/combo.
      getBatch16Metrics(supabase),
      // Batch unit 17: review prompt/group popular/challenge invite.
      getBatch17Metrics(supabase),
      // Batch unit 18: follower activity/places/challenge projection.
      getBatch18Metrics(supabase),
      // Batch unit 19: group attendance/topics/invite performance.
      getBatch19Metrics(supabase),
      // Batch unit 20: meetup/challenge/group category stats.
      getBatch20Metrics(supabase),
      // Batch unit 29: roster/announcement/streak-rest counts.
      getBatch29Metrics(supabase),
      // Batch unit 30: backup export / visibility counts.
      getBatch30Metrics(supabase),
      // Batch unit 31: weather/supplies/rules counts.
      getBatch31Metrics(supabase),
      // Batch unit 32: team-ready/album/intro counts.
      getBatch32Metrics(supabase),
      // Batch unit 33: week strip/region card/digest counts.
      getBatch33Metrics(supabase),
      // Batch unit 34: review insight/recap/season counts.
      getBatch34Metrics(supabase),
      // Batch unit 35: annual/check-in window/pending counts.
      getBatch35Metrics(supabase),
      // Batch unit 36: today picks/category popular/weekly best.
      getBatch36Metrics(supabase),
      // Batch unit 37: change notices/welcome/celebration.
      getBatch37Metrics(supabase),
      // Batch unit 38: scheduled/comment mentions/saved sharing.
      getBatch38Metrics(supabase),
      // Batch unit 40: waitlist guide/weekly board/photo filters.
      getBatch40Metrics(supabase),
      // Batch unit 41: new members/empty-result picks/conflicts.
      getBatch41Metrics(supabase),
      // Batch unit 42: attendee pairs/handover/retry counts.
      getBatch42Metrics(supabase),
      getBatch43Metrics(supabase),
      // Batch unit 44: completeness/recommendable/role counts.
      getBatch44Metrics(supabase),
      // Batch unit 45: shorts/search/overview supply counts.
      getBatch45Metrics(supabase),
      // Batch unit 46: review requests/report supply/cheers.
      getBatch46Metrics(supabase),
      // Batch unit 47: interest spotlight/topic use/badge supply.
      getBatch47Metrics(supabase),
      // Batch unit 48: place supply/new members/challenge durations.
      getBatch48Metrics(supabase),
      // Batch unit 49: region week/following supply/saved supply.
      getBatch49Metrics(supabase),
      // Batch unit 51: weekend supply/host trust/category supply.
      getBatch51Metrics(supabase),
      // Batch unit 52: question/category/greeting/ranking/
      // calendar/weekly supply counts.
      getBatch52Metrics(supabase),
      // Batch unit 53: new-post/search/prep/announcement/
      // cheer/message supply counts.
      getBatch53Metrics(supabase),
      // Batch unit 54: group-news/free/review/popular/
      // forecast/notification supply counts.
      getBatch54Metrics(supabase),
      // Batch unit 55: photo/weekly-challenge/review-trust/
      // rules/follower/compose-photo supply counts.
      getBatch55Metrics(supabase),
      // Batch unit 56: recommended-group/closing/region/
      // new-meetup/ranking/comment supply counts.
      getBatch56Metrics(supabase),
      // Batch unit 57: today-list/new-group/matching/board-topic/
      // weekday/saved supply counts.
      getBatch57Metrics(supabase),
      // Batch unit 58: comment-heavy/region-group/host-other/
      // anniversary/participant/attendance supply counts.
      getBatch58Metrics(supabase),
      getBatch59Metrics(supabase),
      // Batch unit 60: comment/today/region/record supply counts.
      getBatch60Metrics(supabase),
      // Batch unit 61: following/weekend/role/gallery/cheer/
      // reaction supply counts.
      getBatch61Metrics(supabase),
      // Batch unit 62: recommended/new/activity/interest/region/
      // my-group supply counts.
      getBatch62Metrics(supabase),
      // Batch unit 63: topic/region/review-author/join/time/
      // following supply counts.
      getBatch63Metrics(supabase),
      // Batch unit 64: month/category/follow-pick/question/photo
      // time/notification-week supply counts.
      getBatch64Metrics(supabase),
      // Batch unit 65: topic-week/group-category/place-region/
      // member-follow/participant-interest/message-week counts.
      getBatch65Metrics(supabase),
      // Batch unit 66: reason/group-rank/region-match/board-review/
      // streak/my-group-meetup supply counts.
      getBatch66Metrics(supabase),
      getBatch67Metrics(supabase),
      getBatch68Metrics(supabase),
      getBatch69Metrics(supabase),
      getBatch70Metrics(supabase),
      getBatch71Metrics(supabase),
      // Batch unit 72: deadline/group-topic/region/board-trend/
      // participant-region/my-week supply counts.
      getBatch72Metrics(supabase),
      getBatch73Metrics(supabase),
      getBatch74Metrics(supabase),
      getBatch75Metrics(supabase),
      import('./batch76Admin').then((m) => m.getBatch76Metrics(supabase)),
      import('./batch77Admin').then((m) => m.getBatch77Metrics(supabase)),
      import('./batch78Admin').then((m) => m.getBatch78Metrics(supabase)),
      import('./batch79Admin').then((m) => m.getBatch79Metrics(supabase)),
      import('./batch80Admin').then((m) => m.getBatch80Metrics(supabase)),
      import('./batch81Admin').then((m) => m.getBatch81Metrics(supabase)),
      import('./batch82Admin').then((m) => m.getBatch82Metrics(supabase)),
      import('./batch83Admin').then((m) => m.getBatch83Metrics(supabase)),
      import('./batch84Admin').then((m) => m.getBatch84Metrics(supabase)),
      import('./batch85Admin').then((m) => m.getBatch85Metrics(supabase)),
      import('./batch86Admin').then((m) => m.getBatch86Metrics(supabase)),
      import('./batch87Admin').then((m) => m.getBatch87Metrics(supabase)),
      import('./batch88Admin').then((m) => m.getBatch88Metrics(supabase)),
      import('./batch89Admin').then((m) => m.getBatch89Metrics(supabase)),
      import('./batch90Admin').then((m) => m.getBatch90Metrics(supabase)),
      import('./batch91Admin').then((m) => m.getBatch91Metrics(supabase)),
      import('./batch92Admin').then((m) => m.getBatch92Metrics(supabase)),
      import('./batch93Admin').then((m) => m.getBatch93Metrics(supabase)),
      import('./batch94Admin').then((m) => m.getBatch94Metrics(supabase)),
      import('./batch95Admin').then((m) => m.getBatch95Metrics(supabase)),
      import('./batch96Admin').then((m) => m.getBatch96Metrics(supabase)),
      import('./batch97Admin').then((m) => m.getBatch97Metrics(supabase)),
      import('./batch98Admin').then((m) => m.getBatch98Metrics(supabase)),
      import('./batch99Admin').then((m) => m.getBatch99Metrics(supabase)),
      import('./batch100Admin').then((m) => m.getBatch100Metrics(supabase)),
      import('./batch101Admin').then((m) => m.getBatch101Metrics(supabase)),
      import('./batch102Admin').then((m) => m.getBatch102Metrics(supabase)),
      import('./batch103Admin').then((m) => m.getBatch103Metrics(supabase)),
      import('./batch104Admin').then((m) => m.getBatch104Metrics(supabase)),
      import('./batch105Admin').then((m) => m.getBatch105Metrics(supabase)),
      import('./batch106Admin').then((m) => m.getBatch106Metrics(supabase)),
      import('./batch107Admin').then((m) => m.getBatch107Metrics(supabase)),
      import('./batch108Admin').then((m) => m.getBatch108Metrics(supabase)),
      import('./batch109Admin').then((m) => m.getBatch109Metrics(supabase)),
      import('./batch110Admin').then((m) => m.getBatch110Metrics(supabase)),
      import('./batch111Admin').then((m) => m.getBatch111Metrics(supabase)),
      import('./batch112Admin').then((m) => m.getBatch112Metrics(supabase)),
      import('./batch113Admin').then((m) => m.getBatch113Metrics(supabase)),
      import('./batch114Admin').then((m) => m.getBatch114Metrics(supabase)),
      import('./batch115Admin').then((m) => m.getBatch115Metrics(supabase)),
      import('./batch116Admin').then((m) => m.getBatch116Metrics(supabase)),
      import('./batch117Admin').then((m) => m.getBatch117Metrics(supabase)),
      import('./batch118Admin').then((m) => m.getBatch118Metrics(supabase)),
      import('./batch119Admin').then((m) => m.getBatch119Metrics(supabase)),
      import('./batch120Admin').then((m) => m.getBatch120Metrics(supabase)),
      import('./batch121Admin').then((m) => m.getBatch121Metrics(supabase)),
      import('./batch122Admin').then((m) => m.getBatch122Metrics(supabase)),
      import('./batch123Admin').then((m) => m.getBatch123Metrics(supabase)),
      import('./batch124Admin').then((m) => m.getBatch124Metrics(supabase)),
      import('./batch125Admin').then((m) => m.getBatch125Metrics(supabase)),
      import('./batch126Admin').then((m) => m.getBatch126Metrics(supabase)),
      import('./batch127Admin').then((m) => m.getBatch127Metrics(supabase)),
      import('./batch128Admin').then((m) => m.getBatch128Metrics(supabase)),
      import('./batch129Admin').then((m) => m.getBatch129Metrics(supabase)),
      import('./batch130Admin').then((m) => m.getBatch130Metrics(supabase)),
      import('./batch131Admin').then((m) => m.getBatch131Metrics(supabase)),
      import('./batch132Admin').then((m) => m.getBatch132Metrics(supabase)),
      import('./batch133Admin').then((m) => m.getBatch133Metrics(supabase)),
      import('./batch134Admin').then((m) => m.getBatch134Metrics(supabase)),
      import('./batch135Admin').then((m) => m.getBatch135Metrics(supabase)),
      import('./batch136Admin').then((m) => m.getBatch136Metrics(supabase)),
      import('./batch137Admin').then((m) => m.getBatch137Metrics(supabase)),
      import('./batch138Admin').then((m) => m.getBatch138Metrics(supabase)),
      import('./batch139Admin').then((m) => m.getBatch139Metrics(supabase)),
      import('./batch140Admin').then((m) => m.getBatch140Metrics(supabase)),
      import('./batch141Admin').then((m) => m.getBatch141Metrics(supabase)),
      import('./batch142Admin').then((m) => m.getBatch142Metrics(supabase)),
      import('./batch143Admin').then((m) => m.getBatch143Metrics(supabase)),
      import('./batch144Admin').then((m) => m.getBatch144Metrics(supabase)),
      import('./batch145Admin').then((m) => m.getBatch145Metrics(supabase)),
      import('./batch146Admin').then((m) => m.getBatch146Metrics(supabase)),
      import('./batch147Admin').then((m) => m.getBatch147Metrics(supabase)),
      import('./batch148Admin').then((m) => m.getBatch148Metrics(supabase)),
      import('./batch149Admin').then((m) => m.getBatch149Metrics(supabase)),
      import('./batch150Admin').then((m) => m.getBatch150Metrics(supabase)),
      import('./batch151Admin').then((m) => m.getBatch151Metrics(supabase)),
      import('./batch152Admin').then((m) => m.getBatch152Metrics(supabase)),
      import('./batch153Admin').then((m) => m.getBatch153Metrics(supabase)),
      import('./batch154Admin').then((m) => m.getBatch154Metrics(supabase)),
      import('./batch155Admin').then((m) => m.getBatch155Metrics(supabase)),
      import('./batch156Admin').then((m) => m.getBatch156Metrics(supabase)),
      import('./batch157Admin').then((m) => m.getBatch157Metrics(supabase)),
      import('./batch158Admin').then((m) => m.getBatch158Metrics(supabase)),
      import('./batch159Admin').then((m) => m.getBatch159Metrics(supabase)),
      import('./batch160Admin').then((m) => m.getBatch160Metrics(supabase)),
      import('./batch163Admin').then((m) => m.getBatch163Metrics(supabase)),
      import('./batch164Admin').then((m) => m.getBatch164Metrics(supabase)),
      import('./batch165Admin').then((m) => m.getBatch165Metrics(supabase)),
      import('./batch169Admin').then((m) => m.getBatch169Metrics(supabase)),
    ]);
  return {
    members, posts, meetups, communities, pendingJoinRequests,
    challenges, checkins, notifications, openReports,
    conversations, messages, referrals,
    onboardingCompleted, onboardingSkipped, noShows90d,
    seedCommunities, seedMeetups, seedChallenges, pushSubscriptions,
    dataExports, dataExports30d,
    waitlisted, announcements, reviewRequests,
    challengeAnnouncements, checkinsPendingReview,
    checkinsApproved, checkinsRejected,
    archivedGroups, pinnedAnnouncements, groupMembers, groupPosts,
    pinnedMessages, messageReplies, groupChatAnnouncements,
    notificationsUnread, notifications7d, notificationPreferenceRows,
    completeProfiles: profileStats.completeProfiles,
    averageCompleteness: profileStats.averageCompleteness,
    profilesWithPrimary: profileStats.profilesWithPrimary,
    hiddenPosts, notInterestedSignals, pinnedPosts,
    exploreUpcoming30d: exploreMetrics.exploreUpcoming30d,
    exploreRegions: exploreMetrics.exploreRegions,
    exploreActiveCategories: exploreMetrics.exploreActiveCategories,
    shorts: shortsMetrics.shorts,
    shortsLikes: shortsMetrics.shortsLikes,
    shortsComments: shortsMetrics.shortsComments,
    shortsOpenReports: shortsMetrics.shortsOpenReports,
    meetupUpcoming30d: meetupDetailMetrics.meetupUpcoming30d,
    meetupFillRate: meetupDetailMetrics.meetupFillRate,
    meetupFullUpcoming: meetupDetailMetrics.meetupFullUpcoming,
    meetupReviewAverage: meetupDetailMetrics.meetupReviewAverage,
    challengeActive: challengeDetailMetrics.challengeActive,
    challengeTodayCheckins: challengeDetailMetrics.challengeTodayCheckins,
    challengePhotoCheckins: challengeDetailMetrics.challengePhotoCheckins,
    challengeCheerComments: challengeDetailMetrics.challengeCheerComments,
    challengeCompletionRate: challengeDetailMetrics.challengeCompletionRate,
    groupActive30d: groupDetailMetrics.groupActive30d,
    groupCategorizedPosts: groupDetailMetrics.groupCategorizedPosts,
    groupPhotoPosts: groupDetailMetrics.groupPhotoPosts,
    groupPendingJoins: groupDetailMetrics.groupPendingJoins,
    groupWithUpcoming: groupDetailMetrics.groupWithUpcoming,
    homeUpcoming7d, homeActiveChallenges, homePosts7d, homeNewMembers7d,
    supportTotal: myMetrics.supportTotal,
    supportOpen: myMetrics.supportOpen,
    supportAnswered: myMetrics.supportAnswered,
    savedPostsTotal: myMetrics.savedPosts,
    blocksTotal: myMetrics.blocks,
    composeDrafts: composeMetrics.drafts,
    composeScheduled: composeMetrics.scheduledPosts,
    composeHashtagPosts: composeMetrics.hashtagPosts,
    composeMentionPosts: composeMetrics.mentionPosts,
    composeLocationPosts: composeMetrics.locationPosts,
    communityActiveGroups: communityMetrics.communityActiveGroups,
    communityNewGroups30d: communityMetrics.communityNewGroups30d,
    communityPopularReactions7d: communityMetrics.communityPopularReactions7d,
    communityBoardPosts7d: communityMetrics.communityBoardPosts7d,
    invites7d: inviteMetrics.invites7d,
    invites30d: inviteMetrics.invites30d,
    inviteCommunityJoins: inviteMetrics.inviteCommunityJoins,
    inviteFriendJoins: inviteMetrics.inviteFriendJoins,
    distinctInviters: inviteMetrics.distinctInviters,
    achievementMembers: achievementMetrics.achievementMembers,
    achievementsEarned: achievementMetrics.achievementsEarned,
    averageLevel: achievementMetrics.averageLevel,
    level3PlusMembers: achievementMetrics.level3PlusMembers,
    safetyReportsTotal: safetyMetrics.safetyReportsTotal,
    safetyReports7d: safetyMetrics.safetyReports7d,
    safetyReportsPending: safetyMetrics.safetyReportsPending,
    safetyReportsClosed: safetyMetrics.safetyReportsClosed,
    safetyReportsClosedRate: safetyMetrics.safetyReportsClosedRate,
    safetyTopReasonCount: safetyMetrics.safetyTopReasonCount,
    onboardingWithInterests: onboardingMetrics.onboardingWithInterests,
    onboardingWithCity: onboardingMetrics.onboardingWithCity,
    onboardingCompleted7d: onboardingMetrics.onboardingCompleted7d,
    onboardingNotStarted: onboardingMetrics.onboardingNotStarted,
    batchComments7d: batchMetrics.comments7d,
    batchCommentReplies: batchMetrics.commentReplies,
    batchCommentAuthors7d: batchMetrics.commentAuthors7d,
    batchFollows7d: batchMetrics.follows7d,
    batchDistinctFollowers: batchMetrics.distinctFollowers,
    batchScheduleMeetups: batchMetrics.scheduleUpcomingMeetups,
    batchScheduleChallengeMembers: batchMetrics.scheduleActiveChallengeMembers,
    librarySaved7d: batch2Metrics.saved7d,
    libraryDistinctSavers: batch2Metrics.distinctSavers,
    librarySavedWithPhoto: batch2Metrics.savedWithPhoto,
    libraryActiveFollows: batch2Metrics.activeFollows,
    libraryFollowedPosts7d: batch2Metrics.followedPosts7d,
    libraryFollowedAuthors7d: batch2Metrics.followedAuthors7d,
    reviewCollection7d: batch3Metrics.reviews7d,
    reviewCollectionEvents: batch3Metrics.reviewEvents,
    groupFreshGroups7d: batch3Metrics.groupFreshGroups7d,
    groupUpcomingGroups: batch3Metrics.groupUpcomingGroups,
    challengeClosingSoon: batch3Metrics.challengeClosingSoon,
    challengeActiveParticipants: batch3Metrics.challengeActiveParticipants,
    notificationExact7d: batch4Metrics.notificationExact7d,
    notificationListOnly7d: batch4Metrics.notificationListOnly7d,
    notificationUnreadTotal: batch4Metrics.notificationUnread,
    messages7d: batch4Metrics.messages7d,
    messageReplies7d: batch4Metrics.messageReplies7d,
    profilesShareable: batch4Metrics.profilesShareable,
    weeklyPosts7d: batch5Metrics.weeklyPosts7d,
    weeklyActiveAuthors7d: batch5Metrics.weeklyActiveAuthors7d,
    exploreCategorizedPosts7d: batch5Metrics.exploreCategorizedPosts7d,
    exploreRegionsUpcoming: batch5Metrics.exploreRegionsUpcoming,
    exploreLocatedMeetupsUpcoming: batch5Metrics.exploreLocatedMeetupsUpcoming,
    composeTopicsUsed7d: batch5Metrics.composeTopicsUsed7d,
    hostUpcomingMeetups7d: batch6Metrics.hostUpcomingMeetups7d,
    hostActiveHosts7d: batch6Metrics.hostActiveHosts7d,
    challengePendingMembersToday: batch6Metrics.challengePendingMembersToday,
    challengeCheckinRateToday: batch6Metrics.challengeCheckinRateToday,
    groupBoardPosts7d: batch6Metrics.groupBoardPosts7d,
    groupBoardActiveGroups7d: batch6Metrics.groupBoardActiveGroups7d,
    groupBoardAuthors7d: batch6Metrics.groupBoardAuthors7d,
    hashtagPosts30d: batch7Metrics.hashtagPosts30d,
    distinctHashtags30d: batch7Metrics.distinctHashtags30d,
    topHashtagPosts30d: batch7Metrics.topHashtagPosts30d,
    discoverableMembers: batch7Metrics.discoverableMembers,
    discoverableWithInterests: batch7Metrics.discoverableWithInterests,
    discoverableWithCity: batch7Metrics.discoverableWithCity,
    discoverableCities: batch7Metrics.discoverableCities,
    greetableMeetupsUpcoming: batch7Metrics.greetableMeetupsUpcoming,
    goingMembersUpcoming: batch7Metrics.goingMembersUpcoming,
    photoPosts: batch8Metrics.photoPosts,
    photosTotal: batch8Metrics.photosTotal,
    photoAuthors: batch8Metrics.photoAuthors,
    reviewPhotoPosts: batch8Metrics.reviewPhotoPosts,
    reviewPhotoGroups: batch8Metrics.reviewPhotoGroups,
    reviewPhotos30d: batch8Metrics.reviewPhotos30d,
    shortsTotal: batch8Metrics.shortsTotal,
    shortsAuthors: batch8Metrics.shortsAuthors,
    shorts30d: batch8Metrics.shorts30d,
    calendarActiveMembers30d: batch9Metrics.calendarActiveMembers30d,
    calendarActiveDays30d: batch9Metrics.calendarActiveDays30d,
    trendTopics30d: batch9Metrics.trendTopics30d,
    trendRisingTopics: batch9Metrics.trendRisingTopics,
    trendTopTopicPosts30d: batch9Metrics.trendTopTopicPosts30d,
    recommendableMeetups: batch9Metrics.recommendableMeetups,
    fillingMeetups: batch9Metrics.fillingMeetups,
    freeUpcomingMeetups: batch9Metrics.freeUpcomingMeetups,
    soonMeetups7d: batch9Metrics.soonMeetups7d,
    scheduledMeetups30d: batch10Metrics.scheduledMeetups30d,
    scheduledGroups30d: batch10Metrics.scheduledGroups30d,
    hallChallenges: batch10Metrics.hallChallenges,
    hallCompletions: batch10Metrics.hallCompletions,
    hallMembers: batch10Metrics.hallMembers,
    attendedMarks30d: batch10Metrics.attendedMarks30d,
    noShowMarks30d: batch10Metrics.noShowMarks30d,
    attendanceRate30d: batch10Metrics.attendanceRate30d,
    feedPosts1h: batch11Metrics.feedPosts1h,
    feedAuthors24h: batch11Metrics.feedAuthors24h,
    autocompleteTopics7d: batch11Metrics.autocompleteTopics7d,
    autocompleteCategories7d: batch11Metrics.autocompleteCategories7d,
    profileReportsOpen: batch11Metrics.profileReportsOpen,
    profileReports30d: batch11Metrics.profileReports30d,
    waitlistMeetupsUpcoming: batch12Metrics.waitlistMeetupsUpcoming,
    waitlistedUpcoming: batch12Metrics.waitlistedUpcoming,
    waitlistDeepestQueue: batch12Metrics.waitlistDeepestQueue,
    groupBoardActiveGroups30d: batch12Metrics.groupBoardActiveGroups30d,
    groupBoardAuthors30d: batch12Metrics.groupBoardAuthors30d,
    streakMembers7d: batch12Metrics.streakMembers7d,
    streakMembers3Plus: batch12Metrics.streakMembers3Plus,
    questionAnswers7d: batch13Metrics.questionAnswers7d,
    questionAnswerAuthors7d: batch13Metrics.questionAnswerAuthors7d,
    questionAnswersToday: batch13Metrics.questionAnswersToday,
    regionActiveUpcoming: batch13Metrics.regionActiveUpcoming,
    regionTopMeetupsUpcoming: batch13Metrics.regionTopMeetupsUpcoming,
    regionUnlocatedUpcoming: batch13Metrics.regionUnlocatedUpcoming,
    interestDistinctUsed: batch13Metrics.interestDistinctUsed,
    interestMembers3Plus: batch13Metrics.interestMembers3Plus,
    interestTopMembers: batch13Metrics.interestTopMembers,
    attendeeCommonMeetupsUpcoming:
      batch14Metrics.attendeeCommonMeetupsUpcoming,
    attendeeSharedPairsUpcoming:
      batch14Metrics.attendeeSharedPairsUpcoming,
    attendeeWithInterestsUpcoming:
      batch14Metrics.attendeeWithInterestsUpcoming,
    groupNewMembers7d: batch14Metrics.groupNewMembers7d,
    groupsWithNewMembers7d: batch14Metrics.groupsWithNewMembers7d,
    groupWelcomeAnnouncements30d:
      batch14Metrics.groupWelcomeAnnouncements30d,
    photoCheckins7d: batch14Metrics.photoCheckins7d,
    photoCheckinAuthors7d: batch14Metrics.photoCheckinAuthors7d,
    photoChallenges7d: batch14Metrics.photoChallenges7d,
    hostsWithUpcoming: batch15Metrics.hostsWithUpcoming,
    cappedUpcomingMeetups: batch15Metrics.cappedUpcomingMeetups,
    upcomingFillRatePercent: batch15Metrics.upcomingFillRatePercent,
    groupOpsActiveGroups30d: batch15Metrics.groupOpsActiveGroups30d,
    groupOpsAuthors30d: batch15Metrics.groupOpsAuthors30d,
    groupsWithPendingRequests: batch15Metrics.groupsWithPendingRequests,
    challengeOpsActive7d: batch15Metrics.challengeOpsActive7d,
    challengeOpsMembers7d: batch15Metrics.challengeOpsMembers7d,
    challengePendingReviewTotal:
      batch15Metrics.challengePendingReviewTotal,
    highlightPosts7d: batch16Metrics.highlightPosts7d,
    highlightReactions7d: batch16Metrics.highlightReactions7d,
    highlightMeetupsNext7d: batch16Metrics.highlightMeetupsNext7d,
    highlightActiveChallenges: batch16Metrics.highlightActiveChallenges,
    contributionAuthors30d: batch16Metrics.contributionAuthors30d,
    comboRegionsUpcoming: batch16Metrics.comboRegionsUpcoming,
    comboCategoriesUpcoming: batch16Metrics.comboCategoriesUpcoming,
    comboLocatedUpcoming: batch16Metrics.comboLocatedUpcoming,
    reviewPromptReviews7d: batch17Metrics.reviewPromptReviews7d,
    reviewPromptMeetups30d: batch17Metrics.reviewPromptMeetups30d,
    reviewPromptAuthors30d: batch17Metrics.reviewPromptAuthors30d,
    groupPopularSignalPosts30d:
      batch17Metrics.groupPopularSignalPosts30d,
    groupPopularGroups30d: batch17Metrics.groupPopularGroups30d,
    challengeInviteable: batch17Metrics.challengeInviteable,
    challengeInviteParticipants:
      batch17Metrics.challengeInviteParticipants,
    challengeNearMilestone: batch17Metrics.challengeNearMilestone,
    followerActivityPosts7d: batch18Metrics.followerActivityPosts7d,
    followerActiveAuthors7d: batch18Metrics.followerActiveAuthors7d,
    membersWithFollowers: batch18Metrics.membersWithFollowers,
    meetupsWithPlaceUpcoming: batch18Metrics.meetupsWithPlaceUpcoming,
    meetupPlacesUpcoming: batch18Metrics.meetupPlacesUpcoming,
    challengeOnTrackMembers: batch18Metrics.challengeOnTrackMembers,
    challengeAtRiskMembers: batch18Metrics.challengeAtRiskMembers,
    challengeNoPaceMembers: batch18Metrics.challengeNoPaceMembers,
    groupAttendanceMarks90d: batch19Metrics.groupAttendanceMarks90d,
    groupAttendanceRate90d: batch19Metrics.groupAttendanceRate90d,
    groupsWithAttendance90d: batch19Metrics.groupsWithAttendance90d,
    topicPosts7d: batch19Metrics.topicPosts7d,
    activeTopics7d: batch19Metrics.activeTopics7d,
    topicAuthors7d: batch19Metrics.topicAuthors7d,
    inviteRepeatInviters: batch19Metrics.inviteRepeatInviters,
    inviteActiveInviters30d: batch19Metrics.inviteActiveInviters30d,
    inviteTopInviterJoins: batch19Metrics.inviteTopInviterJoins,
    meetupCategorizedUpcoming: batch20Metrics.meetupCategorizedUpcoming,
    meetupActiveCategories: batch20Metrics.meetupActiveCategories,
    meetupTopCategoryShare: batch20Metrics.meetupTopCategoryShare,
    challengeCategorizedActive: batch20Metrics.challengeCategorizedActive,
    challengeActiveCategories: batch20Metrics.challengeActiveCategories,
    challengeTopCategoryShare: batch20Metrics.challengeTopCategoryShare,
    groupCategorizedActive: batch20Metrics.groupCategorizedActive,
    groupActiveCategories: batch20Metrics.groupActiveCategories,
    groupTopCategoryShare: batch20Metrics.groupTopCategoryShare,
    rosterShareableMeetupsUpcoming:
      batch29Metrics.rosterShareableMeetupsUpcoming,
    rosterGoingMembersUpcoming:
      batch29Metrics.rosterGoingMembersUpcoming,
    rosterLargestUpcoming: batch29Metrics.rosterLargestUpcoming,
    groupAnnouncements7d: batch29Metrics.groupAnnouncements7d,
    groupsWithAnnouncements7d:
      batch29Metrics.groupsWithAnnouncements7d,
    announcementAuthors7d: batch29Metrics.announcementAuthors7d,
    challengeStreakAtRiskMembers:
      batch29Metrics.challengeStreakAtRiskMembers,
    challengeRestEligibleMembers:
      batch29Metrics.challengeRestEligibleMembers,
    challengeLongStreakMembers:
      batch29Metrics.challengeLongStreakMembers,
    backupExportMembers30d: batch30Metrics.backupExportMembers30d,
    backupExports90d: batch30Metrics.backupExports90d,
    backupRepeatExporters90d: batch30Metrics.backupRepeatExporters90d,
    profilesPublic: batch30Metrics.profilesPublic,
    profilesFollowersOnly: batch30Metrics.profilesFollowersOnly,
    profilesPrivate: batch30Metrics.profilesPrivate,
    weatherCheckableUpcoming: batch31Metrics.weatherCheckableUpcoming,
    weatherCheckableWithin7d: batch31Metrics.weatherCheckableWithin7d,
    upcomingWithoutPlace: batch31Metrics.upcomingWithoutPlace,
    suppliesAnnouncements90d: batch31Metrics.suppliesAnnouncements90d,
    communitiesWithSupplies90d: batch31Metrics.communitiesWithSupplies90d,
    rulesAnnouncements90d: batch31Metrics.rulesAnnouncements90d,
    communitiesWithRules90d: batch31Metrics.communitiesWithRules90d,
    teamReadyChallenges: batch32Metrics.teamReadyChallenges,
    teamReadyParticipants: batch32Metrics.teamReadyParticipants,
    teamReadyLargest: batch32Metrics.teamReadyLargest,
    albumPhotos90d: batch32Metrics.albumPhotos90d,
    albumCommunities90d: batch32Metrics.albumCommunities90d,
    albumAuthors90d: batch32Metrics.albumAuthors90d,
    introReadyPublicProfiles:
      batch32Metrics.introReadyPublicProfiles,
    introWithBioPublic: batch32Metrics.introWithBioPublic,
    introWithInterestsPublic:
      batch32Metrics.introWithInterestsPublic,
    weekStripMeetups7d: batch33Metrics.weekStripMeetups7d,
    weekStripBusyDays7d: batch33Metrics.weekStripBusyDays7d,
    weekStripGoing7d: batch33Metrics.weekStripGoing7d,
    regionCardsActive: batch33Metrics.regionCardsActive,
    regionCardsLocatedUpcoming:
      batch33Metrics.regionCardsLocatedUpcoming,
    regionCardsLargest: batch33Metrics.regionCardsLargest,
    digestMembersWithInterests:
      batch33Metrics.digestMembersWithInterests,
    digestMembers3PlusInterests:
      batch33Metrics.digestMembers3PlusInterests,
    digestDistinctInterests: batch33Metrics.digestDistinctInterests,
    reviewInsights90d: batch34Metrics.reviewInsights90d,
    reviewPositive90d: batch34Metrics.reviewPositive90d,
    reviewWithText90d: batch34Metrics.reviewWithText90d,
    recapActiveGroupsMonth: batch34Metrics.recapActiveGroupsMonth,
    recapBoardPostsMonth: batch34Metrics.recapBoardPostsMonth,
    recapNewGroupMembersMonth:
      batch34Metrics.recapNewGroupMembersMonth,
    seasonChallengesMonth: batch34Metrics.seasonChallengesMonth,
    seasonChallengesNextMonth:
      batch34Metrics.seasonChallengesNextMonth,
    seasonTopicsWithCohorts: batch34Metrics.seasonTopicsWithCohorts,
    annualPostsYear: batch35Metrics.annualPostsYear,
    annualCheckinMembersYear: batch35Metrics.annualCheckinMembersYear,
    annualMeetupsYear: batch35Metrics.annualMeetupsYear,
    checkinWindowMeetups: batch35Metrics.checkinWindowMeetups,
    checkinWindowGoing: batch35Metrics.checkinWindowGoing,
    checkinTodayMeetups: batch35Metrics.checkinTodayMeetups,
    pendingJoinRequestsTotal: batch35Metrics.pendingJoinRequestsTotal,
    pendingJoinGroups: batch35Metrics.pendingJoinGroups,
    pendingJoinOver7d: batch35Metrics.pendingJoinOver7d,
    todayPicksToday: batch36Metrics.todayPicksToday,
    todayPicksGoing: batch36Metrics.todayPicksGoing,
    todayPicksTomorrow: batch36Metrics.todayPicksTomorrow,
    categoryPopularCategories:
      batch36Metrics.categoryPopularCategories,
    categoryPopularGroups: batch36Metrics.categoryPopularGroups,
    categoryPopularMeetups: batch36Metrics.categoryPopularMeetups,
    weeklyBestPosts7d: batch36Metrics.weeklyBestPosts7d,
    weeklyBestReactions7d: batch36Metrics.weeklyBestReactions7d,
    weeklyBestMeetups7d: batch36Metrics.weeklyBestMeetups7d,
    changeNotices90d: batch37Metrics.changeNotices90d,
    changeCancels90d: batch37Metrics.changeCancels90d,
    changePostpones90d: batch37Metrics.changePostpones90d,
    welcomeAnnouncements90d: batch37Metrics.welcomeAnnouncements90d,
    welcomeGroups90d: batch37Metrics.welcomeGroups90d,
    welcomeNewMembers7d: batch37Metrics.welcomeNewMembers7d,
    celebrationEndedChallenges:
      batch37Metrics.celebrationEndedChallenges,
    celebrationCompleters: batch37Metrics.celebrationCompleters,
    celebrationCheckins: batch37Metrics.celebrationCheckins,
    scheduledUpcoming: batch38Metrics.scheduledUpcoming,
    scheduledOverdue: batch38Metrics.scheduledOverdue,
    scheduledAuthors: batch38Metrics.scheduledAuthors,
    commentMentions90d: batch38Metrics.commentMentions90d,
    commentMentionAuthors90d: batch38Metrics.commentMentionAuthors90d,
    commentMentionedMembers90d:
      batch38Metrics.commentMentionedMembers90d,
    savedRows90d: batch38Metrics.savedRows90d,
    savedMembers90d: batch38Metrics.savedMembers90d,
    savedPublicRows: batch38Metrics.savedPublicRows,
    waitlistFullUpcoming: batch40Metrics.waitlistFullUpcoming,
    waitlistQueuedUpcoming: batch40Metrics.waitlistQueuedUpcoming,
    waitlistQueuedStarting24h: batch40Metrics.waitlistQueuedStarting24h,
    boardWeeklyPosts7d: batch40Metrics.boardWeeklyPosts7d,
    boardWeeklyAuthors7d: batch40Metrics.boardWeeklyAuthors7d,
    boardWeeklyGroups7d: batch40Metrics.boardWeeklyGroups7d,
    photoCheckins30d: batch40Metrics.photoCheckins30d,
    photoCheckinAuthors30d: batch40Metrics.photoCheckinAuthors30d,
    photoCheckinsWithText30d: batch40Metrics.photoCheckinsWithText30d,
    newMembers14d: batch41Metrics.newMembers14d,
    newPublicMembers14d: batch41Metrics.newPublicMembers14d,
    newMembersWithInterests14d: batch41Metrics.newMembersWithInterests14d,
    emptyRecMeetupsUpcoming: batch41Metrics.emptyRecMeetupsUpcoming,
    emptyRecChallengesOpen: batch41Metrics.emptyRecChallengesOpen,
    emptyRecGroupsActive: batch41Metrics.emptyRecGroupsActive,
    scheduleConflictMembers: batch41Metrics.scheduleConflictMembers,
    scheduleConflictPairs: batch41Metrics.scheduleConflictPairs,
    scheduleConflicts7d: batch41Metrics.scheduleConflicts7d,
    pairMeetupsUpcoming: batch42Metrics.pairMeetupsUpcoming,
    pairSharedPairsUpcoming: batch42Metrics.pairSharedPairsUpcoming,
    pairAttendeesUpcoming: batch42Metrics.pairAttendeesUpcoming,
    handoverGroupsWithSuccessor: batch42Metrics.handoverGroupsWithSuccessor,
    handoverGroupsHostOnly: batch42Metrics.handoverGroupsHostOnly,
    handoverGroupsNoManager: batch42Metrics.handoverGroupsNoManager,
    retryEnded90d: batch42Metrics.retryEnded90d,
    retryWithNextEdition90d: batch42Metrics.retryWithNextEdition90d,
    retryCreators90d: batch42Metrics.retryCreators90d,
    trendTaggedPosts7d: batch43Metrics.trendTaggedPosts7d,
    trendRisingTags7d: batch43Metrics.trendRisingTags7d,
    trendTagAuthors7d: batch43Metrics.trendTagAuthors7d,
    summaryConversations30d: batch43Metrics.summaryConversations30d,
    summaryMessages30d: batch43Metrics.summaryMessages30d,
    summarySenders30d: batch43Metrics.summarySenders30d,
    quietNightNotifications7d: batch43Metrics.quietNightNotifications7d,
    quietNightMembers7d: batch43Metrics.quietNightMembers7d,
    quietNightSharePercent7d: batch43Metrics.quietNightSharePercent7d,
    strongProfiles: batch44Metrics.strongProfiles,
    averageWeightedCompleteness:
      batch44Metrics.averageWeightedCompleteness,
    profilesMissingPhoto: batch44Metrics.profilesMissingPhoto,
    recommendableMembers: batch44Metrics.recommendableMembers,
    recommendableWithCity: batch44Metrics.recommendableWithCity,
    recommendableWithFeatured: batch44Metrics.recommendableWithFeatured,
    hostMemberships: batch44Metrics.hostMemberships,
    moderatorMemberships: batch44Metrics.moderatorMemberships,
    pendingMemberships: batch44Metrics.pendingMemberships,
    shortsNew7d: batch45Metrics.shortsNew7d,
    shortsAuthors7d: batch45Metrics.shortsAuthors7d,
    shortsEngagement7d: batch45Metrics.shortsEngagement7d,
    searchTopics30d: batch45Metrics.searchTopics30d,
    searchTopicPosts30d: batch45Metrics.searchTopicPosts30d,
    searchTopicAuthors30d: batch45Metrics.searchTopicAuthors30d,
    overviewGroups30d: batch45Metrics.overviewGroups30d,
    overviewMeetupsUpcoming: batch45Metrics.overviewMeetupsUpcoming,
    overviewPosts7d: batch45Metrics.overviewPosts7d,
    reviewRequests7d: batch46Metrics.reviewRequests7d,
    reviewRequestUnread: batch46Metrics.reviewRequestUnread,
    reviewRequestMembers7d: batch46Metrics.reviewRequestMembers7d,
    reportGroups30d: batch46Metrics.reportGroups30d,
    reportBoardPosts30d: batch46Metrics.reportBoardPosts30d,
    reportNewMembers30d: batch46Metrics.reportNewMembers30d,
    cheerComments7d: batch46Metrics.cheerComments7d,
    cheerAuthors7d: batch46Metrics.cheerAuthors7d,
    cheeredCheckins7d: batch46Metrics.cheeredCheckins7d,
    spotlightMembersWithInterests:
      batch47Metrics.spotlightMembersWithInterests,
    spotlightMembers3Plus: batch47Metrics.spotlightMembers3Plus,
    spotlightDistinctInterests: batch47Metrics.spotlightDistinctInterests,
    composeTaggedPosts30d: batch47Metrics.composeTaggedPosts30d,
    composeTopicAuthors30d: batch47Metrics.composeTopicAuthors30d,
    composeMultiTopicPosts30d: batch47Metrics.composeMultiTopicPosts30d,
    badgeAuthors5PlusPosts: batch47Metrics.badgeAuthors5PlusPosts,
    badgeAuthors50PlusReactions:
      batch47Metrics.badgeAuthors50PlusReactions,
    badgeAuthors20PlusComments: batch47Metrics.badgeAuthors20PlusComments,
    placeUpcomingWithPlace: batch48Metrics.placeUpcomingWithPlace,
    placeDistinctUpcoming: batch48Metrics.placeDistinctUpcoming,
    placeRepeatUpcoming: batch48Metrics.placeRepeatUpcoming,
    onboardingNewMembers30d: batch48Metrics.onboardingNewMembers30d,
    onboardingGroupsWithNew30d:
      batch48Metrics.onboardingGroupsWithNew30d,
    onboardingPendingApprovals:
      batch48Metrics.onboardingPendingApprovals,
    goalChallengesCreated30d: batch48Metrics.goalChallengesCreated30d,
    goalShortChallenges: batch48Metrics.goalShortChallenges,
    goalLongChallenges: batch48Metrics.goalLongChallenges,
    regionWeekMeetups7d: batch49Metrics.regionWeekMeetups7d,
    regionWeekRegions7d: batch49Metrics.regionWeekRegions7d,
    regionWeekTodayMeetups: batch49Metrics.regionWeekTodayMeetups,
    followingPosts7d: batch49Metrics.followingPosts7d,
    followingAuthors7d: batch49Metrics.followingAuthors7d,
    followingPhotoPosts7d: batch49Metrics.followingPhotoPosts7d,
    collectionSaved30d: batch49Metrics.collectionSaved30d,
    collectionSavedMembers30d: batch49Metrics.collectionSavedMembers30d,
    collectionSavedPhoto30d: batch49Metrics.collectionSavedPhoto30d,
    weekendMeetups: batch51Metrics.weekendMeetups,
    weekendFreeMeetups: batch51Metrics.weekendFreeMeetups,
    weekendHosts: batch51Metrics.weekendHosts,
    hostTrustReviewedHosts: batch51Metrics.hostTrustReviewedHosts,
    hostTrustProvenHosts: batch51Metrics.hostTrustProvenHosts,
    hostTrustReviews90d: batch51Metrics.hostTrustReviews90d,
    categoryBoardPosts30d: batch51Metrics.categoryBoardPosts30d,
    categoryActiveGroups30d: batch51Metrics.categoryActiveGroups30d,
    categoryDistinct30d: batch51Metrics.categoryDistinct30d,
    questionBoostAnswers7d: batch52Metrics.questionBoostAnswers7d,
    questionBoostAuthors7d: batch52Metrics.questionBoostAuthors7d,
    questionBoostReactions7d: batch52Metrics.questionBoostReactions7d,
    categoryMeetupTopicsUpcoming: batch52Metrics.categoryMeetupTopicsUpcoming,
    categoryGroupTopics: batch52Metrics.categoryGroupTopics,
    categoryChallengeTopicsActive: batch52Metrics.categoryChallengeTopicsActive,
    greetingMeetupsUpcoming: batch52Metrics.greetingMeetupsUpcoming,
    greetingGoingMembersUpcoming: batch52Metrics.greetingGoingMembersUpcoming,
    greetingMeetupsSoon7d: batch52Metrics.greetingMeetupsSoon7d,
    rankingBoardAuthors30d: batch52Metrics.rankingBoardAuthors30d,
    rankingGroups3PlusAuthors30d: batch52Metrics.rankingGroups3PlusAuthors30d,
    rankingBoardPosts30d: batch52Metrics.rankingBoardPosts30d,
    calendarCheckins7d: batch52Metrics.calendarCheckins7d,
    calendarMembers7d: batch52Metrics.calendarMembers7d,
    calendarChallenges7d: batch52Metrics.calendarChallenges7d,
    weeklyBoostPosts7d: batch52Metrics.weeklyBoostPosts7d,
    weeklyBoostAuthors7d: batch52Metrics.weeklyBoostAuthors7d,
    weeklyBoostReactions7d: batch52Metrics.weeklyBoostReactions7d,
    newPosts24h: batch53Metrics.newPosts24h,
    newPostAuthors24h: batch53Metrics.newPostAuthors24h,
    newPhotoPosts24h: batch53Metrics.newPhotoPosts24h,
    searchMeetupsSoon7d: batch53Metrics.searchMeetupsSoon7d,
    searchGroupsReal: batch53Metrics.searchGroupsReal,
    searchChallengesActive: batch53Metrics.searchChallengesActive,
    prepMeetupsSoon7d: batch53Metrics.prepMeetupsSoon7d,
    prepGoingMembersSoon7d: batch53Metrics.prepGoingMembersSoon7d,
    prepMeetupsWithLocationSoon7d: batch53Metrics.prepMeetupsWithLocationSoon7d,
    announcementPosts30d: batch53Metrics.announcementPosts30d,
    announcementGroups30d: batch53Metrics.announcementGroups30d,
    announcementPinned: batch53Metrics.announcementPinned,
    participantCheerComments7d: batch53Metrics.participantCheerComments7d,
    participantCheerMembers7d: batch53Metrics.participantCheerMembers7d,
    participantCheerCheckins7d: batch53Metrics.participantCheerCheckins7d,
    cleanupMessages7d: batch53Metrics.cleanupMessages7d,
    cleanupMessageSenders7d: batch53Metrics.cleanupMessageSenders7d,
    cleanupMessageConversations7d: batch53Metrics.cleanupMessageConversations7d,
    groupNewsGroupsUpcoming: batch54Metrics.groupNewsGroupsUpcoming,
    groupNewsMeetups7d: batch54Metrics.groupNewsMeetups7d,
    groupNewsGroupsQuiet: batch54Metrics.groupNewsGroupsQuiet,
    freeMeetupsUpcoming: batch54Metrics.freeMeetupsUpcoming,
    freeMeetupsSoon7d: batch54Metrics.freeMeetupsSoon7d,
    freeMeetupsWithSeats: batch54Metrics.freeMeetupsWithSeats,
    reviewHighlights90d: batch54Metrics.reviewHighlights90d,
    reviewHighlightPositive90d: batch54Metrics.reviewHighlightPositive90d,
    reviewEvents90d: batch54Metrics.reviewEvents90d,
    popularBoardPosts30d: batch54Metrics.popularBoardPosts30d,
    popularPhotoPosts30d: batch54Metrics.popularPhotoPosts30d,
    popularAuthors30d: batch54Metrics.popularAuthors30d,
    forecastActiveChallenges: batch54Metrics.forecastActiveChallenges,
    forecastEnding7d: batch54Metrics.forecastEnding7d,
    forecastCheckinMembers7d: batch54Metrics.forecastCheckinMembers7d,
    notifCategory7d: batch54Metrics.notifCategory7d,
    notifCategoryUnread7d: batch54Metrics.notifCategoryUnread7d,
    notifActionNeeded7d: batch54Metrics.notifActionNeeded7d,
    photoCollectionPosts7d: batch55Metrics.photoCollectionPosts7d,
    photoCollectionAuthors7d: batch55Metrics.photoCollectionAuthors7d,
    photoCollectionImages7d: batch55Metrics.photoCollectionImages7d,
    weeklyChallengesStarting7d: batch55Metrics.weeklyChallengesStarting7d,
    weeklyChallengesEnding7d: batch55Metrics.weeklyChallengesEnding7d,
    weeklyChallengeParticipants: batch55Metrics.weeklyChallengeParticipants,
    reviewTrustReviews90d: batch55Metrics.reviewTrustReviews90d,
    reviewTrustAttendeeMatched90d: batch55Metrics.reviewTrustAttendeeMatched90d,
    reviewTrustEvents90d: batch55Metrics.reviewTrustEvents90d,
    rulesConsentAnnouncements90d: batch55Metrics.rulesConsentAnnouncements90d,
    rulesGroups90d: batch55Metrics.rulesGroups90d,
    rulesAnnouncements30d: batch55Metrics.rulesAnnouncements30d,
    followerNew7d: batch55Metrics.followerNew7d,
    followerMutualPairs: batch55Metrics.followerMutualPairs,
    followerSummaryActiveAuthors7d: batch55Metrics.followerSummaryActiveAuthors7d,
    composePhotoPosts30d: batch55Metrics.composePhotoPosts30d,
    composeMultiPhotoPosts30d: batch55Metrics.composeMultiPhotoPosts30d,
    composePhotoAuthors30d: batch55Metrics.composePhotoAuthors30d,
    recGroupsActive: batch56Metrics.recGroupsActive,
    recGroupsWithUpcoming: batch56Metrics.recGroupsWithUpcoming,
    recGroupsOpenJoin: batch56Metrics.recGroupsOpenJoin,
    closingMeetups7d: batch56Metrics.closingMeetups7d,
    closingMeetupsNearFull: batch56Metrics.closingMeetupsNearFull,
    closingMeetupsWaitlisted: batch56Metrics.closingMeetupsWaitlisted,
    regionMeetupsUpcoming: batch56Metrics.regionMeetupsUpcoming,
    regionAttendeesUpcoming: batch56Metrics.regionAttendeesUpcoming,
    regionCitiesKnown: batch56Metrics.regionCitiesKnown,
    groupNewMeetups7d: batch56Metrics.groupNewMeetups7d,
    groupNewMeetupGroups7d: batch56Metrics.groupNewMeetupGroups7d,
    groupNewMeetupGoing: batch56Metrics.groupNewMeetupGoing,
    rankingChallengesActive: batch56Metrics.rankingChallengesActive,
    rankingParticipantsActive: batch56Metrics.rankingParticipantsActive,
    rankingCheckins7d: batch56Metrics.rankingCheckins7d,
    commentActivity7d: batch56Metrics.commentActivity7d,
    commentAuthors7d: batch56Metrics.commentAuthors7d,
    commentReplies7d: batch56Metrics.commentReplies7d,
    todoActiveChallenges: batch57Metrics.todoActiveChallenges,
    todoActiveParticipants: batch57Metrics.todoActiveParticipants,
    todoCheckinsToday: batch57Metrics.todoCheckinsToday,
    newGroups30d: batch57Metrics.newGroups30d,
    newGroups7d: batch57Metrics.newGroups7d,
    newGroupsOpenJoin: batch57Metrics.newGroupsOpenJoin,
    matchMeetupsUpcoming: batch57Metrics.matchMeetupsUpcoming,
    matchPairsUpcoming: batch57Metrics.matchPairsUpcoming,
    matchAttendeesUpcoming: batch57Metrics.matchAttendeesUpcoming,
    boardTopicPosts30d: batch57Metrics.boardTopicPosts30d,
    boardTopicGroups30d: batch57Metrics.boardTopicGroups30d,
    boardTopicKinds30d: batch57Metrics.boardTopicKinds30d,
    weekdayCheckins30d: batch57Metrics.weekdayCheckins30d,
    weekdayCheckinMembers30d: batch57Metrics.weekdayCheckinMembers30d,
    weekdayActiveChallenges: batch57Metrics.weekdayActiveChallenges,
    savedPosts7d: batch57Metrics.savedPosts7d,
    savedMembers7d: batch57Metrics.savedMembers7d,
    savedDistinctPosts7d: batch57Metrics.savedDistinctPosts7d,
    commentHeavyPosts7d: batch58Metrics.commentHeavyPosts7d,
    commentHeavyComments7d: batch58Metrics.commentHeavyComments7d,
    commentHeavyAuthors7d: batch58Metrics.commentHeavyAuthors7d,
    regionGroupsUpcoming: batch58Metrics.regionGroupsUpcoming,
    regionKindsUpcoming: batch58Metrics.regionKindsUpcoming,
    regionMeetupsLocatedUpcoming: batch58Metrics.regionMeetupsLocatedUpcoming,
    hostOtherHostsUpcoming: batch58Metrics.hostOtherHostsUpcoming,
    hostOtherMeetupsUpcoming: batch58Metrics.hostOtherMeetupsUpcoming,
    hostOtherGoingUpcoming: batch58Metrics.hostOtherGoingUpcoming,
    anniversaryMembers30d: batch58Metrics.anniversaryMembers30d,
    anniversaryGroups30d: batch58Metrics.anniversaryGroups30d,
    anniversaryActiveMembers: batch58Metrics.anniversaryActiveMembers,
    participantActive7d: batch58Metrics.participantActive7d,
    participantCheckedToday: batch58Metrics.participantCheckedToday,
    participantNeverStarted: batch58Metrics.participantNeverStarted,
    attendanceBoostAttended90d: batch58Metrics.attendanceBoostAttended90d,
    attendanceBoostMembers90d: batch58Metrics.attendanceBoostMembers90d,
    attendanceBoostRate90d: batch58Metrics.attendanceBoostRate90d,
    weekScheduleMeetups7d: batch59Metrics.weekScheduleMeetups7d,
    weekScheduleMembers7d: batch59Metrics.weekScheduleMembers7d,
    weekScheduleDeadlines7d: batch59Metrics.weekScheduleDeadlines7d,
    popularTopicMeetupsUpcoming: batch59Metrics.popularTopicMeetupsUpcoming,
    popularTopicKindsUpcoming: batch59Metrics.popularTopicKindsUpcoming,
    popularTopicGoingUpcoming: batch59Metrics.popularTopicGoingUpcoming,
    newAttendeeGoingUpcoming: batch59Metrics.newAttendeeGoingUpcoming,
    newAttendeeMeetupsUpcoming: batch59Metrics.newAttendeeMeetupsUpcoming,
    newAttendeeMembers30d: batch59Metrics.newAttendeeMembers30d,
    opsBoostJoins30d: batch59Metrics.opsBoostJoins30d,
    opsBoostBoardPosts30d: batch59Metrics.opsBoostBoardPosts30d,
    opsBoostPendingRequests: batch59Metrics.opsBoostPendingRequests,
    photoHighlightPhotos30d: batch59Metrics.photoHighlightPhotos30d,
    photoHighlightMembers30d: batch59Metrics.photoHighlightMembers30d,
    photoHighlightCheered30d: batch59Metrics.photoHighlightCheered30d,
    groupChatMessages7d: batch59Metrics.groupChatMessages7d,
    groupChatSenders7d: batch59Metrics.groupChatSenders7d,
    groupChatConversations7d: batch59Metrics.groupChatConversations7d,
    commentHighlightComments7d: batch60Metrics.commentHighlightComments7d,
    commentHighlightCommenters7d: batch60Metrics.commentHighlightCommenters7d,
    commentHighlightReplies7d: batch60Metrics.commentHighlightReplies7d,
    todayMeetupsToday: batch60Metrics.todayMeetupsToday,
    todayMeetupsGoing: batch60Metrics.todayMeetupsGoing,
    todayMeetupsFree: batch60Metrics.todayMeetupsFree,
    groupRegionMembersKnown: batch60Metrics.groupRegionMembersKnown,
    groupRegionKinds: batch60Metrics.groupRegionKinds,
    groupRegionGroups: batch60Metrics.groupRegionGroups,
    myRecordCheckins30d: batch60Metrics.myRecordCheckins30d,
    myRecordPhoto30d: batch60Metrics.myRecordPhoto30d,
    myRecordMembers30d: batch60Metrics.myRecordMembers30d,
    followingFreshPosts7d: batch61Metrics.followingFreshPosts7d,
    followingFreshAuthors7d: batch61Metrics.followingFreshAuthors7d,
    followingFreshPhoto7d: batch61Metrics.followingFreshPhoto7d,
    weekendChallenges: batch61Metrics.weekendChallenges,
    weekendChallengeParticipants: batch61Metrics.weekendChallengeParticipants,
    weekendChallengeStarting: batch61Metrics.weekendChallengeStarting,
    roleGoingUpcoming: batch61Metrics.roleGoingUpcoming,
    roleManagersGoingUpcoming: batch61Metrics.roleManagersGoingUpcoming,
    roleWaitlistedUpcoming: batch61Metrics.roleWaitlistedUpcoming,
    boardGalleryPhotos30d: batch61Metrics.boardGalleryPhotos30d,
    boardGalleryAuthors30d: batch61Metrics.boardGalleryAuthors30d,
    boardGalleryGroups30d: batch61Metrics.boardGalleryGroups30d,
    cheerHighlightCheers7d: batch61Metrics.cheerHighlightCheers7d,
    cheerHighlightAuthors7d: batch61Metrics.cheerHighlightAuthors7d,
    cheerHighlightCheckins7d: batch61Metrics.cheerHighlightCheckins7d,
    reactionPosts30d: batch61Metrics.reactionPosts30d,
    reactionLikes30d: batch61Metrics.reactionLikes30d,
    reactionComments30d: batch61Metrics.reactionComments30d,
    recChallengeOpen: batch62Metrics.recChallengeOpen,
    recChallengeParticipants: batch62Metrics.recChallengeParticipants,
    recChallengeStarting7d: batch62Metrics.recChallengeStarting7d,
    newMeetups7d: batch62Metrics.newMeetups7d,
    newMeetupGoing: batch62Metrics.newMeetupGoing,
    newMeetupFree7d: batch62Metrics.newMeetupFree7d,
    attendeeActivityActive: batch62Metrics.attendeeActivityActive,
    attendeeActivityPosts30d: batch62Metrics.attendeeActivityPosts30d,
    attendeeActivityComments30d: batch62Metrics.attendeeActivityComments30d,
    groupInterestMembers: batch62Metrics.groupInterestMembers,
    groupInterestKinds: batch62Metrics.groupInterestKinds,
    groupInterestGroups: batch62Metrics.groupInterestGroups,
    participantRegionKnown: batch62Metrics.participantRegionKnown,
    participantRegionKinds: batch62Metrics.participantRegionKinds,
    participantRegionChallenges: batch62Metrics.participantRegionChallenges,
    myGroupActiveMemberships: batch62Metrics.myGroupActiveMemberships,
    myGroupManagerMemberships: batch62Metrics.myGroupManagerMemberships,
    myGroupBoardPosts30d: batch62Metrics.myGroupBoardPosts30d,
    topicNewPosts7d: batch63Metrics.topicNewPosts7d,
    topicNewKinds7d: batch63Metrics.topicNewKinds7d,
    topicNewAuthors7d: batch63Metrics.topicNewAuthors7d,
    myRegionMeetupsUpcoming: batch63Metrics.myRegionMeetupsUpcoming,
    myRegionKindsUpcoming: batch63Metrics.myRegionKindsUpcoming,
    myRegionGoingUpcoming: batch63Metrics.myRegionGoingUpcoming,
    reviewAuthors90d: batch63Metrics.reviewAuthors90d,
    reviewAuthorReviews90d: batch63Metrics.reviewAuthorReviews90d,
    reviewAuthorEvents90d: batch63Metrics.reviewAuthorEvents90d,
    memberJoins30d: batch63Metrics.memberJoins30d,
    memberJoinsPrev30d: batch63Metrics.memberJoinsPrev30d,
    memberJoinGroups30d: batch63Metrics.memberJoinGroups30d,
    checkinTime30d: batch63Metrics.checkinTime30d,
    checkinTimeMembers30d: batch63Metrics.checkinTimeMembers30d,
    checkinTimePeakShare30d: batch63Metrics.checkinTimePeakShare30d,
    followingPairsActive: batch63Metrics.followingPairsActive,
    followingMembersActive: batch63Metrics.followingMembersActive,
    followingActivityPosts7d: batch63Metrics.followingActivityPosts7d,
    monthPosts: batch64Metrics.monthPosts,
    monthPostAuthors: batch64Metrics.monthPostAuthors,
    monthPhotoPosts: batch64Metrics.monthPhotoPosts,
    categoryChallengesActive: batch64Metrics.categoryChallengesActive,
    categoryChallengeKinds: batch64Metrics.categoryChallengeKinds,
    categoryChallengeParticipants:
      batch64Metrics.categoryChallengeParticipants,
    followPickMeetupsUpcoming: batch64Metrics.followPickMeetupsUpcoming,
    followPickGoingUpcoming: batch64Metrics.followPickGoingUpcoming,
    followPickPairsActive: batch64Metrics.followPickPairsActive,
    boardQuestions30d: batch64Metrics.boardQuestions30d,
    boardQuestionGroups30d: batch64Metrics.boardQuestionGroups30d,
    boardQuestionAuthors30d: batch64Metrics.boardQuestionAuthors30d,
    photoCheckinTime30d: batch64Metrics.photoCheckinTime30d,
    photoCheckinTimeMembers30d: batch64Metrics.photoCheckinTimeMembers30d,
    photoCheckinPeakShare30d: batch64Metrics.photoCheckinPeakShare30d,
    notifWeek7d: batch64Metrics.notifWeek7d,
    notifWeekUnread7d: batch64Metrics.notifWeekUnread7d,
    notifWeekMembers7d: batch64Metrics.notifWeekMembers7d,
    topicWeekPosts7d: batch65Metrics.topicWeekPosts7d,
    topicWeekKinds7d: batch65Metrics.topicWeekKinds7d,
    topicWeekRising7d: batch65Metrics.topicWeekRising7d,
    groupCategoryGroups: batch65Metrics.groupCategoryGroups,
    groupCategoryKinds: batch65Metrics.groupCategoryKinds,
    groupCategoryOpen: batch65Metrics.groupCategoryOpen,
    placeRegionMeetupsUpcoming:
      batch65Metrics.placeRegionMeetupsUpcoming,
    placeRegionKindsUpcoming: batch65Metrics.placeRegionKindsUpcoming,
    placeRegionGoingUpcoming: batch65Metrics.placeRegionGoingUpcoming,
    memberFollowMembershipsActive:
      batch65Metrics.memberFollowMembershipsActive,
    memberFollowMembersActive: batch65Metrics.memberFollowMembersActive,
    memberFollowPairsActive: batch65Metrics.memberFollowPairsActive,
    participantInterestParticipants:
      batch65Metrics.participantInterestParticipants,
    participantInterestKnown: batch65Metrics.participantInterestKnown,
    participantInterestKinds: batch65Metrics.participantInterestKinds,
    messageWeek7d: batch65Metrics.messageWeek7d,
    messageWeekSenders7d: batch65Metrics.messageWeekSenders7d,
    messageWeekConversations7d:
      batch65Metrics.messageWeekConversations7d,
    reasonMeetupsUpcoming: batch66Metrics.reasonMeetupsUpcoming,
    reasonFreeUpcoming: batch66Metrics.reasonFreeUpcoming,
    reasonSoonUpcoming: batch66Metrics.reasonSoonUpcoming,
    groupRankGroups: batch66Metrics.groupRankGroups,
    groupRankWithUpcoming: batch66Metrics.groupRankWithUpcoming,
    groupRankUpcomingMeetups: batch66Metrics.groupRankUpcomingMeetups,
    regionMatchGoingUpcoming: batch66Metrics.regionMatchGoingUpcoming,
    regionMatchKnownCityMembers:
      batch66Metrics.regionMatchKnownCityMembers,
    regionMatchCityKinds: batch66Metrics.regionMatchCityKinds,
    boardReviewPosts30d: batch66Metrics.boardReviewPosts30d,
    boardReviewGroups30d: batch66Metrics.boardReviewGroups30d,
    boardReviewAuthors30d: batch66Metrics.boardReviewAuthors30d,
    streakCheckins30d: batch66Metrics.streakCheckins30d,
    streakMembers30d: batch66Metrics.streakMembers30d,
    streakLongMembers: batch66Metrics.streakLongMembers,
    myGroupMeetupActiveGroups:
      batch66Metrics.myGroupMeetupActiveGroups,
    myGroupMeetupsUpcoming: batch66Metrics.myGroupMeetupsUpcoming,
    myGroupGoingUpcoming: batch66Metrics.myGroupGoingUpcoming,
    authorPosts30d: batch67Metrics.authorPosts30d,
    authorActive30d: batch67Metrics.authorActive30d,
    authorReactions30d: batch67Metrics.authorReactions30d,
    regionRankMeetupsUpcoming: batch67Metrics.regionRankMeetupsUpcoming,
    regionRankKindsUpcoming: batch67Metrics.regionRankKindsUpcoming,
    regionRankGoingUpcoming: batch67Metrics.regionRankGoingUpcoming,
    reviewTrendReviews90d: batch67Metrics.reviewTrendReviews90d,
    reviewTrendAverage90d: batch67Metrics.reviewTrendAverage90d,
    reviewTrendPositive90d: batch67Metrics.reviewTrendPositive90d,
    memberRoleActive: batch67Metrics.memberRoleActive,
    memberRoleManagers: batch67Metrics.memberRoleManagers,
    memberRolePending: batch67Metrics.memberRolePending,
    participantFollowParticipants: batch67Metrics.participantFollowParticipants,
    participantFollowPairs: batch67Metrics.participantFollowPairs,
    participantFollowFollowingPairs: batch67Metrics.participantFollowFollowingPairs,
    myInterestMembers: batch67Metrics.myInterestMembers,
    myInterestKinds: batch67Metrics.myInterestKinds,
    myInterestPosts30d: batch67Metrics.myInterestPosts30d,
    groupWeekMeetups7d: batch68Metrics.groupWeekMeetups7d,
    groupWeekGroups7d: batch68Metrics.groupWeekGroups7d,
    groupWeekGoing7d: batch68Metrics.groupWeekGoing7d,
    challengeCategoryOpen: batch68Metrics.challengeCategoryOpen,
    challengeCategoryKinds: batch68Metrics.challengeCategoryKinds,
    challengeCategoryParticipants: batch68Metrics.challengeCategoryParticipants,
    attendeeReviewReviews90d: batch68Metrics.attendeeReviewReviews90d,
    attendeeReviewAttendees90d: batch68Metrics.attendeeReviewAttendees90d,
    attendeeReviewAverage90d: batch68Metrics.attendeeReviewAverage90d,
    boardAuthorPosts30d: batch68Metrics.boardAuthorPosts30d,
    boardAuthorAuthors30d: batch68Metrics.boardAuthorAuthors30d,
    boardAuthorGroups30d: batch68Metrics.boardAuthorGroups30d,
    checkinTextCheckins30d: batch68Metrics.checkinTextCheckins30d,
    checkinTextWithText30d: batch68Metrics.checkinTextWithText30d,
    checkinTextAuthors30d: batch68Metrics.checkinTextAuthors30d,
    commentReactionReplies30d: batch68Metrics.commentReactionReplies30d,
    commentReactionReplied30d: batch68Metrics.commentReactionReplied30d,
    commentReactionRepliers30d: batch68Metrics.commentReactionRepliers30d,
    hashtagAuthorPosts30d: batch69Metrics.hashtagAuthorPosts30d,
    hashtagAuthorAuthors30d: batch69Metrics.hashtagAuthorAuthors30d,
    hashtagAuthorTags30d: batch69Metrics.hashtagAuthorTags30d,
    meetupTopicUpcoming: batch69Metrics.meetupTopicUpcoming,
    meetupTopicKindsUpcoming: batch69Metrics.meetupTopicKindsUpcoming,
    meetupTopicGoingUpcoming: batch69Metrics.meetupTopicGoingUpcoming,
    attendeeCommentComments30d: batch69Metrics.attendeeCommentComments30d,
    attendeeCommentCommenters30d: batch69Metrics.attendeeCommentCommenters30d,
    attendeeCommentReplies30d: batch69Metrics.attendeeCommentReplies30d,
    groupRegionRankMembersKnown: batch69Metrics.groupRegionRankMembersKnown,
    groupRegionRankKinds: batch69Metrics.groupRegionRankKinds,
    groupRegionRankGroups: batch69Metrics.groupRegionRankGroups,
    checkinPhotoAuthorPhotos30d: batch69Metrics.checkinPhotoAuthorPhotos30d,
    checkinPhotoAuthorAuthors30d: batch69Metrics.checkinPhotoAuthorAuthors30d,
    checkinPhotoAuthorChallenges30d: batch69Metrics.checkinPhotoAuthorChallenges30d,
    savedTopicSaves: batch69Metrics.savedTopicSaves,
    savedTopicMembers: batch69Metrics.savedTopicMembers,
    savedTopicKinds: batch69Metrics.savedTopicKinds,
    reviewTodoEvents14d: batch70Metrics.reviewTodoEvents14d,
    reviewTodoGoing14d: batch70Metrics.reviewTodoGoing14d,
    reviewTodoReviews14d: batch70Metrics.reviewTodoReviews14d,
    exploreGroupRegionGroups: batch70Metrics.exploreGroupRegionGroups,
    exploreGroupRegionKinds: batch70Metrics.exploreGroupRegionKinds,
    exploreGroupRegionMeetups: batch70Metrics.exploreGroupRegionMeetups,
    participantRankCheckins7d: batch70Metrics.participantRankCheckins7d,
    participantRankMembers7d: batch70Metrics.participantRankMembers7d,
    participantRankChallenges7d: batch70Metrics.participantRankChallenges7d,
    myTopicPosts: batch70Metrics.myTopicPosts,
    myTopicAuthors: batch70Metrics.myTopicAuthors,
    myTopicKinds: batch70Metrics.myTopicKinds,
    photoAuthorPosts30d: batch71Metrics.photoAuthorPosts30d,
    photoAuthorAuthors30d: batch71Metrics.photoAuthorAuthors30d,
    photoAuthorPhotos30d: batch71Metrics.photoAuthorPhotos30d,
    meetupCategoryUpcoming: batch71Metrics.meetupCategoryUpcoming,
    meetupCategoryKinds: batch71Metrics.meetupCategoryKinds,
    meetupCategoryGoing: batch71Metrics.meetupCategoryGoing,
    attendeeInterestMeetups: batch71Metrics.attendeeInterestMeetups,
    attendeeInterestAttendees: batch71Metrics.attendeeInterestAttendees,
    attendeeInterestKinds: batch71Metrics.attendeeInterestKinds,
    groupTrendBoardPosts28d: batch71Metrics.groupTrendBoardPosts28d,
    groupTrendAuthors28d: batch71Metrics.groupTrendAuthors28d,
    groupTrendGroups28d: batch71Metrics.groupTrendGroups28d,
    checkinWeekCheckins28d: batch71Metrics.checkinWeekCheckins28d,
    checkinWeekMembers28d: batch71Metrics.checkinWeekMembers28d,
    checkinWeekChallenges28d: batch71Metrics.checkinWeekChallenges28d,
    followerWeekNew7d: batch71Metrics.followerWeekNew7d,
    followerWeekMembers7d: batch71Metrics.followerWeekMembers7d,
    followerWeekPending: batch71Metrics.followerWeekPending,
    challengeDeadlineClosing7d: batch72Metrics.challengeDeadlineClosing7d,
    challengeDeadlineParticipants: batch72Metrics.challengeDeadlineParticipants,
    challengeDeadlineMembers: batch72Metrics.challengeDeadlineMembers,
    groupTopicGroups: batch72Metrics.groupTopicGroups,
    groupTopicKinds: batch72Metrics.groupTopicKinds,
    groupTopicUpcomingMeetups: batch72Metrics.groupTopicUpcomingMeetups,
    attendeeRegionMeetups: batch72Metrics.attendeeRegionMeetups,
    attendeeRegionAttendees: batch72Metrics.attendeeRegionAttendees,
    attendeeRegionKinds: batch72Metrics.attendeeRegionKinds,
    boardCategoryPosts28d: batch72Metrics.boardCategoryPosts28d,
    boardCategoryKinds28d: batch72Metrics.boardCategoryKinds28d,
    boardCategoryGroups28d: batch72Metrics.boardCategoryGroups28d,
    participantRegionParticipants: batch72Metrics.participantRegionParticipants,
    participantRegionRankKnown: batch72Metrics.participantRegionRankKnown,
    participantRegionRankKinds: batch72Metrics.participantRegionRankKinds,
    myMeetupWeekGoing7d: batch72Metrics.myMeetupWeekGoing7d,
    myMeetupWeekMembers7d: batch72Metrics.myMeetupWeekMembers7d,
    myMeetupWeekWaitlisted7d: batch72Metrics.myMeetupWeekWaitlisted7d,
    commentAuthorComments30d: batch73Metrics.commentAuthorComments30d,
    commentAuthorAuthors30d: batch73Metrics.commentAuthorAuthors30d,
    commentAuthorPosts30d: batch73Metrics.commentAuthorPosts30d,
    meetupRegionTrendNext28d: batch73Metrics.meetupRegionTrendNext28d,
    meetupRegionTrendFollowing28d: batch73Metrics.meetupRegionTrendFollowing28d,
    meetupRegionTrendKinds56d: batch73Metrics.meetupRegionTrendKinds56d,
    reviewRegionReviews90d: batch73Metrics.reviewRegionReviews90d,
    reviewRegionKnownAuthors90d: batch73Metrics.reviewRegionKnownAuthors90d,
    reviewRegionKinds90d: batch73Metrics.reviewRegionKinds90d,
    groupInterestRankMembers: batch73Metrics.groupInterestRankMembers,
    groupInterestRankKinds: batch73Metrics.groupInterestRankKinds,
    groupInterestRankGroups: batch73Metrics.groupInterestRankGroups,
    checkinPhotoTrend28d: batch73Metrics.checkinPhotoTrend28d,
    checkinPhotoTrendPrior28d: batch73Metrics.checkinPhotoTrendPrior28d,
    checkinPhotoTrendAuthors28d: batch73Metrics.checkinPhotoTrendAuthors28d,
    myCommentWeekComments7d: batch73Metrics.myCommentWeekComments7d,
    myCommentWeekMembers7d: batch73Metrics.myCommentWeekMembers7d,
    myCommentWeekPosts7d: batch73Metrics.myCommentWeekPosts7d,
    groupActivityWeekGroups: batch74Metrics.groupActivityWeekGroups,
    groupActivityWeekMeetups: batch74Metrics.groupActivityWeekMeetups,
    groupActivityWeekGoing: batch74Metrics.groupActivityWeekGoing,
    challengeRegionKnown: batch74Metrics.challengeRegionKnown,
    challengeRegionKinds: batch74Metrics.challengeRegionKinds,
    challengeRegionChallenges: batch74Metrics.challengeRegionChallenges,
    attendeeFollowPairsActive: batch74Metrics.attendeeFollowPairsActive,
    attendeeFollowMembersActive: batch74Metrics.attendeeFollowMembersActive,
    attendeeFollowMeetupsUpcoming: batch74Metrics.attendeeFollowMeetupsUpcoming,
    boardHashtagPosts30d: batch74Metrics.boardHashtagPosts30d,
    boardHashtagTags30d: batch74Metrics.boardHashtagTags30d,
    boardHashtagAuthors30d: batch74Metrics.boardHashtagAuthors30d,
    participantInterestMembers: batch74Metrics.participantInterestMembers,
    participantInterestRankKinds: batch74Metrics.participantInterestRankKinds,
    participantInterestChallenges: batch74Metrics.participantInterestChallenges,
    notifMonth30d: batch74Metrics.notifMonth30d,
    notifMonthUnread30d: batch74Metrics.notifMonthUnread30d,
    notifMonthMembers30d: batch74Metrics.notifMonthMembers30d,
    topicAuthorPosts30d: batch75Metrics.topicAuthorPosts30d,
    topicAuthorAuthors30d: batch75Metrics.topicAuthorAuthors30d,
    topicAuthorKinds30d: batch75Metrics.topicAuthorKinds30d,
    meetupCategoryTrendNext28d:
      batch75Metrics.meetupCategoryTrendNext28d,
    meetupCategoryTrendFollowing28d:
      batch75Metrics.meetupCategoryTrendFollowing28d,
    meetupCategoryTrendKinds56d:
      batch75Metrics.meetupCategoryTrendKinds56d,
    reviewAuthorRankReviews90d:
      batch75Metrics.reviewAuthorRankReviews90d,
    reviewAuthorRankAuthors90d:
      batch75Metrics.reviewAuthorRankAuthors90d,
    reviewAuthorRankEvents90d:
      batch75Metrics.reviewAuthorRankEvents90d,
    memberFollowSummaryMembers:
      batch75Metrics.memberFollowSummaryMembers,
    memberFollowSummaryPairs: batch75Metrics.memberFollowSummaryPairs,
    memberFollowSummaryGroups:
      batch75Metrics.memberFollowSummaryGroups,
    checkinTextTrend28d: batch75Metrics.checkinTextTrend28d,
    checkinTextTrendPrior28d:
      batch75Metrics.checkinTextTrendPrior28d,
    checkinTextTrendAuthors28d:
      batch75Metrics.checkinTextTrendAuthors28d,
    myPostMonthPosts: batch75Metrics.myPostMonthPosts,
    myPostMonthAuthors: batch75Metrics.myPostMonthAuthors,
    myPostMonthReactions: batch75Metrics.myPostMonthReactions,
    interestWeekPosts7d: batch76Metrics.interestWeekPosts7d,
    interestWeekAuthors7d: batch76Metrics.interestWeekAuthors7d,
    interestWeekKinds7d: batch76Metrics.interestWeekKinds7d,
    groupTopicTrendGroups: batch76Metrics.groupTopicTrendGroups,
    groupTopicTrendNext28d: batch76Metrics.groupTopicTrendNext28d,
    groupTopicTrendFollowing28d:
      batch76Metrics.groupTopicTrendFollowing28d,
    attendeeInterestTrendRecent7d:
      batch76Metrics.attendeeInterestTrendRecent7d,
    attendeeInterestTrendEarlier:
      batch76Metrics.attendeeInterestTrendEarlier,
    attendeeInterestTrendKinds:
      batch76Metrics.attendeeInterestTrendKinds,
    boardPhotoTrend28d: batch76Metrics.boardPhotoTrend28d,
    boardPhotoTrendPrior28d: batch76Metrics.boardPhotoTrendPrior28d,
    boardPhotoTrendAuthors28d: batch76Metrics.boardPhotoTrendAuthors28d,
    participantFollowSummaryMembers: batch76Metrics.participantFollowSummaryMembers,
    participantFollowSummaryPairs: batch76Metrics.participantFollowSummaryPairs,
    participantFollowSummaryChallenges:
      batch76Metrics.participantFollowSummaryChallenges,
    myMeetupMonthGoing: batch76Metrics.myMeetupMonthGoing,
    myMeetupMonthWaitlisted: batch76Metrics.myMeetupMonthWaitlisted,
    myMeetupMonthHosts: batch76Metrics.myMeetupMonthHosts,
    photoTopicPosts30d: batch77Metrics.photoTopicPosts30d,
    photoTopicAuthors30d: batch77Metrics.photoTopicAuthors30d,
    photoTopicKinds30d: batch77Metrics.photoTopicKinds30d,
    challengeCategoryTrendActive: batch77Metrics.challengeCategoryTrendActive,
    challengeCategoryTrendNext28d: batch77Metrics.challengeCategoryTrendNext28d,
    challengeCategoryTrendKinds: batch77Metrics.challengeCategoryTrendKinds,
    meetupReviewTrend28d: batch77Metrics.meetupReviewTrend28d,
    meetupReviewTrendPrior28d: batch77Metrics.meetupReviewTrendPrior28d,
    meetupReviewTrendAuthors28d: batch77Metrics.meetupReviewTrendAuthors28d,
    memberRegionRankKnown: batch77Metrics.memberRegionRankKnown,
    memberRegionRankKinds: batch77Metrics.memberRegionRankKinds,
    memberRegionRankGroups: batch77Metrics.memberRegionRankGroups,
    cheerTrend28d: batch77Metrics.cheerTrend28d,
    cheerTrendPrior28d: batch77Metrics.cheerTrendPrior28d,
    cheerTrendAuthors28d: batch77Metrics.cheerTrendAuthors28d,
    myChallengeMonthCheckins: batch77Metrics.myChallengeMonthCheckins,
    myChallengeMonthMembers: batch77Metrics.myChallengeMonthMembers,
    myChallengeMonthChallenges: batch77Metrics.myChallengeMonthChallenges,
    homeMyMeetupMonthGoing: batch78Metrics.homeMyMeetupMonthGoing,
    homeMyMeetupMonthWaitlisted: batch78Metrics.homeMyMeetupMonthWaitlisted,
    homeMyMeetupMonthEvents: batch78Metrics.homeMyMeetupMonthEvents,
    regionCategoryRankMeetups: batch78Metrics.regionCategoryRankMeetups,
    regionCategoryRankPairs: batch78Metrics.regionCategoryRankPairs,
    regionCategoryRankRegions: batch78Metrics.regionCategoryRankRegions,
    attendeeRegionTrendRecent7d: batch78Metrics.attendeeRegionTrendRecent7d,
    attendeeRegionTrendEarlier: batch78Metrics.attendeeRegionTrendEarlier,
    attendeeRegionTrendKinds: batch78Metrics.attendeeRegionTrendKinds,
    boardAuthorTrendPosts28d: batch78Metrics.boardAuthorTrendPosts28d,
    boardAuthorTrendPrior28d: batch78Metrics.boardAuthorTrendPrior28d,
    boardAuthorTrendAuthors28d: batch78Metrics.boardAuthorTrendAuthors28d,
    participantRegionTrendCheckins7d: batch78Metrics.participantRegionTrendCheckins7d,
    participantRegionTrendPrior7d: batch78Metrics.participantRegionTrendPrior7d,
    participantRegionTrendKinds: batch78Metrics.participantRegionTrendKinds,
    myGroupMonthMeetups: batch78Metrics.myGroupMonthMeetups,
    myGroupMonthBoardPosts: batch78Metrics.myGroupMonthBoardPosts,
    myGroupMonthActiveGroups: batch78Metrics.myGroupMonthActiveGroups,
    ...batch79Metrics,
    ...batch80Metrics,
    ...batch81Metrics,
    ...batch82Metrics,
    ...batch83Metrics,
    ...batch84Metrics,
    ...batch85Metrics,
    ...batch86Metrics,
    ...batch87Metrics,
    ...batch88Metrics,
    ...batch89Metrics,
    ...batch90Metrics,
    ...batch91Metrics,
    ...batch92Metrics,
    ...batch93Metrics,
    ...batch94Metrics,
    ...batch95Metrics,
    ...batch96Metrics,
    ...batch97Metrics,
    ...batch98Metrics,
    ...batch99Metrics,
    ...batch100Metrics,
    ...batch101Metrics,
    ...batch102Metrics,
    ...batch103Metrics,
    ...batch104Metrics,
    ...batch105Metrics,
    ...batch106Metrics,
    ...batch107Metrics,
    ...batch108Metrics,
    ...batch109Metrics,
    ...batch110Metrics,
    ...batch111Metrics,
    ...batch112Metrics,
    ...batch113Metrics,
    ...batch114Metrics,
    ...batch115Metrics,
    ...batch116Metrics,
    ...batch117Metrics,
    ...batch118Metrics,
    ...batch119Metrics,
    ...batch120Metrics,
    ...batch121Metrics,
    ...batch122Metrics,
    ...batch123Metrics,
    ...batch124Metrics,
    ...batch125Metrics,
    ...batch126Metrics,
    ...batch127Metrics,
    ...batch128Metrics,
    ...batch129Metrics,
    ...batch130Metrics,
    ...batch131Metrics,
    ...batch132Metrics,
    ...batch133Metrics,
    ...batch134Metrics,
    ...batch135Metrics,
    ...batch136Metrics,
    ...batch137Metrics,
    ...batch138Metrics,
    ...batch139Metrics,
    ...batch140Metrics,
    ...batch141Metrics,
    ...batch142Metrics,
    ...batch143Metrics,
    ...batch144Metrics,
    ...batch145Metrics,
    ...batch146Metrics,
    ...batch147Metrics,
    ...batch148Metrics,
    ...batch149Metrics,
    ...batch150Metrics,
    ...batch151Metrics,
    ...batch152Metrics,
    ...batch153Metrics,
    ...batch154Metrics,
    ...batch155Metrics,
    ...batch156Metrics,
    ...batch157Metrics,
    ...batch158Metrics,
    ...batch159Metrics,
    ...batch160Metrics,
    ...batch163Metrics,
    ...batch164Metrics,
    ...batch165Metrics,
    ...batch169Metrics,
  };
}

/**
 * First-connection metrics for the dashboard. Preferred path is the
 * admin-only RPC in 20261215_first_connection_metrics.sql (exact at any
 * scale, no message bodies). Until it is applied, derive from the same
 * tables the dashboard already reads, capped per table and flagged
 * truncated instead of pretending to be exact.
 */
export async function getFirstConnectionMetrics(): Promise<FirstConnectionMetrics> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const rpc = await supabase.rpc('admin_first_connection_metrics');
  if (!rpc.error && rpc.data) {
    const d = rpc.data as Record<string, unknown>;
    const num = (key: string): number | null =>
      typeof d[key] === 'number' ? d[key] as number : null;
    return {
      sampleSize: num('sample_size') ?? 0,
      connectedCount: num('connected_count') ?? 0,
      medianMinutes: num('median_minutes'),
      medianMinutesByKind: {
        meetup: num('median_meetup_minutes'),
        post: num('median_post_minutes'),
        message: num('median_message_minutes'),
      },
      countByKind: {
        meetup: num('meetup_count') ?? 0,
        post: num('post_count') ?? 0,
        message: num('message_count') ?? 0,
      },
      firstDayEligible: num('first_day_eligible') ?? 0,
      firstDayRate: num('first_day_rate'),
      sevenDayEligible: num('seven_day_eligible') ?? 0,
      sevenDayReturnRate: num('seven_day_return_rate'),
      signupCompletionRate: null,
      truncated: false,
    };
  }
  const CAP = 1000;
  const [profiles, rsvps, posts, messages] = await Promise.all([
    supabase.from('profiles').select('id,created_at')
      .order('created_at', { ascending: true }).limit(CAP),
    supabase.from('event_rsvps').select('user_id,created_at')
      .eq('status', 'going').order('created_at', { ascending: true }).limit(CAP),
    supabase.from('posts').select('user_id,created_at')
      .order('created_at', { ascending: true }).limit(CAP),
    supabase.from('messages').select('sender_id,created_at')
      .order('created_at', { ascending: true }).limit(CAP),
  ]);
  if (profiles.error) throw profiles.error;
  const events: ConnectionEvent[] = [
    ...(rsvps.data ?? []).map((r: any) => ({
      userId: r.user_id, kind: 'meetup' as const, createdAt: r.created_at,
    })),
    ...(posts.data ?? []).map((r: any) => ({
      userId: r.user_id, kind: 'post' as const, createdAt: r.created_at,
    })),
    // Messages table may not exist before the social migration; then
    // message connections simply do not count yet.
    ...(messages.error ? [] : (messages.data ?? []).map((r: any) => ({
      userId: r.sender_id, kind: 'message' as const, createdAt: r.created_at,
    }))),
  ];
  const truncated = [profiles, rsvps, posts, messages]
    .some((r) => (r.data?.length ?? 0) >= CAP);
  return computeFirstConnectionMetrics(
    (profiles.data ?? []).map((r: any) => ({ id: r.id, createdAt: r.created_at })),
    events, new Date(), truncated,
  );
}

// ------------------------------------------------------------ admin safety
// Everything below needs supabase/migrations/20261214_admin_safety_unit.sql
// (member_sanctions, admin_audit_log, post_media.moderation_status, admin
// delete policies). Before it is applied these calls fail with a missing
// table/column error, which the screen turns into a migration notice
// instead of a broken dashboard. Every mutating action writes an audit
// row so the dashboard shows who did what, Instagram/Facebook-style.

export type AdminMember = {
  id: string;
  username: string;
  displayName: string;
  city: string;
  visibility: string;
  createdAt: string;
  suspendedUntil: string | null;
  suspended: boolean;
};

export type MemberDetail = {
  member: AdminMember;
  posts: { id: string; body: string; createdAt: string }[];
  reportsAgainst: number;
  sanctions: {
    id: string; reason: string; createdAt: string;
    suspendedUntil: string | null; revokedAt: string | null;
  }[];
};

export type AuditEntry = {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string | null;
  detail: Record<string, unknown>;
  createdAt: string;
};

export type ReportMedia = {
  id: string;
  url: string | null;
  moderationStatus: string;
};

function isMissingSchema(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  const message = error instanceof Error ? error.message : String(error ?? '');
  return code === '42P01' || code === '42703' || code === 'PGRST205' || code === 'PGRST204'
    || /does not exist|schema cache/.test(message);
}

async function requireAdminId(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!user) throw new Error('not-signed-in');
  return user.id;
}

/** Best-effort admin audit row; exported for the seed panel. */
export async function recordAudit(
  action: string, targetType: string, targetId: string | null,
  detail: Record<string, unknown> = {},
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    const adminId = await requireAdminId();
    await supabase.from('admin_audit_log').insert({
      admin_id: adminId, action, target_type: targetType,
      target_id: targetId, detail,
    });
  } catch {
    // Audit is best-effort before the migration is applied; the action
    // itself already succeeded or failed on its own merits.
  }
}

function mapMember(row: any, sanctions: any[]): AdminMember {
  const active = sanctions.find((s) => s.user_id === row.id && !s.revoked_at
    && (!s.suspended_until || new Date(s.suspended_until).getTime() > Date.now()));
  return {
    id: row.id,
    username: row.username ?? '',
    displayName: row.display_name ?? '',
    city: row.city ?? '',
    visibility: row.visibility ?? 'public',
    createdAt: row.created_at,
    suspendedUntil: active?.suspended_until ?? null,
    suspended: !!active,
  };
}

/** Member list/search for the dashboard. Admin read policy required. */
export async function listMembers(search: string): Promise<AdminMember[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  let query = supabase
    .from('profiles')
    .select('id,username,display_name,city,visibility,created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  const term = search.trim().replace(/[%_,()]/g, '');
  if (term) query = query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%`);
  const { data, error } = await query;
  if (error) throw error;
  const { data: sanctions } = await supabase
    .from('member_sanctions')
    .select('user_id,suspended_until,revoked_at')
    .is('revoked_at', null);
  return (data ?? []).map((row: any) => mapMember(row, sanctions ?? []));
}

export async function getMemberDetail(memberId: string): Promise<MemberDetail> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const [profile, posts, sanctions] = await Promise.all([
    supabase.from('profiles')
      .select('id,username,display_name,city,visibility,created_at')
      .eq('id', memberId).single(),
    supabase.from('posts')
      .select('id,body,created_at').eq('user_id', memberId)
      .order('created_at', { ascending: false }).limit(20),
    supabase.from('member_sanctions')
      .select('id,reason,created_at,suspended_until,revoked_at')
      .eq('user_id', memberId).order('created_at', { ascending: false }),
  ]);
  if (profile.error) throw profile.error;
  const { count } = await supabase
    .from('reports').select('id', { count: 'exact', head: true })
    .eq('target_type', 'profile').eq('target_id', memberId);
  const sanctionRows = (sanctions.data ?? []).map((s: any) => ({
    id: s.id, reason: s.reason ?? '', createdAt: s.created_at,
    suspendedUntil: s.suspended_until, revokedAt: s.revoked_at,
  }));
  return {
    member: mapMember(profile.data, (sanctions.data ?? []).map((s: any) => ({
      ...s, user_id: memberId,
    }))),
    posts: (posts.data ?? []).map((p: any) => ({
      id: p.id, body: p.body ?? '', createdAt: p.created_at,
    })),
    reportsAgainst: count ?? 0,
    sanctions: sanctionRows,
  };
}

/** Suspend a member for N days (null = until lifted). Audited. */
export async function suspendMember(
  memberId: string, days: number | null, reason: string, reportId?: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const adminId = await requireAdminId();
  const suspendedUntil = days === null
    ? null
    : new Date(Date.now() + days * 86_400_000).toISOString();
  const { error } = await supabase.from('member_sanctions').insert({
    user_id: memberId, admin_id: adminId, reason: reason.slice(0, 1000),
    report_id: reportId ?? null, suspended_until: suspendedUntil,
  });
  if (error) throw isMissingSchema(error) ? new Error('admin-safety-migration-missing') : error;
  await recordAudit('member.suspend', 'profile', memberId, { days, reason, reportId });
}

export async function unsuspendMember(memberId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const adminId = await requireAdminId();
  const { data, error } = await supabase
    .from('member_sanctions')
    .update({ revoked_at: new Date().toISOString(), revoked_by: adminId })
    .eq('user_id', memberId).is('revoked_at', null)
    .select('id');
  if (error) throw isMissingSchema(error) ? new Error('admin-safety-migration-missing') : error;
  if (!data || data.length === 0) throw new Error('admin-policy-missing');
  await recordAudit('member.unsuspend', 'profile', memberId);
}

const CONTENT_TABLES: Record<string, string> = {
  post: 'posts',
  comment: 'comments',
  community: 'communities',
  challenge: 'challenges',
  challenge_checkin: 'challenge_checkins',
  challenge_checkin_comment: 'challenge_checkin_comments',
  message: 'messages',
};

/**
 * Delete reported content from the report detail. The report row and its
 * content_snapshot survive (no FK), so the decision stays reviewable.
 * Communities are not deletable here: removing a whole community from a
 * single report is too destructive; suspend the host instead.
 */
export async function deleteReportedContent(report: AdminReport): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const table = CONTENT_TABLES[report.targetType];
  if (!table || report.targetType === 'community' || report.targetType === 'profile') {
    throw new Error('not-deletable');
  }
  const { data, error } = await supabase
    .from(table).delete().eq('id', report.targetId).select('id');
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('admin-policy-missing');
  await recordAudit('content.delete', report.targetType, report.targetId, {
    reportId: report.id,
  });
}

/** Images attached to a reported post, for admin review. */
export async function getReportMedia(postId: string): Promise<ReportMedia[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('post_media')
    .select('id,storage_path,moderation_status,position')
    .eq('post_id', postId).eq('media_type', 'image')
    .order('position', { ascending: true });
  if (error) {
    if (isMissingSchema(error)) throw new Error('admin-safety-migration-missing');
    throw error;
  }
  return Promise.all((data ?? []).map(async (row: any): Promise<ReportMedia> => {
    const { data: signed } = await supabase.storage
      .from('moa-media').createSignedUrl(row.storage_path, 3600);
    return {
      id: row.id,
      url: signed?.signedUrl ?? null,
      moderationStatus: row.moderation_status ?? 'visible',
    };
  }));
}

/** Blur (hide from everyone but owner/admin) or restore one image. */
export async function setMediaModeration(
  mediaId: string, status: 'visible' | 'blurred' | 'removed', reportId?: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('post_media').update({ moderation_status: status })
    .eq('id', mediaId).select('id');
  if (error) throw isMissingSchema(error) ? new Error('admin-safety-migration-missing') : error;
  if (!data || data.length === 0) throw new Error('admin-policy-missing');
  await recordAudit(`media.${status}`, 'post_media', mediaId, { reportId });
}

export async function listAuditLog(): Promise<AuditEntry[]> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('not-configured');
  const { data, error } = await supabase
    .from('admin_audit_log')
    .select('id,admin_id,action,target_type,target_id,detail,created_at')
    .order('created_at', { ascending: false }).limit(100);
  if (error) {
    if (isMissingSchema(error)) throw new Error('admin-safety-migration-missing');
    throw error;
  }
  return (data ?? []).map((row: any): AuditEntry => ({
    id: row.id, adminId: row.admin_id, action: row.action,
    targetType: row.target_type ?? '', targetId: row.target_id,
    detail: (row.detail ?? {}) as Record<string, unknown>,
    createdAt: row.created_at,
  }));
}

/** Author id behind a report, when the snapshot carries one. */
export function reportAuthorId(report: AdminReport): string | null {
  if (report.targetType === 'profile') return report.targetId;
  const authorId = report.snapshot?.authorId;
  return typeof authorId === 'string' && authorId ? authorId : null;
}
