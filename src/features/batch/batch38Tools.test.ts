import { describe, expect, it } from 'vitest';
import {
  activeMentionQuery, applyMention, buildCollectionShare,
  filterMyCommentMentions, mentionCandidates, mentionsUsername,
  scheduledBucket, shiftedScheduledAt, sortScheduledPosts,
  summarizeBatch38AdminMetrics, summarizeDraft,
  type CommentMentionRow,
} from './batch38Tools';

const NOW = new Date('2026-12-16T12:00:00');

describe('scheduled and draft management', () => {
  it('buckets scheduled times by day', () => {
    expect(scheduledBucket('2026-12-16T11:00:00', NOW)).toBe('overdue');
    expect(scheduledBucket('2026-12-16T20:00:00', NOW)).toBe('today');
    expect(scheduledBucket('2026-12-17T09:00:00', NOW)).toBe('tomorrow');
    expect(scheduledBucket('2026-12-20T09:00:00', NOW)).toBe('week');
    expect(scheduledBucket('2027-01-20T09:00:00', NOW)).toBe('later');
    expect(scheduledBucket('junk', NOW)).toBe('overdue');
  });

  it('sorts scheduled posts soonest first, unreadable last', () => {
    const posts = [
      { id: 'b', body: '', scheduledAt: '2026-12-18T09:00:00' },
      { id: 'x', body: '', scheduledAt: null },
      { id: 'a', body: '', scheduledAt: '2026-12-17T09:00:00' },
    ];
    expect(sortScheduledPosts(posts).map((p) => p.id))
      .toEqual(['a', 'b', 'x']);
  });

  it('pushes back from the scheduled time, or from now when overdue', () => {
    expect(shiftedScheduledAt('2026-12-17T09:00:00', 1, NOW))
      .toBe(new Date('2026-12-17T10:00:00').toISOString());
    expect(shiftedScheduledAt('2026-12-15T09:00:00', 24, NOW))
      .toBe(new Date('2026-12-17T12:00:00').toISOString());
    // Beyond the 75-day compose cap is refused.
    expect(shiftedScheduledAt('2027-03-01T09:00:00', 24, NOW)).toBeNull();
  });

  it('summarizes what the draft holds', () => {
    expect(summarizeDraft({
      body: ' hello ', topics: ['Books'], locationTag: '',
      scheduledLocal: '2026-12-20T09:00',
    })).toEqual({
      chars: 5, topicCount: 1, hasLocation: false,
      hasSchedule: true, meaningful: true,
    });
    expect(summarizeDraft({
      body: '  ', topics: [], locationTag: '', scheduledLocal: '',
    }).meaningful).toBe(false);
  });
});

describe('comment mentions', () => {
  it('finds the active @partial only at the end', () => {
    expect(activeMentionQuery('hi @mi')).toBe('mi');
    expect(activeMentionQuery('hi @')).toBe('');
    expect(activeMentionQuery('@mina_runs hello')).toBeNull();
    expect(activeMentionQuery('mail a@b')).toBeNull();
    expect(activeMentionQuery('no mention')).toBeNull();
  });

  it('applies a chosen mention', () => {
    expect(applyMention('hi @mi', 'mina_runs')).toBe('hi @mina_runs ');
    expect(applyMention('hi there', 'mina_runs')).toBe('hi there');
  });

  it('suggests thread people, unique and never myself', () => {
    const people = [
      { username: 'mina_runs', displayName: 'Mina' },
      { username: 'Mina_Runs', displayName: 'Mina again' },
      { username: 'jae_cooks', displayName: 'Jae' },
      { username: 'me_here', displayName: 'Me' },
      { username: 'admin_mina', displayName: 'Admin' },
    ];
    expect(mentionCandidates(people, 'mina', 'me_here')
      .map((p) => p.username)).toEqual(['mina_runs', 'admin_mina']);
    expect(mentionCandidates(people, '', 'me_here')
      .map((p) => p.username))
      .toEqual(['mina_runs', 'jae_cooks', 'admin_mina']);
  });

  it('matches exact usernames, not prefixes or emails', () => {
    expect(mentionsUsername('hi @mina_runs!', 'mina_runs')).toBe(true);
    expect(mentionsUsername('hi @mina_runs!', 'mina')).toBe(false);
    expect(mentionsUsername('mail a@mina_runs.com', 'mina_runs'))
      .toBe(false);
  });

  it('filters the derived mention inbox', () => {
    const row = (partial: Partial<CommentMentionRow>): CommentMentionRow => ({
      id: 'c1', postId: 'p1', authorId: 'u2', displayName: 'Jae',
      username: 'jae_cooks', body: 'hi @me_here',
      createdAt: '2026-12-16T10:00:00Z', ...partial,
    });
    const rows = [
      row({ id: 'old', createdAt: '2026-12-15T10:00:00Z' }),
      row({ id: 'new', createdAt: '2026-12-16T11:00:00Z' }),
      row({ id: 'mine', authorId: 'u1' }),
      row({ id: 'blocked', authorId: 'u3' }),
      row({ id: 'partial', body: 'hi @me_here2' }),
      row({ id: 'none', body: 'hello' }),
    ];
    expect(filterMyCommentMentions(rows, 'me_here', 'u1', new Set(['u3']))
      .map((r) => r.id)).toEqual(['new', 'old']);
  });
});

