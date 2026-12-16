import { describe, expect, it } from 'vitest';
import {
  summarizeAttendeeComments, summarizeBatch69AdminMetrics,
  summarizeCheckinPhotoAuthors, summarizeGroupRegionRank,
  summarizeHashtagAuthors, summarizeMeetupTopicRank,
  summarizeSavedTopics,
} from './batch69Tools';

const NOW = new Date('2026-12-16T12:00:00.000Z');
const iso = (daysFromNow: number) =>
  new Date(NOW.getTime() + daysFromNow * 86_400_000).toISOString();

describe('batch69 hashtag authors', () => {
  it('ranks tagged authors and excludes sample, scheduled and old posts', () => {
    const base = {
      displayName: 'Ana', username: 'ana', likeCount: 2,
      commentCount: 1, mine: false, sample: false,
    };
    const summary = summarizeHashtagAuthors({
      now: NOW,
      posts: [
        { ...base, id: 'p1', authorId: 'u1', body: 'run #Morning #Run', createdAt: iso(-1) },
        { ...base, id: 'p2', authorId: 'u1', body: 'again #morning', createdAt: iso(-2) },
        { ...base, id: 'p3', authorId: 'u2', displayName: 'Bo', username: 'bo', body: '#Books', createdAt: iso(-1), mine: true },
        { ...base, id: 'p4', authorId: 'u3', body: '#Sample', createdAt: iso(-1), sample: true },
        { ...base, id: 'p5', authorId: 'u3', body: '#Later', createdAt: iso(-1), scheduledAt: iso(2) },
        { ...base, id: 'p6', authorId: 'u3', body: '#Old', createdAt: iso(-40) },
        { ...base, id: 'p1', authorId: 'u1', body: '#Dup', createdAt: iso(-1) },
        { ...base, id: 'p7', authorId: 'u3', body: 'no tags', createdAt: iso(-1) },
      ],
    });
    expect(summary.taggedPosts).toBe(3);
    expect(summary.authors).toBe(2);
    expect(summary.tags).toBe(3);
    expect(summary.myTagged).toBe(1);
    expect(summary.rows[0].authorId).toBe('u1');
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].topTag.toLowerCase()).toBe('morning');
    expect(summary.quiet).toBe(false);
  });
});

describe('batch69 meetup topic rank', () => {
  it('ranks upcoming topics by supply and excludes sample, seed and past', () => {
    const base = {
      communityId: 'g1', title: 'Meet', capacity: 10,
      priceKrw: 0, goingCount: 4, sample: false,
    };
    const summary = summarizeMeetupTopicRank({
      now: NOW,
      meetups: [
        { ...base, id: 'm1', topic: 'Running', startsAt: iso(2) },
        { ...base, id: 'm2', topic: 'running', communityId: 'g2', startsAt: iso(5), priceKrw: 5000, goingCount: 10 },
        { ...base, id: 'm3', topic: 'Books', startsAt: iso(1), goingCount: 9 },
        { ...base, id: 'm4', topic: 'Books', startsAt: iso(3), sample: true },
        { ...base, id: 'm5', topic: 'Books', startsAt: iso(3), seed: true },
        { ...base, id: 'm6', topic: 'Books', startsAt: iso(-1) },
        { ...base, id: 'm7', topic: '', startsAt: iso(3) },
      ],
    });
    expect(summary.meetups).toBe(3);
    expect(summary.topics).toBe(2);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].meetups).toBe(2);
    expect(summary.rows[0].going).toBe(14);
    expect(summary.rows[0].groups).toBe(2);
    expect(summary.rows[0].seatsLeft).toBe(6);
    expect(summary.rows[0].nextMeetupId).toBe('m1');
  });
});

describe('batch69 attendee comments', () => {
  it('counts attendee comments only, with replies and posts', () => {
    const summary = summarizeAttendeeComments({
      now: NOW,
      attendees: [
        { userId: 'u1', displayName: 'Ana' },
        { userId: 'u2', displayName: 'Bo' },
        { userId: 'u3', displayName: 'Cy' },
      ],
      comments: [
        { userId: 'u1', postId: 'p1', parentId: null, createdAt: iso(-1) },
        { userId: 'u1', postId: 'p1', parentId: 'c1', createdAt: iso(-2) },
        { userId: 'u1', postId: 'p2', parentId: null, createdAt: iso(-20) },
        { userId: 'u2', postId: 'p1', parentId: 'c2', createdAt: iso(-3) },
        { userId: 'u9', postId: 'p1', parentId: null, createdAt: iso(-1) },
        { userId: 'u2', postId: 'p3', parentId: null, createdAt: iso(-40) },
      ],
    });
    expect(summary.comments).toBe(4);
    expect(summary.commenters).toBe(2);
    expect(summary.replies).toBe(2);
    expect(summary.posts).toBe(2);
    expect(summary.active7d).toBe(2);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].posts).toBe(2);
  });
});

