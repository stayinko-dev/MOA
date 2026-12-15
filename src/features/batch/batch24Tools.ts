/**
 * Batch unit 24, no migration: E2E smoke strengthening, core-flow
 * test coverage, and an auto-evaluated admin operations checklist.
 *
 * The ops tab already showed raw counts; this turns them into one
 * verdict per area so an operator sees what needs action first
 * instead of reading every number. States stay honest: a count that
 * cannot be read yet is "pending" (migration not applied), never a
 * fake zero, and checks that need a real device stay "manual".
 */
import type { OpsStatus } from '../ops/opsApi';
import { smokeFreshness, type LastSmokeCheck } from '../ops/smokeChecks';

export type OpsCheckState = 'ok' | 'attention' | 'pending' | 'manual';

export type OpsCheckId =
  | 'migrations' | 'seed' | 'openReports' | 'clientErrors'
  | 'serverErrors' | 'smoke' | 'accessibility' | 'performance';

export type OpsCheck = {
  id: OpsCheckId;
  state: OpsCheckState;
  /** Raw number behind the verdict, null when it cannot be read. */
  value: number | null;
};

export type OpsChecklistInput = {
  status: OpsStatus;
  smoke: LastSmokeCheck | null;
  /** Accessibility checks marked done on this device. */
  accessibilityDone: number;
  accessibilityTotal: number;
  /** Whether a performance snapshot exists on this device. */
  performanceMeasured: boolean;
  now?: Date;
};

export type OpsChecklist = {
  checks: OpsCheck[];
  ok: number;
  attention: number;
  pending: number;
  manual: number;
  /** Share of auto-checkable items that are ok, 0–100. */
  autoPercent: number;
  /** Non-ok items, attention first, then pending, then manual. */
  nextActions: OpsCheck[];
};

const STATE_ORDER: Record<OpsCheckState, number> = {
  attention: 0, pending: 1, manual: 2, ok: 3,
};

export function evaluateOpsChecklist(input: OpsChecklistInput): OpsChecklist {
  const { status } = input;
  const pendingMigrations = status.migrations.filter((m) => !m.applied).length;
  const freshness = smokeFreshness(input.smoke, input.now ?? new Date());

  const checks: OpsCheck[] = [
    {
      id: 'migrations',
      state: pendingMigrations === 0 ? 'ok' : 'pending',
      value: pendingMigrations,
    },
    {
      id: 'seed',
      // Seed rows are fine while testing, but must not ship as content.
      state: status.seedTotal === null ? 'pending'
        : status.seedTotal > 0 ? 'attention' : 'ok',
      value: status.seedTotal,
    },
    {
      id: 'openReports',
      state: status.openReports === null ? 'pending'
        : status.openReports > 0 ? 'attention' : 'ok',
      value: status.openReports,
    },
    {
      id: 'clientErrors',
      state: status.clientErrors24h === null ? 'pending'
        : status.clientErrors24h > 0 ? 'attention' : 'ok',
      value: status.clientErrors24h,
    },
    {
      id: 'serverErrors',
      state: status.serverErrors === null ? 'pending'
        : status.serverErrors > 0 ? 'attention' : 'ok',
      value: status.serverErrors,
    },
    {
      id: 'smoke',
      state: freshness === 'fresh' ? 'ok'
        : freshness === 'failed' ? 'attention' : 'manual',
      value: input.smoke ? input.smoke.passed : null,
    },
    {
      id: 'accessibility',
      state: input.accessibilityDone >= input.accessibilityTotal && input.accessibilityTotal > 0
        ? 'ok' : 'manual',
      value: input.accessibilityDone,
    },
    {
      id: 'performance',
      state: input.performanceMeasured ? 'ok' : 'manual',
      value: null,
    },
  ];

  const count = (state: OpsCheckState) => checks.filter((c) => c.state === state).length;
  const ok = count('ok');
  const attention = count('attention');
  const pending = count('pending');
  const manual = count('manual');
  // Only server-side signals are auto-checkable; smoke, accessibility
  // and performance depend on a device visit, so they never move
  // this percentage either way.
  const autoChecks = checks.filter(
    (c) => c.id !== 'smoke' && c.id !== 'accessibility' && c.id !== 'performance',
  );
  const autoOk = autoChecks.filter((c) => c.state === 'ok').length;
  const autoTotal = autoChecks.length;

  return {
    checks,
    ok,
    attention,
    pending,
    manual,
    autoPercent: autoTotal === 0 ? 0 : Math.round((autoOk / autoTotal) * 100),
    nextActions: checks
      .filter((c) => c.state !== 'ok')
      .sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]),
  };
}
