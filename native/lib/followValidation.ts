export function buildFollowPayload(followerId: string, followedId: string) {
  if (!followerId || !followedId) throw new Error('Both account IDs are required.');
  if (followerId === followedId) throw new Error('You cannot follow your own account.');
  return { follower_id: followerId, followed_id: followedId };
}
