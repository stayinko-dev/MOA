import { describe, expect, it } from 'vitest';
import {
  buildRosterShareText, canShareRoster, markAnnouncementsRead,
  parseAnnouncementReadState, parseRestDates,
  summarizeAnnouncementReads, summarizeBatch29AdminMetrics,
  summarizeStreakRest, toggleRestDate,
} from './batch29Tools';

const labels = {
  heading: '{title} 참석자 명단',
  when: '일시: {when}',
  place: '장소: {place}',
  going: '참석 {count}명',
  waitlisted: '대기 {count}명',
  footer: 'MOAFANS에서 공유했어요.',
};

describe('roster sharing', () => {
  it('shares going names only, waitlist as a count', () => {
    const text = buildRosterShareText({
      title: '한강 러닝',
      whenText: '토요일 오전 7시',
      location: '여의도',
      going: [
        { displayName: '미나', username: 'mina' },
        { displayName: '미나', username: 'mina' },
        { displayName: '', username: 'jun' },
        { displayName: '', username: '' },
      ],
      waitlistedCount: 2,
      labels,
    });
    expect(text).toContain('한강 러닝 참석자 명단');
    expect(text).toContain('참석 2명');
    expect(text).toContain('1. 미나 (@mina)');
    expect(text).toContain('2. jun');
    expect(text).toContain('대기 2명');
  });

  it('omits the place line and waitlist when absent', () => {
    const text = buildRosterShareText({
      title: '독서 모임',
      whenText: '일요일',
      location: '  ',
      going: [{ displayName: '수아', username: '' }],
      waitlistedCount: 0,
      labels,
    });
    expect(text).not.toContain('장소:');
    expect(text).not.toContain('대기');
  });

  it('only participants of real meetups can share', () => {
    expect(canShareRoster({
      iAmParticipant: true, goingCount: 3,
    })).toBe(true);
    expect(canShareRoster({
      iAmParticipant: false, goingCount: 3,
    })).toBe(false);
    expect(canShareRoster({
      sample: true, iAmParticipant: true, goingCount: 3,
    })).toBe(false);
    expect(canShareRoster({
      seed: true, iAmParticipant: true, goingCount: 3,
    })).toBe(false);
    expect(canShareRoster({
      iAmParticipant: true, goingCount: 0,
    })).toBe(false);
  });
});

describe('announcement read state', () => {
  const rows = [
    { id: 'a', createdAt: '2026-12-10T00:00:00Z', mine: false },
    { id: 'b', createdAt: '2026-12-14T00:00:00Z', mine: false },
    { id: 'c', createdAt: '2026-12-15T00:00:00Z', mine: true },
  ];

  it('first visit has no unread backlog', () => {
    const summary = summarizeAnnouncementReads(rows, null);
    expect(summary.firstVisit).toBe(true);
    expect(summary.unreadCount).toBe(0);
    expect(summary.totalCount).toBe(3);
  });

  it('counts only post-baseline unread, never my own', () => {
    const summary = summarizeAnnouncementReads(rows, {
      baselineAt: '2026-12-12T00:00:00Z',
      readIds: [],
    });
    expect(summary.unreadIds).toEqual(['b']);
    const read = summarizeAnnouncementReads(rows, {
      baselineAt: '2026-12-12T00:00:00Z',
      readIds: ['b'],
    });
    expect(read.unreadCount).toBe(0);
  });

  it('marking read keeps the baseline and round-trips', () => {
    const state = markAnnouncementsRead(
      rows,
      { baselineAt: '2026-12-12T00:00:00Z', readIds: [] },
      new Date('2026-12-15T12:00:00Z'),
    );
    expect(state.baselineAt).toBe('2026-12-12T00:00:00Z');
    expect(summarizeAnnouncementReads(rows, state).unreadCount)
      .toBe(0);
    expect(parseAnnouncementReadState(JSON.stringify(state)))
      .toEqual(state);
    expect(parseAnnouncementReadState('nope')).toBeNull();
    expect(parseAnnouncementReadState(null)).toBeNull();
  });
});

