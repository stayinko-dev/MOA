import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportDialog } from './ReportDialog';
import { submitReport } from './reportApi';

vi.mock('./reportApi', () => ({ submitReport: vi.fn() }));

describe('ReportDialog', () => {
  const client = {} as never;
  const targetId = '123e4567-e89b-12d3-a456-426614174000';
  const onClose = vi.fn();
  const onSubmitted = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(submitReport).mockResolvedValue(targetId);
  });

  it('submits the selected reason and closes after success', async () => {
    const user = userEvent.setup();
    render(<ReportDialog client={client} targetType="post" targetId={targetId} onClose={onClose} onSubmitted={onSubmitted} />);
    await user.selectOptions(screen.getByLabelText('Reason'), 'Harassment or bullying');
    await user.type(screen.getByLabelText('Details (optional)'), 'Repeated targeted insults.');
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(submitReport).toHaveBeenCalledWith(client, 'post', targetId, 'Harassment or bullying\n\nRepeated targeted insults.', expect.stringMatching(/^[0-9a-f-]{36}$/i)));
    expect(onSubmitted).toHaveBeenCalledOnce();
  });

  it('retries an uncertain report with the same request key and confirms once', async () => {
    const user = userEvent.setup();
    vi.mocked(submitReport)
      .mockRejectedValueOnce(new Error('network response was lost'))
      .mockResolvedValueOnce(targetId);
    render(<ReportDialog client={client} targetType="post" targetId={targetId} onClose={onClose} onSubmitted={onSubmitted} />);
    await user.type(screen.getByLabelText('Details (optional)'), 'A repeated scam link.');
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('network response was lost');

    await user.click(screen.getByRole('button', { name: 'Retry report' }));
    await waitFor(() => expect(submitReport).toHaveBeenCalledTimes(2));
    const firstRequest = vi.mocked(submitReport).mock.calls[0];
    const retryRequest = vi.mocked(submitReport).mock.calls[1];
    expect(firstRequest[4]).toMatch(/^[0-9a-f-]{36}$/i);
    expect(retryRequest).toEqual(firstRequest);
    expect(onSubmitted).toHaveBeenCalledOnce();
  });

  it('moves focus into the dialog and closes on Escape, restoring the previous focus', async () => {
    const trigger = document.createElement('button');
    trigger.textContent = 'Report post';
    document.body.append(trigger);
    trigger.focus();
    const { unmount } = render(<ReportDialog client={client} targetType="post" targetId={targetId} onClose={onClose} onSubmitted={onSubmitted} />);

    expect(screen.getByLabelText('Reason')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledOnce();

    unmount();
    expect(trigger).toHaveFocus();
    trigger.remove();
  });
});
