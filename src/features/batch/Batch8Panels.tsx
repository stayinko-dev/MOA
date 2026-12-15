import { useEffect, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import { relativeTime } from '../../lib/datetime';
import { getMyMediaPosts } from './batch8Api';
import {
  collectMyPhotos, collectMyShorts, collectReviewPhotos,
  summarizeMyMedia,
  type MyMediaPost, type MyPhoto, type ReviewBoardPost,
} from './batch8Tools';

/**
 * Batch unit 8 panels, no migration:
 * 1. My photos gallery on MY, flattened from my own photo posts.
 * 2. Meetup review photos under the reviews: board review/photo
 *    posts with a photo from after the meetup started, labeled
 *    as board photos because reviews carry no photo column.
 * 3. My Shorts list on MY, from my own video posts.
 * Panels 1 and 3 share one load of my media posts.
 */

const PHOTO_PAGE = 9;
const SHORT_PAGE = 5;

export function MyMediaPanels() {
  const { copy, locale } = useLocale();
  const text = copy.batch8Tools;
  const [posts, setPosts] = useState<MyMediaPost[] | null | 'failed'>(null);
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [showAllShorts, setShowAllShorts] = useState(false);
  const [selected, setSelected] = useState<MyPhoto | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyMediaPosts()
      .then((result) => {
        if (!cancelled) setPosts(result ?? 'failed');
      })
      .catch(() => { if (!cancelled) setPosts('failed'); });
    return () => { cancelled = true; };
  }, []);

  if (posts === null) {
    return (
      <>
        <h3 className="profile-posts-title">{text.photosTitle}</h3>
        <p className="feed-empty" role="status">{text.mediaLoading}</p>
      </>
    );
  }
  if (posts === 'failed') {
    return (
      <>
        <h3 className="profile-posts-title">{text.photosTitle}</h3>
        <p className="feed-empty">{text.mediaError}</p>
      </>
    );
  }

  const photos = collectMyPhotos(posts);
  const shorts = collectMyShorts(posts);
  const summary = summarizeMyMedia(posts);
  const visiblePhotos = showAllPhotos ? photos : photos.slice(0, PHOTO_PAGE);
  const visibleShorts = showAllShorts ? shorts : shorts.slice(0, SHORT_PAGE);

  return (
    <>
      <h3 className="profile-posts-title">{text.photosTitle}</h3>
      <p className="feed-sample-note">{text.photosNote}</p>
      {photos.length === 0 ? (
        <p className="feed-empty">{text.photosEmpty}</p>
      ) : (
        <>
          <p className="my-media-count">
            {text.photosCount
              .replace('{photos}', String(summary.photos))
              .replace('{posts}', String(summary.photoPosts))}
          </p>
          <div className="group-gallery">
            {visiblePhotos.map((photo) => (
              <button key={`${photo.postId}-${photo.position}`}
                type="button" className="group-gallery-item"
                aria-pressed={selected?.url === photo.url}
                aria-label={text.photoOpen
                  .replace('{when}', relativeTime(photo.createdAt, locale))}
                onClick={() => setSelected(
                  selected?.url === photo.url ? null : photo,
                )}>
                <img src={photo.url} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
          {selected && (
            <figure className="my-media-selected">
              <img src={selected.url} alt="" decoding="async" />
              <figcaption>
                <span>{relativeTime(selected.createdAt, locale)}</span>
                <span aria-label={copy.feed.likes}>♡ {selected.likeCount}</span>
                <span aria-label={copy.feed.comments}>
                  💬 {selected.commentCount}
                </span>
                {selected.body && <p>{selected.body}</p>}
              </figcaption>
            </figure>
          )}
          {photos.length > PHOTO_PAGE && (
            <button type="button" className="feed-chip my-media-more"
              aria-expanded={showAllPhotos}
              onClick={() => setShowAllPhotos(!showAllPhotos)}>
              {showAllPhotos ? text.showLess : text.photosMore
                .replace('{count}', String(photos.length - PHOTO_PAGE))}
            </button>
          )}
        </>
      )}

      <h3 className="profile-posts-title">{text.shortsTitle}</h3>
      <p className="feed-sample-note">{text.shortsNote}</p>
      {shorts.length === 0 ? (
        <p className="feed-empty">{text.shortsEmpty}</p>
      ) : (
        <>
          <p className="my-media-count">
            {text.shortsCount.replace('{count}', String(summary.shorts))}
          </p>
          <ul className="my-shorts-list">
            {visibleShorts.map((short) => (
              <li key={short.postId} className="my-shorts-item">
                <video src={short.videoUrl} controls muted playsInline
                  preload="metadata" aria-label={short.body || text.shortsTitle} />
                <div className="my-shorts-meta">
                  {short.body && <p>{short.body}</p>}
                  <span>
                    {relativeTime(short.createdAt, locale)}
                    {' · '}♡ {short.likeCount}
                    {' · '}💬 {short.commentCount}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {shorts.length > SHORT_PAGE && (
            <button type="button" className="feed-chip my-media-more"
              aria-expanded={showAllShorts}
              onClick={() => setShowAllShorts(!showAllShorts)}>
              {showAllShorts ? text.showLess : text.shortsMore
                .replace('{count}', String(shorts.length - SHORT_PAGE))}
            </button>
          )}
        </>
      )}
    </>
  );
}

export function ReviewPhotosPanel({ posts, startsAt }: {
  posts: ReviewBoardPost[] | null;
  startsAt: string;
}) {
  const { copy, locale } = useLocale();
  const text = copy.batch8Tools;
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  if (posts === null) return null;
  const photos = collectReviewPhotos(posts, startsAt);
  const selected = photos.find((photo) => photo.url === selectedUrl) ?? null;
  return (
    <div className="review-photos">
      <h4>{text.reviewPhotosTitle}</h4>
      <p className="review-photos-note">{text.reviewPhotosNote}</p>
      {photos.length === 0 ? (
        <p className="feed-empty">{text.reviewPhotosEmpty}</p>
      ) : (
        <>
          <div className="group-gallery">
            {photos.map((photo) => (
              <button key={photo.postId} type="button"
                className="group-gallery-item"
                aria-pressed={selectedUrl === photo.url}
                aria-label={text.reviewPhotoOpen
                  .replace('{name}', photo.authorLabel || text.reviewPhotosTitle)}
                onClick={() => setSelectedUrl(
                  selectedUrl === photo.url ? null : photo.url,
                )}>
                <img src={photo.url} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
          {selected && (
            <figure className="my-media-selected">
              <img src={selected.url} alt="" decoding="async" />
              <figcaption>
                <span>{selected.authorLabel}</span>
                <span>{relativeTime(selected.createdAt, locale)}</span>
                {selected.body && <p>{selected.body}</p>}
              </figcaption>
            </figure>
          )}
        </>
      )}
    </div>
  );
}
