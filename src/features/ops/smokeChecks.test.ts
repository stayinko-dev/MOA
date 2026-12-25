import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  SMOKE_SLOW_MS, SMOKE_TARGETS, evaluateSmoke, parseLastSmokeCheck,
  smokeFreshness, summarizeSmoke, type SmokeObservation,
} from './smokeChecks';

const BODIES: Record<SmokeObservation['id'], string> = {
  home: '<title>MOAFANS</title><meta property="og:title" content="MOAFANS" /><link rel="canonical" href="https://stayinko-dev.github.io/MOA/" /><meta property="og:image" content="https://stayinko-dev.github.io/MOA/og-image.png" /><script type="application/ld+json">{}</script><div id="root"></div>',
  terms: '<title>MOAFANS 이용약관 | Terms of Service</title>',
  privacy: '<title>MOAFANS 개인정보 처리방침 | Privacy Policy</title>',
  'community-policy': '<title>MOAFANS 커뮤니티 운영정책 | Community Policy</title>',
  manifest: '{"short_name":"MOAFANS","display":"standalone"}',
  offline: '<title>MOAFANS — Offline</title>',
  'service-worker': "const CACHE = 'moa-shell-v5';",
  robots: 'User-agent: *\nSitemap: https://stayinko-dev.github.io/MOA/sitemap.xml',
  sitemap: '<urlset><loc>https://stayinko-dev.github.io/MOA/terms.html</loc></urlset>',
  'og-image': '\x89PNG\r\n\x1a\n',
  'icon-192': '\x89PNG\r\n\x1a\n',
  'icon-512': '\x89PNG\r\n\x1a\n',
  'apple-touch-icon': '\x89PNG\r\n\x1a\n',
};

const ok = (
  id: SmokeObservation['id'],
  patch: Partial<SmokeObservation> = {},
): SmokeObservation => ({ id, status: 200, body: BODIES[id], ...patch });

describe('smoke check evaluation', () => {
  it('covers home, policy pages and the install/offline shell', () => {
    expect(SMOKE_TARGETS.map((t) => t.path)).toEqual([
      '', 'terms.html', 'privacy.html', 'community-policy.html',
      'manifest.webmanifest', 'offline.html', 'sw.js', 'robots.txt', 'sitemap.xml',
      'og-image.png', 'icons/icon-192.png', 'icons/icon-512.png',
      'icons/apple-touch-icon.png',
    ]);
    for (const target of SMOKE_TARGETS) expect(target.markers.length).toBeGreaterThan(0);
  });

  it('passes only on 200 with every marker present', () => {
    const results = evaluateSmoke(SMOKE_TARGETS.map((t) => ok(t.id)));
    expect(summarizeSmoke(results)).toEqual({
      total: 13, passed: 13, failed: [], slow: [], passPercent: 100, allOk: true,
    });
  });

  it('records the failure cause and the missing markers per target', () => {
    const results = evaluateSmoke([
      ok('home'),
      { id: 'terms', status: 404, body: 'not found' },
      { id: 'privacy', status: 200, body: BODIES.terms },
      ok('manifest'),
      ok('offline'),
      ok('service-worker'),
    ]);
    // robots/sitemap and the PNG targets are absent here, so they
    // count as missing below.
    const byId = Object.fromEntries(results.map((r) => [r.id, r]));
    expect(byId.home).toMatchObject({ ok: true, reason: null, missingMarkers: [] });
    expect(byId.terms).toMatchObject({ ok: false, reason: 'http', status: 404 });
    expect(byId.privacy).toMatchObject({
      ok: false, reason: 'marker', missingMarkers: ['MOAFANS 개인정보 처리방침'],
    });
    expect(byId['community-policy']).toMatchObject({
      ok: false, reason: 'missing', status: null,
    });
    const summary = summarizeSmoke(results);
    expect(summary.allOk).toBe(false);
    expect(summary.passed).toBe(4);
    expect(summary.passPercent).toBe(31);
    expect(summary.failed).toEqual([
      'terms', 'privacy', 'community-policy', 'robots', 'sitemap',
      'og-image', 'icon-192', 'icon-512', 'apple-touch-icon',
    ]);
  });

  it('treats a network failure (null status) as http failure', () => {
    const [home] = evaluateSmoke([{ id: 'home', status: null, body: '' }]);
    expect(home).toMatchObject({ ok: false, reason: 'http', status: null });
  });

  it('script target list mirrors SMOKE_TARGETS, so they cannot drift', () => {
    const script = readFileSync('scripts/smoke-check.mjs', 'utf8');
    const scriptTargets = [...script.matchAll(
      /\{ id: '([^']+)', path: '([^']*)', markers: \[([^\]]*)\] \}/g,
    )].map((match) => ({
      id: match[1],
      path: match[2],
      markers: [...match[3].matchAll(/'([^']*)'/g)].map((m) => m[1]),
    }));
    expect(scriptTargets).toEqual(SMOKE_TARGETS);
  });

  it('flags slow passes without failing them', () => {
    const results = evaluateSmoke(SMOKE_TARGETS.map((t) => ok(t.id, {
      durationMs: t.id === 'home' ? SMOKE_SLOW_MS + 1 : 120,
    })));
    const summary = summarizeSmoke(results);
    expect(summary.allOk).toBe(true);
    expect(summary.slow).toEqual(['home']);
  });
});

describe('last smoke check record', () => {
  it('parses a stored record and rejects garbage', () => {
    const record = { at: '2026-12-15T04:00:00.000Z', passed: 7, total: 7, failed: [] };
    expect(parseLastSmokeCheck(JSON.stringify(record))).toEqual(record);
    expect(parseLastSmokeCheck(null)).toBeNull();
    expect(parseLastSmokeCheck('not json')).toBeNull();
    expect(parseLastSmokeCheck('{"at":"soon","passed":7,"total":7,"failed":[]}')).toBeNull();
    expect(parseLastSmokeCheck('{"at":"2026-12-15T04:00:00.000Z"}')).toBeNull();
  });

  it('rejects records whose numbers disagree', () => {
    const at = '2026-12-15T04:00:00.000Z';
    expect(parseLastSmokeCheck(JSON.stringify({ at, passed: 8, total: 7, failed: [] }))).toBeNull();
    expect(parseLastSmokeCheck(JSON.stringify({ at, passed: 7, total: 7, failed: ['home'] }))).toBeNull();
    expect(parseLastSmokeCheck(JSON.stringify({ at, passed: 0, total: 0, failed: [] }))).toBeNull();
  });

  it('classifies freshness for the ops checklist', () => {
    const now = new Date('2026-12-15T12:00:00.000Z');
    expect(smokeFreshness(null, now)).toBe('never');
    expect(smokeFreshness(
      { at: '2026-12-15T11:00:00.000Z', passed: 7, total: 7, failed: [] }, now,
    )).toBe('fresh');
    expect(smokeFreshness(
      { at: '2026-12-13T11:00:00.000Z', passed: 7, total: 7, failed: [] }, now,
    )).toBe('stale');
    expect(smokeFreshness(
      { at: '2026-12-15T11:00:00.000Z', passed: 6, total: 7, failed: ['home'] }, now,
    )).toBe('failed');
  });
});
