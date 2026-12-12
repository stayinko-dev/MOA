import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivitiesPage } from './ActivitiesPage';
import { loadActivities, loadUnreadActivityCount, markActivityRead, markAllActivitiesRead, type ActivityItem } from './activityApi';

vi.mock('./activityApi', () => ({ loadActivities: vi.fn(), loadUnreadActivityCount: vi.fn(), markActivityRead: vi.fn(), markAllActivitiesRead: vi.fn() }));

const activities: ActivityItem[] = [
  { id: 'notice-1', actor_id: 'user-2', actor_name: 'Mina', actor_username: 'mina', notification_type: 'post_comment', target_type: 'post', target_id: 'post-1', created_at: '2026-12-09T10:00:00Z', read_at: null },
  { id: 'notice-2', actor_id: 'user-3', actor_name: 'Alex', actor_username: 'alex', notification_type: 'follow', target_type: 'profile', target_id: 'user-1', created_at: '2026-12-08T10:00:00Z', read_at: '2026-12-08T11:00:00Z' },
];

describe('ActivitiesPage', () => {
  const client = {} as never;
  const props = { client, userId: 'user-1', onGoHome: vi.fn(), onOpenCommunities: vi.fn(), onOpenCommunityRoom: vi.fn(), onOpenExplore: vi.fn(), onOpenProfile: vi.fn(), onOpenMemberProfile: vi.fn(), onUnreadChange: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadActivities).mockResolvedValue(activities);
    vi.mocked(loadUnreadActivityCount).mockResolvedValue(125);
    vi.mocked(markActivityRead).mockResolvedValue();
    vi.mocked(markAllActivitiesRead).mockResolvedValue();
  });

  it('loads notifications and opens the referenced post after marking it read', async () => {
    const user = userEvent.setup();
    render(<ActivitiesPage {...props} />);
    const notice = await screen.findByRole('button', { name: 'Mina commented on your post.' });
    expect(props.onUnreadChange).toHaveBeenCalledWith(125);
    await user.click(notice);
    await waitFor(() => expect(markActivityRead).toHaveBeenCalledWith(client, 'notice-1', 'user-1'));
    expect(props.onGoHome).toHaveBeenCalledOnce();
    expect(new URLSearchParams(window.location.search).get('post')).toBe('post-1');
  });

  it('marks all unread notifications and updates the badge count', async () => {
    const user = userEvent.setup();
    render(<ActivitiesPage {...props} />);
    await screen.findByRole('button', { name: 'Mina commented on your post.' });
    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(markAllActivitiesRead).toHaveBeenCalledWith(client, 'user-1'));
    expect(props.onUnreadChange).toHaveBeenLastCalledWith(0);
  });

  it('opens the member profile named by a follow notification', async () => {
    vi.mocked(loadActivities).mockResolvedValue([{ ...activities[1], notification_type: 'follow', target_type: 'profile', target_id: 'member-3', read_at: null }]);
    const user = userEvent.setup();
    render(<ActivitiesPage {...props} />);
    await user.click(await screen.findByRole('button', { name: 'Alex started following you.' }));
    await waitFor(() => expect(props.onOpenMemberProfile).toHaveBeenCalledWith('member-3'));
  });

  it('explains a missing notifications schema and retries the request', async () => {
    const user = userEvent.setup();
    vi.mocked(loadActivities)
      .mockRejectedValueOnce(Object.assign(new Error("Could not find the table 'public.notifications' in the schema cache"), { code: 'PGRST205' }))
      .mockResolvedValueOnce(activities);
    render(<ActivitiesPage {...props} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/activity tables or functions are not installed/i);
    expect(alert).not.toHaveTextContent('PGRST205');

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('button', { name: 'Mina commented on your post.' })).toBeInTheDocument();
  });

  it('retries mark-all-read itself after a failed mutation', async () => {
    const user = userEvent.setup();
    vi.mocked(markAllActivitiesRead).mockRejectedValueOnce(new Error('temporary write failure')).mockResolvedValueOnce();
    render(<ActivitiesPage {...props} />);
    await screen.findByRole('button', { name: 'Mina commented on your post.' });
    await user.click(screen.getByRole('button', { name: 'Mark all read' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(markAllActivitiesRead).toHaveBeenCalledTimes(2));
    expect(props.onUnreadChange).toHaveBeenLastCalledWith(0);
  });

  it('retries marking the selected notification read before opening its target', async () => {
    const user = userEvent.setup();
    vi.mocked(markActivityRead).mockRejectedValueOnce(new Error('temporary write failure')).mockResolvedValueOnce();
    render(<ActivitiesPage {...props} />);
    await user.click(await screen.findByRole('button', { name: 'Mina commented on your post.' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(markActivityRead).toHaveBeenCalledTimes(2));
    expect(props.onGoHome).toHaveBeenCalledOnce();
  });
});

