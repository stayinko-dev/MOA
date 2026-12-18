/**
 * Batch unit 117 (12 units in one PR): launch-gate closing, round 4
 * (operator routines and first-week signals). No migration: reuses
 * batch 116 rows plus real counts (members, onboarding, posts,
 * meetups, RSVPs, exports, referrals). Owner-only steps stay
 * not-done; unreadable sources stay null ("preparing"), never a
 * fake zero. No personal data is shown, counts only.
 */
import {
  summarizeB115ErrorAlert, summarizeB115MasterVerification,
} from './batch115Tools';
import {
  summarizeB116LaunchDay, summarizeB116ReportSla,
  summarizeB116SanctionPolicy, summarizeB116Support,
  type B116Input,
} from './batch116Tools';

export type B117Input = B116Input & {
  members7d: number | null;
  members30d: number | null;
  onboardingCompleted: number | null;
  onboardingSkipped: number | null;
  posts7d: number | null;
  posts30d: number | null;
  meetupsUpcoming: number | null;
  rsvpsGoing: number | null;
  dataExports: number | null;
  dataExports30d: number | null;
  referrals7d: number | null;
  referrals30d: number | null;
};

type Step = { id: string; done: boolean };
const checklist = (steps: Step[]) => ({
  steps, done: steps.filter((s) => s.done).length, total: steps.length,
});

/** 1. Operator daily check: errors, pending reports and open
 *  support from real rows; the routine itself is an owner habit. */
export function summarizeB117Daily(input: B117Input, now = new Date()) {
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const sla = summarizeB116ReportSla(input.reports, now);
  const steps = [
    { id: 'errorsReadable', done: alert !== null },
    { id: 'reportsReadable', done: sla !== null },
    { id: 'supportReadable', done: input.supportOpen !== null },
    { id: 'dailyRoutine', done: false },
  ];
  return {
    ...checklist(steps),
    errors24h: alert?.last24h ?? null,
    level: alert?.level ?? null,
    pendingReports: sla?.pending ?? null,
    breached: sla?.breached ?? null,
    supportOpen: input.supportOpen,
    calm: alert !== null && sla !== null
      && alert.level === 'calm' && sla.breached === 0
      && (input.supportOpen ?? 0) === 0,
  };
}

/** 2. Operator weekly check: 7-day member/post/referral volume
 *  from real counts; weekly review meeting is an owner habit. */
export function summarizeB117Weekly(input: B117Input) {
  const steps = [
    { id: 'membersReadable', done: input.members7d !== null },
    { id: 'postsReadable', done: input.posts7d !== null },
    { id: 'referralsReadable', done: input.referrals7d !== null },
    { id: 'weeklyReview', done: false },
  ];
  return {
    ...checklist(steps),
    members7d: input.members7d, posts7d: input.posts7d,
    referrals7d: input.referrals7d,
    activity7d: input.members7d === null || input.posts7d === null
      ? null : input.members7d + input.posts7d,
  };
}

/** 3. Incident response guide state: error alert level decides
 *  the first move; contact tree and status notice are owner work. */
export function summarizeB117Incident(input: B117Input, now = new Date()) {
  const alert = summarizeB115ErrorAlert(input.errors, now);
  const steps = [
    { id: 'errorWatch', done: alert !== null },
    { id: 'contactTree', done: false },
    { id: 'statusNotice', done: false },
    { id: 'rollbackPlan', done: false },
  ];
  return {
    ...checklist(steps),
    level: alert?.level ?? null,
    errors24h: alert?.last24h ?? null,
    server24h: alert?.server24h ?? null,
    accumulating: alert?.accumulating ?? null,
  };
}

/** 4. Data export check: real export-event counts; the export
 *  table only exists after the master SQL, so null is honest. */
export function summarizeB117DataExport(input: B117Input) {
  const steps = [
    { id: 'exportTable', done: input.dataExports !== null },
    { id: 'exportWalked', done: (input.dataExports ?? 0) > 0 },
    { id: 'deletionWalked', done: false },
    { id: 'requestSla', done: false },
  ];
  return {
    ...checklist(steps),
    exports: input.dataExports, exports30d: input.dataExports30d,
  };
}

/** 5. Privacy request handling: support queue is the intake today;
 *  dedicated privacy contact and retention are owner decisions. */
