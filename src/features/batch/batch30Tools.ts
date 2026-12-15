/**
 * Batch unit 30 pure logic, no migration:
 * 1. My-data backup guidance: the export already exists; this
 *    adds a device-only last-backup stamp (written when a
 *    download succeeds on this device) and honest freshness
 *    guidance. The stamp never leaves the device and is
 *    never reported to admin; another device having a newer
 *    backup is unknowable here and the copy says so.
 * 2. Account security check card: only facts the auth user
 *    object itself carries — email confirmation stamp,
 *    sign-in providers, account age, last sign-in — plus
 *    the profile visibility the member chose. Anything the
 *    object does not carry reads as unknown, never as a
 *    guessed pass. No password strength, MFA, or breach
 *    claims are invented.
 * 3. Session/device guidance: this session's expiry and
 *    last sign-in from the auth session, and a coarse
 *    device/browser label parsed from the user agent on
 *    this device only. Other sessions cannot be listed
 *    without a server API, so the panel offers the real
 *    "sign out other devices" action instead of a fake
 *    device list.
 * Admin aggregates are counts only (export activity and
 * profile visibility split); a null input keeps its
 * metrics null instead of a fake 0.
 */

const DAY_MS = 24 * 3600_000;

export const BACKUP_FRESH_DAYS = 30;
export const BACKUP_DUE_DAYS = 90;

// --- 1. Backup freshness -----------------------------------------

export type BackupStatus = 'never' | 'fresh' | 'due' | 'overdue';

export type BackupSummary = {
  status: BackupStatus;
  /** Whole days since the last backup on this device. */
  daysSince: number | null;
  lastBackupAt: string | null;
};

export function parseBackupStamp(raw: string | null): string | null {
  if (!raw) return null;
  const at = Date.parse(raw);
  return Number.isNaN(at) ? null : new Date(at).toISOString();
}

export function summarizeBackup(
  lastBackupAt: string | null,
  now: Date = new Date(),
): BackupSummary {
  const stamp = parseBackupStamp(lastBackupAt);
  if (!stamp) {
    return { status: 'never', daysSince: null, lastBackupAt: null };
  }
  const daysSince = Math.max(
    0, Math.floor((now.getTime() - Date.parse(stamp)) / DAY_MS));
  const status: BackupStatus = daysSince <= BACKUP_FRESH_DAYS
    ? 'fresh'
    : daysSince <= BACKUP_DUE_DAYS ? 'due' : 'overdue';
  return { status, daysSince, lastBackupAt: stamp };
}

// --- 2. Account security check -----------------------------------

export type SecurityItemStatus = 'ok' | 'attention' | 'unknown' | 'info';

export type SecurityItem = {
  key: 'emailConfirmed' | 'signInMethod' | 'profileVisibility'
    | 'lastSignIn';
  status: SecurityItemStatus;
  /** Provider names for signInMethod, visibility otherwise. */
  detail: string | null;
};

export type AccountSecuritySummary = {
  items: SecurityItem[];
  okCount: number;
  attentionCount: number;
  unknownCount: number;
  /** Whole days since the account was created, when known. */
  accountAgeDays: number | null;
  /** Whole days since the last sign-in, when known. */
  daysSinceSignIn: number | null;
};

function daysBetween(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return null;
  return Math.max(0, Math.floor((now.getTime() - at) / DAY_MS));
}

export function summarizeAccountSecurity(input: {
  emailConfirmedAt: string | null | undefined;
  providers: string[] | null | undefined;
  createdAt: string | null | undefined;
  lastSignInAt: string | null | undefined;
  visibility: string | null | undefined;
  now?: Date;
}): AccountSecuritySummary {
  const now = input.now ?? new Date();
  const providers = [...new Set(
    (input.providers ?? []).filter((item) => item.trim()))];
  const visibility = ['public', 'followers', 'private'].includes(
    input.visibility ?? '') ? input.visibility as string : null;
  const daysSinceSignIn = daysBetween(input.lastSignInAt, now);

  const items: SecurityItem[] = [
    {
      key: 'emailConfirmed',
      status: input.emailConfirmedAt === undefined
        ? 'unknown'
        : input.emailConfirmedAt ? 'ok' : 'attention',
      detail: null,
    },
    {
      key: 'signInMethod',
      status: providers.length > 0 ? 'ok' : 'unknown',
      detail: providers.length > 0 ? providers.join(', ') : null,
    },
    {
      key: 'profileVisibility',
      // Public is a choice, not a fault: info, never attention.
      status: visibility === null ? 'unknown'
        : visibility === 'public' ? 'info' : 'ok',
      detail: visibility,
    },
    {
      key: 'lastSignIn',
      status: daysSinceSignIn === null ? 'unknown'
        : daysSinceSignIn > 90 ? 'attention' : 'ok',
      detail: null,
    },
  ];
  return {
    items,
    okCount: items.filter((item) => item.status === 'ok').length,
    attentionCount:
      items.filter((item) => item.status === 'attention').length,
    unknownCount:
      items.filter((item) => item.status === 'unknown').length,
    accountAgeDays: daysBetween(input.createdAt, now),
    daysSinceSignIn,
  };
}

