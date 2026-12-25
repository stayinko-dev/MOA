import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const globalCss = readFileSync('src/styles/global.css', 'utf8');
const feedCss = readFileSync('src/features/feed/feed.css', 'utf8');
const adminCss = readFileSync('src/features/admin/admin.css', 'utf8');
const shortsCss = readFileSync('src/features/shorts/shorts.css', 'utf8');
const indexHtml = readFileSync('index.html', 'utf8');

describe('batch 168 English layout layer', () => {
  it('sets per-language text flow', () => {
    expect(globalCss).toContain(':lang(en)');
    expect(globalCss).toContain('overflow-wrap: break-word');
    expect(globalCss).toContain(':lang(ko) :is(h1,h2,h3)');
    expect(globalCss).toContain('word-break:keep-all');
  });

  it('scrolls tabs horizontally instead of squeezing English labels', () => {
    expect(feedCss).toContain(':is(.explore-tabs,.community-subtabs,.activities-segment');
    expect(feedCss).toContain('overflow-x:auto');
    expect(feedCss).toContain('min-width:max-content');
  });

  it('caps chip width with ellipsis', () => {
    expect(feedCss).toContain('max-width:min(72vw,320px)');
    expect(globalCss).toContain('.onboarding-chips button');
  });

  it('wraps button text and action rows', () => {
    expect(globalCss).toContain('.meetup-detail-actions');
    expect(globalCss).toContain('flex-wrap: wrap');
    expect(feedCss).toContain("[class*='-actions'] { flex-wrap: wrap;");
    expect(adminCss).toContain('.admin-bulk-actions');
  });

  it('clamps card titles to two lines', () => {
    expect(feedCss).toContain(':is(.meetup-card h3,.home-card-main strong');
    expect(feedCss).toContain('-webkit-line-clamp:2');
    expect(feedCss).toContain('.batch36-category-name');
    expect(shortsCss).toContain('-webkit-line-clamp: 3');
  });

  it('wraps meta rows and shrinks English bottom-nav labels', () => {
    expect(feedCss).toContain('.feed-meta{gap:6px 16px}');
    expect(feedCss).toContain(':lang(en) .feed-bottom-nav button{font-size:10px;');
    expect(feedCss).toContain('.feed-tab-label');
  });

  it('keeps header actions and form fields from overflowing', () => {
    expect(feedCss).toContain(':lang(en) .feed-logout');
    expect(globalCss).toContain('grid-template-columns:minmax(0,1fr) minmax(0,1fr)');
    expect(globalCss).toContain('.consent-list label{align-items:flex-start;');
  });

  it('keeps admin stats and shorts overlay inside the screen', () => {
    expect(adminCss).toContain('repeat(3, minmax(0, 1fr))');
    expect(adminCss).toContain('@media (max-width: 430px)');
    expect(shortsCss).toContain(':lang(en) .shorts-action');
    expect(indexHtml).toContain('content="#2b2118"');
  });
});
