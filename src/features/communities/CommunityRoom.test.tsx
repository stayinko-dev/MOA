import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommunityRoom } from './CommunityRoom';
import { cancelCommunityEventRsvp, createCommunityEvent, createCommunityPost, loadCommunityRoom, setCommunityEventRsvp, type CommunityRoomData } from './communityRoomApi';

vi.mock('./communityRoomApi', () => ({
  cancelCommunityEventRsvp: vi.fn(), createCommunityEvent: vi.fn(), createCommunityPost: vi.fn(), loadCommunityRoom: vi.fn(), setCommunityEventRsvp: vi.fn(),
}));

const room: CommunityRoomData = {
  community: { id: 'community-1', name: 'Weekend Seoul Walks', description: 'Walk, talk, and explore Seoul.', topic: 'Travel', created_by: 'host-1' },
  role: 'host',
  posts: [{ id: 'post-1', user_id: 'member-1', body: 'Which trail is good for beginners?', created_at: '2026-12-08T12:00:00Z', author: 'Mina', username: 'mina' }],
  members: [{ user_id: 'host-1', role: 'host', name: 'Alex', username: 'alex' }, { user_id: 'member-1', role: 'member', name: 'Mina', username: 'mina' }],
  events: [{ id: 'event-1', title: 'Han River sunset walk', starts_at: '2027-01-10T10:00:00Z', timezone: 'Asia/Seoul', location: 'Yeouido', capacity: 3, going: 2, waitlisted: 0, my_status: null }],
};

describe('CommunityRoom', () => {
  const client = {} as never;
  const props = { client, communityId: 'community-1', userId: 'host-1', onBack: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadCommunityRoom).mockResolvedValue(room);
    vi.mocked(createCommunityPost).mockResolvedValue();
    vi.mocked(createCommunityEvent).mockResolvedValue();
    vi.mocked(setCommunityEventRsvp).mockResolvedValue('waitlisted');
    vi.mocked(cancelCommunityEventRsvp).mockResolvedValue();
  });

  it('loads discussion, members, and event details from the room data service', async () => {
    const user = userEvent.setup();
    render(<CommunityRoom {...props} />);
    expect(await screen.findByRole('heading', { name: 'Weekend Seoul Walks' })).toBeInTheDocument();
    expect(screen.getByText('Which trail is good for beginners?')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Events' }));
    expect(screen.getByRole('heading', { name: 'Han River sunset walk' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Members' }));
    expect(screen.getByText('@mina')).toBeInTheDocument();
  });

  it('publishes a room post and refreshes the discussion', async () => {
    const user = userEvent.setup();
    render(<CommunityRoom {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.type(screen.getByRole('textbox', { name: 'Share with this community' }), 'I can bring extra water.');
    await user.click(screen.getByRole('button', { name: 'Post' }));
    await waitFor(() => expect(createCommunityPost).toHaveBeenCalledWith(client, 'community-1', 'host-1', 'I can bring extra water.'));
    expect(await screen.findByRole('status')).toHaveTextContent('Your post was added');
  });

  it('creates a scheduled event as a manager and sends RSVP through the capacity-aware service', async () => {
    const user = userEvent.setup();
    render(<CommunityRoom {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('tab', { name: 'Events' }));
    await user.click(screen.getByRole('button', { name: 'Create event' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Event title'), 'Coffee after the walk');
    await user.clear(within(dialog).getByLabelText('Date and time'));
    await user.type(within(dialog).getByLabelText('Date and time'), '2027-01-15T10:00');
    await user.type(within(dialog).getByLabelText('Location'), 'Yeouido Cafe');
    await user.type(within(dialog).getByLabelText('Capacity (optional)'), '12');
    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));
    await waitFor(() => expect(createCommunityEvent).toHaveBeenCalledWith(client, 'community-1', 'host-1', expect.objectContaining({ title: 'Coffee after the walk', location: 'Yeouido Cafe', capacity: 12 })));

    await user.click(screen.getByRole('button', { name: 'RSVP' }));
    await waitFor(() => expect(setCommunityEventRsvp).toHaveBeenCalledWith(client, 'event-1'));
    expect(await screen.findByText('The event is full. You are on the waitlist.')).toBeInTheDocument();
  });

  it('retries an RSVP safely when the server response is lost', async () => {
    const user = userEvent.setup();
    vi.mocked(setCommunityEventRsvp)
      .mockRejectedValueOnce(new Error('network unavailable'))
      .mockResolvedValueOnce('waitlisted');
    render(<CommunityRoom {...props} />);

    await user.click(await screen.findByRole('tab', { name: 'Events' }));
    await user.click(screen.getByRole('button', { name: 'RSVP' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('network unavailable');
    await user.click(screen.getByRole('button', { name: 'Retry action' }));

    await waitFor(() => expect(setCommunityEventRsvp).toHaveBeenCalledTimes(2));
    expect(setCommunityEventRsvp).toHaveBeenNthCalledWith(2, client, 'event-1');
    expect(await screen.findByText('The event is full. You are on the waitlist.')).toBeInTheDocument();
  });

  it('keeps the event form and draft visible with an inline error after a failed save', async () => {
    const user = userEvent.setup();
    vi.mocked(createCommunityEvent).mockRejectedValueOnce(Object.assign(new Error('permission denied'), { code: '42501' }));
    render(<CommunityRoom {...props} />);
    await screen.findByRole('heading', { name: 'Weekend Seoul Walks' });
    await user.click(screen.getByRole('tab', { name: 'Events' }));
    await user.click(screen.getByRole('button', { name: 'Create event' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Event title'), 'Coffee after the walk');
    await user.clear(within(dialog).getByLabelText('Date and time'));
    await user.type(within(dialog).getByLabelText('Date and time'), '2027-01-15T10:00');
    await user.click(within(dialog).getByRole('button', { name: 'Create event' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('missing a development database permission');
    expect(within(dialog).getByLabelText('Event title')).toHaveValue('Coffee after the walk');
    expect(within(dialog).getByLabelText('Date and time')).toHaveValue('2027-01-15T10:00');
  });
});

