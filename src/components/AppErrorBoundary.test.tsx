import { act, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from './AppErrorBoundary';
import { appRootOptions } from '../lib/runtime/appRootOptions';

const globalStyles = readFileSync('src/styles/global.css', 'utf8');
const tokenStyles = readFileSync('src/styles/tokens.css', 'utf8');

function BrokenScreen(): never {
  throw new Error('screen render failed');
}

function BrokenSensitiveScreen(): never {
  throw new Error('AUTH_TOKEN_SENTINEL');
}

function luminance(hex: string): number {
  const values = hex.replace('#', '').match(/.{2}/g)?.map((value) => parseInt(value, 16) / 255) ?? [];
  const linear = values.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0);
}

describe('AppErrorBoundary', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  afterEach(() => consoleError.mockClear());

  it('shows recovery guidance and reloads only after the user chooses', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();
    render(<AppErrorBoundary onReload={onReload}><BrokenScreen /></AppErrorBoundary>);

    expect(await screen.findByRole('heading', { name: 'We hit a snag' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/check its status before submitting it again/i);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.queryByRole('link', { name: 'MOAFANS' })).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveAttribute('lang', 'en');
    const textColor = globalStyles.match(/\.app-error-card p\s*\{[^}]*color:\s*(#[\da-f]{6})/i)?.[1];
    const surfaceColor = tokenStyles.match(/--surface:\s*(#[\da-f]{6})/i)?.[1];
    expect(textColor).toBeDefined();
    expect(surfaceColor).toBeDefined();
    const foregroundLuminance = luminance(textColor!);
    const surfaceLuminance = luminance(surfaceColor!);
    const contrastRatio = (Math.max(foregroundLuminance, surfaceLuminance) + 0.05) / (Math.min(foregroundLuminance, surfaceLuminance) + 0.05);
    expect(contrastRatio).toBeGreaterThanOrEqual(4.5);
    expect(onReload).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reload MOA' }));
    expect(onReload).toHaveBeenCalledOnce();
  });

  it('catches a rejected lazy-loaded screen above its suspense fallback', async () => {
    const FailedChunk = lazy(async () => { throw new Error('chunk unavailable'); });
    const onReload = vi.fn();
    render(
      <AppErrorBoundary onReload={onReload}>
        <Suspense fallback={<p>Loading page…</p>}><FailedChunk /></Suspense>
      </AppErrorBoundary>,
    );

    expect(await screen.findByRole('heading', { name: 'We hit a snag' })).toBeInTheDocument();
    expect(screen.queryByText('Loading page…')).not.toBeInTheDocument();
  });

  it('does not send caught exception contents to the production console', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container, appRootOptions);
    const errorConsole = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    try {
      await act(async () => {
        root.render(<AppErrorBoundary onReload={() => undefined}><BrokenSensitiveScreen /></AppErrorBoundary>);
      });
      expect(container.querySelector('[role="alert"]')).not.toBeNull();
      expect(errorConsole.mock.calls.flat().map(String).join(' ')).not.toContain('AUTH_TOKEN_SENTINEL');
    } finally {
      await act(async () => root.unmount());
      container.remove();
      errorConsole.mockRestore();
    }
  });
});
