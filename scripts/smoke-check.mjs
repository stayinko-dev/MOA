#!/usr/bin/env node
/**
 * Live smoke check: first screen, terms/privacy/community-policy,
 * the install/offline shell (manifest, offline page, service
 * worker), robots/sitemap, and the generated share/install PNGs.
 *
 * Usage:
 *   npm run smoke                      # checks the live GitHub Pages site
 *   MOA_BASE_URL=http://localhost:5173/ npm run smoke
 *
 * A page passes only on HTTP 200 with every page-specific marker in
 * the body, so a soft-404, a blank shell, or the wrong page under a
 * policy URL fails. Each request times out after 10s; a passing page
 * slower than 3s is reported as slow without failing the run. Exit
 * code 1 when anything fails, with the cause per page. No login, no
 * personal data, read-only GETs.
 * Target list mirrors src/features/ops/smokeChecks.ts.
 */
const base = (process.env.MOA_BASE_URL || 'https://stayinko-dev.github.io/MOA/')
  .replace(/\/?$/, '/');

const SLOW_MS = 3000;
const TIMEOUT_MS = 10000;

const targets = [
  { id: 'home', path: '', markers: ['MOAFANS', 'id="root"', 'property="og:title"', 'rel="canonical"', 'og-image.png', 'application/ld+json'] },
  { id: 'terms', path: 'terms.html', markers: ['MOAFANS 이용약관'] },
  { id: 'privacy', path: 'privacy.html', markers: ['MOAFANS 개인정보 처리방침'] },
  { id: 'community-policy', path: 'community-policy.html', markers: ['MOAFANS 커뮤니티 운영정책'] },
  { id: 'manifest', path: 'manifest.webmanifest', markers: ['"short_name":"MOAFANS"', '"display":"standalone"'] },
  { id: 'offline', path: 'offline.html', markers: ['MOAFANS — Offline'] },
  { id: 'service-worker', path: 'sw.js', markers: ['moa-shell'] },
  { id: 'robots', path: 'robots.txt', markers: ['User-agent: *', 'Sitemap: https://stayinko-dev.github.io/MOA/sitemap.xml'] },
  { id: 'sitemap', path: 'sitemap.xml', markers: ['<urlset', 'https://stayinko-dev.github.io/MOA/terms.html'] },
  { id: 'og-image', path: 'og-image.png', markers: ['PNG'] },
  { id: 'icon-192', path: 'icons/icon-192.png', markers: ['PNG'] },
  { id: 'icon-512', path: 'icons/icon-512.png', markers: ['PNG'] },
  { id: 'apple-touch-icon', path: 'icons/apple-touch-icon.png', markers: ['PNG'] },
];

let failed = 0;
let slow = 0;
for (const target of targets) {
  const url = base + target.path;
  const started = Date.now();
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await response.text();
    const ms = Date.now() - started;
    const missing = target.markers.filter((marker) => !body.includes(marker));
    if (response.status !== 200) {
      failed += 1;
      console.log(`FAIL ${target.id} ${url} -> HTTP ${response.status} (${ms}ms)`);
    } else if (missing.length > 0) {
      failed += 1;
      console.log(`FAIL ${target.id} ${url} -> 200 but marker(s) missing: ${missing.join(', ')} (${ms}ms)`);
    } else if (ms > SLOW_MS) {
      slow += 1;
      console.log(`slow ${target.id} ${url} -> 200 (${ms}ms, over ${SLOW_MS}ms)`);
    } else {
      console.log(`ok   ${target.id} ${url} -> 200 (${ms}ms)`);
    }
  } catch (error) {
    failed += 1;
    const ms = Date.now() - started;
    const cause = error instanceof Error && error.name === 'TimeoutError'
      ? `timed out after ${TIMEOUT_MS}ms`
      : error instanceof Error ? error.message : String(error);
    console.log(`FAIL ${target.id} ${url} -> ${cause} (${ms}ms)`);
  }
}

console.log(failed === 0
  ? `smoke: all ${targets.length} pages ok${slow > 0 ? ` (${slow} slow)` : ''} (${base})`
  : `smoke: ${failed}/${targets.length} pages FAILED (${base})`);
process.exit(failed === 0 ? 0 : 1);
