import { useState, type ImgHTMLAttributes } from 'react';

/**
 * Image with lazy loading, async decoding and a reserved aspect
 * ratio so cards do not jump while photos arrive. The first image
 * of a screen can pass `priority` to load eagerly instead.
 * A broken image removes itself rather than showing a broken icon.
 */
export function LazyImage({
  priority = false,
  aspectRatio,
  onError,
  style,
  alt = '',
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & {
  priority?: boolean;
  aspectRatio?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      {...props}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      // fetchPriority is supported by modern browsers; React passes
      // it through as an attribute.
      {...({ fetchPriority: priority ? 'high' : 'low' } as Record<string, string>)}
      style={aspectRatio ? { aspectRatio, ...style } : style}
      onError={(event) => {
        setFailed(true);
        onError?.(event);
      }}
    />
  );
}
