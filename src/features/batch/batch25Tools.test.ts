import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  INSTALL_REOFFER_MS, SITE_URL, buildRobotsTxt, buildSitemapXml,
  nextConnectionBanner, shouldShowInstall,
} from './batch25Tools';

const read = (path: string) => readFileSync(path, 'utf8');

describe('batch 25 robots/sitemap', () => {
  it('static files match the builders, so they cannot drift', () => {
    expect(read('public/robots.txt')).toBe(buildRobotsTxt());
    expect(read('public/sitemap.xml')).toBe(buildSitemapXml());
  });

  it('sitemap lists only public pages, never prototypes or member content', () => {
    const xml = buildSitemapXml();
    expect(xml).toContain(`<loc>${SITE_URL}</loc>`);
    expect(xml).toContain(`${SITE_URL}terms.html`);
    expect(xml).not.toContain('admin-demo');
    expect(xml).not.toContain('moa-prototype');
    expect(xml).not.toContain('offline');
  });

  it('robots points at the sitemap and keeps sample pages out', () => {
    const robots = buildRobotsTxt();
    expect(robots).toContain(`Sitemap: ${SITE_URL}sitemap.xml`);
    expect(robots).toContain('Disallow: /MOA/admin-demo.html');
  });
});

describe('batch 25 share meta', () => {
  it('index.html carries canonical, Open Graph and Twitter cards', () => {
    const html = read('index.html');
    expect(html).toContain(`rel="canonical" href="${SITE_URL}"`);
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain(`property="og:url" content="${SITE_URL}"`);
    expect(html).toContain('property="og:image"');
    expect(html).toContain('property="og:locale" content="ko_KR"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('name="robots" content="index, follow"');
  });
});

describe('batch 25 install re-offer', () => {
  const now = 1_800_000_000_000;
  it('shows when never dismissed or the value is garbage', () => {
    expect(shouldShowInstall(null, now)).toBe(true);
    expect(shouldShowInstall('junk', now)).toBe(true);
  });

  it('stays silent inside the window and re-offers after it', () => {
    expect(shouldShowInstall(String(now - 1000), now)).toBe(false);
    expect(shouldShowInstall(String(now - INSTALL_REOFFER_MS), now)).toBe(true);
  });

  it('respects the legacy dismissal flag instead of re-nagging', () => {
    expect(shouldShowInstall('1', now)).toBe(false);
  });
});

describe('batch 25 connection banner', () => {
  it('offline is persistent, back-online only after being offline', () => {
    expect(nextConnectionBanner('hidden', true)).toBe('hidden');
    expect(nextConnectionBanner('hidden', false)).toBe('offline');
    expect(nextConnectionBanner('offline', false)).toBe('offline');
    expect(nextConnectionBanner('offline', true)).toBe('back-online');
    expect(nextConnectionBanner('back-online', true)).toBe('hidden');
  });
});
