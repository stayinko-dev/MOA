const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const invitePattern = /^[a-f0-9]{64}$/;

export function getSafeDeepLinkParams(search: string): URLSearchParams {
  const incoming = new URLSearchParams(search);
  const safe = new URLSearchParams();
  for (const key of ['post', 'member'] as const) {
    const value = incoming.get(key);
    if (value && uuidPattern.test(value)) safe.set(key, value);
  }
  const invite = incoming.get('invite');
  if (invite && invitePattern.test(invite)) safe.set('invite', invite);
  if (incoming.get('auth') === 'recovery') safe.set('auth', 'recovery');
  return safe;
}

export function buildMemberShareUrl(memberId: string, origin = window.location.origin): string {
  if (!uuidPattern.test(memberId)) throw new Error('This profile link is not valid.');
  const url = new URL(import.meta.env.BASE_URL || '/', origin);
  url.searchParams.set('member', memberId);
  return url.toString();
}

