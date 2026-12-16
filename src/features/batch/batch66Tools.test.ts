import { describe, expect, it } from 'vitest';
import {
  BATCH66_ADMIN_UNAVAILABLE, summarizeAttendeeRegionMatch,
  summarizeBatch66AdminMetrics, summarizeBoardReviews,
  summarizeGroupActivityRank, summarizeMeetupReasonBoost,
  summarizeMyGroupMeetups, summarizeStreakHighlights,
} from './batch66Tools';

const NOW = new Date('2026-12-16T12:00:00');
const DAY = 86_400_000;
const at = (daysAgo: number) =>
  new Date(NOW.getTime() - daysAgo * DAY).toISOString();
const ahead = (days: number) =>
  new Date(NOW.getTime() + days * DAY).toISOString();

describe('summarizeMeetupReasonBoost', () => {
  const base = {
    location: '서울 강남', capacity: 10, goingCount: 2,
    priceKrw: 0, member: false, joinPolicy: 'open',
    rsvpedByMe: false, mine: false, sample: false,
  };
  it('ranks interest and same region first with reasons', () => {
    const summary = summarizeMeetupReasonBoost({
      meetups: [
        { ...base, id: 'a', title: '사진 산책', topic: 'photo',
          startsAt: ahead(3) },
        { ...base, id: 'b', title: '독서', topic: 'book',
          startsAt: ahead(20), location: '부산 해운대',
          priceKrw: 5000, joinPolicy: 'approval', goingCount: 6 },
        { ...base, id: 'c', title: '샘플', topic: 'photo',
          startsAt: ahead(1), sample: true },
        { ...base, id: 'd', title: '내 모임', topic: 'photo',
          startsAt: ahead(1), mine: true },
        { ...base, id: 'e', title: '지난 모임', topic: 'photo',
          startsAt: at(1) },
      ],
      interests: ['photo'],
      city: '서울',
      activityWeights: {},
      now: NOW,
    });
    expect(summary.rows[0].id).toBe('a');
    expect(summary.rows[0].reasons.map((r) => r.kind))
      .toContain('interest');
    expect(summary.rows[0].reasons.map((r) => r.kind))
      .toContain('sameRegion');
    expect(summary.candidates).toBe(2);
    expect(summary.withInterest).toBe(1);
    expect(summary.free).toBe(1);
    expect(summary.quiet).toBe(false);
  });
  it('uses activity topics when no interest matches', () => {
    const summary = summarizeMeetupReasonBoost({
      meetups: [{ ...base, id: 'a', title: '러닝', topic: 'run',
        startsAt: ahead(30), location: null, priceKrw: 1000,
        joinPolicy: 'approval' }],
      interests: [],
      city: '',
      activityWeights: { run: 3 },
      now: NOW,
    });
    expect(summary.rows[0].reasons.map((r) => r.kind))
      .toEqual(['activity']);
  });
});

describe('summarizeGroupActivityRank', () => {
  it('ranks by upcoming meetups and excludes seed/archived', () => {
    const summary = summarizeGroupActivityRank({
      groups: [
        { id: 'g1', name: '사진', topic: 'photo', joinPolicy: 'open',
          memberCount: 50, upcomingCount: 3, pastCount: 5,
          nextStartsAt: ahead(2), member: true, sample: false,
          status: 'active', createdAt: at(100) },
        { id: 'g2', name: '독서', topic: 'book', joinPolicy: 'open',
          memberCount: null, upcomingCount: 0, pastCount: 1,
          nextStartsAt: null, member: false, sample: false,
          status: 'active', createdAt: at(5) },
        { id: 'g3', name: '시드', topic: 'book', joinPolicy: 'open',
          memberCount: 9, upcomingCount: 9, pastCount: 9,
          nextStartsAt: ahead(1), member: false, sample: false,
          seed: true, status: 'active' },
        { id: 'g4', name: '보관', topic: 'book', joinPolicy: 'open',
          memberCount: 9, upcomingCount: 9, pastCount: 9,
          nextStartsAt: ahead(1), member: false, sample: false,
          status: 'archived' },
      ],
      now: NOW,
    });
    expect(summary.rows.map((r) => r.id)).toEqual(['g1', 'g2']);
    expect(summary.rows[1].membersKnown).toBeNull();
    expect(summary.rows[1].new30d).toBe(true);
    expect(summary.activeGroups).toBe(2);
    expect(summary.upcoming).toBe(3);
  });
});