export function summarizeB117PrivacyRequests(input: B117Input) {
  const support = summarizeB116Support(input);
  const steps = [
    { id: 'intakeReadable', done: input.supportTotal !== null },
    { id: 'privacyContact', done: false },
    { id: 'identityCheck', done: false },
    { id: 'retentionPeriod', done: false },
  ];
  return {
    ...checklist(steps),
    open: support.open, totalRequests: support.totalRequests,
  };
}

/** 6. Content moderation criteria: report/sanction rows are real;
 *  written criteria and appeal wording are owner/legal work. */
export function summarizeB117Moderation(input: B117Input, now = new Date()) {
  const sla = summarizeB116ReportSla(input.reports, now);
  const sanction = summarizeB116SanctionPolicy(input.sanctions, now);
  const steps = [
    { id: 'reportsReadable', done: sla !== null },
    { id: 'sanctionsReadable', done: sanction.totalRows !== null },
    { id: 'criteriaWritten', done: false },
    { id: 'appealWording', done: false },
  ];
  return {
    ...checklist(steps),
    pending: sla?.pending ?? null, handled: sla?.handled ?? null,
    activeSanctions: sanction.active,
  };
}

/** 7. Spam response: blocks and sanctions are the current tools;
 *  captcha is not connected (batch 116), stated honestly. */
export function summarizeB117Spam(input: B117Input, now = new Date()) {
  const sanction = summarizeB116SanctionPolicy(input.sanctions, now);
  const steps = [
    { id: 'blocksReadable', done: input.blocks !== null },
    { id: 'sanctionsReadable', done: sanction.totalRows !== null },
    { id: 'rateLimitOn', done: true },
    { id: 'captchaOn', done: false },
  ];
  return {
    ...checklist(steps),
    blocks: input.blocks, repeatSanctioned: sanction.repeat,
  };
}

/** 8. New-member onboarding check: completed vs skipped from real
 *  profile counts; unreadable columns stay null. */
export function summarizeB117Onboarding(input: B117Input) {
  const completed = input.onboardingCompleted;
  const skipped = input.onboardingSkipped;
  const decided = completed === null || skipped === null
    ? null : completed + skipped;
  const steps = [
    { id: 'countsReadable', done: decided !== null },
    { id: 'firstCompletion', done: (completed ?? 0) > 0 },
    { id: 'skipReasonReview', done: false },
    { id: 'firstGroupNudge', done: false },
  ];
  return {
    ...checklist(steps),
    completed, skipped, decided,
    completionPercent: decided === null || decided === 0
      ? null : Math.round(((completed ?? 0) / decided) * 100),
    members7d: input.members7d,
  };
}

/** 9. First-meetup success signals: upcoming meetups and going
 *  RSVPs are real supply/demand; attendance proof needs reviews. */
export function summarizeB117FirstMeetup(input: B117Input) {
  const steps = [
    { id: 'meetupsReadable', done: input.meetupsUpcoming !== null },
    { id: 'rsvpsReadable', done: input.rsvpsGoing !== null },
    { id: 'firstGoing', done: (input.rsvpsGoing ?? 0) > 0 },
    { id: 'reviewLoop', done: false },
  ];
  return {
    ...checklist(steps),
    meetupsUpcoming: input.meetupsUpcoming,
    rsvpsGoing: input.rsvpsGoing,
    goingPerMeetup: input.meetupsUpcoming === null
      || input.rsvpsGoing === null || input.meetupsUpcoming === 0
      ? null
      : Math.round((input.rsvpsGoing / input.meetupsUpcoming) * 10) / 10,
  };
}

/** 10. Return-visit signals without visit tracking: 7d vs 30d
 *  post/member volume only. No visit rows exist, stated plainly. */
export function summarizeB117Return(input: B117Input) {
  const share = (week: number | null, month: number | null) =>
    week === null || month === null || month === 0
      ? null : Math.round((week / month) * 100);
  const steps = [
    { id: 'postsReadable', done: input.posts30d !== null },
    { id: 'membersReadable', done: input.members30d !== null },
    { id: 'visitTracking', done: false },
    { id: 'returnNudge', done: false },
  ];
  return {
    ...checklist(steps),
    posts7d: input.posts7d, posts30d: input.posts30d,
    postWeekShare: share(input.posts7d, input.posts30d),
    memberWeekShare: share(input.members7d, input.members30d),
  };
}

