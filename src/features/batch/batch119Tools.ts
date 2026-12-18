/**
 * Batch unit 119 (12 units in one PR): launch-gate closing, round 6
 * (operator handover, release notes, version management, rollback,
 * feature flags, experiments, analytics dictionary, privacy impact,
 * accessibility / performance / security launch checks, and the
 * final launch verdict). No migration: reuses batch 118 rows plus
 * member/post/comment/like counts. Owner writing and decisions stay
 * not-done; unreadable sources stay null, never a fake zero. The
 * final verdict never says ready while a gate, the master SQL, a
 * policy placeholder or the real-account beta walk is open.
 */
import {
  summarizeB114GateProgress, summarizeB114MasterSql,
} from './batch114Tools';
import {
  summarizeB115ErrorAlert, summarizeB115PlaceholderLocations,
} from './batch115Tools';
import { summarizeB116LaunchDay } from './batch116Tools';
import { summarizeB117Daily } from './batch117Tools';
import {
  summarizeB118Handbook, type B118Input,
} from './batch118Tools';

export type B119Input = B118Input & {
  membersTotal: number | null;
  postsTotal: number | null;
  comments30d: number | null;
  likes30d: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 1. Operator handover: handbook signals, audit readability and
 *  the daily calm state are real; the written handover note and a
 *  named backup operator are owner work. Admin ids never shown. */
export function summarizeB119Handover(input: B119Input, now = new Date()) {
  const handbook = summarizeB118Handbook(input, now);
  const daily = summarizeB117Daily(input, now);
  const steps = [
    { id: 'handbookSignals', done: handbook.done >= 2 },
    { id: 'auditReadable', done: input.audit !== null },
    { id: 'handoverNote', done: false },
    { id: 'backupOperator', done: false },
  ];
  return {
    ...checklist(steps),
    handbookDone: handbook.done,
    auditRows: input.audit?.length ?? null,
    calm: daily.calm,
  };
}

/** 2. Release notes: app versions seen in real error rows and the
 *  audit trail are readable; note wording and the publish channel
 *  are owner work. No version is invented when no row carries one. */
export function summarizeB119ReleaseNotes(input: B119Input) {
  const versions = input.errors === null ? null
    : [...new Set(input.errors.map((e) => e.appVersion)
      .filter((v) => v.trim() !== ''))];
  const steps = [
    { id: 'versionsReadable', done: versions !== null },
    { id: 'versionSeen', done: (versions?.length ?? 0) > 0 },
    { id: 'notesWritten', done: false },
    { id: 'channelDecided', done: false },
  ];
  return {
    ...checklist(steps),
    versions: versions?.length ?? null,
    latestVersion: versions?.[0] ?? null,
  };
}

/** 3. Version management: distinct versions in error rows show
 *  whether builds are distinguishable; tagging and the changelog
 *  habit are owner work. */
export function summarizeB119VersionMgmt(input: B119Input) {
  const notes = summarizeB119ReleaseNotes(input);
  const steps = [
    { id: 'versionsReadable', done: notes.versions !== null },
    { id: 'singleVersion', done: notes.versions === 1 },
    { id: 'taggingHabit', done: false },
    { id: 'changelogKept', done: false },
  ];
  return {
    ...checklist(steps),
    versions: notes.versions, latestVersion: notes.latestVersion,
  };
}

/** 4. Rollback preparation: master-table readiness and the error
 *  watch are real; the rollback plan and keeping the previous
 *  build are owner work. Readability is an estimate, stated. */
export function summarizeB119Rollback(input: B119Input, now = new Date()) {
  const master = summarizeB114MasterSql(input.probes);
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const steps = [
    { id: 'masterKnown', done: master.masterUnknown === 0 },
    { id: 'errorWatch', done: alert !== null },
    { id: 'rollbackPlan', done: false },
    { id: 'previousBuildKept', done: false },
  ];
  return {
    ...checklist(steps),
    masterReady: master.masterReady, masterBlocked: master.masterBlocked,
    level: alert?.level ?? null, errors24h: alert?.last24h ?? null,
  };
}

/** 5. Feature flags preparation: readable-table count is real; no
 *  flag system exists yet, so the flag list, kill switch and
 *  default states stay not-done instead of being claimed. */
export function summarizeB119FeatureFlags(input: B119Input) {
  const master = summarizeB114MasterSql(input.probes);
  const steps = [
    { id: 'tablesReadable', done: master.readable > 0 },
    { id: 'flagList', done: false },
    { id: 'killSwitch', done: false },
    { id: 'defaultsDecided', done: false },
  ];
  return {
    ...checklist(steps),
    readable: master.readable, probes: master.total,
  };
}

/** 6. Experiment preparation: 30-day member/post volume shows
 *  whether an experiment could read anything; hypothesis,
 *  guardrails and consent wording are owner decisions. No
 *  experiment is claimed to be running. */
export function summarizeB119Experiments(input: B119Input) {
  const steps = [
    { id: 'membersReadable', done: input.members30d !== null },
    { id: 'postsReadable', done: input.posts30d !== null },
    { id: 'hypothesisWritten', done: false },
    { id: 'guardrailsDecided', done: false },
  ];
  return {
    ...checklist(steps),
    members30d: input.members30d, posts30d: input.posts30d,
    volume30d: input.members30d === null || input.posts30d === null
      ? null : input.members30d + input.posts30d,
  };
}

/** 7. Analytics dictionary: the four core 30-day counts are real;
 *  written definitions and the retention rule are owner work.
 *  Counts only, no member-level rows are read here. */
export function summarizeB119AnalyticsDict(input: B119Input) {
  const counts = [input.members30d, input.posts30d,
    input.comments30d, input.likes30d];
  const steps = [
    { id: 'coreCounts', done: counts.every((c) => c !== null) },
    { id: 'totalsReadable',
      done: input.membersTotal !== null && input.postsTotal !== null },
    { id: 'definitionsWritten', done: false },
    { id: 'retentionDecided', done: false },
  ];
  return {
    ...checklist(steps),
    membersTotal: input.membersTotal, postsTotal: input.postsTotal,
    comments30d: input.comments30d, likes30d: input.likes30d,
    knownCounts: counts.filter((c) => c !== null).length,
  };
}

/** 8. Privacy impact check: policy placeholders, data-export
 *  readability and blocks are real; the impact note, retention
 *  periods and processor list are owner/legal work. */
export function summarizeB119PrivacyImpact(input: B119Input) {
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const steps = [
    { id: 'pagesReadable', done: placeholders.unknown === 0 },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'exportReadable', done: input.dataExports !== null },
    { id: 'impactNote', done: false },
  ];
  return {
    ...checklist(steps),
    placeholders: placeholders.total,
    unknownPages: placeholders.unknown,
    exports: input.dataExports, blocks: input.blocks,
  };
}