// --- 3. Session / device guidance --------------------------------

export type DeviceLabel = {
  device: 'iphone' | 'ipad' | 'android' | 'desktop' | 'unknown';
  browser: 'safari' | 'chrome' | 'firefox' | 'edge' | 'unknown';
};

/** Coarse label from this device's user agent; nothing is stored. */
export function parseDeviceLabel(userAgent: string): DeviceLabel {
  const ua = userAgent.toLowerCase();
  const device: DeviceLabel['device'] = ua.includes('iphone') ? 'iphone'
    : ua.includes('ipad') ? 'ipad'
      : ua.includes('android') ? 'android'
        : ua.includes('windows') || ua.includes('macintosh')
          || ua.includes('linux') ? 'desktop' : 'unknown';
  const browser: DeviceLabel['browser'] = ua.includes('edg/') ? 'edge'
    : ua.includes('firefox') ? 'firefox'
      : ua.includes('chrome') || ua.includes('crios') ? 'chrome'
        : ua.includes('safari') ? 'safari' : 'unknown';
  return { device, browser };
}

export type SessionSummary = {
  /** Minutes until this session token expires, when known. */
  expiresInMinutes: number | null;
  /** True when expiry is under an hour away. */
  expiresSoon: boolean;
  daysSinceSignIn: number | null;
  device: DeviceLabel;
};

export function summarizeSession(input: {
  /** Session expiry, epoch seconds (Supabase shape) or ISO. */
  expiresAt: number | string | null | undefined;
  lastSignInAt: string | null | undefined;
  userAgent: string;
  now?: Date;
}): SessionSummary {
  const now = input.now ?? new Date();
  let expiresMs: number | null = null;
  if (typeof input.expiresAt === 'number' && input.expiresAt > 0) {
    expiresMs = input.expiresAt * 1000;
  } else if (typeof input.expiresAt === 'string') {
    const at = Date.parse(input.expiresAt);
    expiresMs = Number.isNaN(at) ? null : at;
  }
  const expiresInMinutes = expiresMs === null ? null
    : Math.round((expiresMs - now.getTime()) / 60_000);
  return {
    expiresInMinutes,
    expiresSoon: expiresInMinutes !== null && expiresInMinutes < 60,
    daysSinceSignIn: daysBetween(input.lastSignInAt, now),
    device: parseDeviceLabel(input.userAgent),
  };
}

// --- Admin aggregates --------------------------------------------

export type Batch30AdminMetrics = {
  /** Members who exported their data in the last 30 days. */
  backupExportMembers30d: number | null;
  /** Data exports in the last 90 days. */
  backupExports90d: number | null;
  /** Members who exported more than once in 90 days. */
  backupRepeatExporters90d: number | null;
  /** Profiles by chosen visibility (readable rows only). */
  profilesPublic: number | null;
  profilesFollowersOnly: number | null;
  profilesPrivate: number | null;
};

export const BATCH30_ADMIN_UNAVAILABLE: Batch30AdminMetrics = {
  backupExportMembers30d: null,
  backupExports90d: null,
  backupRepeatExporters90d: null,
  profilesPublic: null,
  profilesFollowersOnly: null,
  profilesPrivate: null,
};

export type Batch30AdminInput = {
  /** Export events from the last 90 days, or null pre-migration. */
  exportEvents90d: { userId: string; createdAt: string }[] | null;
  /** Profile visibility values admin can read, or null. */
  profileVisibilities: string[] | null;
  now?: Date;
};

export function summarizeBatch30AdminMetrics(
  input: Batch30AdminInput,
): Batch30AdminMetrics {
  const nowMs = (input.now ?? new Date()).getTime();

  let backupExportMembers30d: number | null = null;
  let backupExports90d: number | null = null;
  let backupRepeatExporters90d: number | null = null;
  if (input.exportEvents90d) {
    const recent = input.exportEvents90d.filter((row) => {
      const at = Date.parse(row.createdAt);
      return !Number.isNaN(at)
        && at >= nowMs - 90 * DAY_MS && at <= nowMs;
    });
    backupExports90d = recent.length;
    backupExportMembers30d = new Set(
      recent
        .filter((row) => Date.parse(row.createdAt)
          >= nowMs - 30 * DAY_MS)
        .map((row) => row.userId)).size;
    const perMember = new Map<string, number>();
    for (const row of recent) {
      perMember.set(row.userId, (perMember.get(row.userId) ?? 0) + 1);
    }
    backupRepeatExporters90d =
      [...perMember.values()].filter((count) => count > 1).length;
  }

  let profilesPublic: number | null = null;
  let profilesFollowersOnly: number | null = null;
  let profilesPrivate: number | null = null;
  if (input.profileVisibilities) {
    profilesPublic = input.profileVisibilities
      .filter((value) => value === 'public').length;
    profilesFollowersOnly = input.profileVisibilities
      .filter((value) => value === 'followers').length;
    profilesPrivate = input.profileVisibilities
      .filter((value) => value === 'private').length;
  }

  return {
    backupExportMembers30d,
    backupExports90d,
    backupRepeatExporters90d,
    profilesPublic,
    profilesFollowersOnly,
    profilesPrivate,
  };
}
