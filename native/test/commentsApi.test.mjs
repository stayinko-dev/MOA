import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommentPayload } from '../lib/commentValidation.ts';

test('comments use the signed-in author id and trim the message', () => {
  assert.deepEqual(buildCommentPayload('signed-in-user', 'post-123', '  Nice!  '), { user_id: 'signed-in-user', post_id: 'post-123', body: 'Nice!' });
});
test('rejects empty and overlong comments', () => {
  assert.throws(() => buildCommentPayload('u', 'p', '  '), /comment first/);
  assert.throws(() => buildCommentPayload('u', 'p', 'x'.repeat(2001)), /2,000/);
});
