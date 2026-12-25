import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const globalCss = readFileSync('src/styles/global.css', 'utf8');
const shortsCss = readFileSync('src/features/shorts/shorts.css', 'utf8');
const meetups = readFileSync('src/features/meetups/MeetupsScreen.tsx', 'utf8');

describe('batch 167 UI pattern layer', () => {
  it('uses calm ivory ground, black text, gold accent, sans display', () => {
    expect(tokens).toContain('--bg: #fffdf8');
    expect(tokens).toContain('--text: #191919');
    expect(tokens).toContain('--strong: #3d2f23');
    expect(tokens).toContain('--accent: #8a6420');
    expect(tokens).not.toContain('Georgia');
    expect(tokens).not.toContain('#f7f3ec');
  });

  it('keeps dark mode in the same neutral grammar', () => {
    expect(tokens).toContain("[data-theme='dark']");
    expect(tokens).toContain('--bg: #2b2118');
  });

  it('differentiates home, list and detail layouts', () => {
    expect(globalCss).toContain('.home-card-list');
    expect(globalCss).toContain('overflow-x: auto');
    expect(globalCss).toContain('grid-template-columns: minmax(0, 1fr) auto');
    expect(globalCss).toContain('.meetup-detail-cta');
    expect(globalCss).toContain('position: sticky');
    expect(meetups).toContain('meetup-detail-cta');
  });

  it('fixes photo ratios with crop', () => {
    expect(tokens).toContain('--photo-hero: 2 / 1');
    expect(tokens).toContain('--photo-thumb: 1 / 1');
    expect(globalCss).toContain('object-fit: cover');
  });

  it('removes decorative gradients and pastel badges', () => {
    expect(globalCss).not.toContain('linear-gradient');
    expect(shortsCss).not.toContain('160deg');
    expect(globalCss).toContain('.feed-chip.is-on');
    expect(globalCss).toContain('background: var(--strong)');
  });

  it('defines spacing and type hierarchy tokens', () => {
    expect(tokens).toContain('--space-4: 16px');
    expect(tokens).toContain('--type-title: 20px');
    expect(tokens).toContain('--type-meta: 13px');
  });
});