describe('streak rest days', () => {
  const base = {
    startsOn: '2026-12-01',
    endsOn: '2026-12-31',
    phase: 'active' as const,
    today: '2026-12-15',
  };
  const week = [
    '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10',
    '2026-12-11', '2026-12-12', '2026-12-13',
  ];

  it('earns a credit per 7 check-ins and can bridge yesterday', () => {
    const summary = summarizeStreakRest({
      ...base, checkedDates: week, restDates: [],
    });
    expect(summary.earnedCredits).toBe(1);
    expect(summary.availableCredits).toBe(1);
    expect(summary.rawStreak).toBe(0);
    expect(summary.canRestYesterday).toBe(true);
    expect(summary.canRestToday).toBe(false);
  });

  it('a rest day bridges the protected streak, not the raw one', () => {
    const summary = summarizeStreakRest({
      ...base,
      checkedDates: [...week, '2026-12-15'],
      restDates: ['2026-12-14'],
    });
    expect(summary.rawStreak).toBe(1);
    expect(summary.protectedStreak).toBe(9);
    expect(summary.usedCredits).toBe(1);
    expect(summary.availableCredits).toBe(0);
  });

  it('rest on a check-in day or outside the period is invalid', () => {
    const summary = summarizeStreakRest({
      ...base,
      checkedDates: week,
      restDates: ['2026-12-13', '2026-11-30', '2026-12-20'],
    });
    expect(summary.validRestDates).toEqual([]);
    expect(summary.usedCredits).toBe(0);
  });

  it('no credit without 7 check-ins; bank is capped', () => {
    const few = summarizeStreakRest({
      ...base,
      checkedDates: week.slice(0, 6),
      restDates: [],
    });
    expect(few.availableCredits).toBe(0);
    expect(few.canRestYesterday).toBe(false);
    const many = summarizeStreakRest({
      ...base,
      checkedDates: Array.from({ length: 28 }, (_, i) =>
        `2026-11-${String(i + 1).padStart(2, '0')}`),
      startsOn: '2026-11-01',
      restDates: [],
    });
    expect(many.earnedCredits).toBe(4);
    expect(many.availableCredits).toBe(3);
  });

  it('toggle and parse rest dates', () => {
    expect(toggleRestDate([], '2026-12-14'))
      .toEqual(['2026-12-14']);
    expect(toggleRestDate(['2026-12-14'], '2026-12-14'))
      .toEqual([]);
    expect(parseRestDates('["2026-12-14","x",3]'))
      .toEqual(['2026-12-14']);
    expect(parseRestDates('nope')).toEqual([]);
  });
});

describe('admin metrics', () => {
  it('aggregates counts only and skips seed rows', () => {
    const metrics = summarizeBatch29AdminMetrics({
      upcomingMeetups: [
        { seed: false, goingMemberIds: ['a', 'b'] },
        { seed: false, goingMemberIds: ['b', 'c', 'd'] },
        { seed: true, goingMemberIds: ['x'] },
        { seed: false, goingMemberIds: [] },
      ],
      announcements7d: [
        {
          communityId: 'g1', authorId: 'a',
          createdAt: '2026-12-14T00:00:00Z',
        },
        {
          communityId: 'g1', authorId: 'b',
          createdAt: '2026-12-01T00:00:00Z',
        },
      ],
      activeChallenges: [{
        startsOn: '2026-12-01',
        endsOn: '2026-12-31',
        seed: false,
        participants: [
          {
            checkedDates: [
              '2026-12-09', '2026-12-10', '2026-12-11',
              '2026-12-12', '2026-12-13', '2026-12-14',
            ],
          },
          {
            checkedDates: [
              '2026-12-08', '2026-12-09', '2026-12-10',
              '2026-12-11', '2026-12-12', '2026-12-13',
              '2026-12-14', '2026-12-15',
            ],
          },
        ],
      }],
      today: '2026-12-15',
      now: new Date('2026-12-15T12:00:00Z'),
    });
    expect(metrics.rosterShareableMeetupsUpcoming).toBe(2);
    expect(metrics.rosterGoingMembersUpcoming).toBe(4);
    expect(metrics.rosterLargestUpcoming).toBe(3);
    expect(metrics.groupAnnouncements7d).toBe(1);
    expect(metrics.groupsWithAnnouncements7d).toBe(1);
    expect(metrics.announcementAuthors7d).toBe(1);
    expect(metrics.challengeStreakAtRiskMembers).toBe(1);
    expect(metrics.challengeRestEligibleMembers).toBe(1);
    expect(metrics.challengeLongStreakMembers).toBe(1);
  });

  it('null inputs stay null, never fake zeros', () => {
    const metrics = summarizeBatch29AdminMetrics({
      upcomingMeetups: null,
      announcements7d: null,
      activeChallenges: null,
      today: '2026-12-15',
    });
    expect(Object.values(metrics).every((v) => v === null))
      .toBe(true);
  });
});
