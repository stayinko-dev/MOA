import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeAirr, summarizeBatch97AdminMetrics, summarizeFhtr,
  summarizeGtrif, summarizeMirr, summarizeMmshs, summarizePirr,
} from './batch97Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch97 i18n', () => {
  it('keeps EN and KO batch97 keys in step', () => {
    expect(Object.keys(ko.batch97Tools).sort())
      .toEqual(Object.keys(en.batch97Tools).sort());
  });
});

describe('summarizeFhtr', () => {
  it('ranks hashtag-topic pairs with tied ranks and movement', () => {
    const post = (id: string, body: string, topics: string[],
      days: number, extra: object = {}) => ({
      id, authorId: `u-${id}`, body, topics,
      createdAt: daysAgo(days), sample: false, ...extra,
    });
    const summary = summarizeFhtr({
      now: NOW,
      posts: [
        post('p1', '#River walk', ['Fitness'], 1),
        post('p2', '#river again', ['Fitness'], 2),
        post('p3', '#Food night', ['Food'], 1),
        post('p4', '#Food prior', ['Food'], 20),
        post('p5', '#Food prior 2', ['Food'], 21),
        post('p6', '#River prior', ['Fitness'], 20),
        post('p7', 'no tag', ['Fitness'], 1),
        post('p8', '#River sample', ['Fitness'], 1,
          { sample: true }),
        post('p9', '#River scheduled', ['Fitness'], 1,
          { scheduledAt: daysAhead(1) }),
        post('p10', '#MOAseed only', ['Fitness'], 1),
        post('p1', '#River dupe', ['Fitness'], 1),
      ],
    });
    expect(summary.posts14d).toBe(3);
    expect(summary.prior14d).toBe(3);
    expect(summary.pairs).toBe(2);
    expect(summary.unplaced14d).toBe(2);
    const river = summary.rows.find((row) => row.topic === 'Fitness');
    const food = summary.rows.find((row) => row.topic === 'Food');
    expect(river?.rank).toBe(1);
    expect(river?.priorRank).toBe(2);
    expect(river?.movement).toBe(1);
    expect(food?.rank).toBe(2);
    expect(food?.movement).toBe(-1);
  });

  it('gives tied pairs the same rank', () => {
    const summary = summarizeFhtr({
      now: NOW,
      posts: [
        { id: 'a', authorId: 'u1', body: '#One', topics: ['Food'],
          createdAt: daysAgo(1), sample: false },
        { id: 'b', authorId: 'u2', body: '#Two', topics: ['Food'],
          createdAt: daysAgo(1), sample: false },
      ],
    });
    expect(summary.rows.map((row) => row.rank)).toEqual([1, 1]);
    expect(summary.rows[0].movement).toBeNull();
  });
});

describe('summarizeGtrif', () => {
  it('splits placed group triples by my follow tier only', () => {
    const summary = summarizeGtrif({
      now: NOW,
      groups: [
        { id: 'g1', name: 'Runners', topic: 'Fitness',
          member: true, sample: false },
        { id: 'g2', name: 'Seed', topic: 'Fitness',
          member: false, sample: false, seed: true },
        { id: 'g3', name: 'Quiet', topic: 'Food',
          member: false, sample: false },
      ],
      meetups: [
        { id: 'e1', communityId: 'g1', startsAt: daysAhead(3),
          location: 'Seoul Han River', goingCount: 5,
          sample: false },
        { id: 'e2', communityId: 'g2', startsAt: daysAhead(3),
          location: 'Seoul', goingCount: 9, sample: false },
      ],
      members: [
        { communityId: 'g1', userId: 'me', interests: ['Running'] },
        { communityId: 'g1', userId: 'a', interests: ['Running'] },
        { communityId: 'g1', userId: 'b', interests: ['Running'] },
        { communityId: 'g1', userId: 'c', interests: [] },
        { communityId: 'g2', userId: 'd', interests: ['Running'] },
      ],
      myUserId: 'me',
      myInterests: ['Running'],
      links: [
        { followerId: 'me', followedId: 'a', status: 'active',
          createdAt: daysAgo(1) },
        { followerId: 'a', followedId: 'me', status: 'active',
          createdAt: daysAgo(1) },
        { followerId: 'me', followedId: 'b', status: 'pending',
          createdAt: daysAgo(1) },
      ],
    });
    expect(summary.groups).toBe(1);
    expect(summary.unplaced).toBe(1);
    expect(summary.members).toBe(2);
    expect(summary.connected).toBe(1);
    expect(summary.mutual).toBe(1);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].mutual).toBe(1);
    expect(summary.rows[0].none).toBe(1);
    expect(summary.rows[0].myGroups).toBe(1);
    expect(summary.quiet).toBe(false);
  });

  it('hides when my links are unreadable', () => {
    const summary = summarizeGtrif({
      now: NOW, groups: [], meetups: [], members: [],
      myUserId: 'me', myInterests: [], links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('interest-region rankings', () => {
  const people = [
    { userId: 'me', interests: ['Running'], city: 'Seoul',
      current: true, prior: true },
    { userId: 'a', interests: ['Running'], city: 'Seoul',
      current: true, prior: false },
    { userId: 'b', interests: ['Running'], city: 'Seoul',
      current: true, prior: true },
    { userId: 'c', interests: ['Food'], city: 'Busan',
      current: true, prior: true },
    { userId: 'd', interests: ['Food'], city: 'Busan',
      current: false, prior: true },
    { userId: 'e', interests: [], city: '',
      current: true, prior: false },
  ];

  it('ranks attendees and keeps unknown unknown', () => {
    const summary = summarizeAirr({
      attendees: people, myUserId: 'me',
      myInterests: ['Running'], myCity: 'Seoul',
    });
    expect(summary.members).toBe(3);
    expect(summary.priorMembers).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].interest).toBe('Running');
    expect(summary.rows[0].rank).toBe(1);
    expect(summary.rows[0].movement).toBe(1);
    expect(summary.rows[0].myInterest).toBe(true);
    expect(summary.rows[0].myCity).toBe(true);
  });

  it('ranks members the same way', () => {
    const summary = summarizeMirr({
      members: people, myUserId: 'me',
      myInterests: [], myCity: '',
    });
    expect(summary.pairs).toBe(2);
    expect(summary.rows[1].priorMembers).toBe(2);
  });

  it('ranks participants with activity and completion', () => {
    const summary = summarizePirr({
      participants: people.map((person) => ({
        ...person,
        activity: person.current ? 3 : 0,
        completed: person.userId === 'a',
      })),
      myUserId: 'me', myInterests: [], myCity: '',
    });
    expect(summary.rows[0].activity).toBe(6);
    expect(summary.rows[0].completed).toBe(1);
  });
});

describe('summarizeMmshs', () => {
  it('counts hashtags in my sent messages only by input', () => {
    const summary = summarizeMmshs({
      now: NOW,
      messages: [
        { id: 'm1', conversationId: 'c1', body: '#River soon',
          createdAt: daysAgo(1) },
        { id: 'm2', conversationId: 'c2', body: '#river #Food',
          createdAt: daysAgo(40) },
        { id: 'm3', conversationId: 'c1', body: 'plain',
          createdAt: daysAgo(2) },
        { id: 'm4', conversationId: 'c1', body: '#MOAnote',
          createdAt: daysAgo(2) },
        { id: 'm5', conversationId: 'c1', body: '#River old',
          createdAt: daysAgo(120) },
        { id: 'm1', conversationId: 'c1', body: '#River dupe',
          createdAt: daysAgo(1) },
      ],
    });
    expect(summary.messages90d).toBe(4);
    expect(summary.tagged90d).toBe(2);
    expect(summary.untagged90d).toBe(2);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].tag.toLowerCase()).toBe('river');
    expect(summary.rows[0].messages).toBe(2);
    expect(summary.rows[0].conversations).toBe(2);
    expect(summary.rows[0].recent30d).toBe(1);
  });
});

