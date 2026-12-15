/**
 * Smoke-check targets and result evaluation (pure, unit-tested).
 *
 * The same target list drives `scripts/smoke-check.mjs` (live site,
 * from a terminal/CI) and the admin Operations tab button (same-origin
 * fetch). A check passes only on HTTP 200 with the expected marker in
 * the body, so a soft-404 or a blank shell never reads as healthy.
 */

export type SmokeTarget = {
  id: 'home' | 'terms' | 'privacy' | 'community-policy';
  /** Path relative to the app base ('' is the first screen). */
  path: string;
  /** Substring that must appear in the response body. */
  marker: string;
};

export const SMOKE_TARGETS: SmokeTarget[] = [
  { id: 'home', path: '', marker: 'MOA' },
  { id: 'terms', path: 'terms.html', marker: 'MOA' },
  { id: 'privacy', path: 'privacy.html', marker: 'MOA' },
  { id: 'community-policy', path: 'community-policy.html', marker: 'MOA' },
];

export type SmokeObservation = {
  id: SmokeTarget['id'];
  /** HTTP status, or null when the request itself failed. */
  status: number | null;
  body: string;
};

export type SmokeResult = {
  id: SmokeTarget['id'];
  ok: boolean;
  /** Machine-readable failure cause; null when ok. */
  reason: 'missing' | 'http' | 'marker' | null;
  status: number | null;
};

export function evaluateSmoke(
  observations: SmokeObservation[],
  targets: SmokeTarget[] = SMOKE_TARGETS,
): SmokeResult[] {
  return targets.map((target) => {
    const seen = observations.find((o) => o.id === target.id);
    if (!seen) return { id: target.id, ok: false, reason: 'missing', status: null };
    if (seen.status !== 200) {
      return { id: target.id, ok: false, reason: 'http', status: seen.status };
    }
    if (!seen.body.includes(target.marker)) {
      return { id: target.id, ok: false, reason: 'marker', status: seen.status };
    }
    return { id: target.id, ok: true, reason: null, status: seen.status };
  });
}

export type SmokeSummary = {
  total: number;
  passed: number;
  failed: SmokeTarget['id'][];
  allOk: boolean;
};

export function summarizeSmoke(results: SmokeResult[]): SmokeSummary {
  const failed = results.filter((r) => !r.ok).map((r) => r.id);
  return {
    total: results.length,
    passed: results.length - failed.length,
    failed,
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
    return {
      at: value.at,
      passed: value.passed,
      total: value.total,
      failed: value.failed.filter((f): f is string => typeof f === 'string'),
    };
  } catch {
    return null;
  }
}
