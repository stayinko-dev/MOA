import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModerationDashboard } from './ModerationDashboard';
import { loadAdminOverview, loadManagedMembers, loadManagedPosts, loadModerationAudit, loadModerationReports, updateManagedMember, updateManagedPost, updateReportStatus, type AdminOverview, type ManagedMember, type ManagedPost, type ModerationReport } from './moderationApi';

vi.mock('./moderationApi', () => ({ loadAdminOverview: vi.fn(), loadManagedMembers: vi.fn(), loadManagedPosts: vi.fn(), loadModerationAudit: vi.fn(), loadModerationReports: vi.fn(), updateManagedMember: vi.fn(), updateManagedPost: vi.fn(), updateReportStatus: vi.fn() }));

const reports: ModerationReport[] = [{
  id: 'report-1', reporter_id: 'reporter-1', target_type: 'post', target_id: 'post-1', reason: 'Spam', status: 'open', created_at: '2026-12-09T10:00:00Z',
  content_snapshot: { post: { body: 'Original post: fake passport service', user_id: 'author-1' }, media: [{ storage_path: 'author-1/posts/p1/photo.webp', media_type: 'image' }] },
  media: [{ url: 'https://signed.example/photo.webp', media_type: 'image', name: 'photo.webp' }],
}];
const posts: ManagedPost[] = [{ id: 'post-1', user_id: 'author-1', body: 'Weekend food guide', visibility: 'public', moderation_status: 'visible', created_at: '2026-12-09T10:00:00Z', author: 'mia', media: [{ url: 'https://signed.example/post.webp', media_type: 'image', name: 'post.webp' }], likes: 24, comments: 7, views: 150 }];
const members: ManagedMember[] = [{ id: 'member-1', email: 'member@moa.test', username: 'moa_member', displayName: 'Moa Member', bio: 'I love hiking.', avatarPath: null, visibility: 'public', createdAt: '2026-12-01T10:00:00Z', lastSignInAt: '2026-12-09T10:00:00Z', status: 'active' }];
const overview: AdminOverview = { members: 42, posts: 318, openReports: 3, hiddenPosts: 5, updatedAt: '2026-12-10T10:00:00Z' };

