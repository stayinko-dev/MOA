import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { getPopularHashtags } from './batch7Api';
import {
  discoveryReady,
  type DiscoveryProfile, type MemberDiscoveryOptions,
  type PopularHashtag,
} from './batch7Tools';

/**
 * Batch unit 7 panels, no migration:
 * 1. Popular hashtags on explore home, ranked from recent post
 *    bodies; tapping one searches posts for that tag. No tags
 *    yet means no section, never invented rankings.
 * 2. Member discovery toggles (shared interests / same city)
 *    for the explore members tab.
 */

export function PopularHashtagsPanel({ onPick }: {
  onPick: (tag: string) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch7Tools;
  const [tags, setTags] = useState<PopularHashtag[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPopularHashtags()
      .then((result) => { if (!cancelled) setTags(result); })
      .catch(() => { if (!cancelled) setTags([]); });
    return () => { cancelled = true; };
  }, []);

  if (!tags || tags.length === 0) return null;
  return (
    <div className="explore-popular explore-hashtags">
      <h3>{text.hashtagTitle}</h3>
      <p>{text.hashtagNote}</p>
      <div className="feed-chips">
        {tags.map((entry, index) => (
          <button key={entry.tag.toLowerCase()} type="button"
            className="feed-chip explore-popular-chip"
            aria-label={text.hashtagPick
              .replace('{tag}', entry.tag)
              .replace('{count}', String(entry.postCount))}
            onClick={() => onPick(entry.tag)}>
            <span className="explore-rank">{index + 1}</span>
            #{entry.tag}
            <span className="explore-hashtag-count">
              {text.hashtagPosts.replace(
                '{count}', String(entry.postCount))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MemberDiscoveryBar({ mine, options, onChange }: {
  mine: DiscoveryProfile | null;
  options: MemberDiscoveryOptions;
  onChange: (options: MemberDiscoveryOptions) => void;
}) {
  const { copy } = useLocale();
  const text = copy.batch7Tools;
  const ready = discoveryReady(mine);
  return (
    <div className="member-discovery">
      <p className="member-discovery-label">{text.discoveryTitle}</p>
      <div className="feed-chips" role="group"
        aria-label={text.discoveryTitle}>
        <button type="button" aria-pressed={options.sharedInterestsOnly}
          disabled={!ready.interests}
          className={options.sharedInterestsOnly
            ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => onChange({
            ...options,
            sharedInterestsOnly: !options.sharedInterestsOnly,
          })}>
          {text.discoveryShared}
        </button>
        <button type="button" aria-pressed={options.sameCityOnly}
          disabled={!ready.city}
          className={options.sameCityOnly ? 'feed-chip is-on' : 'feed-chip'}
          onClick={() => onChange({
            ...options, sameCityOnly: !options.sameCityOnly,
          })}>
          {text.discoveryCity}
        </button>
      </div>
      {(!ready.interests || !ready.city) && (
        <p className="member-discovery-hint">
          {!ready.interests && !ready.city
            ? text.discoveryHintBoth
            : !ready.interests
              ? text.discoveryHintInterests
              : text.discoveryHintCity}
        </p>
      )}
    </div>
  );
}
