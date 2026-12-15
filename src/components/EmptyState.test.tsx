import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('offers the next action instead of dead-ending', async () => {
    const onAction = vi.fn();
    const onSecondary = vi.fn();
    render(
      <EmptyState
        title="No groups here yet"
        body="Start the first group."
        actionLabel="Create a group"
        onAction={onAction}
        secondaryLabel="Explore meetups"
        onSecondary={onSecondary}
      />,
    );
    expect(screen.getByRole('heading', { name: 'No groups here yet' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create a group' }));
    await userEvent.click(screen.getByRole('button', { name: 'Explore meetups' }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  it('matches the surrounding heading level when asked', () => {
    render(<EmptyState title="Nothing here" headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Nothing here' }))
      .toBeInTheDocument();
  });

  it('renders without actions when none are given', () => {
    render(<EmptyState title="Nothing here" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
