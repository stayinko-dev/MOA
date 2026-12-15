import { describe, expect, it } from 'vitest';
import {
  buildCelebrationShareText, buildMeetupChangeNotice,
  buildWelcomeTemplateMessage, celebrationCard,
  isWelcomeAnnouncement, latestMeetupChange,
  meetupChangeError, parseMeetupChangeNotice,
  summarizeBatch37AdminMetrics,
} from './batch37Tools';

const NOW = new Date('2026-12-16T09:00:00+09:00');
const START = '2026-12-20T10:00:00.000Z';
const NEW_START = '2026-12-27T10:00:00.000Z';

describe('meetup change notice', () => {
  it('validates cancel and postpone times', () => {
    expect(meetupChangeError({
      kind: 'cancel', startsAt: START, now: NOW,
    })).toBeNull();
    expect(meetupChangeError({
      kind: 'postpone', startsAt: START, now: NOW,
    })).toBe('new-time-required');
    expect(meetupChangeError({
      kind: 'postpone', startsAt: START,
      newStartsAt: '2026-12-15T10:00:00.000Z', now: NOW,
    })).toBe('new-time-past');
    expect(meetupChangeError({
      kind: 'postpone', startsAt: START,
      newStartsAt: START, now: NOW,
    })).toBe('new-time-same');
    expect(meetupChangeError({
      kind: 'postpone', startsAt: START,
      newStartsAt: NEW_START, now: NOW,
    })).toBeNull();
    expect(meetupChangeError({
      kind: 'cancel', startsAt: '2026-12-01T10:00:00.000Z', now: NOW,
    })).toBe('past-meetup');
  });

  it('builds and parses a structured notice round-trip', () => {
    const body = buildMeetupChangeNotice({
      kind: 'postpone',
      reason: 'weather',
      headline: '연기됐어요',
      detail: '준비물은 그대로예요.',
      originalStartsAt: START,
      newStartsAt: NEW_START,
    });
    expect(body).toContain('#MOAMeetupChange');
    const parsed = parseMeetupChangeNotice(
      body, '2026-12-16T01:00:00.000Z');
    expect(parsed).toMatchObject({
      kind: 'postpone',
      reason: 'weather',
      originalStartsAt: START,
      newStartsAt: NEW_START,
    });
    expect(parseMeetupChangeNotice('일반 공지', START)).toBeNull();
    expect(parseMeetupChangeNotice(
      '#MOAMeetupChange\nkind=unknown\nfrom=' + START, START,
    )).toBeNull();
  });

  it('shows only the latest notice that still matches', () => {
    const cancel = buildMeetupChangeNotice({
      kind: 'cancel', reason: 'host', headline: '취소',
      detail: '', originalStartsAt: START,
    });
    const postpone = buildMeetupChangeNotice({
      kind: 'postpone', reason: 'venue', headline: '연기',
      detail: '', originalStartsAt: START, newStartsAt: NEW_START,
    });
    const posts = [
      { body: cancel, createdAt: '2026-12-16T01:00:00.000Z' },
      { body: postpone, createdAt: '2026-12-16T02:00:00.000Z' },
    ];
    // After the host moved it, the postpone notice is current.
    expect(latestMeetupChange(posts, NEW_START)?.kind)
      .toBe('postpone');
    // Before the move lands, it is current too.
    expect(latestMeetupChange(posts, START)?.kind).toBe('postpone');
    // Moved again to a third time: the notice is stale.
    expect(latestMeetupChange(
      posts, '2027-01-03T10:00:00.000Z')).toBeNull();
    // A cancel notice for a different start is not current.
    expect(latestMeetupChange(
      [posts[0]], NEW_START)).toBeNull();
    expect(latestMeetupChange([], START)).toBeNull();
  });
});

