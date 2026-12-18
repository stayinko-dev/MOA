/**
 * Batch unit 118 (12 units in one PR): launch-gate closing, round 5
 * (operator handbook, incident notice templates, beta feedback
 * triage, seed quality, region/category focus, host recruiting,
 * community rules, safety guide, launch communications; units 1-2
 * refresh the launch checklist docs and admin launch panel to
 * PR #201). No migration: reuses batch 117 rows plus group, meetup,
 * challenge and support counts. Owner writing/decisions stay
 * not-done; unreadable sources stay null, never a fake zero.
 */
import {
  summarizeB115ErrorAlert, summarizeB115PlaceholderLocations,
} from './batch115Tools';
import {
  summarizeB116LaunchDay, summarizeB116SanctionPolicy,
  summarizeB116Seed, summarizeB116Support,
} from './batch116Tools';
import {
  summarizeB117Daily, summarizeB117Weekly, type B117Input,
} from './batch117Tools';

export type B118Input = B117Input & {
  groupsTotal: number | null;
  meetups30d: number | null;
  challengesTotal: number | null;
  challenges30d: number | null;
  support30d: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 3. Operator handbook: daily/weekly signals are readable; the
 *  written handbook and escalation path are owner writing. */
export function summarizeB118Handbook(input: B118Input, now = new Date()) {
  const daily = summarizeB117Daily(input, now);
  const weekly = summarizeB117Weekly(input);
  const steps = [
    { id: 'dailySignals', done: daily.errors24h !== null },
    { id: 'weeklySignals', done: weekly.activity7d !== null },
    { id: 'handbookWritten', done: false },
    { id: 'escalationPath', done: false },
  ];
  return {
    ...checklist(steps),
    dailyDone: daily.done, weeklyDone: weekly.done,
    calm: daily.calm,
  };
}

/** 4. Incident notice templates: alert level is real; template
 *  wording, channel and approval flow are owner decisions. */
export function summarizeB118IncidentNotice(
  input: B118Input, now = new Date(),
) {
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const steps = [
    { id: 'errorWatch', done: alert !== null },
    { id: 'noticeDraft', done: false },
    { id: 'channelDecided', done: false },
    { id: 'approvalFlow', done: false },
  ];
  return {
    ...checklist(steps),
    level: alert?.level ?? null,
    errors24h: alert?.last24h ?? null,
    needsNotice: alert === null ? null : alert.level !== 'calm',
  };
}

/** 5. Beta feedback triage: support queue counts are real;
 *  categories and triage routine are owner work. Bodies unseen. */
export function summarizeB118BetaFeedback(input: B118Input) {
  const support = summarizeB116Support(input);
  const steps = [
    { id: 'intakeReadable', done: input.supportTotal !== null },
    { id: 'recentReadable', done: input.support30d !== null },
    { id: 'categoriesDecided', done: false },
    { id: 'triageRoutine', done: false },
  ];
  return {
    ...checklist(steps),
    open: support.open, totalRequests: support.totalRequests,
    support30d: input.support30d,
    openSharePercent: input.supportOpen === null
      || input.supportTotal === null || input.supportTotal === 0
      ? null
      : Math.round((input.supportOpen / input.supportTotal) * 100),
  };
}

/** 6. Seed content quality: real is_seed counts; quality review
 *  and the replace-with-real plan are owner work. */
export function summarizeB118SeedQuality(input: B118Input) {
  const seed = summarizeB116Seed(input);
  const steps = [
    { id: 'seedGroups', done: (input.seedGroups ?? 0) > 0 },
    { id: 'seedMeetups', done: (input.seedMeetups ?? 0) > 0 },
    { id: 'qualityReviewed', done: false },
    { id: 'replacePlan', done: false },
  ];
  return {
    ...checklist(steps),
    seedGroups: seed.seedGroups, seedMeetups: seed.seedMeetups,
    seedTotal: seed.seedTotal,
    seedSharePercent: seed.seedTotal === null
      || input.groupsTotal === null || input.groupsTotal === 0
      ? null
      : Math.min(100, Math.round(
        ((input.seedGroups ?? 0) / input.groupsTotal) * 100)),
  };
}

/** 7. Region focus strategy: group/meetup supply counts are real;
 *  which region to concentrate on is an owner decision. Region
 *  breakdown is not aggregated here, stated in copy. */
export function summarizeB118RegionFocus(input: B118Input) {
  const steps = [
    { id: 'groupsReadable', done: input.groupsTotal !== null },
    { id: 'meetupsReadable', done: input.meetupsUpcoming !== null },
    { id: 'regionDecided', done: false },
    { id: 'supplyPlan', done: false },
  ];
  return {
    ...checklist(steps),
    groupsTotal: input.groupsTotal,
    meetupsUpcoming: input.meetupsUpcoming,
    meetups30d: input.meetups30d,
  };
}

/** 8. Category focus strategy: challenge supply counts are real;
 *  focus categories are an owner decision. */
export function summarizeB118CategoryFocus(input: B118Input) {
  const steps = [
    { id: 'challengesReadable', done: input.challengesTotal !== null },
    { id: 'recentReadable', done: input.challenges30d !== null },
    { id: 'categoriesDecided', done: false },
    { id: 'seedPlan', done: false },
  ];
  return {
    ...checklist(steps),
    challengesTotal: input.challengesTotal,
    challenges30d: input.challenges30d,
    recentSharePercent: input.challenges30d === null
      || input.challengesTotal === null || input.challengesTotal === 0
      ? null
      : Math.round((input.challenges30d / input.challengesTotal) * 100),
  };
}

/** 9. Host recruiting preparation: recent meetups and going RSVPs
 *  are real demand signals; guide and outreach are owner work. */
export function summarizeB118HostRecruit(input: B118Input) {
  const steps = [
    { id: 'meetupsReadable', done: input.meetups30d !== null },
    { id: 'demandReadable', done: input.rsvpsGoing !== null },
    { id: 'hostGuide', done: false },
    { id: 'outreachList', done: false },
  ];
  return {
    ...checklist(steps),
    meetups30d: input.meetups30d, rsvpsGoing: input.rsvpsGoing,
    meetupsUpcoming: input.meetupsUpcoming,
  };
}

/** 10. Community rules guidance: policy placeholder count is read
 *  from published pages; final rules wording is owner/legal work. */
export function summarizeB118CommunityRules(input: B118Input) {
  const placeholders = summarizeB115PlaceholderLocations(input.policyDocs);
  const steps = [
    { id: 'pagesReadable', done: placeholders.unknown === 0 },
    { id: 'placeholdersClean', done: placeholders.clean },
    { id: 'rulesFinal', done: false },
    { id: 'enforcementWording', done: false },
  ];
  return {
    ...checklist(steps),
    placeholders: placeholders.total,
    unknownPages: placeholders.unknown,
  };
}

/** 11. Safety guide: blocks and active sanctions are real counts;
 *  the published guide wording is owner work. */
export function summarizeB118SafetyGuide(input: B118Input, now = new Date()) {
  const sanction = summarizeB116SanctionPolicy(input.sanctions, now);
  const steps = [
    { id: 'blocksReadable', done: input.blocks !== null },
    { id: 'sanctionsReadable', done: sanction.totalRows !== null },
    { id: 'reportFlowOn', done: true },
    { id: 'guidePublished', done: false },
  ];
  return {
    ...checklist(steps),
    blocks: input.blocks, activeSanctions: sanction.active,
    repeatSanctioned: sanction.repeat,
  };
}

/** 12. Launch communications: launch-day state is derived from
 *  real gates; announcement wording and channel are owner work. */
export function summarizeB118LaunchComms(input: B118Input) {
  const launch = summarizeB116LaunchDay(input);
  const steps = [
    { id: 'launchStateKnown', done: true },
    { id: 'gatesClosed', done: launch.gatesRemaining === 0 },
    { id: 'announcementDraft', done: false },
    { id: 'channelDecided', done: false },
  ];
  return {
    ...checklist(steps),
    launchDone: launch.done, launchTotal: launch.total,
    gatesRemaining: launch.gatesRemaining,
  };
}

export type Batch118AdminMetrics = {
  b118HandbookDone: number | null;
  b118NeedsNotice: number | null;
  b118Support30d: number | null;
  b118OpenShare: number | null;
  b118SeedTotal: number | null;
  b118SeedShare: number | null;
  b118GroupsTotal: number | null;
  b118Meetups30d: number | null;
  b118ChallengesTotal: number | null;
  b118Challenges30d: number | null;
  b118CategoryRecentShare: number | null;
  b118HostDone: number | null;
  b118Placeholders: number | null;
  b118RulesDone: number | null;
  b118Blocks: number | null;
  b118SafetyDone: number | null;
  b118GatesRemaining: number | null;
  b118CommsDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch118AdminMetrics(
  input: B118Input, now = new Date(),
): Batch118AdminMetrics {
  const handbook = summarizeB118Handbook(input, now);
  const notice = summarizeB118IncidentNotice(input, now);
  const feedback = summarizeB118BetaFeedback(input);
  const seed = summarizeB118SeedQuality(input);
  const region = summarizeB118RegionFocus(input);
  const category = summarizeB118CategoryFocus(input);
  const host = summarizeB118HostRecruit(input);
  const rules = summarizeB118CommunityRules(input);
  const safety = summarizeB118SafetyGuide(input, now);
  const comms = summarizeB118LaunchComms(input);
  return {
    b118HandbookDone: handbook.done,
    b118NeedsNotice: notice.needsNotice === null
      ? null : notice.needsNotice ? 1 : 0,
    b118Support30d: feedback.support30d,
    b118OpenShare: feedback.openSharePercent,
    b118SeedTotal: seed.seedTotal,
    b118SeedShare: seed.seedSharePercent,
    b118GroupsTotal: region.groupsTotal,
    b118Meetups30d: region.meetups30d,
    b118ChallengesTotal: category.challengesTotal,
    b118Challenges30d: category.challenges30d,
    b118CategoryRecentShare: category.recentSharePercent,
    b118HostDone: host.done,
    b118Placeholders: rules.placeholders,
    b118RulesDone: rules.done,
    b118Blocks: safety.blocks,
    b118SafetyDone: safety.done,
    b118GatesRemaining: comms.gatesRemaining,
    b118CommsDone: comms.done,
  };
}
