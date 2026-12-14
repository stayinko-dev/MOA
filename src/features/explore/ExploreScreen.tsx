import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { POST_TOPICS, type FeedPost } from '../feed/feedApi';
import type { Meetup } from '../meetups/meetupsApi';
import type { Challenge } from '../challenges/challengesApi';
import {
  getPopularTopics, searchChallenges, searchMeetups, searchMembers, searchPosts,
  type ExploreFilters, type ExploreMember, type ExploreSort,
} from './exploreApi';

type ExploreTab = 'posts' | 'members' | 'meetups' | 'challenges';

function formatWhen(iso: string, timezone: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale === 'ko' ? 'ko-KR' : 'en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit', timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString(locale === 'ko' ? 'ko-KR' : 'en-US');
  }
}

/**
 * Explore tab: one search box, four result tabs (posts / people /
 * meetups / challenges), interest chips, region filter,
 * latest/popular sort — the Instagram Explore + Facebook search
 * pattern. Distance search and personalized recommendations are out
 * of scope and are not faked on screen.
 */
export function ExploreScreen({ onOpenPost, onOpenMember, onOpenMeetup, onOpenChallenge }: {
  onOpenPost: (post: FeedPost) => void;
  onOpenMember: (member: ExploreMember) => void;
  onOpenMeetup: (meetup: Meetup) => void;
  onOpenChallenge: (challenge: Challenge) => void;
}) {
  const { copy, locale } = useLocale();
  const x = copy.explore;
  const [tab, setTab] = useState<ExploreTab>('posts');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [topic, setTopic] = useState<string>('all');
  const [region, setRegion] = useState('');
  const [debouncedRegion, setDebouncedRegion] = useState('');
  const [sort, setSort] = useState<ExploreSort>('latest');

  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const [members, setMembers] = useState<ExploreMember[] | null>(null);
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [meetupsSample, setMeetupsSample] = useState(false);
  const [challenges, setChallenges] = useState<Challenge[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [popular, setPopular] = useState<{ topics: string[]; fromData: boolean } | null>(null);
  const requestSeq = useRef(0);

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
    getPopularTopics()
      .then((result) => { if (!cancelled) setPopular(result); })
      .catch(() => { if (!cancelled) setPopular({ topics: [...POST_TOPICS], fromData: false }); });
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setFailed(false);
    if (tab === 'posts') setPosts(null);
    if (tab === 'members') setMembers(null);
    if (tab === 'meetups') setMeetups(null);
    if (tab === 'challenges') setChallenges(null);
    const filters: ExploreFilters = {
      query: debouncedQuery, topic, region: debouncedRegion, sort,
    };
    try {
      if (tab === 'posts') {
        const result = await searchPosts(filters);
        if (requestSeq.current === seq) setPosts(result);
      } else if (tab === 'members') {
        const result = await searchMembers(filters);
        if (requestSeq.current === seq) setMembers(result);
      } else if (tab === 'challenges') {
        const result = await searchChallenges(filters);
        if (requestSeq.current === seq) setChallenges(result);
      } else {
        const result = await searchMeetups(filters);
        if (requestSeq.current === seq) {
          setMeetups(result.meetups);
          setMeetupsSample(result.sample);
        }
      }
    } catch {
      if (requestSeq.current === seq) setFailed(true);
    }
  }, [tab, debouncedQuery, topic, debouncedRegion, sort]);

  useEffect(() => { void load(); }, [load]);

  const topicLabel = (t: string) =>
    copy.feed.topicLabels[t as keyof typeof copy.feed.topicLabels] ?? t;

  const searching = debouncedQuery.trim() !== '' || topic !== 'all'
    || debouncedRegion.trim() !== '';
  const resultCount = tab === 'posts' ? posts?.length
    : tab === 'members' ? members?.length
      : tab === 'challenges' ? challenges?.length : meetups?.length;
  const loading = !failed && resultCount === undefined;

  const tabs: { id: ExploreTab; label: string }[] = [
    { id: 'posts', label: x.tabPosts },
    { id: 'members', label: x.tabMembers },
    { id: 'meetups', label: x.tabMeetups },
    { id: 'challenges', label: x.tabChallenges },
  ];

  return (
    <section className="explore-screen">
      <p className="meetup-label">{x.title}</p>

      <div className="explore-search">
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
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button type="button" className="explore-clear" aria-label={x.clearSearch}
            onClick={() => setQuery('')}>
            ×
          </button>
        )}
      </div>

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
        {POST_TOPICS.map((t) => (
          <button key={t} type="button" aria-pressed={topic === t}
            className={topic === t ? 'feed-chip is-on' : 'feed-chip'}
            onClick={() => setTopic(topic === t ? 'all' : t)}>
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
        {tab !== 'members' && (
          <div className="feed-chips explore-sort" role="group" aria-label={x.sortLabel}>
            {(['latest', 'popular'] as const).map((value) => (
              <button key={value} type="button" aria-pressed={sort === value}
                className={sort === value ? 'feed-chip is-on' : 'feed-chip'}
                onClick={() => setSort(value)}>
                {value === 'latest' ? x.sortLatest : x.sortPopular}
              </button>
            ))}
          </div>
        )}
      </div>

      {!searching && popular && (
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

      {searching && !loading && !failed && resultCount !== undefined && (
        <p className="explore-count" role="status">
          {x.resultsCount.replace('{count}', String(resultCount))}
        </p>
      )}

      {tab === 'meetups' && meetupsSample && meetups && (
        <p className="feed-sample-note">{copy.meetups.sampleNote}</p>
      )}

      {failed ? (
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
          <div className="explore-empty">
            <p className="feed-empty">{x.emptyPosts}</p>
            <p>{x.emptyHint}</p>
          </div>
        ) : (
          <div className="explore-post-list">
            {(posts ?? []).map((post) => (
              <article key={post.id} className="explore-post-card"
                onClick={() => onOpenPost(post)}>
                {post.imageUrls[0] && (
                  <img className="explore-post-photo" src={post.imageUrls[0]} alt="" loading="lazy" />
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
          <div className="explore-empty">
            <p className="feed-empty">{x.emptyMembers}</p>
            <p>{x.emptyHint}</p>
          </div>
        ) : (
          <ul className="explore-member-list">
            {(members ?? []).map((member) => (
              <li key={member.id}>
                <button type="button" className="explore-member"
                  aria-label={copy.follow.viewProfile.replace('{name}', member.displayName)}
                  onClick={() => onOpenMember(member)}>
                  {member.avatarUrl ? (
                    <img className="explore-member-avatar" src={member.avatarUrl} alt="" loading="lazy" />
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
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : tab === 'challenges' ? (
        challenges && challenges.length === 0 ? (
          <div className="explore-empty">
            <p className="feed-empty">{x.emptyChallenges}</p>
            <p>{x.emptyHint}</p>
          </div>
        ) : (
          <div className="meetup-list">
            {(challenges ?? []).map((challenge) => (
              <article key={challenge.id} className="meetup-card"
                onClick={() => onOpenChallenge(challenge)}>
                {challenge.coverUrl && (
                  <img className="meetup-card-cover" src={challenge.coverUrl}
                    alt="" loading="lazy" />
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
        <div className="explore-empty">
          <p className="feed-empty">{x.emptyMeetups}</p>
          <p>{x.emptyHint}</p>
        </div>
      ) : (
        <div className="meetup-list">
          {(meetups ?? []).map((meetup) => (
            <article key={meetup.id} className="meetup-card"
              onClick={() => onOpenMeetup(meetup)}>
              <p className="meetup-label">
                {topicLabel(meetup.topic)} · {formatWhen(meetup.startsAt, meetup.timezone, locale)}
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