describe('batch69 group region rank', () => {
  it('ranks public regions and keeps private cities unknown', () => {
    const base = { status: 'active', role: 'member' };
    const summary = summarizeGroupRegionRank({
      now: NOW,
      members: [
        { ...base, userId: 'u1', city: 'Seoul', visibility: 'public', joinedAt: iso(-5), mine: true },
        { ...base, userId: 'u2', city: 'seoul', visibility: 'public', role: 'moderator', joinedAt: iso(-60) },
        { ...base, userId: 'u3', city: 'Busan', visibility: 'followers', joinedAt: iso(-3) },
        { ...base, userId: 'u4', city: 'Daegu', visibility: 'private', joinedAt: iso(-3) },
        { ...base, userId: 'u5', city: '', visibility: 'public', joinedAt: iso(-3) },
        { ...base, userId: 'u6', city: 'Seoul', visibility: 'public', status: 'pending', joinedAt: iso(-3) },
        { ...base, userId: 'u1', city: 'Seoul', visibility: 'public', joinedAt: iso(-5) },
      ],
    });
    expect(summary.known).toBe(3);
    expect(summary.unknown).toBe(2);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].members).toBe(2);
    expect(summary.rows[0].new30d).toBe(1);
    expect(summary.rows[0].managers).toBe(1);
    expect(summary.myRank).toBe(1);
  });
});

describe('batch69 checkin photo authors', () => {
  it('ranks photo authors with cheers and excludes rejected', () => {
    const base = {
      displayName: 'Ana', photoUrl: 'https://x/y.jpg',
      mine: false, reviewStatus: 'approved',
    };
    const summary = summarizeCheckinPhotoAuthors({
      checkins: [
        { ...base, id: 'c1', userId: 'u1', createdAt: iso(-1) },
        { ...base, id: 'c2', userId: 'u1', createdAt: iso(-2) },
        { ...base, id: 'c3', userId: 'u2', displayName: 'Bo', createdAt: iso(-1), mine: true },
        { ...base, id: 'c4', userId: 'u2', displayName: 'Bo', createdAt: iso(-1), reviewStatus: 'rejected' },
        { ...base, id: 'c5', userId: 'u3', displayName: 'Cy', createdAt: iso(-1), photoUrl: null },
      ],
      cheerCounts: { c1: 3, c3: 1 },
    });
    expect(summary.photos).toBe(3);
    expect(summary.authors).toBe(2);
    expect(summary.cheeredPhotos).toBe(2);
    expect(summary.myPhotos).toBe(1);
    expect(summary.rows[0].userId).toBe('u1');
    expect(summary.rows[0].cheers).toBe(3);
  });
});

describe('batch69 saved topics', () => {
  it('summarizes saved topics and counts topic-less saves', () => {
    const base = {
      authorId: 'u1', imageUrls: [] as string[],
      likeCount: 1, commentCount: 0, sample: false,
    };
    const summary = summarizeSavedTopics({
      posts: [
        { ...base, id: 'p1', topics: ['Running', 'Health'], createdAt: iso(-1), imageUrls: ['a'] },
        { ...base, id: 'p2', topics: ['running'], authorId: 'u2', createdAt: iso(-2) },
        { ...base, id: 'p3', topics: [], createdAt: iso(-1) },
        { ...base, id: 'p4', topics: ['Books'], createdAt: iso(-1), sample: true },
        { ...base, id: 'p1', topics: ['Books'], createdAt: iso(-1) },
      ],
    });
    expect(summary.saved).toBe(3);
    expect(summary.withTopic).toBe(2);
    expect(summary.noTopic).toBe(1);
    expect(summary.kinds).toBe(2);
    expect(summary.rows[0].topic).toBe('running');
    expect(summary.rows[0].posts).toBe(2);
    expect(summary.rows[0].authors).toBe(2);
    expect(summary.rows[0].photoPosts).toBe(1);
    expect(summary.topSharePercent).toBe(100);
  });
});

