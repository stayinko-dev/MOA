export type PostVisibility = 'public' | 'followers';
export function buildPostPayload(userId: string, body: string, visibility: PostVisibility, language: 'en' | 'ko' = 'en') {
  const normalized = body.trim();
  if (!normalized) throw new Error('Write something before posting.');
  if (normalized.length > 500) throw new Error('Posts can be up to 500 characters.');
  return { user_id: userId, body: normalized, visibility, language };
}
