import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSupabaseClient } from '../../lib/supabase/client';
import { loadBlockedMembers } from './blockedMembersApi';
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
});