describe('welcome templates', () => {
  it('fills group and names and appends the marker once', () => {
    const body = buildWelcomeTemplateMessage(
      '{names}님, {group}에 오신 걸 환영해요! {group} 게시판에서 만나요.',
      '연남 독서회', '민지, 준호');
    expect(body).toContain('민지, 준호님, 연남 독서회에');
    expect(body).toContain('#새멤버환영');
    expect(isWelcomeAnnouncement(body)).toBe(true);
    const again = buildWelcomeTemplateMessage(body, '연남 독서회', '민지');
    expect(again.match(/#새멤버환영/g)).toHaveLength(1);
    expect(buildWelcomeTemplateMessage('  ', '그룹', '이름')).toBe('');
    expect(isWelcomeAnnouncement('일반 글')).toBe(false);
  });
});

describe('celebration card', () => {
  it('requires real completion and excludes seed', () => {
    const done = celebrationCard({
      completedByMe: true, myCheckinCount: 14, totalDays: 14,
      myStreak: 9, participantCount: 23, rank: 2,
    });
    expect(done).toMatchObject({
      eligible: true, days: 14, streak: 9, rank: 2,
    });
    expect(celebrationCard({
      seed: true, completedByMe: true, myCheckinCount: 14,
      totalDays: 14, myStreak: 14, participantCount: 3,
    }).eligible).toBe(false);
    // Badge flag alone is not enough when counts disagree.
    expect(celebrationCard({
      completedByMe: true, myCheckinCount: 10, totalDays: 14,
      myStreak: 4, participantCount: 23,
    }).eligible).toBe(false);
    expect(celebrationCard({
      completedByMe: false, myCheckinCount: 0, totalDays: 0,
      myStreak: 0, participantCount: 0,
    })).toMatchObject({ eligible: false, days: 0, rank: null });
  });

  it('fills the share text from real counts', () => {
    const card = celebrationCard({
      completedByMe: true, myCheckinCount: 14, totalDays: 14,
      myStreak: 9, participantCount: 23,
    });
    expect(buildCelebrationShareText(
      '“{title}” 완주 {days}/{total} 최장 {streak} 참가자 {participants}',
      { title: '아침 산책', card },
    )).toBe('“아침 산책” 완주 14/14 최장 9 참가자 23');
  });
});

describe('batch37 admin metrics', () => {
  it('counts notices, welcomes, new members, completers', () => {
    const cancel = buildMeetupChangeNotice({
      kind: 'cancel', reason: 'host', headline: '취소',
      detail: '', originalStartsAt: START,
    });
    const postpone = buildMeetupChangeNotice({
      kind: 'postpone', reason: 'weather', headline: '연기',
      detail: '', originalStartsAt: START, newStartsAt: NEW_START,
    });
    const metrics = summarizeBatch37AdminMetrics({
      boardPosts: [
        { body: cancel, createdAt: '2026-12-10T00:00:00.000Z', communityId: 'g1' },
        { body: postpone, createdAt: '2026-12-11T00:00:00.000Z', communityId: 'g1' },
        // Older than 90 days: not counted.
        { body: cancel, createdAt: '2026-08-01T00:00:00.000Z', communityId: 'g2' },
        { body: '환영해요\n\n#새멤버환영', createdAt: '2026-12-12T00:00:00.000Z', communityId: 'g1' },
        { body: '환영해요\n\n#새멤버환영', createdAt: '2026-12-13T00:00:00.000Z', communityId: 'g3' },
        { body: '일반 공지', createdAt: '2026-12-13T00:00:00.000Z', communityId: 'g1' },
      ],
      memberships: [
        { joinedAt: '2026-12-15T00:00:00.000Z', role: 'member' },
        { joinedAt: '2026-12-14T00:00:00.000Z', role: 'host' },
        { joinedAt: '2026-11-01T00:00:00.000Z', role: 'member' },
      ],
      challenges: [
        { endsOn: '2026-12-01', totalDays: 14, checkinsByMember: [14, 14, 9] },
        { endsOn: '2026-12-20', totalDays: 14, checkinsByMember: [14] },
      ],
      now: NOW,
    });
    expect(metrics).toEqual({
      changeNotices90d: 2,
      changeCancels90d: 1,
      changePostpones90d: 1,
      welcomeAnnouncements90d: 2,
      welcomeGroups90d: 2,
      welcomeNewMembers7d: 1,
      celebrationEndedChallenges: 1,
      celebrationCompleters: 2,
      celebrationCheckins: 37,
    });
  });

  it('keeps unreadable inputs null, never fake zero', () => {
    const metrics = summarizeBatch37AdminMetrics({
      boardPosts: null, memberships: null, challenges: null, now: NOW,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
