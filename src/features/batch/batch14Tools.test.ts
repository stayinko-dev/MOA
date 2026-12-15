import { describe, expect, it } from 'vitest';
import {
  WELCOME_MARKER, buildWelcomeMessage, filterPhotosByMember,
  groupPhotosByDate, latestWelcomeAt, newGroupMembers,
  photoMemberCounts, sharedInterestsWithMe,
  summarizeAttendeeInterests, summarizeBatch14AdminMetrics,
  summarizePhotoCollection, welcomeCoversNewMembers, welcomeNames,
  type PhotoCheckinRow, type WelcomeMemberRow,
} from './batch14Tools';

describe('attendee common interests', () => {
  it('counts only interests shared by 2+ attendees', () => {
    const summary = summarizeAttendeeInterests([
      { userId: 'a', interests: ['hiking', 'cooking'] },
      { userId: 'b', interests: ['hiking', 'photo'] },
      { userId: 'c', interests: ['hiking', 'cooking'] },
      { userId: 'd', interests: [] },
      // Duplicate row for one attendee counts once.
      { userId: 'a', interests: ['hiking', 'cooking'] },
    ]);
    expect(summary.total).toBe(4);
    expect(summary.withInterests).toBe(3);
    expect(summary.common).toEqual([
      { topic: 'hiking', count: 3, sharePercent: 100 },
      { topic: 'cooking', count: 2, sharePercent: 66.7 },
    ]);
  });

  it('returns no common interest for a lone attendee', () => {
    const summary = summarizeAttendeeInterests([
      { userId: 'a', interests: ['hiking'] },
    ]);
    expect(summary.common).toEqual([]);
    expect(summary.withInterests).toBe(1);
  });

  it('lists shared interests in my profile order', () => {
    expect(sharedInterestsWithMe(
      ['cooking', 'hiking', 'photo'],
      ['photo', 'cooking', 'cooking'],
    )).toEqual(['cooking', 'photo']);
    expect(sharedInterestsWithMe([], ['hiking'])).toEqual([]);
    expect(sharedInterestsWithMe(['hiking'], [])).toEqual([]);
  });
});

const member = (
  patch: Partial<WelcomeMemberRow>,
): WelcomeMemberRow => ({
  userId: 'u1',
  displayName: '미나',
  username: 'mina',
  role: 'member',
  status: 'active',
  joinedAt: '2026-12-14T09:00:00.000Z',
  ...patch,
});

describe('group welcome message', () => {
  const now = new Date('2026-12-15T12:00:00.000Z');

  it('picks active members who joined inside the window', () => {
    const fresh = newGroupMembers([
      member({ userId: 'new', joinedAt: '2026-12-14T09:00:00.000Z' }),
      member({ userId: 'newer', joinedAt: '2026-12-15T09:00:00.000Z' }),
      member({ userId: 'old', joinedAt: '2026-12-01T09:00:00.000Z' }),
      member({ userId: 'pending', status: 'pending' }),
      member({ userId: 'host', role: 'host' }),
      member({ userId: 'me', mine: true }),
      member({ userId: 'nodate', joinedAt: null }),
    ], 7, now);
    expect(fresh.map((row) => row.userId)).toEqual(['newer', 'new']);
  });

  it('caps the name list with an honest overflow count', () => {
    const people = Array.from({ length: 7 }, (_, i) => ({
      displayName: `멤버${i + 1}`, username: `m${i + 1}`,
    }));
    expect(welcomeNames(people.slice(0, 2), '{names} 외 {count}명'))
      .toBe('멤버1, 멤버2');
    expect(welcomeNames(people, '{names} 외 {count}명'))
      .toBe('멤버1, 멤버2, 멤버3, 멤버4, 멤버5 외 2명');
  });

  it('fills the template and appends the marker once', () => {
    const body = buildWelcomeMessage(
      '{names}님, {group}에 오신 걸 환영해요!', '한강 러닝', '미나, 준');
    expect(body).toContain('미나, 준님, 한강 러닝에 오신 걸 환영해요!');
    expect(body).toContain(WELCOME_MARKER);
    expect(buildWelcomeMessage(body, '한강 러닝', '미나')
      .split(WELCOME_MARKER)).toHaveLength(2);
  });

  it('recognises a welcome that already covers the newest member', () => {
    const posts = [
      { body: '일반 글', createdAt: '2026-12-15T10:00:00.000Z' },
      {
        body: `환영해요 ${WELCOME_MARKER}`,
        createdAt: '2026-12-14T10:00:00.000Z',
      },
    ];
    expect(latestWelcomeAt(posts)).toBe('2026-12-14T10:00:00.000Z');
    expect(welcomeCoversNewMembers(posts, [
      member({ joinedAt: '2026-12-14T09:00:00.000Z' }),
    ])).toBe(true);
    expect(welcomeCoversNewMembers(posts, [
      member({ joinedAt: '2026-12-15T09:00:00.000Z' }),
    ])).toBe(false);
    expect(welcomeCoversNewMembers([], [member({})])).toBe(false);
  });
});

