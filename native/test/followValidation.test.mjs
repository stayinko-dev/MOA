import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFollowPayload } from '../lib/followValidation.ts';

test('follow rows are owned by the active member', () => {
  assert.deepEqual(buildFollowPayload('signed-in-id', 'creator-id'), { follower_id: 'signed-in-id', followed_id: 'creator-id' });
});
test('prevents following the same account', () => {
  assert.throws(() => buildFollowPayload('same-id', 'same-id'), /own account/);
});
