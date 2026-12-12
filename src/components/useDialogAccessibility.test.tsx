import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useDialogAccessibility } from './useDialogAccessibility';

function DialogHarness({ onClose, busy = false }: { onClose: () => void; busy?: boolean }) {
  const ref = useDialogAccessibility<HTMLElement>(onClose, busy);
  return <section ref={ref} role="dialog" aria-modal="true" aria-label="Test dialog" tabIndex={-1}>
    <button type="button">First</button><button type="button">Last</button>
  </section>;
}

describe('useDialogAccessibility', () => {
  it('keeps forward and reverse Tab navigation inside the dialog', async () => {
    const user = userEvent.setup();
    render(<DialogHarness onClose={vi.fn()} />);
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });

    expect(first).toHaveFocus();
    await user.tab();
    expect(last).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it('does not dismiss the dialog with Escape while an operation is active', async () => {
    const onClose = vi.fn();
    render(<DialogHarness onClose={onClose} busy />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
});
