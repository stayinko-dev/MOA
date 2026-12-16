import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAirfs, summarizeBatch95AdminMetrics, summarizeCths,
  summarizeMghs, summarizeMirfs, summarizeMtri, summarizePirfs,
} from './batch95Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch95 i18n', () => {
  it('keeps EN and KO batch95 keys in step', () => {
    expect(Object.keys(ko.batch95Tools).sort())
      .toEqual(Object.keys(en.batch95Tools).sort());
  });
});

describe('summarizeCths', () => {
  it('weights topic-hashtag pairs by comments, excludes sample/scheduled/internal', () => {
    const summary = summarizeCths({
      now: NOW,
      posts: [
        { id: 'p1', authorId: 'a', body: 'walk #River #MOAseed',
          createdAt: daysAgo(1), commentCount: 5,
          topics: ['Outdoors'], sample: false },
        { id: 'p2', authorId: 'b', body: 'again #river',
          createdAt: daysAgo(2), commentCount: 3,
          topics: ['Outdoors', 'Food'], sample: false },
        { id: 'p3', authorId: 'c', body: 'no tag',
          createdAt: daysAgo(1), commentCount: 2,
          topics: ['Food'], sample: false },
        { id: 'p4', authorId: 'd', body: '#river sample',
          createdAt: daysAgo(1), commentCount: 9,
          topics: ['Outdoors'], sample: true },
        { id: 'p5', authorId: 'e', body: '#river later',
          createdAt: daysAgo(1), commentCount: 9,
          topics: ['Outdoors'], sample: false,
          scheduledAt: daysAhead(1) },
        { id: 'p6', authorId: 'f', body: '#river old',
          createdAt: daysAgo(40), commentCount: 9,
          topics: ['Outdoors'], sample: false },
        { id: 'p1', authorId: 'a', body: 'dupe #river',
          createdAt: daysAgo(1), commentCount: 5,
          topics: ['Outdoors'], sample: false },
      ],
    });
    expect(summary.comments30d).toBe(10);
    expect(summary.posts30d).toBe(3);
    expect(summary.unplaced30d).toBe(1);
    expect(summary.pairs).toBe(2);
    expect(summary.rows[0].topic).toBe('Outdoors');
    expect(summary.rows[0].comments).toBe(8);
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].authors).toBe(2);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet with no commented posts', () => {
    expect(summarizeCths({ now: NOW, posts: [] }).quiet).toBe(true);
  });
});

describe('summarizeMtri', () => {
  const meetups = [
    { id: 'e1', topic: 'Books', title: 'Reading',
      startsAt: daysAhead(3), location: 'Seoul Yeonnam',
      goingCount: 7, sample: false },
    { id: 'e2', topic: 'Books', title: 'Reading 2',
      startsAt: daysAhead(10), location: 'Seoul Mapo',
      goingCount: 4, sample: false },
    { id: 'e3', topic: 'Books', title: 'No place',
      startsAt: daysAhead(2), location: null,
      goingCount: 2, sample: false },
    { id: 'e4', topic: 'Books', title: 'Seed',
      startsAt: daysAhead(2), location: 'Seoul',
      goingCount: 2, sample: false, seed: true },
    { id: 'e5', topic: 'Books', title: 'Far',
      startsAt: daysAhead(40), location: 'Seoul',
      goingCount: 2, sample: false },
  ];
  it('crosses topic, region and attendee interest', () => {
    const summary = summarizeMtri({
      now: NOW,
      meetups,
      attendees: [
        { eventId: 'e1', userId: 'a', interests: ['Books'] },
        { eventId: 'e1', userId: 'b', interests: ['Books', 'Food'] },
        { eventId: 'e2', userId: 'a', interests: ['Books'] },
        { eventId: 'e1', userId: 'c', interests: [] },
        { eventId: 'e1', userId: 'a', interests: ['Books'] },
      ],
      myInterests: ['books'],
    });
    expect(summary.meetups28d).toBe(2);
    expect(summary.unplaced).toBe(1);
    expect(summary.attendees).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].interest).toBe('Books');
    expect(summary.rows[0].attendees).toBe(2);
    expect(summary.rows[0].meetups).toBe(2);
    expect(summary.rows[0].myInterest).toBe(true);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet until attendees load', () => {
    expect(summarizeMtri({
      now: NOW, meetups, attendees: null, myInterests: [],
    }).quiet).toBe(true);
  });
});

