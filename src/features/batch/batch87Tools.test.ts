import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAfr, summarizeBatch87AdminMetrics, summarizeCh,
  summarizeCtr, summarizeMgw, summarizeMrr,
} from './batch87Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch87 i18n split', () => {
  it('EN/KO batch87 keys match', () => {
    expect(Object.keys(en.batch87Tools).sort())
      .toEqual(Object.keys(ko.batch87Tools).sort());
  });

  it('merged dictionaries keep early, mid and late batch copy', () => {
    expect(en.batch2Tools).toBeDefined();
    expect(ko.batch52Tools).toBeDefined();
    expect(en.batch86Tools.fwT).toBeTruthy();
    expect(ko.batch87Tools.chT).toBeTruthy();
    expect(ko.nav.home).toBe('홈');
  });
});

describe('batch87 comment hashtags', () => {
  it('ranks tags by comments and excludes sample/scheduled/markers', () => {
    const summary = summarizeCh({
      posts: [
        { id: 'p1', authorId: 'a', body: 'run #Seoul #morning', createdAt: daysAgo(2), commentCount: 10 },
        { id: 'p2', authorId: 'b', body: 'again #seoul', createdAt: daysAgo(20), commentCount: 4 },
        { id: 'p3', authorId: 'c', body: 'food #busan', createdAt: daysAgo(1), commentCount: 3 },
        { id: 'p4', authorId: 'd', body: 'no tags', createdAt: daysAgo(1), commentCount: 9 },
        { id: 'p5', authorId: 'e', body: '#seoul sample', createdAt: daysAgo(1), commentCount: 99, sample: true },
        { id: 'p6', authorId: 'f', body: '#seoul later', createdAt: daysAgo(1), commentCount: 99, scheduledAt: daysAhead(2) },
        { id: 'p7', authorId: 'g', body: '#MOAinternal only', createdAt: daysAgo(1), commentCount: 5 },
        { id: 'p8', authorId: 'h', body: '#seoul old', createdAt: daysAgo(40), commentCount: 50 },
      ],
      now: NOW,
    });
    expect(summary.taggedPosts).toBe(3);
    expect(summary.untaggedPosts).toBe(2);
    expect(summary.comments).toBe(17);
    expect(summary.kinds).toBe(3);
    expect(summary.rows[0].tag.toLowerCase()).toBe('seoul');
    expect(summary.rows[0].comments).toBe(14);
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].authors).toBe(2);
    expect(summary.rows[0].recent7dComments).toBe(10);
    expect(summary.rows[0].avgComments).toBe(7);
    expect(summary.rows[0].latestPostId).toBe('p1');
    expect(summary.quiet).toBe(false);
  });
});

describe('batch87 challenge topic region ranking', () => {
  it('ranks by check-ins, keeps unknown cities unknown', () => {
    const summary = summarizeCtr({
      challenges: [
        { id: 'c1', title: 'Run A', topic: 'running' },
        { id: 'c2', title: 'Run B', topic: 'running' },
        { id: 'c3', title: 'Read', topic: 'books' },
        { id: 'c4', title: 'Seed', topic: 'running', seed: true },
      ],
      checkins: [
        { challengeId: 'c1', userId: 'a', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'b', createdAt: daysAgo(2) },
        { challengeId: 'c2', userId: 'a', createdAt: daysAgo(3) },
        { challengeId: 'c3', userId: 'c', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'd', createdAt: daysAgo(1) },
        { challengeId: 'c1', userId: 'a', createdAt: daysAgo(1), reviewStatus: 'rejected' },
        { challengeId: 'c4', userId: 'a', createdAt: daysAgo(1) },
        { challengeId: 'c3', userId: 'c', createdAt: daysAgo(40) },
        { challengeId: 'c3', userId: 'e', createdAt: daysAgo(41) },
      ],
      cities: { a: 'Seoul', b: 'Seoul', c: 'Busan', e: 'Busan' },
      myCity: 'Seoul',
      now: NOW,
    });
    expect(summary.checkins).toBe(4);
    expect(summary.priorCheckins).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].region).toBe('Seoul');
    expect(summary.rows[0].checkins).toBe(3);
    expect(summary.rows[0].members).toBe(2);
    expect(summary.rows[0].challenges).toBe(2);
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[0].movement).toBe('new');
    expect(summary.rows[1].topic).toBe('books');
    expect(summary.rows[1].priorScore).toBe(2);
    expect(summary.rows[1].movement).toBe('down');
  });
});

