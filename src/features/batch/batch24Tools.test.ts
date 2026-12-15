import { describe, expect, it } from 'vitest';
import { evaluateOpsChecklist, type OpsChecklistInput } from './batch24Tools';
import type { OpsStatus } from '../ops/opsApi';

const NOW = new Date('2026-12-15T12:00:00.000Z');

const status = (patch: Partial<OpsStatus> = {}): OpsStatus => ({
  appVersion: 'test',
  migrations: [{ id: 'a', applied: true }],
  seedTotal: 0,
  openReports: 0,
  clientErrors24h: 0,
  clientErrorsTotal: 0,
  serverErrors: 0,
  ...patch,
});

const input = (patch: Partial<OpsChecklistInput> = {}): OpsChecklistInput => ({
  status: status(),
  smoke: { at: '2026-12-15T11:00:00.000Z', passed: 7, total: 7, failed: [] },
  accessibilityDone: 5,
  accessibilityTotal: 5,
  performanceMeasured: true,
  now: NOW,
  ...patch,
});

describe('evaluateOpsChecklist', () => {
  it('is all ok when every signal is clean and fresh', () => {
    const result = evaluateOpsChecklist(input());
    expect(result.ok).toBe(8);
    expect(result.autoPercent).toBe(100);
    expect(result.nextActions).toEqual([]);
  });

  it('flags reports, errors and leftover seed rows as attention', () => {
    const result = evaluateOpsChecklist(input({
      status: status({ seedTotal: 3, openReports: 2, clientErrors24h: 1 }),
    }));
    expect(result.attention).toBe(3);
    expect(result.nextActions.map((c) => c.id))
      .toEqual(['seed', 'openReports', 'clientErrors']);
  });

  it('reads unreadable counts as pending, never as ok', () => {
    const result = evaluateOpsChecklist(input({
      status: status({
        migrations: [{ id: 'a', applied: true }, { id: 'b', applied: false }],
        seedTotal: null, openReports: null,
        clientErrors24h: null, serverErrors: null,
      }),
    }));
    expect(result.pending).toBe(5);
    expect(result.checks.find((c) => c.id === 'migrations')?.value).toBe(1);
    expect(result.autoPercent).toBe(0);
  });

  it('keeps device-only checks manual until they are done', () => {
    const result = evaluateOpsChecklist(input({
      smoke: null, accessibilityDone: 2, performanceMeasured: false,
    }));
    expect(result.manual).toBe(3);
    expect(result.nextActions.map((c) => c.id))
      .toEqual(['smoke', 'accessibility', 'performance']);
    // Manual items do not drag the auto score down.
    expect(result.autoPercent).toBe(100);
  });

  it('treats a failed or stale smoke run honestly', () => {
    const failed = evaluateOpsChecklist(input({
      smoke: { at: '2026-12-15T11:00:00.000Z', passed: 6, total: 7, failed: ['home'] },
    }));
    expect(failed.checks.find((c) => c.id === 'smoke')?.state).toBe('attention');
    const stale = evaluateOpsChecklist(input({
      smoke: { at: '2026-12-10T11:00:00.000Z', passed: 7, total: 7, failed: [] },
    }));
    expect(stale.checks.find((c) => c.id === 'smoke')?.state).toBe('manual');
  });

  it('orders next actions attention, then pending, then manual', () => {
    const result = evaluateOpsChecklist(input({
      status: status({ openReports: 1, serverErrors: null }),
      smoke: null,
    }));
    expect(result.nextActions.map((c) => c.state))
      .toEqual(['attention', 'pending', 'manual']);
  });
});
