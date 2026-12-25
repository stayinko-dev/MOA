/**
 * Smoke-check targets and result evaluation (pure, unit-tested).
 *
 * The same target list drives `scripts/smoke-check.mjs` (live site,
 * from a terminal/CI) and the admin Operations tab button (same-origin
 * fetch). A check passes only on HTTP 200 with every expected marker
 * in the body, so a soft-404, a blank shell, or the wrong page served
 * under a policy URL never reads as healthy. Batch unit 24 widened
 * the list from the first screen + policy pages to the install and
 * offline shell (manifest, offline page, service worker) and gave
 * batch unit 25 added robots.txt/sitemap.xml and share-meta markers
 * on the home target; it also
 * each target page-specific markers instead of one shared "MOAFANS".
 */

export type SmokeTargetId =
  | 'home' | 'terms' | 'privacy' | 'community-policy'
  | 'manifest' | 'offline' | 'service-worker' | 'robots' | 'sitemap'
  | 'og-image' | 'icon-192' | 'icon-512' | 'apple-touch-icon';

export type SmokeTarget = {
  id: SmokeTargetId;
  /** Path relative to the app base ('' is the first screen). */
  path: string;
  /** Substrings that must all appear in the response body. */
  markers: string[];
};

export const SMOKE_TARGETS: SmokeTarget[] = [
  { id: 'home', path: '', markers: ['MOAFANS', 'id="root"', 'property="og:title"', 'rel="canonical"', 'og-image.png', 'application/ld+json'] },
  { id: 'terms', path: 'terms.html', markers: ['MOAFANS 이용약관'] },
  { id: 'privacy', path: 'privacy.html', markers: ['MOAFANS 개인정보 처리방침'] },
  { id: 'community-policy', path: 'community-policy.html', markers: ['MOAFANS 커뮤니티 운영정책'] },
  { id: 'manifest', path: 'manifest.webmanifest', markers: ['"short_name":"MOAFANS"', '"display":"standalone"'] },
  { id: 'offline', path: 'offline.html', markers: ['MOAFANS — Offline'] },
  { id: 'service-worker', path: 'sw.js', markers: ['moa-shell'] },
  { id: 'robots', path: 'robots.txt', markers: ['User-agent: *', 'Sitemap: https://stayinko-dev.github.io/MOA/sitemap.xml'] },
  { id: 'sitemap', path: 'sitemap.xml', markers: ['<urlset', 'https://stayinko-dev.github.io/MOA/terms.html'] },
  // Batch unit 39: share/install images are generated into dist at
  // build time, so a broken image step used to pass smoke while
  // messengers and home screens showed nothing. PNG bodies are
  // checked by their signature text; a soft-404 HTML page has none.
  { id: 'og-image', path: 'og-image.png', markers: ['PNG'] },
  { id: 'icon-192', path: 'icons/icon-192.png', markers: ['PNG'] },
  { id: 'icon-512', path: 'icons/icon-512.png', markers: ['PNG'] },
  { id: 'apple-touch-icon', path: 'icons/apple-touch-icon.png', markers: ['PNG'] },
];

/** A passing page slower than this is reported as slow, not failed. */
export const SMOKE_SLOW_MS = 3000;

export type SmokeObservation = {
  id: SmokeTargetId;
  /** HTTP status, or null when the request itself failed. */
  status: number | null;
  body: string;
  /** Round-trip time when the caller measured it. */
  durationMs?: number | null;
};

export type SmokeResult = {
  id: SmokeTargetId;
  ok: boolean;
  /** Machine-readable failure cause; null when ok. */
  reason: 'missing' | 'http' | 'marker' | null;
  status: number | null;
  /** Markers absent from the body (empty when ok or not fetched). */
  missingMarkers: string[];
  durationMs: number | null;
  /** Passed, but slower than SMOKE_SLOW_MS. */
  slow: boolean;
};

export function evaluateSmoke(
  observations: SmokeObservation[],
  targets: SmokeTarget[] = SMOKE_TARGETS,
): SmokeResult[] {
  return targets.map((target) => {
    const seen = observations.find((o) => o.id === target.id);
    if (!seen) {
      return {
        id: target.id, ok: false, reason: 'missing', status: null,
        missingMarkers: [], durationMs: null, slow: false,
      };
    }
    const durationMs = typeof seen.durationMs === 'number' ? seen.durationMs : null;
    if (seen.status !== 200) {
      return {
        id: target.id, ok: false, reason: 'http', status: seen.status,
        missingMarkers: [], durationMs, slow: false,
      };
    }
    const missingMarkers = target.markers.filter((marker) => !seen.body.includes(marker));
    if (missingMarkers.length > 0) {
      return {
        id: target.id, ok: false, reason: 'marker', status: seen.status,
        missingMarkers, durationMs, slow: false,
      };
    }
    return {
      id: target.id, ok: true, reason: null, status: seen.status,
      missingMarkers: [], durationMs,
      slow: durationMs !== null && durationMs > SMOKE_SLOW_MS,
    };
  });
}

export type SmokeSummary = {
  total: number;
  passed: number;
  failed: SmokeTargetId[];
  /** Passing targets that were slow; still counted as passed. */
  slow: SmokeTargetId[];
  /** 0–100, rounded; 0 when nothing ran. */
  passPercent: number;
  allOk: boolean;
};

export function summarizeSmoke(results: SmokeResult[]): SmokeSummary {
  const failed = results.filter((r) => !r.ok).map((r) => r.id);
  const passed = results.length - failed.length;
  return {
    total: results.length,
    passed,
    failed,
    slow: results.filter((r) => r.ok && r.slow).map((r) => r.id),
    passPercent: results.length === 0 ? 0 : Math.round((passed / results.length) * 100),
    allOk: results.length > 0 && failed.length === 0,
  };
}

/** Last in-browser run, remembered per device for the Operations tab. */
export type LastSmokeCheck = {
  at: string;
  passed: number;
  total: number;
  failed: string[];
};

export const LAST_SMOKE_KEY = 'moa:last-smoke-check';

export function parseLastSmokeCheck(raw: string | null): LastSmokeCheck | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<LastSmokeCheck>;
    if (typeof value.at !== 'string' || Number.isNaN(Date.parse(value.at))) return null;
    if (typeof value.passed !== 'number' || typeof value.total !== 'number') return null;
    if (!Array.isArray(value.failed)) return null;
    const failed = value.failed.filter((f): f is string => typeof f === 'string');
    // A record whose numbers disagree is corrupt, not a partial pass.
    if (value.total <= 0 || value.passed < 0 || value.passed > value.total) return null;
    if (failed.length !== value.failed.length) return null;
    if (value.passed + failed.length !== value.total) return null;
    return { at: value.at, passed: value.passed, total: value.total, failed };
  } catch {
    return null;
  }
}

export type SmokeFreshness = 'never' | 'fresh' | 'stale' | 'failed';

/** How much the last run can be trusted in the ops checklist. */
export function smokeFreshness(
  last: LastSmokeCheck | null,
  now: Date = new Date(),
  maxAgeMs: number = 24 * 60 * 60 * 1000,
): SmokeFreshness {
  if (!last) return 'never';
  if (last.failed.length > 0) return 'failed';
  return now.getTime() - Date.parse(last.at) <= maxAgeMs ? 'fresh' : 'stale';
}
