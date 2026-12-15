/**
 * Bundle budget check. Run after `npm run build`:
 *   npm run bundle:check
 * Fails (exit 1) when a JS/CSS asset in dist/assets exceeds its
 * ceiling, so a heavy import cannot silently slow the first screen.
 * Ceilings are interim regression guards measured 2026-12-15; the
 * launch targets (entry 250, lazy 400, css 120 KB) and the plan to
 * reach them live in docs/performance.md. Assets over target but
 * under ceiling print a warning instead of failing. Keep ceilings
 * in sync with BUNDLE_BUDGETS in src/features/batch/batch21Tools.ts.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ASSETS_DIR = join(process.cwd(), 'dist', 'assets');
const BUDGETS = [
  { pattern: /^index-.*\.js$/, label: 'app entry', targetBytes: 250 * 1024, maxBytes: 320 * 1024 },
  { pattern: /^react-.*\.js$/, label: 'react vendor', targetBytes: 250 * 1024, maxBytes: 250 * 1024 },
  { pattern: /^supabase-.*\.js$/, label: 'supabase vendor', targetBytes: 250 * 1024, maxBytes: 250 * 1024 },
  { pattern: /\.js$/, label: 'lazy chunk', targetBytes: 400 * 1024, maxBytes: 440 * 1024 },
  { pattern: /\.css$/, label: 'css', targetBytes: 120 * 1024, maxBytes: 140 * 1024 },
];

let files;
try {
  files = readdirSync(ASSETS_DIR);
} catch {
  console.error('dist/assets not found. Run `npm run build` first.');
  process.exit(1);
}

let failed = false;
for (const file of files.sort()) {
  if (!/\.(js|css)$/.test(file)) continue;
  const size = statSync(join(ASSETS_DIR, file)).size;
  const budget = BUDGETS.find((entry) => entry.pattern.test(file));
  const kb = (size / 1024).toFixed(1);
  if (budget && size > budget.maxBytes) {
    failed = true;
    console.error(`OVER  ${file}  ${kb} KB  (ceiling ${budget.maxBytes / 1024} KB, ${budget.label})`);
  } else if (budget && size > budget.targetBytes) {
    console.log(`warn  ${file}  ${kb} KB  (over target ${budget.targetBytes / 1024} KB, ceiling ${budget.maxBytes / 1024} KB, ${budget.label})`);
  } else {
    console.log(`ok    ${file}  ${kb} KB${budget ? `  (target ${budget.targetBytes / 1024} KB, ${budget.label})` : ''}`);
  }
}

if (failed) {
  console.error('\nBundle ceiling exceeded. Split the heavy code; do not raise the ceiling without updating docs/performance.md with a reason.');
  process.exit(1);
}
console.log('\nAll bundles within ceiling (warn = over launch target, see docs/performance.md).');
