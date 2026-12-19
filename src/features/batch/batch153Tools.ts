/**
 * Batch unit 153 (12 units in one PR): capacity execution
 * readiness. Master SQL applied 2026-12-18, 32 checks true.
 * No migration, no payment or social-login work: counts only,
 * unreadable stays null. Capacity checks stay blocked until
 * actually run, never faked. Bodies, ids and personal data
 * are never shown.
 */
import type { B152Input } from './batch152Tools';

export type B153Input = B152Input;

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});
const gateSteps = (primary: number | null, secondary: number | null) => [
  { id: 'primaryReadable', done: primary !== null },
  { id: 'secondaryReadable', done: secondary !== null },
  { id: 'sqlApplied', done: true },
  { id: 'decisionPending', done: false },
];

/** 1. CapacityRun capacity execution readiness. */
export function summarizeB153CapacityRun(input: B153Input) {
  const mediaTotal = input.mediaTotal;
  const postsTotal = input.postsTotal;
  return { ...checklist(gateSteps(mediaTotal, postsTotal)),
    mediaTotal, postsTotal };
}

/** 2. StorageRun capacity execution readiness. */
export function summarizeB153StorageRun(input: B153Input) {
  const mediaTotal = input.mediaTotal;
  const mediaOld90 = input.mediaOld90;
  return { ...checklist(gateSteps(mediaTotal, mediaOld90)),
    mediaTotal, mediaOld90 };
}

/** 3. BandwidthRun capacity execution readiness. */
export function summarizeB153BandwidthRun(input: B153Input) {
  const media30d = input.media30d;
  const posts30d = input.posts30d;
  return { ...checklist(gateSteps(media30d, posts30d)),
    media30d, posts30d };
}

/** 4. CostRun capacity execution readiness. */
export function summarizeB153CostRun(input: B153Input) {
  const membersTotal = input.membersTotal;
  const mediaTotal = input.mediaTotal;
  return { ...checklist(gateSteps(membersTotal, mediaTotal)),
    membersTotal, mediaTotal };
}

/** 5. PlanRun capacity execution readiness. */
export function summarizeB153PlanRun(input: B153Input) {
  const premiumPlans = input.premiumPlans;
  const subscriptions = input.subscriptions;
  return { ...checklist(gateSteps(premiumPlans, subscriptions)),
    premiumPlans, subscriptions };
}

/** 6. LimitRun capacity execution readiness. */
export function summarizeB153LimitRun(input: B153Input) {
  const posts30d = input.posts30d;
  const comments30d = input.comments30d;
  return { ...checklist(gateSteps(posts30d, comments30d)),
    posts30d, comments30d };
}

/** 7. QuotaRun capacity execution readiness. */
export function summarizeB153QuotaRun(input: B153Input) {
  const mediaImages = input.mediaImages;
  const mediaTotal = input.mediaTotal;
  return { ...checklist(gateSteps(mediaImages, mediaTotal)),
    mediaImages, mediaTotal };
}

/** 8. RateLimitRun capacity execution readiness. */
export function summarizeB153RateLimitRun(input: B153Input) {
  const errors24h = input.errors24h;
  const messages30d = input.messages30d;
  return { ...checklist(gateSteps(errors24h, messages30d)),
    errors24h, messages30d };
}

/** 9. CacheRun capacity execution readiness. */
export function summarizeB153CacheRun(input: B153Input) {
  const posts7d = input.posts7d;
  const members7d = input.members7d;
  return { ...checklist(gateSteps(posts7d, members7d)),
    posts7d, members7d };
}

/** 10. CdnRun capacity execution readiness. */
export function summarizeB153CdnRun(input: B153Input) {
  const mediaImages = input.mediaImages;
  const shortsTotal = input.shortsTotal;
  return { ...checklist(gateSteps(mediaImages, shortsTotal)),
    mediaImages, shortsTotal };
}