/** 11. Invite conversion signals: referral rows by window against
 *  new members; referral rows are joins, not link clicks. */
export function summarizeB117InviteConversion(input: B117Input) {
  const steps = [
    { id: 'referralsReadable', done: input.referrals30d !== null },
    { id: 'membersReadable', done: input.members30d !== null },
    { id: 'firstConversion', done: (input.referrals30d ?? 0) > 0 },
    { id: 'inviteReward', done: false },
  ];
  return {
    ...checklist(steps),
    referrals7d: input.referrals7d, referrals30d: input.referrals30d,
    members30d: input.members30d,
    inviteSharePercent: input.referrals30d === null
      || input.members30d === null || input.members30d === 0
      ? null
      : Math.min(100, Math.round(
        (input.referrals30d / input.members30d) * 100)),
  };
}

/** 12. First week after launch check: launch-day state plus the
 *  daily signals; the week itself is not claimed done. */
export function summarizeB117FirstWeek(input: B117Input, now = new Date()) {
  const launch = summarizeB116LaunchDay(input);
  const master = summarizeB115MasterVerification(input);
  const daily = summarizeB117Daily(input, now);
  const steps = [
    { id: 'launchReady', done: launch.done === launch.total },
    { id: 'masterVerified', done: master.allMasterReady },
    { id: 'dailyCalm', done: daily.calm },
    { id: 'feedbackCollected', done: false },
    { id: 'weekReview', done: false },
  ];
  return {
    ...checklist(steps),
    launchDone: launch.done, launchTotal: launch.total,
    gatesRemaining: launch.gatesRemaining,
    errors24h: daily.errors24h, pendingReports: daily.pendingReports,
  };
}

export type Batch117AdminMetrics = {
  b117DailyDone: number | null;
  b117Errors24h: number | null;
  b117PendingReports: number | null;
  b117Members7d: number | null;
  b117Posts7d: number | null;
  b117Activity7d: number | null;
  b117Exports: number | null;
  b117Exports30d: number | null;
  b117OnboardDone: number | null;
  b117OnboardPercent: number | null;
  b117MeetupsUpcoming: number | null;
  b117RsvpsGoing: number | null;
  b117PostWeekShare: number | null;
  b117Referrals30d: number | null;
  b117InviteShare: number | null;
  b117FirstWeekDone: number | null;
  b117SpamDone: number | null;
  b117ModerationDone: number | null;
};

/** Count-only admin metrics; unreadable sources stay null. */
export function summarizeBatch117AdminMetrics(
  input: B117Input, now = new Date(),
): Batch117AdminMetrics {
  const daily = summarizeB117Daily(input, now);
  const weekly = summarizeB117Weekly(input);
  const exportsPanel = summarizeB117DataExport(input);
  const onboarding = summarizeB117Onboarding(input);
  const firstMeetup = summarizeB117FirstMeetup(input);
  const returning = summarizeB117Return(input);
  const invite = summarizeB117InviteConversion(input);
  const firstWeek = summarizeB117FirstWeek(input, now);
  return {
    b117DailyDone: daily.done,
    b117Errors24h: daily.errors24h,
    b117PendingReports: daily.pendingReports,
    b117Members7d: weekly.members7d,
    b117Posts7d: weekly.posts7d,
    b117Activity7d: weekly.activity7d,
    b117Exports: exportsPanel.exports,
    b117Exports30d: exportsPanel.exports30d,
    b117OnboardDone: onboarding.completed,
    b117OnboardPercent: onboarding.completionPercent,
    b117MeetupsUpcoming: firstMeetup.meetupsUpcoming,
    b117RsvpsGoing: firstMeetup.rsvpsGoing,
    b117PostWeekShare: returning.postWeekShare,
    b117Referrals30d: invite.referrals30d,
    b117InviteShare: invite.inviteSharePercent,
    b117FirstWeekDone: firstWeek.done,
    b117SpamDone: summarizeB117Spam(input, now).done,
    b117ModerationDone: summarizeB117Moderation(input, now).done,
  };
}
