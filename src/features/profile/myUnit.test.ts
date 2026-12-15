import { describe, expect, it } from 'vitest';
import {
  MY_MENU, normalizeSupportStatus, sortSupportQueue,
  summarizeMyActivity, summarizeMyAdminMetrics, validateSupportDraft,
} from './myUnit';

describe('MY menu structure', () => {
  it('groups MY into activity, settings, and help with stable anchors', () => {
    expect(MY_MENU.map((item) => item.key)).toEqual(['activity', 'settings', 'help']);
    expect(new Set(MY_MENU.map((item) => item.anchor)).size).toBe(3);
  });
});

describe('summarizeMyActivity', () => {
  it('keeps real counts and flags a quiet account', () => {
    const summary = summarizeMyActivity({
      postCount: 0, savedCount: 0, badgeCount: 0,
      followerCount: 0, followingCount: 0, blockedCount: 0,
    });
    expect(summary.quiet).toBe(true);
    expect(summary.partial).toBe(false);
  });

  it('never turns an unreadable count into a fake zero', () => {
    const summary = summarizeMyActivity({
      postCount: 3, savedCount: null, badgeCount: 1,
      followerCount: null, followingCount: 2, blockedCount: 0,
    });
    expect(summary.savedCount).toBeNull();
    expect(summary.followerCount).toBeNull();
    expect(summary.quiet).toBe(false);
    expect(summary.partial).toBe(true);
  });

  it('rejects negative and non-finite counts', () => {
    const summary = summarizeMyActivity({
      postCount: -1, savedCount: Number.NaN, badgeCount: 2.9,
      followerCount: 4, followingCount: 0, blockedCount: 0,
    });
    expect(summary.postCount).toBeNull();
    expect(summary.savedCount).toBeNull();
    expect(summary.badgeCount).toBe(2);
  });
});

describe('validateSupportDraft', () => {
  it('accepts a complete draft and trims it', () => {
    expect(validateSupportDraft({
      category: 'account', subject: '  Cannot sign in  ',
      body: '  The reset link never arrives.  ',
    })).toEqual({
      ok: true, category: 'account',
      subject: 'Cannot sign in', body: 'The reset link never arrives.',
    });
  });

  it('rejects unknown categories and short fields', () => {
    expect(validateSupportDraft({
      category: 'billing', subject: 'Hi there', body: 'Long enough body',
    })).toEqual({ ok: false, error: 'category' });
    expect(validateSupportDraft({
      category: 'other', subject: 'x', body: 'Long enough body',
    })).toEqual({ ok: false, error: 'subject' });
    expect(validateSupportDraft({
      category: 'other', subject: 'Hi there', body: 'no',
    })).toEqual({ ok: false, error: 'body' });
  });

  it('rejects overlong fields', () => {
    expect(validateSupportDraft({
      category: 'other', subject: 'a'.repeat(121), body: 'Long enough body',
    })).toEqual({ ok: false, error: 'subject' });
    expect(validateSupportDraft({
      category: 'other', subject: 'Hi there', body: 'a'.repeat(2001),
    })).toEqual({ ok: false, error: 'body' });
  });
});

describe('support queue ordering', () => {
  it('puts open first (oldest first), then reviewing, answered, closed', () => {
    const rows = [
      { id: 'closed', status: 'closed', createdAt: '2026-12-01T00:00:00Z' },
      { id: 'open-new', status: 'open', createdAt: '2026-12-10T00:00:00Z' },
      { id: 'answered', status: 'answered', createdAt: '2026-12-05T00:00:00Z' },
      { id: 'open-old', status: 'open', createdAt: '2026-12-02T00:00:00Z' },
      { id: 'reviewing', status: 'reviewing', createdAt: '2026-12-03T00:00:00Z' },
    ];
    expect(sortSupportQueue(rows).map((row) => row.id)).toEqual([
      'open-old', 'open-new', 'reviewing', 'answered', 'closed',
    ]);
    // Original order is untouched.
    expect(rows[0].id).toBe('closed');
  });

  it('normalizes unknown statuses to open', () => {
    expect(normalizeSupportStatus('weird')).toBe('open');
    expect(normalizeSupportStatus('answered')).toBe('answered');
  });
});

describe('summarizeMyAdminMetrics', () => {
  it('reads aggregate counts from the RPC payload', () => {
    expect(summarizeMyAdminMetrics({
      support_total: 12, support_open: 3, support_answered: 8,
      saved_posts: 40, blocks: 5,
    })).toEqual({
      supportTotal: 12, supportOpen: 3, supportAnswered: 8,
      savedPosts: 40, blocks: 5,
    });
  });

  it('keeps missing or malformed values preparing, not zero', () => {
    expect(summarizeMyAdminMetrics(null)).toEqual({
      supportTotal: null, supportOpen: null, supportAnswered: null,
      savedPosts: null, blocks: null,
    });
    const partial = summarizeMyAdminMetrics({ support_total: '12', blocks: -1 });
    expect(partial.supportTotal).toBeNull();
    expect(partial.blocks).toBeNull();
  });
});
