import { describe, expect, it } from 'vitest';
import {
  appendCheerPhrase, buildGroupReportText, parseReviewSnooze,
  reviewSnoozeUntil, summarizeBatch46AdminMetrics, summarizeCheers,
  summarizeReviewRequests, type GroupReportLines,
} from './batch46Tools';

const NOW = new Date('2026-12-16T12:00:00.000Z');
const daysAgo = (days: number) => new Date(
  NOW.getTime() - days * 86_400_000).toISOString();

describe('review request inbox', () => {
  const rows = [
    {
      id: 'n1', type: 'review_request', eventId: 'e1',
      targetLabel: '한강 러닝', read: false, createdAt: daysAgo(5),
    },
    {
      id: 'n2', type: 'review_request', eventId: 'e2',
      targetLabel: '  북클럽 ', read: false, createdAt: daysAgo(1),
    },
    {
      id: 'n3', type: 'review_request', eventId: 'e3',
      targetLabel: null, read: true, createdAt: daysAgo(9),
    },
    {
      id: 'n4', type: 'like', eventId: null,
      targetLabel: null, read: false, createdAt: daysAgo(0),
    },
    {
      id: 'n1', type: 'review_request', eventId: 'e1',
      targetLabel: '한강 러닝', read: false, createdAt: daysAgo(5),
    },
  ];

  it('keeps unread first, oldest first, deduped', () => {
    const inbox = summarizeReviewRequests({
      notifications: rows, now: NOW,
    });
    expect(inbox.total).toBe(3);
    expect(inbox.unread).toBe(2);
    expect(inbox.oldestUnreadDays).toBe(5);
    expect(inbox.items.map((item) => item.id))
      .toEqual(['n1', 'n2', 'n3']);
    expect(inbox.items[1].targetLabel).toBe('북클럽');
    expect(inbox.visible).toBe(true);
  });

  it('hides while snoozed and shows again after', () => {
    const until = reviewSnoozeUntil(NOW);
    expect(until - NOW.getTime()).toBe(3 * 86_400_000);
    expect(summarizeReviewRequests({
      notifications: rows, snoozedUntil: until, now: NOW,
    }).visible).toBe(false);
    expect(summarizeReviewRequests({
      notifications: rows,
      snoozedUntil: until,
      now: new Date(until + 1),
    }).visible).toBe(true);
  });

  it('stays hidden with nothing unread and parses snooze junk', () => {
    const inbox = summarizeReviewRequests({
      notifications: rows.filter((row) => row.read), now: NOW,
    });
    expect(inbox.visible).toBe(false);
    expect(inbox.oldestUnreadDays).toBeNull();
    expect(parseReviewSnooze(null)).toBe(0);
    expect(parseReviewSnooze('junk')).toBe(0);
    expect(parseReviewSnooze('-5')).toBe(0);
    expect(parseReviewSnooze('123')).toBe(123);
  });
});

const LINES: GroupReportLines = {
  title: '{group} · {month} 활동 리포트',
  quiet: '조용한 달이었어요.',
  posts: '게시판 글: {count}개 ({delta})',
  meetups: '모임: {count}개 ({delta})',
  authors: '글 쓴 멤버: {count}명',
  newMembers: '새 멤버: {count}명',
  photoPosts: '사진 글: {count}개',
  going: '모임 참석 신청: {count}명',
  topCategory: '가장 활발한 게시판: {category} ({count}개)',
  deltaUp: '지난달보다 +{count}',
  deltaDown: '지난달보다 -{count}',
  deltaSame: '지난달과 같음',
  footer: '— MOAFANS에서 공유',
};