describe('summarizeAttendeeRegionMatch', () => {
  it('matches same city and meetup region, unknown stays unknown', () => {
    const summary = summarizeAttendeeRegionMatch({
      attendees: [
        { userId: 'me', displayName: '나', city: '서울',
          interests: ['photo'], mine: true },
        { userId: 'u1', displayName: '가', city: '서울 강남',
          interests: ['photo', 'book'], mine: false },
        { userId: 'u2', displayName: '나2', city: '인천',
          interests: [], mine: false },
        { userId: 'u3', displayName: '다', city: '',
          interests: [], mine: false },
        { userId: 'u4', displayName: '라', city: '부산',
          interests: [], mine: false },
      ],
      myCity: '서울',
      meetupLocation: '인천 송도',
      myInterests: ['photo'],
    });
    expect(summary.attendees).toBe(4);
    expect(summary.rows.map((r) => r.userId)).toEqual(['u1', 'u2']);
    expect(summary.rows[0].sameCity).toBe(true);
    expect(summary.rows[0].sharedInterests).toEqual(['photo']);
    expect(summary.rows[1].meetupRegion).toBe(true);
    expect(summary.unknownCity).toBe(1);
  });
});

describe('summarizeBoardReviews', () => {
  it('keeps review category only, announcements excluded', () => {
    const long = '후기 '.repeat(30);
    const summary = summarizeBoardReviews({
      posts: [
        { id: 'p1', userId: 'u1', displayName: '가', body: long,
          createdAt: at(2), mine: true, kind: 'post',
          category: 'review', photoUrl: 'x' },
        { id: 'p2', userId: 'u2', displayName: '나', body: '좋았어요',
          createdAt: at(40), mine: false, kind: 'post',
          category: 'review', photoUrl: null },
        { id: 'p3', userId: 'u2', displayName: '나', body: '공지',
          createdAt: at(1), mine: false, kind: 'announcement',
          category: 'review', photoUrl: null },
        { id: 'p4', userId: 'u2', displayName: '나', body: '질문',
          createdAt: at(1), mine: false, kind: 'post',
          category: 'question', photoUrl: null },
      ],
      now: NOW,
    });
    expect(summary.reviews).toBe(2);
    expect(summary.rows[0].id).toBe('p1');
    expect(summary.rows[0].excerpt.length).toBe(80);
    expect(summary.last30d).toBe(1);
    expect(summary.withPhoto).toBe(1);
    expect(summary.detailed).toBe(1);
    expect(summary.mine).toBe(1);
  });
});

describe('summarizeStreakHighlights', () => {
  it('counts consecutive days and ignores rejected', () => {
    const day = (offset: number) => {
      const date = new Date(NOW.getTime() - offset * DAY);
      return `${date.getFullYear()}-${
        String(date.getMonth() + 1).padStart(2, '0')}-${
        String(date.getDate()).padStart(2, '0')}`;
    };
    const summary = summarizeStreakHighlights({
      checkins: [
        { userId: 'me', displayName: '나', checkinDate: day(0),
          reviewStatus: 'approved', mine: true },
        { userId: 'me', displayName: '나', checkinDate: day(1),
          reviewStatus: 'approved', mine: true },
        { userId: 'me', displayName: '나', checkinDate: day(2),
          reviewStatus: 'pending', mine: true },
        { userId: 'me', displayName: '나', checkinDate: day(4),
          reviewStatus: 'approved', mine: true },
        { userId: 'u2', displayName: '가', checkinDate: day(10),
          reviewStatus: 'approved', mine: false },
        { userId: 'u2', displayName: '가', checkinDate: day(11),
          reviewStatus: 'rejected', mine: false },
      ],
      participants: [
        { userId: 'me', displayName: '나', mine: true },
        { userId: 'u2', displayName: '가', mine: false },
      ],
      now: NOW,
    });
    expect(summary.rows[0].userId).toBe('me');
    expect(summary.rows[0].longest).toBe(3);
    expect(summary.rows[0].current).toBe(3);
    expect(summary.myCurrent).toBe(3);
    expect(summary.withStreak3Plus).toBe(1);
    expect(summary.checkedToday).toBe(1);
    expect(summary.rows[1].current).toBe(0);
  });
});

