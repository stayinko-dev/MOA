import { describe, expect, it, beforeEach } from 'vitest';
import {
  assertNoPersonalData, assertWithinRateLimit, detectPersonalData, guardErrorCode,
} from './contentGuard';

describe('detectPersonalData', () => {
  it('flags Korean phone numbers with and without separators', () => {
    expect(detectPersonalData('연락주세요 010-1234-5678')).toContain('phone');
    expect(detectPersonalData('01012345678 로 문자')).toContain('phone');
  });

  it('flags emails', () => {
    expect(detectPersonalData('mail me at hello@example.com')).toContain('email');
  });

  it('flags bank-account-like digit runs', () => {
    expect(detectPersonalData('입금 110-234-567890')).toContain('account');
    expect(detectPersonalData('123456789012')).toContain('account');
  });

  it('allows ordinary numbers, dates and prices', () => {
    expect(detectPersonalData('Saturday 10:30, 8 people, 15000 won')).toEqual([]);
    expect(detectPersonalData('2026-12-14 모임, 3시간')).toEqual([]);
  });

  it('throws a stable code', () => {
    expect(() => assertNoPersonalData('010-1234-5678')).toThrow('personal-data');
    expect(() => assertNoPersonalData('see you Saturday')).not.toThrow();
  });
});

describe('assertWithinRateLimit', () => {
  beforeEach(() => localStorage.clear());

  it('allows up to the cap then blocks inside the window', () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) assertWithinRateLimit('post', now + i);
    expect(() => assertWithinRateLimit('post', now + 10)).toThrow('rate-limited');
  });

  it('forgets attempts outside the window', () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) assertWithinRateLimit('post', now + i);
    expect(() => assertWithinRateLimit('post', now + 11 * 60_000)).not.toThrow();
  });
});

describe('guardErrorCode', () => {
  it('maps DB trigger messages to client codes', () => {
    expect(guardErrorCode(new Error('rate limit exceeded'))).toBe('rate-limited');
    expect(guardErrorCode(new Error('duplicate report'))).toBe('duplicate-report');
    expect(guardErrorCode(new Error('member suspended'))).toBe('suspended');
    expect(guardErrorCode(new Error('boom'))).toBeNull();
  });
});