describe('summarizeBatch97AdminMetrics', () => {
  it('aggregates counts only across the six units', () => {
    const metrics = summarizeBatch97AdminMetrics({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'a', body: '#River',
          createdAt: daysAgo(1), topics: ['Fitness'] },
      ],
      postTopicsKnown: true,
      groups: [
        { id: 'g1', name: 'Runners', topic: 'Fitness' },
      ],
      groupTopicKnown: true,
      meetups: [
        { id: 'e1', communityId: 'g1', startsAt: daysAhead(3),
          location: 'Seoul Han River' },
      ],
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going',
          createdAt: daysAgo(1) },
        { eventId: 'e1', userId: 'b', status: 'going',
          createdAt: daysAgo(30) },
      ],
      rsvpDateKnown: true,
      members: [
        { communityId: 'g1', userId: 'a', status: 'active',
          joinedAt: daysAgo(1) },
        { communityId: 'g1', userId: 'b', status: 'active',
          joinedAt: daysAgo(60) },
      ],
      memberDateKnown: true,
      checkins: [
        { userId: 'a', createdAt: daysAgo(1) },
        { userId: 'b', createdAt: daysAgo(20) },
        { userId: 'c', createdAt: daysAgo(1),
          reviewStatus: 'rejected' },
      ],
      profiles: [
        { id: 'a', city: 'Seoul', interests: ['Running'] },
        { id: 'b', city: 'Seoul', interests: ['Running'] },
        { id: 'z', city: 'Seoul', interests: ['Running'],
          visibility: 'private' },
      ],
      profileCityKnown: true,
      profileInterestsKnown: true,
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
      ],
      messages: [
        { id: 'm1', conversationId: 'c1', senderId: 'a',
          createdAt: daysAgo(1) },
        { id: 'm2', conversationId: 'c1', senderId: 'b',
          createdAt: daysAgo(2) },
      ],
    });
    expect(metrics.fhtrPosts14d).toBe(1);
    expect(metrics.fhtrPairs14d).toBe(1);
    expect(metrics.fhtrAuthors14d).toBe(1);
    expect(metrics.gtrifGroups).toBe(1);
    expect(metrics.gtrifTriples).toBe(1);
    expect(metrics.gtrifFollowPairs).toBe(1);
    expect(metrics.airrAttendees14d).toBe(1);
    expect(metrics.airrPairs14d).toBe(1);
    expect(metrics.airrPrior14d).toBe(1);
    expect(metrics.mirrMembers28d).toBe(1);
    expect(metrics.mirrPairs28d).toBe(1);
    expect(metrics.mirrPrior28d).toBe(1);
    expect(metrics.pirrParticipants14d).toBe(1);
    expect(metrics.pirrPairs14d).toBe(1);
    expect(metrics.pirrPrior14d).toBe(1);
    expect(metrics.mmshsMessages90d).toBe(2);
    expect(metrics.mmshsConversations90d).toBe(1);
    expect(metrics.mmshsSenders90d).toBe(2);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch97AdminMetrics({
      now: NOW,
      posts: null, postTopicsKnown: false,
      groups: null, groupTopicKnown: false,
      meetups: null, rsvps: null, rsvpDateKnown: false,
      members: null, memberDateKnown: false,
      checkins: null, profiles: null,
      profileCityKnown: false, profileInterestsKnown: false,
      follows: null, messages: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
