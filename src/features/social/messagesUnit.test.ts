import { describe, expect, it } from 'vitest';
import {
  countReadBy, filterConversations, findMessageMatches, pinnedMessages,
  quotePreview, stepMatch,
} from './messagesUnit';

describe('conversation search', () => {
  const conversations = [
    { title: '연남 독서', username: '', lastMessage: '토요일에 봐요' },
    { title: 'Doyun', username: 'doyoon_roast', lastMessage: 'Coffee?' },
  ];
  it('matches title, username, and last message case-insensitively', () => {
    expect(filterConversations(conversations, '독서')).toHaveLength(1);
    expect(filterConversations(conversations, 'DOYOON')).toHaveLength(1);
    expect(filterConversations(conversations, 'coffee')).toHaveLength(1);
    expect(filterConversations(conversations, '')).toHaveLength(2);
    expect(filterConversations(conversations, '없는것')).toHaveLength(0);
  });
});

describe('message search', () => {
  const messages = [
    { id: '1', body: '토요일 아침 러닝 어때요?', senderName: '민지' },
    { id: '2', body: '러닝 후 커피도 좋아요', senderName: 'Doyun' },
    { id: '3', body: '장소는 연남으로 해요', senderName: '민지' },
  ];
  it('requires every token and searches sender names', () => {
    expect(findMessageMatches(messages, '러닝')).toEqual(['1', '2']);
    expect(findMessageMatches(messages, '러닝 커피')).toEqual(['2']);
    expect(findMessageMatches(messages, '민지')).toEqual(['1', '3']);
    expect(findMessageMatches(messages, '  ')).toEqual([]);
  });
  it('steps through matches with wrap-around', () => {
    expect(stepMatch(['1', '2'], null, 1)).toBe('1');
    expect(stepMatch(['1', '2'], '2', 1)).toBe('1');
    expect(stepMatch(['1', '2'], '1', -1)).toBe('2');
    expect(stepMatch([], null, 1)).toBeNull();
  });
});

describe('pinned and quote helpers', () => {
  it('selects pinned messages only', () => {
    expect(pinnedMessages([
      { id: '1', pinned: true }, { id: '2', pinned: false },
    ]).map((m) => m.id)).toEqual(['1']);
  });
  it('flattens and truncates quote previews', () => {
    expect(quotePreview('짧은\n메시지')).toBe('짧은 메시지');
    const long = quotePreview('가'.repeat(120));
    expect(long.endsWith('…')).toBe(true);
    expect(long.length).toBeLessThanOrEqual(91);
  });
});

describe('read receipts', () => {
  it('counts only other participants who read up to the message', () => {
    const participants = [
      { userId: 'me', lastReadAt: '2026-12-15T10:00:00Z' },
      { userId: 'a', lastReadAt: '2026-12-15T09:00:00Z' },
      { userId: 'b', lastReadAt: null },
      { userId: 'c', lastReadAt: '2026-12-15T08:00:00Z' },
    ];
    expect(countReadBy('2026-12-15T08:30:00Z', participants, 'me')).toBe(1);
    expect(countReadBy('2026-12-15T07:30:00Z', participants, 'me')).toBe(2);
  });
});