describe('interest-region follow tiers', () => {
  const links = [
    { followerId: 'me', followedId: 'a', status: 'active',
      createdAt: daysAgo(1) },
    { followerId: 'a', followedId: 'me', status: 'active',
      createdAt: daysAgo(1) },
    { followerId: 'me', followedId: 'b', status: 'active',
      createdAt: daysAgo(1) },
    { followerId: 'c', followedId: 'me', status: 'active',
      createdAt: daysAgo(1) },
    { followerId: 'me', followedId: 'd', status: 'pending',
      createdAt: daysAgo(1) },
  ];
  const people = [
    { userId: 'a', interests: ['Books'], city: 'Seoul' },
    { userId: 'b', interests: ['Books'], city: 'Seoul' },
    { userId: 'c', interests: ['Books'], city: 'Seoul' },
    { userId: 'd', interests: ['Books'], city: 'Seoul' },
    { userId: 'e', interests: [], city: '' },
    { userId: 'me', interests: ['Books'], city: 'Seoul' },
  ];

  it('splits attendees by my follow tier', () => {
    const summary = summarizeAirfs({
      attendees: people, myUserId: 'me',
      myInterests: ['Books'], myCity: 'Seoul', links,
    });
    expect(summary.members).toBe(5);
    expect(summary.connected).toBe(3);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].mutual).toBe(1);
    expect(summary.rows[0].following).toBe(1);
    expect(summary.rows[0].follower).toBe(1);
    expect(summary.rows[0].none).toBe(1);
    expect(summary.rows[0].myInterest).toBe(true);
    expect(summary.rows[0].myCity).toBe(true);
  });

  it('hides when links are unreadable', () => {
    expect(summarizeMirfs({
      members: people, myUserId: 'me',
      myInterests: [], myCity: '', links: null,
    }).quiet).toBe(true);
  });

  it('carries participant activity and completion', () => {
    const summary = summarizePirfs({
      participants: people.map((person, index) => ({
        ...person, checkinCount: index, completed: index === 0,
      })),
      myUserId: 'me', myInterests: [], myCity: '', links,
    });
    expect(summary.rows[0].activity).toBe(6);
    expect(summary.rows[0].completed).toBe(1);
  });
});

describe('summarizeMghs', () => {
  it('counts hashtags of my active and hosted groups only', () => {
    const summary = summarizeMghs({
      groups: [
        { id: 'g1', name: 'Readers #BookClub',
          description: 'weekly #bookclub #MOAseed',
          myStatus: 'active', hosting: false },
        { id: 'g2', name: 'Runners',
          description: '#bookclub mornings',
          myStatus: '', hosting: true },
        { id: 'g3', name: 'Pending #bookclub',
          description: '', myStatus: 'pending', hosting: false },
        { id: 'g4', name: 'Seed #bookclub',
          description: '', myStatus: 'active', hosting: false,
          seed: true },
        { id: 'g5', name: 'Quiet', description: 'no tags',
          myStatus: 'active', hosting: false },
        { id: 'g6', name: 'Old #bookclub', description: '',
          myStatus: 'active', hosting: false, status: 'archived' },
      ],
    });
    expect(summary.myGroups).toBe(3);
    expect(summary.taggedGroups).toBe(2);
    expect(summary.untagged).toBe(1);
    expect(summary.rows[0].groups).toBe(2);
    expect(summary.rows[0].hosting).toBe(1);
    expect(summary.rows[0].member).toBe(1);
  });
});

describe('summarizeBatch95AdminMetrics', () => {
  const base = {
    posts: [{
      id: 'p1', userId: 'a', body: '#river walk',
      createdAt: daysAgo(1), commentCount: 4, topics: ['Outdoors'],
    }],
    postTopicsKnown: true,
    meetups: [{
      id: 'e1', topic: 'Books', startsAt: daysAhead(3),
      location: 'Seoul Yeonnam',
    }],
    meetupTopicKnown: true,
    rsvps: [{ eventId: 'e1', userId: 'a', status: 'going' }],
    members: [
      { communityId: 'g1', userId: 'a', status: 'active' },
      { communityId: 'g1', userId: 'b', status: 'active' },
    ],
    participants: [{ challengeId: 'c1', userId: 'a' }],
    profiles: [
      { id: 'a', city: 'Seoul', interests: ['Books'],
        visibility: 'public' },
      { id: 'b', city: 'Seoul', interests: ['Books'],
        visibility: 'public' },
    ],
    profileCityKnown: true,
    profileInterestsKnown: true,
    follows: [{ followerId: 'a', followedId: 'b', status: 'active' }],
    groups: [{
      id: 'g1', name: 'Readers #bookclub', description: '',
    }],
    groupDescriptionKnown: true,
    now: NOW,
  };

  it('aggregates counts only', () => {
    const metrics = summarizeBatch95AdminMetrics(base);
    expect(metrics.cthsComments30d).toBe(4);
    expect(metrics.cthsPairs30d).toBe(1);
    expect(metrics.mtriMeetups28d).toBe(1);
    expect(metrics.mtriAttendees28d).toBe(1);
    expect(metrics.airfsMembers).toBe(1);
    expect(metrics.mirfsMembers).toBe(2);
    expect(metrics.mirfsFollowPairs).toBe(1);
    expect(metrics.pirfsMembers).toBe(1);
    expect(metrics.mghsGroups).toBe(1);
    expect(metrics.mghsMembers).toBe(2);
  });

  it('keeps unreadable inputs null, never a fake 0', () => {
    const metrics = summarizeBatch95AdminMetrics({
      ...base,
      posts: null, meetups: null, rsvps: null, members: null,
      participants: null, profiles: null, follows: null,
      groups: null,
    });
    expect(Object.values(metrics).every((value) => value === null))
      .toBe(true);
  });

  it('keeps follow pairs null when follows are unreadable', () => {
    const metrics = summarizeBatch95AdminMetrics({
      ...base, follows: null,
    });
    expect(metrics.mirfsMembers).toBe(2);
    expect(metrics.mirfsFollowPairs).toBeNull();
  });
});
