import { describe, expect, it } from 'vitest';
import {
  BUNDLE_BUDGETS, LAUNCH_GATES, evaluateBundleSizes,
  summarizeLaunchReadiness,
} from './batch21Tools';

describe('launch readiness gates', () => {
  it('counts done, pending, and owner gates without double counting', () => {
    const summary = summarizeLaunchReadiness([
      { id: 'a', state: 'done' },
      { id: 'b', state: 'pending' },
      { id: 'c', state: 'owner' },
      { id: 'd', state: 'done' },
    ]);
    expect(summary.total).toBe(4);
    expect(summary.done).toBe(2);
    expect(summary.pending).toBe(1);
    expect(summary.owner).toBe(1);
    expect(summary.donePercent).toBe(50);
    expect(summary.remaining.map((gate) => gate.id)).toEqual(['b', 'c']);
  });

  it('reports 0 percent for no gates instead of dividing by zero', () => {
    expect(summarizeLaunchReadiness([]).donePercent).toBe(0);
  });

  it('keeps deferred payment and social login as owner decisions', () => {
    const byId = new Map(LAUNCH_GATES.map((gate) => [gate.id, gate.state]));
    expect(byId.get('payment')).toBe('owner');
    expect(byId.get('socialLogin')).toBe('owner');
    // Implemented but unverified work must not read as done.
    expect(byId.get('masterSql')).toBe('pending');
    expect(byId.get('realAccountE2e')).toBe('pending');
  });

  it('has unique gate ids', () => {
    const ids = LAUNCH_GATES.map((gate) => gate.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('bundle budget evaluation', () => {
  it('flags sizes over target and over the interim ceiling separately', () => {
    const [entry] = evaluateBundleSizes({ entry: 307.5 });
    expect(entry.overTarget).toBe(true);
    expect(entry.overCeiling).toBe(false);
    const [feed] = evaluateBundleSizes({ lazy: 500 });
    expect(feed.overTarget).toBe(true);
    expect(feed.overCeiling).toBe(true);
    const [react] = evaluateBundleSizes({ react: 213.1 });
    expect(react.overTarget).toBe(false);
    expect(react.overCeiling).toBe(false);
  });

  it('ignores missing or invalid sizes', () => {
    expect(evaluateBundleSizes({})).toEqual([]);
    expect(evaluateBundleSizes({ entry: Number.NaN, css: -1 })).toEqual([]);
  });

  it('never sets a ceiling below its target', () => {
    for (const budget of BUNDLE_BUDGETS) {
      expect(budget.ceilingKb).toBeGreaterThanOrEqual(budget.targetKb);
    }
  });
});
