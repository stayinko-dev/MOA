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

describe('ProfileSettings avatar save recovery', () => {
  const profile = {
    id: 'viewer-1', username: 'moa_member', display_name: 'MOA Member', avatar_path: null,
    bio: '', country_code: null, city: null, language: 'en', interests: [], visibility: 'public',
  };

  it('keeps and reuses an uploaded avatar after an ambiguous profile-save failure', async () => {
    const user = userEvent.setup();
    const profileQuery: Record<string, any> = {};
    profileQuery.select = vi.fn(() => profileQuery);
    profileQuery.eq = vi.fn(() => profileQuery);
    profileQuery.neq = vi.fn(() => profileQuery);
    profileQuery.limit = vi.fn().mockResolvedValue({ data: [], error: null });
    profileQuery.update = vi.fn(() => profileQuery);
    profileQuery.maybeSingle = vi.fn()
      .mockResolvedValueOnce({ data: profile, error: null })
      .mockRejectedValueOnce(new Error('Network response was lost'))
      .mockResolvedValueOnce({ data: { ...profile, avatar_path: 'viewer-1/avatars/retry.jpg' }, error: null });
    const upload = vi.fn().mockResolvedValue({ error: null });
    const remove = vi.fn().mockResolvedValue({ error: null });
    const createSignedUrl = vi.fn().mockRejectedValue(new Error('Signed URL refresh timed out'));
    const client = {
      from: vi.fn(() => profileQuery),
      storage: { from: vi.fn(() => ({ upload, remove, createSignedUrl })) },
    };
    vi.mocked(getSupabaseClient).mockReturnValue(client as never);
    vi.mocked(loadBlockedMembers).mockResolvedValue([]);
    render(<ProfileSettings userId="viewer-1" onBack={vi.fn()} />);

    const fileInput = await screen.findByLabelText('Choose photo') as HTMLInputElement;
    await user.upload(fileInput, new File(['avatar'], 'avatar.jpg', { type: 'image/jpeg' }));
    await user.click(screen.getByRole('button', { name: 'Save profile' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Network response was lost');
    expect(remove).not.toHaveBeenCalled();
    const firstUploadPath = upload.mock.calls[0][0];

    await user.click(screen.getByRole('button', { name: 'Save profile' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Profile saved to your account.');
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[1][0]).toBe(firstUploadPath);
    expect(upload.mock.calls[0][2]).toMatchObject({ upsert: true });
    expect(remove).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
