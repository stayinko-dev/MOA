import { describe, expect, it } from 'vitest';
import {
  SMOKE_TARGETS, evaluateSmoke, parseLastSmokeCheck, summarizeSmoke,
  type SmokeObservation,
} from './smokeChecks';

const ok = (id: SmokeObservation['id']): SmokeObservation => ({
  id, status: 200, body: '<title>MOA</title>',
});

describe('smoke check evaluation', () => {
  it('covers home and the three policy pages', () => {
    expect(SMOKE_TARGETS.map((t) => t.path)).toEqual([
      '', 'terms.html', 'privacy.html', 'community-policy.html',
    ]);
  });

  it('passes only on 200 with the marker present', () => {
    const results = evaluateSmoke(SMOKE_TARGETS.map((t) => ok(t.id)));
    expect(summarizeSmoke(results)).toEqual({
      total: 4, passed: 4, failed: [], allOk: true,
    });
  });

  it('records the failure cause per target', () => {
    const results = evaluateSmoke([
      ok('home'),
      { id: 'terms', status: 404, body: 'not found' },
      { id: 'privacy', status: 200, body: '<title>blank shell</title>' },
      // community-policy missing entirely (request never returned)
    ]);
    expect(results).toEqual([
      { id: 'home', ok: true, reason: null, status: 200 },
      { id: 'terms', ok: false, reason: 'http', status: 404 },
      { id: 'privacy', ok: false, reason: 'marker', status: 200 },
      { id: 'community-policy', ok: false, reason: 'missing', status: null },
    ]);
    const summary = summarizeSmoke(results);
    expect(summary.allOk).toBe(false);
    expect(summary.passed).toBe(1);
    expect(summary.failed).toEqual(['terms', 'privacy', 'community-policy']);
  });

  it('treats a network failure (null status) as http failure', () => {
    const [home] = evaluateSmoke([{ id: 'home', status: null, body: '' }]);
    expect(home).toEqual({ id: 'home', ok: false, reason: 'http', status: null });
  });
});

describe('last smoke check record', () => {
  it('parses a stored record and rejects garbage', () => {
    const record = { at: '2026-12-15T04:00:00.000Z', passed: 4, total: 4, failed: [] };
    expect(parseLastSmokeCheck(JSON.stringify(record))).toEqual(record);
    expect(parseLastSmokeCheck(null)).toBeNull();
    expect(parseLastSmokeCheck('not json')).toBeNull();
    expect(parseLastSmokeCheck('{"at":"soon","passed":4,"total":4,"failed":[]}')).toBeNull();
    expect(parseLastSmokeCheck('{"at":"2026-12-15T04:00:00.000Z"}')).toBeNull();
  });
});
