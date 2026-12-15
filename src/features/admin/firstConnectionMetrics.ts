export type ConnectionEventKind = 'meetup' | 'post' | 'message';

export type ConnectionEvent = {
  userId: string;
  kind: ConnectionEventKind;
  createdAt: string;
};

export type FirstConnectionMetrics = {
  /** Profiles observed; the denominator we can actually see. */
  sampleSize: number;
  connectedCount: number;
  /** Null until at least one member connects. */
  medianMinutes: number | null;
  medianMinutesByKind: Record<ConnectionEventKind, number | null>;
  countByKind: Record<ConnectionEventKind, number>;
  /** Members old enough to judge (joined 24h+ ago); null rate if none. */
  firstDayEligible: number;
  firstDayRate: number | null;
  /** Members old enough to judge (joined 7d+ ago); null rate if none. */
  sevenDayEligible: number;
  sevenDayReturnRate: number | null;
  /**
   * Signup completion needs signup attempts, which no table records yet.
   * Always null until that instrumentation exists — never faked as 0/100.
   */
  signupCompletionRate: number | null;
  /** True when a fallback table read hit its row cap. */
  truncated: boolean;
};

const DAY_MS = 86_400_000;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * First-connection metrics derived from existing rows only.
 * A "connection" is the earliest of: first meetup RSVP (going), first
 * post, first sent message. Seven-day return = any connection event in
 * the day-7 window [joined+7d, joined+8d). Rates stay null (shown as
 * preparing) until their cohort is old enough to judge.
 */
export function computeFirstConnectionMetrics(
  profiles: { id: string; createdAt: string }[],
  events: ConnectionEvent[],
  now = new Date(),
  truncated = false,
): FirstConnectionMetrics {
  const joinedAt = new Map<string, number>();
  for (const profile of profiles) {
    const at = Date.parse(profile.createdAt);
    if (!Number.isNaN(at)) joinedAt.set(profile.id, at);
  }

  const firstByUser = new Map<string, number>();
  const firstByKind = new Map<string, number>();
  const eventsByUser = new Map<string, number[]>();
  for (const event of events) {
    const joined = joinedAt.get(event.userId);
    const at = Date.parse(event.createdAt);
    if (joined === undefined || Number.isNaN(at) || at < joined) continue;
    if (at < (firstByUser.get(event.userId) ?? Infinity)) {
      firstByUser.set(event.userId, at);
    }
    const kindKey = `${event.userId}:${event.kind}`;
    if (at < (firstByKind.get(kindKey) ?? Infinity)) firstByKind.set(kindKey, at);
    const list = eventsByUser.get(event.userId) ?? [];
    list.push(at);
    eventsByUser.set(event.userId, list);
  }

  const minutes = (userId: string, at: number) =>
    (at - (joinedAt.get(userId) as number)) / 60_000;

  const overall: number[] = [];
  for (const [userId, at] of firstByUser) overall.push(minutes(userId, at));

  const kinds: ConnectionEventKind[] = ['meetup', 'post', 'message'];
  const medianMinutesByKind = {} as Record<ConnectionEventKind, number | null>;
  const countByKind = {} as Record<ConnectionEventKind, number>;
  for (const kind of kinds) {
    const values: number[] = [];
    for (const [key, at] of firstByKind) {
      if (!key.endsWith(`:${kind}`)) continue;
      values.push(minutes(key.slice(0, -kind.length - 1), at));
    }
    medianMinutesByKind[kind] = median(values);
    countByKind[kind] = values.length;
  }

  const nowMs = now.getTime();
  let firstDayEligible = 0;
  let firstDayConnected = 0;
  let sevenDayEligible = 0;
  let sevenDayReturned = 0;
  for (const [userId, joined] of joinedAt) {
    if (joined + DAY_MS <= nowMs) {
      firstDayEligible += 1;
      const first = firstByUser.get(userId);
      if (first !== undefined && first - joined <= DAY_MS) firstDayConnected += 1;
    }
    if (joined + 7 * DAY_MS <= nowMs) {
      sevenDayEligible += 1;
      const returned = (eventsByUser.get(userId) ?? []).some(
        (at) => at >= joined + 7 * DAY_MS && at < joined + 8 * DAY_MS,
      );
      if (returned) sevenDayReturned += 1;
    }
  }

  return {
    sampleSize: joinedAt.size,
    connectedCount: firstByUser.size,
    medianMinutes: median(overall),
    medianMinutesByKind,
    countByKind,
    firstDayEligible,
    firstDayRate: firstDayEligible > 0 ? firstDayConnected / firstDayEligible : null,
    sevenDayEligible,
    sevenDayReturnRate: sevenDayEligible > 0
      ? sevenDayReturned / sevenDayEligible : null,
    signupCompletionRate: null,
    truncated,
  };
}
