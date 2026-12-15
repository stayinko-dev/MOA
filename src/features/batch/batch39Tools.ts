/**
 * Batch unit 39, no migration: test-environment diagnosis, entry
 * CSS back under its 120 KB target, wider smoke targets.
 *
 * Test environment: 38 DOM tests were reported failing inside
 * jsdom internals (`resolve.hasResolvedStyle`). On a fresh clone of
 * main with `npm ci` the whole suite passes, so the failures were
 * environmental, not code: `hasResolvedStyle` is a jsdom-internal
 * helper (living/css/resolve.js) behind getComputedStyle, and an
 * error there means the installed jsdom tree is inconsistent —
 * a stale/partial node_modules carried across a version bump, or
 * a Node version outside jsdom 31's engines range, which is
 * stricter than Vite's and Vitest's. The fix is a clean install on
 * a supported Node (docs/test-environment.md); package.json now
 * declares that range in `engines` and .nvmrc pins the major.
 *
 * CSS: batch 30-38 member-app styles moved from global.css to
 * src/features/feed/feed.css, loaded with the lazy feed chunk.
 * Entry CSS dropped under the 120 KB launch target and the css
 * ceiling tightened 140 -> 125 KB (scripts/bundle-check.mjs and
 * BUNDLE_BUDGETS in batch21Tools.ts, docs/performance.md).
 *
 * Smoke: og-image and install-icon PNGs joined SMOKE_TARGETS
 * (9 -> 13) and a test locks scripts/smoke-check.mjs to the same
 * list, so the terminal check and the admin button cannot drift.
 */

/** jsdom 31's engines range; the strictest of the test toolchain. */
export const REQUIRED_NODE_RANGE = '^22.22.2 || ^24.15.0 || >=26.0.0';

export type NodeVersion = { major: number; minor: number; patch: number };

export function parseNodeVersion(raw: string): NodeVersion | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(raw.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

function atLeast(version: NodeVersion, major: number, minor: number, patch: number): boolean {
  if (version.major !== major) return version.major > major;
  if (version.minor !== minor) return version.minor > minor;
  return version.patch >= patch;
}

/** True when the version satisfies REQUIRED_NODE_RANGE. */
export function satisfiesRequiredNode(raw: string): boolean {
  const version = parseNodeVersion(raw);
  if (!version) return false;
  if (version.major === 22) return atLeast(version, 22, 22, 2);
  if (version.major === 24) return atLeast(version, 24, 15, 0);
  return version.major >= 26;
}

/** Entry CSS launch target; the split keeps the build under it. */
export const ENTRY_CSS_TARGET_KB = 120;
export const ENTRY_CSS_CEILING_KB = 125;

export function entryCssWithinTarget(sizeKb: number): boolean {
  return Number.isFinite(sizeKb) && sizeKb >= 0 && sizeKb <= ENTRY_CSS_TARGET_KB;
}
