import { describe, expect, it } from 'vitest';
import {
  formatBytes, initialVisibleCount, isSlowConnection, nextVisibleCount,
  parsePerformanceSnapshot, summarizePerformance,
} from './performance';

describe('performance helpers', () => {
  it('treats save-data and 2g/3g as slow, 4g and unknown as normal', () => {
    expect(isSlowConnection({ saveData: true, effectiveType: '4g' })).toBe(true);
    expect(isSlowConnection({ effectiveType: 'slow-2g' })).toBe(true);
    expect(isSlowConnection({ effectiveType: '3g' })).toBe(true);
    expect(isSlowConnection({ effectiveType: '4g' })).toBe(false);
    expect(isSlowConnection(null)).toBe(false);
    expect(isSlowConnection(undefined)).toBe(false);
  });

  it('windows long lists one page at a time without overshooting', () => {
    expect(initialVisibleCount(0)).toBe(0);
    expect(initialVisibleCount(5)).toBe(5);
    expect(initialVisibleCount(100)).toBe(12);
    expect(nextVisibleCount(12, 100)).toBe(24);
    expect(nextVisibleCount(96, 100)).toBe(100);
    expect(nextVisibleCount(100, 100)).toBe(100);
    expect(nextVisibleCount(12, 0)).toBe(0);
  });

  it('summarizes timing and transfer size, ignoring missing values', () => {
    const snapshot = summarizePerformance({
      navigation: { responseStart: 120.4, domContentLoadedEventEnd: 640.6, loadEventEnd: 0 },
      resources: [{ transferSize: 1024 }, { transferSize: 0 }, {}],
      connection: { effectiveType: '4g', saveData: false },
      at: '2026-12-15T00:00:00.000Z',
    });
    expect(snapshot.ttfbMs).toBe(120);
    expect(snapshot.domReadyMs).toBe(641);
    expect(snapshot.loadMs).toBe(0);
    expect(snapshot.resourceCount).toBe(3);
    expect(snapshot.transferBytes).toBe(1024);
    expect(snapshot.effectiveType).toBe('4g');
  });

  it('parses only well-formed stored snapshots', () => {
    expect(parsePerformanceSnapshot(null)).toBeNull();
    expect(parsePerformanceSnapshot('not json')).toBeNull();
    expect(parsePerformanceSnapshot('{"ttfbMs":10}')).toBeNull();
    const parsed = parsePerformanceSnapshot(
      '{"at":"2026-12-15T00:00:00.000Z","ttfbMs":90,"resourceCount":7}',
    );
    expect(parsed?.ttfbMs).toBe(90);
    expect(parsed?.resourceCount).toBe(7);
    expect(parsed?.loadMs).toBeNull();
  });

  it('formats byte sizes for the admin panel', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(512)).toBe('1 KB');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });
});
