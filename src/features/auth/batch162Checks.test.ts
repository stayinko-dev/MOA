import { describe, expect, it } from 'vitest';
import { isWeakPasswordMix, localizeAuthError, loginCooldownSeconds } from './AuthScreen';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';

// Batch 162: user variable checklist (signup/session/profile/notifications).
// Server-policy items (link expiry, old reset link invalidation) are
// covered by guidance copy + resend paths, asserted here as copy presence.
describe('batch162 variable checks', () => {
  it('rejects short, numeric-only, and letters-only passwords', () => {
    expect(isWeakPasswordMix('abc123')).toBe(true);
    expect(isWeakPasswordMix('12345678')).toBe(true);
    expect(isWeakPasswordMix('abcdefgh')).toBe(true);
    expect(isWeakPasswordMix('abcd1234')).toBe(false);
  });
  it('pauses sign-in after repeated failures', () => {
    expect(loginCooldownSeconds(4)).toBe(0);
    expect(loginCooldownSeconds(5)).toBe(30);
  });
  it('localizes already-registered, unconfirmed, expired, rate-limit errors', () => {
    const t = en.auth;
    expect(localizeAuthError('User already registered', t)).toBe(t.errorAlreadyRegistered);
    expect(localizeAuthError('Email not confirmed', t)).toBe(t.errorEmailNotConfirmed);
    expect(localizeAuthError('otp_expired', t)).toBe(t.errorLinkExpired);
    expect(localizeAuthError('over_request_rate_limit', t)).toBe(t.errorRateLimit);
  });
  it('has EN/KO guidance for resend, cooldown, old-link, photo, save-network', () => {
    for (const copy of [en, ko]) {
      expect(copy.auth.resendConfirmation.length).toBeGreaterThan(0);
      expect(copy.auth.loginCooldown).toContain('{seconds}');
      expect(copy.auth.resetOldLinkHint.length).toBeGreaterThan(0);
      expect(copy.profile.photoNotImage.length).toBeGreaterThan(0);
      expect(copy.profile.saveNetworkError.length).toBeGreaterThan(0);
    }
  });
});
