import { describe, expect, it } from 'vitest';
import { LAUNCH_GATES, summarizeLaunchReadiness } from './batch21Tools';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';

/**
 * Batch unit 50, no migration: launch checklist, admin
 * launch-readiness panel, and README refreshed to the PR #133
 * state. Bundle targets are met in code; push receipt and
 * scheduled publishing still need server-side setup, so they
 * stay pending and must never read as done.
 */
describe('batch 50 launch gate refresh', () => {
  const byId = new Map(LAUNCH_GATES.map((gate) => [gate.id, gate.state]));

  it('marks bundle tightening done now that chunks are under target', () => {
    expect(byId.get('bundleTightening')).toBe('done');
  });

  it('keeps push and scheduled publishing pending until set up', () => {
    expect(byId.get('pushSetup')).toBe('pending');
    expect(byId.get('scheduledPublish')).toBe('pending');
  });

  it('keeps unverified and deferred gates out of done', () => {
    for (const id of ['masterSql', 'realAccountE2e', 'seedContent', 'deadCodeFiles']) {
      expect(byId.get(id)).toBe('pending');
    }
    expect(byId.get('payment')).toBe('owner');
    expect(byId.get('socialLogin')).toBe('owner');
  });

  it('labels every remaining gate in both locales', () => {
    const remaining = summarizeLaunchReadiness().remaining;
    expect(remaining.length).toBeGreaterThan(0);
    for (const gate of remaining) {
      expect(ko.batch21Tools.gates).toHaveProperty(gate.id);
      expect(en.batch21Tools.gates).toHaveProperty(gate.id);
    }
    expect(Object.keys(ko.batch21Tools.gates).sort()).toEqual(
      Object.keys(en.batch21Tools.gates).sort(),
    );
  });

  it('summarizes the refreshed gate set consistently', () => {
    const summary = summarizeLaunchReadiness();
    expect(summary.done + summary.pending + summary.owner).toBe(summary.total);
    expect(summary.remaining).toHaveLength(summary.pending + summary.owner);
  });
});