describe('batch69 admin metrics', () => {
  it('aggregates counts only', () => {
    const metrics = summarizeBatch69AdminMetrics({
      now: NOW,
      posts: [
        { userId: 'u1', body: '#Run today', createdAt: iso(-1) },
        { userId: 'u2', body: '#run #Books', createdAt: iso(-2) },
        { userId: 'u3', body: 'plain', createdAt: iso(-1) },
        { userId: 'u3', body: '#Old', createdAt: iso(-40) },
      ],
      postBodyKnown: true,
      events: [
        { id: 'm1', topic: 'Running', startsAt: iso(2), seed: false },
        { id: 'm2', topic: 'Books', startsAt: iso(3), seed: false },
        { id: 'm3', topic: 'Books', startsAt: iso(3), seed: true },
        { id: 'm4', topic: 'Books', startsAt: iso(-1), seed: false },
      ],
      eventTopicKnown: true,
      rsvps: [
        { eventId: 'm1', userId: 'u1', status: 'going' },
        { eventId: 'm1', userId: 'u2', status: 'going' },
        { eventId: 'm2', userId: 'u2', status: 'waitlist' },
      ],
      comments: [
        { userId: 'u1', parentId: null, createdAt: iso(-1) },
        { userId: 'u1', parentId: 'c1', createdAt: iso(-2) },
        { userId: 'u9', parentId: null, createdAt: iso(-1) },
      ],
      members: [
        { communityId: 'g1', userId: 'u1', status: 'active', city: 'Seoul', visibility: 'public' },
        { communityId: 'g2', userId: 'u1', status: 'active', city: 'Seoul', visibility: 'public' },
        { communityId: 'g1', userId: 'u2', status: 'active', city: 'Busan', visibility: 'private' },
        { communityId: 'g1', userId: 'u3', status: 'pending', city: 'Busan', visibility: 'public' },
      ],
      memberCityKnown: true,
      checkins: [
        { challengeId: 'ch1', userId: 'u1', hasPhoto: true, createdAt: iso(-1), reviewStatus: 'approved' },
        { challengeId: 'ch2', userId: 'u1', hasPhoto: true, createdAt: iso(-2), reviewStatus: 'pending' },
        { challengeId: 'ch1', userId: 'u2', hasPhoto: false, createdAt: iso(-1), reviewStatus: 'approved' },
        { challengeId: 'ch1', userId: 'u2', hasPhoto: true, createdAt: iso(-1), reviewStatus: 'rejected' },
      ],
      checkinPhotoKnown: true,
      saved: [
        { userId: 'u1', postId: 'p1' },
        { userId: 'u1', postId: 'p2' },
        { userId: 'u2', postId: 'p1' },
        { userId: 'u1', postId: 'p1' },
      ],
      postTopics: [
        { postId: 'p1', topic: 'Running' },
        { postId: 'p2', topic: 'Books' },
        { postId: 'p9', topic: 'Health' },
      ],
    });
    expect(metrics.hashtagAuthorPosts30d).toBe(2);
    expect(metrics.hashtagAuthorAuthors30d).toBe(2);
    expect(metrics.hashtagAuthorTags30d).toBe(2);
    expect(metrics.meetupTopicUpcoming).toBe(2);
    expect(metrics.meetupTopicKindsUpcoming).toBe(2);
    expect(metrics.meetupTopicGoingUpcoming).toBe(2);
    expect(metrics.attendeeCommentComments30d).toBe(2);
    expect(metrics.attendeeCommentCommenters30d).toBe(1);
    expect(metrics.attendeeCommentReplies30d).toBe(1);
    expect(metrics.groupRegionRankMembersKnown).toBe(2);
    expect(metrics.groupRegionRankKinds).toBe(1);
    expect(metrics.groupRegionRankGroups).toBe(2);
    expect(metrics.checkinPhotoAuthorPhotos30d).toBe(2);
    expect(metrics.checkinPhotoAuthorAuthors30d).toBe(1);
    expect(metrics.checkinPhotoAuthorChallenges30d).toBe(2);
    expect(metrics.savedTopicSaves).toBe(3);
    expect(metrics.savedTopicMembers).toBe(2);
    expect(metrics.savedTopicKinds).toBe(2);
  });

  it('keeps unreadable inputs null instead of fake zero', () => {
    const metrics = summarizeBatch69AdminMetrics({
      now: NOW,
      posts: null, postBodyKnown: false,
      events: null, eventTopicKnown: false,
      rsvps: null, comments: null,
      members: null, memberCityKnown: false,
      checkins: null, checkinPhotoKnown: false,
      saved: null, postTopics: null,
    });
    expect(Object.values(metrics).every(
      (value) => value === null)).toBe(true);
  });

  it('keeps body, topic, city and photo metrics null when columns are unreadable', () => {
    const metrics = summarizeBatch69AdminMetrics({
      now: NOW,
      posts: [{ userId: 'u1', body: '', createdAt: iso(-1) }],
      postBodyKnown: false,
      events: [{ id: 'm1', topic: '', startsAt: iso(2), seed: false }],
      eventTopicKnown: false,
      rsvps: [],
      comments: [],
      members: [{ communityId: 'g1', userId: 'u1', status: 'active', city: '', visibility: null }],
      memberCityKnown: false,
      checkins: [{ challengeId: 'ch1', userId: 'u1', hasPhoto: false, createdAt: iso(-1), reviewStatus: '' }],
      checkinPhotoKnown: false,
      saved: [{ userId: 'u1', postId: 'p1' }],
      postTopics: null,
    });
    expect(metrics.hashtagAuthorPosts30d).toBeNull();
    expect(metrics.meetupTopicUpcoming).toBe(1);
    expect(metrics.meetupTopicKindsUpcoming).toBeNull();
    expect(metrics.groupRegionRankMembersKnown).toBeNull();
    expect(metrics.checkinPhotoAuthorPhotos30d).toBeNull();
    expect(metrics.savedTopicSaves).toBe(1);
    expect(metrics.savedTopicKinds).toBeNull();
  });
});