describe('batch87 attendee follow ranking', () => {
  it('ranks mutual first, then shared interests', () => {
    const summary = summarizeAfr({
      attendees: [
        { userId: 'me', displayName: 'Me', username: 'me', interests: ['running'] },
        { userId: 'a', displayName: 'A', username: 'a', interests: ['running', 'books'] },
        { userId: 'b', displayName: 'B', username: 'b', interests: [] },
        { userId: 'c', displayName: 'C', username: 'c', interests: ['running'] },
        { userId: 'd', displayName: 'D', username: 'd', interests: ['running'] },
      ],
      myUserId: 'me',
      myInterests: ['running', 'books'],
      links: [
        { followerId: 'me', followedId: 'a', status: 'active', createdAt: daysAgo(5) },
        { followerId: 'a', followedId: 'me', status: 'active', createdAt: daysAgo(90) },
        { followerId: 'me', followedId: 'b', status: 'active', createdAt: daysAgo(90) },
        { followerId: 'c', followedId: 'me', status: 'active', createdAt: daysAgo(2) },
        { followerId: 'me', followedId: 'd', status: 'pending', createdAt: daysAgo(1) },
      ],
      now: NOW,
    });
    expect(summary.attendees).toBe(4);
    expect(summary.connected).toBe(3);
    expect(summary.mutual).toBe(1);
    expect(summary.followingOnly).toBe(1);
    expect(summary.followerOnly).toBe(1);
    expect(summary.newLinks28d).toBe(2);
    expect(summary.rows.map((row) => row.userId))
      .toEqual(['a', 'b', 'c']);
    expect(summary.rows[0].sharedInterests).toEqual(['running', 'books']);
    expect(summary.rows[0].recentLink).toBe(true);
  });

  it('stays quiet when links are unreadable', () => {
    expect(summarizeAfr({
      attendees: [{ userId: 'a', displayName: 'A', username: 'a' }],
      myUserId: 'me',
      links: null,
      now: NOW,
    }).quiet).toBe(true);
  });
});

describe('batch87 member region rank trend', () => {
  it('ranks recent joiners by declared city, private stays unknown', () => {
    const summary = summarizeMrr({
      members: [
        { userId: 'a', status: 'active', joinedAt: daysAgo(2), city: 'Seoul', visibility: 'public' },
        { userId: 'b', status: 'active', joinedAt: daysAgo(3), city: 'Seoul', visibility: 'public' },
        { userId: 'c', status: 'active', joinedAt: daysAgo(4), city: 'Busan', visibility: 'public' },
        { userId: 'd', status: 'active', joinedAt: daysAgo(60), city: 'Busan', visibility: 'public' },
        { userId: 'e', status: 'active', joinedAt: daysAgo(61), city: 'Busan', visibility: 'public' },
        { userId: 'f', status: 'active', joinedAt: daysAgo(1), city: 'Seoul', visibility: 'private' },
        { userId: 'g', status: 'active', joinedAt: null, city: 'Seoul', visibility: 'public' },
        { userId: 'me', status: 'active', joinedAt: daysAgo(90), city: 'Seoul', visibility: 'private', mine: true },
        { userId: 'h', status: 'pending', joinedAt: daysAgo(1), city: 'Seoul', visibility: 'public' },
      ],
      posts: [
        { id: 'p1', userId: 'a', createdAt: daysAgo(1), kind: 'post' },
        { id: 'p2', userId: 'c', createdAt: daysAgo(1), kind: 'announcement' },
      ],
      now: NOW,
    });
    expect(summary.recentMembers).toBe(4);
    expect(summary.earlierMembers).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.unknownJoinDate).toBe(1);
    expect(summary.rows[0].region).toBe('Seoul');
    expect(summary.rows[0].recentMembers).toBe(2);
    expect(summary.rows[0].priorScore).toBe(1);
    expect(summary.rows[0].mine).toBe(true);
    expect(summary.rows[0].activeAuthors28d).toBe(1);
    expect(summary.rows[1].region).toBe('Busan');
    expect(summary.rows[1].movement).toBe('down');
  });
});

