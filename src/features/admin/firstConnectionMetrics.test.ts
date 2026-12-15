import { describe, expect, it } from 'vitest';
import { computeFirstConnectionMetrics } from './firstConnectionMetrics';

const now = new Date('2026-12-15T00:00:00.000Z');

describe('first connection metrics', () => {
  it('derives median, first-day and day-7 return from real rows', () => {
    const metrics = computeFirstConnectionMetrics(
      [
        { id: 'a', createdAt: '2026-12-01T00:00:00.000Z' },
        { id: 'b', createdAt: '2026-12-01T00:00:00.000Z' },
        { id: 'c', createdAt: '2026-12-14T12:00:00.000Z' },
      ],
      [
        { userId: 'a', kind: 'post', createdAt: '2026-12-01T01:00:00.000Z' },
        { userId: 'a', kind: 'message', createdAt: '2026-12-08T12:00:00.000Z' },
        { userId: 'b', kind: 'meetup', createdAt: '2026-12-03T00:00:00.000Z' },
      ],
      now,
    );
    expect(metrics.sampleSize).toBe(3);
    expect(metrics.connectedCount).toBe(2);
    // a: 60 minutes, b: 2 days -> median is the midpoint.
    expect(metrics.medianMinutes).toBe((60 + 2 * 24 * 60) / 2);
    expect(metrics.medianMinutesByKind.post).toBe(60);
    expect(metrics.medianMinutesByKind.meetup).toBe(2 * 24 * 60);
    expect(metrics.medianMinutesByKind.message).toBe(7.5 * 24 * 60);
    // a and b are old enough; only a connected within day one.
    expect(metrics.firstDayEligible).toBe(2);
    expect(metrics.firstDayRate).toBe(0.5);
    // Only a was active in the day-7 window.
    expect(metrics.sevenDayEligible).toBe(2);
    expect(metrics.sevenDayReturnRate).toBe(0.5);
    expect(metrics.signupCompletionRate).toBeNull();
  });

  it('keeps rates null instead of zero when nobody can be judged yet', () => {
    const metrics = computeFirstConnectionMetrics(
      [{ id: 'new', createdAt: '2026-12-14T23:00:00.000Z' }],
      [],
      now,
    );
    expect(metrics.medianMinutes).toBeNull();
    expect(metrics.firstDayRate).toBeNull();
    expect(metrics.sevenDayReturnRate).toBeNull();
    expect(metrics.connectedCount).toBe(0);
  });

  it('ignores events before signup and unknown users', () => {
    const metrics = computeFirstConnectionMetrics(
      [{ id: 'a', createdAt: '2026-12-10T00:00:00.000Z' }],
      [
        { userId: 'a', kind: 'post', createdAt: '2026-12-09T00:00:00.000Z' },
        { userId: 'ghost', kind: 'post', createdAt: '2026-12-10T01:00:00.000Z' },
      ],
      now,
    );
    expect(metrics.connectedCount).toBe(0);
    expect(metrics.medianMinutes).toBeNull();
  });
});
