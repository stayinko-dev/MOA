#!/usr/bin/env node
/**
 * Live smoke check: first screen + terms/privacy/community-policy.
 *
 * Usage:
 *   npm run smoke                      # checks the live GitHub Pages site
 *   MOA_BASE_URL=http://localhost:5173/ npm run smoke
 *
 * A page passes only on HTTP 200 with the MOA marker in the body, so a
 * soft-404 or blank shell fails. Exit code 1 when anything fails, with
 * the cause per page. No login, no personal data, read-only GETs.
 * Target list mirrors src/features/ops/smokeChecks.ts.
 */
const base = (process.env.MOA_BASE_URL || 'https://stayinko-dev.github.io/MOA/')
  .replace(/\/?$/, '/');

const targets = [
  { id: 'home', path: '', marker: 'MOA' },
  { id: 'terms', path: 'terms.html', marker: 'MOA' },
  { id: 'privacy', path: 'privacy.html', marker: 'MOA' },
  { id: 'community-policy', path: 'community-policy.html', marker: 'MOA' },
];

let failed = 0;
for (const target of targets) {
  const url = base + target.path;
  try {
    const response = await fetch(url, { redirect: 'follow' });
    const body = await response.text();
    if (response.status !== 200) {
      failed += 1;
      console.log(`FAIL ${target.id} ${url} -> HTTP ${response.status}`);
    } else if (!body.includes(target.marker)) {
      failed += 1;
      console.log(`FAIL ${target.id} ${url} -> 200 but marker "${target.marker}" missing (blank shell?)`);
    } else {
      console.log(`ok   ${target.id} ${url} -> 200`);
    }
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${target.id} ${url} -> ${error instanceof Error ? error.message : String(error)}`);
  }
}

console.log(failed === 0
  ? `smoke: all ${targets.length} pages ok (${base})`
  : `smoke: ${failed}/${targets.length} pages FAILED (${base})`);
process.exit(failed === 0 ? 0 : 1);