describe('ModerationDashboard', () => {
  const client = {} as never;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadAdminOverview).mockResolvedValue(overview);
    vi.mocked(loadModerationReports).mockResolvedValue(reports);
    vi.mocked(loadManagedPosts).mockResolvedValue(posts);
    vi.mocked(loadManagedMembers).mockResolvedValue({ members, page: 1, hasMore: false });
    vi.mocked(loadModerationAudit).mockResolvedValue([]);
    vi.mocked(updateReportStatus).mockResolvedValue();
    vi.mocked(updateManagedPost).mockResolvedValue();
    vi.mocked(updateManagedMember).mockResolvedValue();
  });

  it('opens a report and shows its original text and media preview', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} />);
    await user.click(await screen.findByRole('button', { name: /Spam.*post/i }));
    expect(screen.getByText('Original post: fake passport service')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '신고된 원본 이미지' })).toHaveAttribute('src', 'https://signed.example/photo.webp');
  });

  it('keeps the report record and changes only its review status', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} />);
    await user.click(await screen.findByRole('button', { name: /Spam.*post/i }));
    await user.click(screen.getByRole('button', { name: '처리 완료' }));
    await waitFor(() => expect(updateReportStatus).toHaveBeenCalledWith(client, 'report-1', 'resolved'));
    expect(await screen.findByRole('status')).toHaveTextContent(/원본은 보존됩니다/);
  });

  it('retries a failed report status change and removes it from the active filter', async () => {
    const user = userEvent.setup();
    vi.mocked(updateReportStatus).mockRejectedValueOnce(new Error('temporary write failure')).mockResolvedValueOnce();
    render(<ModerationDashboard client={client} />);
    await user.click(await screen.findByRole('button', { name: /Spam.*post/i }));
    await user.click(screen.getByRole('button', { name: '처리 완료' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '작업 다시 시도' }));
    await waitFor(() => expect(updateReportStatus).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('button', { name: /Spam.*post/i })).not.toBeInTheDocument();
  });

  it('retains reviewable reports when the reporter account has been deleted', async () => {
    vi.mocked(loadModerationReports).mockResolvedValue([{ ...reports[0], id: 'report-2', reporter_id: null }]);
    render(<ModerationDashboard client={client} />);
    expect(await screen.findAllByText(/탈퇴한 회원/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Spam.*post/i })).toBeInTheDocument();
  });

  it('shows the persistent administrator review history', async () => {
    vi.mocked(loadModerationAudit).mockResolvedValue([{
      id: 'audit-1', actor_id: 'admin-1', action: 'report_status_updated', report_id: 'report-1', previous_status: 'open', new_status: 'resolved', created_at: '2026-12-09T10:05:00Z',
    }]);
    render(<ModerationDashboard client={client} />);
    const history = await screen.findByRole('region', { name: '관리자 작업 기록' });
    expect(history).toHaveTextContent('신고 상태: 대기 → 처리 완료');
    expect(history).toHaveTextContent('관리자 admin-1');
  });

  it('shows real post content and preview, then hides it through the audited moderation action', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} />);
    await user.click(screen.getByRole('button', { name: '게시물 관리' }));
    await user.click(await screen.findByRole('button', { name: /Weekend food guide.*@mia/i }));
    expect(screen.getByRole('article', { name: '게시물 상세' })).toHaveTextContent('Weekend food guide');
    expect(screen.getByRole('img', { name: '게시물 이미지 미리보기' })).toHaveAttribute('src', 'https://signed.example/post.webp');
    await user.click(screen.getByRole('button', { name: '게시물 숨기기' }));
    await waitFor(() => expect(updateManagedPost).toHaveBeenCalledWith(client, 'post-1', 'hidden'));
    expect(await screen.findByText('회원에게 게시물을 숨겼습니다. 원본 데이터는 보존됩니다.')).toBeInTheDocument();
  });

  it('retries a failed post visibility change directly', async () => {
    const user = userEvent.setup();
    vi.mocked(updateManagedPost).mockRejectedValueOnce(new Error('temporary write failure')).mockResolvedValueOnce();
    render(<ModerationDashboard client={client} />);
    await user.click(screen.getByRole('button', { name: '게시물 관리' }));
    await user.click(await screen.findByRole('button', { name: /Weekend food guide.*@mia/i }));
    await user.click(screen.getByRole('button', { name: '게시물 숨기기' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '작업 다시 시도' }));
    await waitFor(() => expect(updateManagedPost).toHaveBeenCalledTimes(2));
    expect(updateManagedPost).toHaveBeenLastCalledWith(client, 'post-1', 'hidden');
  });

  it('previews a member and suspends the account through the server function', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} />);
    await user.click(screen.getByRole('button', { name: '회원 관리' }));
    await user.click(await screen.findByRole('button', { name: /Moa Member.*@moa_member/i }));
    expect(screen.getByRole('article', { name: '회원 상세' })).toHaveTextContent('member@moa.test');
    await user.click(screen.getByRole('button', { name: '계정 정지' }));
    await waitFor(() => expect(updateManagedMember).toHaveBeenCalledWith(client, 'member-1', 'suspended'));
  });

  it('retries a failed member status mutation directly', async () => {
    const user = userEvent.setup();
    vi.mocked(updateManagedMember).mockRejectedValueOnce(new Error('temporary function failure')).mockResolvedValueOnce();
    render(<ModerationDashboard client={client} />);
    await user.click(screen.getByRole('button', { name: '회원 관리' }));
    await user.click(await screen.findByRole('button', { name: /Moa Member.*@moa_member/i }));
    await user.click(screen.getByRole('button', { name: '계정 정지' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '작업 다시 시도' }));
    await waitFor(() => expect(updateManagedMember).toHaveBeenCalledTimes(2));
    expect(updateManagedMember).toHaveBeenLastCalledWith(client, 'member-1', 'suspended');
  });

  it('loads the operational overview and navigates to a relevant section', async () => {
    const user = userEvent.setup();
    render(<ModerationDashboard client={client} />);
    await user.click(screen.getByRole('button', { name: '운영 현황' }));
    expect(await screen.findByRole('button', { name: /가입 회원.*42/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /게시물.*318/ }));
    expect(await screen.findByRole('region', { name: '게시물 목록' })).toBeInTheDocument();
  });

  it('translates an overview permission error and retries the request', async () => {
    const user = userEvent.setup();
    vi.mocked(loadAdminOverview)
      .mockRejectedValueOnce(Object.assign(new Error('permission denied for table posts'), { code: '42501' }))
      .mockResolvedValueOnce(overview);
    render(<ModerationDashboard client={client} />);

    await user.click(screen.getByRole('button', { name: '운영 현황' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/개발 데이터베이스.*권한/i);
    expect(alert).not.toHaveTextContent('permission denied');

    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('button', { name: /가입 회원.*42/ })).toBeInTheDocument();
    expect(loadAdminOverview).toHaveBeenCalledTimes(2);
  });

  it('retries failed content and member lists when the selected tab does not change', async () => {
    const user = userEvent.setup();
    vi.mocked(loadManagedPosts)
      .mockRejectedValueOnce(Object.assign(new Error('Could not find table'), { code: 'PGRST205' }))
      .mockResolvedValueOnce(posts);
    vi.mocked(loadManagedMembers)
      .mockRejectedValueOnce(Object.assign(new Error('Could not find table'), { code: 'PGRST205' }))
      .mockResolvedValueOnce({ members, page: 1, hasMore: false });
    render(<ModerationDashboard client={client} />);

    await user.click(screen.getByRole('button', { name: '게시물 관리' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('button', { name: /Weekend food guide.*@mia/i })).toBeInTheDocument();
    expect(loadManagedPosts).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: '회원 관리' }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByRole('button', { name: /Moa Member.*@moa_member/i })).toBeInTheDocument();
    expect(loadManagedMembers).toHaveBeenCalledTimes(2);
  });});


