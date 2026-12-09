import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChallengesPage } from './ChallengesPage';

describe('ChallengesPage', () => {
  it('opens the create form and submits a challenge to the server', async () => {
    const rpc = vi.fn(async (name: string) => {
      if (name === 'list_challenge_cards') return { data: [], error: null };
      if (name === 'create_challenge') return { data: 'challenge-1', error: null };
      return { data: null, error: null };
    });
    const client = { rpc } as never;
    render(<ChallengesPage client={client} userId="member-1" onBack={vi.fn()} onGoHome={vi.fn()} onOpenCommunities={vi.fn()} onOpenExplore={vi.fn()} onOpenProfile={vi.fn()} />);

    fireEvent.click(await screen.findByRole('button', { name: '＋ Create' }));
    fireEvent.change(screen.getByLabelText('Challenge name'), { target: { value: 'Morning walks' } });
    fireEvent.change(screen.getByLabelText('Daily goal'), { target: { value: 'Walk for 10 minutes' } });
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '2026-12-12' } });
    fireEvent.change(screen.getByLabelText('Days to complete'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create challenge' }));

    await waitFor(() => expect(rpc).toHaveBeenCalledWith('create_challenge', expect.objectContaining({ target_title: 'Morning walks', target_daily_goal: 'Walk for 10 minutes' })));
    expect(await screen.findByRole('heading', { name: 'Your next small win starts here.' })).toBeTruthy();
  });
});