/** 11. ImageRun capacity execution readiness. */
export function summarizeB153ImageRun(input: B153Input) {
  const mediaImages = input.mediaImages;
  const profilesWithAvatar = input.profilesWithAvatar;
  return { ...checklist(gateSteps(mediaImages, profilesWithAvatar)),
    mediaImages, profilesWithAvatar };
}

/** 12. BundleRun capacity execution readiness. */
export function summarizeB153BundleRun(input: B153Input) {
  const postsTotal = input.postsTotal;
  const groupsTotal = input.groupsTotal;
  return { ...checklist(gateSteps(postsTotal, groupsTotal)),
    postsTotal, groupsTotal };
}

export type Batch153AdminMetrics = {
  b153CapacityRunValue: number | null;
  b153CapacityRunDone: number | null;
  b153StorageRunValue: number | null;
  b153StorageRunDone: number | null;
  b153BandwidthRunValue: number | null;
  b153BandwidthRunDone: number | null;
  b153CostRunValue: number | null;
  b153CostRunDone: number | null;
  b153PlanRunValue: number | null;
  b153PlanRunDone: number | null;
  b153LimitRunValue: number | null;
  b153LimitRunDone: number | null;
  b153QuotaRunValue: number | null;
  b153QuotaRunDone: number | null;
  b153RateLimitRunValue: number | null;
  b153RateLimitRunDone: number | null;
  b153CacheRunValue: number | null;
  b153CacheRunDone: number | null;
  b153CdnRunValue: number | null;
  b153CdnRunDone: number | null;
  b153ImageRunValue: number | null;
  b153ImageRunDone: number | null;
  b153BundleRunValue: number | null;
  b153BundleRunDone: number | null;
};

export function summarizeBatch153AdminMetrics(
  input: B153Input,
): Batch153AdminMetrics {
  const capacityRun = summarizeB153CapacityRun(input);
  const storageRun = summarizeB153StorageRun(input);
  const bandwidthRun = summarizeB153BandwidthRun(input);
  const costRun = summarizeB153CostRun(input);
  const planRun = summarizeB153PlanRun(input);
  const limitRun = summarizeB153LimitRun(input);
  const quotaRun = summarizeB153QuotaRun(input);
  const rateLimitRun = summarizeB153RateLimitRun(input);
  const cacheRun = summarizeB153CacheRun(input);
  const cdnRun = summarizeB153CdnRun(input);
  const imageRun = summarizeB153ImageRun(input);
  const bundleRun = summarizeB153BundleRun(input);
  return {
    b153CapacityRunValue: capacityRun.mediaTotal,
    b153CapacityRunDone: capacityRun.done,
    b153StorageRunValue: storageRun.mediaTotal,
    b153StorageRunDone: storageRun.done,
    b153BandwidthRunValue: bandwidthRun.media30d,
    b153BandwidthRunDone: bandwidthRun.done,
    b153CostRunValue: costRun.membersTotal,
    b153CostRunDone: costRun.done,
    b153PlanRunValue: planRun.premiumPlans,
    b153PlanRunDone: planRun.done,
    b153LimitRunValue: limitRun.posts30d,
    b153LimitRunDone: limitRun.done,
    b153QuotaRunValue: quotaRun.mediaImages,
    b153QuotaRunDone: quotaRun.done,
    b153RateLimitRunValue: rateLimitRun.errors24h,
    b153RateLimitRunDone: rateLimitRun.done,
    b153CacheRunValue: cacheRun.posts7d,
    b153CacheRunDone: cacheRun.done,
    b153CdnRunValue: cdnRun.mediaImages,
    b153CdnRunDone: cdnRun.done,
    b153ImageRunValue: imageRun.mediaImages,
    b153ImageRunDone: imageRun.done,
    b153BundleRunValue: bundleRun.postsTotal,
    b153BundleRunDone: bundleRun.done,
  };
}