describe('group report share text', () => {
  it('renders aggregates with deltas and top category', () => {
    const text = buildGroupReportText({
      groupName: '한강 러닝 크루',
      monthLabel: '2026년 12월',
      posts: 12, postsDelta: 4,
      meetups: 3, meetupsDelta: -1,
      authors: 8, newMembers: 5, photoPosts: 6, goingTotal: 21,
      topCategoryLabel: '사진', topCategoryCount: 6,
      quiet: false,
    }, LINES);
    expect(text).toContain('한강 러닝 크루 · 2026년 12월 활동 리포트');
    expect(text).toContain('게시판 글: 12개 (지난달보다 +4)');
    expect(text).toContain('모임: 3개 (지난달보다 -1)');
    expect(text).toContain('가장 활발한 게시판: 사진 (6개)');
    expect(text.endsWith('— MOAFANS에서 공유')).toBe(true);
  });

  it('reports a quiet month in one line, no zero dressing', () => {
    const text = buildGroupReportText({
      groupName: '새 그룹',
      monthLabel: '2026년 12월',
      posts: 0, postsDelta: 0,
      meetups: 0, meetupsDelta: 0,
      authors: 0, newMembers: 0, photoPosts: 0, goingTotal: 0,
      topCategoryLabel: null, topCategoryCount: 0,
      quiet: true,
    }, LINES);
    expect(text.split('\n')).toHaveLength(3);
    expect(text).toContain('조용한 달이었어요.');
    expect(text).not.toContain('0개');
  });
});

describe('cheer comments', () => {
  it('appends a phrase once and caps the length', () => {
    expect(appendCheerPhrase('', '멋져요!')).toBe('멋져요!');
    expect(appendCheerPhrase('오늘도', '멋져요!'))
      .toBe('오늘도 멋져요!');
    expect(appendCheerPhrase('멋져요!', '멋져요!')).toBe('멋져요!');
    expect(appendCheerPhrase('x'.repeat(499), '멋져요!'))
      .toHaveLength(500);
    expect(appendCheerPhrase('그대로', '  ')).toBe('그대로');
  });

  it('summarizes loaded cheers only', () => {
    const summary = summarizeCheers({
      checkinIds: ['c1', 'c2', 'c3'],
      byCheckin: {
        c1: [
          { id: 'a', checkinId: 'c1', userId: 'u1', mine: true },
          { id: 'b', checkinId: 'c1', userId: 'u2', mine: false },
          { id: 'a', checkinId: 'c1', userId: 'u1', mine: true },
        ],
        c2: [
          { id: 'c', checkinId: 'c2', userId: 'u1', mine: true },
        ],
        c9: [
          { id: 'd', checkinId: 'c9', userId: 'u3', mine: false },
        ],
      },
    });
    expect(summary.total).toBe(3);
    expect(summary.cheerers).toBe(2);
    expect(summary.myCount).toBe(2);
    expect(summary.uncheeredCheckins).toBe(1);
    expect(summary.topCheckinId).toBe('c1');
    expect(summary.topCheckinCheers).toBe(2);
  });
});

describe('batch46 admin metrics', () => {
  it('counts windows and distinct members', () => {
    const metrics = summarizeBatch46AdminMetrics({
      now: NOW,
      reviewRequests: [
        { userId: 'u1', readAt: null, createdAt: daysAgo(1) },
        { userId: 'u1', readAt: daysAgo(0), createdAt: daysAgo(2) },
        { userId: 'u2', readAt: null, createdAt: daysAgo(20) },
      ],
      boardPosts: [
        { communityId: 'g1', createdAt: daysAgo(3) },
        { communityId: 'g1', createdAt: daysAgo(10) },
        { communityId: 'g2', createdAt: daysAgo(40) },
      ],
      newMembers: [
        { joinedAt: daysAgo(5) },
        { joinedAt: daysAgo(60) },
        { joinedAt: null },
      ],
      cheers: [
        { userId: 'u1', checkinId: 'c1', createdAt: daysAgo(1) },
        { userId: 'u2', checkinId: 'c1', createdAt: daysAgo(2) },
        { userId: 'u3', checkinId: 'c2', createdAt: daysAgo(9) },
      ],
    });
    expect(metrics.reviewRequests7d).toBe(2);
    expect(metrics.reviewRequestUnread).toBe(2);
    expect(metrics.reviewRequestMembers7d).toBe(1);
    expect(metrics.reportGroups30d).toBe(1);
    expect(metrics.reportBoardPosts30d).toBe(2);
    expect(metrics.reportNewMembers30d).toBe(1);
    expect(metrics.cheerComments7d).toBe(2);
    expect(metrics.cheerAuthors7d).toBe(2);
    expect(metrics.cheeredCheckins7d).toBe(1);
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    const metrics = summarizeBatch46AdminMetrics({
      now: NOW,
      reviewRequests: null,
      boardPosts: null,
      newMembers: null,
      cheers: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
