import { useEffect, useMemo, useState } from 'react';
import type { getSupabaseClient } from '../../lib/supabase/client';
import { loadAdminOverview, loadManagedMembers, loadManagedPosts, loadModerationAudit, loadModerationReports, updateManagedMember, updateManagedPost, updateReportStatus, type AdminOverview, type ManagedMember, type ManagedPost, type ModerationAuditEntry, type ModerationReport, type ReportStatus } from './moderationApi';

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>;
type Props = { client: Client };
const filters: Array<ReportStatus | 'all'> = ['open', 'reviewing', 'resolved', 'dismissed', 'all'];
const label = (value: ReportStatus | 'all' | 'visible' | 'hidden' | 'active' | 'suspended') => ({ all: '전체', open: '대기', reviewing: '검토 중', resolved: '처리 완료', dismissed: '기각', visible: '공개 중', hidden: '숨김', active: '활성', suspended: '정지' })[value];

function originalText(report: ModerationReport): string {
  const snapshot = report.content_snapshot;
  const source = (snapshot.post || snapshot.comment || snapshot.community_post || snapshot.community_event || snapshot.profile || snapshot.community) as Record<string, unknown> | undefined;
  if (!source) return '신고 접수 시 저장된 원본 내용을 찾을 수 없습니다.';
  const fields = ['body', 'description', 'title', 'display_name', 'username', 'name'];
  const content = fields.map((key) => source[key]).find((value) => typeof value === 'string' && value.trim());
  return typeof content === 'string' ? content : '텍스트 없이 미디어 또는 프로필 정보만 포함된 신고입니다.';
}

function authorId(report: ModerationReport): string {
  const snapshot = report.content_snapshot;
  const source = (snapshot.post || snapshot.comment || snapshot.community_post || snapshot.profile || snapshot.community) as Record<string, unknown> | undefined;
  const author = source?.user_id || source?.created_by || source?.id;
  return typeof author === 'string' ? author : 'Unavailable';
}

