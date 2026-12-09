import { describe, expect, it, vi } from 'vitest';
import { loadModerationAudit, updateReportStatus } from './moderationApi';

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
