/**
 * Messages unit pure helpers: conversation/message search, pinned
 * selection, quote previews, and read-receipt counts. Kept free of
 * Supabase so the behaviour is unit-testable and identical before and
 * after the messages migration is applied.
 */

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function matchesSearch(query: string, ...fields: (string | null | undefined)[]): boolean {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  const tokens = needle.split(' ');
  const haystack = normalizeSearchText(fields.filter(Boolean).join(' '));
  return tokens.every((token) => haystack.includes(token));
}

export type SearchableConversation = {
  title: string;
  username?: string;
  lastMessage?: string;
};

export function filterConversations<T extends SearchableConversation>(
  conversations: T[], query: string,
): T[] {
  if (!normalizeSearchText(query)) return conversations;
  return conversations.filter((conversation) => matchesSearch(
    query, conversation.title, conversation.username, conversation.lastMessage,
  ));
}

export type SearchableMessage = { id: string; body: string; senderName?: string };

/** Ids of messages matching every search token, in thread order. */
export function findMessageMatches<T extends SearchableMessage>(
  messages: T[], query: string,
): string[] {
  if (!normalizeSearchText(query)) return [];
  return messages
    .filter((message) => matchesSearch(query, message.body, message.senderName))
    .map((message) => message.id);
}

/** Next match id when stepping through search results, wrapping around. */
export function stepMatch(
  matchIds: string[], currentId: string | null, direction: 1 | -1,
): string | null {
  if (matchIds.length === 0) return null;
  const index = currentId ? matchIds.indexOf(currentId) : -1;
  if (index === -1) return direction === 1 ? matchIds[0] : matchIds[matchIds.length - 1];
  return matchIds[(index + direction + matchIds.length) % matchIds.length];
}

export function pinnedMessages<T extends { pinned: boolean }>(messages: T[]): T[] {
  return messages.filter((message) => message.pinned);
}

/** One-line quote preview for a reply, truncated without splitting words badly. */
export function quotePreview(body: string, maxLength = 90): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= maxLength) return flat;
  const cut = flat.slice(0, maxLength);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * How many other participants have read up to a message timestamp.
 * Read receipts stay honest: a participant with no last_read_at has
 * read nothing, and my own row never counts.
 */
export function countReadBy(
  createdAt: string,
  participants: { userId: string; lastReadAt: string | null }[],
  myUserId: string | null,
): number {
  return participants.filter((participant) => (
    participant.userId !== myUserId
    && !!participant.lastReadAt
    && createdAt <= participant.lastReadAt
  )).length;
}
