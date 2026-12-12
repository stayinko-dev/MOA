import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProfilePage } from './ProfilePage';
import { loadFeedPosts } from '../feed/feedApi';

vi.mock('../feed/feedApi', () => ({ loadFeedPosts: vi.fn().mockResolvedValue([]) }));

describe('ProfilePage', () => {
  const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
  beforeEach(() => {
    clipboard.writeText.mockClear();
vi.mocked(loadFeedPosts).mockResolvedValue([]);
  });

  it('shares the signed-in member profile with an app deep link', async () => {
    const profile = { username: 'mina', display_name: 'Mina Park', avatar_path: null, bio: '', country_code: null, city: null, interests: [], visibility: 'public' as const };
    const from = vi.fn((table: string) => {
      const query: Record<string, any> = {};
      query.select = vi.fn(() => query);
      query.eq = vi.fn(() => query);
      query.maybeSingle = vi.fn(async () => ({ data: profile, error: null }));
      query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve({ count: 0, error: null }).then(resolve, reject);
      if (table === 'profiles') query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve({ data: profile, error: null }).then(resolve, reject);
      return query;
    });
    const client = { from } as never;
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
    render(<ProfilePage client={client} userId="2e1f4c33-b91a-4e3e-9e42-4ff17b169d24" onEditProfile={vi.fn()} onGoHome={vi.fn()} onOpenCommunities={vi.fn()} onOpenExplore={vi.fn()} />);

    await screen.findByRole('heading', { name: 'Mina Park' });
    await user.click(screen.getByRole('button', { name: 'Share profile' }));
    await waitFor(() => expect(clipboard.writeText).toHaveBeenCalledOnce());
    const link = new URL(clipboard.writeText.mock.calls[0][0]);
    expect(link.searchParams.get('member')).toBe('2e1f4c33-b91a-4e3e-9e42-4ff17b169d24');
    expect(await screen.findByRole('status')).toHaveTextContent('Profile link copied.');
  });

  it('explains a profile permission failure and retries without reloading the app', async () => {
    const profile = { username: 'mina', display_name: 'Mina Park', avatar_path: null, bio: '', country_code: null, city: null, interests: [], visibility: 'public' as const };
    let failProfile = true;
    const client = {
      from: (table: string) => {
        const query: Record<string, any> = {};
        query.select = vi.fn(() => query);
        query.eq = vi.fn(() => query);
        query.maybeSingle = vi.fn(async () => {
          if (table === 'profiles' && failProfile) {
            failProfile = false;
            return { data: null, error: Object.assign(new Error('permission denied for table profiles'), { code: '42501' }) };
          }
          return { data: profile, error: null };
        });
        query.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
          Promise.resolve({ count: 0, error: null }).then(resolve, reject);
        return query;
      },
    } as never;
    const user = userEvent.setup();
    render(<ProfilePage client={client} userId="member-1" onEditProfile={vi.fn()} onGoHome={vi.fn()} onOpenCommunities={vi.fn()} onOpenExplore={vi.fn()} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/profile access is not enabled in the development database/i);
    expect(alert).not.toHaveTextContent('permission denied');

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Mina Park' })).toBeInTheDocument();
  });});


