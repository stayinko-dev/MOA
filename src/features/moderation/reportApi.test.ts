import { describe, expect, it, vi } from 'vitest';
import { submitReport } from './reportApi';

describe('submitReport', () => {
  const targetId = '123e4567-e89b-12d3-a456-426614174000';

  it('stores a report through the server snapshot RPC', async () => {
    const requestId = '8a9f0c25-7850-4e76-8974-5a9bde3006b8';
    const rpc = vi.fn().mockResolvedValue({ data: targetId, error: null });
    const client = { rpc } as never;
    const reportId = await submitReport(client, 'post', targetId, '  Spam and misleading links  ', requestId);
    expect(rpc).toHaveBeenCalledWith('submit_moa_report', { requested_type: 'post', requested_id: targetId, report_reason: 'Spam and misleading links', request_key: requestId });
    expect(reportId).toBe(targetId);
  });

  it('rejects an invalid report before making a server request', async () => {
    const rpc = vi.fn();
    await expect(submitReport({ rpc } as never, 'post', targetId, ' ')).rejects.toThrow('Add a reason');
    expect(rpc).not.toHaveBeenCalled();
  });
});
