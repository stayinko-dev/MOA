import { describe, expect, it } from 'vitest';
import {
  summarizeBatch54AdminMetrics, summarizeCompletionForecast,
  summarizeFreeMeetups, summarizeMyGroupNews,
  summarizeNotificationCategories, summarizePopularMembers,
  summarizeReviewHighlights,
} from './batch54Tools';

const NOW = new Date('2026-12-16T12:00:00+09:00');
const day = (offset: number) => new Date(
  NOW.getTime() + offset * 86_400_000).toISOString();

describe('batch54 my group news', () => {
  it('ranks my groups by next meetup and skips sample/seed/archived', () => {
    const news = summarizeMyGroupNews({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Readers', member: true, mine: false, upcomingCount: 1, nextStartsAt: day(2) },
        { id: 'g2', name: 'Runners', member: false, mine: true, upcomingCount: 0, nextStartsAt: null },
        { id: 'g3', name: 'Seed', member: true, mine: false, seed: true, upcomingCount: 1, nextStartsAt: day(1) },
        { id: 'g4', name: 'Old', member: true, mine: false, status: 'archived', upcomingCount: 1, nextStartsAt: day(1) },
        { id: 'g5', name: 'NotMine', member: false, mine: false, upcomingCount: 1, nextStartsAt: day(1) },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', title: 'Reading', startsAt: day(2), rsvpedByMe: true, mine: false },
        { id: 'm2', communityId: 'g1', title: 'Later', startsAt: day(20), rsvpedByMe: false, mine: false },
        { id: 'm3', communityId: 'g2', title: 'Past', startsAt: day(-1), rsvpedByMe: false, mine: true },
        { id: 'm4', communityId: 'g5', title: 'Other', startsAt: day(1), rsvpedByMe: false, mine: false },
      ],
    });
    expect(news.myGroups).toBe(2);
    expect(news.groupsWithUpcoming).toBe(1);
    expect(news.quietGroups).toBe(1);
    expect(news.upcomingMeetups).toBe(2);
    expect(news.upcoming7d).toBe(1);
    expect(news.goingMeetups).toBe(1);
    expect(news.rows[0]).toMatchObject({
      id: 'g1', nextTitle: 'Reading', upcoming7d: 1,
    });
    expect(news.quiet).toBe(false);
  });

  it('is quiet with no groups of mine', () => {
    const news = summarizeMyGroupNews({ now: NOW, groups: [], meetups: [] });
    expect(news.quiet).toBe(true);
    expect(news.rows).toEqual([]);
  });
});

describe('batch54 free meetups', () => {
  it('counts free upcoming with seats and share, skipping samples', () => {
    const free = summarizeFreeMeetups({
      now: NOW,
      meetups: [
        { id: 'a', title: 'Free soon', communityName: 'G', topic: 'Books', startsAt: day(1), location: 'Cafe', capacity: 10, goingCount: 4, priceKrw: 0, rsvpedByMe: false, mine: false },
        { id: 'b', title: 'Free full', communityName: 'G', topic: 'Run', startsAt: day(3), location: null, capacity: 5, goingCount: 5, priceKrw: 0, rsvpedByMe: false, mine: false },
        { id: 'c', title: 'Paid', communityName: 'G', topic: 'Cook', startsAt: day(2), location: null, capacity: null, goingCount: 2, priceKrw: 10000, rsvpedByMe: false, mine: false },
        { id: 'd', title: 'Sample', communityName: 'G', topic: 'Books', startsAt: day(1), location: null, capacity: null, goingCount: 1, priceKrw: 0, rsvpedByMe: false, mine: false, sample: true },
        { id: 'e', title: 'Past free', communityName: 'G', topic: 'Books', startsAt: day(-1), location: null, capacity: null, goingCount: 1, priceKrw: 0, rsvpedByMe: false, mine: false },
      ],
    });
    expect(free.freeUpcoming).toBe(2);
    expect(free.freeSharePercent).toBe(67);
    expect(free.soon7d).toBe(2);
    expect(free.withSeats).toBe(1);
    expect(free.full).toBe(1);
    expect(free.topics).toBe(2);
    expect(free.rows[0]).toMatchObject({ id: 'a', seatsLeft: 6 });
    expect(free.rows[1].full).toBe(true);
  });
});