/** 9. Accessibility launch check: text-size and motion settings
 *  are built in; the real-device and screen-reader walks and the
 *  contrast recheck on the final build are still open. */
export function summarizeB119Accessibility(input: B119Input) {
  const steps = [
    { id: 'textSizeSetting', done: true },
    { id: 'motionSetting', done: true },
    { id: 'deviceWalk', done: false },
    { id: 'screenReaderWalk', done: false },
  ];
  return {
    ...checklist(steps),
    onboardingCompleted: input.onboardingCompleted,
    onboardingSkipped: input.onboardingSkipped,
  };
}

/** 10. Performance launch check: the bundle ceiling check and
 *  lazy-loaded admin panels are in place; the real-device timing
 *  walk and image audit are still open. Post volume is real. */
export function summarizeB119Performance(input: B119Input) {
  const steps = [
    { id: 'bundleCheck', done: true },
    { id: 'lazyPanels', done: true },
    { id: 'deviceTiming', done: false },
    { id: 'imageAudit', done: false },
  ];
  return {
    ...checklist(steps),
    postsTotal: input.postsTotal, posts30d: input.posts30d,
  };
}

/** 11. Security launch check: blocks, sanctions and the audit
 *  trail are real counts; two-factor, captcha and the two-account
 *  permission walk stay open. RLS cannot be proven from here. */
