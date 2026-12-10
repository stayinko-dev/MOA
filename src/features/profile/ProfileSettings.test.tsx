import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSupabaseClient } from '../../lib/supabase/client';
import { loadBlockedMembers, unblockMember } from './blockedMembersApi';
import { ProfileSettings } from './ProfileSettings';

vi.mock('../../lib/supabase/client', () => ({ getSupabaseClient: vi.fn() }));
vi.mock('./blockedMembersApi', () => ({ loadBlockedMembers: vi.fn(), unblockMember: vi.fn() }));
vi.mock('./accountApi', () => ({ deleteAccount: vi.fn(), exportAccountData: vi.fn() }));

describe('ProfileSettings blocked members', () => {
  const profile = {
    id: 'viewer-1', username: 'moa_member', display_name: 'MOA Member', avatar_path: null,
    bio: '', country_code: null, city: null, language: 'en', interests: [], visibility: 'public',
  };
  const profileQuery = {
    select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(),
  };
  const client = { from: vi.fn(), rpc: vi.fn(), storage: { from: vi.fn() } };

  beforeEach(() => {
    vi.clearAllMocks();
    profileQuery.select.mockReturnValue(profileQuery);
    profileQuery.eq.mockReturnValue(profileQuery);
    profileQuery.maybeSingle.mockResolvedValue({ data: profile, error: null });
    client.from.mockReturnValue(profileQuery);
    vi.mocked(getSupabaseClient).mockReturnValue(client as never);
    vi.mocked(loadBlockedMembers).mockRejectedValueOnce(new Error('Temporary network error')).mockResolvedValueOnce([]);
    vi.mocked(unblockMember).mockResolvedValue(undefined);
  });

  it('retries the blocked-member lookup without losing profile edits', async () => {
    const user = userEvent.setup();
    render(<ProfileSettings userId="viewer-1" onBack={vi.fn()} />);
    const bio = await screen.findByPlaceholderText('A little about what you love');
    await user.clear(bio);
    await user.type(bio, 'A saved draft bio');

    expect(await screen.findByText(/Blocked list unavailable: Temporary network error/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry blocked members' }));

    await waitFor(() => expect(loadBlockedMembers).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No blocked members.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('A little about what you love')).toHaveValue('A saved draft bio');
  });

  it('retries a failed unblock mutation instead of only reloading the list', async () => {
    const user = userEvent.setup();
    const blocked = { blocked_id: 'member-2', username: 'blocked_member', display_name: 'Blocked Member' };
    vi.mocked(loadBlockedMembers).mockReset().mockResolvedValue([blocked]);
    vi.mocked(unblockMember)
      .mockReset()
      .mockRejectedValueOnce(new Error('Temporary network error'))
      .mockResolvedValueOnce(undefined);
    render(<ProfileSettings userId="viewer-1" onBack={vi.fn()} />);

    const memberRow = (await screen.findByText('@blocked_member')).closest('.profile-blocked-row');
    expect(memberRow).not.toBeNull();
    await user.click(within(memberRow as HTMLElement).getByRole('button', { name: 'Unblock' }));
    expect(await screen.findByText(/Could not unblock @blocked_member: Temporary network error/)).toBeInTheDocument();
    await user.click(within(memberRow as HTMLElement).getByRole('button', { name: 'Retry unblock' }));

    await waitFor(() => expect(unblockMember).toHaveBeenCalledTimes(2));
    expect(loadBlockedMembers).toHaveBeenCalledOnce();
    expect(screen.queryByText('@blocked_member')).not.toBeInTheDocument();
  });
});