describe('batch54 review highlights', () => {
  it('picks distinct top/detailed/latest highlights', () => {
    const summary = summarizeReviewHighlights({
      now: NOW,
      reviews: [
        { id: 'r1', userId: 'u1', displayName: 'Mina', username: 'mina', rating: 5, body: 'Warm, organized and well run.', createdAt: day(-2), mine: false },
        { id: 'r2', userId: 'u2', displayName: 'Jun', username: 'jun', rating: 4, body: 'A much longer review that explains the route, the pace, the coffee stop and why beginners felt welcome the whole way.', createdAt: day(-5), mine: false },
        { id: 'r3', userId: 'u3', displayName: 'Ara', username: 'ara', rating: 5, body: 'Loved it, coming back.', createdAt: day(-1), mine: true },
        { id: 'r4', userId: 'u4', displayName: 'Bo', username: 'bo', rating: 2, body: '', createdAt: day(-40), mine: false },
      ],
    });
    expect(summary.total).toBe(4);
    expect(summary.positive).toBe(3);
    expect(summary.positivePercent).toBe(75);
    expect(summary.withText).toBe(3);
    expect(summary.recent30d).toBe(3);
    expect(summary.highlights.map((row) => [row.kind, row.id])).toEqual([
      ['top', 'r1'], ['detailed', 'r2'], ['latest', 'r3'],
    ]);
  });

  it('has no highlights without written reviews', () => {
    const summary = summarizeReviewHighlights({
      now: NOW,
      reviews: [
        { id: 'r1', userId: 'u1', displayName: 'Mina', username: 'mina', rating: 5, body: ' ', createdAt: day(-1), mine: false },
      ],
    });
    expect(summary.highlights).toEqual([]);
    expect(summary.average).toBe(5);
  });
});

describe('batch54 popular members', () => {
  it('ranks board authors and counts quiet/new members', () => {
    const summary = summarizePopularMembers({
      now: NOW,
      members: [
        { userId: 'u1', displayName: 'Mina', username: 'mina', role: 'host', status: 'active', joinedAt: day(-90) },
        { userId: 'u2', displayName: 'Jun', username: 'jun', role: 'member', status: 'active', joinedAt: day(-3) },
        { userId: 'u3', displayName: 'Ara', username: 'ara', role: 'member', status: 'active', joinedAt: day(-90) },
        { userId: 'u4', displayName: 'Pending', username: 'p', role: 'member', status: 'pending', joinedAt: day(-1) },
      ],
      posts: [
        { userId: 'u1', displayName: 'Mina', kind: 'announcement', photoUrl: null, createdAt: day(-1) },
        { userId: 'u1', displayName: 'Mina', kind: 'post', photoUrl: 'x.jpg', createdAt: day(-2) },
        { userId: 'u2', displayName: 'Jun', kind: 'post', photoUrl: null, createdAt: day(-1) },
        { userId: 'u2', displayName: 'Jun', kind: 'post', photoUrl: null, createdAt: day(-40) },
        { userId: 'u9', displayName: 'Ghost', kind: 'post', photoUrl: null, createdAt: day(-1) },
      ],
    });
    expect(summary.activeMembers).toBe(3);
    expect(summary.authors30d).toBe(2);
    expect(summary.quietMembers).toBe(1);
    expect(summary.newMembers30d).toBe(1);
    expect(summary.boardPosts30d).toBe(3);
    expect(summary.topSharePercent).toBe(67);
    expect(summary.rows[0]).toMatchObject({
      userId: 'u1', posts30d: 2, photoPosts30d: 1, announcements30d: 1,
    });
  });
});

