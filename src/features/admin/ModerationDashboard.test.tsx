import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModerationDashboard } from './ModerationDashboard';
import { loadModerationAudit, loadModerationReports, updateReportStatus, type ModerationReport } from './moderationApi';

vi.mock('./moderationApi', () => ({ loadModerationAudit: vi.fn(), loadModerationReports: vi.fn(), updateReportStatus: vi.fn() }));

const reports: ModerationReport[] = [{
  id: 'report-1', reporter_id: 'reporter-1', target_type: 'post', target_id: 'post-1', reason: 'Spam', status: 'open', created_at: '2026-12-09T10:00:00Z',
  content_snapshot: { post: { body: 'Original post: fake passport service', user_id: 'author-1' }, media: [{ storage_path: 'author-1/posts/p1/photo.webp', media_type: 'image' }] },
  media: [{ url: 'https://signed.example/photo.webp', media_type: 'image', name: 'photo.webp' }],
}];

describe('ModerationDashboard', () => {
  const client = {} as never;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadModerationReports).mockResolvedValue(reports);
    vi.mocked(loadModerationAudit).mockResolvedValue([]);
    vi.mocked(updateReportStatus).mockResolvedValue();
  });

  it('opens a report and shows its original text and media preview', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} onOpenLegacy={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: /Spam.*post/i }));
    expect(screen.getByText('Original post: fake passport service')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Reported original media' })).toHaveAttribute('src', 'https://signed.example/photo.webp');
  });

  it('keeps the report record and changes only its review status', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} onOpenLegacy={vi.fn()} />);
    await user.click(await screen.findByRole('button', { name: /Spam.*post/i }));
    await user.click(screen.getByRole('button', { name: 'Resolve report' }));
    await waitFor(() => expect(updateReportStatus).toHaveBeenCalledWith(client, 'report-1', 'resolved'));
    expect(await screen.findByRole('status')).toHaveTextContent(/original content is preserved/i);
  });

  it('retains reviewable reports when the reporter account has been deleted', async () => {
    vi.mocked(loadModerationReports).mockResolvedValue([{ ...reports[0], id: 'report-2', reporter_id: null }]);
    render(<ModerationDashboard client={client} onOpenLegacy={vi.fn()} />);
    expect(await screen.findAllByText(/Deleted member/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Spam.*post/i })).toBeInTheDocument();
  });

  it('shows the persistent administrator review history', async () => {
    vi.mocked(loadModerationAudit).mockResolvedValue([{
      id: 'audit-1', actor_id: 'admin-1', action: 'report_status_updated', report_id: 'report-1', previous_status: 'open', new_status: 'resolved', created_at: '2026-12-09T10:05:00Z',
    }]);
    render(<ModerationDashboard client={client} onOpenLegacy={vi.fn()} />);
    const history = await screen.findByRole('region', { name: 'Admin audit log' });
    expect(history).toHaveTextContent('Report status changed from open to resolved');
    expect(history).toHaveTextContent('Admin admin-1');
  });
});
