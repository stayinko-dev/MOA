import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPostPayload } from '../lib/postValidation.ts';

test('post author id comes from the authenticated account and trims content', () => {
  assert.deepEqual(buildPostPayload('auth-user-id', '  Hello MOAFANS  ', 'public'), {
    user_id: 'auth-user-id', body: 'Hello MOAFANS', visibility: 'public', language: 'en',
  });
});

test('rejects empty and overlong posts', () => {
  assert.throws(() => buildPostPayload('user', '  ', 'public'), /Write something/);
  assert.throws(() => buildPostPayload('user', 'x'.repeat(501), 'public'), /500 characters/);
});