describe('batch54 completion forecast', () => {
  it('forecasts daily max, pace, weekly need and buffer', () => {
    // 30 days: Dec 1-30, today Dec 16, checked 12 days incl.
    // 5 of the last 7. Remaining checkable: Dec 17-30 = 14
    // (today already checked).
    const checked = [
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04',
      '2026-12-05', '2026-12-06', '2026-12-07',
      '2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14',
      '2026-12-16',
    ];
    const forecast = summarizeCompletionForecast({
      startsOn: '2026-12-01', endsOn: '2026-12-30',
      checkedDates: checked, today: '2026-12-16',
    });
    expect(forecast.totalDays).toBe(30);
    expect(forecast.checkedDays).toBe(12);
    expect(forecast.remainingDays).toBe(14);
    expect(forecast.dailyMaxPercent).toBe(87);
    expect(forecast.recent7dCheckins).toBe(5);
    expect(forecast.paceProjectedPercent).toBe(73);
    expect(forecast.neededFor80).toBe(12);
    expect(forecast.neededPerWeek80).toBe(6);
    expect(forecast.bufferDays80).toBe(2);
    expect(forecast.reach80On).toBe('2026-12-28');
    expect(forecast.level).toBe('onTrack');
  });

  it('flags tight, out of reach, not started and complete', () => {
    const tight = summarizeCompletionForecast({
      startsOn: '2026-12-01', endsOn: '2026-12-10',
      checkedDates: ['2026-12-01', '2026-12-02', '2026-12-03',
        '2026-12-04', '2026-12-05', '2026-12-06'],
      today: '2026-12-08',
    });
    // 80% of 10 = 8, needs 2, remaining Dec 8-10 = 3, buffer 1.
    expect(tight.level).toBe('tight');
    expect(tight.bufferDays80).toBe(1);

    const out = summarizeCompletionForecast({
      startsOn: '2026-12-01', endsOn: '2026-12-10',
      checkedDates: ['2026-12-01'],
      today: '2026-12-09',
    });
    expect(out.level).toBe('outOfReach');
    expect(out.bufferDays80).toBeNull();
    expect(out.reach80On).toBeNull();

    const future = summarizeCompletionForecast({
      startsOn: '2027-01-01', endsOn: '2027-01-07',
      checkedDates: [], today: '2026-12-16',
    });
    expect(future.level).toBe('notStarted');

    const done = summarizeCompletionForecast({
      startsOn: '2026-12-01', endsOn: '2026-12-03',
      checkedDates: ['2026-12-01', '2026-12-02', '2026-12-03'],
      today: '2026-12-03',
    });
    expect(done.level).toBe('complete');
    expect(done.neededPerWeek80).toBeNull();
  });
});

describe('batch54 notification categories', () => {
  it('summarizes categories, action-needed and oldest unread', () => {
    const summary = summarizeNotificationCategories({
      now: NOW,
      items: [
        { type: 'like', category: 'social', read: false, createdAt: day(0), actorId: 'u1' },
        { type: 'comment', category: 'social', read: true, createdAt: day(-1), actorId: 'u2' },
        { type: 'review_request', category: 'reminders', read: false, createdAt: day(-3), actorId: null },
        { type: 'rsvp', category: 'meetups', read: false, createdAt: day(-10), actorId: 'u3' },
        { type: 'follow', category: 'follows', read: false, createdAt: day(-1), actorId: 'u1' },
      ],
    });
    expect(summary.total).toBe(5);
    expect(summary.unread).toBe(4);
    expect(summary.today).toBe(1);
    expect(summary.last7d).toBe(4);
    expect(summary.actors7d).toBe(2);
    expect(summary.actionNeeded).toBe(1);
    expect(summary.actionNeededUnread).toBe(1);
    expect(summary.oldestUnreadAt).toBe(day(-10));
    expect(summary.rows.find((row) => row.category === 'social'))
      .toMatchObject({ total: 2, unread: 1, unreadSharePercent: 25 });
    expect(summary.topUnreadCategory).toBe('social');
  });
});

