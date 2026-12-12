import { describe, expect, it, vi } from 'vitest';
import { loadAdminOverview, loadManagedPosts, loadModerationAudit, updateReportStatus } from './moderationApi';

describe('moderation audit API', () => {
  it('updates report status through the audited server function', async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    await updateReportStatus({ rpc } as never, 'report-1', 'resolved');
    expect(rpc).toHaveBeenCalledWith('update_moa_report_status', { requested_report: 'report-1', requested_status: 'resolved' });
  });

  it('loads the newest admin audit events first', async () => {
    const data = [{ id: 'audit-1', actor_id: 'admin-1', action: 'report_status_updated', report_id: 'report-1', previous_status: 'open', new_status: 'resolved', created_at: '2026-12-09T10:00:00Z' }];
    const limit = vi.fn(async () => ({ data, error: null }));
    const order = vi.fn(() => ({ limit }));
    const select = vi.fn(() => ({ order }));
    const from = vi.fn(() => ({ select }));
    await expect(loadModerationAudit({ from } as never)).resolves.toEqual(data);
    expect(from).toHaveBeenCalledWith('admin_audit_logs');
    expect(order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(limit).toHaveBeenCalledWith(100);
  });
});

describe('admin post management API', () => {
  it('requests server-sorted post counts and signs the original media for preview', async () => {
    const rpc = vi.fn(async () => ({ data: [{ id: 'post-1', user_id: 'member-1', body: 'Original caption', visibility: 'public', moderation_status: 'hidden', created_at: '2026-12-09T10:00:00Z', author: 'moa_member', media: [{ storage_path: 'member-1/posts/photo.webp', media_type: 'image' }], likes: 17, comments: 5, views: 96 }], error: null }));
    const createSignedUrl = vi.fn(async () => ({ data: { signedUrl: 'https://signed.example/photo.webp' }, error: null }));
    const from = vi.fn(() => ({ createSignedUrl }));
    const storage = { from };
    const client = { rpc, storage } as never;
    await expect(loadManagedPosts(client, 'hidden', 'views')).resolves.toEqual([{
      id: 'post-1', user_id: 'member-1', body: 'Original caption', visibility: 'public', moderation_status: 'hidden', created_at: '2026-12-09T10:00:00Z', author: 'moa_member',
      media: [{ url: 'https://signed.example/photo.webp', media_type: 'image', name: 'photo.webp' }], likes: 17, comments: 5, views: 96,
    }]);
    expect(rpc).toHaveBeenCalledWith('load_moa_admin_posts', { requested_filter: 'hidden', requested_sort: 'views', requested_limit: 100, requested_offset: 0 });
    expect(from).toHaveBeenCalledWith('moa-media');
    expect(createSignedUrl).toHaveBeenCalledWith('member-1/posts/photo.webp', 900);
  });
});

describe('admin overview API', () => {
  it('loads operational counts from the protected admin function', async () => {
    const data = { members: 42, posts: 318, openReports: 3, hiddenPosts: 5, updatedAt: '2026-12-10T10:00:00Z' };
    const invoke = vi.fn(async () => ({ data, error: null }));
    await expect(loadAdminOverview({ functions: { invoke } } as never)).resolves.toEqual(data);
    expect(invoke).toHaveBeenCalledWith('manage-member', { body: { operation: 'overview' } });
  });
});