describe('summarizeMyGroupMeetups', () => {
  it('summarizes upcoming meetups in my active groups', () => {
    const summary = summarizeMyGroupMeetups({
      groups: [
        { id: 'g1', name: '사진', role: 'member', status: 'active' },
        { id: 'g2', name: '독서', role: 'member', status: 'active' },
        { id: 'g3', name: '대기', role: 'member', status: 'pending' },
      ],
      meetups: [
        { id: 'e1', communityId: 'g1', title: '산책',
          startsAt: ahead(3), myStatus: 'going', hosting: false },
        { id: 'e2', communityId: 'g1', title: '전시',
          startsAt: ahead(20), myStatus: 'waitlisted', hosting: true },
        { id: 'e3', communityId: 'g3', title: '남의 그룹',
          startsAt: ahead(1), myStatus: 'going', hosting: false },
        { id: 'e4', communityId: 'g2', title: '지난 모임',
          startsAt: at(1), myStatus: 'going', hosting: false },
        { id: 'e5', communityId: 'g2', title: '시드',
          startsAt: ahead(2), myStatus: '', hosting: false, seed: true },
      ],
      now: NOW,
    });
    expect(summary.groups).toBe(2);
    expect(summary.upcoming30d).toBe(2);
    expect(summary.next7d).toBe(1);
    expect(summary.myGoing).toBe(1);
    expect(summary.myWaitlisted).toBe(1);
    expect(summary.hosting).toBe(1);
    expect(summary.quietGroups).toBe(1);
    expect(summary.nextMeetup?.title).toBe('산책');
    expect(summary.rows[0].groupId).toBe('g1');
  });
});

describe('summarizeBatch66AdminMetrics', () => {
  it('keeps unreadable inputs null instead of fake zero', () => {
    const metrics = summarizeBatch66AdminMetrics({
      communities: null, events: null, eventPriceKnown: false,
      rsvps: null, memberships: null, profiles: null,
      profileCityKnown: false, boardPosts: null,
      boardCategoryKnown: false, checkins: null, now: NOW,
    });
    expect(metrics).toEqual(BATCH66_ADMIN_UNAVAILABLE);
  });
  it('counts supply without names or bodies', () => {
    const metrics = summarizeBatch66AdminMetrics({
      communities: [
        { id: 'g1', status: 'active', seed: false },
        { id: 'g2', status: 'archived', seed: false },
      ],
      events: [
        { id: 'e1', communityId: 'g1', startsAt: ahead(3),
          priceKrw: 0, seed: false },
        { id: 'e2', communityId: 'g1', startsAt: ahead(30),
          priceKrw: 5000, seed: false },
        { id: 'e3', communityId: 'g1', startsAt: ahead(1),
          priceKrw: 0, seed: true },
      ],
      eventPriceKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'u1', status: 'going' },
        { eventId: 'e1', userId: 'u1', status: 'going' },
      ],
      memberships: [
        { communityId: 'g1', userId: 'u1', status: 'active' },
      ],
      profiles: [
        { id: 'u1', city: '서울', visibility: 'public' },
        { id: 'u2', city: '서울', visibility: 'private' },
      ],
      profileCityKnown: true,
      boardPosts: [
        { communityId: 'g1', userId: 'u1', category: 'review',
          createdAt: at(2) },
        { communityId: 'g1', userId: 'u1', category: 'general',
          createdAt: at(2) },
      ],
      boardCategoryKnown: true,
      checkins: [
        { userId: 'u1', checkinDate: '2026-12-16',
          reviewStatus: 'approved' },
        { userId: 'u1', checkinDate: '2026-12-15',
          reviewStatus: 'approved' },
        { userId: 'u1', checkinDate: '2026-12-14',
          reviewStatus: 'approved' },
      ],
      now: NOW,
    });
    expect(metrics.reasonMeetupsUpcoming).toBe(2);
    expect(metrics.reasonFreeUpcoming).toBe(1);
    expect(metrics.reasonSoonUpcoming).toBe(1);
    expect(metrics.groupRankGroups).toBe(1);
    expect(metrics.groupRankWithUpcoming).toBe(1);
    expect(metrics.regionMatchGoingUpcoming).toBe(1);
    expect(metrics.regionMatchKnownCityMembers).toBe(1);
    expect(metrics.regionMatchCityKinds).toBe(1);
    expect(metrics.boardReviewPosts30d).toBe(1);
    expect(metrics.streakCheckins30d).toBe(3);
    expect(metrics.streakLongMembers).toBe(1);
    expect(metrics.myGroupMeetupActiveGroups).toBe(1);
    expect(metrics.myGroupMeetupsUpcoming).toBe(2);
    expect(metrics.myGroupGoingUpcoming).toBe(1);
  });
});