const photo = (patch: Partial<PhotoCheckinRow>): PhotoCheckinRow => ({
  id: 'p1',
  userId: 'a',
  displayName: '미나',
  checkinDate: '2026-12-15',
  createdAt: '2026-12-15T09:00:00.000Z',
  ...patch,
});

describe('challenge photo collection', () => {
  const photos = [
    photo({ id: 'p1', checkinDate: '2026-12-14' }),
    photo({
      id: 'p2', checkinDate: '2026-12-15',
      createdAt: '2026-12-15T08:00:00.000Z',
    }),
    photo({
      id: 'p3', userId: 'b', displayName: '준', checkinDate: '2026-12-15',
      createdAt: '2026-12-15T10:00:00.000Z',
    }),
    photo({ id: 'p4', mine: true, checkinDate: '2026-12-15' }),
  ];

  it('counts photos per member, most first', () => {
    expect(photoMemberCounts(photos)).toEqual([
      { userId: 'a', displayName: '미나', count: 3, mine: true },
      { userId: 'b', displayName: '준', count: 1, mine: false },
    ]);
  });

  it('filters by member and keeps everything without a filter', () => {
    expect(filterPhotosByMember(photos, null)).toHaveLength(4);
    expect(filterPhotosByMember(photos, 'b').map((row) => row.id))
      .toEqual(['p3']);
    expect(filterPhotosByMember(photos, 'nobody')).toEqual([]);
  });

  it('groups by date, newest day and photo first', () => {
    const groups = groupPhotosByDate(photos);
    expect(groups.map((group) => group.date))
      .toEqual(['2026-12-15', '2026-12-14']);
    expect(groups[0].photos.map((row) => row.id))
      .toEqual(['p3', 'p4', 'p2']);
  });

  it('summarises the collection without inventing a latest date', () => {
    expect(summarizePhotoCollection(photos)).toEqual({
      total: 4, authors: 2, days: 2, latestDate: '2026-12-15',
    });
    expect(summarizePhotoCollection([])).toEqual({
      total: 0, authors: 0, days: 0, latestDate: null,
    });
  });
});

describe('batch 14 admin metrics', () => {
  const now = new Date('2026-12-15T12:00:00.000Z');

  it('aggregates shared interests, welcomes, and photo check-ins', () => {
    const metrics = summarizeBatch14AdminMetrics({
      upcomingAttendees: [
        { eventId: 'e1', userId: 'a', interests: ['hiking'] },
        { eventId: 'e1', userId: 'b', interests: ['hiking', 'cooking'] },
        { eventId: 'e1', userId: 'c', interests: ['cooking'] },
        { eventId: 'e2', userId: 'a', interests: ['hiking'] },
        { eventId: 'e2', userId: 'd', interests: [] },
      ],
      recentMemberships: [
        { communityId: 'g1', createdAt: '2026-12-14T09:00:00.000Z' },
        { communityId: 'g1', createdAt: '2026-12-13T09:00:00.000Z' },
        { communityId: 'g2', createdAt: '2026-12-01T09:00:00.000Z' },
      ],
      recentBoardPosts: [
        {
          body: `환영해요 ${WELCOME_MARKER}`,
          createdAt: '2026-12-14T09:00:00.000Z',
        },
        { body: '일반 글', createdAt: '2026-12-14T09:00:00.000Z' },
        {
          body: `옛 환영 ${WELCOME_MARKER}`,
          createdAt: '2026-10-01T09:00:00.000Z',
        },
      ],
      photoCheckins: [
        {
          userId: 'a', challengeId: 'c1', checkinDate: '2026-12-15',
          reviewStatus: 'approved',
        },
        {
          userId: 'b', challengeId: 'c1', checkinDate: '2026-12-10',
          reviewStatus: 'pending',
        },
        {
          userId: 'c', challengeId: 'c2', checkinDate: '2026-12-14',
          reviewStatus: 'rejected',
        },
        {
          userId: 'a', challengeId: 'c2', checkinDate: '2026-12-01',
          reviewStatus: 'approved',
        },
      ],
      today: '2026-12-15',
      now,
    });
    expect(metrics).toEqual({
      attendeeCommonMeetupsUpcoming: 1,
      attendeeSharedPairsUpcoming: 2,
      attendeeWithInterestsUpcoming: 3,
      groupNewMembers7d: 2,
      groupsWithNewMembers7d: 1,
      groupWelcomeAnnouncements30d: 1,
      photoCheckins7d: 2,
      photoCheckinAuthors7d: 2,
      photoChallenges7d: 1,
    });
  });

  it('keeps unreadable inputs null instead of a fake 0', () => {
    const metrics = summarizeBatch14AdminMetrics({
      upcomingAttendees: null,
      recentMemberships: null,
      recentBoardPosts: null,
      photoCheckins: null,
      today: '2026-12-15',
      now,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });
});
