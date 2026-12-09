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
    await waitFor(() => expect(submitReport).toHaveBeenCalledWith(client, 'post', targetId, 'Harassment or bullying\n\nRepeated targeted insults.'));
    expect(onSubmitted).toHaveBeenCalledOnce();
  });
});