describe('batch54 admin metrics', () => {
  it('aggregates counts and keeps unavailable inputs null', () => {
    const metrics = summarizeBatch54AdminMetrics({
      now: NOW,
      communities: [
        { id: 'g1' }, { id: 'g2' }, { id: 'g3', seed: true },
      ],
      events: [
        { communityId: 'g1', startsAt: day(2), capacity: 10, priceKrw: 0, goingCount: 3 },
        { communityId: 'g1', startsAt: day(20), capacity: 5, priceKrw: 0, goingCount: 5 },
        { communityId: 'g2', startsAt: day(-1), capacity: null, priceKrw: 0, goingCount: 1 },
        { communityId: 'g3', startsAt: day(1), capacity: null, priceKrw: 0, goingCount: 1, seed: true },
      ],
      reviews: [
        { eventId: 'e1', rating: 5, createdAt: day(-2) },
        { eventId: 'e1', rating: 3, createdAt: day(-3) },
        { eventId: 'e2', rating: 4, createdAt: day(-100) },
      ],
      boardPosts: [
        { userId: 'u1', createdAt: day(-1), photo: true },
        { userId: 'u2', createdAt: day(-2), photo: false },
        { userId: 'u1', createdAt: day(-40), photo: true },
      ],
      challenges: [
        { startsOn: '2026-12-01', endsOn: '2026-12-20' },
        { startsOn: '2026-12-01', endsOn: '2027-01-30' },
        { startsOn: '2026-11-01', endsOn: '2026-11-30' },
      ],
      checkins: [
        { userId: 'u1', createdAt: day(-1) },
        { userId: 'u1', createdAt: day(-2) },
        { userId: 'u2', createdAt: day(-9) },
      ],
      notifications: [
        { type: 'like', read: false, createdAt: day(-1) },
        { type: 'review_request', read: true, createdAt: day(-2) },
        { type: 'follow', read: false, createdAt: day(-9) },
      ],
    });
    expect(metrics.groupNewsGroupsUpcoming).toBe(1);
    expect(metrics.groupNewsMeetups7d).toBe(1);
    expect(metrics.groupNewsGroupsQuiet).toBe(1);
    expect(metrics.freeMeetupsUpcoming).toBe(2);
    expect(metrics.freeMeetupsSoon7d).toBe(1);
    expect(metrics.freeMeetupsWithSeats).toBe(1);
    expect(metrics.reviewHighlights90d).toBe(2);
    expect(metrics.reviewHighlightPositive90d).toBe(1);
    expect(metrics.reviewEvents90d).toBe(1);
    expect(metrics.popularBoardPosts30d).toBe(2);
    expect(metrics.popularPhotoPosts30d).toBe(1);
    expect(metrics.popularAuthors30d).toBe(2);
    expect(metrics.forecastActiveChallenges).toBe(2);
    expect(metrics.forecastEnding7d).toBe(1);
    expect(metrics.forecastCheckinMembers7d).toBe(1);
    expect(metrics.notifCategory7d).toBe(2);
    expect(metrics.notifCategoryUnread7d).toBe(1);
    expect(metrics.notifActionNeeded7d).toBe(1);
  });

  it('keeps price/photo/read metrics null when columns are missing', () => {
    const metrics = summarizeBatch54AdminMetrics({
      now: NOW,
      communities: null,
      events: [
        { communityId: 'g1', startsAt: day(2), capacity: null, priceKrw: null, goingCount: null },
      ],
      reviews: null,
      boardPosts: [{ userId: 'u1', createdAt: day(-1), photo: null }],
      challenges: null,
      checkins: null,
      notifications: [{ type: 'like', read: null, createdAt: day(-1) }],
    });
    expect(metrics.freeMeetupsUpcoming).toBeNull();
    expect(metrics.groupNewsGroupsUpcoming).toBeNull();
    expect(metrics.groupNewsMeetups7d).toBe(1);
    expect(metrics.reviewHighlights90d).toBeNull();
    expect(metrics.popularPhotoPosts30d).toBeNull();
    expect(metrics.popularBoardPosts30d).toBe(1);
    expect(metrics.forecastActiveChallenges).toBeNull();
    expect(metrics.notifCategoryUnread7d).toBeNull();
    expect(metrics.notifCategory7d).toBe(1);
  });
});
