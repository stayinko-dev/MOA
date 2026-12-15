import { describe, expect, it } from 'vitest';
import {
  parseBackupStamp, parseDeviceLabel, summarizeAccountSecurity,
  summarizeBackup, summarizeBatch30AdminMetrics, summarizeSession,
} from './batch30Tools';

const NOW = new Date('2026-12-15T12:00:00Z');

describe('batch30 backup freshness', () => {
  it('reads never, fresh, due and overdue honestly', () => {
    expect(summarizeBackup(null, NOW).status).toBe('never');
    expect(summarizeBackup('not-a-date', NOW).status).toBe('never');
    expect(summarizeBackup('2026-12-10T12:00:00Z', NOW))
      .toMatchObject({ status: 'fresh', daysSince: 5 });
    expect(summarizeBackup('2026-10-20T12:00:00Z', NOW).status)
      .toBe('due');
    expect(summarizeBackup('2026-08-01T12:00:00Z', NOW).status)
      .toBe('overdue');
    expect(parseBackupStamp('2026-12-01')).not.toBeNull();
  });
});

describe('batch30 account security', () => {
  it('keeps unknown unknown and public as a choice', () => {
    const summary = summarizeAccountSecurity({
      emailConfirmedAt: '2026-01-01T00:00:00Z',
      providers: ['email', 'email'],
      createdAt: '2026-01-01T00:00:00Z',
      lastSignInAt: '2026-12-14T00:00:00Z',
      visibility: 'public',
      now: NOW,
    });
    expect(summary.okCount).toBe(3);
    expect(summary.attentionCount).toBe(0);
    expect(summary.items.find((i) => i.key === 'profileVisibility'))
      .toMatchObject({ status: 'info', detail: 'public' });
    expect(summary.items.find((i) => i.key === 'signInMethod')?.detail)
      .toBe('email');
  });

  it('flags unconfirmed email and stale sign-in', () => {
    const summary = summarizeAccountSecurity({
      emailConfirmedAt: null,
      providers: [],
      createdAt: null,
      lastSignInAt: '2026-01-01T00:00:00Z',
      visibility: null,
      now: NOW,
    });
    expect(summary.attentionCount).toBe(2);
    expect(summary.unknownCount).toBe(2);
    expect(summary.accountAgeDays).toBeNull();
  });
});

describe('batch30 session and device', () => {
  it('parses coarse device labels', () => {
    expect(parseDeviceLabel(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit Safari/604'))
      .toEqual({ device: 'iphone', browser: 'safari' });
    expect(parseDeviceLabel(
      'Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537'))
      .toEqual({ device: 'desktop', browser: 'chrome' });
    expect(parseDeviceLabel('something else'))
      .toEqual({ device: 'unknown', browser: 'unknown' });
  });

  it('summarizes expiry without inventing one', () => {
    const soon = summarizeSession({
      expiresAt: Math.floor(NOW.getTime() / 1000) + 30 * 60,
      lastSignInAt: '2026-12-15T00:00:00Z',
      userAgent: 'Android Chrome',
      now: NOW,
    });
    expect(soon.expiresSoon).toBe(true);
    expect(soon.expiresInMinutes).toBe(30);
    const unknown = summarizeSession({
      expiresAt: null, lastSignInAt: null, userAgent: '', now: NOW,
    });
    expect(unknown.expiresInMinutes).toBeNull();
    expect(unknown.expiresSoon).toBe(false);
  });
});

describe('batch30 admin metrics', () => {
  it('counts export members and visibility split', () => {
    const metrics = summarizeBatch30AdminMetrics({
      exportEvents90d: [
        { userId: 'a', createdAt: '2026-12-10T00:00:00Z' },
        { userId: 'a', createdAt: '2026-11-01T00:00:00Z' },
        { userId: 'b', createdAt: '2026-10-01T00:00:00Z' },
        { userId: 'c', createdAt: '2026-01-01T00:00:00Z' },
      ],
      profileVisibilities: ['public', 'public', 'followers', 'private', 'odd'],
      now: NOW,
    });
    expect(metrics.backupExportMembers30d).toBe(1);
    expect(metrics.backupExports90d).toBe(3);
    expect(metrics.backupRepeatExporters90d).toBe(1);
    expect(metrics.profilesPublic).toBe(2);
    expect(metrics.profilesFollowersOnly).toBe(1);
    expect(metrics.profilesPrivate).toBe(1);
  });

  it('keeps unreadable inputs null, never fake zero', () => {
    const metrics = summarizeBatch30AdminMetrics({
      exportEvents90d: null, profileVisibilities: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
