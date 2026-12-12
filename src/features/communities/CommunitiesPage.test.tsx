import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommunitiesPage } from './CommunitiesPage';
import { createCommunity, createCommunityInvite, joinCommunity, leaveCommunity, loadCommunities, redeemCommunityInvite, resolveCommunityRequest, type Community } from './communitiesApi';

vi.mock('./communitiesApi', () => ({
  createCommunity: vi.fn(), createCommunityInvite: vi.fn(), joinCommunity: vi.fn(), leaveCommunity: vi.fn(), loadCommunities: vi.fn(), redeemCommunityInvite: vi.fn(), resolveCommunityRequest: vi.fn(),
}));

const community: Community = {
  id: 'community-1', created_by: 'host-1', name: 'Weekend Seoul Walks', description: 'Easy walks and cafe stops around Seoul.',
  topic: 'Travel', cover_path: null, cover_url: '', visibility: 'public', join_policy: 'approval', created_at: '2026-12-01T00:00:00.000Z',
  creator_name: 'Mina Park', membership: null,
  pending_requests: [],
};

describe('CommunitiesPage', () => {
  const client = {} as never;
  const props = { client, userId: 'user-1', onBack: vi.fn(), onOpenExplore: vi.fn(), onOpenProfile: vi.fn(), onOpenRoom: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadCommunities).mockImplementation(async (_client, _userId, term = '', selectedTopic = 'All') =>
      (!term || `${community.name} ${community.description} ${community.topic}`.toLowerCase().includes(term.toLowerCase())) &&
      (selectedTopic === 'All' || selectedTopic === community.topic) ? [community] : []);
    vi.mocked(joinCommunity).mockResolvedValue('pending');
    vi.mocked(leaveCommunity).mockResolvedValue();
    vi.mocked(createCommunity).mockResolvedValue('community-2');
    vi.mocked(createCommunityInvite).mockResolvedValue('a'.repeat(64));
    vi.mocked(redeemCommunityInvite).mockResolvedValue('community-1');
    vi.mocked(resolveCommunityRequest).mockResolvedValue();
  });

  it('loads public communities and sends an approval request when requested', async () => {
    const user = userEvent.setup();
    render(<CommunitiesPage {...props} />);

    expect(await screen.findByRole('heading', { name: 'Weekend Seoul Walks' })).toBeInTheDocument();
    expect(screen.getByText('Host approval')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Request to join' }));

    await waitFor(() => expect(joinCommunity).toHaveBeenCalledWith(client, 'community-1', 'user-1', 'approval'));
    expect(await screen.findByText('Request sent')).toBeInTheDocument();
  });

  it('retries a failed community join without duplicating membership', async () => {
    const user = userEvent.setup();
    vi.mocked(joinCommunity)
      .mockRejectedValueOnce(Object.assign(new Error('network unavailable'), { code: 'FETCH_ERROR' }))
      .mockResolvedValueOnce('pending');
    render(<CommunitiesPage {...props} />);

    await user.click(await screen.findByRole('button', { name: 'Request to join' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('network unavailable');
    await user.click(screen.getByRole('button', { name: 'Retry action' }));

    await waitFor(() => expect(joinCommunity).toHaveBeenCalledTimes(2));
    expect(joinCommunity).toHaveBeenNthCalledWith(2, client, 'community-1', 'user-1', 'approval');
    expect(await screen.findByText('Request sent')).toBeInTheDocument();
  });

  it('searches communities on Enter and filters by topic', async () => {
    const user = userEvent.setup();
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });

    const search = screen.getByRole('textbox', { name: 'Search communities or topics' });
    await user.type(search, 'language');
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('heading', { name: 'Weekend Seoul Walks' })).not.toBeInTheDocument();
    await user.clear(search);
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Help' }));
    expect(screen.queryByRole('heading', { name: 'Weekend Seoul Walks' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No communities match your search.' })).toBeInTheDocument();
  });

  it('creates a topic-based community and refreshes the list', async () => {
    const user = userEvent.setup();
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Create a community' }));

    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Community name'), 'Beginner cooks');
    await user.selectOptions(within(dialog).getByLabelText('Topic'), 'Cooking');
    await user.type(within(dialog).getByLabelText('Description'), 'Share weeknight recipes.');
    await user.click(within(dialog).getByRole('button', { name: 'Create community' }));

    await waitFor(() => expect(createCommunity).toHaveBeenCalledWith(client, 'user-1', {
      name: 'Beginner cooks', description: 'Share weeknight recipes.', topic: 'Cooking', visibility: 'public', join_policy: 'open', cover: null,
    }, expect.any(String)));
    await waitFor(() => expect(loadCommunities).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the community draft and shows an inline error when creation fails', async () => {
    const user = userEvent.setup();
    vi.mocked(createCommunity).mockRejectedValueOnce(Object.assign(new Error('permission denied'), { code: '42501' }));
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Create a community' }));

    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Community name'), { target: { value: 'Beginner cooks' } });
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Share weeknight recipes.' } });
    await user.click(within(dialog).getByRole('button', { name: 'Create community' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('permissions are not enabled in the development database');
    expect(within(dialog).getByLabelText('Community name')).toHaveValue('Beginner cooks');
    expect(within(dialog).getByLabelText('Description')).toHaveValue('Share weeknight recipes.');
  });

  it('reuses the same request ID when retrying community creation', async () => {
    const user = userEvent.setup();
    vi.mocked(createCommunity).mockRejectedValueOnce(new Error('network timeout')).mockResolvedValueOnce('community-2');
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Create a community' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Community name'), 'Beginner cooks');
    const submit = within(dialog).getByRole('button', { name: 'Create community' });
    await user.click(submit);
    await within(dialog).findByRole('alert');
    await user.click(submit);
    const calls = vi.mocked(createCommunity).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][3]).toBe(calls[1][3]);
  });

  it('opens profile and Explore from the fixed mobile navigation', async () => {
    const user = userEvent.setup();
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Profile' }));
    await user.click(screen.getByRole('button', { name: 'Explore' }));
    expect(props.onOpenProfile).toHaveBeenCalledOnce();
    expect(props.onOpenExplore).toHaveBeenCalledOnce();
  });

  it('opens a room only for an active community member', async () => {
    const user = userEvent.setup();
    const hosted = { ...community, membership: { community_id: community.id, role: 'host' as const, status: 'active' as const } };
    vi.mocked(loadCommunities).mockResolvedValue([hosted]);
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Open room' }));
    expect(props.onOpenRoom).toHaveBeenCalledWith('community-1');
  });

  it('creates and exposes a secure invitation link for a host', async () => {
    const user = userEvent.setup();
    const hosted = { ...community, membership: { community_id: community.id, role: 'host' as const, status: 'active' as const } };
    vi.mocked(loadCommunities).mockResolvedValue([hosted]);
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Invite' }));

    const inviteField = await screen.findByLabelText('Community invitation link') as HTMLInputElement;
    expect(inviteField.value).toContain('invite=');
    expect(createCommunityInvite).toHaveBeenCalledWith(client, 'community-1', expect.objectContaining({
      requestId: expect.stringMatching(/^[0-9a-f-]{36}$/i), token: expect.stringMatching(/^[a-f0-9]{64}$/),
    }));
  });

  it('retries an invite-create timeout with the same request instead of reloading communities', async () => {
    const user = userEvent.setup();
    const hosted = { ...community, membership: { community_id: community.id, role: 'host' as const, status: 'active' as const } };
    vi.mocked(loadCommunities).mockResolvedValue([hosted]);
    vi.mocked(createCommunityInvite).mockRejectedValueOnce(new Error('invite response was lost')).mockResolvedValueOnce('a'.repeat(64));
    render(<CommunitiesPage {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('invite response was lost');
    const firstRequest = vi.mocked(createCommunityInvite).mock.calls[0][2];

    await user.click(screen.getByRole('button', { name: 'Retry action' }));
    await waitFor(() => expect(createCommunityInvite).toHaveBeenCalledTimes(2));
    expect(vi.mocked(createCommunityInvite).mock.calls[1][2]).toEqual(firstRequest);
    expect(loadCommunities).toHaveBeenCalledOnce();
    expect((await screen.findByLabelText('Community invitation link') as HTMLInputElement).value).toContain('invite=');
  });

  it('retries sharing the already-created link without issuing a second invite', async () => {
    const user = userEvent.setup();
    const previousShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    const share = vi.fn().mockRejectedValueOnce(new Error('share sheet unavailable')).mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    const hosted = { ...community, membership: { community_id: community.id, role: 'host' as const, status: 'active' as const } };
    vi.mocked(loadCommunities).mockResolvedValue([hosted]);
    try {
      render(<CommunitiesPage {...props} />);
      await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
      await user.click(screen.getByRole('button', { name: 'Invite' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('share sheet unavailable');
      await user.click(screen.getByRole('button', { name: 'Retry action' }));
      await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
      expect(createCommunityInvite).toHaveBeenCalledOnce();
    } finally {
      if (previousShare) Object.defineProperty(navigator, 'share', previousShare);
      else Reflect.deleteProperty(navigator, 'share');
    }
  });

  it('redeems an invite link after the user signs in', async () => {
    const previousUrl = window.location.href;
    const token = 'b'.repeat(64);
    window.history.replaceState({}, '', `/?invite=${token}`);
    try {
      render(<CommunitiesPage {...props} />);
      expect(await screen.findByText(/Invitation accepted/)).toBeInTheDocument();
      expect(redeemCommunityInvite).toHaveBeenCalledWith(client, token);
      expect(window.location.search).not.toContain('invite=');
    } finally {
      const url = new URL(previousUrl);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  });

  it('retries a failed invite redemption with the same token', async () => {
    const user = userEvent.setup();
    const previousUrl = window.location.href;
    const token = 'c'.repeat(64);
    window.history.replaceState({}, '', `/?invite=${token}`);
    vi.mocked(redeemCommunityInvite).mockRejectedValueOnce(new Error('invite service timed out')).mockResolvedValueOnce('community-1');
    try {
      render(<CommunitiesPage {...props} />);
      expect(await screen.findByRole('alert')).toHaveTextContent('invite service timed out');
      await user.click(screen.getByRole('button', { name: 'Retry action' }));
      await waitFor(() => expect(redeemCommunityInvite).toHaveBeenCalledTimes(2));
      expect(vi.mocked(redeemCommunityInvite).mock.calls.map((call) => call[1])).toEqual([token, token]);
      expect(await screen.findByText(/Invitation accepted/)).toBeInTheDocument();
      expect(window.location.search).not.toContain('invite=');
    } finally {
      const url = new URL(previousUrl);
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  });

  it('allows community hosts to approve or decline pending members', async () => {
    const user = userEvent.setup();
    const hosted = {
      ...community,
      membership: { community_id: community.id, role: 'host' as const, status: 'active' as const },
      pending_requests: [{ user_id: 'requester-1', name: 'Jamie Lee', username: 'jamie' }],
    };
    vi.mocked(loadCommunities).mockResolvedValue([hosted]);
    render(<CommunitiesPage {...props} />);
    await screen.findByText('Jamie Lee');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(resolveCommunityRequest).toHaveBeenCalledWith(client, 'community-1', 'requester-1', 'active'));
    expect(screen.queryByText('Jamie Lee')).not.toBeInTheDocument();
  });

  it('retries invite-link copying instead of repeating an earlier membership request', async () => {
    const user = userEvent.setup();
    const previousClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    const previousShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    const writeText = vi.fn().mockRejectedValueOnce(new Error('clipboard unavailable')).mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn().mockResolvedValue(undefined) });
    const hosted = {
      ...community,
      membership: { community_id: community.id, role: 'host' as const, status: 'active' as const },
      pending_requests: [{ user_id: 'requester-1', name: 'Jamie Lee', username: 'jamie' }],
    };
    vi.mocked(loadCommunities).mockResolvedValue([hosted]);
    vi.mocked(resolveCommunityRequest).mockRejectedValueOnce(new Error('membership request failed'));
    try {
      render(<CommunitiesPage {...props} />);
      await user.click(await screen.findByRole('button', { name: 'Approve' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('membership request failed');
      await user.click(screen.getByRole('button', { name: 'Invite' }));
      await screen.findByLabelText('Community invitation link');
      await user.click(screen.getByRole('button', { name: 'Copy' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('clipboard unavailable');

      await user.click(screen.getByRole('button', { name: 'Retry action' }));
      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
      expect(resolveCommunityRequest).toHaveBeenCalledTimes(1);
      expect(await screen.findByText('Invitation link copied.')).toBeInTheDocument();
    } finally {
      if (previousClipboard) Object.defineProperty(navigator, 'clipboard', previousClipboard);
      else Reflect.deleteProperty(navigator, 'clipboard');
      if (previousShare) Object.defineProperty(navigator, 'share', previousShare);
      else Reflect.deleteProperty(navigator, 'share');
    }
  });
});


