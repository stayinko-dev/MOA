/**
 * Bundle budget check. Run after `npm run build`:
 *   npm run bundle:check
 * Fails (exit 1) when a JS/CSS asset in dist/assets exceeds its
 * budget, so a heavy import cannot silently slow the first screen.
 * Budgets are generous launch values; tighten them in
 * docs/performance.md as the app matures.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ASSETS_DIR = join(process.cwd(), 'dist', 'assets');
const BUDGETS = [
  { pattern: /^index-.*\.js$/, label: 'app entry', maxBytes: 250 * 1024 },
  { pattern: /^react-.*\.js$/, label: 'react vendor', maxBytes: 250 * 1024 },
  { pattern: /^supabase-.*\.js$/, label: 'supabase vendor', maxBytes: 250 * 1024 },
  { pattern: /\.js$/, label: 'lazy chunk', maxBytes: 400 * 1024 },
  { pattern: /\.css$/, label: 'css', maxBytes: 120 * 1024 },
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
    console.error(`OVER  ${file}  ${kb} KB  (budget ${budget.maxBytes / 1024} KB, ${budget.label})`);
  } else {
    console.log(`ok    ${file}  ${kb} KB${budget ? `  (budget ${budget.maxBytes / 1024} KB, ${budget.label})` : ''}`);
  }
}

if (failed) {
  console.error('\nBundle budget exceeded. Split the heavy code or raise the budget in docs/performance.md with a reason.');
  process.exit(1);
}
console.log('\nAll bundles within budget.');
