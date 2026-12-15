import { describe, expect, it } from 'vitest';
import { urlBase64ToUint8Array, vapidPublicKey } from './pushApi';

describe('vapidPublicKey', () => {
  it('is null when unset or blank (preparing fallback)', () => {
    expect(vapidPublicKey({})).toBeNull();
    expect(vapidPublicKey({ VITE_VAPID_PUBLIC_KEY: '  ' })).toBeNull();
  });
  it('returns the trimmed key when configured', () => {
    expect(vapidPublicKey({ VITE_VAPID_PUBLIC_KEY: ' abc ' })).toBe('abc');
  });
});

describe('urlBase64ToUint8Array', () => {
  it('decodes base64url without padding', () => {
    // "hello" in base64url is aGVsbG8
    expect([...urlBase64ToUint8Array('aGVsbG8')]).toEqual([104, 101, 108, 108, 111]);
  });
  it('handles url-safe characters', () => {
    expect([...urlBase64ToUint8Array('-_8')]).toEqual([251, 255]);
  });
});
