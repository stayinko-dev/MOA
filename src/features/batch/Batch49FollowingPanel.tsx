import { useMemo } from 'react';
import { useLocale } from '../../i18n/locale';
import type { FeedPost } from '../feed/feedApi';
import { buildFollowingSummary } from './batch49Tools';

/**
 * Batch unit 49 following summary, split into its own chunk so
 * the feed only loads it in the following scope. Counted from
 * loaded following posts only; quiet members cannot be named.
 */

export function FollowingSummaryPanel({
  posts, onOpenAuthor, onPickTopic, topicLabel,
}: {
  posts: FeedPost[] | null;
  onOpenAuthor: (authorId: string) => void;
  onPickTopic: (topic: string) => void;
  topicLabel: (topic: string) => string;
}) {
  const { copy } = useLocale();
  const text = copy.batch49Tools;
  const summary = useMemo(
    () => buildFollowingSummary({ posts }), [posts]);
  if (posts === null) return null;
  return (
    <section className="batch49-following" aria-label={text.followingTitle}>
      <h3 className="batch49-title">{text.followingTitle}</h3>
      {summary.quiet ? (
        <p className="batch49-note">{text.followingQuiet}</p>
      ) : (
        <>
          <p className="batch49-note">
            {text.followingSummary
              .replace('{posts}', String(summary.postCount))
              .replace('{authors}', String(summary.authorCount))
              .replace('{reactions}', String(summary.reactions))}
            {summary.photoPosts > 0 && (
              <> · {text.followingPhotos.replace(
                '{count}', String(summary.photoPosts))}</>
            )}
            {' · '}{text.followingActiveDays.replace(
              '{count}', String(summary.activeDays))}
            {' · '}{(summary.trend > 0
              ? text.followingTrendUp.replace(
                '{count}', String(summary.trend))
              : summary.trend < 0
                ? text.followingTrendDown.replace(
                  '{count}', String(-summary.trend))
                : text.followingTrendSame)}
          </p>
          {summary.topAuthors.length > 0 && (
            <div className="feed-chips" role="group"
              aria-label={text.followingTopAuthors}>
              {summary.topAuthors.map((author) => (
                <button key={author.authorId} type="button"
                  className="feed-chip"
                  onClick={() => onOpenAuthor(author.authorId)}>
                  {author.displayName} · {text.followingAuthorPosts
                    .replace('{count}', String(author.postCount))}
                </button>
              ))}
            </div>
          )}
          {summary.topTopics.length > 0 && (
            <div className="feed-chips" role="group"
              aria-label={text.followingTopTopics}>
              {summary.topTopics.map((item) => (
                <button key={item.topic} type="button" className="feed-chip"
                  onClick={() => onPickTopic(item.topic)}>
                  {topicLabel(item.topic)} {item.count}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <p className="batch49-note">{text.followingNote}</p>
    </section>
  );
}

