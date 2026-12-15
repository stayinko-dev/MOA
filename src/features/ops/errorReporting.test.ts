import { describe, expect, it } from 'vitest';
import { buildPayload, scrubPersonalData } from './errorReporting';

describe('scrubPersonalData', () => {
  it('removes emails, tokens, phone-like numbers and URL queries', () => {
    const scrubbed = scrubPersonalData(
      'fail for user@example.com at https://x.test/cb?token=abc123 call 010-1234-5678 key sb_publishable_abcdef123456',
    );
    expect(scrubbed).not.toContain('user@example.com');
    expect(scrubbed).not.toContain('token=abc123');
    expect(scrubbed).not.toContain('010-1234-5678');
    expect(scrubbed).not.toContain('sb_publishable');
  });
});

describe('buildPayload', () => {
  it('keeps only the route path and caps lengths', () => {
    const payload = buildPayload(
      'render', new Error('boom'), '/MOA/?invite=SECRET#top', 'ua'.repeat(400),
    );
    expect(payload.route).toBe('/MOA/');
    expect(payload.message).toBe('boom');
    expect(payload.user_agent.length).toBeLessThanOrEqual(300);
    expect(payload.app_version).toBeTruthy();
  });

  it('handles non-Error rejection reasons', () => {
    expect(buildPayload('unhandledrejection', 'nope', '/', '').message).toBe('nope');
  });
});
