import { describe, expect, it } from 'vitest';
import { en } from '../../i18n/en';
import { ko } from '../../i18n/ko';
import {
  summarizeBatch96AdminMetrics, summarizeBcht, summarizeCcpt,
  summarizeCtri, summarizeHmhtw, summarizeMnhs, summarizeRirf,
} from './batch96Tools';

const NOW = new Date('2026-12-16T12:00:00Z');
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();
const daysAhead = (days: number) =>
  new Date(NOW.getTime() + days * 86_400_000).toISOString();

describe('batch96 i18n', () => {
  it('keeps EN and KO batch96 keys in step', () => {
    expect(Object.keys(ko.batch96Tools).sort())
      .toEqual(Object.keys(en.batch96Tools).sort());
  });
});

describe('summarizeHmhtw', () => {
  it('counts my next-7d meetup hashtags, excludes sample/seed/others/internal', () => {
    const summary = summarizeHmhtw({
      now: NOW,
      meetups: [
        { id: 'e1', title: 'River walk #River', description: '#MOAseed',
          startsAt: daysAhead(2), mine: true, rsvpedByMe: false,
          sample: false },
        { id: 'e2', title: 'Again', description: 'meet #river #Food',
          startsAt: daysAhead(5), mine: false, rsvpedByMe: true,
          sample: false },
        { id: 'e3', title: 'No tag', description: '',
          startsAt: daysAhead(1), mine: false, rsvpedByMe: true,
          sample: false },
        { id: 'e4', title: '#river sample', description: '',
          startsAt: daysAhead(1), mine: true, rsvpedByMe: false,
          sample: true },
        { id: 'e5', title: '#river seed', description: '',
          startsAt: daysAhead(1), mine: true, rsvpedByMe: false,
          sample: false, seed: true },
        { id: 'e6', title: '#river other', description: '',
          startsAt: daysAhead(1), mine: false, rsvpedByMe: false,
          sample: false },
        { id: 'e7', title: '#river later', description: '',
          startsAt: daysAhead(20), mine: true, rsvpedByMe: false,
          sample: false },
        { id: 'e1', title: 'dupe #river', description: '',
          startsAt: daysAhead(2), mine: true, rsvpedByMe: false,
          sample: false },
      ],
    });
    expect(summary.myMeetups7d).toBe(3);
    expect(summary.taggedMeetups).toBe(2);
    expect(summary.untagged).toBe(1);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].tag.toLowerCase()).toBe('river');
    expect(summary.rows[0].meetups).toBe(2);
    expect(summary.rows[0].hosting).toBe(1);
    expect(summary.rows[0].attending).toBe(1);
    expect(summary.rows[0].nextMeetupId).toBe('e1');
    expect(summary.quiet).toBe(false);
  });
});

