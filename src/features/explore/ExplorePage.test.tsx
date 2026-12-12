import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExplorePage } from './ExplorePage';
import { loadCreatorDiscovery } from './creatorDiscoveryApi';
import { joinCommunity, loadCommunities } from '../communities/communitiesApi';
import { loadFeedPosts, toggleFollow } from '../feed/feedApi';

vi.mock('./creatorDiscoveryApi', () => ({ loadCreatorDiscovery: vi.fn() }));

vi.mock('../communities/communitiesApi', () => ({
  joinCommunity: vi.fn(),
  loadCommunities: vi.fn(),
}));

vi.mock('../feed/feedApi', () => ({
  loadFeedPosts: vi.fn(),
  toggleFollow: vi.fn(),
}));

describe('ExplorePage', () => {
  const client = {} as never;
  const props = {
    client,
    userId: 'member-1',
    onGoHome: vi.fn(),
    onOpenCommunities: vi.fn(),
    onOpenProfile: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadCommunities).mockResolvedValue([]);
    vi.mocked(loadFeedPosts).mockResolvedValue([]);
    vi.mocked(joinCommunity).mockResolvedValue('active');
    vi.mocked(toggleFollow).mockResolvedValue('active');
    vi.mocked(loadCreatorDiscovery).mockResolvedValue([]);
  });

  it('discovers active public creators and connects follow and profile actions', async () => {
    const user = userEvent.setup();
    const creator = {
      id: 'creator-1', username: 'mina_cooks', display_name: 'Mina Park', bio: 'Weeknight recipes, made simple.',
      interests: ['Cooking', 'Food'], avatar_url: '', recent_post_count: 4, follow_status: null,
    };
    vi.mocked(loadCreatorDiscovery).mockResolvedValue([creator]);
    const onOpenMemberProfile = vi.fn();
    render(<ExplorePage {...props} onOpenMemberProfile={onOpenMemberProfile} />);

    const card = await screen.findByRole('article', { name: /Mina Park/ });
    expect(card).toHaveTextContent('4 recent posts');
    await user.click(within(card).getByRole('button', { name: 'Follow' }));
    await waitFor(() => expect(toggleFollow).toHaveBeenCalledWith(client, 'member-1', 'creator-1', true));
    expect(await within(card).findByRole('button', { name: 'Following' })).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Open Mina Park profile' }));
    expect(onOpenMemberProfile).toHaveBeenCalledWith('creator-1');
  });

  it('retries the failed creator follow instead of rerunning the last search', async () => {
    const user = userEvent.setup();
    vi.mocked(loadCreatorDiscovery).mockResolvedValue([{ id: 'creator-1', username: 'mina', display_name: 'Mina Park', bio: '', interests: [], avatar_url: '', recent_post_count: 2, follow_status: null }]);
    vi.mocked(toggleFollow).mockRejectedValueOnce(new Error('Temporary network error'));
    render(<ExplorePage {...props} />);

    const card = await screen.findByRole('article', { name: /Mina Park/ });
    await user.click(within(card).getByRole('button', { name: 'Follow' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Temporary network error');
    await user.click(screen.getByRole('button', { name: 'Retry follow' }));

    await waitFor(() => expect(toggleFollow).toHaveBeenCalledTimes(2));
    expect(await within(card).findByRole('button', { name: 'Following' })).toBeInTheDocument();
    expect(loadCommunities).not.toHaveBeenCalled();
  });

  it('retries the failed community join and reflects membership when it succeeds', async () => {
    const user = userEvent.setup();
    vi.mocked(loadCommunities).mockResolvedValue([{
      id: 'community-1', created_by: 'host-1', name: 'Seoul Food Walks', description: 'Explore local spots.', topic: 'Food',
      cover_path: null, visibility: 'public', join_policy: 'open', created_at: '2026-12-10T00:00:00Z', cover_url: '',
      creator_name: 'Mina', membership: null, pending_requests: [],
    }]);
    vi.mocked(joinCommunity).mockRejectedValueOnce(new Error('Temporary network error'));
    render(<ExplorePage {...props} />);

    await user.click(screen.getByRole('tab', { name: 'Communities' }));
    await user.type(screen.getByRole('textbox', { name: 'Search communities' }), 'Seoul');
    await user.keyboard('{Enter}');
    const heading = await screen.findByRole('heading', { name: 'Seoul Food Walks' });
    const card = heading.closest('article')!;
    await user.click(within(card).getByRole('button', { name: 'Join' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Temporary network error');
    await user.click(screen.getByRole('button', { name: 'Retry join' }));

    await waitFor(() => expect(joinCommunity).toHaveBeenCalledTimes(2));
    expect(await within(card).findByRole('button', { name: 'Joined' })).toBeInTheDocument();
  });

  it('explains development database permission failures and retries the search', async () => {
    const user = userEvent.setup();
    vi.mocked(loadCommunities)
      .mockRejectedValueOnce(Object.assign(new Error('permission denied for table communities'), { code: '42501' }))
      .mockResolvedValueOnce([]);
    render(<ExplorePage {...props} />);

    await user.click(screen.getByRole('tab', { name: 'Communities' }));
    await user.type(screen.getByRole('textbox', { name: 'Search communities' }), 'travel');
    await user.keyboard('{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(/community access is not enabled in the development database/i);
    expect(screen.getByRole('alert')).not.toHaveTextContent('permission denied for table communities');

    await user.click(screen.getByRole('button', { name: 'Retry search' }));
    await waitFor(() => expect(loadCommunities).toHaveBeenCalledTimes(2));
  });

  it('explains missing community schema without exposing PostgREST internals', async () => {
    const user = userEvent.setup();
    vi.mocked(loadCommunities).mockRejectedValueOnce(Object.assign(
      new Error("Could not find the table 'public.communities' in the schema cache"),
      { code: 'PGRST205' },
    ));
    render(<ExplorePage {...props} />);

    await user.click(screen.getByRole('tab', { name: 'Communities' }));
    await user.type(screen.getByRole('textbox', { name: 'Search communities' }), 'travel');
    await user.keyboard('{Enter}');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/community tables or functions are not installed/i);
    expect(alert).not.toHaveTextContent('PGRST205');
  });
});