describe('batch87 my group weekly trend', () => {
  it('buckets four weeks and excludes seed/archived/announcements', () => {
    const summary = summarizeMgw({
      groups: [
        { id: 'g1', name: 'Runners', topic: 'running', status: 'active' },
        { id: 'g2', name: 'Readers', topic: 'books', status: 'active' },
        { id: 'g3', name: 'Seed', topic: 'running', status: 'active', seed: true },
        { id: 'g4', name: 'Old', topic: 'books', status: 'archived' },
      ],
      meetups: [
        { id: 'm1', communityId: 'g1', startsAt: daysAgo(2), myStatus: 'going' },
        { id: 'm2', communityId: 'g1', startsAt: daysAgo(10), hosting: true },
        { id: 'm3', communityId: 'g2', startsAt: daysAgo(40) },
        { id: 'm4', communityId: 'g1', startsAt: daysAhead(3) },
        { id: 'm5', communityId: 'g3', startsAt: daysAgo(1) },
        { id: 'm6', communityId: 'g4', startsAt: daysAgo(1) },
      ],
      boardPosts: [
        { id: 'p1', communityId: 'g1', createdAt: daysAgo(1), kind: 'post' },
        { id: 'p2', communityId: 'g2', createdAt: daysAgo(20), kind: 'post' },
        { id: 'p3', communityId: 'g1', createdAt: daysAgo(1), kind: 'announcement' },
        { id: 'p4', communityId: 'g2', createdAt: daysAgo(45), kind: 'post' },
      ],
      now: NOW,
    });
    expect(summary.meetups28d).toBe(2);
    expect(summary.priorMeetups28d).toBe(1);
    expect(summary.boardPosts28d).toBe(2);
    expect(summary.priorBoardPosts28d).toBe(1);
    expect(summary.activeGroups28d).toBe(2);
    expect(summary.myGoing28d).toBe(1);
    expect(summary.myHosting28d).toBe(1);
    expect(summary.next7dMeetups).toBe(1);
    expect(summary.weeks[3].meetups).toBe(1);
    expect(summary.weeks[3].boardPosts).toBe(1);
    expect(summary.bestWeek).toBe('w0');
    expect(summary.rows[0].id).toBe('g1');
    expect(summary.quiet).toBe(false);
  });
});

describe('batch87 admin metrics', () => {
  it('aggregates counts and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch87AdminMetrics({
      posts: [
        { id: 'p1', userId: 'a', body: '#seoul run', createdAt: daysAgo(1) },
      ],
      comments: [{ postId: 'p1' }, { postId: 'p1' }],
      challenges: [{ id: 'c1', topic: 'running' }],
      challengeTopicKnown: true,
      checkins: [
        { challengeId: 'c1', userId: 'a', createdAt: daysAgo(1) },
      ],
      profiles: [{ id: 'a', city: 'Seoul', visibility: 'public' }],
      profileCityKnown: true,
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'going' },
      ],
      events: [
        { id: 'e1', communityId: 'g1', startsAt: daysAhead(3) },
        { id: 'e2', communityId: 'g1', startsAt: daysAgo(2) },
      ],
      members: [
        { communityId: 'g1', userId: 'a', status: 'active', joinedAt: daysAgo(2), city: 'Seoul', visibility: 'public' },
      ],
      memberCityKnown: true,
      groups: [{ id: 'g1', status: 'active' }],
      boardPosts: [
        { communityId: 'g1', createdAt: daysAgo(1), kind: 'post' },
      ],
      boardKindKnown: true,
      now: NOW,
    });
    expect(metrics.chComments30d).toBe(2);
    expect(metrics.chTags30d).toBe(1);
    expect(metrics.ctrCheckins28d).toBe(1);
    expect(metrics.ctrPairs28d).toBe(1);
    expect(metrics.afrPairsActive).toBe(1);
    expect(metrics.afrMembersActive).toBe(2);
    expect(metrics.afrMeetupsUpcoming).toBe(1);
    expect(metrics.mrrRecent28d).toBe(1);
    expect(metrics.mrrKinds).toBe(1);
    expect(metrics.mgwMeetups28d).toBe(1);
    expect(metrics.mgwBoardPosts28d).toBe(1);
    expect(metrics.mgwActiveGroups28d).toBe(1);

    const unavailable = summarizeBatch87AdminMetrics({
      posts: null, comments: null, challenges: null,
      challengeTopicKnown: false, checkins: null, profiles: null,
      profileCityKnown: false, follows: null, rsvps: null,
      events: null, members: null, memberCityKnown: false,
      groups: null, boardPosts: null, boardKindKnown: false,
      now: NOW,
    });
    expect(Object.values(unavailable).every((v) => v === null))
      .toBe(true);
  });
});
