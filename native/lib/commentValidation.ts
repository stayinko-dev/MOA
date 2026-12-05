export function buildCommentPayload(userId: string, postId: string, body: string) {
  const normalized = body.trim();
  if (!normalized) throw new Error('Write a comment first.');
  if (normalized.length > 2000) throw new Error('Comments can be up to 2,000 characters.');
  return { user_id: userId, post_id: postId, body: normalized };
}
