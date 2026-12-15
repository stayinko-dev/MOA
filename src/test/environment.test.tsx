import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { satisfiesRequiredNode } from '../features/batch/batch39Tools';

/**
 * Batch unit 39 regression guard for the reported test-environment
 * failures: 38 DOM tests errored inside jsdom internals
 * (`resolve.hasResolvedStyle`), which sits behind getComputedStyle
 * and jest-dom's visibility matchers. If the installed jsdom tree
 * is stale/partial or Node is outside jsdom's engines range, this
 * file fails first with a clear name instead of 38 scattered
 * failures. Diagnosis and fix: docs/test-environment.md.
 */
describe('test environment (jsdom computed style path)', () => {
  it('runs on a Node version jsdom supports', () => {
    expect(
      satisfiesRequiredNode(process.version),
      `Node ${process.version} is outside the supported range; see docs/test-environment.md`,
    ).toBe(true);
  });

  it('resolves computed styles and visibility matchers', () => {
    render(
      <div>
        <p style={{ display: 'block', color: 'rgb(43, 33, 24)' }}>visible copy</p>
        <p style={{ display: 'none' }}>hidden copy</p>
      </div>,
    );
    const visible = screen.getByText('visible copy');
    expect(visible).toBeVisible();
    expect(window.getComputedStyle(visible).display).toBe('block');
    expect(window.getComputedStyle(visible).color).toBe('rgb(43, 33, 24)');
    expect(screen.getByText('hidden copy')).not.toBeVisible();
  });
});