describe('summarizeCtri', () => {
  it('places check-ins by topic, city and interest, unknown stays unknown', () => {
    const summary = summarizeCtri({
      now: NOW,
      challenges: [
        { id: 'c1', title: 'Run', topic: 'Fitness' },
        { id: 'c2', title: 'Seed', topic: 'Fitness', seed: true },
      ],
      checkins: [
        { id: 'k1', challengeId: 'c1', userId: 'a',
          createdAt: daysAgo(1), city: 'Seoul',
          interests: ['Running', 'Food'] },
        { id: 'k2', challengeId: 'c1', userId: 'b',
          createdAt: daysAgo(2), city: 'Seoul',
          interests: ['Running'] },
        { id: 'k3', challengeId: 'c1', userId: 'c',
          createdAt: daysAgo(1), city: '', interests: [] },
        { id: 'k4', challengeId: 'c1', userId: 'd',
          createdAt: daysAgo(1), reviewStatus: 'rejected',
          city: 'Seoul', interests: ['Running'] },
        { id: 'k5', challengeId: 'c2', userId: 'e',
          createdAt: daysAgo(1), city: 'Seoul',
          interests: ['Running'] },
        { id: 'k6', challengeId: 'c1', userId: 'f',
          createdAt: daysAgo(40), city: 'Seoul',
          interests: ['Running'] },
      ],
      myInterests: ['Running'],
      myCity: 'Seoul',
    });
    expect(summary.checkins28d).toBe(3);
    expect(summary.participants).toBe(3);
    expect(summary.unknown).toBe(1);
    expect(summary.triples).toBe(2);
    expect(summary.rows[0].interest).toBe('Running');
    expect(summary.rows[0].checkins).toBe(2);
    expect(summary.rows[0].participants).toBe(2);
    expect(summary.rows[0].myInterest).toBe(true);
    expect(summary.rows[0].myCity).toBe(true);
    expect(summary.quiet).toBe(false);
  });

  it('is quiet until check-ins load', () => {
    const summary = summarizeCtri({
      now: NOW, challenges: [], checkins: null,
      myInterests: [], myCity: '',
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeRirf', () => {
  const profiles = {
    a: { city: 'Seoul', interests: ['Food'] },
    b: { city: 'Seoul', interests: ['Food'] },
    c: { city: 'Busan', interests: ['Food'] },
  };
  const reviews = [
    { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(1) },
    { id: 'r2', userId: 'b', rating: 3, createdAt: daysAgo(2) },
    { id: 'r3', userId: 'c', rating: 4, createdAt: daysAgo(1) },
    { id: 'r4', userId: 'x', rating: 5, createdAt: daysAgo(1) },
    { id: 'r5', userId: 'me', rating: 5, createdAt: daysAgo(1) },
    { id: 'r6', userId: 'a', rating: 5, createdAt: daysAgo(120) },
  ];
  it('splits interest-city pairs by my follow tier only', () => {
    const summary = summarizeRirf({
      now: NOW, reviews, profiles,
      myUserId: 'me', myInterests: ['Food'], myCity: 'Seoul',
      links: [
        { followerId: 'me', followedId: 'a', status: 'active',
          createdAt: daysAgo(3) },
        { followerId: 'a', followedId: 'me', status: 'active',
          createdAt: daysAgo(3) },
        { followerId: 'b', followedId: 'me', status: 'active',
          createdAt: daysAgo(3) },
        { followerId: 'me', followedId: 'c', status: 'pending',
          createdAt: daysAgo(3) },
      ],
    });
    expect(summary.reviews90d).toBe(4);
    expect(summary.authors).toBe(4);
    expect(summary.connected).toBe(2);
    expect(summary.unknown).toBe(1);
    expect(summary.rows[0].city).toBe('Seoul');
    expect(summary.rows[0].mutual).toBe(1);
    expect(summary.rows[0].follower).toBe(1);
    expect(summary.rows[0].averageRating).toBe(4);
    expect(summary.rows[0].positive).toBe(1);
    expect(summary.quiet).toBe(false);
  });

  it('hides when links are unreadable', () => {
    const summary = summarizeRirf({
      now: NOW, reviews, profiles,
      myUserId: 'me', myInterests: [], myCity: '', links: null,
    });
    expect(summary.quiet).toBe(true);
  });
});

describe('summarizeBcht', () => {
  it('compares recent 14d with prior 14d, announcements excluded', () => {
    const summary = summarizeBcht({
      now: NOW,
      posts: [
        { id: 'p1', userId: 'a', body: '#River walk',
          createdAt: daysAgo(1), kind: 'post', category: 'meetup',
          photoUrl: 'x' },
        { id: 'p2', userId: 'b', body: '#river again',
          createdAt: daysAgo(3), kind: 'post', category: 'meetup' },
        { id: 'p3', userId: 'a', body: '#river old',
          createdAt: daysAgo(20), kind: 'post', category: 'meetup' },
        { id: 'p4', userId: 'c', body: 'no tag',
          createdAt: daysAgo(2), kind: 'post', category: 'general' },
        { id: 'p5', userId: 'd', body: '#river notice',
          createdAt: daysAgo(1), kind: 'announcement',
          category: 'general' },
        { id: 'p6', userId: 'e', body: '#river ancient',
          createdAt: daysAgo(60), kind: 'post', category: 'meetup' },
      ],
    });
    expect(summary.tagged14d).toBe(2);
    expect(summary.prior14d).toBe(1);
    expect(summary.posts14d).toBe(3);
    expect(summary.untagged14d).toBe(1);
    expect(summary.direction).toBe('up');
    expect(summary.rows[0].posts14d).toBe(2);
    expect(summary.rows[0].prior14d).toBe(1);
    expect(summary.rows[0].authors).toBe(2);
    expect(summary.rows[0].photoPosts).toBe(1);
    expect(summary.rows[0].latestPostId).toBe('p1');
  });
});

describe('summarizeCcpt', () => {
  it('splits cheers by photo and text, rejected and self cheers excluded', () => {
    const summary = summarizeCcpt({
      now: NOW,
      checkins: [
        { id: 'k1', userId: 'a', photoUrl: 'x' },
        { id: 'k2', userId: 'b' },
        { id: 'k3', userId: 'c', photoUrl: 'y',
          reviewStatus: 'rejected' },
      ],
      cheers: [
        { id: 'h1', checkinId: 'k1', userId: 'b',
          createdAt: daysAgo(1) },
        { id: 'h2', checkinId: 'k1', userId: 'c',
          createdAt: daysAgo(2) },
        { id: 'h3', checkinId: 'k2', userId: 'a',
          createdAt: daysAgo(1) },
        { id: 'h4', checkinId: 'k1', userId: 'a',
          createdAt: daysAgo(1) },
        { id: 'h5', checkinId: 'k3', userId: 'a',
          createdAt: daysAgo(1) },
        { id: 'h6', checkinId: 'k2', userId: 'c',
          createdAt: daysAgo(20) },
        { id: 'h7', checkinId: 'k9', userId: 'c',
          createdAt: daysAgo(1) },
      ],
    });
    expect(summary.cheers14d).toBe(3);
    expect(summary.prior14d).toBe(1);
    expect(summary.photoCheers14d).toBe(2);
    expect(summary.rows[0].kind).toBe('photo');
    expect(summary.rows[0].cheerers).toBe(2);
    expect(summary.rows[1].kind).toBe('text');
    expect(summary.rows[1].direction).toBe('flat');
  });
});

describe('summarizeMnhs', () => {
  it('counts hashtags in notification targets, unread split', () => {
    const summary = summarizeMnhs({
      now: NOW,
      notifications: [
        { id: 'n1', type: 'comment', targetLabel: 'walk #River',
          read: false, createdAt: daysAgo(1) },
        { id: 'n2', type: 'like', targetLabel: '#river again',
          read: true, createdAt: daysAgo(2) },
        { id: 'n3', type: 'follow', targetLabel: 'Someone',
          read: false, createdAt: daysAgo(1) },
        { id: 'n4', type: 'comment', targetLabel: '#river old',
          read: false, createdAt: daysAgo(120) },
        { id: 'n1', type: 'comment', targetLabel: 'dupe #river',
          read: false, createdAt: daysAgo(1) },
      ],
    });
    expect(summary.notifications90d).toBe(3);
    expect(summary.tagged90d).toBe(2);
    expect(summary.untagged90d).toBe(1);
    expect(summary.unreadTagged).toBe(1);
    expect(summary.rows[0].notifications).toBe(2);
    expect(summary.rows[0].unread).toBe(1);
    expect(summary.rows[0].kinds).toBe(2);
  });
});

describe('summarizeBatch96AdminMetrics', () => {
  it('aggregates counts only and keeps unreadable inputs null', () => {
    const metrics = summarizeBatch96AdminMetrics({
      now: NOW,
      meetups: [
        { id: 'e1', title: 'Walk #River', description: '',
          startsAt: daysAhead(2) },
        { id: 'e2', title: 'Seed #River', description: '',
          startsAt: daysAhead(2), seed: true },
      ],
      meetupDescriptionKnown: true,
      rsvps: [
        { eventId: 'e1', userId: 'a', status: 'going' },
        { eventId: 'e1', userId: 'b', status: 'waitlisted' },
      ],
      challenges: [{ id: 'c1', topic: 'Fitness' }],
      challengeTopicKnown: true,
      checkins: [
        { id: 'k1', challengeId: 'c1', userId: 'a',
          createdAt: daysAgo(1), photoPath: 'p' },
        { id: 'k2', challengeId: 'c1', userId: 'x',
          createdAt: daysAgo(1) },
      ],
      checkinPhotoKnown: true,
      profiles: [
        { id: 'a', city: 'Seoul', interests: ['Running'] },
        { id: 'b', city: 'Seoul', interests: ['Food'] },
        { id: 'z', city: 'Seoul', interests: ['Food'],
          visibility: 'private' },
      ],
      profileCityKnown: true,
      profileInterestsKnown: true,
      reviews: [
        { id: 'r1', userId: 'a', rating: 5, createdAt: daysAgo(1) },
        { id: 'r2', userId: 'b', rating: 4, createdAt: daysAgo(1) },
        { id: 'r3', userId: 'z', rating: 5, createdAt: daysAgo(1) },
      ],
      follows: [
        { followerId: 'a', followedId: 'b', status: 'active' },
        { followerId: 'b', followedId: 'a', status: 'active' },
      ],
      boardPosts: [
        { id: 'p1', userId: 'a', body: '#River',
          createdAt: daysAgo(1), kind: 'post', category: 'meetup' },
      ],
      boardCategoryKnown: true,
      cheers: [
        { id: 'h1', checkinId: 'k1', userId: 'b',
          createdAt: daysAgo(1) },
      ],
      notifications: [
        { id: 'n1', type: 'comment', targetLabel: '#River',
          read: false, createdAt: daysAgo(1) },
      ],
    });
    expect(metrics.hmhtwMeetups7d).toBe(1);
    expect(metrics.hmhtwTags7d).toBe(1);
    expect(metrics.hmhtwAttendees7d).toBe(1);
    expect(metrics.ctriCheckins28d).toBe(1);
    expect(metrics.ctriTriples28d).toBe(1);
    expect(metrics.ctriParticipants28d).toBe(2);
    expect(metrics.rirfAuthors90d).toBe(2);
    expect(metrics.rirfPairs90d).toBe(2);
    expect(metrics.rirfFollowPairs90d).toBe(1);
    expect(metrics.bchtPosts14d).toBe(1);
    expect(metrics.bchtPairs14d).toBe(1);
    expect(metrics.bchtAuthors14d).toBe(1);
    expect(metrics.ccptCheers14d).toBe(1);
    expect(metrics.ccptPhotoCheers14d).toBe(1);
    expect(metrics.ccptCheckins14d).toBe(1);
    expect(metrics.mnhsNotifications90d).toBe(1);
    expect(metrics.mnhsTags90d).toBe(1);
    expect(metrics.mnhsUnread90d).toBe(1);
  });

  it('keeps metrics null when inputs are unreadable', () => {
    const metrics = summarizeBatch96AdminMetrics({
      now: NOW,
      meetups: null, meetupDescriptionKnown: false,
      rsvps: null, challenges: null, challengeTopicKnown: false,
      checkins: null, checkinPhotoKnown: false,
      profiles: null, profileCityKnown: false,
      profileInterestsKnown: false,
      reviews: null, follows: null,
      boardPosts: null, boardCategoryKnown: false,
      cheers: null, notifications: null,
    });
    expect(Object.values(metrics).every((v) => v === null)).toBe(true);
  });
});
