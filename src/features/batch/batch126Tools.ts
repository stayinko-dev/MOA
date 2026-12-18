/**
 * Batch unit 126 (12 units in one PR): launch-gate closing, round 13.
 * Capacity, storage, bandwidth, cost, plan, limits, quota, rate
 * limit, cache, CDN, image optimization and bundle checks. No
 * migration: counts only, unreadable stays null. No bytes, costs,
 * ids, bodies or storage paths are read or claimed; budgets, plan
 * upgrades and domain/CDN choices stay owner decisions.
 */
import type { B125Input } from './batch125Tools';

export type B126Input = B125Input & {
  media30d: number | null;
  mediaImages: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const sum = (parts: (number | null)[]) => (
  parts.some((v) => v === null) ? null
    : parts.reduce<number>((acc, v) => acc + (v ?? 0), 0));
const readableTables = (input: B126Input) => (
  input.probes === null ? null
    : input.probes.filter((p) => p.readable === true).length);
const probeTotal = (input: B126Input) => (
  input.probes === null ? null : input.probes.length);

/** 1. Capacity. */
export function summarizeB126Capacity(input: B126Input) {
  const rowsTotal = sum([input.postsTotal, input.commentsTotal, input.messagesTotal, input.notificationsTotal]);
  const steps = [
    { id: 'rowsReadable', done: rowsTotal !== null },
    { id: 'capacityDecided', done: false },
    { id: 'alertDecided', done: false },
  ];
  return { ...checklist(steps),
    rowsTotal, postsTotal: input.postsTotal };
}

/** 2. Storage. */
export function summarizeB126Storage(input: B126Input) {
  const steps = [
    { id: 'mediaReadable', done: input.mediaTotal !== null },
    { id: 'bucketDecided', done: false },
    { id: 'cleanupDecided', done: false },
  ];
  return { ...checklist(steps),
    mediaTotal: input.mediaTotal, media30d: input.media30d };
}

/** 3. Bandwidth. */
export function summarizeB126Bandwidth(input: B126Input) {
  const steps = [
    { id: 'mediaReadable', done: input.media30d !== null },
    { id: 'budgetDecided', done: false },
    { id: 'alertDecided', done: false },
  ];
  return { ...checklist(steps),
    media30d: input.media30d, notifications30d: input.notifications30d };
}

/** 4. Cost. */
export function summarizeB126Cost(input: B126Input) {
  const readable = readableTables(input);
  const steps = [
    { id: 'tablesReadable', done: readable !== null },
    { id: 'budgetDecided', done: false },
    { id: 'ownerDecided', done: false },
  ];
  return { ...checklist(steps),
    readableTables: readable, payments: input.payments };
}

/** 5. Plan. */
export function summarizeB126Plan(input: B126Input) {
  const steps = [
    { id: 'membersReadable', done: input.membersTotal !== null },
    { id: 'upgradeDecided', done: false },
    { id: 'billingDecided', done: false },
  ];
  return { ...checklist(steps),
    membersTotal: input.membersTotal, mediaTotal: input.mediaTotal };
}

/** 6. Limits. */
export function summarizeB126Limits(input: B126Input) {
  const steps = [
    { id: 'postsReadable', done: input.posts30d !== null },
    { id: 'limitDecided', done: false },
    { id: 'alertDecided', done: false },
  ];
  return { ...checklist(steps),
    posts30d: input.posts30d, media30d: input.media30d };
}

/** 7. Quota. */
export function summarizeB126Quota(input: B126Input) {
  const steps = [
    { id: 'pushReadable', done: input.pushCount !== null },
    { id: 'quotaDecided', done: false },
    { id: 'alertDecided', done: false },
  ];
  return { ...checklist(steps),
    pushCount: input.pushCount, notificationPrefs: input.notificationPrefs };
}

/** 8. Rate limit. */
export function summarizeB126RateLimit(input: B126Input) {
  const steps = [
    { id: 'reportsReadable', done: input.reports30d !== null },
    { id: 'spamLimitOn', done: true },
    { id: 'captchaDecided', done: false },
  ];
  return { ...checklist(steps),
    reports30d: input.reports30d, blocks30d: input.blocks30d };
}

/** 9. Cache. */
export function summarizeB126Cache(input: B126Input) {
  const steps = [
    { id: 'errorsReadable', done: input.errorsTotal !== null },
    { id: 'swOn', done: true },
    { id: 'purgeDecided', done: false },
  ];
  return { ...checklist(steps),
    errorsTotal: input.errorsTotal, postsTotal: input.postsTotal };
}

/** 10. CDN. */
export function summarizeB126Cdn(input: B126Input) {
  const steps = [
    { id: 'imagesReadable', done: input.mediaImages !== null },
    { id: 'domainDecided', done: false },
    { id: 'cdnDecided', done: false },
  ];
  return { ...checklist(steps),
    mediaImages: input.mediaImages, mediaTotal: input.mediaTotal };
}

/** 11. Image optimization. */
export function summarizeB126ImageOpt(input: B126Input) {
  const steps = [
    { id: 'avatarsReadable', done: input.profilesWithAvatar !== null },
    { id: 'resizeOn', done: true },
    { id: 'formatDecided', done: false },
  ];
  return { ...checklist(steps),
    profilesWithAvatar: input.profilesWithAvatar, mediaImages: input.mediaImages };
}

/** 12. Bundle. */
export function summarizeB126Bundle(input: B126Input) {
  const probed = probeTotal(input);
  const steps = [
    { id: 'tablesReadable', done: probed !== null },
    { id: 'bundleCheckOn', done: true },
    { id: 'budgetDecided', done: false },
  ];
  return { ...checklist(steps),
    probeTotal: probed, readableTables: readableTables(input) };
}

export type Batch126AdminMetrics = {
  b126CapacityValue: number | null;
  b126CapacityDone: number | null;
  b126StorageValue: number | null;
  b126StorageDone: number | null;
  b126BandwidthValue: number | null;
  b126BandwidthDone: number | null;
  b126CostValue: number | null;
  b126CostDone: number | null;
  b126PlanValue: number | null;
  b126PlanDone: number | null;
  b126LimitsValue: number | null;
  b126LimitsDone: number | null;
  b126QuotaValue: number | null;
  b126QuotaDone: number | null;
  b126RateLimitValue: number | null;
  b126RateLimitDone: number | null;
  b126CacheValue: number | null;
  b126CacheDone: number | null;
  b126CdnValue: number | null;
  b126CdnDone: number | null;
  b126ImageOptValue: number | null;
  b126ImageOptDone: number | null;
  b126BundleValue: number | null;
  b126BundleDone: number | null;
};

export function summarizeBatch126AdminMetrics(
  input: B126Input,
): Batch126AdminMetrics {
  const capacity = summarizeB126Capacity(input);
  const storage = summarizeB126Storage(input);
  const bandwidth = summarizeB126Bandwidth(input);
  const cost = summarizeB126Cost(input);
  const plan = summarizeB126Plan(input);
  const limits = summarizeB126Limits(input);
  const quota = summarizeB126Quota(input);
  const rateLimit = summarizeB126RateLimit(input);
  const cache = summarizeB126Cache(input);
  const cdn = summarizeB126Cdn(input);
  const imageOpt = summarizeB126ImageOpt(input);
  const bundle = summarizeB126Bundle(input);
  return {
    b126CapacityValue: capacity.rowsTotal,
    b126CapacityDone: capacity.done,
    b126StorageValue: storage.mediaTotal,
    b126StorageDone: storage.done,
    b126BandwidthValue: bandwidth.media30d,
    b126BandwidthDone: bandwidth.done,
    b126CostValue: cost.readableTables,
    b126CostDone: cost.done,
    b126PlanValue: plan.membersTotal,
    b126PlanDone: plan.done,
    b126LimitsValue: limits.posts30d,
    b126LimitsDone: limits.done,
    b126QuotaValue: quota.pushCount,
    b126QuotaDone: quota.done,
    b126RateLimitValue: rateLimit.reports30d,
    b126RateLimitDone: rateLimit.done,
    b126CacheValue: cache.errorsTotal,
    b126CacheDone: cache.done,
    b126CdnValue: cdn.mediaImages,
    b126CdnDone: cdn.done,
    b126ImageOptValue: imageOpt.profilesWithAvatar,
    b126ImageOptDone: imageOpt.done,
    b126BundleValue: bundle.probeTotal,
    b126BundleDone: bundle.done,
  };
}
