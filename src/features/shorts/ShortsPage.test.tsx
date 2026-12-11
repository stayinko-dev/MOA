import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortsPage } from './ShortsPage';
import { loadShorts } from './shortsApi';
import { addPostComment, setPostLike, setPostSaved, toggleFollow } from '../feed/feedApi';

vi.mock('./shortsApi', () => ({ loadShorts: vi.fn() }));
vi.mock('../feed/feedApi', () => ({ addPostComment: vi.fn(), setPostLike: vi.fn(), setPostSaved: vi.fn(), toggleFollow: vi.fn() }));
vi.mock('../moderation/ReportDialog', () => ({ ReportDialog: () => <div role="dialog" aria-label="Report post">Report dialog</div> }));

describe('ShortsPage', () => {
  const props = {
    client: {} as never, userId: 'viewer-1', onGoHome: vi.fn(), onOpenCommunities: vi.fn(),
    onOpenExplore: vi.fn(), onOpenProfile: vi.fn(), onOpenMemberProfile: vi.fn(),
  };
  const short = {
    id: 'video-1', author: { id: 'creator-1', name: 'Mina Park', handle: '@mina', avatarBg: '', tags: [] },
    category: 'Travel', title: 'Sunset in Seoul', note: 'A quiet evening by the river.', imageUrl: '', videoUrl: 'https://media.example/clip.mp4',
    mediaUrl: 'https://media.example/clip.mp4', fallbackGradient: '', linkText: '', linkUrl: '', createdAt: '1 hour ago',
    likes: 4, isLiked: false, isSaved: false, isMine: false, comments: [{ id: 'comment-1', authorId: 'member-2', author: 'Jae', text: 'Beautiful!', time: '5 min ago' }], _supabase: true,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadShorts).mockResolvedValue([short] as never);
    vi.mocked(setPostLike).mockResolvedValue(5);
    vi.mocked(setPostSaved).mockResolvedValue();
    vi.mocked(toggleFollow).mockResolvedValue('active');
    vi.mocked(addPostComment).mockResolvedValue({ id: 'comment-2', authorId: 'viewer-1', author: 'Alex', text: 'Love this place.', time: 'now' });
  });

  it('shows vertical short videos and connects creator, like, and save actions', async () => {
    const user = userEvent.setup();
    render(<ShortsPage {...props} />);
    const card = await screen.findByRole('article', { name: /Sunset in Seoul/ });
    expect(card.querySelector('video')).toHaveAttribute('src', short.videoUrl);
    await user.click(within(card).getByRole('button', { name: /^Like post/ }));
    expect(await within(card).findByRole('button', { name: /Unlike post, 5 likes/ })).toBeInTheDocument();
    expect(setPostLike).toHaveBeenCalledWith(props.client, 'video-1', 'viewer-1', true);
    await user.click(within(card).getByRole('button', { name: 'Save video' }));
    expect(setPostSaved).toHaveBeenCalledWith(props.client, 'video-1', 'viewer-1', true);
    await user.click(within(card).getByRole('button', { name: 'Follow Mina Park' }));
    await waitFor(() => expect(toggleFollow).toHaveBeenCalledWith(props.client, 'viewer-1', 'creator-1', true));
    await user.click(within(card).getByRole('button', { name: 'Open Mina Park profile' }));
    expect(props.onOpenMemberProfile).toHaveBeenCalledWith('creator-1');
  });

  it('opens short comments and saves a new comment to the current card', async () => {
    const user = userEvent.setup();
    render(<ShortsPage {...props} />);
    const card = await screen.findByRole('article', { name: /Sunset in Seoul/ });
    await user.click(within(card).getByRole('button', { name: 'Comments, 1' }));
    const dialog = screen.getByRole('dialog', { name: /Comments on Sunset in Seoul/ });
    expect(within(dialog).getByText('Beautiful!')).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: 'Write a comment' }), 'Love this place.');
    await user.click(within(dialog).getByRole('button', { name: 'Send comment' }));
    await waitFor(() => expect(addPostComment).toHaveBeenCalledWith(props.client, 'video-1', 'viewer-1', 'Love this place.', expect.any(String)));
    expect(await within(dialog).findByText('Love this place.')).toBeInTheDocument();
  });

  it('retries a failed short comment with the same request ID', async () => {
    const user = userEvent.setup();
    vi.mocked(addPostComment).mockRejectedValueOnce(new Error('network timeout')).mockResolvedValueOnce({ id: 'comment-2', authorId: 'viewer-1', author: 'Alex', text: 'Love this place.', time: 'now' });
    render(<ShortsPage {...props} />);
    const card = await screen.findByRole('article', { name: /Sunset in Seoul/ });
    await user.click(within(card).getByRole('button', { name: 'Comments, 1' }));
    const dialog = screen.getByRole('dialog', { name: /Comments on Sunset in Seoul/ });
    await user.type(within(dialog).getByRole('textbox', { name: 'Write a comment' }), 'Love this place.');
    const send = within(dialog).getByRole('button', { name: 'Send comment' });
    await user.click(send);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('network timeout');
    const retry = within(dialog).getByRole('button', { name: 'Retry comment' });
    await user.click(retry);
    const calls = vi.mocked(addPostComment).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][4]).toBe(calls[1][4]);
  });

  it('keeps a failed comment draft and request ID when switching between shorts', async () => {
    const user = userEvent.setup();
    const second = { ...short, id: 'video-2', title: 'A second walk' };
    vi.mocked(loadShorts).mockResolvedValue([short, second] as never);
    vi.mocked(addPostComment).mockRejectedValueOnce(new Error('network timeout')).mockResolvedValueOnce({ id: 'comment-2', authorId: 'viewer-1', author: 'Alex', text: 'Retry this safely.', time: 'now' });
    render(<ShortsPage {...props} />);
    const firstCard = await screen.findByRole('article', { name: /Sunset in Seoul/ });
    await user.click(within(firstCard).getByRole('button', { name: 'Comments, 1' }));
    let dialog = screen.getByRole('dialog', { name: /Comments on Sunset in Seoul/ });
    const firstInput = within(dialog).getByRole('textbox', { name: 'Write a comment' });
    await user.type(firstInput, 'Retry this safely.');
    await user.click(within(dialog).getByRole('button', { name: 'Send comment' }));
    await within(dialog).findByRole('alert');
    const firstRequestId = vi.mocked(addPostComment).mock.calls[0][4];
    await user.click(within(dialog).getByRole('button', { name: 'Close comments' }));

    const secondCard = await screen.findByRole('article', { name: /A second walk/ });
    await user.click(within(secondCard).getByRole('button', { name: 'Comments, 1' }));
    dialog = screen.getByRole('dialog', { name: /Comments on A second walk/ });
    expect(within(dialog).getByRole('textbox', { name: 'Write a comment' })).toHaveValue('');
    await user.click(within(dialog).getByRole('button', { name: 'Close comments' }));

    await user.click(within(firstCard).getByRole('button', { name: 'Comments, 1' }));
    dialog = screen.getByRole('dialog', { name: /Comments on Sunset in Seoul/ });
    expect(within(dialog).getByRole('textbox', { name: 'Write a comment' })).toHaveValue('Retry this safely.');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('network timeout');
    await user.click(within(dialog).getByRole('button', { name: 'Retry comment' }));
    const calls = vi.mocked(addPostComment).mock.calls;
    expect(calls[1][4]).toBe(firstRequestId);
  });

  it('retries a failed video share instead of refreshing the shorts feed', async () => {
    const user = userEvent.setup();
    const previousShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    const share = vi.fn().mockRejectedValueOnce(new Error('share is temporarily unavailable')).mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    try {
      render(<ShortsPage {...props} />);
      const card = await screen.findByRole('article', { name: /Sunset in Seoul/ });
      await user.click(within(card).getByRole('button', { name: 'Share video' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('share is temporarily unavailable');
      await user.click(screen.getByRole('button', { name: 'Retry action' }));
      await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
      expect(await screen.findByRole('status')).toHaveTextContent('Video link copied or shared.');
    } finally {
      if (previousShare) Object.defineProperty(navigator, 'share', previousShare);
      else Reflect.deleteProperty(navigator, 'share');
    }
  });
});
