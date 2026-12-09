import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicProfilePage } from './PublicProfilePage';
import { loadMemberProfile, setMemberBlocked, setMemberFollow, type MemberProfileData } from './publicProfileApi';

vi.mock('./publicProfileApi', () => ({ loadMemberProfile: vi.fn(), setMemberBlocked: vi.fn(), setMemberFollow: vi.fn() }));

const member: MemberProfileData = {
  profile: { id: 'member-2', username: 'mina', display_name: 'Mina Park', avatar_path: null, bio: 'Weekend traveler and home cook.', city: 'Seoul', country_code: 'KR', interests: ['Travel', 'Cooking'] },
  avatarUrl: '',
  followStatus: null,
  posts: [],
};

describe('PublicProfilePage', () => {
  const client = {} as never;
  const props = { client, viewerId: 'viewer-1', memberId: 'member-2', onBack: vi.fn(), onGoHome: vi.fn(), onOpenCommunities: vi.fn(), onOpenExplore: vi.fn(), onOpenProfile: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadMemberProfile).mockResolvedValue(member);
    vi.mocked(setMemberBlocked).mockResolvedValue(undefined);
    vi.mocked(setMemberFollow).mockResolvedValue('active');
  });

  it('loads a member profile and follows that member', async () => {
    const user = userEvent.setup();
    render(<PublicProfilePage {...props} />);
    expect(await screen.findByRole('heading', { name: 'Mina Park' })).toBeInTheDocument();
    expect(screen.getByText('@mina')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Follow' }));
    await waitFor(() => expect(setMemberFollow).toHaveBeenCalledWith(client, 'viewer-1', 'member-2', true));
    expect(await screen.findByRole('button', { name: 'Following' })).toBeInTheDocument();
  });

  it('explains when privacy settings prevent profile access', async () => {
    vi.mocked(loadMemberProfile).mockResolvedValue(null);
    render(<PublicProfilePage {...props} />);
    expect(await screen.findByText('This profile is private or unavailable.')).toBeInTheDocument();
  });

  it('blocks and unblocks the member from their profile', async () => {
    const user = userEvent.setup();
    render(<PublicProfilePage {...props} />);
    await screen.findByRole('heading', { name: 'Mina Park' });
    await user.click(screen.getByRole('button', { name: 'Block @mina' }));
    await waitFor(() => expect(setMemberBlocked).toHaveBeenCalledWith(client, 'viewer-1', 'member-2', true));
    expect(await screen.findByRole('heading', { name: 'Member blocked' })).toBeInTheDocument();
    expect(screen.queryByText('Weekend traveler and home cook.')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Posts' })).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Unblock @mina' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unblock @mina' }));
    await waitFor(() => expect(setMemberBlocked).toHaveBeenLastCalledWith(client, 'viewer-1', 'member-2', false));
    expect(await screen.findByRole('button', { name: 'Block @mina' })).toBeInTheDocument();
  });
});
