import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ENTRY_CSS_CEILING_KB, ENTRY_CSS_TARGET_KB, REQUIRED_NODE_RANGE,
  entryCssWithinTarget, parseNodeVersion, satisfiesRequiredNode,
} from './batch39Tools';
import { CSS_SPLITS } from './batch23Tools';
import { BUNDLE_BUDGETS } from './batch21Tools';
import { SMOKE_TARGETS } from '../ops/smokeChecks';

describe('batch 39 test environment', () => {
  it('parses node versions and rejects garbage', () => {
    expect(parseNodeVersion('v24.22.1')).toEqual({ major: 24, minor: 22, patch: 1 });
    expect(parseNodeVersion('22.22.2')).toEqual({ major: 22, minor: 22, patch: 2 });
    expect(parseNodeVersion('soon')).toBeNull();
    expect(parseNodeVersion('')).toBeNull();
  });

  it('matches the jsdom 31 engines range exactly at the edges', () => {
    expect(satisfiesRequiredNode('v22.22.1')).toBe(false);
    expect(satisfiesRequiredNode('v22.22.2')).toBe(true);
    expect(satisfiesRequiredNode('v23.0.0')).toBe(false);
    expect(satisfiesRequiredNode('v24.14.9')).toBe(false);
    expect(satisfiesRequiredNode('v24.15.0')).toBe(true);
    expect(satisfiesRequiredNode('v25.0.0')).toBe(false);
    expect(satisfiesRequiredNode('v26.0.0')).toBe(true);
    expect(satisfiesRequiredNode('garbage')).toBe(false);
  });

  it('package.json engines and .nvmrc declare the same requirement', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
      engines?: { node?: string };
    };
    expect(pkg.engines?.node).toBe(REQUIRED_NODE_RANGE);
    expect(readFileSync('.nvmrc', 'utf8').trim()).toBe('24');
  });
});

describe('batch 39 entry CSS split', () => {
  it('feed styles load with the feed chunk, not the first screen', () => {
    const feed = CSS_SPLITS.find((split) => split.id === 'feed');
    expect(feed).toEqual({
      id: 'feed',
      file: 'src/features/feed/feed.css',
      loadedWith: 'feed-chunk',
    });
    const feedScreen = readFileSync('src/features/feed/FeedScreen.tsx', 'utf8');
    expect(feedScreen).toContain("import './feed.css';");
    const globalCss = readFileSync('src/styles/global.css', 'utf8');
    expect(globalCss).not.toContain('.batch38-manager');
    expect(readFileSync('src/features/feed/feed.css', 'utf8'))
      .toContain('.batch38-manager');
  });

  it('css ceiling tightened to 125 KB in budgets and script alike', () => {
    const css = BUNDLE_BUDGETS.find((budget) => budget.id === 'css');
    expect(css).toEqual({
      id: 'css',
      targetKb: ENTRY_CSS_TARGET_KB,
      ceilingKb: ENTRY_CSS_CEILING_KB,
    });
    expect(readFileSync('scripts/bundle-check.mjs', 'utf8'))
      .toContain(`maxBytes: ${ENTRY_CSS_CEILING_KB} * 1024`);
    expect(entryCssWithinTarget(116.9)).toBe(true);
    expect(entryCssWithinTarget(120)).toBe(true);
    expect(entryCssWithinTarget(120.1)).toBe(false);
    expect(entryCssWithinTarget(Number.NaN)).toBe(false);
  });
});

describe('batch 39 smoke targets', () => {
  it('covers the generated share and install PNGs', () => {
    expect(SMOKE_TARGETS).toHaveLength(13);
    const byId = Object.fromEntries(SMOKE_TARGETS.map((t) => [t.id, t]));
    expect(byId['og-image'].path).toBe('og-image.png');
    expect(byId['icon-192'].path).toBe('icons/icon-192.png');
    expect(byId['icon-512'].path).toBe('icons/icon-512.png');
    expect(byId['apple-touch-icon'].path).toBe('icons/apple-touch-icon.png');
    for (const id of ['og-image', 'icon-192', 'icon-512', 'apple-touch-icon']) {
      expect(byId[id].markers).toEqual(['PNG']);
    }
  });
});
