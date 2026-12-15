/**
 * Batch unit 23, no migration: per-screen CSS split, accessibility
 * recheck and error-boundary / empty-state recheck.
 *
 * CSS: admin and demo rules moved out of global.css into files the
 * lazy admin chunk / demo app import themselves, so the first screen
 * no longer downloads them (docs/performance.md step 3). Shorts was
 * already split the same way. The seed-card rules stay in global.css
 * on purpose: the error boundary renders them when a lazy chunk is
 * exactly what failed.
 *
 * Rechecks that need a real device (keyboard-only pass, screen
 * reader, 200% text) stay "manual" here and in the admin panel;
 * code-level fixes are "done" only where a test locks them.
 */

export type CssSplit = {
  id: 'admin' | 'demo' | 'shorts' | 'feed';
  file: string;
  /** Which bundle pays for the file after the split. */
  loadedWith: 'admin-chunk' | 'demo-only' | 'shorts-chunk' | 'feed-chunk';
};

export const CSS_SPLITS: readonly CssSplit[] = [
  { id: 'admin', file: 'src/features/admin/admin.css', loadedWith: 'admin-chunk' },
  { id: 'demo', file: 'src/features/demo/demo.css', loadedWith: 'demo-only' },
  { id: 'shorts', file: 'src/features/shorts/shorts.css', loadedWith: 'shorts-chunk' },
  // Batch unit 39: batch 30-38 member-app styles moved out of
  // global.css; they load with the lazy feed chunk after sign-in.
  { id: 'feed', file: 'src/features/feed/feed.css', loadedWith: 'feed-chunk' },
];

export type RecheckArea = 'css' | 'accessibility' | 'error-empty';
export type RecheckState = 'done' | 'manual';

export type Recheck = {
  id: string;
  area: RecheckArea;
  state: RecheckState;
};

export const BATCH23_RECHECKS: readonly Recheck[] = [
  { id: 'cssAdminSplit', area: 'css', state: 'done' },
  { id: 'cssDemoSplit', area: 'css', state: 'done' },
  { id: 'cssEntryBudget', area: 'css', state: 'done' },
  { id: 'a11ySkeletonHidden', area: 'accessibility', state: 'done' },
  { id: 'a11yImageAltDefault', area: 'accessibility', state: 'done' },
  { id: 'a11yEmptyHeadingLevel', area: 'accessibility', state: 'done' },
  { id: 'a11yKeyboardPass', area: 'accessibility', state: 'manual' },
  { id: 'a11yScreenReaderPass', area: 'accessibility', state: 'manual' },
  { id: 'a11yTextZoomPass', area: 'accessibility', state: 'manual' },
  { id: 'errorRetryReset', area: 'error-empty', state: 'done' },
  { id: 'errorFocusHeading', area: 'error-empty', state: 'done' },
  { id: 'emptyNextAction', area: 'error-empty', state: 'done' },
];

export type Batch23Summary = {
  cssSplits: number;
  done: number;
  manual: number;
  donePercent: number;
  remaining: Recheck[];
};

export function summarizeBatch23(
  rechecks: readonly Recheck[] = BATCH23_RECHECKS,
): Batch23Summary {
  const done = rechecks.filter((item) => item.state === 'done').length;
  const remaining = rechecks.filter((item) => item.state === 'manual');
  return {
    cssSplits: CSS_SPLITS.length,
    done,
    manual: remaining.length,
    donePercent: rechecks.length === 0
      ? 0
      : Math.round((done / rechecks.length) * 100),
    remaining,
  };
}
