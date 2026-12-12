import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeFeed } from './HomeFeed';
import { addPostComment, createFeedPost, deleteFeedPost, loadFeedPage, loadFeedPosts, loadFeedProfile, setPostLike, setPostSaved, toggleFollow, type FeedPost } from './feedApi';

vi.mock('./feedApi', () => ({
  addPostComment: vi.fn(),
  createFeedPost: vi.fn(),
  deleteFeedPost: vi.fn(),
  loadFeedPage: vi.fn(),
  loadFeedPosts: vi.fn(),
  loadFeedProfile: vi.fn(),
  setPostLike: vi.fn(),
  setPostSaved: vi.fn(),
  toggleFollow: vi.fn(),
}));

const samplePost: FeedPost = {
  id: 'post-1',
  author: { id: 'author-1', name: 'Mina Park', handle: '@mina', avatarBg: '', tags: ['Travel'] },
  category: 'Travel', title: 'A quiet walk by the river', note: 'The evening light was beautiful.', imageUrl: '', videoUrl: '', mediaUrl: '',
  fallbackGradient: '', linkText: '', linkUrl: '#', createdAt: '2 hours ago', likes: 4, isLiked: false, isSaved: false, isMine: false, comments: [], _supabase: true,
};

describe('HomeFeed interactions', () => {
  const client = {} as never;
  const props = { client, userId: 'user-1', displayName: 'Alex', onOpenCommunities: vi.fn(), onOpenProfile: vi.fn(), onOpenExplore: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadFeedPage).mockResolvedValue({ posts: [samplePost], nextCursor: null });
    vi.mocked(loadFeedPosts).mockResolvedValue([samplePost]);
    vi.mocked(loadFeedProfile).mockResolvedValue({ id: 'user-1', username: 'alex', display_name: 'Alex' });
    vi.mocked(setPostLike).mockResolvedValue(5);
    vi.mocked(setPostSaved).mockResolvedValue();
    vi.mocked(toggleFollow).mockResolvedValue('active');
    vi.mocked(addPostComment).mockResolvedValue({ id: 'comment-1', authorId: 'user-1', author: 'Alex', text: 'Thanks for sharing!', time: 'now' });
    vi.mocked(createFeedPost).mockResolvedValue({ ...samplePost, id: 'post-2', author: { ...samplePost.author, id: 'user-1', name: 'Alex' }, title: 'My new post', category: 'Cooking', isMine: true });
    vi.mocked(deleteFeedPost).mockResolvedValue({ mediaCleanupPending: false, cleanupRetryable: false });
  });

  it('loads real posts and wires like, save, follow, and comment actions to the data service', async () => {
    const user = userEvent.setup();
    render(<HomeFeed {...props} />);

    expect(await screen.findByRole('heading', { name: 'A quiet walk by the river' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Like post by Mina Park' }));
    await waitFor(() => expect(setPostLike).toHaveBeenCalledWith(client, 'post-1', 'user-1', true));
    await user.click(screen.getByRole('button', { name: 'Save post' }));
    await waitFor(() => expect(setPostSaved).toHaveBeenCalledWith(client, 'post-1', 'user-1', true));
    await user.click(screen.getByRole('button', { name: 'Follow' }));
    await waitFor(() => expect(toggleFollow).toHaveBeenCalledWith(client, 'user-1', 'author-1', true));
    await user.click(screen.getByRole('button', { name: 'View comments' }));
    await user.type(screen.getByRole('textbox', { name: 'Write a comment' }), 'Thanks for sharing!');
    await user.click(screen.getByRole('button', { name: 'Reply' }));
    await waitFor(() => expect(addPostComment).toHaveBeenCalledWith(client, 'post-1', 'user-1', 'Thanks for sharing!', expect.any(String)));
    expect(await screen.findByText('Thanks for sharing!', { exact: false })).toBeInTheDocument();
  });

  it('filters by topic and publishes a post with the selected topic', async () => {
    const user = userEvent.setup();
    render(<HomeFeed {...props} />);
    await screen.findByRole('heading', { name: 'A quiet walk by the river' });

    await user.click(screen.getByRole('button', { name: 'Food' }));
    expect(screen.queryByRole('heading', { name: 'A quiet walk by the river' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.click(screen.getByRole('button', { name: /Share something you love/ }));

    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('Topic'), 'Cooking');
    await user.type(within(dialog).getByLabelText('Title'), 'My new post');
    await user.type(within(dialog).getByLabelText('Your post'), 'A simple dinner worth repeating.');
    await user.click(within(dialog).getByRole('button', { name: 'Publish post' }));

    await waitFor(() => expect(createFeedPost).toHaveBeenCalledWith(client, 'user-1', {
      title: 'My new post', body: 'A simple dinner worth repeating.', topic: 'Cooking', file: null,
      requestId: expect.any(String),
    }, expect.any(Function)));
    expect(await screen.findByRole('heading', { name: 'My new post' })).toBeInTheDocument();
  });

  it('retries a failed post submission with the same request ID', async () => {
    const user = userEvent.setup();
    vi.mocked(createFeedPost).mockRejectedValueOnce(new Error('network timeout')).mockResolvedValueOnce({ ...samplePost, id: 'post-2', title: 'Retryable post', isMine: true });
    render(<HomeFeed {...props} />);
    await screen.findByRole('heading', { name: 'A quiet walk by the river' });
    await user.click(screen.getByRole('button', { name: /Share something you love/ }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Title'), { target: { value: 'Retryable post' } });
    fireEvent.change(within(dialog).getByLabelText('Your post'), { target: { value: 'This can be safely retried.' } });
    const publish = within(dialog).getByRole('button', { name: 'Publish post' });
    await user.click(publish);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('network timeout');
    await user.click(publish);
    const calls = vi.mocked(createFeedPost).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][2].requestId).toBe(calls[1][2].requestId);
  });

  it('retries a failed comment using its original request ID', async () => {
    const user = userEvent.setup();
    vi.mocked(addPostComment).mockRejectedValueOnce(new Error('network timeout')).mockResolvedValueOnce({ id: 'comment-1', authorId: 'user-1', author: 'Alex', text: 'Retryable reply', time: 'now' });
    render(<HomeFeed {...props} />);
    await user.click(await screen.findByRole('button', { name: 'View comments' }));
    await user.type(screen.getByRole('textbox', { name: 'Write a comment' }), 'Retryable reply');
    await user.click(screen.getByRole('button', { name: 'Reply' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Retry action' }));
    const calls = vi.mocked(addPostComment).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][4]).toBe(calls[1][4]);
  });

  it('retries pending media cleanup after deleting the post row', async () => {
    const user = userEvent.setup();
    const ownPost = { ...samplePost, isMine: true, author: { ...samplePost.author, id: 'user-1', name: 'Alex', handle: '@alex' } };
    vi.mocked(loadFeedPage).mockResolvedValue({ posts: [ownPost], nextCursor: null });
    vi.mocked(deleteFeedPost)
      .mockResolvedValueOnce({ mediaCleanupPending: true, cleanupRetryable: true })
      .mockResolvedValueOnce({ mediaCleanupPending: false, cleanupRetryable: false });
    render(<HomeFeed {...props} />);
    await screen.findByRole('heading', { name: ownPost.title });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete post' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/media cleanup still needs another try/i);
    await user.click(screen.getByRole('button', { name: 'Retry action' }));
    await waitFor(() => expect(deleteFeedPost).toHaveBeenCalledTimes(2));
    expect(deleteFeedPost).toHaveBeenLastCalledWith(client, 'post-1', 'user-1');
    expect(screen.queryByRole('heading', { name: ownPost.title })).not.toBeInTheDocument();
  });

  it('loads and opens a shared post even when it is outside the current feed page', async () => {
    const targetId = '2e1f4c33-b91a-4e3e-9e42-4ff17b169d24';
    const sharedPost = { ...samplePost, id: targetId, title: 'A shared post from last month' };
    vi.mocked(loadFeedPosts).mockResolvedValue([sharedPost]);
    const previousUrl = window.location.href;
    const scroll = vi.fn();
    const previousFrame = window.requestAnimationFrame;
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
    window.requestAnimationFrame = (callback) => { callback(0); return 0; };
    window.history.replaceState({}, '', `/?post=${targetId}`);
    try {
      render(<HomeFeed {...props} />);
      expect(await screen.findByRole('heading', { name: 'A shared post from last month' })).toBeInTheDocument();
      await waitFor(() => expect(loadFeedPosts).toHaveBeenCalledWith(client, 'user-1', { postIds: [targetId] }));
      expect(scroll).toHaveBeenCalled();
    } finally {
      const previous = new URL(previousUrl);
      window.history.replaceState({}, '', previous.pathname + previous.search + previous.hash);
      window.requestAnimationFrame = previousFrame;
    }
  });

  it('explains when a shared post is private, hidden, or no longer available', async () => {
    const targetId = '2e1f4c33-b91a-4e3e-9e42-4ff17b169d24';
    vi.mocked(loadFeedPosts).mockResolvedValue([]);
    const previousUrl = window.location.href;
    window.history.replaceState({}, '', `/?post=${targetId}`);
    try {
      render(<HomeFeed {...props} />);
      expect(await screen.findByText('This post is unavailable or is not shared with you.')).toBeInTheDocument();
    } finally {
      const previous = new URL(previousUrl);
      window.history.replaceState({}, '', previous.pathname + previous.search + previous.hash);
    }
  });

  it('shows a database permission error instead of substituting sample content', async () => {
    vi.mocked(loadFeedPage).mockRejectedValueOnce({ code: '42501', message: 'permission denied' });
    render(<HomeFeed {...props} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('missing the access permission');
    expect(screen.queryByRole('heading', { name: 'A quiet walk by the river' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reload feed' })).toBeInTheDocument();
  });

  it('retries a failed like with the same desired state', async () => {
    const user = userEvent.setup();
    vi.mocked(setPostLike)
      .mockRejectedValueOnce({ code: '42501', message: 'permission denied' })
      .mockResolvedValueOnce(5);
    render(<HomeFeed {...props} />);

    await user.click(await screen.findByRole('button', { name: 'Like post by Mina Park' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('missing the access permission');
    await user.click(screen.getByRole('button', { name: 'Retry action' }));

    await waitFor(() => expect(setPostLike).toHaveBeenCalledTimes(2));
    expect(setPostLike).toHaveBeenNthCalledWith(2, client, 'post-1', 'user-1', true);
    expect(await screen.findByRole('button', { name: 'Unlike post by Mina Park' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('clears an old retry action after sharing another post successfully', async () => {
    const user = userEvent.setup();
    const previousShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    vi.mocked(setPostLike).mockRejectedValueOnce(Object.assign(new Error('permission denied'), { code: '42501' }));
    try {
      render(<HomeFeed {...props} />);
      await user.click(await screen.findByRole('button', { name: 'Like post by Mina Park' }));
      expect(await screen.findByRole('button', { name: 'Retry action' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Share post' }));
      await waitFor(() => expect(share).toHaveBeenCalledOnce());
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      if (previousShare) Object.defineProperty(navigator, 'share', previousShare);
      else Reflect.deleteProperty(navigator, 'share');
    }
  });

  it('retries a failed share instead of reloading the feed', async () => {
    const user = userEvent.setup();
    const previousShare = Object.getOwnPropertyDescriptor(navigator, 'share');
    const share = vi.fn().mockRejectedValueOnce(new Error('share is temporarily unavailable')).mockResolvedValueOnce(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    try {
      render(<HomeFeed {...props} />);
      await user.click(await screen.findByRole('button', { name: 'Share post' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('share is temporarily unavailable');
      await user.click(screen.getByRole('button', { name: 'Retry action' }));
      await waitFor(() => expect(share).toHaveBeenCalledTimes(2));
      expect(await screen.findByRole('button', { name: 'Share post' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    } finally {
      if (previousShare) Object.defineProperty(navigator, 'share', previousShare);
      else Reflect.deleteProperty(navigator, 'share');
    }
  });
});



