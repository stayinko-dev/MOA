import { useMemo, useState } from 'react';
import { useLocale } from '../../i18n/locale';
import {
  buildProfileLink, encodeQrCode, fillProfileShareText,
} from './batch4Tools';

/**
 * Batch unit 4 panel: my profile share card. The link carries
 * ?member=<username>, which the feed resolves to this profile on
 * load; the QR code is encoded locally (no external library or
 * image service, so the link never leaves the device to render).
 */
export function ProfileShareCard({ username, displayName, visibility }: {
  username: string;
  displayName: string;
  visibility: string;
}) {
  const { copy } = useLocale();
  const text = copy.batch4Tools;
  const [notice, setNotice] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const link = useMemo(
    () => buildProfileLink(window.location.href, username),
    [username],
  );
  const qr = useMemo(
    () => (link && qrOpen ? encodeQrCode(link) : null),
    [link, qrOpen],
  );

  if (!link) return null;

  const shareText = fillProfileShareText(text.shareText, {
    name: displayName, username, link,
  });

  async function handleShare() {
    setNotice(null);
    try {
      if (navigator.share) {
        await navigator.share({ title: copy.brand, text: shareText, url: link! });
        return;
      }
      await navigator.clipboard.writeText(link!);
      setNotice(text.linkCopied);
    } catch (error) {
      // Cancelling the share sheet is not an error.
      if (error instanceof Error && error.name === 'AbortError') return;
      setNotice(text.shareError);
    }
  }

  async function handleCopy() {
    setNotice(null);
    try {
      await navigator.clipboard.writeText(link!);
      setNotice(text.linkCopied);
    } catch {
      setNotice(text.shareError);
    }
  }

  // One path for all dark modules keeps the SVG small.
  const qrPath = qr
    ? qr.modules.flatMap((row, y) => row.flatMap(
      (dark, x) => (dark ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []),
    )).join('')
    : '';

  return (
    <section aria-label={text.shareTitle}>
      <h3 className="profile-posts-title">{text.shareTitle}</h3>
      <p className="feed-sample-note">{text.shareNote}</p>
      <div className="profile-share-card">
        <div className="profile-share-main">
          <strong>{displayName || `@${username}`}</strong>
          <span>@{username}</span>
          <span className="profile-share-link">{link}</span>
          {visibility === 'private' && (
            <span className="profile-share-private">{text.sharePrivateNote}</span>
          )}
        </div>
        <div className="profile-share-actions">
          <button type="button" className="feed-publish"
            onClick={() => void handleShare()}>
            {text.shareButton}
          </button>
          <button type="button" className="notifications-mark-all"
            onClick={() => void handleCopy()}>
            {text.copyLink}
          </button>
          <button type="button" className="notifications-mark-all"
            aria-expanded={qrOpen}
            onClick={() => setQrOpen((open) => !open)}>
            {qrOpen ? text.hideQr : text.showQr}
          </button>
        </div>
        {qrOpen && (qr ? (
          <figure className="profile-share-qr">
            <svg
              viewBox={`0 0 ${qr.size + 8} ${qr.size + 8}`}
              role="img"
              aria-label={text.qrAlt.replace('{username}', username)}
            >
              <rect width={qr.size + 8} height={qr.size + 8} fill="#fffdf9" />
              <path d={qrPath} fill="#2b2118" />
            </svg>
            <figcaption>{text.qrHint}</figcaption>
          </figure>
        ) : (
          <p className="feed-empty">{text.qrUnavailable}</p>
        ))}
        {notice && <p className="feed-sample-note" role="status">{notice}</p>}
      </div>
    </section>
  );
}
