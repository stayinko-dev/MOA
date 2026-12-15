/**
 * Batch unit 21, no migration: launch-readiness gates and bundle
 * budget evaluation. The gates mirror docs/launch-checklist.md so
 * the admin ops tab shows the same remaining work as the document.
 * A gate is only "done" when it is implemented and verified in
 * code or tests; implemented-but-unverified work stays "pending"
 * and decisions only the owner can make stay "owner". Nothing
 * here reads member data.
 */

export type LaunchGateState = 'done' | 'pending' | 'owner';

export type LaunchGate = {
  id: string;
  state: LaunchGateState;
};

export const LAUNCH_GATES: LaunchGate[] = [
  // Implemented and covered by the test suite / build.
  { id: 'coreFeatures', state: 'done' },
  { id: 'adminDashboard', state: 'done' },
  { id: 'policyDrafts', state: 'done' },
  { id: 'accountDeletion', state: 'done' },
  { id: 'reportBlock', state: 'done' },
  // Implemented, but not yet verified end to end.
  { id: 'masterSql', state: 'pending' },
  { id: 'realAccountE2e', state: 'pending' },
  { id: 'pagesDeploy', state: 'pending' },
  { id: 'seedContent', state: 'pending' },
  { id: 'bundleTightening', state: 'pending' },
  { id: 'deadCodeFiles', state: 'pending' },
  // Only the owner can decide or provide these.
  { id: 'businessInfo', state: 'owner' },
  { id: 'legalReview', state: 'owner' },
  { id: 'domainEmail', state: 'owner' },
  { id: 'payment', state: 'owner' },
  { id: 'socialLogin', state: 'owner' },
];

export type LaunchReadinessSummary = {
  total: number;
  done: number;
  pending: number;
  owner: number;
  /** Percent of gates done, rounded; 0 when there are no gates. */
  donePercent: number;
  remaining: LaunchGate[];
};

export function summarizeLaunchReadiness(
  gates: LaunchGate[] = LAUNCH_GATES,
): LaunchReadinessSummary {
  const done = gates.filter((gate) => gate.state === 'done').length;
  const pending = gates.filter((gate) => gate.state === 'pending').length;
  const owner = gates.filter((gate) => gate.state === 'owner').length;
  return {
    total: gates.length,
    done,
    pending,
    owner,
    donePercent: gates.length === 0 ? 0 : Math.round((done / gates.length) * 100),
    remaining: gates.filter((gate) => gate.state !== 'done'),
  };
}

/**
 * Bundle budgets in KB. `target` is the launch goal from
 * docs/performance.md; `ceiling` is the interim regression guard
 * enforced by scripts/bundle-check.mjs until the entry chunk
 * (both locales ship in it today) and the feed chunk are split.
 * Keep the ceilings in sync with that script.
 */
export const BUNDLE_BUDGETS = [
  { id: 'entry', targetKb: 120, ceilingKb: 140 },
  { id: 'react', targetKb: 250, ceilingKb: 250 },
  { id: 'supabase', targetKb: 250, ceilingKb: 250 },
  { id: 'lazy', targetKb: 320, ceilingKb: 340 },
  { id: 'css', targetKb: 120, ceilingKb: 140 },
] as const;

export type BundleBudgetId = (typeof BUNDLE_BUDGETS)[number]['id'];

export type BundleEvaluation = {
  id: BundleBudgetId;
  sizeKb: number;
  targetKb: number;
  ceilingKb: number;
  overTarget: boolean;
  overCeiling: boolean;
};

export function evaluateBundleSizes(
  sizesKb: Partial<Record<BundleBudgetId, number>>,
): BundleEvaluation[] {
  return BUNDLE_BUDGETS.flatMap((budget) => {
    const sizeKb = sizesKb[budget.id];
    if (sizeKb === undefined || !Number.isFinite(sizeKb) || sizeKb < 0) return [];
    return [{
      id: budget.id,
      sizeKb,
      targetKb: budget.targetKb,
      ceilingKb: budget.ceilingKb,
      overTarget: sizeKb > budget.targetKb,
      overCeiling: sizeKb > budget.ceilingKb,
    }];
  });
}
