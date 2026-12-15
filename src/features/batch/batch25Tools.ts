/**
 * Batch unit 25: PWA offline/install guidance, share meta, and
 * robots/sitemap — pure helpers so the rules are unit-tested and the
 * static files in public/ cannot drift from them.
 *
 * No migration: everything here is device state or static files.
 */

/** Canonical live origin + project path (GitHub Pages). */
export const SITE_URL = 'https://stayinko-dev.github.io/MOA/';

/** Public pages a crawler may index. Member content stays behind
 * sign-in and is never listed; sample/prototype pages are excluded. */
export const SITEMAP_PATHS = [
  '',
  'terms.html',
  'privacy.html',
  'community-policy.html',
] as const;

export function buildSitemapXml(siteUrl: string = SITE_URL): string {
  const base = siteUrl.replace(/\/?$/, '/');
  const urls = SITEMAP_PATHS.map((path, index) => [
    '  <url>',
    `    <loc>${base}${path}</loc>`,
    `    <changefreq>${index === 0 ? 'weekly' : 'monthly'}</changefreq>`,
    `    <priority>${index === 0 ? '1.0' : '0.5'}</priority>`,
    '  </url>',
  ].join('\n')).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function buildRobotsTxt(siteUrl: string = SITE_URL): string {
  const base = siteUrl.replace(/\/?$/, '/');
  return [
    '# MOA — interest community. Member content is behind sign-in;',
    '# only the public pages in the sitemap are meant to be indexed.',
    '# Note: crawlers read robots.txt from the domain root, so on the',
    '# GitHub Pages project site this file is advisory until MOA moves',
    '# to its own domain. The sitemap can still be submitted directly.',
    'User-agent: *',
    'Allow: /',
    'Disallow: /MOA/admin-demo.html',
    'Disallow: /MOA/moa-prototype.html',
    'Disallow: /MOA/offline.html',
    '',
    `Sitemap: ${base}sitemap.xml`,
    '',
  ].join('\n');
}

/** How long "Not now" silences the install prompt before one re-offer. */
export const INSTALL_REOFFER_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Whether the install prompt may show given the stored dismissal.
 * Stored value is the dismissal timestamp (ms). The legacy value '1'
 * (dismissed before timestamps existed) is respected as a dismissal
 * with no known date, so it stays silent rather than re-nagging.
 * Garbage values are ignored (prompt may show).
 */
export function shouldShowInstall(
  dismissedRaw: string | null,
  now: number = Date.now(),
): boolean {
  if (!dismissedRaw) return true;
  if (dismissedRaw === '1') return false;
  const dismissedAt = Number(dismissedRaw);
  if (!Number.isFinite(dismissedAt) || dismissedAt <= 0) return true;
  return now - dismissedAt >= INSTALL_REOFFER_MS;
}

export type ConnectionBanner = 'hidden' | 'offline' | 'back-online';

/**
 * Banner state transitions: offline shows a persistent notice,
 * coming back shows a brief confirmation, and a page that starts
 * online never flashes "back online".
 */
export function nextConnectionBanner(
  current: ConnectionBanner,
  online: boolean,
): ConnectionBanner {
  if (!online) return 'offline';
  return current === 'offline' ? 'back-online' : 'hidden';
}