function adminErrorMessage(error: unknown, fallback: string): string {
  const cause = error as { code?: string; message?: string; name?: string };
  if (cause?.code === '42501') return '개발 데이터베이스의 관리자 권한 또는 테이블 접근 권한이 없습니다. 개발 프로젝트의 마이그레이션과 관리자 역할을 확인하세요.';
  if (cause?.code === '42P01' || cause?.code === 'PGRST205') return '개발 데이터베이스에 필요한 관리자 관리 테이블이 없습니다. 검토된 마이그레이션을 먼저 적용하세요.';
  if (cause?.code === '42703' || cause?.code === 'PGRST204' || cause?.code === 'PGRST202') return '개발 데이터베이스의 게시물 관리 구조가 준비되지 않았습니다. 검토된 관리 마이그레이션을 먼저 적용하세요.';
  if (cause?.name === 'TypeError' && /fetch|network/i.test(cause.message ?? '')) return '관리자 서비스에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도하세요.';
  return cause?.message || fallback;
}
export function ModerationDashboard({ client }: Props) {
  const [section, setSection] = useState<'overview' | 'reports' | 'content' | 'members'>('reports');
  const [filter, setFilter] = useState<ReportStatus | 'all'>('open');
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [audit, setAudit] = useState<ModerationAuditEntry[]>([]);
  const [auditError, setAuditError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [notice, setNotice] = useState('');
  const [contentFilter, setContentFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [contentSort, setContentSort] = useState<'recent' | 'likes' | 'views' | 'comments'>('recent');
  const [content, setContent] = useState<ManagedPost[]>([]);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentRetry, setContentRetry] = useState(0);
  const [members, setMembers] = useState<ManagedMember[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [memberPage, setMemberPage] = useState(1);
  const [membersHaveMore, setMembersHaveMore] = useState(false);
  const [memberFilter, setMemberFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberRetry, setMemberRetry] = useState(0);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [overviewRetry, setOverviewRetry] = useState(0);
  const selected = useMemo(() => reports.find((item) => item.id === selectedId) ?? null, [reports, selectedId]);
  const selectedPost = useMemo(() => content.find((item) => item.id === selectedPostId) ?? null, [content, selectedPostId]);
  const selectedMember = useMemo(() => members.find((item) => item.id === selectedMemberId) ?? null, [members, selectedMemberId]);
  const filteredMembers = useMemo(() => members.filter((item) => memberFilter === 'all' || item.status === memberFilter), [members, memberFilter]);

  async function refresh(nextFilter = filter) {
    setLoading(true); setError(''); setRetryAction(null); setNotice('');
    try {
      const [result, auditEntries] = await Promise.all([loadModerationReports(client, nextFilter), loadModerationAudit(client)]);
      setReports(result);
      setAudit(auditEntries);
      setAuditError('');
      setSelectedId((current) => result.some((item) => item.id === current) ? current : result[0]?.id ?? null);
    } catch (cause) {
      setError(adminErrorMessage(cause, '신고를 불러오지 못했습니다.'));
      setRetryAction(() => () => { void refresh(nextFilter); });
    } finally { setLoading(false); }
  }

  useEffect(() => { void refresh(); }, [client, filter]);

  useEffect(() => {
    if (section !== 'content') return;
    let active = true;
    setContentLoading(true); setError(''); setRetryAction(null);
    void loadManagedPosts(client, contentFilter, contentSort).then((rows) => {
      if (!active) return;
      setContent(rows); setSelectedPostId((current) => rows.some((row) => row.id === current) ? current : rows[0]?.id ?? null);
    }).catch((cause) => {
      if (active) setError(adminErrorMessage(cause, '게시물을 불러오지 못했습니다.'));
    }).finally(() => { if (active) setContentLoading(false); });
    return () => { active = false; };
  }, [client, section, contentFilter, contentSort, contentRetry]);

  useEffect(() => {
    if (section !== 'members') return;
    let active = true;
    setMembersLoading(true); setError(''); setRetryAction(null);
    void loadManagedMembers(client, memberPage).then((result) => {
      if (!active) return;
      setMembers(result.members); setMembersHaveMore(result.hasMore);
      setSelectedMemberId((current) => result.members.some((row) => row.id === current) ? current : result.members[0]?.id ?? null);
    }).catch((cause) => { if (active) setError(adminErrorMessage(cause, '회원 목록을 불러오지 못했습니다.')); })
      .finally(() => { if (active) setMembersLoading(false); });
    return () => { active = false; };
  }, [client, section, memberPage, memberRetry]);

  useEffect(() => {
    if (section !== 'overview') return;
    let active = true;
    setOverviewLoading(true); setOverviewError('');
    void loadAdminOverview(client).then((data) => { if (active) setOverview(data); })
      .catch((cause) => { if (active) setOverviewError(adminErrorMessage(cause, '운영 현황을 불러오지 못했습니다.')); })
      .finally(() => { if (active) setOverviewLoading(false); });
    return () => { active = false; };
  }, [client, section, overviewRetry]);

  async function togglePost(post: ManagedPost) {
    const next = post.moderation_status === 'visible' ? 'hidden' : 'visible';
    setBusy(true); setError(''); setRetryAction(null);
    try {
      await updateManagedPost(client, post.id, next);
      setContent((rows) => rows.map((row) => row.id === post.id ? { ...row, moderation_status: next } : row));
      setNotice(next === 'hidden' ? '회원에게 게시물을 숨겼습니다. 원본 데이터는 보존됩니다.' : '게시물을 다시 공개했습니다.');
      try { setAudit(await loadModerationAudit(client)); setAuditError(''); }
      catch { setAuditError('게시물 상태는 변경했지만 작업 기록을 새로 불러오지 못했습니다.'); }
    } catch (cause) {
      setError(adminErrorMessage(cause, '게시물 공개 상태를 변경하지 못했습니다.'));
      setRetryAction(() => () => { void togglePost(post); });
    }
    finally { setBusy(false); }
  }

  async function setMemberStatus(member: ManagedMember, status: ManagedMember['status']) {
    setBusy(true); setError(''); setRetryAction(null);
    try {
      await updateManagedMember(client, member.id, status);
      setMembers((rows) => rows.map((row) => row.id === member.id ? { ...row, status } : row));
      setNotice(status === 'suspended' ? `${member.displayName} 회원 계정을 정지했습니다.` : `${member.displayName} 회원 계정을 복구했습니다.`);
      try { setAudit(await loadModerationAudit(client)); setAuditError(''); }
      catch { setAuditError('회원 상태는 변경했지만 관리자 작업 기록을 새로 불러오지 못했습니다.'); }
    } catch (cause) {
      setError(adminErrorMessage(cause, '회원 상태를 변경하지 못했습니다.'));
      setRetryAction(() => () => { void setMemberStatus(member, status); });
    }
    finally { setBusy(false); }
  }

  async function changeStatus(status: ReportStatus) {
    if (!selected) return;
    const report = selected;
    setBusy(true); setError(''); setRetryAction(null);
    try {
      await updateReportStatus(client, report.id, status);
      setReports((current) => current
        .map((item) => item.id === report.id ? { ...item, status } : item)
        .filter((item) => filter === 'all' || item.status === filter));
      setNotice('신고 상태를 변경했습니다. 접수 당시 원본은 보존됩니다.');
      try { setAudit(await loadModerationAudit(client)); setAuditError(''); }
      catch { setAuditError('신고는 처리했지만 작업 기록을 새로 불러오지 못했습니다.'); }
      if (filter !== 'all' && status !== filter) setSelectedId(null);
    } catch (cause) {
      setError(adminErrorMessage(cause, '신고 상태를 변경하지 못했습니다.'));
      setRetryAction(() => () => { void changeStatus(status); });
    }
    finally { setBusy(false); }
  }

  return (
    <div className="moderation-screen">
      <main className="moderation-main">
        <header className="moderation-heading"><div><span className="home-feed-eyebrow">MOA 관리자</span><h1>관리 대시보드</h1><p>신고와 게시물을 확인하고 처리 내역을 기록합니다.</p></div></header>
        <nav className="moderation-sections" aria-label="관리 메뉴"><button type="button" aria-pressed={section === 'overview'} onClick={() => { setSection('overview'); setError(''); setRetryAction(null); }}>운영 현황</button><button type="button" aria-pressed={section === 'reports'} onClick={() => { setSection('reports'); setError(''); setRetryAction(null); }}>신고 관리</button><button type="button" aria-pressed={section === 'content'} onClick={() => { setSection('content'); setError(''); setRetryAction(null); }}>게시물 관리</button><button type="button" aria-pressed={section === 'members'} onClick={() => { setSection('members'); setError(''); setRetryAction(null); }}>회원 관리</button></nav>
        {notice && <div className="community-success" role="status">{notice}<button type="button" aria-label="알림 닫기" onClick={() => setNotice('')}>×</button></div>}
        {section === 'overview' && <section className="admin-overview" aria-label="운영 현황"><header><h2>서비스 현황</h2><p>개발 데이터베이스 기준 · 요약 수치</p></header>{overviewError && <div className="home-feed-alert" role="alert"><span>{overviewError}</span><button type="button" onClick={() => setOverviewRetry((retry) => retry + 1)}>다시 시도</button></div>}{overviewLoading ? <div className="home-feed-loading" role="status">현황을 불러오는 중…</div> : overview && <div className="admin-overview-grid"><button type="button" onClick={() => setSection('members')}><span>가입 회원</span><strong>{overview.members.toLocaleString('ko-KR')}</strong><small>회원 목록 보기 →</small></button><button type="button" onClick={() => setSection('content')}><span>게시물</span><strong>{overview.posts.toLocaleString('ko-KR')}</strong><small>게시물 관리 →</small></button><button type="button" onClick={() => { setFilter('open'); setSection('reports'); }}><span>미처리 신고</span><strong>{overview.openReports.toLocaleString('ko-KR')}</strong><small>신고 확인 →</small></button><button type="button" onClick={() => { setContentFilter('hidden'); setSection('content'); }}><span>숨김 게시물</span><strong>{overview.hiddenPosts.toLocaleString('ko-KR')}</strong><small>숨김 목록 보기 →</small></button></div>}</section>}
        {section === 'reports' && <>
        <div className="moderation-filters" role="tablist" aria-label="신고 상태 필터">{filters.map((value) => <button key={value} type="button" role="tab" aria-selected={filter === value} className={filter === value ? 'is-active' : ''} onClick={() => setFilter(value)}>{label(value)}</button>)}</div>
        {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => { if (retryAction) retryAction(); else void refresh(); }}>{retryAction ? '작업 다시 시도' : '다시 시도'}</button></div>}
        {loading ? <div className="home-feed-loading" role="status">신고를 불러오는 중…</div> : <div className="moderation-layout">
          <section className="moderation-list" aria-label="신고 목록">
            {reports.length ? reports.map((report) => <button key={report.id} type="button" className={`moderation-report-row${selectedId === report.id ? ' is-active' : ''}`} aria-pressed={selectedId === report.id} onClick={() => setSelectedId(report.id)}><span className={`moderation-status is-${report.status}`}>{label(report.status)}</span><strong>{report.reason.split('\n')[0]}</strong><span>{report.target_type.replace('_', ' ')} · {report.reporter_id ? `@${report.reporter_id.slice(0, 8)}` : '탈퇴한 회원'}</span><small>{new Date(report.created_at).toLocaleString('ko-KR')}</small></button>) : <div className="moderation-empty"><h2>{filter === 'all' ? '신고 내역이 없습니다' : `${label(filter)} 신고가 없습니다`}</h2><p>새 신고가 접수되면 여기에 표시됩니다.</p></div>}
          </section>
          {selected && <article className="moderation-detail" aria-label="신고 상세">
            <header><div><span className={`moderation-status is-${selected.status}`}>{label(selected.status)}</span><h2>{selected.target_type.replace('_', ' ')} 신고</h2><p>{new Date(selected.created_at).toLocaleString('ko-KR')} 접수</p></div><span className="moderation-reporter">신고자 {selected.reporter_id ? `@${selected.reporter_id.slice(0, 8)}` : '탈퇴한 회원'}</span></header>
            <dl><div><dt>신고 사유</dt><dd>{selected.reason}</dd></div><div><dt>작성자 ID</dt><dd>{authorId(selected)}</dd></div><div><dt>대상 ID</dt><dd>{selected.target_id}</dd></div></dl>
            <section className="moderation-original"><h3>신고 접수 당시 원본</h3><pre>{originalText(selected)}</pre>{selected.media.map((item) => item.media_type === 'image' ? <img key={item.url} src={item.url} alt="신고된 원본 이미지" /> : <video key={item.url} src={item.url} controls playsInline preload="metadata" aria-label="신고된 원본 동영상" />)}<p>작성자가 게시물을 수정하거나 삭제해도 접수 당시 원본은 신고 기록에 보존됩니다.</p></section>
            <footer className="moderation-actions">{selected.status !== 'reviewing' && <button type="button" disabled={busy} onClick={() => void changeStatus('reviewing')}>검토 시작</button>}{selected.status !== 'resolved' && <button type="button" disabled={busy} onClick={() => void changeStatus('resolved')}>처리 완료</button>}{selected.status !== 'dismissed' && <button className="is-danger" type="button" disabled={busy} onClick={() => void changeStatus('dismissed')}>신고 기각</button>}</footer>
          </article>}
        </div>}
        </>}
        {section === 'content' && <>
          <div className="moderation-filters" aria-label="게시물 필터">{(['all', 'visible', 'hidden'] as const).map((value) => <button key={value} type="button" aria-pressed={contentFilter === value} className={contentFilter === value ? 'is-active' : ''} onClick={() => setContentFilter(value)}>{{ all: '전체', visible: '공개 중', hidden: '숨김' }[value]}</button>)}<label className="moderation-sort">정렬 <select aria-label="게시물 정렬" value={contentSort} onChange={(event) => setContentSort(event.target.value as typeof contentSort)}><option value="recent">최신순</option><option value="likes">좋아요순</option><option value="views">조회순</option><option value="comments">댓글순</option></select></label></div>
          {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => { if (retryAction) retryAction(); else setContentRetry((retry) => retry + 1); }}>{retryAction ? '작업 다시 시도' : '다시 시도'}</button></div>}
          {contentLoading ? <div className="home-feed-loading" role="status">게시물을 불러오는 중…</div> : <div className="moderation-layout"><section className="moderation-list" aria-label="게시물 목록">{content.length ? content.map((post) => <button key={post.id} type="button" className={`moderation-report-row${selectedPostId === post.id ? ' is-active' : ''}`} aria-pressed={selectedPostId === post.id} onClick={() => setSelectedPostId(post.id)}><span className={`moderation-status is-${post.moderation_status === 'visible' ? 'resolved' : 'dismissed'}`}>{post.moderation_status === 'visible' ? '공개 중' : '숨김'}</span><strong>{post.body || '미디어 게시물'}</strong><span>@{post.author} · {post.visibility}</span><small>좋아요 {post.likes} · 조회 {post.views} · 댓글 {post.comments}</small></button>) : <div className="moderation-empty"><h2>게시물이 없습니다</h2><p>선택한 조건에 해당하는 게시물이 없습니다.</p></div>}</section>
            {selectedPost && <article className="moderation-detail" aria-label="게시물 상세"><header><div><span className={`moderation-status is-${selectedPost.moderation_status === 'visible' ? 'resolved' : 'dismissed'}`}>{selectedPost.moderation_status === 'visible' ? '공개 중' : '숨김'}</span><h2>@{selectedPost.author}</h2><p>{new Date(selectedPost.created_at).toLocaleString('ko-KR')} · {selectedPost.visibility}</p></div></header><section className="moderation-original"><h3>게시물 내용</h3><pre>{selectedPost.body || '텍스트 내용 없음'}</pre>{selectedPost.media.map((item) => item.media_type === 'image' ? <img key={item.url} src={item.url} alt="게시물 이미지 미리보기" /> : <video key={item.url} src={item.url} controls playsInline preload="metadata" aria-label="게시물 동영상 미리보기" />)}<p>좋아요 {selectedPost.likes} · 조회 {selectedPost.views} · 댓글 {selectedPost.comments}</p></section><footer className="moderation-actions"><button type="button" disabled={busy} onClick={() => void togglePost(selectedPost)}>{selectedPost.moderation_status === 'visible' ? '게시물 숨기기' : '게시물 복구'}</button></footer></article>}
          </div>}
        </>}
        {section === 'members' && <>
          <div className="moderation-filters" aria-label="회원 상태 필터">{(['all', 'active', 'suspended'] as const).map((value) => <button key={value} type="button" aria-pressed={memberFilter === value} className={memberFilter === value ? 'is-active' : ''} onClick={() => setMemberFilter(value)}>{label(value)}</button>)}</div>
          {error && <div className="home-feed-alert" role="alert"><span>{error}</span><button type="button" onClick={() => { if (retryAction) retryAction(); else setMemberRetry((retry) => retry + 1); }}>{retryAction ? '작업 다시 시도' : '다시 시도'}</button></div>}
          {membersLoading ? <div className="home-feed-loading" role="status">회원을 불러오는 중…</div> : <div className="moderation-layout"><section className="moderation-list" aria-label="회원 목록">{filteredMembers.length ? filteredMembers.map((member) => <button key={member.id} type="button" className={`moderation-report-row${selectedMemberId === member.id ? ' is-active' : ''}`} aria-pressed={selectedMemberId === member.id} onClick={() => setSelectedMemberId(member.id)}><span className={`moderation-status is-${member.status === 'active' ? 'resolved' : 'dismissed'}`}>{label(member.status)}</span><strong>{member.displayName}</strong><span>@{member.username || 'unknown'} · {member.email}</span><small>가입 {new Date(member.createdAt).toLocaleDateString('ko-KR')}{member.lastSignInAt ? ` · 최근 로그인 ${new Date(member.lastSignInAt).toLocaleDateString('ko-KR')}` : ''}</small></button>) : <div className="moderation-empty"><h2>회원이 없습니다</h2><p>다음 페이지가 있으면 이동해 목록을 더 불러오세요.</p></div>}</section>
            {selectedMember && <article className="moderation-detail" aria-label="회원 상세"><header><div><span className={`moderation-status is-${selectedMember.status === 'active' ? 'resolved' : 'dismissed'}`}>{label(selectedMember.status)}</span><h2>{selectedMember.displayName}</h2><p>@{selectedMember.username || 'unknown'} · {selectedMember.email}</p></div></header><dl><div><dt>가입일</dt><dd>{new Date(selectedMember.createdAt).toLocaleString('ko-KR')}</dd></div><div><dt>최근 로그인</dt><dd>{selectedMember.lastSignInAt ? new Date(selectedMember.lastSignInAt).toLocaleString('ko-KR') : '기록 없음'}</dd></div><div><dt>프로필 공개 범위</dt><dd>{selectedMember.visibility}</dd></div><div><dt>프로필 소개</dt><dd>{selectedMember.bio || '소개 없음'}</dd></div></dl><footer className="moderation-actions">{selectedMember.status === 'active' ? <button className="is-danger" type="button" disabled={busy} onClick={() => void setMemberStatus(selectedMember, 'suspended')}>계정 정지</button> : <button type="button" disabled={busy} onClick={() => void setMemberStatus(selectedMember, 'active')}>계정 복구</button>}</footer></article>}
          </div>}
          <div className="moderation-pagination"><button type="button" disabled={memberPage <= 1 || membersLoading} onClick={() => setMemberPage((page) => Math.max(1, page - 1))}>이전</button><span>{memberPage} 페이지</span><button type="button" disabled={!membersHaveMore || membersLoading} onClick={() => setMemberPage((page) => page + 1)}>다음</button></div>
        </>}
        <section className="moderation-audit" aria-label="관리자 작업 기록"><h2>최근 관리자 작업</h2>{auditError && <p role="alert">{auditError}</p>}{audit.length ? <ul>{audit.map((entry) => <li key={entry.id}><span className={`moderation-status is-${['open', 'reviewing', 'resolved', 'dismissed'].includes(entry.new_status) ? entry.new_status : entry.new_status === 'visible' || entry.new_status === 'active' ? 'resolved' : 'dismissed'}`}>{label(entry.new_status)}</span><span>{entry.action === 'post_visibility_updated' ? `게시물 공개 상태: ${label(entry.previous_status)} → ${label(entry.new_status)}` : entry.action === 'member_status_updated' ? `회원 상태: ${label(entry.previous_status)} → ${label(entry.new_status)}` : `신고 상태: ${label(entry.previous_status)} → ${label(entry.new_status)}`}</span><small>{entry.actor_id ? `관리자 ${entry.actor_id.slice(0, 8)}` : '탈퇴한 관리자'} · {new Date(entry.created_at).toLocaleString('ko-KR')}</small></li>)}</ul> : <p>기록된 관리자 작업이 없습니다.</p>}</section>
      </main>
    </div>
  );
}

export default ModerationDashboard;


