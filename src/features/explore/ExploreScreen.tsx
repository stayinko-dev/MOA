import {
  Suspense, lazy, useCallback, useEffect, useRef, useState,
} from 'react';
import { useLocale } from '../../i18n/locale';
import { POST_TOPICS, type FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';
import { formatDateTime } from '../../lib/datetime';
import {
  EXPLORE_CATEGORIES, getExploreCategory, getExploreHome,
  getPopularTopics, searchChallenges, searchMeetups,
  searchMembers, searchPosts,
  type ExploreCategoryDetail, type ExploreFilters, type ExploreHome,
  type ExploreMember, type ExploreSort,
} from './exploreApi';
import {
  buildCalendarMonth, groupMeetupsByRegion, localDateKey, meetupsOnDate,
  shiftMonth,
} from './exploreBrowse';
import type { Group } from '../meetups/meetupsApi';
import {
  emptySearchSuggestions, recordSearchQualityEvent,
} from './searchQuality';
import {
  EXPLORE_FAVORITES_KEY, MAX_FAVORITE_CATEGORIES, MAX_FAVORITE_REGIONS,
  hasFavorites, parseExploreFavorites, serializeExploreFavorites,
  toggleFavoriteCategory, toggleFavoriteRegion,
  type ExploreFavorites,
} from '../batch/batch5Tools';
import {
  MemberDiscoveryBar, PopularHashtagsPanel,
} from '../batch/Batch7Panels';
import { getMyDiscoveryProfile } from '../batch/batch7Api';
import {
  InterestTrendsPanel, MeetupRecommendPanel,
} from '../batch/Batch9Panels';
import { RegionStatsPanel } from '../batch/Batch13Panels';
import { RegionCardsPanel } from '../batch/Batch33Panels';
import { RegionWeekPanel } from '../batch/Batch49Panels';
import { ExploreEmptyRecs } from '../batch/Batch41Panels';
import type { EmptyRecCandidate, EmptyRecPick } from '../batch/batch41Tools';
import { CategoryPopularsPanel } from '../batch/Batch36Panels';
// Batch unit 52: category detail summary loads with the detail.
const CategoryDetailSummaryPanel = lazy(() =>
  import('../batch/Batch52Panels')
    .then((m) => ({ default: m.CategoryDetailSummaryPanel })));

// Batch unit 53: search topics panel loads with the explore home.
const SearchTopicsPanel = lazy(() =>
  import('../batch/Batch53Panels')
    .then((m) => ({ default: m.SearchTopicsPanel })));
// Batch unit 54: free meetups load with the explore home.
const FreeMeetupsPanel = lazy(() =>
  import('../batch/Batch54Panels')
    .then((m) => ({ default: m.FreeMeetupsPanel })));
// Batch unit 55: weekly challenges load with the explore home.
const WeeklyChallengesPanel = lazy(() =>
  import('../batch/Batch55Panels')
    .then((m) => ({ default: m.WeeklyChallengesPanel })));
// Batch unit 56: closing-soon meetups load with the explore home.
const ClosingSoonPanel = lazy(() =>
  import('../batch/Batch56Panels')
    .then((m) => ({ default: m.ClosingSoonPanel })));
// Batch unit 57: new groups load with the explore home.
const NewGroupsPanel = lazy(() =>
  import('../batch/Batch57Panels')
    .then((m) => ({ default: m.NewGroupsPanel })));
// Batch unit 58: groups by region under new groups.
const GroupsByRegionPanel = lazy(() =>
  import('../batch/Batch58Panels')
    .then((m) => ({ default: m.GroupsByRegionPanel })));
// Batch unit 59: popular meetup topics under groups by region.
const PopularMeetupTopicsPanel = lazy(() =>
  import('../batch/Batch59Panels')
    .then((m) => ({ default: m.PopularMeetupTopicsPanel })));
// Batch unit 60: meetups starting today under popular topics.
const TodayMeetupsPanel = lazy(() =>
  import('../batch/Batch60Panels')
    .then((m) => ({ default: m.TodayMeetupsPanel })));
// Batch unit 61: weekend challenges under today's meetups.
const WeekendChallengesPanel = lazy(() =>
  import('../batch/Batch61Panels')
    .then((m) => ({ default: m.WeekendChallengesPanel })));
// Batch unit 62: new meetups under weekend challenges.
const NewMeetupsPanel = lazy(() =>
  import('../batch/Batch62Panels')
    .then((m) => ({ default: m.NewMeetupsPanel })));
// Batch unit 63: my-region meetups under new meetups.
const MyRegionMeetupsPanel = lazy(() =>
  import('../batch/Batch63Panels')
    .then((m) => ({ default: m.MyRegionMeetupsPanel })));
// Batch unit 64: challenges by category under my-region meetups.
const ChallengesByCategoryPanel = lazy(() =>
  import('../batch/Batch64Panels')
    .then((m) => ({ default: m.ChallengesByCategoryPanel })));
// Batch unit 65: groups by category under challenges by category.
const GroupsByCategoryPanel = lazy(() =>
  import('../batch/Batch65Panels')
    .then((m) => ({ default: m.GroupsByCategoryPanel })));
// Batch unit 66: group activity ranking under groups by category.
const GroupActivityRankPanel = lazy(() =>
  import('../batch/Batch66Panels')
    .then((m) => ({ default: m.GroupActivityRankPanel })));
// Batch unit 67: meetup region ranking under group activity.
const MeetupRegionRankPanel = lazy(() =>
  import('../batch/Batch67Panels')
    .then((m) => ({ default: m.MeetupRegionRankPanel })));
// Batch unit 68: challenge category ranking under meetup regions.
const ChallengeCategoryRankPanel = lazy(() =>
  import('../batch/Batch68Panels')
    .then((m) => ({ default: m.ChallengeCategoryRankPanel })));
// Batch unit 69: meetup topic ranking under challenge topics.
const MeetupTopicRankPanel = lazy(() =>
  import('../batch/Batch69Panels')
    .then((m) => ({ default: m.MeetupTopicRankPanel })));
// Batch unit 70: group region ranking under meetup topics.
const ExploreGroupRegionPanel = lazy(() =>
  import('../batch/Batch70Panels')
    .then((m) => ({ default: m.ExploreGroupRegionPanel })));
// Batch unit 71: meetup category ranking under group regions.
const MeetupCategoryRankPanel = lazy(() =>
  import('../batch/Batch71Panels')
    .then((m) => ({ default: m.MeetupCategoryRankPanel })));
// Batch unit 72: group topic ranking under meetup categories.
const GroupTopicRankPanel = lazy(() =>
  import('../batch/Batch72Panels')
    .then((m) => ({ default: m.GroupTopicRankPanel })));
// Batch unit 73: meetup region trend under group topic ranking.
const MeetupRegionTrendPanel = lazy(() =>
  import('../batch/Batch73Panels')
    .then((m) => ({ default: m.MeetupRegionTrendPanel })));
// Batch unit 74: challenge regions under meetup region trend.
const ChallengeRegionsPanel = lazy(() =>
  import('../batch/Batch74Panels')
    .then((m) => ({ default: m.ChallengeRegionsPanel })));
// Batch unit 75: meetup category trend under challenge regions.
const MeetupCategoryTrendPanel = lazy(() =>
  import('../batch/Batch75Panels')
    .then((m) => ({ default: m.MeetupCategoryTrendPanel })));
// Batch unit 76: group topic trend under meetup category trend.
const GroupTopicTrendPanel = lazy(() =>
  import('../batch/Batch76Panels')
    .then((m) => ({ default: m.GroupTopicTrendPanel })));
// Batch unit 77: challenge category trend under group topic trend.
const ChallengeCategoryTrendPanel = lazy(() =>
  import('../batch/Batch77Panels')
    .then((m) => ({ default: m.ChallengeCategoryTrendPanel })));
// Batch unit 78: region x category ranking under category trend.
const RegionCategoryRankPanel = lazy(() =>
  import('../batch/Batch78Panels')
    .then((m) => ({ default: m.RegionCategoryRankPanel })));
// Batch unit 79: group region trend under region x category.
const GroupRegionTrendPanel = lazy(() =>
  import('../batch/Batch79Panels')
    .then((m) => ({ default: m.GroupRegionTrendPanel })));
// Batch unit 80: meetup topic trend under group region trend.
const MeetupTopicTrendPanel = lazy(() =>
  import('../batch/Batch80Panels')
    .then((m) => ({ default: m.MeetupTopicTrendPanel })));
// Batch unit 81: challenge region trend under meetup topic trend.
const ChallengeRegionTrendPanel = lazy(() =>
  import('../batch/Batch81Panels')
    .then((m) => ({ default: m.ChallengeRegionTrendPanel })));
// Batch unit 82: group topic x region ranking under region trend.
const GroupTopicRegionRankPanel = lazy(() =>
  import('../batch/Batch82Panels')
    .then((m) => ({ default: m.GroupTopicRegionRankPanel })));
// Batch unit 83: category x region trend under topic x region.
const CategoryRegionTrendPanel = lazy(() =>
  import('../batch/Batch83Panels')
    .then((m) => ({ default: m.CategoryRegionTrendPanel })));
// Batch unit 84: challenge category x region ranking under trend.
const ChallengeCategoryRegionRankPanel = lazy(() =>
  import('../batch/Batch84Panels')
    .then((m) => ({ default: m.ChallengeCategoryRegionRankPanel })));
// Batch unit 85: group topic x region trend under ranking.
const GroupTopicRegionTrendPanel = lazy(() =>
  import('../batch/Batch85Panels')
    .then((m) => ({ default: m.GroupTopicRegionTrendPanel })));
// Batch unit 86: meetup topic x region ranking under trend.
const MtrPanel = lazy(() =>
  import('../batch/Batch86Panels')
    .then((m) => ({ default: m.MtrPanel })));
// Batch unit 87: challenge topic x region ranking under it.
const CtrPanel = lazy(() =>
  import('../batch/Batch87Panels')
    .then((m) => ({ default: m.CtrPanel })));
// Batch unit 88: group topic x region rank trend under it.
const GtrtPanel = lazy(() =>
  import('../batch/Batch88Panels')
    .then((m) => ({ default: m.GtrtPanel })));
// Batch unit 89: meetup topic x region rank trend under it.
const MtrtPanel = lazy(() =>
  import('../batch/Batch89Panels')
    .then((m) => ({ default: m.MtrtPanel })));
// Batch unit 90: challenge topic-region rank trend under it.
const CtrtPanel = lazy(() =>
  import('../batch/Batch90Panels')
    .then((m) => ({ default: m.CtrtPanel })));
// Batch unit 91: group topic-region follow summary under it.
const GtrfsPanel = lazy(() =>
  import('../batch/Batch91Panels')
    .then((m) => ({ default: m.GtrfsPanel })));
// Batch unit 92: meetup topic-region follow summary under it.
const MtrfsPanel = lazy(() =>
  import('../batch/Batch92Panels')
    .then((m) => ({ default: m.MtrfsPanel })));
// Batch unit 93: challenge topic-region follow under it.
const CtrfsPanel = lazy(() =>
  import('../batch/Batch93Panels')
    .then((m) => ({ default: m.CtrfsPanel })));
// Batch unit 94: group topic-region-interest under it.
const GtriPanel = lazy(() =>
  import('../batch/Batch94Panels')
    .then((m) => ({ default: m.GtriPanel })));

// Batch unit 95: meetup topic-region-interest under group topic-region-interest.
const MtriPanel = lazy(() =>
  import('../batch/Batch95Panels')
    .then((m) => ({ default: m.MtriPanel })));
// Batch unit 96: challenge topic-region-interest under meetup topic-region-interest.
const CtriPanel = lazy(() =>
  import('../batch/Batch96Panels')
    .then((m) => ({ default: m.CtriPanel })));
// Batch unit 97: group topic-region-interest follow under it.
const GtrifPanel = lazy(() =>
  import('../batch/Batch97Panels')
    .then((m) => ({ default: m.GtrifPanel })));
// Batch unit 98: meetup topic-region-interest follow under it.
const MtrifPanel = lazy(() =>
  import('../batch/Batch98Panels')
    .then((m) => ({ default: m.MtrifPanel })));
import { ExploreComboPanel } from '../batch/Batch16Panels';
import {
  discoverMembers,
  type DiscoveryProfile, type MemberDiscoveryOptions,
} from '../batch/batch7Tools';
import {
  buildSearchSuggestions, type SearchSuggestion,
} from '../batch/batch11Tools';

import {
  addRecentSearchEntry, clearUnpinnedSearches,
  MAX_PINNED_SEARCHES, parseRecentSearchEntries,
  removeRecentSearchEntry, serializeRecentSearchEntries,
  togglePinnedSearch, type RecentSearchEntry,
} from '../batch/batch45Tools';

const RECENT_KEY = 'moa-explore-recent-searches';

type ExploreTab = 'posts' | 'members' | 'meetups' | 'challenges';


/**
 * Explore tab: one search box, four result tabs (posts / people /
 * meetups / challenges), interest chips, region filter,
 * latest/popular sort — the Instagram Explore + Facebook search
 * pattern. Distance search and personalized recommendations are out
 * of scope and are not faked on screen.
 */
export function ExploreScreen({ onOpenPost, onOpenMember, onOpenMeetup, onOpenChallenge, onOpenGroup, onCreate, initialQuery = '' }: {
  onOpenPost: (post: FeedPost) => void;
  onOpenMember: (member: ExploreMember) => void;
  onOpenMeetup: (meetup: Meetup) => void;
  onOpenChallenge: (challenge: Challenge) => void;
  onOpenGroup?: (group: Group) => void;
  /** Empty-section next action: create the first group/meetup/challenge. */
  onCreate?: (kind: 'group' | 'meetup' | 'challenge') => void;
  /** Compose unit: hashtag taps land here with the tag as the query. */
  initialQuery?: string;
}) {
  const { copy, locale } = useLocale();
  const x = copy.explore;
  const xt = copy.exploreTools;
  const [tab, setTab] = useState<ExploreTab>('posts');
  const [query, setQuery] = useState(initialQuery);
  // Batch unit 11: search autocomplete (recent/topics/categories).
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(-1);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [topic, setTopic] = useState<string>('all');
  const [region, setRegion] = useState('');
  const [debouncedRegion, setDebouncedRegion] = useState('');
  const [sort, setSort] = useState<ExploreSort>('relevance');
  const [category, setCategory] = useState<string>('all');
  const [when, setWhen] = useState<'all' | 'today' | 'week'>('all');
  const [recruitingOnly, setRecruitingOnly] = useState(false);
  const [price, setPrice] = useState<'all' | 'free' | 'paid'>('all');
  const [joinPolicy, setJoinPolicy] = useState<'all' | 'open' | 'approval'>('all');
  // Batch unit 45: recent searches with pin/remove, device only.
  // The old plain string array migrates on first read.
  const [recentEntries, setRecentEntries] = useState<RecentSearchEntry[]>(
    () => {
      try {
        return parseRecentSearchEntries(
          window.localStorage.getItem(RECENT_KEY));
      } catch { return []; }
    });
  const [recentNote, setRecentNote] = useState<string | null>(null);
  const recent = recentEntries.map((entry) => entry.term);
  const persistRecent = (next: RecentSearchEntry[]) => {
    setRecentEntries(next);
    try {
      window.localStorage.setItem(
        RECENT_KEY, serializeRecentSearchEntries(next));
    } catch { /* private mode: recent lasts for this session */ }
  };
  const [home, setHome] = useState<ExploreHome | null>(null);
  const [browseRegion, setBrowseRegion] = useState<string>('all');
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()));
  const [categoryDetailId, setCategoryDetailId] = useState<string | null>(null);
  const [categoryDetail, setCategoryDetail] = useState<ExploreCategoryDetail | null>(null);
  // Batch unit 5: favorite categories/regions, this device only.
  const [favorites, setFavorites] = useState<ExploreFavorites>(() => {
    try {
      return parseExploreFavorites(
        window.localStorage.getItem(EXPLORE_FAVORITES_KEY),
        EXPLORE_CATEGORIES.map((c) => c.id));
    } catch { return { categories: [], regions: [] }; }
  });
  const [favoriteNote, setFavoriteNote] = useState<string | null>(null);
  const updateFavorites = (next: ExploreFavorites) => {
    setFavorites(next);
    try {
      window.localStorage.setItem(
        EXPLORE_FAVORITES_KEY, serializeExploreFavorites(next));
    } catch { /* private mode: favorites last for this session */ }
  };
  const toggleCategoryFavorite = (categoryId: string) => {
    const result = toggleFavoriteCategory(favorites, categoryId);
    if (!result.changed) {
      setFavoriteNote(copy.batch5Tools.favoriteFull
        .replace('{count}', String(MAX_FAVORITE_CATEGORIES)));
      return;
    }
    setFavoriteNote(null);
    updateFavorites(result.favorites);
  };
  const toggleRegionFavorite = (regionName: string) => {
    const result = toggleFavoriteRegion(favorites, regionName);
    if (!result.changed) {
      setFavoriteNote(copy.batch5Tools.favoriteFull
        .replace('{count}', String(MAX_FAVORITE_REGIONS)));
      return;
    }
    setFavoriteNote(null);
    updateFavorites(result.favorites);
  };

  const saveRecent = (term: string) => {
    setRecentEntries((prev) => {
      const next = addRecentSearchEntry(prev, term, Date.now());
      try {
        window.localStorage.setItem(
          RECENT_KEY, serializeRecentSearchEntries(next));
      } catch { /* private mode */ }
      return next;
    });
  };

  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [members, setMembers] = useState<ExploreMember[] | null>(null);
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [meetupsSample, setMeetupsSample] = useState(false);
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [popular, setPopular] = useState<{ topics: string[]; fromData: boolean } | null>(null);
  // Batch unit 7: member discovery against my own profile signals.
  const [myDiscovery, setMyDiscovery] = useState<DiscoveryProfile | null>(null);
  const [discovery, setDiscovery] = useState<MemberDiscoveryOptions>({
    sharedInterestsOnly: false, sameCityOnly: false,
  });
  const requestSeq = useRef(0);
  const lastCountedSearch = useRef('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedRegion(region), 300);
    return () => window.clearTimeout(timer);
  }, [region]);

  useEffect(() => {
    let cancelled = false;
    getExploreHome()
      .then((result) => { if (!cancelled) setHome(result); })
      .catch(() => { if (!cancelled) setHome(null); });
    getPopularTopics()
      .then((result) => { if (!cancelled) setPopular(result); })
      .catch(() => { if (!cancelled) setPopular({ topics: [...POST_TOPICS], fromData: false }); });
    getMyDiscoveryProfile()
      .then((result) => { if (!cancelled) setMyDiscovery(result); })
      .catch(() => { if (!cancelled) setMyDiscovery(null); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!categoryDetailId || !home) { setCategoryDetail(null); return; }
    let cancelled = false;
    getExploreCategory(categoryDetailId, home)
      .then((result) => { if (!cancelled) setCategoryDetail(result); })
      .catch(() => { if (!cancelled) setCategoryDetail(null); });
    return () => { cancelled = true; };
  }, [categoryDetailId, home]);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setFailed(false);
    if (tab === 'posts') setPosts(null);
    if (tab === 'members') setMembers(null);
    if (tab === 'meetups') setMeetups(null);
    if (tab === 'challenges') setChallenges(null);
    let found = -1;
    const filters: ExploreFilters = {
      query: debouncedQuery, topic, category, region: debouncedRegion, sort,
      when, recruitingOnly, price, joinPolicy,
    };
    try {
      if (tab === 'posts') {
        const result = await searchPosts(filters);
        if (requestSeq.current === seq) { setPosts(result); found = result.length; }
      } else if (tab === 'members') {
        const result = await searchMembers(filters);
        if (requestSeq.current === seq) { setMembers(result); found = result.length; }
      } else if (tab === 'challenges') {
        const result = await searchChallenges(filters);
        if (requestSeq.current === seq) { setChallenges(result); found = result.length; }
      } else {
        const result = await searchMeetups(filters);
        if (requestSeq.current === seq) {
          setMeetups(result.meetups);
          setMeetupsSample(result.sample);
          found = result.meetups.length;
        }
      }
      if (requestSeq.current === seq && found >= 0
        && (debouncedQuery.trim() || topic !== 'all' || category !== 'all')) {
        const key = `${tab}|${debouncedQuery}|${topic}|${category}|${debouncedRegion}`;
        if (lastCountedSearch.current !== key) {
          lastCountedSearch.current = key;
          // Counts only on this device; query text is never stored.
          recordSearchQualityEvent(found === 0 ? 'zero-result' : 'search');
        }
      }
    } catch {
      if (requestSeq.current === seq) setFailed(true);
    }
  }, [tab, debouncedQuery, topic, category, debouncedRegion, sort, when, recruitingOnly, price, joinPolicy]);

  useEffect(() => { void load(); }, [load]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  // Batch unit 11: autocomplete from recent searches (this device
  // only), post topics, and explore categories. No search log.
  const suggestions = buildSearchSuggestions(query, {
    recent,
    topics: POST_TOPICS.map((t) => ({ value: t, label: topicLabel(t) })),
    categories: EXPLORE_CATEGORIES.map((c) => ({
      value: c.id,
      label: x.categories[c.id as keyof typeof x.categories] ?? c.id,
    })),
  });
  const showSuggestions = suggestionsOpen && suggestions.length > 0;
  const pickSuggestion = (suggestion: SearchSuggestion) => {
    setSuggestionsOpen(false); setSuggestionIndex(-1);
    if (suggestion.kind === 'topic') {
      setCategory('all'); setTopic(suggestion.value);
      setQuery(''); setDebouncedQuery('');
    } else if (suggestion.kind === 'category') {
      setTopic('all'); setCategory(suggestion.value);
      setQuery(''); setDebouncedQuery('');
    } else {
      setQuery(suggestion.value); setDebouncedQuery(suggestion.value);
      saveRecent(suggestion.value);
    }
  };

  const searching = debouncedQuery.trim() !== '' || topic !== 'all'
    || category !== 'all' || debouncedRegion.trim() !== ''
    || (tab === 'meetups' && (when !== 'all' || recruitingOnly
      || price !== 'all' || joinPolicy !== 'all'));
  const resultCount = tab === 'posts' ? posts?.length
    : tab === 'members' ? members?.length
      : tab === 'challenges' ? challenges?.length : meetups?.length;
  const loading = !failed && resultCount === undefined;

  const clearFilters = () => {
    setQuery(''); setDebouncedQuery(''); setTopic('all'); setCategory('all');
    setRegion(''); setDebouncedRegion(''); setWhen('all');
    setRecruitingOnly(false); setPrice('all'); setJoinPolicy('all');
  };
  const emptySuggestions = emptySearchSuggestions(
    popular?.topics ?? [], recent, debouncedQuery,
  ).filter((term) => term !== topic);
  // Batch unit 41: closest real alternatives for an empty
  // result, from explore-home rows already loaded. Sample,
  // seed, past, and ended rows are filtered in the logic.
  const emptyRecCandidates: EmptyRecCandidate[] = [
    ...(home?.allMeetups ?? []).map((meetup) => ({
      kind: 'meetup' as const, id: meetup.id, title: meetup.title,
      topic: meetup.topic, region: meetup.location ?? '',
      startsAt: meetup.startsAt, popularity: meetup.goingCount,
      sample: meetup.sample, seed: meetup.seed, closed: meetup.past,
    })),
    ...(home?.allChallenges ?? []).map((challenge) => ({
      kind: 'challenge' as const, id: challenge.id,
      title: challenge.title, topic: challenge.topic, region: '',
      startsAt: `${challenge.startsOn}T00:00:00`,
      popularity: challenge.participantCount, seed: challenge.seed,
      closed: challenge.phase === 'ended',
    })),
    ...(home?.allGroups ?? []).map((group) => ({
      kind: 'group' as const, id: group.id, title: group.name,
      topic: group.topic, region: '', startsAt: group.nextStartsAt,
      popularity: group.memberCount, sample: group.sample,
      seed: group.seed, closed: group.status === 'archived',
    })),
  ];
  const emptyRecTopics = topic !== 'all' ? [topic]
    : [...(EXPLORE_CATEGORIES.find((c) => c.id === category)?.topics ?? [])];
  const openEmptyRec = (pick: EmptyRecPick) => {
    if (pick.kind === 'meetup') {
      const meetup = home?.allMeetups.find((m) => m.id === pick.id);
      if (meetup) onOpenMeetup(meetup);
    } else if (pick.kind === 'challenge') {
      const challenge = home?.allChallenges.find((c) => c.id === pick.id);
      if (challenge) onOpenChallenge(challenge);
    } else {
      const group = home?.allGroups.find((g) => g.id === pick.id);
      if (group) onOpenGroup?.(group);
    }
  };
  const emptyBlock = (message: string) => (
    <div className="explore-empty">
      <p className="feed-empty">{message}</p>
      <p>{x.emptyHint}</p>
      <ExploreEmptyRecs
        candidates={emptyRecCandidates}
        query={debouncedQuery}
        topics={emptyRecTopics}
        region={debouncedRegion}
        onOpen={openEmptyRec}
      />
      {emptySuggestions.length > 0 && (
        <>
          <p className="explore-term-label">{x.emptySuggestions}</p>
          <div className="feed-chips">
            {emptySuggestions.map((term) => (
              <button key={term} type="button" className="feed-chip"
                onClick={() => {
                  if ((POST_TOPICS as readonly string[]).includes(term)) {
                    setQuery(''); setDebouncedQuery(''); setTopic(term);
                  } else { setTopic('all'); setQuery(term); saveRecent(term); }
                }}>
                {(POST_TOPICS as readonly string[]).includes(term)
                  ? topicLabel(term) : term}
              </button>
            ))}
          </div>
        </>
      )}
      <button type="button" className="feed-chip" onClick={clearFilters}>
        {x.clearFilters}
      </button>
    </div>
  );

  const tabs: { id: ExploreTab; label: string }[] = [
    { id: 'posts', label: x.tabPosts },
    { id: 'members', label: x.tabMembers },
    { id: 'meetups', label: x.tabMeetups },
    { id: 'challenges', label: x.tabChallenges },
  ];

  const regionGroups = groupMeetupsByRegion(home?.allMeetups ?? []);
  const regionMeetups = browseRegion === 'all'
    ? (home?.allMeetups ?? [])
    : regionGroups.find((group) => group.region === browseRegion)?.meetups ?? [];
  const calendarCells = buildCalendarMonth(
    calendarCursor.year, calendarCursor.month, home?.allMeetups ?? []);
  const dateMeetups = meetupsOnDate(home?.allMeetups ?? [], selectedDate);
  const monthLabel = new Intl.DateTimeFormat(locale, {
    year: 'numeric', month: 'long',
  }).format(new Date(calendarCursor.year, calendarCursor.month, 1));
  const weekdayLabels = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short' })
      .format(new Date(2026, 11, 13 + index)));
  // Batch unit 7: annotate members with real overlap; filtering
  // re-ranks by match, otherwise the chosen sort order stands.
  const discoveryActive = discovery.sharedInterestsOnly
    || discovery.sameCityOnly;
  const discovered = discoverMembers(members ?? [], myDiscovery, discovery);
  const discoveryById = new Map(
    discoverMembers(members ?? [], myDiscovery, {
      sharedInterestsOnly: false, sameCityOnly: false,
    }).map((entry) => [entry.member.id, entry]),
  );
  const shownMembers = discoveryActive
    ? discovered.map((entry) => entry.member)
    : (members ?? []);
  const meetupCard = (meetup: Meetup) => (
    <article key={meetup.id} className="meetup-card"
      onClick={() => onOpenMeetup(meetup)}>
      <p className="meetup-label">
        {topicLabel(meetup.topic)} · {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
        {(meetup.sample || meetup.seed) && <> · {copy.feed.sampleBadge}</>}
      </p>
      <h3>{meetup.title}</h3>
      <p className="meetup-meta">
        {meetup.communityName}
        {meetup.location && <> · {meetup.location}</>}
        {' · '}{meetup.priceKrw > 0
          ? `₩${meetup.priceKrw.toLocaleString()}`
          : x.freeBadge}
      </p>
    </article>
  );

  return (
    <section className="explore-screen">
      <p className="meetup-label">{x.title}</p>

      <form className="explore-search" onSubmit={(event) => {
        event.preventDefault(); saveRecent(query); setDebouncedQuery(query);
      }}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.8-3.8" />
        </svg>
        <input
          type="search"
          value={query}
          maxLength={80}
          placeholder={x.searchPlaceholder}
          aria-label={x.searchPlaceholder}
          role="combobox"
          aria-expanded={showSuggestions}
          aria-controls="explore-suggestions"
          aria-activedescendant={showSuggestions && suggestionIndex >= 0
            ? `explore-suggestion-${suggestionIndex}` : undefined}
          autoComplete="off"
          onFocus={() => setSuggestionsOpen(true)}
          onBlur={() => {
            // Let a suggestion tap land before closing.
            window.setTimeout(() => setSuggestionsOpen(false), 150);
          }}
          onKeyDown={(event) => {
            if (!showSuggestions) return;
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setSuggestionIndex((prev) =>
                Math.min(prev + 1, suggestions.length - 1));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setSuggestionIndex((prev) => Math.max(prev - 1, -1));
            } else if (event.key === 'Enter' && suggestionIndex >= 0) {
              event.preventDefault();
              pickSuggestion(suggestions[suggestionIndex]);
            } else if (event.key === 'Escape') {
              setSuggestionsOpen(false); setSuggestionIndex(-1);
            }
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setSuggestionsOpen(true); setSuggestionIndex(-1);
          }}
        />
        {query && (
          <button type="button" className="explore-clear" aria-label={x.clearSearch}
            onClick={() => setQuery('')}>
            ×
          </button>
        )}
      </form>

      {showSuggestions && (
        <ul className="explore-suggestions" id="explore-suggestions"
          role="listbox" aria-label={copy.batch11Tools.suggestionsLabel}>
          {suggestions.map((suggestion, index) => (
            <li key={`${suggestion.kind}:${suggestion.value}`}>
              <button type="button" role="option"
                id={`explore-suggestion-${index}`}
                aria-selected={index === suggestionIndex}
                className={index === suggestionIndex
                  ? 'explore-suggestion is-on' : 'explore-suggestion'}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pickSuggestion(suggestion)}>
                <span>{suggestion.label}</span>
                <span className="explore-suggestion-kind">
                  {suggestion.kind === 'recent'
                    ? copy.batch11Tools.suggestionRecent
                    : suggestion.kind === 'topic'
                      ? copy.batch11Tools.suggestionTopic
                      : copy.batch11Tools.suggestionCategory}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!query && (recent.length > 0 || popular) && (
        <div className="explore-search-terms">
          {recent.length > 0 && (
            <div className="explore-term-row">
              <span className="explore-term-label">{x.recentSearches}</span>
              <div className="feed-chips">
                {recentEntries.map((entry) => (
                  <span key={entry.term} className="batch45-recent-chip">
                    <button type="button" className="feed-chip"
                      onClick={() => {
                        setQuery(entry.term); saveRecent(entry.term);
                      }}>
                      {entry.pinned
                        ? `${copy.batch45Tools.recentPinnedBadge} · `
                        : ''}{entry.term}
                    </button>
                    <button type="button" className="batch45-recent-action"
                      aria-pressed={entry.pinned}
                      aria-label={entry.pinned
                        ? copy.batch45Tools.recentUnpin
                        : copy.batch45Tools.recentPin}
                      onClick={() => {
                        const result = togglePinnedSearch(
                          recentEntries, entry.term);
                        if (!result.changed) {
                          setRecentNote(copy.batch45Tools.recentPinFull
                            .replace('{count}',
                              String(MAX_PINNED_SEARCHES)));
                          return;
                        }
                        setRecentNote(null);
                        persistRecent(result.entries);
                      }}>
                      {entry.pinned ? '★' : '☆'}
                    </button>
                    <button type="button" className="batch45-recent-action"
                      aria-label={copy.batch45Tools.recentRemove}
                      onClick={() => persistRecent(
                        removeRecentSearchEntry(recentEntries, entry.term))}>
                      ×
                    </button>
                  </span>
                ))}
                <button type="button" className="feed-chip explore-term-clear"
                  onClick={() => persistRecent(
                    clearUnpinnedSearches(recentEntries))}>
                  {x.clearRecent}</button>
              </div>
              <p className="batch45-note">{copy.batch45Tools.recentNote}</p>
              {recentNote && (
                <p className="batch45-note" role="status">{recentNote}</p>
              )}
            </div>
          )}
          {popular && (
            <div className="explore-term-row">
              <span className="explore-term-label">
                {popular.fromData ? x.popularTopics : x.suggestedSearches}
              </span>
              <div className="feed-chips">
                {popular.topics.slice(0, 6).map((t) => (
                  <button key={t} type="button" className="feed-chip"
                    onClick={() => setTopic(t)}>{topicLabel(t)}</button>
                ))}
              </div>
            </div>
          )}
          {home && (
            <Suspense fallback={null}>
              <SearchTopicsPanel
                meetups={home.allMeetups}
                groups={home.allGroups}
                challenges={home.allChallenges}
                popularOrder={popular?.fromData ? popular.topics : []}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <FreeMeetupsPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onOpenMeetup={onOpenMeetup}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <WeeklyChallengesPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onOpenChallenge={onOpenChallenge}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ClosingSoonPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onOpenMeetup={onOpenMeetup}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <NewGroupsPanel
                groups={home.allGroups}
                topicLabel={topicLabel}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MtrtPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <CtrtPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GtrifPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MtrifPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GtrfsPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MtrfsPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <CtrfsPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GtriPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MtriPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <CtriPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupsByRegionPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
                onPickRegion={(regionName) => setRegion(regionName)}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <PopularMeetupTopicsPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <TodayMeetupsPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <WeekendChallengesPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <NewMeetupsPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MyRegionMeetupsPanel
                meetups={home.allMeetups}
                myCity={myDiscovery?.city ?? ''}
                favoriteRegions={favorites.regions}
                topicLabel={topicLabel}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ChallengesByCategoryPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupsByCategoryPanel
                groups={home.allGroups}
                topicLabel={topicLabel}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupActivityRankPanel
                groups={home.allGroups}
                topicLabel={topicLabel}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MeetupRegionRankPanel
                meetups={home.allMeetups}
                onPickRegion={setBrowseRegion}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ChallengeCategoryRankPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge?.(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MeetupTopicRankPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ExploreGroupRegionPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MeetupCategoryRankPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupTopicRankPanel
                groups={home.allGroups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MeetupRegionTrendPanel
                meetups={home.allMeetups}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ChallengeRegionsPanel
                challenges={home.allChallenges}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MeetupCategoryTrendPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupTopicTrendPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ChallengeCategoryTrendPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <RegionCategoryRankPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickRegion={setBrowseRegion}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupRegionTrendPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MeetupTopicTrendPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ChallengeRegionTrendPanel
                challenges={home.allChallenges}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupTopicRegionRankPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <CategoryRegionTrendPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <ChallengeCategoryRegionRankPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GroupTopicRegionTrendPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <MtrPanel
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={(meetupId) => {
                  const meetup = home.allMeetups.find(
                    (item) => item.id === meetupId);
                  if (meetup) onOpenMeetup(meetup);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <CtrPanel
                challenges={home.allChallenges}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onOpenChallenge={(challengeId) => {
                  const challenge = home.allChallenges.find(
                    (item) => item.id === challengeId);
                  if (challenge) onOpenChallenge(challenge);
                }}
              />
            </Suspense>
          )}
          {home && (
            <Suspense fallback={null}>
              <GtrtPanel
                groups={home.allGroups}
                meetups={home.allMeetups}
                topicLabel={topicLabel}
                onPickTopic={(t) => { setCategory('all'); setTopic(t); }}
                onPickRegion={setBrowseRegion}
                onOpenGroup={(groupId) => {
                  const group = home.allGroups.find(
                    (item) => item.id === groupId);
                  if (group) onOpenGroup?.(group);
                }}
              />
            </Suspense>
          )}
        </div>
      )}

      <div className="explore-tabs" role="tablist" aria-label={x.title}>
        {tabs.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
            className={tab === t.id ? 'explore-tab is-on' : 'explore-tab'}
            onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="feed-chips explore-topic-row" role="group" aria-label={copy.feed.topicLabel}>
        <button type="button" aria-pressed={topic === 'all'}
          className={topic === 'all' ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => setTopic('all')}>
          {copy.feed.allTopics}
        </button>
        {category !== 'all' && (
          <button type="button" className="feed-chip is-on"
            onClick={() => setCategory('all')}>
            {x.categories[category as keyof typeof x.categories]} ×
          </button>
        )}
        {POST_TOPICS.map((t) => (
          <button key={t} type="button" aria-pressed={topic === t}
            className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => { setCategory('all'); setTopic(topic === t ? 'all' : t); }}>
            {topicLabel(t)}
          </button>
        ))}
      </div>

      <div className="explore-filter-row">
        <label className="explore-region">
          <span>{x.regionLabel}</span>
          <input
            type="text"
            value={region}
            maxLength={40}
            placeholder={x.regionPlaceholder}
            aria-label={x.regionLabel}
            onChange={(event) => setRegion(event.target.value)}
          />
        </label>
        <div className="feed-chips explore-sort" role="group" aria-label={x.sortLabel}>
          {(['relevance', 'latest', 'popular'] as const).map((value) => (
            <button key={value} type="button" aria-pressed={sort === value}
              className={sort === value ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setSort(value)}>
              {value === 'relevance' ? x.sortRelevance
                : value === 'latest' ? x.sortLatest : x.sortPopular}
            </button>
          ))}
        </div>
      </div>

      {tab === 'meetups' && (
        <div className="explore-meetup-filters">
          <div className="feed-chips" role="group" aria-label={x.whenLabel}>
            {([['all', x.whenAll], ['today', x.whenToday], ['week', x.whenWeek]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={when === value}
                className={when === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setWhen(value)}>{label}</button>
            ))}
            <button type="button" aria-pressed={recruitingOnly}
              className={recruitingOnly ? 'feed-chip is-on' : 'feed-chip'}
              onClick={() => setRecruitingOnly(!recruitingOnly)}>{x.recruitingOnly}</button>
          </div>
          <div className="feed-chips" role="group" aria-label={x.priceLabel}>
            {([['all', x.priceAll], ['free', x.priceFree], ['paid', x.pricePaid]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={price === value}
                className={price === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setPrice(value)}>{label}</button>
            ))}
          </div>
          <div className="feed-chips" role="group" aria-label={x.joinLabel}>
            {([['all', x.joinAll], ['open', x.joinOpen], ['approval', x.joinApproval]] as const).map(([value, label]) => (
              <button key={value} type="button" aria-pressed={joinPolicy === value}
                className={joinPolicy === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setJoinPolicy(value)}>{label}</button>
            ))}
          </div>
        </div>
      )}

      {!searching && categoryDetailId && (
        <div className="explore-home explore-category-detail">
          <button type="button" className="feed-chip"
            onClick={() => setCategoryDetailId(null)}>
            <span aria-hidden="true">‹</span> {xt.categoryBack}
          </button>
          <h3>{x.categories[categoryDetailId as keyof typeof x.categories]}</h3>
          <p className="explore-category-description">
            {xt.categoryDescriptions[categoryDetailId as keyof typeof xt.categoryDescriptions]}
          </p>
          {categoryDetail && (
            <Suspense fallback={null}>
              <CategoryDetailSummaryPanel
                meetups={categoryDetail.meetups}
                groups={categoryDetail.groups}
                challenges={categoryDetail.challenges}
                posts={categoryDetail.posts}
                topicLabel={topicLabel}
              />
            </Suspense>
          )}
          <div className="feed-chips">
            {(EXPLORE_CATEGORIES.find((c) => c.id === categoryDetailId)?.topics ?? [])
              .map((t) => (
                <button key={t} type="button" className="feed-chip"
                  onClick={() => { setCategoryDetailId(null); setTopic(t); }}>
                  {topicLabel(t)}
                </button>
              ))}
          </div>

          <h3>{xt.categoryMeetups}</h3>
          {categoryDetail && categoryDetail.meetups.length > 0 ? (
            <div className="meetup-list">{categoryDetail.meetups.map(meetupCard)}</div>
          ) : (
            <p className="explore-home-empty">{xt.categoryEmpty}{' '}
              {onCreate && (
                <button type="button" className="home-inline-link"
                  onClick={() => onCreate('meetup')}>{copy.meetups.create}</button>
              )}
            </p>
          )}

          <h3>{xt.categoryGroups}</h3>
          {categoryDetail && categoryDetail.groups.length > 0 ? (
            <div className="meetup-list">
              {categoryDetail.groups.map((group) => (
                <article key={group.id} className="meetup-card"
                  onClick={() => onOpenGroup?.(group)}>
                  <p className="meetup-label">
                    {topicLabel(group.topic)}
                    {(group.sample || group.seed) && <> · {copy.feed.sampleBadge}</>}
                  </p>
                  <h3>{group.name}</h3>
                  <p className="meetup-meta">{group.description}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="explore-home-empty">{xt.categoryEmpty}{' '}
              {onCreate && (
                <button type="button" className="home-inline-link"
                  onClick={() => onCreate('group')}>{copy.groups.create}</button>
              )}
            </p>
          )}

          <h3>{xt.categoryChallenges}</h3>
          {categoryDetail && categoryDetail.challenges.length > 0 ? (
            <div className="meetup-list">
              {categoryDetail.challenges.map((challenge) => (
                <article key={challenge.id} className="meetup-card"
                  onClick={() => onOpenChallenge(challenge)}>
                  <p className="meetup-label">{topicLabel(challenge.topic)}</p>
                  <h3>{challenge.title}</h3>
                  <p className="meetup-meta">
                    {copy.challenges.participants.replace(
                      '{count}', String(challenge.participantCount))}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="explore-home-empty">{xt.categoryEmpty}{' '}
              {onCreate && (
                <button type="button" className="home-inline-link"
                  onClick={() => onCreate('challenge')}>{copy.challenges.create}</button>
              )}
            </p>
          )}

          <h3>{xt.categoryPosts}</h3>
          {categoryDetail && categoryDetail.posts.length > 0 ? (
            <div className="explore-post-list">
              {categoryDetail.posts.map((post) => (
                <article key={post.id} className="explore-post-card"
                  onClick={() => onOpenPost(post)}>
                  {post.imageUrls[0] && (
                    <img className="explore-post-photo" src={post.imageUrls[0]}
                      alt="" loading="lazy" decoding="async" />
                  )}
                  <div className="explore-post-main">
                    <p className="explore-post-author">
                      <strong>{post.displayName}</strong>
                      <span>@{post.username}</span>
                    </p>
                    <p className="explore-post-body">{post.body}</p>
                    <p className="explore-post-meta">
                      ♥ {post.likeCount} · 💬 {post.commentCount}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="explore-home-empty">{xt.categoryEmpty}</p>
          )}
        </div>
      )}

      {!searching && !categoryDetailId && popular && (
        <div className="explore-popular">
          <h3>{popular.fromData ? x.popularTopics : x.suggestedTopics}</h3>
          <p>{popular.fromData ? x.popularNote : x.suggestedNote}</p>
          <div className="feed-chips">
            {popular.topics.map((t, index) => (
              <button key={t} type="button" className="feed-chip explore-popular-chip"
                onClick={() => setTopic(t)}>
                {popular.fromData && <span className="explore-rank">{index + 1}</span>}
                {topicLabel(t)}
              </button>
            ))}
          </div>
          <p className="explore-browse-hint">{x.browseHint}</p>
        </div>
      )}

      {!searching && !categoryDetailId && (
        <PopularHashtagsPanel onPick={(tag) => {
          const term = `#${tag}`;
          setTab('posts');
          setTopic('all');
          setCategory('all');
          setQuery(term);
          setDebouncedQuery(term);
          saveRecent(term);
        }} />
      )}

      {!searching && !categoryDetailId && (
        <InterestTrendsPanel onPickTopic={(picked) => {
          setTab('posts');
          setTopic(picked);
          setCategory('all');
          setQuery('');
          setDebouncedQuery('');
        }} />
      )}

      {!searching && !categoryDetailId && home && (
        <MeetupRecommendPanel
          meetups={home.allMeetups}
          sample={home.meetupsSample}
          onOpenMeetup={onOpenMeetup}
        />
      )}

      {!searching && !categoryDetailId && (
        <div className="explore-home">
          {hasFavorites(favorites) && (
            <>
              <h3>{copy.batch5Tools.favoritesTitle}</h3>
              <p className="explore-browse-hint">{copy.batch5Tools.favoritesHint}</p>
              <div className="feed-chips explore-favorites">
                {favorites.categories.map((id) => (
                  <span key={`cat-${id}`} className="explore-favorite-chip">
                    <button type="button" className="feed-chip is-on"
                      onClick={() => setCategoryDetailId(id)}>
                      ★ {x.categories[id as keyof typeof x.categories]}
                    </button>
                    <button type="button" className="explore-favorite-remove"
                      aria-label={copy.batch5Tools.favoriteRemove.replace(
                        '{name}', x.categories[id as keyof typeof x.categories])}
                      onClick={() => toggleCategoryFavorite(id)}>×</button>
                  </span>
                ))}
                {favorites.regions.map((name) => (
                  <span key={`region-${name}`} className="explore-favorite-chip">
                    <button type="button"
                      aria-pressed={browseRegion === name}
                      className={browseRegion === name ? 'feed-chip is-on' : 'feed-chip'}
                      onClick={() => setBrowseRegion(
                        browseRegion === name ? 'all' : name)}>
                      ★ {name}
                    </button>
                    <button type="button" className="explore-favorite-remove"
                      aria-label={copy.batch5Tools.favoriteRemove.replace(
                        '{name}', name)}
                      onClick={() => toggleRegionFavorite(name)}>×</button>
                  </span>
                ))}
              </div>
            </>
          )}
          {favoriteNote && (
            <p className="feed-sample-note" role="status">{favoriteNote}</p>
          )}
          <h3>{x.categoryLabel}</h3>
          <div className="explore-category-grid" role="group" aria-label={x.categoryLabel}>
            {EXPLORE_CATEGORIES.map((c) => {
              const favorite = favorites.categories.includes(c.id);
              return (
                <div key={c.id} className="explore-category-wrap">
                  <button type="button" aria-pressed={(category as string) === c.id}
                    className={(category as string) === c.id ? 'explore-category-tile is-on' : 'explore-category-tile'}
                    onClick={() => setCategoryDetailId(c.id)}>
                    <strong>{x.categories[c.id]}</strong>
                    <span>{c.topics.map(topicLabel).join(' · ')}</span>
                  </button>
                  <button type="button" aria-pressed={favorite}
                    className={favorite
                      ? 'explore-favorite-star is-on' : 'explore-favorite-star'}
                    aria-label={(favorite
                      ? copy.batch5Tools.favoriteRemove
                      : copy.batch5Tools.favoriteAdd).replace(
                      '{name}', x.categories[c.id])}
                    onClick={() => toggleCategoryFavorite(c.id)}>
                    {favorite ? '★' : '☆'}
                  </button>
                </div>
              );
            })}
          </div>

          <CategoryPopularsPanel
            groups={home ? home.allGroups : null}
            meetups={home ? home.allMeetups : null}
            categoryLabel={(id) =>
              x.categories[id as keyof typeof x.categories] ?? id}
            topicLabel={topicLabel}
            onOpenGroup={onOpenGroup}
            onOpenMeetup={onOpenMeetup}
            onOpenCategory={setCategoryDetailId}
          />

          <h3>{xt.regionTitle}</h3>
          {regionGroups.length > 0 ? (
            <>
              <div className="feed-chips" role="group" aria-label={xt.regionTitle}>
                <button type="button" aria-pressed={browseRegion === 'all'}
                  className={browseRegion === 'all' ? 'feed-chip is-on' : 'feed-chip'}
                  onClick={() => setBrowseRegion('all')}>{xt.regionAll}</button>
              </div>
              <RegionCardsPanel
                meetups={home ? home.allMeetups : null}
                favoriteRegions={favorites.regions}
                myCity={myDiscovery?.city ?? ''}
                browseRegion={browseRegion}
                onPickRegion={setBrowseRegion}
                onToggleFavorite={toggleRegionFavorite}
                topicLabel={topicLabel}
              />
              <RegionWeekPanel
                meetups={home ? home.allMeetups : null}
                favoriteRegions={favorites.regions}
                myCity={myDiscovery?.city ?? ''}
                browseRegion={browseRegion}
                onPickRegion={setBrowseRegion}
                onOpenMeetup={onOpenMeetup}
                topicLabel={topicLabel}
              />
              {regionMeetups.length > 0 ? (
                <div className="meetup-list">{regionMeetups.slice(0, 6).map(meetupCard)}</div>
              ) : (
                <p className="explore-home-empty">{xt.regionEmpty}</p>
              )}
            </>
          ) : (
            <p className="explore-home-empty">{xt.regionEmpty}</p>
          )}

          <RegionStatsPanel meetups={home ? home.allMeetups : null} />

          <ExploreComboPanel
            meetups={home ? home.allMeetups : null}
            onOpenMeetup={onOpenMeetup}
          />

          <h3>{xt.calendarTitle}</h3>
          <div className="explore-calendar">
            <div className="explore-calendar-head">
              <button type="button" className="feed-chip" aria-label={xt.calendarPrev}
                onClick={() => setCalendarCursor(
                  shiftMonth(calendarCursor.year, calendarCursor.month, -1))}>‹</button>
              <strong>{monthLabel}</strong>
              <button type="button" className="feed-chip" aria-label={xt.calendarNext}
                onClick={() => setCalendarCursor(
                  shiftMonth(calendarCursor.year, calendarCursor.month, 1))}>›</button>
            </div>
            <div className="explore-calendar-weekdays" aria-hidden="true">
              {weekdayLabels.map((label) => <span key={label}>{label}</span>)}
            </div>
            <div className="explore-calendar-grid" role="group" aria-label={xt.calendarTitle}>
              {calendarCells.map((cell, index) => cell.dateKey === null ? (
                <span key={`blank-${index}`} className="explore-calendar-blank" />
              ) : (
                <button key={cell.dateKey} type="button"
                  aria-pressed={selectedDate === cell.dateKey}
                  aria-label={`${cell.dateKey} · ${xt.regionCount.replace('{count}', String(cell.count))}`}
                  className={[
                    'explore-calendar-day',
                    cell.isToday ? 'is-today' : '',
                    selectedDate === cell.dateKey ? 'is-on' : '',
                  ].filter(Boolean).join(' ')}
                  onClick={() => setSelectedDate(cell.dateKey as string)}>
                  <span>{cell.day}</span>
                  {cell.count > 0 && (
                    <span className="explore-calendar-count">{cell.count}</span>
                  )}
                </button>
              ))}
            </div>
            <p className="explore-term-label">
              {xt.meetupsOnDate.replace('{date}', selectedDate)}
            </p>
            {dateMeetups.length > 0 ? (
              <div className="meetup-list">{dateMeetups.map(meetupCard)}</div>
            ) : (
              <p className="explore-home-empty">{xt.calendarEmpty}</p>
            )}
          </div>

          <h3>{x.upcomingMeetups}</h3>
          {home && home.meetups.length > 0 ? (
            <div className="meetup-list">
              {home.meetups.map((meetup) => (
                <article key={meetup.id} className="meetup-card"
                  onClick={() => onOpenMeetup(meetup)}>
                  <p className="meetup-label">
                    {topicLabel(meetup.topic)} · {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
                    {(meetup.sample || meetup.seed) && <> · {copy.feed.sampleBadge}</>}
                  </p>
                  <h3>{meetup.title}</h3>
                  <p className="meetup-meta">
                    {meetup.communityName}
                    {meetup.location && <> · {meetup.location}</>}
                    {' · '}{meetup.priceKrw > 0
                      ? `₩${meetup.priceKrw.toLocaleString()}`
                      : x.freeBadge}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="explore-home-empty">{x.homeEmpty}{' '}
              {onCreate && (
                <button type="button" className="home-inline-link"
                  onClick={() => onCreate('meetup')}>{copy.meetups.create}</button>
              )}
            </p>
          )}

          <h3>{x.popularChallenges}</h3>
          {home && home.challenges.length > 0 ? (
            <div className="meetup-list">
              {home.challenges.map((challenge) => (
                <article key={challenge.id} className="meetup-card"
                  onClick={() => onOpenChallenge(challenge)}>
                  <p className="meetup-label">{topicLabel(challenge.topic)}</p>
                  <h3>{challenge.title}</h3>
                  <p className="meetup-meta">
                    {copy.challenges.participants.replace(
                      '{count}', String(challenge.participantCount))}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="explore-home-empty">{x.homeEmpty}{' '}
              {onCreate && (
                <button type="button" className="home-inline-link"
                  onClick={() => onCreate('challenge')}>{copy.challenges.create}</button>
              )}
            </p>
          )}

          <h3>{x.newGroups}</h3>
          {home && home.groups.length > 0 ? (
            <div className="meetup-list">
              {home.groups.map((group) => (
                <article key={group.id} className="meetup-card"
                  onClick={() => onOpenGroup?.(group)}>
                  <p className="meetup-label">
                    {topicLabel(group.topic)}
                    {(group.sample || group.seed) && <> · {copy.feed.sampleBadge}</>}
                  </p>
                  <h3>{group.name}</h3>
                  <p className="meetup-meta">{group.description}</p>
                </article>
              ))}
            </div>
          ) : (
            <p className="explore-home-empty">{x.homeEmpty}{' '}
              {onCreate && (
                <button type="button" className="home-inline-link"
                  onClick={() => onCreate('group')}>{copy.groups.create}</button>
              )}
            </p>
          )}
        </div>
      )}

      {searching && !loading && !failed && resultCount !== undefined && (
        <p className="explore-count" role="status">
          {x.resultsCount.replace('{count}', String(resultCount))}
        </p>
      )}

      {tab === 'meetups' && meetupsSample && meetups && (
        <p className="feed-sample-note">{copy.meetups.sampleNote}</p>
      )}

      {tab === 'members' && !categoryDetailId && (
        <MemberDiscoveryBar mine={myDiscovery} options={discovery}
          onChange={setDiscovery} />
      )}

      {categoryDetailId && !searching ? null : failed ? (
        <section className="feed-error" role="alert">
          <p>{x.loadError}</p>
          <button type="button" onClick={() => void load()}>{x.retry}</button>
        </section>
      ) : loading ? (
        <div className="feed-skeleton" role="status" aria-label={x.loading}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="feed-skeleton-card">
              <div className="feed-skeleton-line short" />
              <div className="feed-skeleton-line" />
              <div className="feed-skeleton-line" />
            </div>
          ))}
        </div>
      ) : tab === 'posts' ? (
        posts && posts.length === 0 ? (
          emptyBlock(x.emptyPosts)
        ) : (
          <div className="explore-post-list">
            {(posts ?? []).map((post) => (
              <article key={post.id} className="explore-post-card"
                onClick={() => onOpenPost(post)}>
                {post.imageUrls[0] && (
                  <img className="explore-post-photo" src={post.imageUrls[0]} alt="" loading="lazy" decoding="async" />
                )}
                <div className="explore-post-main">
                  <p className="explore-post-author">
                    <strong>{post.displayName}</strong>
                    <span>@{post.username}</span>
                  </p>
                  <p className="explore-post-body">{post.body}</p>
                  <p className="explore-post-meta">
                    ♥ {post.likeCount} · 💬 {post.commentCount}
                    {post.topics.length > 0 && (
                      <> · {post.topics.map(topicLabel).join(', ')}</>
                    )}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )
      ) : tab === 'members' ? (
        members && members.length === 0 ? (
          emptyBlock(x.emptyMembers)
        ) : discoveryActive && shownMembers.length === 0 ? (
          <p className="feed-empty">{copy.batch7Tools.discoveryEmpty}</p>
        ) : (
          <ul className="explore-member-list">
            {shownMembers.map((member) => (
              <li key={member.id}>
                <button type="button" className="explore-member"
                  aria-label={copy.follow.viewProfile.replace('{name}', member.displayName)}
                  onClick={() => onOpenMember(member)}>
                  {member.avatarUrl ? (
                    <img className="explore-member-avatar" src={member.avatarUrl} alt="" loading="lazy" decoding="async" />
                  ) : (
                    <span className="feed-avatar" aria-hidden="true">
                      {member.displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="explore-member-main">
                    <strong>{member.displayName}</strong>
                    <span>
                      @{member.username}
                      {member.city && <> · {member.city}</>}
                    </span>
                    {member.bio && <span className="explore-member-bio">{member.bio}</span>}
                    {member.interests.length > 0 && (
                      <span className="explore-member-interests">
                        {member.interests.slice(0, 4).map(topicLabel).join(' · ')}
                      </span>
                    )}
                    {(() => {
                      const match = discoveryById.get(member.id);
                      if (!match
                        || (match.sharedInterests.length === 0
                          && !match.sameCity)) return null;
                      return (
                        <span className="explore-member-match">
                          {match.sharedInterests.length > 0 && (
                            <span className="meetup-open-badge">
                              {copy.batch7Tools.discoverySharedBadge.replace(
                                '{count}',
                                String(match.sharedInterests.length))}
                            </span>
                          )}
                          {match.sameCity && (
                            <span className="meetup-open-badge">
                              {copy.batch7Tools.discoveryCityBadge}
                            </span>
                          )}
                        </span>
                      );
                    })()}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : tab === 'challenges' ? (
        challenges && challenges.length === 0 ? (
          emptyBlock(x.emptyChallenges)
        ) : (
          <div className="meetup-list">
            {(challenges ?? []).map((challenge) => (
              <article key={challenge.id} className="meetup-card"
                onClick={() => onOpenChallenge(challenge)}>
                {challenge.coverUrl && (
                  <img className="meetup-card-cover" src={challenge.coverUrl}
                    alt="" loading="lazy" decoding="async" />
                )}
                <p className="meetup-label">
                  {topicLabel(challenge.topic)}
                  {' · '}{copy.challenges.days.replace('{count}', String(challenge.totalDays))}
                </p>
                <h3>{challenge.title}</h3>
                <p className="meetup-meta">
                  {challenge.dailyGoal}
                  {' · '}{copy.challenges.participants.replace(
                    '{count}', String(challenge.participantCount))}
                </p>
              </article>
            ))}
          </div>
        )
      ) : meetups && meetups.length === 0 ? (
        emptyBlock(x.emptyMeetups)
      ) : (
        <div className="meetup-list">
          {(meetups ?? []).map((meetup) => (
            <article key={meetup.id} className="meetup-card"
              onClick={() => onOpenMeetup(meetup)}>
              <p className="meetup-label">
                {topicLabel(meetup.topic)} · {formatDateTime(meetup.startsAt, locale, meetup.timezone)}
                {meetup.sample && <> · {copy.feed.sampleBadge}</>}
              </p>
              <h3>{meetup.title}</h3>
              <p className="meetup-meta">
                {meetup.communityName}
                {meetup.location && <> · {meetup.location}</>}
                {' · '}{copy.meetups.going.replace('{count}', String(meetup.goingCount))}
                {!meetup.member && !meetup.sample && (
                  <> · <span className="meetup-open-badge">{copy.meetups.openBadge}</span></>
                )}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