export function summarizeB119Security(input: B119Input) {
  const steps = [
    { id: 'blocksReadable', done: input.blocks !== null },
    { id: 'sanctionsReadable', done: input.sanctions !== null },
    { id: 'auditReadable', done: input.audit !== null },
    { id: 'twoAccountWalk', done: false },
  ];
  return {
    ...checklist(steps),
    blocks: input.blocks,
    sanctions: input.sanctions?.length ?? null,
    auditRows: input.audit?.length ?? null,
  };
}

/** 12. Final launch verdict: derived only from real gates, the
 *  master SQL estimate, policy placeholders and the error level.
 *  The real-account beta walk is not recorded here, so the verdict
 *  stays not-ready until every step is honestly done. */
export function summarizeB119FinalVerdict(
  input: B119Input, now = new Date(),
) {
  const gates = summarizeB114GateProgress();
  const launch = summarizeB116LaunchDay(input);
  const master = summarizeB114MasterSql(input.probes);
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const steps = [
    { id: 'gatesClosed', done: gates.pending + gates.owner === 0 },
    { id: 'masterReady', done: master.allMasterReady },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'errorsCalm', done: alert?.level === 'calm' },
    { id: 'betaWalked', done: false },
  ];
  const summary = checklist(steps);
  return {
    ...summary,
    gatesRemaining: gates.pending + gates.owner,
    launchDone: launch.done, launchTotal: launch.total,
    masterReady: master.masterReady,
    placeholders: placeholders.total,
    level: alert?.level ?? null,
    ready: summary.done === summary.total,
  };
}

export type Batch119AdminMetrics = {
  b119HandoverDone: number | null;
  b119AuditRows: number | null;
  b119Versions: number | null;
  b119VersionDone: number | null;
  b119MasterReady: number | null;
  b119RollbackDone: number | null;
  b119FlagsDone: number | null;
  b119Volume30d: number | null;
  b119MembersTotal: number | null;
  b119PostsTotal: number | null;
  b119Comments30d: number | null;
  b119Likes30d: number | null;
  b119Placeholders: number | null;
  b119PrivacyDone: number | null;
  b119A11yDone: number | null;
  b119PerfDone: number | null;
  b119SecurityDone: number | null;
  b119VerdictDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch119AdminMetrics(
  input: B119Input, now = new Date(),
): Batch119AdminMetrics {
  const handover = summarizeB119Handover(input, now);
  const notes = summarizeB119ReleaseNotes(input);
  const version = summarizeB119VersionMgmt(input);
  const rollback = summarizeB119Rollback(input, now);
  const flags = summarizeB119FeatureFlags(input);
  const experiments = summarizeB119Experiments(input);
  const dict = summarizeB119AnalyticsDict(input);
  const privacy = summarizeB119PrivacyImpact(input);
  const a11y = summarizeB119Accessibility(input);
  const perf = summarizeB119Performance(input);
  const security = summarizeB119Security(input);
  const verdict = summarizeB119FinalVerdict(input, now);
  return {
    b119HandoverDone: handover.done,
    b119AuditRows: handover.auditRows,
    b119Versions: notes.versions,
    b119VersionDone: version.done,
    b119MasterReady: rollback.masterReady,
    b119RollbackDone: rollback.done,
    b119FlagsDone: flags.done,
    b119Volume30d: experiments.volume30d,
    b119MembersTotal: dict.membersTotal,
    b119PostsTotal: dict.postsTotal,
    b119Comments30d: dict.comments30d,
    b119Likes30d: dict.likes30d,
    b119Placeholders: privacy.placeholders,
    b119PrivacyDone: privacy.done,
    b119A11yDone: a11y.done,
    b119PerfDone: perf.done,
    b119SecurityDone: security.done,
    b119VerdictDone: verdict.done,
  };
}
