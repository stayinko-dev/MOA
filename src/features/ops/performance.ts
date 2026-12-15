/**
 * Performance helpers for the performance unit.
 *
 * Everything here is derived from the visitor's own device: the
 * Network Information API (where available), navigation/resource
 * timing, and simple list windowing. No identifiers, URLs with query
 * strings, or member data are stored — the admin panel only shows
 * this device's last snapshot, never other members' numbers.
 */

export const FEED_PAGE_SIZE = 12;
export const LAST_PERFORMANCE_KEY = 'moa-performance-last-v1';

export type ConnectionLike = {
  effectiveType?: string;
  saveData?: boolean;
  downlink?: number;
};

/** Slow enough that heavy media should wait and the user gets a note. */
export function isSlowConnection(connection: ConnectionLike | null | undefined): boolean {
  if (!connection) return false;
  if (connection.saveData) return true;
  const type = (connection.effectiveType ?? '').toLowerCase();
  return type === 'slow-2g' || type === '2g' || type === '3g';
}

export function currentConnection(): ConnectionLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { connection?: ConnectionLike };
  return nav.connection ?? null;
}

/**
 * Incremental list window ("virtualization-lite"): render the first
 * page, then grow by one page as the reader approaches the end.
 * Keeps DOM/image count bounded on long feeds without a windowing
 * library or scroll-jank from absolute positioning.
 */
export function nextVisibleCount(current: number, total: number, pageSize = FEED_PAGE_SIZE): number {
  if (total <= 0) return 0;
  return Math.min(total, Math.max(pageSize, current) + pageSize);
}

export function initialVisibleCount(total: number, pageSize = FEED_PAGE_SIZE): number {
  return Math.min(Math.max(total, 0), pageSize);
}

export type PerformanceSnapshot = {
  at: string;
  /** Time to first byte of the document, ms. */
  ttfbMs: number | null;
  /** DOMContentLoaded from navigation start, ms. */
  domReadyMs: number | null;
  /** Full load event from navigation start, ms. */
  loadMs: number | null;
  /** Number of resources the browser fetched for this page. */
  resourceCount: number;
  /** Sum of transferred bytes where the browser reports them. */
  transferBytes: number;
  effectiveType: string | null;
  saveData: boolean;
};

function roundMs(value: number | undefined): number | null {
  if (value === undefined || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value);
}

export function summarizePerformance(input: {
  navigation?: { responseStart?: number; domContentLoadedEventEnd?: number; loadEventEnd?: number } | null;
  resources?: { transferSize?: number }[];
  connection?: ConnectionLike | null;
  at?: string;
}): PerformanceSnapshot {
  const resources = input.resources ?? [];
  return {
    at: input.at ?? new Date().toISOString(),
    ttfbMs: roundMs(input.navigation?.responseStart),
    domReadyMs: roundMs(input.navigation?.domContentLoadedEventEnd),
    loadMs: roundMs(input.navigation?.loadEventEnd),
    resourceCount: resources.length,
    transferBytes: resources.reduce(
      (sum, resource) => sum + (resource.transferSize && resource.transferSize > 0 ? resource.transferSize : 0),
      0,
    ),
    effectiveType: input.connection?.effectiveType ?? null,
    saveData: Boolean(input.connection?.saveData),
  };
}

export function collectPerformanceSnapshot(): PerformanceSnapshot | null {
  if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
    return null;
  }
  const navigation = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  return summarizePerformance({
    navigation: navigation
      ? {
          responseStart: navigation.responseStart,
          domContentLoadedEventEnd: navigation.domContentLoadedEventEnd,
          loadEventEnd: navigation.loadEventEnd,
        }
      : null,
    resources: resources.map((resource) => ({ transferSize: resource.transferSize })),
    connection: currentConnection(),
  });
}

export function parsePerformanceSnapshot(raw: string | null): PerformanceSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PerformanceSnapshot>;
    if (typeof parsed.at !== 'string') return null;
    return {
      at: parsed.at,
      ttfbMs: typeof parsed.ttfbMs === 'number' ? parsed.ttfbMs : null,
      domReadyMs: typeof parsed.domReadyMs === 'number' ? parsed.domReadyMs : null,
      loadMs: typeof parsed.loadMs === 'number' ? parsed.loadMs : null,
      resourceCount: typeof parsed.resourceCount === 'number' ? parsed.resourceCount : 0,
      transferBytes: typeof parsed.transferBytes === 'number' ? parsed.transferBytes : 0,
      effectiveType: typeof parsed.effectiveType === 'string' ? parsed.effectiveType : null,
      saveData: Boolean(parsed.saveData),
    };
  } catch {
    return null;
  }
}

/** Remember this device's snapshot for the admin operations panel. */
export function recordPerformanceSnapshot(): void {
  try {
    const snapshot = collectPerformanceSnapshot();
    if (snapshot) window.localStorage.setItem(LAST_PERFORMANCE_KEY, JSON.stringify(snapshot));
  } catch {
    /* private mode or no timing API: the panel shows "not measured" */
  }
}

export function readPerformanceSnapshot(): PerformanceSnapshot | null {
  try {
    return parsePerformanceSnapshot(window.localStorage.getItem(LAST_PERFORMANCE_KEY));
  } catch {
    return null;
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
