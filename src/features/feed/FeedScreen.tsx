import './feed.css';
import { Accordion, Carousel, Drawer, Dropdown, Modal, Reveal, Tabs, Tooltip } from '../../components/ui/kit';
import { Fragment, Suspense, lazy, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { validateVideoFile, VIDEO_TYPES, MAX_VIDEO_SECONDS } from '../shorts/shortsApi';
import { useLocale } from '../../i18n/locale';
import { preferredScrollBehavior } from '../../lib/display';
import { isKnowhowTopic } from '../direction/direction169';
import { CATEGORIES } from '../../lib/categories';

// Community subtabs load on first open, not with the home feed: each
// screen is its own chunk so the feed chunk stays under its ceiling
// (docs/performance.md). Their APIs stay shared with the home data.
const MeetupsScreen = lazy(() =>
  import('../meetups/MeetupsScreen').then((m) => ({ default: m.MeetupsScreen })));
const GroupsScreen = lazy(() =>
  import('../meetups/GroupsScreen').then((m) => ({ default: m.GroupsScreen })));
const ChallengesScreen = lazy(() =>
  import('../challenges/ChallengesScreen').then((m) => ({ default: m.ChallengesScreen })));
const ShortsScreen = lazy(() =>
  import('../shorts/ShortsScreen').then((m) => ({ default: m.ShortsScreen })));
// Batch unit 45: Explore loads on first open too, keeping the
// feed chunk under its ceiling as both screens grow.
const ExploreScreen = lazy(() =>
  import('../explore/ExploreScreen').then((m) => ({ default: m.ExploreScreen })));
// Batch unit 51: weekend curation loads with the home meetups
// section only when rendered, keeping the feed chunk lean.
const DirectionHomePanel = lazy(() =>
  import('../direction/DirectionPanels')
    .then((m) => ({ default: m.DirectionHomePanel })));
const WeekendCurationPanel = lazy(() =>
  import('../batch/Batch51Panels')
    .then((m) => ({ default: m.WeekendCurationPanel })));
// Batch unit 52: question boost + weekly boost load lazily too.
const QuestionBoostPanel = lazy(() =>
  import('../batch/Batch52Panels')
    .then((m) => ({ default: m.QuestionBoostPanel })));
const WeeklyBoostPanel = lazy(() =>
  import('../batch/Batch52Panels')
    .then((m) => ({ default: m.WeeklyBoostPanel })));

// Batch unit 53: new-post card loads with the home news section.
const NewPostsPanel = lazy(() =>
  import('../batch/Batch53Panels')
    .then((m) => ({ default: m.NewPostsPanel })));
// Batch unit 54: my-group news loads with the home news section.
const MyGroupNewsPanel = lazy(() =>
  import('../batch/Batch54Panels')
    .then((m) => ({ default: m.MyGroupNewsPanel })));
// Batch unit 55: photo collection, follower summary and the
// compose photo guide load with their sections.
const PhotoPostCollectionPanel = lazy(() =>
  import('../batch/Batch55Panels')
    .then((m) => ({ default: m.PhotoPostCollectionPanel })));
const ComposePhotoGuidePanel = lazy(() =>
  import('../batch/Batch55Panels')
    .then((m) => ({ default: m.ComposePhotoGuidePanel })));
// Batch unit 56: recommended groups load with the home news.
const RecommendedGroupsPanel = lazy(() =>
  import('../batch/Batch56Panels')
    .then((m) => ({ default: m.RecommendedGroupsPanel })));
// Batch unit 57: today's challenge list loads with home news.
const TodayChallengePanel = lazy(() =>
  import('../batch/Batch57Panels')
    .then((m) => ({ default: m.TodayChallengePanel })));

// Batch unit 58: comment-heavy posts under the photo collection.
const CommentHeavyPanel = lazy(() =>
  import('../batch/Batch58Panels')
    .then((m) => ({ default: m.CommentHeavyPanel })));
// Batch unit 59: my week schedule in the schedule section.
const MyWeekSchedulePanel = lazy(() =>
  import('../batch/Batch59Panels')
    .then((m) => ({ default: m.MyWeekSchedulePanel })));
// Batch unit 60: new-comment highlight above the comment list.
const NewCommentHighlightPanel = lazy(() =>
  import('../batch/Batch60Panels')
    .then((m) => ({ default: m.NewCommentHighlightPanel })));
// Batch unit 73: comment authors under the new-comment highlight.
const FeedCommentAuthorsPanel = lazy(() =>
  import('../batch/Batch73Panels')
    .then((m) => ({ default: m.FeedCommentAuthorsPanel })));
// Batch unit 61: following new posts load with the home news.
const FollowingFreshPanel = lazy(() =>
  import('../batch/Batch61Panels')
    .then((m) => ({ default: m.FollowingFreshPanel })));
// Batch unit 62: recommended challenges under popular challenges.
const RecommendedChallengesPanel = lazy(() =>
  import('../batch/Batch62Panels')
    .then((m) => ({ default: m.RecommendedChallengesPanel })));
// Batch unit 63: new posts by topic in the home news section.
const TopicNewPostsPanel = lazy(() =>
  import('../batch/Batch63Panels')
    .then((m) => ({ default: m.TopicNewPostsPanel })));
// Batch unit 64: this-month activity under new posts by topic.
const MonthActivityPanel = lazy(() =>
  import('../batch/Batch64Panels')
    .then((m) => ({ default: m.MonthActivityPanel })));
// Batch unit 65: popular topics this week under this-month activity.
const PopularTopicsWeekPanel = lazy(() =>
  import('../batch/Batch65Panels')
    .then((m) => ({ default: m.PopularTopicsWeekPanel })));
// Batch unit 66: recommended-meetup reasons under weekend curation.
const MeetupReasonBoostPanel = lazy(() =>
  import('../batch/Batch66Panels')
    .then((m) => ({ default: m.MeetupReasonBoostPanel })));
// Batch unit 67: author activity under comment-heavy posts.
const AuthorActivityPanel = lazy(() =>
  import('../batch/Batch67Panels')
    .then((m) => ({ default: m.AuthorActivityPanel })));
// Batch unit 75: topic author ranking under author activity.
const TopicAuthorRankPanel = lazy(() =>
  import('../batch/Batch75Panels')
    .then((m) => ({ default: m.TopicAuthorRankPanel })));
// Batch unit 68: my-group meetups this week under my week schedule.
const MyGroupWeekPanel = lazy(() =>
  import('../batch/Batch68Panels')
    .then((m) => ({ default: m.MyGroupWeekPanel })));
// Batch unit 74: my-group activity this week under group meetups.
const MyGroupActivityWeekPanel = lazy(() =>
  import('../batch/Batch74Panels')
    .then((m) => ({ default: m.MyGroupActivityWeekPanel })));
// Batch unit 69: hashtag authors under trending hashtags.
const HashtagAuthorsPanel = lazy(() =>
  import('../batch/Batch69Panels')
    .then((m) => ({ default: m.HashtagAuthorsPanel })));
// Batch unit 70: review to-dos under my week schedule.
const ReviewTodoPanel = lazy(() =>
  import('../batch/Batch70Panels')
    .then((m) => ({ default: m.ReviewTodoPanel })));
// Batch unit 71: photo authors under the photo collection.
const PhotoAuthorsPanel = lazy(() =>
  import('../batch/Batch71Panels')
    .then((m) => ({ default: m.PhotoAuthorsPanel })));
// Batch unit 72: my challenge deadlines under today's challenges.
const MyChallengeDeadlinePanel = lazy(() =>
  import('../batch/Batch72Panels')
    .then((m) => ({ default: m.MyChallengeDeadlinePanel })));
// Batch unit 76: my-interest week in the interests section.
const MyInterestWeekPanel = lazy(() =>
  import('../batch/Batch76Panels')
    .then((m) => ({ default: m.MyInterestWeekPanel })));
// Batch unit 77: photo topics under photo authors.
const PhotoTopicSummaryPanel = lazy(() =>
  import('../batch/Batch77Panels')
    .then((m) => ({ default: m.PhotoTopicSummaryPanel })));
// Batch unit 78: my meetups this month under review to-dos.
const HomeMyMeetupMonthPanel = lazy(() =>
  import('../batch/Batch78Panels')
    .then((m) => ({ default: m.HomeMyMeetupMonthPanel })));
// Batch unit 79: comment topics under photo topics.
const CommentTopicSummaryPanel = lazy(() =>
  import('../batch/Batch79Panels')
    .then((m) => ({ default: m.CommentTopicSummaryPanel })));
// Batch unit 80: my challenges this month under deadlines.
const HomeChallengeMonthPanel = lazy(() =>
  import('../batch/Batch80Panels')
    .then((m) => ({ default: m.HomeChallengeMonthPanel })));
// Batch unit 81: hashtag author ranking under hashtag authors.
const HashtagAuthorRankPanel = lazy(() =>
  import('../batch/Batch81Panels')
    .then((m) => ({ default: m.HashtagAuthorRankPanel })));
// Batch unit 82: my groups this month under group week activity.
const HomeGroupMonthPanel = lazy(() =>
  import('../batch/Batch82Panels')
    .then((m) => ({ default: m.HomeGroupMonthPanel })));
// Batch unit 83: topic comment ranking under comment topics.
const TopicCommentRankPanel = lazy(() =>
  import('../batch/Batch83Panels')
    .then((m) => ({ default: m.TopicCommentRankPanel })));
// Batch unit 84: my-interest month under my-interest week.
const MyInterestMonthPanel = lazy(() =>
  import('../batch/Batch84Panels')
    .then((m) => ({ default: m.MyInterestMonthPanel })));
// Batch unit 85: photo hashtags under photo topics.
const PhotoHashtagSummaryPanel = lazy(() =>
  import('../batch/Batch85Panels')
    .then((m) => ({ default: m.PhotoHashtagSummaryPanel })));
// Batch unit 87: comment hashtags under photo hashtags.
const ChPanel = lazy(() =>
  import('../batch/Batch87Panels')
    .then((m) => ({ default: m.ChPanel })));
// Batch unit 89: hashtag comment ranking under comment hashtags.
const HcrPanel = lazy(() =>
  import('../batch/Batch89Panels')
    .then((m) => ({ default: m.HcrPanel })));
// Batch unit 91: topic x hashtag under hashtag comment rank.
const ThsPanel = lazy(() =>
  import('../batch/Batch91Panels')
    .then((m) => ({ default: m.ThsPanel })));
// Batch unit 93: photo topic x hashtag under topic x hashtag.
const PthsPanel = lazy(() =>
  import('../batch/Batch93Panels')
    .then((m) => ({ default: m.PthsPanel })));

// Batch unit 95: comment topic x hashtag under photo topic x hashtag.
const CthsPanel = lazy(() =>
  import('../batch/Batch95Panels')
    .then((m) => ({ default: m.CthsPanel })));
// Batch unit 97: hashtag x topic ranking under comment topic x hashtag.
const FhtrPanel = lazy(() =>
  import('../batch/Batch97Panels')
    .then((m) => ({ default: m.FhtrPanel })));
import {
  getHomeFeed, publishPost, toggleLike, getComments, addComment, deleteComment,
  updatePost, deletePost, toggleSave, togglePin, recordFeedFeedback,
  clearFeedFeedback, getServerFeedFeedback, POST_TOPICS, MAX_POST_PHOTOS,
  getServerComposeDraft, saveServerComposeDraft, clearServerComposeDraft,
  getMyScheduledPosts, publishScheduledPostNow, rescheduleScheduledPost,
  type FeedPost, type PostVisibility, type PostComment,
} from './feedApi';
import { ProfileScreen } from '../profile/ProfileScreen';
import { getPostById, recordRecentView } from '../batch/batch2Api';
import type { ActivityItem, RecentItem } from '../batch/batch2Tools';
import { ReportDialog, type ReportTarget } from '../safety/ReportDialog';
import { blockMember } from '../safety/safetyApi';
import { MemberProfileScreen } from '../follow/MemberProfileScreen';
import { getMyFollowingIds } from '../follow/followApi';
import { applyPhotoEdit, compressPhoto, MAX_PHOTO_BYTES } from './photo';
import { NotificationsScreen } from '../notifications/NotificationsScreen';
import { MessagesScreen, type MessageTarget } from '../social/MessagesScreen';
import { claimPendingInvite, getUnreadMessageCount } from '../social/socialApi';
import { relativeTime } from '../../lib/datetime';
import { getSponsoredPostIds } from '../monetization/monetizationApi';
import { getGroups, getMeetups, type Group, type Meetup } from '../meetups/meetupsApi';
import { getChallenges, type Challenge } from '../challenges/challengesApi';
import { completeOnboarding, getFirstActivity, getMyProfile, type FirstActivityState, type MyProfile } from '../profile/profileApi';
import { OnboardingScreen } from '../onboarding/OnboardingScreen';
import { EmptyState } from '../../components/EmptyState';
import {
  checklistComplete, checklistProgress, firstConnectionChecklist,
  needsOnboarding,
  parsePendingOnboarding, pendingOnboardingKey,
} from '../onboarding/onboarding';
import {
  firstPicks, interestNudge, interestNudgeKey,
} from '../onboarding/onboardingTools';
import { formatDateTime, formatDay } from '../../lib/datetime';
import {
  recommendMeetups, popularChallenges as rankChallenges,
  meetupRecommendationReasons, challengeRecommendationReasons,
  type RecommendationReason,
} from './homeDashboard';
import {
  getNotificationPost, getUnreadNotificationCount, type AppNotification,
} from '../notifications/notificationsApi';
import { LazyImage } from '../../components/LazyImage';
import { diffNewFeedPosts } from '../batch/batch11Tools';
import { useFocusTrap } from '../../components/ui/useFocusTrap';
import {
  activityTopicWeights, recordSearchQualityEvent,
} from '../explore/searchQuality';
import {
  currentConnection, initialVisibleCount, isSlowConnection, nextVisibleCount,
} from '../ops/performance';
import {
  FEED_FEEDBACK_KEY, FEED_SORTS, FEED_SORT_KEY, applyNotInterested,
  hidePost, isHidden, mergeFeedFeedback, parseFeedFeedback, parseFeedSort,
  sortFeedPosts, swipeDelta, unhidePost, viewerStep,
  type FeedFeedback, type FeedSort,
} from './feedTools';
import {
  DEFAULT_HOME_LAYOUT, HOME_LAYOUT_KEY, isDefaultHomeLayout, moveHomeSection,
  parseHomeLayout, scheduleSummary, serializeHomeLayout, todayPick,
  toggleHomeSection, visibleHomeSections,
  type HomeLayout, type HomeSectionId,
} from './homeTools';
import {
  COMPOSE_DRAFT_KEY, DEFAULT_PHOTO_EDIT, checkSchedule, extractHashtags,
  extractMentions, isMeaningfulDraft, makeCoverPhoto, mergeComposeDrafts,
  movePhoto, normalizeLocationTag, parseComposeDraft, rotatePhotoEdit,
  segmentBody, serializeComposeDraft,
  type ComposeDraft, type PhotoEdit,
} from './composeTools';
import {
  COMMUNITY_SUB_KEY, communitySubCounts, myGroups, myMeetups,
  newGroupRecommendations, parseCommunitySub, popularPosts,
  type CommunitySub, type NewGroupReason,
} from './communityTools';
import { sortComments, type CommentSortMode } from '../batch/batchTools';
import { notificationTarget, parseMemberParam } from '../batch/batch4Tools';
import {
  COMPOSE_TEMPLATE_IDS, applyComposeTemplate, weeklyActivitySummary,
  type ComposeTemplateId,
} from '../batch/batch5Tools';
import { DailyQuestionCard } from '../batch/Batch13Panels';
import { TopicCollectionsPanel } from '../batch/Batch19Panels';
import { WeeklyBestPanel } from '../batch/Batch36Panels';
import { isEditableTarget, matchShortcut, shortcutFor } from '../batch/batch28Tools';
import {
  OVERVIEW_SORT_KEY, OVERVIEW_SORT_MODES, overviewSectionOrder,
  parseOverviewSort, type OverviewSortMode,
} from '../batch/batch45Tools';
import { ShortcutList } from '../batch/Batch28Panels';
import { findMemberIdByUsername } from '../profile/profileApi';
import { ScheduledDraftManager } from '../batch/Batch38Panels';
const TrendingHashtagsPanel = lazy(() => import('../batch/Batch43Panels')
  .then((m) => ({ default: m.TrendingHashtagsPanel })));
const ComposeTopicSuggestions = lazy(() => import('../batch/Batch47Panels')
  .then((m) => ({ default: m.ComposeTopicSuggestions })));
const FollowingSummaryPanel = lazy(() => import('../batch/Batch49FollowingPanel')
  .then((m) => ({ default: m.FollowingSummaryPanel })));
import {
  activeMentionQuery, applyMention, mentionCandidates,
} from '../batch/batch38Tools';

type Tab = 'home' | 'explore' | 'community' | 'profile';
type FeedScope = 'all' | 'following';

const TAB_ICON_PATHS: Record<Tab | 'create', string[]> = {
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9.5 21v-6h5v6'],
  explore: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm20 20-3.8-3.8'],
  create: ['M12 5v14', 'M5 12h14'],
  community: ['M8 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M3 21v-2a4 4 0 0 1 3-3.9', 'M16.5 3.1a4 4 0 0 1 0 7.8'],
  profile: ['M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1'],
};

function TabIcon({ tab }: { tab: Tab | 'create' }) {
  return (
    <svg className="feed-tab-icon" viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TAB_ICON_PATHS[tab].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}


function PostCard({ post, locale, copy, sponsored, imagePriority, onToggleLike, onOpen, onReport, onBlock, onOpenAuthor,
  onEdit, onDelete, onToggleSave, onShare, onHide, onNotInterested, onTogglePin, onOpenMedia, onOpenHashtag, onOpenMention }: {
  sponsored?: boolean;
  imagePriority?: boolean;
  post: FeedPost;
  locale: string;
  copy: ReturnType<typeof useLocale>['copy'];
  onToggleLike: (post: FeedPost) => void;
  onOpen?: (post: FeedPost) => void;
  onReport?: (target: ReportTarget) => void;
  onBlock?: (post: FeedPost) => void;
  onOpenAuthor?: (post: FeedPost) => void;
  onEdit?: (post: FeedPost) => void;
  onDelete?: (post: FeedPost) => void;
  onToggleSave?: (post: FeedPost) => void;
  onShare?: (post: FeedPost) => void;
  onHide?: (post: FeedPost) => void;
  onNotInterested?: (post: FeedPost) => void;
  onTogglePin?: (post: FeedPost) => void;
  onOpenMedia?: (post: FeedPost, index: number) => void;
  onOpenHashtag?: (tag: string) => void;
  onOpenMention?: (username: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const canModerate = !post.sample && !post.mine && !!post.authorId;
  const topicLabel = (topic: string) =>
    copy.feed.topicLabels[topic as keyof typeof copy.feed.topicLabels] ?? topic;
  const author = (
    <>
      <span className="feed-avatar" aria-hidden="true">{post.displayName.slice(0, 1).toUpperCase()}</span>
      <span className="feed-author">
        <strong>{post.displayName}</strong>
        <span>@{post.username} · {relativeTime(post.createdAt, locale)}</span>
      </span>
    </>
  );
  return (
    <article className="feed-card">
      <header className="feed-card-head">
        {onOpenAuthor && !post.sample && post.authorId ? (
          <button type="button" className="feed-author-button"
            aria-label={copy.follow.viewProfile.replace('{name}', post.displayName)}
            onClick={() => onOpenAuthor(post)}>
            {author}
          </button>
        ) : author}
        {post.sample && <span className="feed-sample-badge">{copy.feed.sampleBadge}</span>}
        {sponsored && !post.sample && (
          <span className="feed-sponsored-badge">{copy.feed.sponsoredBadge}</span>
        )}
        {post.edited && !post.sample && (
          <span className="feed-edited-badge">{copy.feed.edited}</span>
        )}
        {post.pinned && !post.sample && (
          <span className="feed-pinned-badge">{copy.feedTools.pinnedBadge}</span>
        )}
        {((post.mine && !post.sample && (onEdit || onDelete || onTogglePin))
          || (!post.mine && (onHide || onNotInterested || (canModerate && onReport)))) && (
          <span className="feed-post-menu-wrap">
            <button type="button" className="feed-post-menu-button"
              aria-label={copy.feed.postMenu} aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((open) => !open)}>
              ···
            </button>
            {menuOpen && (
              <span className="feed-post-menu" role="menu">
                {post.mine && onTogglePin && (
                  <button type="button" role="menuitem" aria-pressed={post.pinned}
                    onClick={() => { setMenuOpen(false); onTogglePin(post); }}>
                    {post.pinned ? copy.feedTools.unpin : copy.feedTools.pin}
                  </button>
                )}
                {post.mine && onEdit && (
                  <button type="button" role="menuitem"
                    onClick={() => { setMenuOpen(false); onEdit(post); }}>
                    {copy.feed.editPost}
                  </button>
                )}
                {post.mine && onDelete && (
                  <button type="button" role="menuitem" className="is-danger"
                    onClick={() => { setMenuOpen(false); onDelete(post); }}>
                    {copy.feed.deletePost}
                  </button>
                )}
                {!post.mine && onHide && (
                  <button type="button" role="menuitem"
                    onClick={() => { setMenuOpen(false); onHide(post); }}>
                    {copy.feedTools.hidePost}
                  </button>
                )}
                {!post.mine && onNotInterested && (
                  <button type="button" role="menuitem"
                    onClick={() => { setMenuOpen(false); onNotInterested(post); }}>
                    {copy.feedTools.notInterested}
                  </button>
                )}
                {canModerate && onReport && (
                  <button type="button" role="menuitem"
                    onClick={() => { setMenuOpen(false); onReport({
                      targetType: 'post', targetId: post.id,
                      snapshot: { body: post.body, username: post.username, authorId: post.authorId },
                    }); }}>
                    {copy.safety.reportPost}
                  </button>
                )}
                {canModerate && onReport && (
                  <button type="button" role="menuitem"
                    onClick={() => { setMenuOpen(false); onReport({
                      targetType: 'profile', targetId: post.authorId,
                      snapshot: { username: post.username, displayName: post.displayName },
                    }); }}>
                    {copy.safety.reportProfile}
                  </button>
                )}
                {canModerate && onBlock && (
                  <button type="button" role="menuitem" className="is-danger"
                    onClick={() => { setMenuOpen(false); onBlock(post); }}>
                    {copy.safety.block}
                  </button>
                )}
              </span>
            )}
          </span>
        )}
      </header>
      {post.imageUrls.length > 0 && (
        <div className={post.imageUrls.length > 1 ? 'feed-gallery is-multi' : 'feed-gallery'}>
          {post.imageUrls.map((url, index) => (
            <LazyImage key={`${url}-${index}`} className="feed-photo" src={url} alt=""
              priority={Boolean(imagePriority && index === 0)}
              onClick={onOpenMedia
                ? () => onOpenMedia(post, index)
                : onOpen ? () => onOpen(post) : undefined} />
          ))}
          {post.imageUrls.length > 1 && (
            <span className="feed-gallery-count">{post.imageUrls.length}</span>
          )}
        </div>
      )}
      <p className="feed-body" onClick={onOpen ? () => onOpen(post) : undefined}>
        {segmentBody(post.body).map((segment, index) => {
          if (segment.kind === 'hashtag' && onOpenHashtag) {
            return (
              <button key={index} type="button" className="feed-body-link"
                onClick={(event) => {
                  event.stopPropagation(); onOpenHashtag(segment.tag);
                }}>
                {segment.text}
              </button>
            );
          }
          if (segment.kind === 'mention' && onOpenMention) {
            return (
              <button key={index} type="button" className="feed-body-link"
                onClick={(event) => {
                  event.stopPropagation(); onOpenMention(segment.username);
                }}>
                {segment.text}
              </button>
            );
          }
          return <Fragment key={index}>{segment.text}</Fragment>;
        })}
      </p>
      {post.locationTag && (
        <p className="feed-location-tag">📍 {post.locationTag}</p>
      )}
      {post.topics.length > 0 && (
        <ul className="feed-topics">{post.topics.map((t) => <li key={t}>{topicLabel(t)}</li>)}</ul>
      )}
      <footer className="feed-meta">
        <button
          type="button"
          className={post.likedByMe ? 'feed-like is-liked' : 'feed-like'}
          aria-pressed={post.likedByMe}
          aria-label={post.topics.some(isKnowhowTopic)
            ? copy.direction169.helped : copy.feed.likes}
          onClick={() => onToggleLike(post)}
        >
          {post.likedByMe ? '♥' : '♡'} {post.likeCount}
          {post.topics.some(isKnowhowTopic) && (
            <> · {copy.direction169.helped}</>
          )}
        </button>
        <button type="button" className="feed-like" aria-label={copy.feed.comments}
          onClick={onOpen ? () => onOpen(post) : undefined}>
          💬 {post.commentCount}
        </button>
        {!post.sample && onShare && (
          <button type="button" className="feed-like" aria-label={copy.feed.sharePost}
            onClick={() => onShare(post)}>
            ↗
          </button>
        )}
        {!post.sample && onToggleSave && (
          <button type="button"
            className={post.savedByMe ? 'feed-like feed-save is-saved' : 'feed-like feed-save'}
            aria-pressed={post.savedByMe}
            aria-label={post.savedByMe ? copy.feed.unsavePost : copy.feed.savePost}
            onClick={() => onToggleSave(post)}>
            {post.savedByMe ? '🔖' : '🏷️'}
          </button>
        )}
      </footer>
    </article>
  );
}

function guardMessage(copy: any, error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message === 'profile-missing') return copy.feed.profileMissing;
  if (message === 'personal-data' || message.includes('personal data')) return copy.feed.personalDataError;
  if (message === 'rate-limited' || message.includes('rate limit')) return copy.feed.rateLimitError;
  if (message.includes('suspended')) return copy.feed.suspendedError;
  return fallback;
}

/**
 * Full-screen photo viewer: swipe or arrow buttons/keys to move,
 * Escape or the close button to leave, focus trapped while open.
 * Pinch zoom stays with the browser (no maximum-scale anywhere).
 */
function MediaViewer({ images, index, copy, onStep, onClose }: {
  images: string[];
  index: number;
  copy: ReturnType<typeof useLocale>['copy'];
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
  if (images.length === 0) return null;
  const current = Math.min(index, images.length - 1);
  return (
    <div className="media-viewer-backdrop" role="presentation" onClick={onClose}>
      <section className="media-viewer" ref={dialogRef} role="dialog" aria-modal="true"
        aria-label={copy.feedTools.viewerLabel} tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => { touchStartX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={(event) => {
          const start = touchStartX.current;
          touchStartX.current = null;
          if (start === null) return;
          const delta = swipeDelta(start, event.changedTouches[0]?.clientX ?? start);
          if (delta !== 0) onStep(delta);
        }}>
        <img className="media-viewer-image" src={images[current]} alt=""
          draggable={false} decoding="async" />
        <button type="button" className="media-viewer-close"
          aria-label={copy.feedTools.viewerClose} onClick={onClose}>
          ×
        </button>
        {images.length > 1 && (
          <>
            <button type="button" className="media-viewer-nav is-prev"
              aria-label={copy.feedTools.viewerPrev} onClick={() => onStep(-1)}>
              ‹
            </button>
            <button type="button" className="media-viewer-nav is-next"
              aria-label={copy.feedTools.viewerNext} onClick={() => onStep(1)}>
              ›
            </button>
            <span className="media-viewer-count" aria-live="polite">
              {copy.feedTools.viewerCount
                .replace('{current}', String(current + 1))
                .replace('{total}', String(images.length))}
            </span>
          </>
        )}
      </section>
    </div>
  );
}

export function FeedScreen({ onLogout }: { onLogout: () => void }) {
  const { copy, locale } = useLocale();
  const [tab, setTab] = useState<Tab | 'notifications' | 'messages'>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bentoTab, setBentoTab] = useState('help');
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [messageTarget, setMessageTarget] = useState<MessageTarget | null>(null);
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  // Batch unit 11: feed refresh / new-post badge. A quiet poll
  // fetches the feed without touching what is on screen; new
  // posts from other members wait behind a badge until tapped.
  const [pendingFeed, setPendingFeed] = useState<FeedPost[] | null>(null);
  const [newPostCount, setNewPostCount] = useState(0);
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const [feedRefreshError, setFeedRefreshError] = useState(false);
  const [sponsoredIds, setSponsoredIds] = useState<Set<string>>(new Set());
  const [isSample, setIsSample] = useState(false);
  const [failed, setFailed] = useState(false);
  const [topic, setTopic] = useState<string>('all');
  const [likeError, setLikeError] = useState(false);
  const pendingLikes = useRef(new Set<string>());

  const [composing, setComposing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftTopics, setDraftTopics] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [publishing, setPublishing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const [draftPhotos, setDraftPhotos] = useState<
    { blob: Blob; previewUrl: string; edit: PhotoEdit }[]>([]);
  const [locationTag, setLocationTag] = useState('');
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSavedNote, setDraftSavedNote] = useState(false);
  const [scheduledPosts, setScheduledPosts] = useState<FeedPost[]>([]);
  const [scheduledBusyId, setScheduledBusyId] = useState<string | null>(null);
  const [exploreQuery, setExploreQuery] = useState('');
  const [exploreNonce, setExploreNonce] = useState(0);
  const draftLoadedRef = useRef(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [draftVideo, setDraftVideo] = useState<{ file: File; previewUrl: string } | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comments, setComments] = useState<PostComment[] | null>(null);
  const [commentsFailed, setCommentsFailed] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentSort, setCommentSort] = useState<CommentSortMode>('oldest');
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [safetyNote, setSafetyNote] = useState<string | null>(null);
  const [safetyError, setSafetyError] = useState<string | null>(null);
  const [scope, setScope] = useState<FeedScope>('all');
  const [feedSort, setFeedSort] = useState<FeedSort>(() => {
    try { return parseFeedSort(localStorage.getItem(FEED_SORT_KEY)); }
    catch { return 'latest'; }
  });
  const [feedback, setFeedback] = useState<FeedFeedback>(() => {
    try { return parseFeedFeedback(localStorage.getItem(FEED_FEEDBACK_KEY)); }
    catch { return parseFeedFeedback(null); }
  });
  const [lastHidden, setLastHidden] = useState<FeedPost | null>(null);
  const [viewer, setViewer] = useState<{ postId: string; index: number } | null>(null);
  // Incremental rendering: only the first page of cards (and their
  // images) enters the DOM; scrolling near the end adds the next.
  const [visibleCount, setVisibleCount] = useState(() => initialVisibleCount(Number.MAX_SAFE_INTEGER));
  const feedSentinelRef = useRef<HTMLDivElement | null>(null);
  const slowConnection = isSlowConnection(currentConnection());
  const [memberId, setMemberId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<FeedPost | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FeedPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedNote, setFeedNote] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const pendingSaves = useRef(new Set<string>());
  const [followingStale, setFollowingStale] = useState(false);
  const [meetupFocusId, setMeetupFocusId] = useState<string | null>(null);
  const [challengeFocusId, setChallengeFocusId] = useState<string | null>(null);
  const [communitySub, setCommunitySub] = useState<CommunitySub>(() => {
    try { return parseCommunitySub(localStorage.getItem(COMMUNITY_SUB_KEY)); }
    catch { return 'overview'; }
  });
  // Batch unit 45: community overview order, device only.
  const [overviewSort, setOverviewSort] = useState<OverviewSortMode>(() => {
    try { return parseOverviewSort(localStorage.getItem(OVERVIEW_SORT_KEY)); }
    catch { return 'recommended'; }
  });
  const updateOverviewSort = (mode: OverviewSortMode) => {
    setOverviewSort(mode);
    try { localStorage.setItem(OVERVIEW_SORT_KEY, mode); }
    catch { /* private mode: order lasts for this session */ }
  };
  const overviewOrder = overviewSectionOrder(overviewSort);
  const [createOpen, setCreateOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutsDialogRef = useRef<HTMLElement>(null);
  useFocusTrap(shortcutsDialogRef, shortcutsOpen, () => setShortcutsOpen(false));
  const deleteDialogRef = useRef<HTMLDivElement>(null);
  const createSheetRef = useRef<HTMLElement>(null);
  useFocusTrap(deleteDialogRef, Boolean(deleteTarget), () => setDeleteTarget(null));
  useFocusTrap(createSheetRef, createOpen, () => setCreateOpen(false));
  const [meetupCreateNonce, setMeetupCreateNonce] = useState(0);
  const [challengeCreateNonce, setChallengeCreateNonce] = useState(0);
  const [groupCreateNonce, setGroupCreateNonce] = useState(0);
  const [groupFocusId, setGroupFocusId] = useState<string | null>(null);
  const [homeInterests, setHomeInterests] = useState<string[] | null>(null);
  const [homeCity, setHomeCity] = useState('');
  const [homeMeetups, setHomeMeetups] = useState<Meetup[] | null>(null);
  const [homeMeetupsSample, setHomeMeetupsSample] = useState(false);
  const [homeChallenges, setHomeChallenges] = useState<Challenge[] | null>(null);
  const [communityGroups, setCommunityGroups] = useState<Group[] | null>(null);
  const [homeLayout, setHomeLayout] = useState<HomeLayout>(() => {
    try { return parseHomeLayout(localStorage.getItem(HOME_LAYOUT_KEY)); }
    catch { return DEFAULT_HOME_LAYOUT; }
  });
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const updateHomeLayout = (next: HomeLayout) => {
    setHomeLayout(next);
    try { localStorage.setItem(HOME_LAYOUT_KEY, serializeHomeLayout(next)); }
    catch { /* private mode: layout lasts for this session */ }
  };
  // Batch 28 keyboard shortcuts: single keys outside text entry,
  // suppressed while any dialog owns the keyboard.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const dialogOpen = createOpen || shortcutsOpen || customizeOpen
        || Boolean(document.querySelector('[aria-modal="true"]'));
      const action = matchShortcut(event, {
        editable: isEditableTarget(event.target), dialogOpen,
      });
      if (!action) return;
      event.preventDefault();
      const go = (next: Tab | 'notifications' | 'messages') => {
        setTab(next); setComposing(false); setSelectedId(null); setMemberId(null);
      };
      if (action === 'home') go('home');
      else if (action === 'explore') go('explore');
      else if (action === 'search') {
        go('explore');
        // Focus after the explore tab renders its search box.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          document.querySelector<HTMLInputElement>('.explore-search input')?.focus();
        }));
      }
      else if (action === 'create') setCreateOpen(true);
      else if (action === 'community') go('community');
      else if (action === 'profile') go('profile');
      else if (action === 'notifications') go('notifications');
      else if (action === 'messages') go('messages');
      else if (action === 'help') setShortcutsOpen(true);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [createOpen, shortcutsOpen, customizeOpen]);

  const [myProfile, setMyProfile] = useState<MyProfile | null>(null);
  const [firstActivity, setFirstActivity] = useState<FirstActivityState | null>(null);
  const [onboardingDoneLocally, setOnboardingDoneLocally] = useState(false);
  const [onboardingRedo, setOnboardingRedo] = useState(false);
  const [nudgeDismissedAt, setNudgeDismissedAt] = useState<string | null>(null);
  const applyComposeDraft = useCallback((draft: ComposeDraft) => {
    setDraft(draft.body);
    setDraftTopics(draft.topics.slice(0, 3));
    setVisibility(draft.visibility);
    setLocationTag(draft.locationTag);
    setScheduledLocal(draft.scheduledLocal);
  }, []);

  const startWriting = () => {
    setEditingPost(null);
    setComposeError(null);
    setComposing(true); setSelectedId(null); setMemberId(null);
    // Restore the autosaved draft (device copy merged with the
    // server copy once the compose migration is applied). Photos
    // are never in the draft, so the restored note says so.
    let deviceDraft: ComposeDraft | null = null;
    try {
      deviceDraft = parseComposeDraft(localStorage.getItem(COMPOSE_DRAFT_KEY));
    } catch { /* private mode */ }
    if (deviceDraft) {
      applyComposeDraft(deviceDraft);
      setDraftRestored(true);
    }
    draftLoadedRef.current = true;
    void getServerComposeDraft().then((serverDraft) => {
      const winner = mergeComposeDrafts(deviceDraft, serverDraft);
      if (winner && winner !== deviceDraft) {
        applyComposeDraft(winner);
        setDraftRestored(true);
      }
    }).catch(() => undefined);
    void getMyScheduledPosts().then(setScheduledPosts).catch(() => undefined);
  };

  const clearComposeDraft = useCallback(() => {
    try { localStorage.removeItem(COMPOSE_DRAFT_KEY); } catch { /* ignore */ }
    void clearServerComposeDraft();
    setDraftRestored(false);
    setDraftSavedNote(false);
  }, []);

  // Autosave the in-progress post (text fields only) on this device,
  // and best-effort to the server copy. Editing an existing post
  // never overwrites the new-post draft.
  useEffect(() => {
    if (!composing || editingPost || !draftLoadedRef.current) return;
    const snapshot: ComposeDraft = {
      body: draft, topics: draftTopics, visibility,
      locationTag, scheduledLocal, savedAt: new Date().toISOString(),
    };
    const timer = window.setTimeout(() => {
      if (!isMeaningfulDraft(snapshot)) {
        try { localStorage.removeItem(COMPOSE_DRAFT_KEY); } catch { /* ignore */ }
        setDraftSavedNote(false);
        return;
      }
      try {
        localStorage.setItem(COMPOSE_DRAFT_KEY, serializeComposeDraft(snapshot));
        setDraftSavedNote(true);
      } catch { /* private mode: draft lasts for the session */ }
      void saveServerComposeDraft(snapshot);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [composing, editingPost, draft, draftTopics, visibility,
    locationTag, scheduledLocal]);

  const selectCommunitySub = useCallback((sub: CommunitySub) => {
    setCommunitySub(sub);
    // Device-only memory of the last subtab; never reported anywhere.
    try { localStorage.setItem(COMMUNITY_SUB_KEY, sub); }
    catch { /* private mode: lasts for this session */ }
  }, []);

  const goCommunity = useCallback((sub: CommunitySub) => {
    selectCommunitySub(sub); setTab('community');
    setComposing(false); setSelectedId(null); setMemberId(null); setCreateOpen(false);
  }, [selectCommunitySub]);

  // Home dashboard data: existing meetup/challenge/profile reads only,
  // no schema or admin change. Each section fails soft to its empty state.
  useEffect(() => {
    let cancelled = false;
    getMyProfile().then((profile) => {
      if (cancelled) return;
      setMyProfile(profile);
      setHomeInterests(profile.interests); setHomeCity(profile.city);
      // Pre-migration skip memory: timestamps may not persist yet.
      try {
        setOnboardingDoneLocally(
          localStorage.getItem(`moa-onboarding-done-${profile.id}`) === '1');
        setNudgeDismissedAt(localStorage.getItem(interestNudgeKey(profile.id)));
        // Local-first onboarding retry: picks saved on this device
        // after a server failure apply immediately and sync quietly.
        const pending = parsePendingOnboarding(
          localStorage.getItem(pendingOnboardingKey(profile.id)));
        if (pending) {
          setOnboardingDoneLocally(true);
          setHomeInterests(pending.interests); setHomeCity(pending.city);
          completeOnboarding(pending).then((saved) => {
            try { localStorage.removeItem(pendingOnboardingKey(profile.id)); } catch { /* ignore */ }
            if (!cancelled) {
              setMyProfile(saved);
              setHomeInterests(saved.interests); setHomeCity(saved.city);
            }
          }).catch(() => undefined); // keep pending for the next load
        }
      } catch { /* private mode: profile state still gates */ }
    }).catch(() => { if (!cancelled) setHomeInterests([]); });
    getFirstActivity().then((activity) => {
      if (!cancelled) setFirstActivity(activity);
    }).catch(() => undefined);
    getMeetups().then((result) => {
      if (cancelled) return;
      setHomeMeetups(result.meetups); setHomeMeetupsSample(result.sample);
    }).catch(() => { if (!cancelled) setHomeMeetups([]); });
    getChallenges().then((result) => {
      if (!cancelled) setHomeChallenges(result.challenges);
    }).catch(() => { if (!cancelled) setHomeChallenges([]); });
    getGroups().then((result) => {
      if (!cancelled) setCommunityGroups(result.groups);
    }).catch(() => { if (!cancelled) setCommunityGroups([]); });
    return () => { cancelled = true; };
  }, []);

  // Own visible activity (joined/hosted meetups and challenges, own
  // posts) weights recommendations below declared interests.
  const activityWeights = useMemo(() => activityTopicWeights([
    ...(homeMeetups ?? [])
      .filter((m) => !m.sample && (m.rsvpedByMe || m.mine))
      .map((m) => ({ topic: m.topic, weight: m.mine ? 2 : 1 })),
    ...(homeChallenges ?? [])
      .filter((c) => c.joined || c.mine)
      .map((c) => ({ topic: c.topic, weight: c.mine ? 2 : 1 })),
    ...(posts ?? [])
      .filter((post) => !post.sample && post.mine)
      .flatMap((post) => post.topics.map((topic) => ({ topic, weight: 1 }))),
  ]), [homeMeetups, homeChallenges, posts]);

  const recommendedMeetups = useMemo(
    () => recommendMeetups(
      homeMeetups ?? [], homeInterests ?? [], homeCity, 3, activityWeights),
    [homeMeetups, homeInterests, homeCity, activityWeights],
  );

  const popularChallenges = useMemo(
    () => rankChallenges(homeChallenges ?? [], homeInterests ?? [], 3, activityWeights),
    [homeChallenges, homeInterests, activityWeights],
  );

  const homeTodayPick = useMemo(
    () => todayPick(homeMeetups ?? [], homeChallenges ?? [],
      homeInterests ?? [], homeCity, new Date(), activityWeights),
    [homeMeetups, homeChallenges, homeInterests, homeCity, activityWeights],
  );
  const homeSchedule = useMemo(
    () => scheduleSummary(homeMeetups ?? [], homeChallenges ?? [],
      unreadNotifications, unreadMessages, new Date()),
    [homeMeetups, homeChallenges, unreadNotifications, unreadMessages],
  );
  // Batch unit 5 home widget: this week from already-loaded rows.
  const homeWeekly = useMemo(
    () => weeklyActivitySummary({
      posts: posts ?? [],
      meetups: homeMeetups ?? [],
      challenges: homeChallenges ?? [],
      groups: communityGroups ?? [],
    }),
    [posts, homeMeetups, homeChallenges, communityGroups],
  );

  const communityMyGroups = useMemo(
    () => myGroups(communityGroups ?? []), [communityGroups]);
  const communityMyMeetups = useMemo(
    () => myMeetups(homeMeetups ?? [], new Date()), [homeMeetups]);
  const communityPopular = useMemo(
    () => popularPosts(
      (posts ?? []).filter((post) => !isHidden(feedback, post.id)),
      new Date()),
    [posts, feedback],
  );
  const communityNewGroups = useMemo(
    () => newGroupRecommendations(
      communityGroups ?? [], homeInterests ?? [], new Date(), activityWeights),
    [communityGroups, homeInterests, activityWeights],
  );
  const subCounts = useMemo(() => communitySubCounts({
    meetups: homeMeetups,
    groups: communityGroups,
    joinedChallenges: homeChallenges
      ? homeChallenges.filter((c) => c.joined || c.mine).length
      : null,
    now: new Date(),
  }), [homeMeetups, communityGroups, homeChallenges]);

  const checklist = firstConnectionChecklist({
    hasInterests: (homeInterests?.length ?? 0) > 0,
    joinedMeetup: firstActivity?.joinedMeetup
      ?? (homeMeetups ?? []).some((m) => !m.sample && (m.rsvpedByMe || m.mine)),
    joinedGroup: firstActivity?.joinedGroup
      ?? (communityGroups ?? []).some((g) => !g.sample && (g.member || g.mine)),
    wrotePost: firstActivity?.wrotePost
      ?? (posts ?? []).some((post) => !post.sample && post.mine),
    joinedChallenge: firstActivity?.joinedChallenge
      ?? (homeChallenges ?? []).some((c) => c.joined || c.mine),
  });
  const checklistCounts = checklistProgress(checklist);
  // First picks: one real meetup/group/challenge per kind, only with
  // an interest/activity/area reason, until the checklist completes.
  const onboardingPicks = useMemo(
    () => (checklistComplete(checklist) ? [] : firstPicks({
      meetups: homeMeetups ?? [],
      groups: communityGroups ?? [],
      challenges: homeChallenges ?? [],
      interests: homeInterests ?? [],
      city: homeCity,
      activityWeights,
    })),
    // checklist identity changes each render; its done flags are the input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [homeMeetups, communityGroups, homeChallenges, homeInterests,
      homeCity, activityWeights, checklistCounts.done],
  );
  const nudge = myProfile && homeInterests !== null
    ? interestNudge({
      interestCount: homeInterests.length,
      connected: checklist.some((item) => item.done && item.id !== 'interests'),
      dismissedAt: nudgeDismissedAt,
      now: new Date(),
    })
    : null;
  const dismissNudge = () => {
    const now = new Date().toISOString();
    setNudgeDismissedAt(now);
    if (myProfile) {
      try { localStorage.setItem(interestNudgeKey(myProfile.id), now); }
      catch { /* private mode: dismissal lasts for this session */ }
    }
  };
  const showOnboarding = !!myProfile && !onboardingDoneLocally
    && needsOnboarding(myProfile);

  const selected = (posts ?? []).find((p) => p.id === selectedId) ?? null;

  const loadComments = useCallback(async (postId: string) => {
    setComments(null); setCommentsFailed(false);
    try {
      setComments(await getComments(postId));
    } catch {
      setCommentsFailed(true);
    }
  }, []);

  function openPost(post: FeedPost) {
    setSelectedId(post.id);
    setCommentDraft(''); setCommentError(null); setReplyTo(null);
    if (!post.sample) {
      void loadComments(post.id);
      // Recently viewed lives on this device only (batch unit 2).
      void recordRecentView({
        kind: 'post', id: post.id,
        title: post.body.slice(0, 120) || post.displayName,
        detail: `@${post.username}`,
      }).catch(() => undefined);
    } else setComments([]);
  }

  async function openPostById(postId: string) {
    const loaded = (posts ?? []).find((post) => post.id === postId);
    if (loaded) {
      openExplorePost(loaded);
      return;
    }
    try {
      const post = await getPostById(postId);
      if (post) openExplorePost(post);
      else setFeedNote(copy.batchTools.loadError);
    } catch {
      setFeedNote(copy.batchTools.loadError);
    }
  }

  function openRecent(item: RecentItem) {
    if (item.kind === 'post') void openPostById(item.id);
    else if (item.kind === 'meetup') {
      setMeetupFocusId(item.id); goCommunity('meetups');
    } else {
      setGroupFocusId(item.id); goCommunity('groups');
    }
  }

  function openActivity(item: ActivityItem) {
    if (item.kind === 'post') void openPostById(item.id);
    else if (item.kind === 'meetup') {
      setMeetupFocusId(item.id); goCommunity('meetups');
    } else if (item.kind === 'group') {
      setGroupFocusId(item.id); goCommunity('groups');
    } else {
      setChallengeFocusId(item.id); goCommunity('challenges');
    }
  }

  function adjustCommentCount(postId: string, delta: number) {
    setPosts((prev) => (prev ?? []).map((p) => (
      p.id === postId ? { ...p, commentCount: Math.max(0, p.commentCount + delta) } : p
    )));
  }

  async function handleAddComment() {
    if (!selected || selected.sample || !commentDraft.trim() || commentBusy) return;
    setCommentBusy(true); setCommentError(null);
    try {
      await addComment(selected.id, commentDraft, replyTo?.id ?? null);
      setCommentDraft(''); setReplyTo(null);
      adjustCommentCount(selected.id, 1);
      await loadComments(selected.id);
    } catch (error) {
      setCommentError(guardMessage(copy, error, copy.feed.commentError));
    } finally {
      setCommentBusy(false);
    }
  }

  async function handleDeleteComment(comment: PostComment) {
    if (!selected || commentBusy) return;
    setCommentBusy(true); setCommentError(null);
    try {
      await deleteComment(comment.id);
      // Deleting a top-level comment cascades to its replies in the DB.
      const removed = 1 + comment.replies.length;
      setComments((prev) => (prev ?? [])
        .filter((c) => c.id !== comment.id)
        .map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== comment.id) })));
      adjustCommentCount(selected.id, -removed);
    } catch {
      setCommentError(copy.feed.commentDeleteError);
    } finally {
      setCommentBusy(false);
    }
  }

  // Batch unit 38: scheduled-post management from the composer.
  async function handlePublishScheduledNow(post: FeedPost) {
    if (scheduledBusyId) return;
    setScheduledBusyId(post.id); setComposeError(null);
    try {
      await publishScheduledPostNow(post.id);
      setScheduledPosts((prev) => prev.filter((item) => item.id !== post.id));
      setFeedNote(copy.batch38Tools.publishedNow);
      void refreshFeed('apply');
    } catch {
      setComposeError(copy.batch38Tools.manageError);
    } finally {
      setScheduledBusyId(null);
    }
  }

  async function handleRescheduleScheduled(
    post: FeedPost, scheduledAt: string,
  ) {
    if (scheduledBusyId) return;
    setScheduledBusyId(post.id); setComposeError(null);
    try {
      await rescheduleScheduledPost(post.id, scheduledAt);
      setScheduledPosts((prev) => prev.map((item) => (
        item.id === post.id ? { ...item, scheduledAt } : item
      )));
      setFeedNote(copy.batch38Tools.rescheduled);
    } catch {
      setComposeError(copy.batch38Tools.manageError);
    } finally {
      setScheduledBusyId(null);
    }
  }

  async function handleCancelScheduled(post: FeedPost) {
    if (scheduledBusyId) return;
    setScheduledBusyId(post.id); setComposeError(null);
    try {
      await deletePost(post.id);
      setScheduledPosts((prev) => prev.filter((item) => item.id !== post.id));
      setFeedNote(copy.composeTools.scheduledCancelled);
    } catch {
      setComposeError(copy.feed.deleteError);
    } finally {
      setScheduledBusyId(null);
    }
  }

  async function handleBlockAuthor(authorId: string) {
    setSafetyNote(null); setSafetyError(null);
    try {
      await blockMember(authorId);
      setPosts((prev) => (prev ?? []).filter((p) => p.authorId !== authorId));
      setComments((prev) => (prev ?? []).filter((c) => c.authorId !== authorId));
      setSelectedId((prev) => {
        const current = (posts ?? []).find((p) => p.id === prev);
        return current && current.authorId === authorId ? null : prev;
      });
      setSafetyNote(copy.safety.blockDone);
    } catch {
      setSafetyError(copy.safety.blockError);
    }
  }

  const load = useCallback(async (nextScope: FeedScope) => {
    setPosts(null); setFailed(false);
    setPendingFeed(null); setNewPostCount(0); setFeedRefreshError(false);
    try {
      const result = nextScope === 'following'
        ? await getHomeFeed(await getMyFollowingIds())
        : await getHomeFeed();
      setPosts(result.posts); setIsSample(result.sample);
      // Sponsored disclosure labels; empty until the monetization
      // migration is applied and an admin approves a request.
      void getSponsoredPostIds(result.posts.filter((p) => !p.sample).map((p) => p.id))
        .then(setSponsoredIds).catch(() => undefined);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load('all'); }, [load]);

  // Batch unit 11: refresh without blanking the feed. In badge
  // mode the fetched list waits behind the new-post badge; in
  // apply mode (manual refresh / badge tap) it replaces the list.
  const refreshFeed = useCallback(async (mode: 'badge' | 'apply') => {
    if (feedRefreshing) return;
    setFeedRefreshing(true);
    try {
      const result = scope === 'following'
        ? await getHomeFeed(await getMyFollowingIds())
        : await getHomeFeed();
      if (result.sample) {
        // Sample fallback means the real feed is unreachable;
        // never badge or swap in sample rows over real posts.
        if (mode === 'apply' && !isSample) setFeedRefreshError(true);
        return;
      }
      setFeedRefreshError(false);
      if (mode === 'apply') {
        setPosts(result.posts); setIsSample(false);
        setPendingFeed(null); setNewPostCount(0);
        void getSponsoredPostIds(result.posts.map((p) => p.id))
          .then(setSponsoredIds).catch(() => undefined);
      } else {
        const diff = diffNewFeedPosts(posts ?? [], result.posts);
        if (diff.count > 0) {
          setPendingFeed(result.posts);
          setNewPostCount(diff.count);
        }
      }
    } catch {
      if (mode === 'apply') setFeedRefreshError(true);
    } finally {
      setFeedRefreshing(false);
    }
  }, [feedRefreshing, scope, posts, isSample]);

  // Quiet new-post check while the community feed is on screen.
  useEffect(() => {
    if (tab !== 'community' || communitySub !== 'feed'
      || !posts || isSample) return;
    const timer = window.setInterval(() => {
      void refreshFeed('badge');
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [tab, communitySub, posts, isSample, refreshFeed]);

  function showPendingFeed() {
    if (!pendingFeed) return;
    setPosts(pendingFeed); setIsSample(false);
    setPendingFeed(null); setNewPostCount(0);
    void getSponsoredPostIds(pendingFeed.map((p) => p.id))
      .then(setSponsoredIds).catch(() => undefined);
    window.scrollTo({ top: 0, behavior: preferredScrollBehavior() });
  }

  // Device feedback applies immediately; the server copy (once the
  // feed migration is applied) merges in for other devices.
  useEffect(() => {
    let cancelled = false;
    getServerFeedFeedback().then((server) => {
      if (cancelled || !server) return;
      setFeedback((prev) => mergeFeedFeedback(prev, server));
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(FEED_FEEDBACK_KEY, JSON.stringify(feedback)); }
    catch { /* private mode: feedback lasts for the session */ }
  }, [feedback]);

  function handleFeedSort(next: FeedSort) {
    setFeedSort(next);
    try { localStorage.setItem(FEED_SORT_KEY, next); } catch { /* ignore */ }
  }

  function handleHidePost(post: FeedPost) {
    setFeedback((prev) => hidePost(prev, post.id));
    setLastHidden(post);
    if (selectedId === post.id) setSelectedId(null);
    if (!post.sample) void recordFeedFeedback(post, 'hide');
  }

  function handleNotInterested(post: FeedPost) {
    setFeedback((prev) => applyNotInterested(prev, post));
    setLastHidden(post);
    if (selectedId === post.id) setSelectedId(null);
    if (!post.sample) void recordFeedFeedback(post, 'not_interested');
  }

  function handleUndoHide() {
    if (!lastHidden) return;
    setFeedback((prev) => unhidePost(prev, lastHidden.id));
    if (!lastHidden.sample) void clearFeedFeedback(lastHidden.id);
    setLastHidden(null);
  }

  async function handleTogglePin(post: FeedPost) {
    const next = !post.pinned;
    const apply = (pinned: boolean) => setPosts((prev) => (prev ?? []).map(
      (item) => (item.id === post.id ? { ...item, pinned } : item)));
    apply(next);
    try {
      await togglePin(post.id, post.pinned);
      setFeedNote(next ? copy.feedTools.pinnedDone : copy.feedTools.unpinnedDone);
    } catch (error) {
      apply(post.pinned);
      const message = error instanceof Error ? error.message : '';
      setSafetyError(message === 'pin-limit'
        ? copy.feedTools.pinLimit
        : message === 'pin-unavailable'
          ? copy.feedTools.pinUnavailable
          : copy.feedTools.pinError);
    }
  }

  const openMedia = useCallback((post: FeedPost, index: number) => {
    setViewer({ postId: post.id, index });
  }, []);
  const stepViewer = useCallback((delta: number) => {
    setViewer((prev) => {
      if (!prev) return prev;
      const post = (posts ?? []).find((item) => item.id === prev.postId);
      const total = post?.imageUrls.length ?? 0;
      return { ...prev, index: viewerStep(prev.index, total, delta) };
    });
  }, [posts]);

  function handleScope(nextScope: FeedScope) {
    if (nextScope === scope) return;
    setScope(nextScope);
    void load(nextScope);
  }

  function openExplorePost(post: FeedPost) {
    setPosts((prev) => ((prev ?? []).some((p) => p.id === post.id)
      ? prev : [post, ...(prev ?? [])]));
    goCommunity('feed');
    openPost(post);
  }

  function openAuthor(authorId: string, mine: boolean) {
    if (!authorId) return;
    if (mine) {
      setMemberId(null); setSelectedId(null); setComposing(false); setTab('profile');
      return;
    }
    setMemberId(authorId);
  }

  function openHashtag(tag: string) {
    setExploreQuery(`#${tag}`);
    setExploreNonce((n) => n + 1);
    setComposing(false); setSelectedId(null); setMemberId(null);
    setTab('explore');
  }

  function openMention(username: string) {
    setExploreQuery(username);
    setExploreNonce((n) => n + 1);
    setComposing(false); setSelectedId(null); setMemberId(null);
    setTab('explore');
  }

  function closeMember() {
    setMemberId(null);
    // Follow/block changes made on the member profile apply to the
    // following feed once we return to it.
    if (followingStale && scope === 'following') void load('following');
    setFollowingStale(false);
  }

  function handleMemberBlocked(blockedId: string) {
    setPosts((prev) => (prev ?? []).filter((p) => p.authorId !== blockedId));
    setComments((prev) => (prev ?? []).filter((c) => c.authorId !== blockedId));
    setSafetyNote(copy.safety.blockDone);
    setFollowingStale(true);
  }

  const topics = useMemo(() => {
    const set = new Set<string>();
    (posts ?? []).forEach((p) => p.topics.forEach((t) => set.add(t)));
    return [...set];
  }, [posts]);

  const visible = useMemo(
    () => sortFeedPosts(
      (posts ?? []).filter((p) => !isHidden(feedback, p.id)
        && (topic === 'all' || p.topics.includes(topic))),
      feedSort,
      { interests: homeInterests ?? [], activityWeights, feedback },
    ),
    [posts, topic, feedback, feedSort, homeInterests, activityWeights],
  );
  const homeNews = useMemo(
    () => sortFeedPosts(
      (posts ?? []).filter((p) => !isHidden(feedback, p.id)),
      feedSort,
      { interests: homeInterests ?? [], activityWeights, feedback },
    ).slice(0, 3),
    [posts, feedback, feedSort, homeInterests, activityWeights],
  );
  const windowedVisible = visible.slice(0, visibleCount);

  useEffect(() => {
    setVisibleCount(initialVisibleCount(Number.MAX_SAFE_INTEGER));
  }, [topic, scope, feedSort]);

  useEffect(() => {
    const sentinel = feedSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((current) => nextVisibleCount(current, visible.length));
      }
    }, { rootMargin: '600px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [visible.length, tab, communitySub]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  const reasonLabel = (reasons: RecommendationReason[]) => reasons.map((reason) => (
    reason.kind === 'interest'
      ? copy.home.reasonInterest.replace('{topic}', topicLabel(reason.topic))
      : reason.kind === 'activity'
        ? copy.home.reasonActivity.replace('{topic}', topicLabel(reason.topic))
        : copy.home.reasonSameArea.replace('{city}', reason.city)
  )).join(' · ');

  const newGroupReasonLabel = (reasons: NewGroupReason[]) => reasons.map((reason) => (
    reason === 'interest' ? copy.communityTools.reasonInterest
      : reason === 'activity' ? copy.communityTools.reasonActivity
      : reason === 'upcoming' ? copy.communityTools.reasonUpcoming
      : copy.communityTools.reasonNew
  )).join(' · ');

  const refreshUnread = useCallback(async () => {
    try {
      setUnreadNotifications(await getUnreadNotificationCount());
    } catch {
      // Badge is best-effort; keep the last known count.
    }
    setUnreadMessages(await getUnreadMessageCount());
  }, []);

  // Invite link captured before signup: record the referral (and join
  // the invited community under its join policy) once signed in.
  useEffect(() => {
    let cancelled = false;
    claimPendingInvite()
      .then((result) => {
        if (cancelled) return;
        if (result.joinStatus === 'active') setFeedNote(copy.social.inviteCommunityJoined);
        else if (result.joinStatus === 'pending') setFeedNote(copy.social.inviteCommunityPending);
        else if (result.claimed) setFeedNote(copy.social.inviteJoined);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
    // copy only picks the note language; claiming must run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { void refreshUnread(); }, [refreshUnread, tab]);

  async function openNotification(notification: AppNotification) {
    // Batch unit 4: one resolver decides the exact destination, so
    // group approvals open the group (not the meetup list) and a
    // gone post falls back to the actor instead of a dead tap.
    const target = notificationTarget(notification);
    const reset = () => {
      setSelectedId(null); setComposing(false); setMemberId(null);
    };
    switch (target.kind) {
      case 'member':
        reset(); setMemberId(target.id);
        return;
      case 'meetup':
        reset(); setMeetupFocusId(target.id); goCommunity('meetups');
        return;
      case 'group':
        reset(); setGroupFocusId(target.id); goCommunity('groups');
        return;
      case 'challenge':
        reset(); setChallengeFocusId(target.id); goCommunity('challenges');
        return;
      case 'meetups':
        reset(); goCommunity('meetups');
        return;
      case 'groups':
        reset(); goCommunity('groups');
        return;
      case 'challenges':
        reset(); goCommunity('challenges');
        return;
      case 'post': {
        const existing = (posts ?? []).find((post) => post.id === target.id);
        const post = existing ?? await getNotificationPost(target.id!);
        if (post) {
          if (!existing) setPosts((prev) => [post, ...(prev ?? [])]);
          setComposing(false); setMemberId(null); goCommunity('feed');
          openPost(post);
          return;
        }
        // Post is gone or no longer visible: land on the actor
        // when we know them, and say why either way.
        setFeedNote(copy.batch4Tools.targetGone);
        if (notification.actorId) {
          reset(); setMemberId(notification.actorId);
        }
        return;
      }
      default:
        setFeedNote(copy.batch4Tools.targetGone);
    }
  }

  // Shared profile link (?member=<username>, also the QR code):
  // open that member once, then clean the parameter so a refresh
  // or back navigation does not reopen it.
  const memberParamHandled = useRef(false);
  useEffect(() => {
    if (memberParamHandled.current) return;
    memberParamHandled.current = true;
    const username = parseMemberParam(window.location.search);
    if (!username) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('member');
    window.history.replaceState(null, '', url.toString());
    let cancelled = false;
    findMemberIdByUsername(username)
      .then((id) => {
        if (cancelled) return;
        if (id) {
          setSelectedId(null); setComposing(false); setMemberId(id);
        } else {
          setFeedNote(copy.batch4Tools.targetGone);
        }
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
    // Runs once on entry; copy only picks the note language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyLike(postId: string, liked: boolean) {
    setPosts((prev) => (prev ?? []).map((p) => (
      p.id === postId
        ? { ...p, likedByMe: liked, likeCount: Math.max(0, p.likeCount + (liked ? 1 : -1)) }
        : p
    )));
  }

  async function handleToggleLike(post: FeedPost) {
    if (pendingLikes.current.has(post.id)) return;
    const next = !post.likedByMe;
    setLikeError(false);
    applyLike(post.id, next);
    if (post.sample) return;
    pendingLikes.current.add(post.id);
    try {
      await toggleLike(post.id, post.likedByMe);
    } catch {
      applyLike(post.id, post.likedByMe);
      setLikeError(true);
    } finally {
      pendingLikes.current.delete(post.id);
    }
  }

  function startEditPost(post: FeedPost) {
    setEditingPost(post);
    setDraft(post.body);
    setDraftTopics(post.topics.slice(0, 3));
    setVisibility(post.visibility);
    setLocationTag(post.locationTag ?? '');
    setScheduledLocal('');
    setDraftRestored(false);
    setComposeError(null);
    setSelectedId(null); setMemberId(null);
    setComposing(true);
  }

  function cancelCompose() {
    // Leaving the composer keeps the autosaved draft (Instagram
    // behavior); only publish or Discard clears it.
    setComposing(false);
    setEditingPost(null);
    setDraft(''); setDraftTopics([]); setVisibility('public');
    setLocationTag(''); setScheduledLocal('');
    setDraftRestored(false); setDraftSavedNote(false);
    clearDraftPhotos(); clearDraftVideo();
  }

  function discardComposeDraft() {
    clearComposeDraft();
    setDraft(''); setDraftTopics([]); setVisibility('public');
    setLocationTag(''); setScheduledLocal('');
    clearDraftPhotos(); clearDraftVideo();
  }

  async function handleDeletePost() {
    if (!deleteTarget || deleting) return;
    setDeleting(true); setSafetyError(null);
    try {
      await deletePost(deleteTarget.id);
      setPosts((prev) => (prev ?? []).filter((post) => post.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) setSelectedId(null);
      setDeleteTarget(null);
      setFeedNote(copy.feed.postDeleted);
    } catch {
      setSafetyError(copy.feed.deleteError);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleToggleSave(post: FeedPost) {
    if (pendingSaves.current.has(post.id)) return;
    const next = !post.savedByMe;
    const apply = (saved: boolean) => setPosts((prev) => (prev ?? []).map((item) => (
      item.id === post.id ? { ...item, savedByMe: saved } : item
    )));
    apply(next);
    pendingSaves.current.add(post.id);
    try {
      await toggleSave(post.id, post.savedByMe);
      if (next) setFeedNote(copy.feed.savedPost);
    } catch {
      apply(post.savedByMe);
      setSafetyError(copy.feed.saveError);
    } finally {
      pendingSaves.current.delete(post.id);
    }
  }

  async function handleShare(post: FeedPost) {
    // No per-post route yet, so share the app link with the post text.
    // Reposting is out of scope for this unit.
    const url = `${window.location.origin}${window.location.pathname}`;
    const text = post.body.slice(0, 120);
    try {
      if (navigator.share) {
        await navigator.share({ title: copy.brand, text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setFeedNote(copy.feed.shareCopied);
    } catch (error) {
      // Dismissing the share sheet is not an error.
      if (error instanceof Error && error.name === 'AbortError') return;
      setSafetyError(copy.feed.shareError);
    }
  }

  function toggleDraftTopic(t: string) {
    setDraftTopics((prev) => (
      prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 3 ? prev : [...prev, t]
    ));
  }

  async function handlePickPhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setComposeError(null);
    const picked = [...files];
    if (draftPhotos.length + picked.length > MAX_POST_PHOTOS) {
      setComposeError(copy.feed.photoTooMany);
      return;
    }
    setPhotoBusy(true);
    try {
      const compressed: { blob: Blob; previewUrl: string; edit: PhotoEdit }[] = [];
      for (const file of picked) {
        if (!file.type.startsWith('image/')) throw new Error('photo-not-image');
        if (file.size > MAX_PHOTO_BYTES) throw new Error('photo-too-large');
        const blob = await compressPhoto(file);
        compressed.push({ blob, previewUrl: URL.createObjectURL(blob), edit: DEFAULT_PHOTO_EDIT });
      }
      setDraftPhotos((prev) => [...prev, ...compressed]);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setComposeError(
        message === 'photo-not-image' ? copy.feed.photoNotImage
          : message === 'photo-too-large' ? copy.feed.photoTooLarge
            : copy.feed.photoProcessError,
      );
    } finally {
      setPhotoBusy(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  }

  function removeDraftPhoto(index: number) {
    setDraftPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function updateDraftPhotoEdit(index: number, edit: PhotoEdit) {
    setDraftPhotos((prev) => prev.map((photo, i) => (
      i === index ? { ...photo, edit } : photo)));
  }

  async function handlePickVideo(files: FileList | null) {
    const file = files?.[0];
    if (videoInputRef.current) videoInputRef.current.value = '';
    if (!file) return;
    setComposeError(null);
    const invalid = validateVideoFile(file);
    if (invalid) {
      setComposeError(invalid === 'video-too-large' ? copy.shorts.videoTooLarge : copy.shorts.videoType);
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    try {
      const duration = await new Promise<number>((resolve, reject) => {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => resolve(probe.duration);
        probe.onerror = () => reject(new Error('video-metadata'));
        probe.src = previewUrl;
      });
      if (!Number.isFinite(duration) || duration > MAX_VIDEO_SECONDS) {
        URL.revokeObjectURL(previewUrl);
        setComposeError(copy.shorts.videoTooLong);
        return;
      }
    } catch {
      URL.revokeObjectURL(previewUrl);
      setComposeError(copy.shorts.videoType);
      return;
    }
    setDraftVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return { file, previewUrl };
    });
  }

  function clearDraftVideo() {
    setDraftVideo((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }

  function clearDraftPhotos() {
    draftPhotos.forEach((photo) => URL.revokeObjectURL(photo.previewUrl));
    setDraftPhotos([]);
  }

  async function handlePublish() {
    if (!draft.trim() || publishing || photoBusy) return;
    if (editingPost) {
      setPublishing(true); setComposeError(null);
      try {
        await updatePost(editingPost.id, {
          body: draft, topics: draftTopics, visibility, locationTag,
        });
        setPosts((prev) => (prev ?? []).map((post) => (
          post.id === editingPost.id
            ? {
                ...post, body: draft.trim(), topics: draftTopics, visibility,
                edited: true,
                locationTag: normalizeLocationTag(locationTag) || null,
              }
            : post
        )));
        cancelCompose();
      } catch {
        setComposeError(copy.feed.editError);
      } finally {
        setPublishing(false);
      }
      return;
    }
    const schedule = checkSchedule(scheduledLocal);
    if (!schedule.ok) {
      setComposeError(schedule.reason === 'past'
        ? copy.composeTools.schedulePast
        : schedule.reason === 'too-far'
          ? copy.composeTools.scheduleTooFar
          : copy.composeTools.scheduleInvalid);
      return;
    }
    setPublishing(true); setComposeError(null);
    const uploadTotal = draftPhotos.length + (draftVideo ? 1 : 0);
    setUploadProgress(uploadTotal > 0 ? { done: 0, total: uploadTotal } : null);
    let publishedVideo = false;
    try {
      const editedPhotos = await Promise.all(
        draftPhotos.map((photo) => applyPhotoEdit(photo.blob, photo.edit)));
      await publishPost({
        body: draft,
        topics: draftTopics,
        visibility,
        language: locale === 'ko' ? 'ko' : 'en',
        locationTag,
        scheduledAt: schedule.scheduledAt,
        photos: editedPhotos,
        video: draftVideo ? {
          blob: draftVideo.file,
          contentType: draftVideo.file.type,
          extension: VIDEO_TYPES[draftVideo.file.type] ?? 'mp4',
        } : null,
        onUploadProgress: (done, total) => setUploadProgress({ done, total }),
      });
      publishedVideo = !!draftVideo && !schedule.scheduledAt;
      clearComposeDraft();
      setDraft(''); setDraftTopics([]); setVisibility('public');
      setLocationTag(''); setScheduledLocal('');
      clearDraftPhotos();
      setComposing(false); setTopic('all'); goCommunity('feed'); setScope('all');
      if (schedule.scheduledAt) {
        setFeedNote(copy.composeTools.scheduleDone);
        void getMyScheduledPosts().then(setScheduledPosts).catch(() => undefined);
      }
      await load('all');
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setComposeError(message === 'schedule-unavailable'
        ? copy.composeTools.schedulePreparing
        : guardMessage(copy, error, copy.feed.publishError));
    } finally {
      setPublishing(false);
      setUploadProgress(null);
    }
    // A published video lands in the Shorts tab instead of the home feed.
    if (publishedVideo) { clearDraftVideo(); goCommunity('shorts'); }
  }

  const homeSectionLabel = (id: HomeSectionId): string => ({
    today: copy.homeTools.sectionToday,
    question: copy.batch13Tools.questionTitle,
    weekly: copy.batch5Tools.weeklyTitle,
    schedule: copy.homeTools.sectionSchedule,
    interests: copy.homeTools.sectionInterests,
    meetups: copy.homeTools.sectionMeetups,
    challenges: copy.homeTools.sectionChallenges,
    news: copy.homeTools.sectionNews,
  })[id];

  const homeSectionNodes: Record<HomeSectionId, ReactNode> = {
    today: (
            <section className="home-section" aria-label={copy.homeTools.sectionToday}>
              <h2 className="home-section-title">{copy.homeTools.sectionToday}</h2>
              {homeMeetups === null || homeChallenges === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : !homeTodayPick.meetup && !homeTodayPick.challenge ? (
                <p className="feed-empty">{copy.homeTools.todayEmpty}</p>
              ) : (
                <div className="home-card-list">
                  {homeTodayPick.meetup && (
                    <button type="button" className="home-card"
                      onClick={() => { recordSearchQualityEvent('recommendation-click'); setMeetupFocusId(homeTodayPick.meetup!.item.id); goCommunity('meetups'); }}>
                      {homeTodayPick.meetup.item.coverUrl && <LazyImage className="home-card-cover" src={homeTodayPick.meetup.item.coverUrl} alt="" />}
                      <span className="home-card-main">
                        <span className="home-card-kicker">{copy.homeTools.todayMeetup}</span>
                        <strong>{homeTodayPick.meetup.item.title}</strong>
                        <span>{formatDateTime(homeTodayPick.meetup.item.startsAt, locale, homeTodayPick.meetup.item.timezone)}
                          {homeTodayPick.meetup.item.location ? ` · ${homeTodayPick.meetup.item.location}` : ''}</span>
                        <span className="home-card-reason">{reasonLabel(homeTodayPick.meetup.reasons)}</span>
                      </span>
                    </button>
                  )}
                  {homeTodayPick.challenge && (
                    <button type="button" className="home-card"
                      onClick={() => { recordSearchQualityEvent('recommendation-click'); setChallengeFocusId(homeTodayPick.challenge!.item.id); goCommunity('challenges'); }}>
                      {homeTodayPick.challenge.item.coverUrl && <LazyImage className="home-card-cover" src={homeTodayPick.challenge.item.coverUrl} alt="" />}
                      <span className="home-card-main">
                        <span className="home-card-kicker">{copy.homeTools.todayChallenge}</span>
                        <strong>{homeTodayPick.challenge.item.title}</strong>
                        <span>{formatDay(homeTodayPick.challenge.item.startsOn, locale)} – {formatDay(homeTodayPick.challenge.item.endsOn, locale)}</span>
                        <span className="home-card-reason">{reasonLabel(homeTodayPick.challenge.reasons)}</span>
                      </span>
                    </button>
                  )}
                </div>
              )}
            </section>
    ),
    question: (
      <>
        <DailyQuestionCard
          onAnswer={(draftText) => {
            setDraft((prev) => (prev.trim() && !prev.includes(draftText.trim())
              ? `${draftText}\n${prev}` : draftText));
            setSelectedId(null); setMemberId(null); setComposing(true);
          }}
          onSeeAnswers={openHashtag}
        />
        <Suspense fallback={null}>
          <QuestionBoostPanel posts={posts} />
        </Suspense>
      </>
    ),
    weekly: (
            <section className="home-section" aria-label={copy.batch5Tools.weeklyTitle}>
              <h2 className="home-section-title">{copy.batch5Tools.weeklyTitle}</h2>
              {homeMeetups === null || homeChallenges === null || posts === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : homeWeekly.quiet ? (
                <p className="feed-empty">{copy.batch5Tools.weeklyQuiet}</p>
              ) : (
                <div className="home-weekly">
                  <ul className="home-weekly-stats">
                    <li><strong>{homeWeekly.postsThisWeek}</strong>
                      <span>{copy.batch5Tools.weeklyPosts}</span></li>
                    <li><strong>{homeWeekly.reactionsThisWeek}</strong>
                      <span>{copy.batch5Tools.weeklyReactions}</span></li>
                    <li><strong>{homeWeekly.meetupsThisWeek}</strong>
                      <span>{copy.batch5Tools.weeklyMeetups}</span></li>
                    <li><strong>{homeWeekly.activeChallenges}</strong>
                      <span>{copy.batch5Tools.weeklyChallenges}</span></li>
                    <li><strong>{homeWeekly.myGroups}</strong>
                      <span>{copy.batch5Tools.weeklyGroups}</span></li>
                  </ul>
                  {(homeWeekly.activeChallenges > 0 || homeWeekly.bestStreak > 0) && (
                    <ul className="home-schedule-lines">
                      {homeWeekly.activeChallenges > 0 && (
                        <li>{copy.batch5Tools.weeklyCheckedIn
                          .replace('{done}', String(homeWeekly.checkedInToday))
                          .replace('{total}', String(homeWeekly.activeChallenges))}</li>
                      )}
                      {homeWeekly.bestStreak > 0 && (
                        <li>{copy.batch5Tools.weeklyStreak
                          .replace('{count}', String(homeWeekly.bestStreak))}</li>
                      )}
                    </ul>
                  )}
                </div>
              )}
              <Suspense fallback={null}>
                <WeeklyBoostPanel
                  posts={posts}
                  meetups={homeMeetups}
                  challenges={homeChallenges}
                />
              </Suspense>
            </section>
    ),
    schedule: (
            <section className="home-section" aria-label={copy.homeTools.sectionSchedule}>
              <h2 className="home-section-title">{copy.homeTools.sectionSchedule}</h2>
              {homeMeetups === null || homeChallenges === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : homeSchedule.quiet ? (
                <p className="feed-empty">{copy.homeTools.scheduleQuiet}</p>
              ) : (
                <div className="home-schedule">
                  {homeSchedule.nextMeetup && (
                    <button type="button" className="home-card"
                      onClick={() => { setMeetupFocusId(homeSchedule.nextMeetup!.id); goCommunity('meetups'); }}>
                      <span className="home-card-main">
                        <span className="home-card-kicker">{copy.homeTools.scheduleNext}</span>
                        <strong>{homeSchedule.nextMeetup.title}</strong>
                        <span>{formatDateTime(homeSchedule.nextMeetup.startsAt, locale, homeSchedule.nextMeetup.timezone)}
                          {homeSchedule.nextMeetup.location ? ` · ${homeSchedule.nextMeetup.location}` : ''}</span>
                      </span>
                    </button>
                  )}
                  <ul className="home-schedule-lines">
                    {homeSchedule.meetupsThisWeek > 0 && (
                      <li>{copy.homeTools.scheduleWeek.replace('{count}', String(homeSchedule.meetupsThisWeek))}</li>
                    )}
                    <li>{homeSchedule.checkinsPending > 0
                      ? copy.homeTools.scheduleCheckins.replace('{count}', String(homeSchedule.checkinsPending))
                      : copy.homeTools.scheduleCheckinDone}</li>
                    {(homeSchedule.unreadNotifications > 0 || homeSchedule.unreadMessages > 0) && (
                      <li>{copy.homeTools.scheduleUnread
                        .replace('{notifications}', String(homeSchedule.unreadNotifications))
                        .replace('{messages}', String(homeSchedule.unreadMessages))}</li>
                    )}
                  </ul>
                  {(homeSchedule.unreadNotifications > 0 || homeSchedule.unreadMessages > 0) && (
                    <div className="home-schedule-actions">
                      {homeSchedule.unreadNotifications > 0 && (
                        <button type="button" className="home-inline-link"
                          onClick={() => { setTab('notifications'); setComposing(false); setSelectedId(null); setMemberId(null); }}>
                          {copy.homeTools.scheduleOpenNotifications}</button>
                      )}
                      {homeSchedule.unreadMessages > 0 && (
                        <button type="button" className="home-inline-link"
                          onClick={() => { setTab('messages'); setComposing(false); setSelectedId(null); setMemberId(null); }}>
                          {copy.homeTools.scheduleOpenMessages}</button>
                      )}
                    </div>
                  )}
                </div>
              )}
              <Suspense fallback={null}>
                <MyWeekSchedulePanel
                  meetups={homeMeetups}
                  challenges={homeChallenges}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <MyGroupWeekPanel
                  meetups={homeMeetups}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <MyGroupActivityWeekPanel
                  groups={communityGroups}
                  meetups={homeMeetups}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <HomeGroupMonthPanel
                  groups={communityGroups}
                  meetups={homeMeetups}
                  topicLabel={topicLabel}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <ReviewTodoPanel
                  meetups={homeMeetups}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <HomeMyMeetupMonthPanel
                  meetups={homeMeetups}
                  topicLabel={topicLabel}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
            </section>
    ),
    interests: (
            <section className="home-section" aria-label={copy.home.myInterests}>
              <h2 className="home-section-title">{copy.home.myInterests}</h2>
              {homeInterests === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : homeInterests.length === 0 ? (
                <p className="feed-empty">{copy.home.noInterests}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => setTab('profile')}>{copy.home.pickInterests}</button>
                </p>
              ) : (
                <div className="feed-chips">
                  {homeInterests.map((t) => (
                    <button key={t} type="button" className="feed-chip"
                      onClick={() => setTab('explore')}>{topicLabel(t)}</button>
                  ))}
                </div>
              )}
              <Suspense fallback={null}>
                <MyInterestWeekPanel
                  interests={homeInterests}
                  posts={posts}
                  meetups={homeMeetups}
                  challenges={homeChallenges}
                  groups={communityGroups}
                  topicLabel={topicLabel}
                  onPickTopic={() => setTab('explore')}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <MyInterestMonthPanel
                  interests={homeInterests}
                  posts={posts}
                  meetups={homeMeetups}
                  challenges={homeChallenges}
                  groups={communityGroups}
                  topicLabel={topicLabel}
                  onPickTopic={() => setTab('explore')}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId); goCommunity('meetups');
                  }}
                />
              </Suspense>
            </section>
    ),
    meetups: (
            <section className="home-section" aria-label={copy.home.recommendedMeetups}>
              <div className="home-section-head">
                <h2 className="home-section-title">{copy.home.recommendedMeetups}</h2>
                <button type="button" className="home-inline-link"
                  onClick={() => goCommunity('meetups')}>{copy.home.seeAll}</button>
              </div>
              <Suspense fallback={null}>
                <DirectionHomePanel onPickTopic={(t) => { setTopic(t); goCommunity('feed'); }} />
              </Suspense>
              {homeMeetupsSample && recommendedMeetups.length > 0 && (
                <p className="feed-sample-note">{copy.feed.sampleNote}{' '}
                  {copy.emptyState.sampleCta}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                    {copy.home.createFirstMeetup}</button>
                </p>
              )}
              {homeMeetups === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : recommendedMeetups.length === 0 ? (
                <p className="feed-empty">{copy.home.noMeetups}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => setTab('explore')}>
                    {copy.home.exploreMeetups}</button>{' · '}
                  <button type="button" className="home-inline-link"
                    onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                    {copy.home.createFirstMeetup}</button>
                </p>
              ) : (
                <div className="home-card-list">
                  {recommendedMeetups.map((m) => (
                    <button key={m.id} type="button" className="home-card"
                      onClick={() => { recordSearchQualityEvent('recommendation-click'); setMeetupFocusId(m.id); goCommunity('meetups'); }}>
                      {m.coverUrl && <LazyImage className="home-card-cover" src={m.coverUrl} alt="" />}
                      <span className="home-card-main">
                        <strong>{m.title}</strong>
                        <span>{formatDateTime(m.startsAt, locale, m.timezone)}
                          {m.location ? ` · ${m.location}` : ''}</span>
                        <span>{topicLabel(m.topic)}
                          {m.goingCount > 0 ? ` · ${copy.home.going.replace('{count}', String(m.goingCount))}` : ''}
                          {(m.sample || m.seed) ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                        {meetupRecommendationReasons(m, homeInterests ?? [], homeCity, activityWeights).length > 0 && (
                          <span className="home-card-reason">
                            {reasonLabel(meetupRecommendationReasons(m, homeInterests ?? [], homeCity, activityWeights))}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {homeMeetups !== null && (
                <Suspense fallback={null}>
                  <WeekendCurationPanel
                    meetups={homeMeetups}
                    interests={homeInterests ?? []}
                    myCity={homeCity}
                    topicLabel={topicLabel}
                    onOpenMeetup={(m) => {
                      recordSearchQualityEvent('recommendation-click');
                      setMeetupFocusId(m.id);
                      goCommunity('meetups');
                    }}
                  />
                </Suspense>
              )}
              {homeMeetups !== null && (
                <Suspense fallback={null}>
                  <MeetupReasonBoostPanel
                    meetups={homeMeetups}
                    interests={homeInterests ?? []}
                    city={homeCity}
                    activityWeights={activityWeights}
                    topicLabel={topicLabel}
                    onOpenMeetup={(m) => {
                      recordSearchQualityEvent('recommendation-click');
                      setMeetupFocusId(m.id);
                      goCommunity('meetups');
                    }}
                  />
                </Suspense>
              )}
            </section>
    ),
    challenges: (
            <section className="home-section" aria-label={copy.home.popularChallenges}>
              <div className="home-section-head">
                <h2 className="home-section-title">{copy.home.popularChallenges}</h2>
                <button type="button" className="home-inline-link"
                  onClick={() => goCommunity('challenges')}>{copy.home.seeAll}</button>
              </div>
              {homeChallenges === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : popularChallenges.length === 0 ? (
                <p className="feed-empty">{copy.home.noChallenges}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={() => { setChallengeCreateNonce((n) => n + 1); goCommunity('challenges'); }}>
                    {copy.home.createFirstChallenge}</button>
                </p>
              ) : (
                <div className="home-card-list">
                  {popularChallenges.map((c) => (
                    <button key={c.id} type="button" className="home-card"
                      onClick={() => { recordSearchQualityEvent('recommendation-click'); setChallengeFocusId(c.id); goCommunity('challenges'); }}>
                      {c.coverUrl && <LazyImage className="home-card-cover" src={c.coverUrl} alt="" />}
                      <span className="home-card-main">
                        <strong>{c.title}</strong>
                        <span>{formatDay(c.startsOn, locale)} – {formatDay(c.endsOn, locale)}</span>
                        <span>{topicLabel(c.topic)}
                          {c.participantCount > 0 ? ` · ${copy.home.participants.replace('{count}', String(c.participantCount))}` : ''}
                          {c.seed ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                        {challengeRecommendationReasons(c, homeInterests ?? [], activityWeights).length > 0 && (
                          <span className="home-card-reason">
                            {reasonLabel(challengeRecommendationReasons(c, homeInterests ?? [], activityWeights))}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {homeChallenges !== null && (
                <Suspense fallback={null}>
                  <RecommendedChallengesPanel
                    challenges={homeChallenges}
                    interests={homeInterests ?? []}
                    topicLabel={topicLabel}
                    onOpenChallenge={(challengeId) => {
                      recordSearchQualityEvent('recommendation-click');
                      setChallengeFocusId(challengeId);
                      goCommunity('challenges');
                    }}
                  />
                </Suspense>
              )}
            </section>
    ),
    news: (
            <section className="home-section" aria-label={copy.home.communityNews}>
              <div className="home-section-head">
                <h2 className="home-section-title">{copy.home.communityNews}</h2>
                <button type="button" className="home-inline-link"
                  onClick={() => goCommunity('feed')}>{copy.home.seeAll}</button>
              </div>
              <Suspense fallback={null}>
                <NewPostsPanel
                  posts={posts}
                  interests={homeInterests ?? []}
                  onOpenPost={openPost}
                />
              </Suspense>
              <Suspense fallback={null}>
                <FollowingFreshPanel
                  posts={posts}
                  onOpenPost={openPost}
                />
              </Suspense>
              <Suspense fallback={null}>
                <TopicNewPostsPanel
                  posts={posts}
                  interests={homeInterests ?? []}
                  topicLabel={topicLabel}
                  onOpenPost={openPost}
                />
              </Suspense>
              <Suspense fallback={null}>
                <MonthActivityPanel
                  posts={posts}
                  interests={homeInterests ?? []}
                  topicLabel={topicLabel}
                  onOpenPost={openPost}
                />
              </Suspense>
              <Suspense fallback={null}>
                <PopularTopicsWeekPanel
                  posts={posts}
                  interests={homeInterests ?? []}
                  topicLabel={topicLabel}
                  onOpenPost={openPost}
                />
              </Suspense>
              <Suspense fallback={null}>
                <MyGroupNewsPanel
                  groups={communityGroups}
                  meetups={homeMeetups}
                  onOpenGroup={(groupId) => {
                    setGroupFocusId(groupId); goCommunity('groups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <RecommendedGroupsPanel
                  groups={communityGroups}
                  interests={homeInterests ?? []}
                  topicLabel={topicLabel}
                  onOpenGroup={(groupId) => {
                    setGroupFocusId(groupId); goCommunity('groups');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <TodayChallengePanel
                  challenges={homeChallenges}
                  topicLabel={topicLabel}
                  onOpenChallenge={(challengeId) => {
                    setChallengeFocusId(challengeId);
                    goCommunity('challenges');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <MyChallengeDeadlinePanel
                  challenges={homeChallenges}
                  topicLabel={topicLabel}
                  onOpenChallenge={(challengeId) => {
                    setChallengeFocusId(challengeId);
                    goCommunity('challenges');
                  }}
                />
              </Suspense>
              <Suspense fallback={null}>
                <HomeChallengeMonthPanel
                  challenges={homeChallenges}
                  topicLabel={topicLabel}
                  onOpenChallenge={(challengeId) => {
                    setChallengeFocusId(challengeId);
                    goCommunity('challenges');
                  }}
                />
              </Suspense>
              {isSample && posts && (
                <p className="feed-sample-note">{copy.feed.sampleNote}{' '}
                  {copy.emptyState.sampleCta}{' '}
                  <button type="button" className="home-inline-link"
                    onClick={startWriting}>{copy.emptyState.writePost}</button>
                </p>
              )}
              {failed ? (
                <section className="feed-error" role="alert">
                  <p>{copy.feed.loadError}</p>
                  <button type="button" onClick={() => void load(scope)}>{copy.feed.retry}</button>
                </section>
              ) : posts === null ? (
                <p className="feed-empty">{copy.feed.loading}</p>
              ) : homeNews.length === 0 ? (
                <EmptyState
                  title={copy.emptyState.feedTitle}
                  body={copy.emptyState.feedBody}
                  actionLabel={copy.emptyState.writePost}
                  onAction={startWriting}
                />
              ) : (
                <div className="feed-list">
                  {homeNews.map((post) => (
                    <PostCard key={post.id} post={post} locale={locale} copy={copy}
                      sponsored={sponsoredIds.has(post.id)}
                      onToggleLike={(p) => void handleToggleLike(p)} onOpen={openPost}
                      onReport={setReportTarget}
                      onBlock={(p) => void handleBlockAuthor(p.authorId)}
                      onOpenAuthor={(p) => openAuthor(p.authorId, p.mine)}
                      onEdit={startEditPost}
                      onDelete={setDeleteTarget}
                      onToggleSave={(p) => void handleToggleSave(p)}
                      onShare={(p) => void handleShare(p)}
                      onHide={handleHidePost}
                      onNotInterested={handleNotInterested}
                      onTogglePin={(p) => void handleTogglePin(p)}
                      onOpenMedia={openMedia}
                      onOpenHashtag={openHashtag}
                      onOpenMention={openMention} />
                  ))}
                </div>
              )}
            </section>
    ),
  };

  const communitySubs: { id: CommunitySub; label: string }[] = [
    { id: 'overview', label: copy.communityTools.overview },
    { id: 'meetups', label: copy.feed.navMeetups },
    { id: 'groups', label: copy.groups.nav },
    { id: 'challenges', label: copy.challenges.nav },
    { id: 'shorts', label: copy.feed.navShorts },
    { id: 'feed', label: copy.home.feedTab },
  ];

  return (
    <div className={tab === 'home' ? 'feed-shell feed-shell--home' : 'feed-shell'}>
      <header className="feed-header">
        <button type="button" className="feed-menu-button" aria-label={copy.direction172.menu}
          aria-haspopup="dialog" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
          <span aria-hidden="true">☰</span>
        </button>
        <button type="button" className="feed-brand" aria-label="MOAFANS" onClick={() => { setTab('home'); setComposing(false); setSelectedId(null); setMemberId(null); }}>MOA<span className="brand-fans">FANS</span></button>
        <span className="feed-header-actions">
        <button type="button" className="feed-bell-button"
          aria-label={unreadMessages > 0
            ? `${copy.social.messagesTitle} · ${copy.social.unread.replace('{count}', String(unreadMessages))}`
            : copy.social.messagesTitle}
          aria-current={tab === 'messages' ? 'page' : undefined}
          aria-keyshortcuts={shortcutFor('messages').ariaKeys}
          onClick={() => { setTab('messages'); setMessageTarget(null); setComposing(false); setSelectedId(null); setMemberId(null); }}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m22 2-7 20-4-9-9-4z" />
            <path d="M22 2 11 13" />
          </svg>
          {unreadMessages > 0 && (
            <span className="feed-bell-badge" aria-hidden="true">
              {unreadMessages > 99 ? '99+' : unreadMessages}
            </span>
          )}
        </button>
        <button type="button" className="feed-bell-button"
          aria-label={unreadNotifications > 0
            ? `${copy.header.notifications} · ${copy.notifications.badge.replace('{count}', String(unreadNotifications))}`
            : copy.header.notifications}
          aria-current={tab === 'notifications' ? 'page' : undefined}
          aria-keyshortcuts={shortcutFor('notifications').ariaKeys}
          onClick={() => { setTab('notifications'); setComposing(false); setSelectedId(null); setMemberId(null); }}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
            <path d="M10 21h4" />
          </svg>
          {unreadNotifications > 0 && (
            <span className="feed-bell-badge" aria-hidden="true">
              {unreadNotifications > 99 ? '99+' : unreadNotifications}
            </span>
          )}
        </button>
        <Dropdown label={copy.direction172.more} items={[
          { label: copy.home.my, onSelect: () => { setTab('profile'); setComposing(false); setSelectedId(null); setMemberId(null); } },
          { label: copy.header.notifications, onSelect: () => { setTab('notifications'); setComposing(false); setSelectedId(null); setMemberId(null); } },
          { label: copy.social.messagesTitle, onSelect: () => { setTab('messages'); setMessageTarget(null); setComposing(false); setSelectedId(null); setMemberId(null); } },
          { label: copy.header.logout, onSelect: onLogout },
        ]} />
        </span>
      </header>

      <aside className="feed-sidebar" aria-label={copy.primaryNavigation}>
        <button type="button" className="feed-sidebar-brand" aria-label="MOAFANS" onClick={() => { setTab('home'); setComposing(false); setSelectedId(null); setMemberId(null); }}>MOA<span className="brand-fans">FANS</span></button>
        {([
          { id: 'home' as const, label: copy.feed.navHome },
          { id: 'explore' as const, label: copy.explore.nav },
          { id: 'community' as const, label: copy.home.community },
          { id: 'profile' as const, label: copy.home.my },
        ]).map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            className={tab === t.id ? 'is-on' : ''}
            onClick={() => { setTab(t.id); setComposing(false); setSelectedId(null); setMemberId(null); }}>
            <TabIcon tab={t.id} /><span>{t.label}</span>
          </button>
        ))}
        <button type="button" className="feed-sidebar-create" onClick={() => setCreateOpen(true)}>
          <span aria-hidden="true">+</span><span>{copy.home.create}</span>
        </button>
      </aside>

      <aside className="feed-rail" aria-label={copy.follow.railTopics}>
        <button type="button" className="feed-rail-search"
          onClick={() => { setTab('explore'); setComposing(false); setSelectedId(null); setMemberId(null); }}>
          {copy.follow.railSearch}
        </button>
        <h2>{copy.follow.railTopics}</h2>
        <ul>
          {CATEGORIES.slice(0, 6).map((c) => (
            <li key={c}><button type="button" onClick={() => { setTab('community'); setCommunitySub('feed'); setTopic(c); }}>{topicLabel(c)}</button></li>
          ))}
        </ul>
        <h2>{copy.follow.railMembers}</h2>
        <ul>
          {[...new Map((posts ?? []).filter((post) => !post.mine && post.authorId).map((post) => [post.authorId, post])).values()].slice(0, 3).map((post) => (
            <li key={post.authorId}><button type="button" onClick={() => openAuthor(post.authorId, false)}>{post.displayName}</button></li>
          ))}
        </ul>
      </aside>

      <Drawer open={drawerOpen} label={copy.direction172.menu}
        closeLabel={copy.direction172.close} onClose={() => setDrawerOpen(false)}>
        <nav className="feed-drawer-nav" aria-label={copy.primaryNavigation}>
          {([
            { id: 'home' as const, label: copy.feed.navHome },
            { id: 'explore' as const, label: copy.explore.nav },
            { id: 'community' as const, label: copy.home.community },
            { id: 'profile' as const, label: copy.home.my },
          ]).map((t) => (
            <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
              className={tab === t.id ? 'is-on' : ''}
              onClick={() => { setTab(t.id); setComposing(false); setSelectedId(null); setMemberId(null); setDrawerOpen(false); }}>
              <TabIcon tab={t.id} /><span>{t.label}</span>
            </button>
          ))}
          <button type="button" onClick={() => { setDrawerOpen(false); setCreateOpen(true); }}>
            <span aria-hidden="true">+</span><span>{copy.home.create}</span>
          </button>
        </nav>
      </Drawer>

      <main id="main-content" tabIndex={-1} className="feed-main">
        {safetyNote && <p className="profile-saved" role="status">{safetyNote}</p>}
        {feedNote && <p className="profile-saved" role="status">{feedNote}</p>}
        {lastHidden && (
          <p className="feed-hidden-note" role="status">
            {copy.feedTools.hiddenNote}{' '}
            <button type="button" className="home-inline-link" onClick={handleUndoHide}>
              {copy.feedTools.undoHide}
            </button>
            <button type="button" className="feed-hidden-dismiss"
              aria-label={copy.feedTools.dismissHidden}
              onClick={() => setLastHidden(null)}>
              ×
            </button>
          </p>
        )}
        {safetyError && <p className="feed-compose-error" role="alert">{safetyError}</p>}
        {(showOnboarding || onboardingRedo) && myProfile ? (
          <OnboardingScreen profile={myProfile}
            mode={onboardingRedo ? 'redo' : 'first'}
            onCancel={() => setOnboardingRedo(false)}
            onDone={(saved) => {
              setMyProfile(saved);
              setHomeInterests(saved.interests); setHomeCity(saved.city);
              setOnboardingDoneLocally(true);
              setOnboardingRedo(false);
              try { localStorage.setItem(`moa-onboarding-done-${saved.id}`, '1'); } catch { /* ignore */ }
              setTab('home');
            }} />
        ) : memberId ? (
          <MemberProfileScreen
            userId={memberId}
            onBack={closeMember}
            onFollowChange={() => setFollowingStale(true)}
            onBlocked={handleMemberBlocked}
            onOpenMember={(nextId) => setMemberId(nextId)}
            onMessage={(userId) => {
              setMemberId(null);
              setMessageTarget({ kind: 'direct', userId });
              setTab('messages');
            }}
          />
        ) : selected ? (
          <section className="feed-detail">
            <button type="button" className="feed-back" onClick={() => setSelectedId(null)}>
              <span aria-hidden="true">‹</span> {copy.feed.back}
            </button>
            <PostCard post={selected} locale={locale} copy={copy} sponsored={sponsoredIds.has(selected.id)}
              onToggleLike={(p) => void handleToggleLike(p)}
              onReport={setReportTarget}
              onBlock={(p) => void handleBlockAuthor(p.authorId)}
              onOpenAuthor={(p) => openAuthor(p.authorId, p.mine)}
              onEdit={startEditPost}
              onDelete={setDeleteTarget}
              onToggleSave={(p) => void handleToggleSave(p)}
              onShare={(p) => void handleShare(p)}
              onHide={handleHidePost}
              onNotInterested={handleNotInterested}
              onTogglePin={(p) => void handleTogglePin(p)}
              onOpenMedia={openMedia}
                      onOpenHashtag={openHashtag}
                      onOpenMention={openMention} />

            <h3 className="feed-comments-title">{copy.feed.comments}</h3>
            {!selected.sample && comments !== null && !commentsFailed && (
              <Suspense fallback={null}>
                <NewCommentHighlightPanel comments={comments} />
              </Suspense>
            )}
            {!selected.sample && comments !== null && !commentsFailed && (
              <Suspense fallback={null}>
                <FeedCommentAuthorsPanel
                  comments={comments}
                  onOpenMember={setMemberId}
                />
              </Suspense>
            )}
            {!selected.sample && comments !== null && comments.length > 1 && (
              <div className="feed-chips" role="tablist" aria-label={copy.feed.comments}>
                {([
                  ['oldest', copy.batchTools.sortOldest],
                  ['newest', copy.batchTools.sortNewest],
                  ['discussed', copy.batchTools.sortDiscussed],
                ] as [CommentSortMode, string][]).map(([mode, label]) => (
                  <button key={mode} type="button" role="tab"
                    aria-selected={commentSort === mode}
                    className={commentSort === mode ? 'feed-chip is-on' : 'feed-chip'}
                    onClick={() => setCommentSort(mode)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            {selected.sample ? (
              <p className="feed-sample-note">{copy.feed.sampleCommentNote}</p>
            ) : commentsFailed ? (
              <section className="feed-error" role="alert">
                <p>{copy.feed.commentLoadError}</p>
                <button type="button" onClick={() => void loadComments(selected.id)}>{copy.feed.retry}</button>
              </section>
            ) : comments === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.feed.loading}>
                {[0, 1].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : comments.length === 0 ? (
              <p className="feed-empty">{copy.feed.commentEmpty}</p>
            ) : (
              <ul className="feed-comment-list">
                {sortComments(comments, commentSort).map((comment) => (
                  <li key={comment.id} className="feed-comment-group">
                    {[comment, ...comment.replies].map((item, index) => (
                      <div key={item.id}
                        className={index > 0 ? 'feed-comment is-reply' : 'feed-comment'}>
                        <span className="feed-avatar" aria-hidden="true">
                          {item.displayName.slice(0, 1).toUpperCase()}
                        </span>
                        <div className="feed-comment-main">
                          <p className="feed-comment-head">
                            <button type="button" className="feed-comment-author"
                              aria-label={copy.follow.viewProfile.replace('{name}', item.displayName)}
                              onClick={() => openAuthor(item.authorId, item.mine)}>
                              <strong>{item.displayName}</strong>
                              <span>@{item.username} · {relativeTime(item.createdAt, locale)}</span>
                            </button>
                          </p>
                          <p className="feed-comment-body">
                            {segmentBody(item.body).map((segment, segIndex) => (
                              segment.kind === 'mention' ? (
                                <button key={segIndex} type="button"
                                  className="feed-mention-link"
                                  onClick={() => openMention(segment.username)}>
                                  {segment.text}
                                </button>
                              ) : (
                                <Fragment key={segIndex}>{segment.text}</Fragment>
                              )
                            ))}
                          </p>
                          <button type="button" className="feed-comment-reply"
                            onClick={() => setReplyTo(comment)}>
                            {copy.feed.reply}
                          </button>
                        </div>
                        {item.mine ? (
                          <button type="button" className="feed-comment-delete"
                            disabled={commentBusy}
                            onClick={() => void handleDeleteComment(item)}>
                            {copy.feed.commentDelete}
                          </button>
                        ) : (
                          <span className="safety-actions">
                            <button type="button" className="safety-action"
                              onClick={() => setReportTarget({
                                targetType: 'comment', targetId: item.id,
                                snapshot: { body: item.body, username: item.username, authorId: item.authorId },
                              })}>
                              {copy.safety.reportComment}
                            </button>
                            <button type="button" className="safety-action"
                              onClick={() => void handleBlockAuthor(item.authorId)}>
                              {copy.safety.block}
                            </button>
                          </span>
                        )}
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            )}

            {commentError && <p className="feed-compose-error" role="alert">{commentError}</p>}

            {!selected.sample && (
              <div className="feed-comment-form">
                {replyTo && (
                  <p className="feed-replying-to">
                    {copy.feed.replyingTo.replace('{name}', replyTo.displayName)}
                    <button type="button" onClick={() => setReplyTo(null)}>
                      {copy.feed.cancelReply}
                    </button>
                  </p>
                )}
                {(() => {
                  const query = activeMentionQuery(commentDraft);
                  if (query === null) return null;
                  const people = [
                    { username: selected.username, displayName: selected.displayName },
                    ...(comments ?? []).flatMap((comment) => [
                      { username: comment.username, displayName: comment.displayName },
                      ...comment.replies.map((reply) => ({
                        username: reply.username,
                        displayName: reply.displayName,
                      })),
                    ]),
                  ];
                  const candidates = mentionCandidates(
                    people, query, myProfile?.username ?? null);
                  if (candidates.length === 0) return null;
                  return (
                    <div className="feed-chips batch38-mention-suggestions"
                      role="group"
                      aria-label={copy.batch38Tools.mentionSuggestions}>
                      {candidates.map((person) => (
                        <button key={person.username} type="button"
                          className="feed-chip"
                          onClick={() => setCommentDraft((prev) => (
                            applyMention(prev, person.username)))}>
                          @{person.username}
                        </button>
                      ))}
                    </div>
                  );
                })()}
                <p className="feed-photo-hint">
                  {copy.batch38Tools.mentionHint}
                </p>
                <textarea
                  className="feed-comment-editor"
                  value={commentDraft}
                  maxLength={1000}
                  placeholder={replyTo ? copy.feed.replyPlaceholder : copy.feed.commentPlaceholder}
                  aria-label={copy.feed.addComment}
                  onChange={(event) => setCommentDraft(event.target.value)}
                />
                <button type="button" className="feed-comment-submit"
                  disabled={!commentDraft.trim() || commentBusy}
                  onClick={() => void handleAddComment()}>
                  {commentBusy ? copy.feed.commentPosting : copy.feed.commentPost}
                </button>
              </div>
            )}
          </section>
        ) : composing ? (
          <section className="feed-composer">
            <button type="button" className="feed-back" onClick={cancelCompose}>
              <span aria-hidden="true">‹</span> {copy.feed.back}
            </button>
            <h2>{editingPost ? copy.feed.editTitle : copy.feed.writeTitle}</h2>
            {!editingPost && (
              <p className="feed-composer-subtitle">{copy.feed.writeSubtitle}</p>
            )}
            {!editingPost && (
              <div className="compose-templates">
                <p className="feed-field-label">{copy.batch5Tools.templatesTitle}</p>
                <div className="feed-chips" role="group"
                  aria-label={copy.batch5Tools.templatesTitle}>
                  {COMPOSE_TEMPLATE_IDS.map((id: ComposeTemplateId) => {
                    const label = id === 'review'
                      ? copy.batch5Tools.templateReview
                      : id === 'question'
                        ? copy.batch5Tools.templateQuestion
                        : copy.batch5Tools.templateIntro;
                    const body = id === 'review'
                      ? copy.batch5Tools.templateReviewBody
                      : id === 'question'
                        ? copy.batch5Tools.templateQuestionBody
                        : copy.batch5Tools.templateIntroBody;
                    return (
                      <button key={id} type="button" className="feed-chip"
                        onClick={() => {
                          const result = applyComposeTemplate(draft, body);
                          if (!result.changed) {
                            setComposeError(copy.batch5Tools.templateAlready);
                          } else if (result.body.length > 500) {
                            setComposeError(copy.batch5Tools.templateTooLong);
                          } else {
                            setComposeError(null);
                            setDraft(result.body);
                          }
                        }}>
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <textarea
              className="feed-editor"
              value={draft}
              maxLength={500}
              autoFocus
              placeholder={copy.feed.writePlaceholder}
              aria-label={copy.feed.writeTitle}
              onChange={(event) => setDraft(event.target.value)}
            />
            <p className="feed-char-count">{draft.length}/500</p>
            {!editingPost && draftRestored && (
              <p className="feed-sample-note" role="status">
                {copy.composeTools.draftRestored}{' '}
                <button type="button" className="home-inline-link"
                  onClick={discardComposeDraft}>
                  {copy.composeTools.draftDiscard}
                </button>
              </p>
            )}
            {!editingPost && !draftRestored && draftSavedNote && (
              <p className="feed-sample-note" role="status">
                {copy.composeTools.draftSaved}{' '}
                <button type="button" className="home-inline-link"
                  onClick={discardComposeDraft}>
                  {copy.composeTools.draftDiscard}
                </button>
              </p>
            )}
            <p className="feed-photo-hint">{copy.composeTools.hashtagHint}</p>
            {extractHashtags(draft).length > 0 && (
              <ul className="feed-topics" aria-label={copy.composeTools.hashtagLabel}>
                {extractHashtags(draft).map((tag) => (
                  <li key={tag}>#{tag}</li>
                ))}
              </ul>
            )}
            {extractMentions(draft).length > 0 && (
              <ul className="feed-topics" aria-label={copy.composeTools.mentionLabel}>
                {extractMentions(draft).map((name) => (
                  <li key={name}>@{name}</li>
                ))}
              </ul>
            )}

            {!editingPost && (<>
            <p className="feed-field-label">{copy.feed.photoLabel}</p>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              aria-label={copy.feed.addPhoto}
              onChange={(event) => void handlePickPhotos(event.target.files)}
            />
            {draftPhotos.length > 0 && (
              <div className="feed-photo-previews">
                {draftPhotos.map((photo, index) => (
                  <figure key={photo.previewUrl} className="feed-photo-preview">
                    <img src={photo.previewUrl} alt=""
                      style={{
                        transform: `rotate(${photo.edit.rotation * 90}deg)`,
                      }} decoding="async" />
                    {index === 0 && draftPhotos.length > 1 && (
                      <span className="feed-photo-cover">
                        {copy.composeTools.photoCover}
                      </span>
                    )}
                    <button type="button" className="feed-photo-remove"
                      aria-label={copy.feed.removePhoto}
                      disabled={publishing}
                      onClick={() => removeDraftPhoto(index)}>
                      ×
                    </button>
                    <span className="feed-photo-tools">
                      <button type="button" disabled={publishing}
                        aria-label={copy.composeTools.photoRotate
                          .replace('{count}', String(index + 1))}
                        onClick={() => updateDraftPhotoEdit(
                          index, rotatePhotoEdit(photo.edit))}>
                        ⟳
                      </button>
                      <button type="button" disabled={publishing || index === 0}
                        aria-label={copy.composeTools.photoMoveEarlier
                          .replace('{count}', String(index + 1))}
                        onClick={() => setDraftPhotos(
                          (prev) => movePhoto(prev, index, -1))}>
                        ←
                      </button>
                      <button type="button"
                        disabled={publishing || index === draftPhotos.length - 1}
                        aria-label={copy.composeTools.photoMoveLater
                          .replace('{count}', String(index + 1))}
                        onClick={() => setDraftPhotos(
                          (prev) => movePhoto(prev, index, 1))}>
                        →
                      </button>
                      <button type="button" disabled={publishing || index === 0}
                        aria-label={copy.composeTools.photoMakeCover
                          .replace('{count}', String(index + 1))}
                        onClick={() => setDraftPhotos(
                          (prev) => makeCoverPhoto(prev, index))}>
                        ★
                      </button>
                    </span>
                    <select className="feed-photo-crop" value={photo.edit.crop}
                      disabled={publishing}
                      aria-label={copy.composeTools.cropLabel
                        .replace('{count}', String(index + 1))}
                      onChange={(event) => updateDraftPhotoEdit(index, {
                        ...photo.edit,
                        crop: event.target.value as PhotoEdit['crop'],
                      })}>
                      <option value="original">{copy.composeTools.cropOriginal}</option>
                      <option value="square">{copy.composeTools.cropSquare}</option>
                      <option value="portrait">{copy.composeTools.cropPortrait}</option>
                      <option value="landscape">{copy.composeTools.cropLandscape}</option>
                    </select>
                  </figure>
                ))}
              </div>
            )}
            <button type="button" className="feed-add-photo"
              disabled={photoBusy || publishing || draftPhotos.length >= MAX_POST_PHOTOS}
              onClick={() => photoInputRef.current?.click()}>
              {photoBusy ? copy.feed.photoProcessing : copy.feed.addPhoto}
              {` (${draftPhotos.length}/${MAX_POST_PHOTOS})`}
            </button>
            <p className="feed-photo-hint">{copy.feed.photoHint}</p>
            <Suspense fallback={null}>
              <ComposePhotoGuidePanel
                photos={draftPhotos.map((photo) => ({
                  sizeBytes: photo.blob.size,
                  rotation: photo.edit.rotation,
                  crop: photo.edit.crop,
                }))}
                draftLength={draft.trim().length}
                topicCount={draftTopics.length}
                hasLocation={locationTag.trim().length > 0}
                maxPhotos={MAX_POST_PHOTOS}
              />
            </Suspense>

            <p className="feed-field-label">{copy.shorts.videoLabel}</p>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              hidden
              aria-label={copy.shorts.addVideo}
              onChange={(event) => void handlePickVideo(event.target.files)}
            />
            {draftVideo && (
              <figure className="feed-video-preview">
                <video src={draftVideo.previewUrl} controls muted playsInline preload="metadata" />
                <button type="button" className="feed-photo-remove"
                  aria-label={copy.shorts.removeVideo}
                  disabled={publishing}
                  onClick={clearDraftVideo}>
                  ×
                </button>
              </figure>
            )}
            <button type="button" className="feed-add-photo"
              disabled={publishing}
              onClick={() => videoInputRef.current?.click()}>
              {draftVideo ? copy.shorts.changeVideo : copy.shorts.addVideo}
            </button>
            <p className="feed-photo-hint">{copy.shorts.videoHint}</p>
            </>)}

            <p className="feed-field-label">{copy.feed.topicLabel}</p>
            <div className="feed-chips feed-topic-picker">
              {POST_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={draftTopics.includes(t)}
                  className={draftTopics.includes(t) ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => toggleDraftTopic(t)}
                >
                  {topicLabel(t)}
                </button>
              ))}
            </div>

            <Suspense fallback={null}>
              <ComposeTopicSuggestions
                body={draft}
                interests={homeInterests ?? []}
                recentTopics={(posts ?? [])
                  .filter((post) => post.mine)
                  .flatMap((post) => post.topics)}
                selected={draftTopics}
                topics={POST_TOPICS}
                topicLabel={topicLabel}
                onAdd={toggleDraftTopic}
              />
            </Suspense>

            <p className="feed-field-label">{copy.feed.visibilityLabel}</p>
            <div className="feed-visibility" role="group" aria-label={copy.feed.visibilityLabel}>
              {(['public', 'followers'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={visibility === value}
                  className={visibility === value ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setVisibility(value)}
                >
                  {value === 'public' ? copy.feed.visibilityPublic : copy.feed.visibilityFollowers}
                </button>
              ))}
            </div>

            <p className="feed-field-label">{copy.composeTools.locationLabel}</p>
            <input
              className="feed-location-input"
              value={locationTag}
              maxLength={60}
              placeholder={copy.composeTools.locationPlaceholder}
              aria-label={copy.composeTools.locationLabel}
              onChange={(event) => setLocationTag(event.target.value)}
            />
            <p className="feed-photo-hint">{copy.composeTools.locationHint}</p>

            {!editingPost && (<>
            <p className="feed-field-label">{copy.composeTools.scheduleLabel}</p>
            <input
              type="datetime-local"
              className="feed-location-input"
              value={scheduledLocal}
              aria-label={copy.composeTools.scheduleLabel}
              onChange={(event) => setScheduledLocal(event.target.value)}
            />
            <p className="feed-photo-hint">{copy.composeTools.scheduleHint}</p>
            {scheduledLocal && (
              <button type="button" className="home-inline-link"
                onClick={() => setScheduledLocal('')}>
                {copy.composeTools.scheduleClear}
              </button>
            )}
            <p className="feed-photo-hint">{copy.composeTools.draftNote}</p>
            </>)}

            {composeError && <p className="feed-compose-error" role="alert">{composeError}</p>}

            <button
              type="button"
              className="feed-publish"
              disabled={!draft.trim() || publishing || photoBusy}
              onClick={() => void handlePublish()}
            >
              {publishing
                ? editingPost
                  ? copy.feed.savingChanges
                  : uploadProgress
                    ? `${copy.shorts.uploading} ${uploadProgress.done}/${uploadProgress.total}`
                    : copy.feed.publishing
                : editingPost ? copy.feed.saveChanges : copy.feed.publish}
            </button>

            {!editingPost && (
              <ScheduledDraftManager
                draftBody={draft}
                draftTopics={draftTopics}
                locationTag={locationTag}
                scheduledLocal={scheduledLocal}
                scheduledPosts={scheduledPosts}
                busyId={scheduledBusyId}
                onPublishNow={(post) => void handlePublishScheduledNow(post)}
                onReschedule={(post, at) => (
                  void handleRescheduleScheduled(post, at))}
                onCancel={(post) => void handleCancelScheduled(post)}
              />
            )}
          </section>
        ) : tab === 'messages' ? (
          <MessagesScreen
            target={messageTarget}
            onUnreadChange={setUnreadMessages}
            onOpenMember={(userId) => setMemberId(userId)} />
        ) : tab === 'notifications' ? (
          <NotificationsScreen
            onOpen={(notification) => void openNotification(notification)}
            onUnreadChange={setUnreadNotifications}
            onOpenMeetup={(meetupId) => { setMeetupFocusId(meetupId); goCommunity('meetups'); }}
            onOpenChallenge={(challengeId) => {
              setChallengeFocusId(challengeId); goCommunity('challenges');
            }} />
        ) : tab === 'profile' ? (
          <ProfileScreen onLogout={onLogout}
            onOpenMember={(userId) => setMemberId(userId)}
            onOpenRecent={openRecent}
            onOpenSavedPost={openExplorePost}
            onOpenActivity={openActivity}
            onOpenNotifications={() => {
              setTab('notifications'); setComposing(false);
              setSelectedId(null); setMemberId(null);
            }}
            onOpenChallenge={(challengeId) => {
              setChallengeFocusId(challengeId); goCommunity('challenges');
            }} />
        ) : tab === 'explore' ? (
          <Suspense fallback={<div className="feed-skeleton" role="status" aria-label={copy.performance.loadingScreen}><div className="feed-skeleton-card" aria-hidden="true"><div className="feed-skeleton-line short" /><div className="feed-skeleton-photo" /><div className="feed-skeleton-line" /></div></div>}>
          <ExploreScreen
            key={`explore-${exploreNonce}`}
            initialQuery={exploreQuery}
            onOpenPost={openExplorePost}
            onOpenMember={(member) => openAuthor(member.id, member.mine)}
            onOpenMeetup={(meetup) => { setMeetupFocusId(meetup.id); goCommunity('meetups'); }}
            onOpenChallenge={(challenge) => { setChallengeFocusId(challenge.id); goCommunity('challenges'); }}
            onOpenGroup={(group) => { setGroupFocusId(group.id); goCommunity('groups'); }}
            onCreate={(kind) => {
              if (kind === 'meetup') { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }
              else if (kind === 'group') { setGroupCreateNonce((n) => n + 1); setGroupFocusId(null); goCommunity('groups'); }
              else { setChallengeCreateNonce((n) => n + 1); goCommunity('challenges'); }
            }} />
          </Suspense>
        ) : tab === 'community' ? (
          <>
            <div className="feed-chips community-subtabs" role="tablist" aria-label={copy.home.community}>
              {communitySubs.map((sub) => (
                <button key={sub.id} type="button" role="tab"
                  aria-selected={communitySub === sub.id}
                  aria-label={subCounts[sub.id]
                    ? copy.communityTools.subtabCount
                      .replace('{label}', sub.label)
                      .replace('{count}', String(subCounts[sub.id]))
                    : sub.label}
                  className={communitySub === sub.id ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => selectCommunitySub(sub.id)}>
                  {sub.label}
                  {subCounts[sub.id] ? (
                    <span className="community-subtab-count" aria-hidden="true">
                      {subCounts[sub.id]}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            {communitySub === 'overview' ? (
              <div className="home-dashboard community-overview">
                <div className="batch45-overview-sort" style={{ order: 0 }}>
                  <div className="feed-chips" role="group"
                    aria-label={copy.batch45Tools.overviewSortLabel}>
                    {OVERVIEW_SORT_MODES.map((mode) => (
                      <button key={mode} type="button"
                        aria-pressed={overviewSort === mode}
                        className={overviewSort === mode
                          ? 'feed-chip is-on' : 'feed-chip'}
                        onClick={() => updateOverviewSort(mode)}>
                        {mode === 'recommended'
                          ? copy.batch45Tools.overviewRecommended
                          : mode === 'mine'
                            ? copy.batch45Tools.overviewMine
                            : mode === 'popular'
                              ? copy.batch45Tools.overviewPopular
                              : copy.batch45Tools.overviewFresh}
                      </button>
                    ))}
                  </div>
                  <p className="batch45-note">
                    {copy.batch45Tools.overviewNote}</p>
                </div>
                <div style={{ order: overviewOrder.weekly }}>
                <WeeklyBestPanel
                  posts={posts}
                  meetups={homeMeetups}
                  challenges={homeChallenges}
                  onOpenPost={openPost}
                  onOpenMeetup={(meetupId) => {
                    setMeetupFocusId(meetupId);
                    selectCommunitySub('meetups');
                  }}
                  onOpenChallenge={(challengeId) => {
                    setChallengeFocusId(challengeId);
                    selectCommunitySub('challenges');
                  }}
                />
                </div>
                <section className="home-section"
                  style={{ order: overviewOrder.myGroups }}
                  aria-label={copy.communityTools.myGroups}>
                  <div className="home-section-head">
                    <h2 className="home-section-title">{copy.communityTools.myGroups}</h2>
                    <button type="button" className="home-inline-link"
                      onClick={() => selectCommunitySub('groups')}>{copy.home.seeAll}</button>
                  </div>
                  {communityGroups === null ? (
                    <p className="feed-empty">{copy.feed.loading}</p>
                  ) : communityMyGroups.length === 0 ? (
                    <p className="feed-empty">{copy.communityTools.myGroupsEmpty}{' '}
                      <button type="button" className="home-inline-link"
                        onClick={() => setTab('explore')}>
                        {copy.communityTools.exploreGroups}</button>{' · '}
                      <button type="button" className="home-inline-link"
                        onClick={() => { setGroupCreateNonce((n) => n + 1); setGroupFocusId(null); selectCommunitySub('groups'); }}>
                        {copy.communityTools.createGroup}</button>
                    </p>
                  ) : (
                    <div className="home-card-list">
                      {communityMyGroups.map((group) => (
                        <button key={group.id} type="button" className="home-card"
                          onClick={() => { setGroupFocusId(group.id); selectCommunitySub('groups'); }}>
                          {group.coverUrl && <LazyImage className="home-card-cover" src={group.coverUrl} alt="" />}
                          <span className="home-card-main">
                            <strong>{group.name}</strong>
                            <span>{topicLabel(group.topic)}
                              {group.memberCount !== null && group.memberCount > 0
                                ? ` · ${copy.communityTools.members.replace('{count}', String(group.memberCount))}` : ''}
                              {group.seed ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                            <span>{group.nextStartsAt
                              ? copy.communityTools.nextMeetup.replace(
                                '{date}', formatDateTime(group.nextStartsAt, locale))
                              : copy.communityTools.noNextMeetup}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="home-section"
                  style={{ order: overviewOrder.myMeetups }}
                  aria-label={copy.communityTools.myMeetups}>
                  <div className="home-section-head">
                    <h2 className="home-section-title">{copy.communityTools.myMeetups}</h2>
                    <button type="button" className="home-inline-link"
                      onClick={() => selectCommunitySub('meetups')}>{copy.home.seeAll}</button>
                  </div>
                  {homeMeetups === null ? (
                    <p className="feed-empty">{copy.feed.loading}</p>
                  ) : communityMyMeetups.length === 0 ? (
                    <p className="feed-empty">{copy.communityTools.myMeetupsEmpty}{' '}
                      <button type="button" className="home-inline-link"
                        onClick={() => setTab('explore')}>
                        {copy.communityTools.exploreMeetups}</button>
                    </p>
                  ) : (
                    <div className="home-card-list">
                      {communityMyMeetups.map((meetup) => (
                        <button key={meetup.id} type="button" className="home-card"
                          onClick={() => { setMeetupFocusId(meetup.id); selectCommunitySub('meetups'); }}>
                          {meetup.coverUrl && <LazyImage className="home-card-cover" src={meetup.coverUrl} alt="" />}
                          <span className="home-card-main">
                            <strong>{meetup.title}</strong>
                            <span>{formatDateTime(meetup.startsAt, locale, meetup.timezone)}
                              {meetup.location ? ` · ${meetup.location}` : ''}</span>
                            <span>{meetup.communityName}
                              {meetup.mine ? ` · ${copy.communityTools.hosting}` : ''}
                              {meetup.waitlistedByMe ? ` · ${copy.communityTools.waitlisted}` : ''}
                              {meetup.seed ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="home-section"
                  style={{ order: overviewOrder.popular }}
                  aria-label={copy.communityTools.popularPosts}>
                  <div className="home-section-head">
                    <h2 className="home-section-title">{copy.communityTools.popularPosts}</h2>
                    <button type="button" className="home-inline-link"
                      onClick={() => selectCommunitySub('feed')}>{copy.communityTools.seeFeed}</button>
                  </div>
                  {posts === null ? (
                    <p className="feed-empty">{copy.feed.loading}</p>
                  ) : communityPopular.length === 0 ? (
                    <p className="feed-empty">{copy.communityTools.popularEmpty}</p>
                  ) : (
                    <div className="home-card-list">
                      {communityPopular.map((post) => (
                        <button key={post.id} type="button" className="home-card"
                          onClick={() => openPost(post)}>
                          {post.imageUrls[0] && <LazyImage className="home-card-cover" src={post.imageUrls[0]} alt="" />}
                          <span className="home-card-main">
                            <strong>{post.body}</strong>
                            <span>{post.displayName} · {relativeTime(post.createdAt, locale)}</span>
                            <span className="home-card-reason">
                              {copy.communityTools.reactions
                                .replace('{likes}', String(post.likeCount))
                                .replace('{comments}', String(post.commentCount))}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <section className="home-section"
                  style={{ order: overviewOrder.newGroups }}
                  aria-label={copy.communityTools.newGroups}>
                  <div className="home-section-head">
                    <h2 className="home-section-title">{copy.communityTools.newGroups}</h2>
                    <button type="button" className="home-inline-link"
                      onClick={() => selectCommunitySub('groups')}>{copy.home.seeAll}</button>
                  </div>
                  {communityGroups === null ? (
                    <p className="feed-empty">{copy.feed.loading}</p>
                  ) : communityNewGroups.length === 0 ? (
                    <p className="feed-empty">{copy.communityTools.newGroupsEmpty}{' '}
                      <button type="button" className="home-inline-link"
                        onClick={() => { setGroupCreateNonce((n) => n + 1); setGroupFocusId(null); selectCommunitySub('groups'); }}>
                        {copy.communityTools.createGroup}</button>
                    </p>
                  ) : (
                    <div className="home-card-list">
                      {communityNewGroups.map(({ group, reasons }) => (
                        <button key={group.id} type="button" className="home-card"
                          onClick={() => { recordSearchQualityEvent('recommendation-click'); setGroupFocusId(group.id); selectCommunitySub('groups'); }}>
                          {group.coverUrl && <LazyImage className="home-card-cover" src={group.coverUrl} alt="" />}
                          <span className="home-card-main">
                            <strong>{group.name}</strong>
                            <span>{topicLabel(group.topic)}
                              {group.upcomingCount > 0
                                ? ` · ${copy.communityTools.upcomingMeetups.replace('{count}', String(group.upcomingCount))}` : ''}</span>
                            {group.description && <span>{group.description}</span>}
                            <span className="home-card-reason">{newGroupReasonLabel(reasons)}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : communitySub === 'meetups' ? (
              <Suspense fallback={<div className="feed-skeleton" role="status" aria-label={copy.performance.loadingScreen}><div className="feed-skeleton-card" aria-hidden="true"><div className="feed-skeleton-line short" /><div className="feed-skeleton-photo" /><div className="feed-skeleton-line" /></div></div>}>
              <MeetupsScreen key={`meetups-${meetupCreateNonce}`}
                focusMeetupId={meetupFocusId}
                onOpenMember={(userId) => setMemberId(userId)}
                onMessageMember={(userId) => {
                  setMessageTarget({ kind: 'direct', userId });
                  setTab('messages');
                }}
                startCreating={meetupCreateNonce > 0}
                onOpenGroup={(communityId) => { setGroupFocusId(communityId); goCommunity('groups'); }}
                onOpenGroupChat={(communityId) => {
                  setMessageTarget({ kind: 'community', communityId });
                  setTab('messages');
                }} />
              </Suspense>
            ) : communitySub === 'groups' ? (
              <Suspense fallback={<div className="feed-skeleton" role="status" aria-label={copy.performance.loadingScreen}><div className="feed-skeleton-card" aria-hidden="true"><div className="feed-skeleton-line short" /><div className="feed-skeleton-photo" /><div className="feed-skeleton-line" /></div></div>}>
              <GroupsScreen key={`groups-${groupCreateNonce}`}
                focusGroupId={groupFocusId}
                startCreating={groupCreateNonce > 0}
                onOpenMeetup={(meetupId) => { setMeetupFocusId(meetupId); goCommunity('meetups'); }}
                onOpenMember={(userId) => setMemberId(userId)}
                onOpenGroupChat={(communityId) => {
                  setMessageTarget({ kind: 'community', communityId });
                  setTab('messages');
                }} />
              </Suspense>
            ) : communitySub === 'challenges' ? (
              <Suspense fallback={<div className="feed-skeleton" role="status" aria-label={copy.performance.loadingScreen}><div className="feed-skeleton-card" aria-hidden="true"><div className="feed-skeleton-line short" /><div className="feed-skeleton-photo" /><div className="feed-skeleton-line" /></div></div>}>
              <ChallengesScreen key={`challenges-${challengeCreateNonce}`}
                focusChallengeId={challengeFocusId}
                startCreating={challengeCreateNonce > 0} />
              </Suspense>
            ) : communitySub === 'shorts' ? (
              <Suspense fallback={<div className="feed-skeleton" role="status" aria-label={copy.performance.loadingScreen}><div className="feed-skeleton-card" aria-hidden="true"><div className="feed-skeleton-line short" /><div className="feed-skeleton-photo" /><div className="feed-skeleton-line" /></div></div>}>
              <ShortsScreen />
              </Suspense>
            ) : (
          <>
            <div className="feed-filter-bar">
              <div className="feed-chips feed-scope feed-tabs" role="tablist" aria-label={copy.feed.title}>
                {([
                  { id: 'foryou', label: copy.follow.tabForYou, on: scope === 'all' && feedSort === 'interests', act: () => { handleScope('all'); handleFeedSort('interests'); } },
                  { id: 'latest', label: copy.follow.tabLatest, on: scope === 'all' && feedSort === 'latest', act: () => { handleScope('all'); handleFeedSort('latest'); } },
                  { id: 'following', label: copy.follow.scopeFollowing, on: scope === 'following', act: () => handleScope('following') },
                ]).map((t) => (
                  <button key={t.id} type="button" role="tab" aria-selected={t.on}
                    className={t.on ? 'feed-chip is-on' : 'feed-chip'} onClick={t.act}>
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="feed-filter-divider" aria-hidden="true" />
              <div className="feed-chips feed-topics-row" role="tablist" aria-label={copy.feed.title}>
                <button type="button" role="tab" aria-selected={topic === 'all'}
                  className={topic === 'all' ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setTopic('all')}>{copy.feed.allTopics}</button>
                {topics.map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={topic === t}
                    className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
                    onClick={() => setTopic(t)}>{topicLabel(t)}</button>
                ))}
              </div>
            </div>

            <div className="feed-chips feed-sort-row" role="group"
              aria-label={copy.feedTools.sortLabel}>
              {FEED_SORTS.map((value) => (
                <button key={value} type="button" aria-pressed={feedSort === value}
                  className={feedSort === value ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => handleFeedSort(value)}>
                  {value === 'latest' ? copy.feedTools.sortLatest
                    : value === 'popular' ? copy.feedTools.sortPopular
                    : copy.feedTools.sortInterests}
                </button>
              ))}
              <button type="button" className="feed-chip feed-refresh"
                disabled={feedRefreshing || posts === null}
                onClick={() => void refreshFeed('apply')}>
                {feedRefreshing
                  ? copy.batch11Tools.feedRefreshing
                  : copy.batch11Tools.feedRefresh}
              </button>
            </div>

            <Suspense fallback={null}>
              <TrendingHashtagsPanel posts={posts} onPick={openHashtag} />
            </Suspense>

            <Suspense fallback={null}>
              <HashtagAuthorsPanel
                posts={posts}
                onOpenMember={(userId) => setMemberId(userId)}
                onPickHashtag={openHashtag}
              />
            </Suspense>

            <Suspense fallback={null}>
              <HashtagAuthorRankPanel
                posts={posts}
                onOpenMember={(userId) => setMemberId(userId)}
                onPickHashtag={openHashtag}
              />
            </Suspense>

            {scope === 'following' && (
              <Suspense fallback={null}>
                <FollowingSummaryPanel
                  posts={posts}
                  onOpenAuthor={(authorId) => openAuthor(authorId, false)}
                  onPickTopic={setTopic}
                  topicLabel={topicLabel}
                />
              </Suspense>
            )}

            <TopicCollectionsPanel
              posts={posts}
              selectedTopic={topic}
              onSelectTopic={setTopic}
              topicLabel={topicLabel}
            />

            <Suspense fallback={null}>
              <PhotoPostCollectionPanel
                posts={posts}
                topicLabel={topicLabel}
                onOpenPost={openPost}
              />
            </Suspense>

            <Suspense fallback={null}>
              <PhotoAuthorsPanel
                posts={posts}
                onOpenMember={(userId) => setMemberId(userId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <PhotoTopicSummaryPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <PhotoHashtagSummaryPanel
                posts={posts}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <ChPanel
                posts={posts}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>
            <Suspense fallback={null}>
              <HcrPanel
                posts={posts}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>
            <Suspense fallback={null}>
              <ThsPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <PthsPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <CthsPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <FhtrPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onPickHashtag={openHashtag}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <CommentTopicSummaryPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <TopicCommentRankPanel
                posts={posts}
                topicLabel={topicLabel}
                onPickTopic={setTopic}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <CommentHeavyPanel
                posts={posts}
                topicLabel={topicLabel}
                onOpenPost={(postId) => void openPostById(postId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <AuthorActivityPanel
                posts={posts}
                topicLabel={topicLabel}
                onOpenMember={(userId) => setMemberId(userId)}
              />
            </Suspense>

            <Suspense fallback={null}>
              <TopicAuthorRankPanel
                posts={posts}
                topicLabel={topicLabel}
                onOpenMember={(userId) => setMemberId(userId)}
                onPickTopic={setTopic}
              />
            </Suspense>

            {newPostCount > 0 && pendingFeed && (
              <button type="button" className="feed-new-posts-badge"
                aria-label={copy.batch11Tools.feedNewPostsAction}
                onClick={showPendingFeed}>
                {copy.batch11Tools.feedNewPosts
                  .replace('{count}', String(newPostCount))}
              </button>
            )}
            {feedRefreshError && (
              <p className="feed-compose-error" role="alert">
                {copy.batch11Tools.feedRefreshError}
              </p>
            )}

            {isSample && posts && (
              <p className="feed-sample-note">{copy.feed.sampleNote}{' '}
                {copy.emptyState.sampleCta}{' '}
                <button type="button" className="home-inline-link"
                  onClick={startWriting}>{copy.emptyState.writePost}</button>
              </p>
            )}
            {likeError && <p className="feed-compose-error" role="alert">{copy.feed.likeError}</p>}
            {slowConnection && (
              <p className="feed-sample-note" role="status">{copy.performance.slowNetwork}</p>
            )}

            {failed ? (
              <section className="feed-error" role="alert">
                <p>{scope === 'following' ? copy.follow.followingLoadError : copy.feed.loadError}</p>
                <button type="button" onClick={() => void load(scope)}>{copy.feed.retry}</button>
              </section>
            ) : posts === null ? (
              <div className="feed-skeleton" role="status" aria-label={copy.feed.loading}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="feed-skeleton-card">
                    <div className="feed-skeleton-line short" />
                    <div className="feed-skeleton-photo" />
                    <div className="feed-skeleton-line" />
                    <div className="feed-skeleton-line" />
                  </div>
                ))}
              </div>
            ) : visible.length === 0 ? (
              <EmptyState
                title={scope === 'following' && topic === 'all'
                  ? copy.emptyState.followingTitle
                  : copy.emptyState.feedTitle}
                body={scope === 'following' && topic === 'all'
                  ? copy.emptyState.followingBody
                  : copy.emptyState.feedBody}
                actionLabel={copy.emptyState.writePost}
                onAction={startWriting}
                secondaryLabel={copy.emptyState.exploreMeetups}
                onSecondary={() => goCommunity('meetups')}
              />
            ) : (
              <>
              <div className="feed-list">
                {windowedVisible.map((post, index) => (
                  <PostCard key={post.id} post={post} locale={locale} copy={copy} sponsored={sponsoredIds.has(post.id)}
                    imagePriority={index === 0}
                    onToggleLike={(p) => void handleToggleLike(p)} onOpen={openPost}
                    onReport={setReportTarget}
                    onBlock={(p) => void handleBlockAuthor(p.authorId)}
                    onOpenAuthor={(p) => openAuthor(p.authorId, p.mine)}
                    onEdit={startEditPost}
                    onDelete={setDeleteTarget}
                    onToggleSave={(p) => void handleToggleSave(p)}
                    onShare={(p) => void handleShare(p)}
                    onHide={handleHidePost}
                    onNotInterested={handleNotInterested}
                    onTogglePin={(p) => void handleTogglePin(p)}
                    onOpenMedia={openMedia}
                      onOpenHashtag={openHashtag}
                      onOpenMention={openMention} />
                ))}
              </div>
              {visibleCount < visible.length && (
                <>
                  <div ref={feedSentinelRef} aria-hidden="true" />
                  <button type="button" className="feed-load-more"
                    onClick={() => setVisibleCount((current) => nextVisibleCount(current, visible.length))}>
                    {copy.performance.loadMore}
                  </button>
                </>
              )}
              </>
            )}
          </>
            )}
          </>
        ) : (
          <div className="home-dashboard home-dark">
            <section className="home-hero" aria-label={copy.direction169.heroTitle}>
              <img className="home-hero-bg" src={`${import.meta.env.BASE_URL}assets/home-hero-calm.svg`} alt="" />
              <div className="home-hero-copy">
                <p className="home-hero-eyebrow">— {copy.direction169.heroEyebrow}</p>
                <h2>{copy.direction171.heroTitleA}<br />{copy.direction171.heroTitleB} <em>{copy.direction171.heroTitleGold}</em>{copy.direction171.heroTitleC}</h2>
                <p className="home-hero-body">{copy.direction171.heroBody}</p>
                <p className="home-hero-sub">{copy.direction171.heroSub}</p>
                <div className="home-hero-actions">
                  <button type="button" className="home-hero-cta"
                    onClick={() => goCommunity('meetups')}>
                    {copy.direction169.heroCta} <span aria-hidden="true">→</span></button>
                  <button type="button" className="home-hero-ghost"
                    onClick={() => setTab('explore')}>
                    {copy.direction171.heroAbout}</button>
                </div>
                <ul className="home-hero-stats">
                  <li><strong>{homeMeetups?.length ?? '—'}</strong><span>{copy.direction171.statMeetups}</span></li>
                  <li><strong>{homeChallenges?.length ?? '—'}</strong><span>{copy.direction171.statChallenges}</span></li>
                  <li><strong>{posts?.length ?? '—'}</strong><span>{copy.direction171.statPosts}</span></li>
                </ul>
              </div>
              <figure className="home-hero-quote">
                <blockquote>“{copy.direction171.quote}”</blockquote>
                <figcaption>— {copy.direction171.quoteBy}</figcaption>
              </figure>
              <p className="home-hero-scroll" aria-hidden="true">SCROLL ⌄</p>
            </section>

            <section className="home-gather" aria-label={copy.direction171.gatherTitle}>
              <div className="home-gather-head">
                <div>
                  <p className="home-eyebrow">{copy.direction171.gatherEyebrow}</p>
                  <h2>{copy.direction171.gatherTitle}</h2>
                </div>
                <div className="home-gather-side">
                  <p>{copy.direction171.gatherBody}</p>
                  <button type="button" className="home-gather-all"
                    onClick={() => goCommunity('meetups')}>
                    {copy.direction171.gatherAll} <span aria-hidden="true">→</span></button>
                </div>
              </div>
              <Carousel label={copy.direction172.carouselLabel}
                prevLabel={copy.direction172.prev} nextLabel={copy.direction172.next}>
                {(recommendedMeetups.length > 0 ? recommendedMeetups.slice(0, 3) : []).map((m, i) => (
                  <button key={m.id} type="button" className="home-gather-card"
                    onClick={() => { recordSearchQualityEvent('recommendation-click'); setMeetupFocusId(m.id); goCommunity('meetups'); }}>
                    <span className="home-gather-photo">
                      <img src={m.coverUrl ?? [`${import.meta.env.BASE_URL}assets/home-card-ballet.svg`, `${import.meta.env.BASE_URL}assets/home-card-cooking.svg`, `${import.meta.env.BASE_URL}assets/home-card-language.svg`][i % 3]} alt="" loading="lazy" />
                      <span className="home-gather-badge">{topicLabel(m.topic)}{(m.sample || m.seed) ? ` · ${copy.feed.sampleBadge}` : ''}</span>
                      <span className="home-gather-heart" aria-hidden="true">♡</span>
                    </span>
                    <span className="home-gather-main">
                      <Tooltip label={m.priceKrw > 0 ? copy.direction172.paidTip : copy.direction172.freeTip}>
                        <span className="home-eyebrow">{m.priceKrw > 0 ? copy.direction169.paid : copy.direction169.free}</span>
                      </Tooltip>
                      <strong>{m.title}</strong>
                      <span className="home-gather-desc">{m.description}</span>
                      <span className="home-gather-meta">
                        <span>{m.location || copy.direction171.noPlace}</span>
                        <span>{formatDateTime(m.startsAt, locale, m.timezone)}</span>
                      </span>
                      <span className="home-gather-price">
                        <span>{m.priceKrw > 0 ? `${m.priceKrw.toLocaleString()}${copy.direction171.won}` : copy.direction169.free}</span>
                        <span className="home-gather-arrow" aria-hidden="true">→</span>
                      </span>
                    </span>
                  </button>
                ))}
                {recommendedMeetups.length === 0 && copy.direction171.sampleCards.map((card, i) => (
                  <button key={card.title} type="button" className="home-gather-card"
                    onClick={() => goCommunity('meetups')}>
                    <span className="home-gather-photo">
                      <img src={[`${import.meta.env.BASE_URL}assets/home-card-ballet.svg`, `${import.meta.env.BASE_URL}assets/home-card-cooking.svg`, `${import.meta.env.BASE_URL}assets/home-card-language.svg`][i % 3]} alt="" loading="lazy" />
                      <span className="home-gather-badge">{card.badge} · {copy.feed.sampleBadge}</span>
                      <span className="home-gather-heart" aria-hidden="true">♡</span>
                    </span>
                    <span className="home-gather-main">
                      <span className="home-eyebrow">{card.eyebrow}</span>
                      <strong>{card.title}</strong>
                      <span className="home-gather-desc">{card.body}</span>
                      <span className="home-gather-meta"><span>{card.place}</span><span>{card.when}</span></span>
                      <span className="home-gather-price"><span>{card.price}</span>
                        <span className="home-gather-arrow" aria-hidden="true">→</span></span>
                    </span>
                  </button>
                ))}
              </Carousel>
            </section>

            <Reveal><section className="home-bento" aria-label={copy.direction172.bentoTitle}>
              <p className="home-eyebrow">{copy.direction172.bentoEyebrow}</p>
              <h2>{copy.direction172.bentoTitle}</h2>
              <Tabs label={copy.direction172.bentoTitle} active={bentoTab} onSelect={setBentoTab}
                items={[
                  { id: 'help', label: copy.direction172.tabHelp },
                  { id: 'knowhow', label: copy.direction172.tabKnowhow },
                  { id: 'meetup', label: copy.direction172.tabMeetup },
                ]} />
              <div className="home-bento-grid">
                <button type="button" className={`home-bento-tile is-wide${bentoTab === 'help' ? ' is-on' : ''}`}
                  onClick={() => goCommunity('meetups')}>
                  <span className="home-eyebrow">{copy.direction172.tabHelp}</span>
                  <strong>{copy.direction172.bentoHelpTitle}</strong>
                  <span>{copy.direction172.bentoHelpBody}</span>
                </button>
                <button type="button" className={`home-bento-tile${bentoTab === 'knowhow' ? ' is-on' : ''}`}
                  onClick={() => goCommunity('feed')}>
                  <span className="home-eyebrow">{copy.direction172.tabKnowhow}</span>
                  <strong>{copy.direction172.bentoKnowhowTitle}</strong>
                  <span>{copy.direction172.bentoKnowhowBody}</span>
                </button>
                <button type="button" className={`home-bento-tile${bentoTab === 'meetup' ? ' is-on' : ''}`}
                  onClick={() => goCommunity('meetups')}>
                  <span className="home-eyebrow">{copy.direction172.tabMeetup}</span>
                  <strong>{copy.direction172.bentoMeetupTitle}</strong>
                  <span>{copy.direction172.bentoMeetupBody}</span>
                </button>
                <button type="button" className="home-bento-tile"
                  onClick={() => { setTab('notifications'); setComposing(false); setSelectedId(null); setMemberId(null); }}>
                  <span className="home-eyebrow">{copy.direction169.eventNews}</span>
                  <strong>{copy.direction172.bentoEventTitle}</strong>
                  <span>{copy.direction172.bentoEventBody}</span>
                </button>
              </div>
            </section></Reveal>

            <section className="home-features" aria-label={copy.direction171.featureTitle}>
              {copy.direction171.features.map((f) => (
                <div key={f.title} className="home-feature">
                  <span className="home-feature-icon" aria-hidden="true">{f.icon}</span>
                  <strong>{f.title}</strong><p>{f.body}</p>
                </div>
              ))}
            </section>
            {nudge && (
              <section className="home-section onboarding-nudge"
                aria-label={nudge === 'pick'
                  ? copy.onboardingTools.nudgePickTitle
                  : copy.onboardingTools.nudgeAddTitle}>
                <h2 className="home-section-title">
                  {nudge === 'pick'
                    ? copy.onboardingTools.nudgePickTitle
                    : copy.onboardingTools.nudgeAddTitle}
                </h2>
                <p className="onboarding-hint">
                  {nudge === 'pick'
                    ? copy.onboardingTools.nudgePickBody
                    : copy.onboardingTools.nudgeAddBody}
                </p>
                <div className="onboarding-nudge-actions">
                  <button type="button" className="button button--primary"
                    onClick={() => setOnboardingRedo(true)}>
                    {copy.onboardingTools.nudgeAction}
                  </button>
                  <button type="button" className="home-inline-link"
                    onClick={dismissNudge}>
                    {copy.onboardingTools.nudgeDismiss}
                  </button>
                </div>
              </section>
            )}
            {onboardingPicks.length > 0 && (
              <section className="home-section onboarding-picks"
                aria-label={copy.onboardingTools.firstPicksTitle}>
                    <h3 className="onboarding-picks-title">
                      {copy.onboardingTools.firstPicksTitle}
                    </h3>
                    <p className="onboarding-hint">
                      {copy.onboardingTools.firstPicksBody}
                    </p>
                    <div className="home-card-list">
                      {onboardingPicks.map((pick) => (
                        <button key={`${pick.kind}-${pick.item.id}`} type="button"
                          className="home-card"
                          onClick={() => {
                            recordSearchQualityEvent('recommendation-click');
                            if (pick.kind === 'meetup') {
                              setMeetupFocusId(pick.item.id); goCommunity('meetups');
                            } else if (pick.kind === 'group') {
                              setGroupFocusId(pick.item.id); goCommunity('groups');
                            } else {
                              setChallengeFocusId(pick.item.id); goCommunity('challenges');
                            }
                          }}>
                          {pick.item.coverUrl && (
                            <LazyImage className="home-card-cover"
                              src={pick.item.coverUrl} alt="" />
                          )}
                          <span className="home-card-main">
                            <span className="home-card-kicker">
                              {pick.kind === 'meetup' ? copy.onboardingTools.pickMeetup
                                : pick.kind === 'group' ? copy.onboardingTools.pickGroup
                                : copy.onboardingTools.pickChallenge}
                            </span>
                            <strong>{pick.kind === 'group'
                              ? pick.item.name : pick.item.title}</strong>
                            <span className="home-card-reason">
                              {reasonLabel(pick.reasons)}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
              </section>
            )}
            <div className="home-customize-row">
              <button type="button" className="home-inline-link"
                onClick={() => setCustomizeOpen(true)}>
                {copy.homeTools.customize}</button>
            </div>
            {visibleHomeSections(homeLayout).map((id) => (
              <Fragment key={id}>{homeSectionNodes[id]}</Fragment>
            ))}
            <Reveal index={1}><section className="home-faq" aria-label={copy.direction172.faqTitle}>
              <p className="home-eyebrow">{copy.direction172.faqEyebrow}</p>
              <h2>{copy.direction172.faqTitle}</h2>
              <Accordion label={copy.direction172.faqTitle} items={copy.direction172.faq} />
            </section></Reveal>
            <section className="home-host" aria-label={copy.direction171.hostTitle}>
              <img className="home-host-bg" src={`${import.meta.env.BASE_URL}assets/home-host-photo.svg`} alt="" loading="lazy" />
              <p className="home-eyebrow">{copy.direction171.hostEyebrow}</p>
              <h2>{copy.direction171.hostTitle}</h2>
              <p>{copy.direction171.hostBody}</p>
              <button type="button" className="home-hero-cta"
                onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                {copy.direction171.hostCta} <span aria-hidden="true">→</span></button>
            </section>
            <footer className="home-footer">
              <strong>MOAFANS<span>MORE OF US</span></strong>
              <span>{copy.direction171.footer}</span>
            </footer>
          </div>
        )}
      </main>

      {viewer && (() => {
        const viewerPost = (posts ?? []).find((item) => item.id === viewer.postId);
        return viewerPost ? (
          <MediaViewer images={viewerPost.imageUrls} index={viewer.index} copy={copy}
            onStep={stepViewer} onClose={() => setViewer(null)} />
        ) : null;
      })()}

      {deleteTarget && (
        <Modal label={copy.feed.deleteTitle} onClose={() => setDeleteTarget(null)}>
          <div ref={deleteDialogRef}>
            <h3>{copy.feed.deleteTitle}</h3>
            <p>{copy.feed.deleteBody}</p>
            <div className="auth-modal-actions">
              <button type="button" className="button" disabled={deleting}
                onClick={() => setDeleteTarget(null)}>
                {copy.feed.deleteCancel}
              </button>
              <button type="button" className="button button--primary" disabled={deleting}
                onClick={() => void handleDeletePost()}>
                {deleting ? copy.feed.deleting : copy.feed.deleteConfirm}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {reportTarget && (
        <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />
      )}

      {customizeOpen && (
        <div className="auth-modal-backdrop" role="presentation"
          onClick={() => setCustomizeOpen(false)}>
          <section className="auth-modal home-customize" role="dialog" aria-modal="true"
            aria-label={copy.homeTools.customizeTitle}
            onClick={(event) => event.stopPropagation()}>
            <h3>{copy.homeTools.customizeTitle}</h3>
            <p className="onboarding-hint">{copy.homeTools.customizeHint}</p>
            <ul className="home-customize-list">
              {homeLayout.order.map((id, index) => {
                const hidden = homeLayout.hidden.includes(id);
                const label = homeSectionLabel(id);
                return (
                  <li key={id} className={hidden ? 'is-hidden' : ''}>
                    <span className="home-customize-name">{label}
                      {hidden && <span className="home-customize-badge">{copy.homeTools.hiddenBadge}</span>}
                    </span>
                    <span className="home-customize-actions">
                      <button type="button" disabled={index === 0}
                        aria-label={copy.homeTools.moveUp.replace('{section}', label)}
                        onClick={() => updateHomeLayout(moveHomeSection(homeLayout, id, -1))}>↑</button>
                      <button type="button" disabled={index === homeLayout.order.length - 1}
                        aria-label={copy.homeTools.moveDown.replace('{section}', label)}
                        onClick={() => updateHomeLayout(moveHomeSection(homeLayout, id, 1))}>↓</button>
                      <button type="button"
                        aria-label={(hidden ? copy.homeTools.showSection : copy.homeTools.hideSection).replace('{section}', label)}
                        onClick={() => updateHomeLayout(toggleHomeSection(homeLayout, id))}>
                        {hidden ? copy.homeTools.showSection.replace('{section}', '') : copy.homeTools.hideSection.replace('{section}', '')}
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="auth-modal-actions">
              <button type="button" className="button" disabled={isDefaultHomeLayout(homeLayout)}
                onClick={() => updateHomeLayout(DEFAULT_HOME_LAYOUT)}>
                {copy.homeTools.resetLayout}</button>
              <button type="button" className="button button--primary"
                onClick={() => setCustomizeOpen(false)}>{copy.homeTools.done}</button>
            </div>
          </section>
        </div>
      )}

      {createOpen && (
        <div className="auth-modal-backdrop" role="presentation"
          onClick={() => setCreateOpen(false)}>
          <section className="auth-modal create-sheet" ref={createSheetRef} role="dialog" aria-modal="true"
            aria-label={copy.home.create} tabIndex={-1}
            onClick={(event) => event.stopPropagation()}>
            <h3>{copy.home.create}</h3>
            <div className="create-sheet-options">
              <button type="button" className="create-sheet-option"
                onClick={() => { setCreateOpen(false); setComposing(true); setMemberId(null); setSelectedId(null); }}>
                {copy.home.createPost}
              </button>
              <button type="button" className="create-sheet-option"
                onClick={() => { setMeetupCreateNonce((n) => n + 1); goCommunity('meetups'); }}>
                {copy.home.createMeetup}
              </button>
              <button type="button" className="create-sheet-option"
                onClick={() => { setGroupCreateNonce((n) => n + 1); setGroupFocusId(null); goCommunity('groups'); }}>
                {copy.home.createGroup}
              </button>
              <button type="button" className="create-sheet-option"
                onClick={() => { setChallengeCreateNonce((n) => n + 1); goCommunity('challenges'); }}>
                {copy.home.createChallenge}
              </button>
              <button type="button" className="create-sheet-option is-cancel"
                onClick={() => setCreateOpen(false)}>
                {copy.home.createCancel}
              </button>
            </div>
          </section>
        </div>
      )}

      {shortcutsOpen && (
        <div className="auth-modal-backdrop" role="presentation"
          onClick={() => setShortcutsOpen(false)}>
          <section className="auth-modal shortcut-dialog" ref={shortcutsDialogRef}
            role="dialog" aria-modal="true" aria-label={copy.keyboardTools.title}
            tabIndex={-1} onClick={(event) => event.stopPropagation()}>
            <h2>{copy.keyboardTools.title}</h2>
            <p className="feed-sample-note">{copy.keyboardTools.hint}</p>
            <ShortcutList />
            <div className="auth-modal-actions">
              <button type="button" className="button button--primary"
                onClick={() => setShortcutsOpen(false)}>
                {copy.keyboardTools.close}</button>
            </div>
          </section>
        </div>
      )}

      <nav className="feed-bottom-nav" aria-label={copy.primaryNavigation}>
        {([
          { id: 'home' as const, label: copy.feed.navHome },
          { id: 'explore' as const, label: copy.explore.nav },
        ]).map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            aria-keyshortcuts={shortcutFor(t.id).ariaKeys}
            className={tab === t.id ? 'is-on' : ''}
            onClick={() => { setTab(t.id); setComposing(false); setSelectedId(null); setMemberId(null); }}>
            <TabIcon tab={t.id} />
            <span className="feed-tab-label">{t.label}</span>
          </button>
        ))}
        <button type="button" className="feed-create-tab" aria-label={copy.home.create}
          aria-keyshortcuts={shortcutFor('create').ariaKeys}
          aria-haspopup="dialog" aria-expanded={createOpen}
          onClick={() => setCreateOpen(true)}>
          <span className="feed-create-icon"><TabIcon tab="create" /></span>
          <span className="feed-tab-label">{copy.home.create}</span>
        </button>
        {([
          { id: 'community' as const, label: copy.home.community },
          { id: 'profile' as const, label: copy.home.my },
        ]).map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined}
            aria-keyshortcuts={shortcutFor(t.id).ariaKeys}
            className={tab === t.id ? 'is-on' : ''}
            onClick={() => { setTab(t.id); setComposing(false); setSelectedId(null); setMemberId(null); }}>
            <TabIcon tab={t.id} />
            <span className="feed-tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
