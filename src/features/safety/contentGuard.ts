/**
 * Client-side safety guards shared by writing surfaces.
 *
 * Personal-data patterns (Instagram/Facebook-style contact blocking):
 * public posts and comments must not carry phone numbers, emails, or
 * bank-account-like digit runs. The check runs before insert so the
 * author gets a clear message instead of a silent failure; the same
 * patterns are mirrored by DB triggers in
 * supabase/migrations/20261214_admin_safety_unit.sql so a direct API
 * call cannot bypass them.
 *
 * Rate limiting is a first line of defence on the client (per-action
 * timestamps in localStorage); the DB triggers enforce the real cap.
 */

export type PersonalDataKind = 'phone' | 'email' | 'account';

const PATTERNS: { kind: PersonalDataKind; pattern: RegExp }[] = [
  // Email addresses.
  { kind: 'email', pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/ },
  // Korean mobile / landline numbers, with or without separators,
  // plus international +<country> numbers.
  {
    kind: 'phone',
    pattern: /(?:\+?\d{1,3}[-.\s]?)?(?:01[016789]|02|0[3-6][1-5])[-.\s]?\d{3,4}[-.\s]?\d{4}\b/,
  },
  { kind: 'phone', pattern: /\+\d{1,3}[-.\s]\d{2,4}[-.\s]\d{3,4}[-.\s]\d{4}\b/ },
  // Bank-account-like runs: 10+ digits grouped by hyphens/spaces,
  // or a bare run of 12+ digits. Shorter numbers (dates, prices,
  // counts) stay allowed.
  { kind: 'account', pattern: /\b\d{2,6}[- ]\d{2,6}[- ]\d{4,7}(?:[- ]\d{1,7})?\b/ },
  { kind: 'account', pattern: /\b\d{12,}\b/ },
];

/** Kinds of personal data found in the text (empty = clean). */
export function detectPersonalData(text: string): PersonalDataKind[] {
  const found: PersonalDataKind[] = [];
  for (const { kind, pattern } of PATTERNS) {
    if (pattern.test(text) && !found.includes(kind)) found.push(kind);
  }
  return found;
}

/** Throw 'personal-data' when the text carries contact details. */
export function assertNoPersonalData(text: string): void {
  if (detectPersonalData(text).length > 0) throw new Error('personal-data');
}

export type RateLimitRule = { max: number; windowMs: number };

export const RATE_LIMITS: Record<'post' | 'comment' | 'report', RateLimitRule> = {
  post: { max: 5, windowMs: 10 * 60_000 },
  comment: { max: 20, windowMs: 10 * 60_000 },
  report: { max: 10, windowMs: 60 * 60_000 },
};

const STORAGE_PREFIX = 'moa-rate-';

function readTimestamps(action: string): number[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + action);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

/**
 * Record one attempt and throw 'rate-limited' when the window is full.
 * Storage failures never block writing; the DB trigger is the backstop.
 */
export function assertWithinRateLimit(
  action: keyof typeof RATE_LIMITS,
  now = Date.now(),
): void {
  const rule = RATE_LIMITS[action];
  const recent = readTimestamps(action).filter((t) => now - t < rule.windowMs);
  if (recent.length >= rule.max) throw new Error('rate-limited');
  try {
    localStorage.setItem(STORAGE_PREFIX + action, JSON.stringify([...recent, now]));
  } catch {
    // Private mode etc.: skip client limiting, DB still enforces.
  }
}

/** Map DB trigger / guard errors to stable client error codes. */
export function guardErrorCode(error: unknown): string | null {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (message.includes('personal-data') || message.includes('personal data')) return 'personal-data';
  if (message.includes('rate-limited') || message.includes('rate limit')) return 'rate-limited';
  if (message.includes('duplicate-report') || message.includes('duplicate report')) return 'duplicate-report';
  if (message.includes('suspended')) return 'suspended';
  return null;
}