describe('saved collection sharing', () => {
  it('shares public posts only and counts what was left out', () => {
    const share = buildCollectionShare({
      collectionName: 'Weekend',
      posts: [
        { body: 'First  post', username: 'mina_runs', visibility: 'public', sample: false },
        { body: 'Secret', username: 'jae_cooks', visibility: 'followers', sample: false },
        { body: 'Sample', username: 'sora', visibility: 'public', sample: true },
        { body: 'Second', username: 'sora_shoots', visibility: 'public', sample: false },
      ],
      headerTemplate: 'MOAFANS collection "{name}" ({count})',
      lineTemplate: '{index}. {excerpt} — @{username}',
      excludedTemplate: '{count} more stay private.',
    });
    expect(share.included).toBe(2);
    expect(share.excluded).toBe(2);
    expect(share.overflow).toBe(0);
    expect(share.text).toContain('MOAFANS collection "Weekend" (2)');
    expect(share.text).toContain('1. First post — @mina_runs');
    expect(share.text).not.toContain('Secret');
    expect(share.text).toContain('2 more stay private.');
  });

  it('caps the list and reports overflow', () => {
    const posts = Array.from({ length: 12 }, (_, i) => ({
      body: `Post ${i}`, username: 'mina_runs',
      visibility: 'public' as const, sample: false,
    }));
    const share = buildCollectionShare({
      collectionName: 'Big', posts,
      headerTemplate: '{name} {count}',
      lineTemplate: '{index}. {excerpt}',
      excludedTemplate: '+{count}',
    });
    expect(share.included).toBe(10);
    expect(share.overflow).toBe(2);
    expect(share.text).toContain('+2');
  });
});

describe('batch38 admin metrics', () => {
  it('aggregates scheduled, mention, and saved counts', () => {
    const metrics = summarizeBatch38AdminMetrics({
      scheduled: [
        { authorId: 'u1', scheduledAt: '2026-12-20T09:00:00' },
        { authorId: 'u1', scheduledAt: '2026-12-15T09:00:00' },
        { authorId: 'u2', scheduledAt: '2026-12-21T09:00:00' },
      ],
      comments: [
        { authorId: 'u2', body: 'hi @mina_runs and @jae_cooks', createdAt: '2026-12-16T10:00:00' },
        { authorId: 'u3', body: 'thanks @mina_runs', createdAt: '2026-12-10T10:00:00' },
        { authorId: 'u3', body: 'no mention', createdAt: '2026-12-10T10:00:00' },
        { authorId: 'u4', body: 'old @mina_runs', createdAt: '2026-08-01T10:00:00' },
      ],
      saved: [
        { userId: 'u1', createdAt: '2026-12-16T10:00:00', visibility: 'public' },
        { userId: 'u1', createdAt: '2026-12-15T10:00:00', visibility: 'followers' },
        { userId: 'u2', createdAt: '2026-08-01T10:00:00', visibility: 'public' },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      scheduledUpcoming: 2,
      scheduledOverdue: 1,
      scheduledAuthors: 2,
      commentMentions90d: 2,
      commentMentionAuthors90d: 2,
      commentMentionedMembers90d: 2,
      savedRows90d: 2,
      savedMembers90d: 1,
      savedPublicRows: 2,
    });
  });

  it('keeps unreadable inputs null instead of fake zero', () => {
    const metrics = summarizeBatch38AdminMetrics({
      scheduled: null, comments: null, saved: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
